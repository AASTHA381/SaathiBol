// Speech-to-text adapter backed by the browser Web Speech API.
//
// ADAPTER CONTRACT (implement this to swap in Whisper, Google STT, Bhashini, ...):
//   static isSupported(): boolean
//   start({ lang, onSpeechStart, onInterim(text), onResult(result), onEnd(), onError(code), onLevel? })
//   stop()   – stop capturing and deliver whatever was heard (used by hold-to-talk)
//   abort()  – stop immediately, deliver nothing
// For every start() the adapter must call exactly one of onResult / onEnd /
// onError, where result = { alternatives: [{ text, confidence }], confidence }
// and confidence is 0..1 or null when unknown. Audio is never retained.

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

export class WebSpeechAdapter {
  static id = 'web-speech'

  static isSupported() {
    return Boolean(SR)
  }

  constructor({ endpointMs = 1500 } = {}) {
    this.endpointMs = endpointMs
    this.rec = null
    this.cancel = null
  }

  start({ lang = 'hi-IN', onSpeechStart, onInterim, onResult, onEnd, onError }) {
    this.abort()
    const rec = new SR()
    rec.lang = lang
    rec.continuous = true // keep listening through natural pauses; we end it ourselves
    rec.interimResults = true
    rec.maxAlternatives = 3

    let results = []
    let done = false
    let started = false
    let timer = null
    const finish = () => {
      done = true
      clearTimeout(timer)
      if (this.rec === rec) this.rec = null
    }
    const markStart = () => {
      if (!started) {
        started = true
        onSpeechStart?.()
      }
    }

    rec.onspeechstart = markStart
    rec.onresult = (e) => {
      markStart()
      results = Array.from(e.results)
      onInterim?.(results.map((r) => r[0].transcript).join(' ').trim())
      clearTimeout(timer)
      timer = setTimeout(() => {
        try { rec.stop() } catch { /* already stopped */ }
      }, this.endpointMs)
    }
    rec.onerror = (e) => {
      if (done || e.error === 'no-speech' || e.error === 'aborted') return
      finish()
      onError?.(e.error)
    }
    rec.onend = () => {
      if (done) return
      finish()
      if (!results.length) return onEnd?.()
      const alternatives = []
      for (let k = 0; k < 3; k++) {
        if (!results.some((r) => r[k])) break
        const parts = results.map((r) => r[k] || r[0])
        const text = parts.map((p) => p.transcript.trim()).join(' ').trim()
        const confs = parts.map((p) => p.confidence).filter((c) => c > 0)
        const confidence = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : null
        if (text && !alternatives.some((a) => a.text === text)) alternatives.push({ text, confidence })
      }
      if (!alternatives.length) return onEnd?.()
      onResult?.({ alternatives, text: alternatives[0].text, confidence: alternatives[0].confidence })
    }

    this.rec = rec
    this.cancel = () => {
      done = true
      clearTimeout(timer)
    }
    try {
      rec.start()
    } catch {
      finish()
      onError?.('start-failed')
    }
  }

  stop() {
    try { this.rec?.stop() } catch { /* ignore */ }
  }

  abort() {
    this.cancel?.()
    const rec = this.rec
    this.rec = null
    this.cancel = null
    if (rec) {
      rec.onresult = rec.onend = rec.onerror = rec.onspeechstart = null
      try { rec.abort() } catch { /* ignore */ }
    }
  }
}
