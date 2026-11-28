import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Grounded LLM helper for Saathi Bol.
// Design principle: the LLM NEVER replaces deterministic WHO-IMNCI triage,
// stigma-safe redaction, or death-reporting safety overrides. It only assists
// with grounded health Q&A and non-diagnostic photo screening observations.
//
// Provider priority (zero-key safe):
//   1. Local Ollama (future mobile/laptop MedGemma 4B) if OLLAMA_URL is set
//   2. Groq Cloud (qwen/qwen3.8-27b text + vision) if GROQ_API_KEY is set
//   3. { keyNotSet: true } -> frontend falls back to 100% offline knowledge base

const GROQ_BASE = 'https://api.groq.com/openai/v1'
const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b'

export function llmStatus() {
  if (process.env.OLLAMA_URL) return { configured: true, provider: 'ollama', model: process.env.OLLAMA_MODEL || 'medgemma:4b' }
  if (process.env.GROQ_API_KEY) return { configured: true, provider: 'groq', model: DEFAULT_GROQ_MODEL }
  return { configured: false, provider: null, model: null }
}

function stripThinking(text = '') {
  return String(text).replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

async function callGroq(messages, { maxTokens = 260, temperature = 0.2 } = {}) {
  const key = process.env.GROQ_API_KEY
  if (!key) return { keyNotSet: true }
  const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL
  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Groq request failed (${res.status}): ${errText.slice(0, 120)}`)
  }
  const data = await res.json()
  const raw = data?.choices?.[0]?.message?.content || ''
  return { ok: true, provider: 'groq', model, text: stripThinking(raw) }
}

async function callOllama(messages, { images } = {}) {
  const base = process.env.OLLAMA_URL
  if (!base) return { keyNotSet: true }
  const model = process.env.OLLAMA_MODEL || 'medgemma:4b'
  const payload = {
    model,
    stream: false,
    messages: messages.map((m, i) =>
      i === messages.length - 1 && images?.length ? { role: m.role, content: typeof m.content === 'string' ? m.content : '', images } : m,
    ),
  }
  const res = await fetch(`${base.replace(/\/$/, '')}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`Ollama request failed (${res.status})`)
  const data = await res.json()
  return { ok: true, provider: 'ollama', model, text: stripThinking(data?.message?.content || '') }
}

export async function askGroundedLlm({ question, lang = 'hi', context = '' }) {
  const status = llmStatus()
  if (!status.configured) return { keyNotSet: true }

  const sys =
    lang === 'en'
      ? 'You are Saathi, a calm, supportive assistant for Indian rural ASHA community health workers. Reply in 2 to 3 very short, plain English sentences (under 45 words total). Never diagnose or prescribe medicine doses. Ground your answer in NHM/WHO guidelines and always tell her to send danger signs to the PHC.'
      : 'आप साथी हैं, भारत की ग्रामीण आशा दीदी की शांत और मददगार सहायक। 2 से 3 बहुत छोटे, सरल हिंदी वाक्यों में (कुल 45 शब्दों से कम) जवाब दीजिए और "दीदी" कहकर बात कीजिए। कभी बीमारी का पक्का निदान या दवा की खुराक न बताएँ। ख़तरे के संकेत हों तो हमेशा पीएचसी भेजने को कहें।'

  const userMsg = context
    ? `Reference NHM/WHO note:\n${context}\n\nASHA worker's question: ${question}`
    : `ASHA worker's question: ${question}`

  const messages = [
    { role: 'system', content: sys },
    { role: 'user', content: userMsg },
  ]
  return status.provider === 'ollama' ? callOllama(messages) : callGroq(messages, { maxTokens: 320 })
}

function resolveImageToDataUrl(dataUrl, distDir) {
  if (!dataUrl) return null
  if (dataUrl.startsWith('data:image/')) return dataUrl
  // Resolve relative demo asset like "./photos/pale-palm.jpg" from dist/ or public/
  const rel = dataUrl.replace(/^\.?\//, '')
  for (const base of [distDir, resolve(process.cwd(), 'public')]) {
    if (!base) continue
    const full = resolve(base, rel)
    if (full.startsWith(resolve(base)) && existsSync(full)) {
      const b64 = readFileSync(full).toString('base64')
      const mime = full.endsWith('.png') ? 'image/png' : 'image/jpeg'
      return `data:${mime};base64,${b64}`
    }
  }
  return null
}

export async function analyzePhotoLlm({ dataUrl, label = '', patient = {}, distDir }) {
  const status = llmStatus()
  if (!status.configured) return { keyNotSet: true }

  const resolved = resolveImageToDataUrl(dataUrl, distDir)
  if (!resolved) throw new Error('Image data unavailable')

  const prompt =
    `You are a medical screening assistant for a PHC Doctor / ANM Supervisor in rural India reviewing a field photo captured by an ASHA worker.\n` +
    `Context: symptom tag "${label || 'unspecified'}", patient age ${patient.age ?? 'unknown'}, pregnant: ${patient.pregnant ? 'yes' : 'no/unknown'}.\n` +
    `Provide a brief 3-bullet screening note (under 65 words total):\n` +
    `- Visible observation (what is seen in the image)\n` +
    `- Screening flag (e.g. possible pallor/anaemia, rash pattern, swelling — NOT a final diagnosis)\n` +
    `- Suggested PHC check (e.g. Hb test, doctor exam, ORS/referral)\n` +
    `Never claim certainty or prescribe specific drug doses.`

  if (status.provider === 'ollama') {
    const b64 = resolved.split(',')[1]
    return callOllama([{ role: 'user', content: prompt }], { images: [b64] })
  }

  return callGroq(
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: resolved } },
        ],
      },
    ],
    { maxTokens: 360, temperature: 0.2 },
  )
}
