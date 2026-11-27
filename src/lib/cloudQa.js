// Optional cloud Q&A. Nothing here is required to run the app: without a key
// configured the panel shows a "key not set" message and everything else keeps
// working. Set VITE_QA_API_URL (and optionally VITE_QA_API_KEY) at build time;
// the endpoint receives POST { question, lang } and returns { answer }.
// See .env.example.

export class KeyNotSetError extends Error {}
export class OfflineError extends Error {}

export const qaConfig = () => ({
  url: import.meta.env.VITE_QA_API_URL || '',
  key: import.meta.env.VITE_QA_API_KEY || '',
})

export const qaConfigured = () => Boolean(qaConfig().url)

export async function askCloud(question, lang = 'hi') {
  const { url, key } = qaConfig()
  if (!url) throw new KeyNotSetError('key not set')
  if (!navigator.onLine) throw new OfflineError('offline')
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ question, lang }),
  })
  if (!res.ok) throw new Error(`Request failed (${res.status})`)
  const data = await res.json()
  return String(data.answer ?? data.text ?? '').trim()
}

export const SUGGESTED_QUESTIONS = [
  { hi: 'बच्चे को दस्त हों तो क्या करें?', en: 'What to do if a child has diarrhoea?' },
  { hi: 'गर्भवती को बुखार हो तो क्या करें?', en: 'What to do if a pregnant woman has fever?' },
  { hi: 'बच्चे की साँस तेज़ चल रही है', en: 'A child is breathing fast' },
]
