const synth = typeof window !== 'undefined' ? window.speechSynthesis : null

export const ttsAvailable = () => Boolean(synth)

// ---- status shared with the UI ------------------------------------------------
// mode: 'hi' (Hindi voice), 'fallback' (no Hindi voice: Roman Hindi read by an
// English voice), 'none' (no speech engine). blocked: the browser accepted the
// text but never started speaking (silent switch, muted tab, no user gesture).
let status = { mode: synth ? 'hi' : 'none', blocked: false, voiceName: '' }
const listeners = new Set()
const setStatus = (patch) => {
  const next = { ...status, ...patch }
  if (next.mode === status.mode && next.blocked === status.blocked && next.voiceName === status.voiceName) return
  status = next
  listeners.forEach((fn) => fn(status))
}
export const getTtsStatus = () => status
export function subscribeTts(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// ---- voices ---------------------------------------------------------------------
let voicesPromise = null
function loadVoices() {
  if (!synth) return Promise.resolve([])
  voicesPromise ??= new Promise((resolve) => {
    const have = synth.getVoices()
    if (have.length) return resolve(have)
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1200)
  })
  return voicesPromise
}

const matches = (v, loc) => v.lang.replace('_', '-').toLowerCase().startsWith(loc.toLowerCase())
const LOCALES = { hi: ['hi-IN', 'hi'], en: ['en-IN', 'en-GB', 'en-US', 'en'] }

export async function pickVoice(lang) {
  const voices = await loadVoices()
  for (const loc of LOCALES[lang]) {
    const v = voices.find((x) => matches(x, loc))
    if (v) return v
  }
  return null
}

export async function checkVoices() {
  const voices = await loadVoices()
  if (!synth) return setStatus({ mode: 'none' })
  const hindi = voices.find((v) => matches(v, 'hi'))
  // Android Chrome often reports no voices until the first utterance but still speaks Hindi.
  setStatus({ mode: hindi || voices.length === 0 ? 'hi' : 'fallback', voiceName: hindi?.name || '' })
}

// Call this synchronously inside a tap handler. Some browsers (notably Safari)
// only allow speech that was unlocked by a user gesture.
export function primeTts() {
  if (!synth) return
  try {
    synth.cancel()
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    synth.speak(u)
  } catch {
    /* ignore */
  }
}

export function cancelSpeech() {
  synth?.cancel()
}

// Speaks one phrase { hi, rom, en }. Resolves when it has been spoken (or after
// a safety timeout, since some browsers never fire `end`). Never rejects.
export async function speakText(phrase, { lang = 'hi', rate = 0.9 } = {}) {
  if (!synth || !phrase) return
  let text = lang === 'en' ? phrase.en : phrase.hi
  let locale = lang === 'en' ? 'en-IN' : 'hi-IN'
  let voice = await pickVoice(lang)
  if (lang === 'hi' && !voice) {
    const voices = await loadVoices()
    if (voices.length > 0) {
      // No Hindi voice installed: read the Roman-Hindi line with an English voice so it is still audible.
      voice = await pickVoice('en')
      text = phrase.rom || phrase.en
      locale = voice?.lang || 'en-IN'
    }
  }
  if (!text) return
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = locale
    if (voice) u.voice = voice
    u.rate = rate
    u.pitch = 1
    u.volume = 1
    let started = false
    const blockedTimer = setTimeout(() => {
      if (!started) setStatus({ blocked: true })
    }, 2200)
    const timeout = setTimeout(finish, 3500 + text.length * 130)
    function finish() {
      clearTimeout(timeout)
      clearTimeout(blockedTimer)
      resolve()
    }
    u.onstart = () => {
      started = true
      setStatus({ blocked: false })
    }
    u.onend = finish
    u.onerror = finish
    try {
      synth.resume()
      synth.speak(u)
    } catch {
      finish()
    }
  })
}
