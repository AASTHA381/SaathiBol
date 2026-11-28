import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import http from 'node:http'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import { answerLocal } from '../src/lib/knowledge.js'
import { detectOutbreaks } from '../src/lib/radar.js'
import { scanSensitive } from '../src/lib/sensitive.js'
import { LEVEL_ORDER } from '../src/lib/triage.js'
import { analyzePhotoLlm, askGroundedLlm, llmStatus } from './llm.js'
import { createStore, defaultDbPath } from './store.js'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
}

const MAX_BODY_BYTES = 5 * 1024 * 1024 // 5 MB (allows compressed symptom photos)

function readJson(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        rejectBody(Object.assign(new Error('Payload too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) return resolveBody({})
      try {
        resolveBody(JSON.parse(raw))
      } catch {
        rejectBody(Object.assign(new Error('Invalid JSON'), { status: 400 }))
      }
    })
    req.on('error', rejectBody)
  })
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function serveStatic(res, distDir, urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0])
  const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '')
  const candidate = resolve(distDir, rel)
  const root = resolve(distDir)
  // Prevent path traversal outside distDir
  const safeFile = candidate.startsWith(root) && existsSync(candidate) && statSync(candidate).isFile() ? candidate : join(root, 'index.html')
  if (!existsSync(safeFile)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not found (run npm run build first)')
    return
  }
  const ext = extname(safeFile).toLowerCase()
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' }
  if (rel === 'sw.js' || rel === 'audio/manifest.json' || rel === 'index.html') headers['Cache-Control'] = 'no-cache'
  else if (rel.startsWith('assets/') || rel.startsWith('audio/')) headers['Cache-Control'] = 'public, max-age=86400'
  res.writeHead(200, headers)
  createReadStream(safeFile).pipe(res)
}

const DEFAULT_PORTAL_USERS = [
  { username: 'doctor', password: 'phc123', name: 'Dr. A. Verma', role: 'PHC Medical Officer', block: 'PHC Biswan, Sitapur (UP)' },
  { username: 'anm', password: 'saathi123', name: 'Kavita Devi', role: 'ANM Supervisor', block: 'Biswan Block, Sitapur (UP)' },
]

function loadPortalUsers() {
  if (process.env.PORTAL_USERS) {
    try {
      const parsed = JSON.parse(process.env.PORTAL_USERS)
      if (Array.isArray(parsed) && parsed.length) return parsed
    } catch { /* fall back to demo accounts */ }
  }
  return DEFAULT_PORTAL_USERS
}

