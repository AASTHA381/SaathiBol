// Swappable Speech-to-Text adapter backed by /api/transcribe (supports Wispr
// Flow REST API when WISPR_API_KEY is set, or Groq Whisper when GROQ_API_KEY is
// set). Follows the exact same contract as WebSpeechAdapter.js.
// Audio is recorded only in memory for the single utterance, sent directly to
// /api/transcribe, and immediately discarded (never stored).

export class WisprFlowAdapter {
  static id = 'wispr-flow'

  static isSupported() {
    return typeof window !== 'undefined' && Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia)
  }

  constructor({ maxMs = 12000 } = {}) {
    this.maxMs = maxMs
    this.recorder = null
    this.stream = null
    this.timer = null
    this.aborted = false
  }

  async start({ lang = 'hi-IN', onSpeechStart, onResult, onEnd, onError }) {
    this.abort()
    this.aborted = false
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (this.aborted) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      this.stream = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks = []
      rec.ondataavailable = (e) => {
        if (e.data?.size) chunks.push(e.data)
      }
      rec.onstop = async () => {
        this.cleanupStream()
        if (this.aborted) return
        if (!chunks.length) return onEnd?.()
        try {
          const blob = new Blob(chunks, { type: mimeType || 'audio/webm' })
          const buf = await blob.arrayBuffer()
          const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)))
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: b64, mimeType: blob.type, lang }),
          })
          const data = await res.json().catch(() => ({}))
          if (!res.ok || data.keyNotSet) return onError?.('stt-unavailable')
          const text = String(data.text || '').trim()
          if (!text) return onEnd?.()
          onResult?.({ text, confidence: 0.92, alternatives: [{ text, confidence: 0.92 }] })
        } catch {
          onError?.('network')
        }
      }
      this.recorder = rec
      rec.start()
      onSpeechStart?.()
      this.timer = setTimeout(() => this.stop(), this.maxMs)
    } catch {
      this.cleanupStream()
      onError?.('not-allowed')
    }
  }

  stop() {
    clearTimeout(this.timer)
    if (this.recorder && this.recorder.state === 'recording') {
      try { this.recorder.stop() } catch { /* ignore */ }
    }
  }

  cleanupStream() {
    clearTimeout(this.timer)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.recorder = null
  }

  abort() {
    this.aborted = true
    clearTimeout(this.timer)
    if (this.recorder && this.recorder.state === 'recording') {
      try { this.recorder.stop() } catch { /* ignore */ }
    }
    this.cleanupStream()
  }
}
