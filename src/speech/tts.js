import { P } from '../lib/phrases.js'
import { hasClip, loadClipManifest, playClip, primeAudio, stopClip } from './clips.js'

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null

loadClipManifest()

// Chrome drops an utterance's events (and sometimes its audio) if the object is garbage-collected mid-speech.
const alive = new Set()
let speechGen = 0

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

export async function pickVoice(lang, { exclude = [] } = {}) {
  const voices = await loadVoices()
  const allowed = voices.filter((v) => !exclude.includes(v.name))
  // Prefer local voices first (Google remote voices can stall silently in Chrome).
  for (const localOnly of [true, false]) {
    for (const loc of LOCALES[lang]) {
      const v = allowed.find((x) => matches(x, loc) && (!localOnly || x.localService))
      if (v) return v
    }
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

// Call this synchronously inside a tap handler. Only primes the <audio> element;
// queuing a dummy '.' into speechSynthesis wedges Chrome's queue on macOS.
export function primeTts() {
  primeAudio()
}

export function cancelSpeech() {
  speechGen++
  stopClip()
  if (synth && (synth.speaking || synth.pending)) synth.cancel()
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// Speaks one utterance via speechSynthesis. Resolves true if it actually started
// speaking, false if it stalled or errored before starting.
async function speakUtterance(text, { locale, voice, rate }) {
  if (!synth || !text) return false
  if (synth.speaking || synth.pending) {
    synth.cancel()
    // Chrome drops the next speak() if called in the same tick as cancel().
    await delay(60)
  }
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = locale
    if (voice) u.voice = voice
    u.rate = rate
    u.pitch = 1
    u.volume = 1
    alive.add(u)
    let started = false
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      alive.delete(u)
      clearTimeout(timeout)
      clearTimeout(stallTimer)
      resolve(ok)
    }
    const stallTimer = setTimeout(() => {
      if (!started) {
        try { synth.cancel() } catch { /* ignore */ }
        finish(false)
      }
    }, 1800)
    const timeout = setTimeout(() => finish(started), 3500 + text.length * 130)
    u.onstart = () => {
      started = true
      setStatus({ blocked: false })
    }
    u.onend = () => finish(true)
    u.onerror = () => finish(started)
    try {
      synth.resume()
      synth.speak(u)
    } catch {
      finish(false)
    }
  })
}

// Speaks one phrase { hi, rom, en }. Resolves when it has been spoken (or after
// a safety timeout, since some browsers never fire `end`). Never rejects.
export async function speakText(phrase, { lang = 'hi', rate = 0.9 } = {}) {
  if (!phrase) return
  const gen = ++speechGen
  // Fixed sentences have a recorded clip: it plays on any browser, with or without a Hindi voice.
  const clipText = lang === 'en' ? phrase.en : phrase.hi
  await loadClipManifest()
  if (gen !== speechGen) return
  if (hasClip(lang, clipText)) {
    const r = await playClip(lang, clipText)
    if (r === 'ok') {
      setStatus({ blocked: false })
      return
    }
  }
  if (!synth || gen !== speechGen) return

  let text = clipText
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
  if (!text || gen !== speechGen) return

  const ok = await speakUtterance(text, { locale, voice, rate })
  if (ok || gen !== speechGen) return

  // First voice stalled: try another voice once (a different Hindi voice, or English fallback).
  const altVoice =
    (voice && (await pickVoice(lang, { exclude: [voice.name] }))) ||
    (lang === 'hi' ? await pickVoice('en') : null)
  if (altVoice && gen === speechGen) {
    const altText = lang === 'hi' && !matches(altVoice, 'hi') ? phrase.rom || phrase.en : text
    const altOk = await speakUtterance(altText, { locale: altVoice.lang || locale, voice: altVoice, rate })
    if (altOk || gen !== speechGen) return
  }

  // Browser speechSynthesis stalled on a dynamic read-back (e.g. a patient's name).
  // Fall back to a pre-recorded confirmation clip so the ASHA still hears a voice prompt.
  if (gen === speechGen && /(?:सही है\?|correct\?)\s*$/i.test(clipText)) {
    const fallbackText = lang === 'en' ? P.checkScreen.en : P.checkScreen.hi
    if (hasClip(lang, fallbackText)) {
      const r = await playClip(lang, fallbackText)
      if (r === 'ok') {
        setStatus({ blocked: false })
        return
      }
    }
  }

  if (gen === speechGen) setStatus({ blocked: true })
}
