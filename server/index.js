import { createReadStream, existsSync, statSync } from 'node:fs'
import http from 'node:http'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectOutbreaks } from '../src/lib/radar.js'
import { LEVEL_ORDER } from '../src/lib/triage.js'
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
  if (rel === 'sw.js') headers['Cache-Control'] = 'no-cache'
  else if (rel.startsWith('assets/') || rel.startsWith('audio/')) headers['Cache-Control'] = 'public, max-age=86400'
  res.writeHead(200, headers)
  createReadStream(safeFile).pipe(res)
}

export function createServer({ dbPath = defaultDbPath(), distDir = resolve(process.cwd(), 'dist') } = {}) {
  const store = createStore(dbPath)

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const { pathname } = url
    const method = req.method || 'GET'

    try {
      if (pathname === '/api/health' && method === 'GET') {
        const cases = store.listCases()
        const pendingPhotos = cases.filter((c) => c.photo && !c.patient?.private && (c.photo.status || 'pending') === 'pending').length
        return sendJson(res, 200, {
          ok: true,
          storage: store.engine,
          cases: cases.length,
          pendingPhotos,
          cloudQaConfigured: Boolean(process.env.QA_API_URL),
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

      if (pathname === '/api/ask' && method === 'POST') {
        const qaUrl = process.env.QA_API_URL
        if (!qaUrl) return sendJson(res, 200, { keyNotSet: true, message: 'Cloud AI key not set; use on-device offline knowledge base.' })
        const body = await readJson(req)
        const upstream = await fetch(qaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.QA_API_KEY ? { Authorization: `Bearer ${process.env.QA_API_KEY}` } : {}),
          },
          body: JSON.stringify({ question: body.question || '', lang: body.lang || 'hi' }),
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
