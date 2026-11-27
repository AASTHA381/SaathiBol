const synth = typeof window !== 'undefined' ? window.speechSynthesis : null

export const ttsAvailable = () => Boolean(synth)

let voicesPromise = null
function loadVoices() {
  if (!synth) return Promise.resolve([])
  voicesPromise ??= new Promise((resolve) => {
    const have = synth.getVoices()
    if (have.length) return resolve(have)
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 800)
  })
  return voicesPromise
}

const LOCALES = { hi: ['hi-IN', 'hi'], en: ['en-IN', 'en-GB', 'en-US', 'en'] }

export async function pickVoice(lang) {
  const voices = await loadVoices()
  for (const loc of LOCALES[lang]) {
    const v = voices.find((x) => x.lang.replace('_', '-').toLowerCase().startsWith(loc.toLowerCase()))
    if (v) return v
  }
  return null
}

export async function hasVoiceFor(lang) {
  return Boolean(await pickVoice(lang))
}

export function cancelSpeech() {
  synth?.cancel()
}

// Resolves when the sentence has been spoken (or after a safety timeout, since
// some browsers never fire `end`). Never rejects.
export async function speakText(text, { lang = 'hi', rate = 0.9 } = {}) {
  if (!synth || !text) return
  const voice = await pickVoice(lang)
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
    if (voice) u.voice = voice
    u.rate = rate
    u.pitch = 1
    const timeout = setTimeout(finish, 2500 + text.length * 120)
    function finish() {
      clearTimeout(timeout)
      resolve()
    }
    u.onend = finish
    u.onerror = finish
    synth.speak(u)
  })
}