export function createServer({ dbPath = defaultDbPath(), distDir = resolve(process.cwd(), 'dist') } = {}) {
  const store = createStore(dbPath)
  const users = loadPortalUsers()
  const sessions = new Map() // token -> user
  const ttsCache = new Map() // `${lang}|${text}` -> Buffer (capped at 60 entries)

  const authUser = (req) => {
    const hdr = req.headers.authorization || ''
    const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : ''
    return token ? sessions.get(token) || null : null
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const { pathname } = url
    const method = req.method || 'GET'

    try {
      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJson(req)
        const uname = String(body.username || '').trim().toLowerCase()
        const pass = String(body.password || '')
        const found = users.find((u) => u.username.toLowerCase() === uname && u.password === pass)
        if (!found) return sendJson(res, 401, { error: 'Invalid username or password' })
        const token = randomBytes(24).toString('hex')
        const publicUser = { username: found.username, name: found.name, role: found.role, block: found.block }
        sessions.set(token, publicUser)
        return sendJson(res, 200, { ok: true, token, user: publicUser })
      }

      if (pathname === '/api/auth/me' && method === 'GET') {
        const user = authUser(req)
        if (!user) return sendJson(res, 401, { error: 'Not signed in' })
        return sendJson(res, 200, { ok: true, user })
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const hdr = req.headers.authorization || ''
        if (hdr.startsWith('Bearer ')) sessions.delete(hdr.slice(7).trim())
        return sendJson(res, 200, { ok: true })
      }

      if (pathname === '/api/health' && method === 'GET') {
        const cases = store.listCases()
        const pendingPhotos = cases.filter((c) => c.photo && !c.patient?.private && (c.photo.status || 'pending') === 'pending').length
        const ai = llmStatus()
        return sendJson(res, 200, {
          ok: true,
          storage: store.engine,
          cases: cases.length,
          pendingPhotos,
          cloudQaConfigured: Boolean(ai.configured || process.env.QA_API_URL),
          llmProvider: ai.provider,
          llmModel: ai.model,
          sttProvider: process.env.WISPR_API_KEY ? 'wispr-flow' : process.env.GROQ_API_KEY ? 'groq-whisper' : 'web-speech',
        })
      }

      if (pathname === '/api/records' && method === 'GET') {
        const cases = store
          .listCases()
          .sort((a, b) => (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9) || new Date(b.createdAt) - new Date(a.createdAt))
        return sendJson(res, 200, { cases })
      }

      if (pathname === '/api/sync-record' && method === 'POST') {
        const body = await readJson(req)
        const list = Array.isArray(body.cases) ? body.cases : body.id ? [body] : []
        const syncedIds = store.upsertCases(list)
        return sendJson(res, 200, { ok: true, syncedIds })
      }

      if (pathname === '/api/outbreak-radar' && method === 'GET') {
        return sendJson(res, 200, detectOutbreaks(store.listCases()))
      }

      if (pathname === '/api/photo-queue' && method === 'GET') {
        const photos = store
          .listCases()
          .filter((c) => c.photo && !c.patient?.private)
          .map((c) => ({ id: c.id, createdAt: c.createdAt, level: c.level, patient: c.patient, photo: c.photo }))
        return sendJson(res, 200, { photos })
      }

      if (pathname === '/api/photo-review' && method === 'POST') {
        const body = await readJson(req)
        if (!body.caseId) return sendJson(res, 400, { error: 'caseId is required' })
        const updated = store.updatePhotoReview(body.caseId, { status: body.status, note: body.note })
        if (!updated) return sendJson(res, 404, { error: 'Photo case not found' })
        return sendJson(res, 200, { ok: true, case: updated })
      }

      if (pathname === '/api/vaccines' && method === 'GET') {
        return sendJson(res, 200, { vaccines: store.listVaccines() })
      }

      if (pathname === '/api/vaccines' && method === 'POST') {
        const body = await readJson(req)
        if (!body.patientKey || !Array.isArray(body.vaccineIds)) return sendJson(res, 400, { error: 'patientKey and vaccineIds[] required' })
        const saved = store.setVaccines(body.patientKey, body.vaccineIds)
        return sendJson(res, 200, { ok: true, patientKey: body.patientKey, vaccineIds: saved })
      }

      if (pathname === '/api/analyze-photo' && method === 'POST') {
        const body = await readJson(req)
        const existing = body.caseId ? store.getCase(body.caseId) : null
        if (existing?.patient?.private || body.patient?.private) {
          return sendJson(res, 403, { error: 'Photo analysis is disabled for confidential visits.' })
        }
        const dataUrl = existing?.photo?.dataUrl || body.dataUrl
        const label = existing?.photo?.label || body.label || ''
        const patient = existing?.patient || body.patient || {}
        if (!dataUrl) return sendJson(res, 400, { error: 'Photo data is required' })

        const resAi = await analyzePhotoLlm({ dataUrl, label, patient, distDir })
        if (resAi.keyNotSet) {
          return sendJson(res, 200, { keyNotSet: true, message: 'AI key not set — manual doctor review works offline.' })
        }
        const disclaimer = 'AI screening aid only — demo only, not a medical diagnosis.'
        if (existing) {
          store.updatePhotoReview(existing.id, { status: existing.photo.status || 'pending', note: resAi.text })
        }
        return sendJson(res, 200, { ok: true, provider: resAi.provider, model: resAi.model, analysis: resAi.text, disclaimer })
      }

      if (pathname === '/api/transcribe' && method === 'POST') {
        const body = await readJson(req)
        if (!body.audioBase64) return sendJson(res, 400, { error: 'audioBase64 required' })
        // 1. Wispr Flow REST API if WISPR_API_KEY is set
        if (process.env.WISPR_API_KEY) {
          const wRes = await fetch('https://platform-api.wisprflow.ai/api/v1/dash/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.WISPR_API_KEY}` },
            body: JSON.stringify({ audio: body.audioBase64, language: [String(body.lang || 'hi').slice(0, 2)] }),
          })
          if (!wRes.ok) return sendJson(res, 502, { error: `Wispr Flow failed (${wRes.status})` })
          const wData = await wRes.json()
          return sendJson(res, 200, { ok: true, provider: 'wispr-flow', text: String(wData.text || '').trim() })
        }
        // 2. Groq Whisper-large-v3-turbo if GROQ_API_KEY is set
        if (process.env.GROQ_API_KEY) {
          const form = new FormData()
          const bytes = Buffer.from(body.audioBase64, 'base64')
          form.append('file', new Blob([bytes], { type: body.mimeType || 'audio/webm' }), 'speech.webm')
          form.append('model', 'whisper-large-v3-turbo')
          form.append('language', String(body.lang || 'hi').slice(0, 2))
          const gRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST',
            headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
            body: form,
          })
          if (!gRes.ok) return sendJson(res, 502, { error: `Groq Whisper failed (${gRes.status})` })
          const gData = await gRes.json()
          return sendJson(res, 200, { ok: true, provider: 'groq-whisper', text: String(gData.text || '').trim() })
        }
        return sendJson(res, 200, { keyNotSet: true, message: 'No cloud STT key set; use browser Web Speech API.' })
      }

      if (pathname === '/api/tts' && method === 'POST') {
        const body = await readJson(req)
        const text = String(body.text || '').trim().slice(0, 500)
        const lang = body.lang === 'en' ? 'en' : 'hi'
        if (!text) return sendJson(res, 400, { error: 'text required' })
        const key = `${lang}|${text}`
        let buf = ttsCache.get(key)
        if (!buf) {
          const tts = new MsEdgeTTS()
          const voice = lang === 'en' ? 'en-IN-NeerjaNeural' : 'hi-IN-SwaraNeural'
          await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
          const { audioStream } = tts.toStream(text)
          const chunks = []
          for await (const c of audioStream) chunks.push(c)
          tts.close()
          buf = Buffer.concat(chunks)
          if (ttsCache.size >= 60) ttsCache.delete(ttsCache.keys().next().value)
          ttsCache.set(key, buf)
        }
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'no-store' })
        res.end(buf)
        return
      }

      if (pathname === '/api/ask' && method === 'POST') {
        const body = await readJson(req)
        const question = String(body.question || '').trim()
        const lang = body.lang === 'en' ? 'en' : 'hi'
        if (!question) return sendJson(res, 400, { error: 'question required' })

        // Safety guardrails ALWAYS run before any LLM:
        // 1. Stigma-safe sensitive topics never leave the server/device to a cloud LLM.
        // 2. Priority safety overrides (e.g. death_reporting) never delegate to an LLM.
        const sens = scanSensitive(question)
        const local = answerLocal(question)
        if (sens.found || local.priority) {
          return sendJson(res, 200, {
            ok: true,
            source: 'local-safety',
            title: local.title,
            answer: local.answer[lang],
          })
        }

        // Try grounded LLM (Ollama MedGemma -> Groq) with our offline NHM/WHO entry as grounding context
        const context = local.matched ? `${local.title.en}: ${local.answer.en}` : ''
        const ai = await askGroundedLlm({ question, lang, context })
        if (ai.ok && ai.text) {
          return sendJson(res, 200, { ok: true, source: ai.provider, model: ai.model, answer: ai.text })
        }

        const qaUrl = process.env.QA_API_URL
        if (!qaUrl) return sendJson(res, 200, { keyNotSet: true, message: 'Cloud AI key not set; use on-device offline knowledge base.' })
        const upstream = await fetch(qaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.QA_API_KEY ? { Authorization: `Bearer ${process.env.QA_API_KEY}` } : {}),
          },
          body: JSON.stringify({ question, lang }),
        })
        if (!upstream.ok) return sendJson(res, 502, { error: `Upstream failed (${upstream.status})` })
        const data = await upstream.json()
        return sendJson(res, 200, { answer: String(data.answer ?? data.text ?? '').trim() })
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'Unknown API route' })
      }

      serveStatic(res, distDir, pathname)
    } catch (err) {
      sendJson(res, err.status || 500, { error: err.message || 'Server error' })
    }
  })

  return { server, store }
}

// Run directly when executed as `node server/index.js`
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000)
  const { server } = createServer()
  server.listen(port, '0.0.0.0', () => {
    console.log(`Saathi Bol server listening on http://0.0.0.0:${port}`)
  })
}
