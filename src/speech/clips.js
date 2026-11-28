import { clipId } from '../lib/hash.js'

// Pre-generated audio for fixed sentences (see scripts/generate-audio.mjs).
// One shared <audio> element is reused so a single tap unlocks playback on
// browsers that only allow audio after a user gesture.
const BASE = `${import.meta.env.BASE_URL}audio/`
let manifest = null
const audio = typeof Audio !== 'undefined' ? new Audio() : null
let loading = null
let finishCurrent = null // resolves the promise of the clip that is playing

export function loadClipManifest() {
  loading ??= fetch(`${BASE}manifest.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { clips: [] }))
    .then((m) => {
      manifest = new Set(m.clips)
    })
    .catch(() => {
      manifest = new Set()
    })
  return loading
}

export const hasClip = (lang, text) => Boolean(manifest && text && manifest.has(clipId(lang, text)))

// Call synchronously inside a tap: a silent play() unlocks the element.
export function primeAudio() {
  if (!audio) return
  try {
    audio.muted = true
    audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
    const p = audio.play()
    p?.catch(() => {})
    audio.muted = false
  } catch {
    /* ignore */
  }
}

export function stopClip() {
  if (!audio) return
  audio.pause()
  finishCurrent?.('ok')
}

// Resolves 'ok' when the clip played to the end, 'failed' if the browser refused or it errored.
export function playAudioUrl(url) {
  return new Promise((resolve) => {
    if (!audio) return resolve('failed')
    let done = false
    const finish = (r) => {
      if (done) return
      done = true
      clearTimeout(timer)
      audio.onended = audio.onerror = null
      if (finishCurrent === finish) finishCurrent = null
      resolve(r)
    }
    finishCurrent?.('ok')
    finishCurrent = finish
    const timer = setTimeout(() => finish('ok'), 60000)
    audio.muted = false
    audio.volume = 1
    audio.onended = () => finish('ok')
    audio.onerror = () => finish('failed')
    audio.src = url
    audio.play().catch(() => finish('failed'))
  })
}

export function playClip(lang, text) {
  return playAudioUrl(`${BASE}${clipId(lang, text)}.mp3`)
}

// Live neural TTS via /api/tts (hi-IN-SwaraNeural / en-IN-NeerjaNeural) for
// dynamic Groq answers and custom patient names. Falls back gracefully offline.
export async function playLiveTts(lang, text) {
  if (!audio || !text || (typeof navigator !== 'undefined' && !navigator.onLine)) return 'failed'
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang, text }),
    })
    if (!res.ok) return 'failed'
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    try {
      return await playAudioUrl(blobUrl)
    } finally {
      URL.revokeObjectURL(blobUrl)
    }
  } catch {
    return 'failed'
  }
}
