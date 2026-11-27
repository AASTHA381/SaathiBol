// Scripted speech adapter for demo mode. It "speaks" the next scripted
// utterance word by word, so the live patient card and the level meter behave
// as they would with a real microphone, and no microphone is needed.

export class MockAdapter {
  static id = 'mock'

  static isSupported() {
    return true
  }

  constructor(script = []) {
    this.queue = [...script]
    this.timers = []
  }

  push(...utts) {
    this.queue.push(...utts)
  }

  start({ onSpeechStart, onInterim, onResult, onLevel }) {
    this.abort()
    const next = this.queue[0]
    const at = (ms, fn) => this.timers.push(setTimeout(fn, ms))
    const tick = setInterval(() => onLevel?.(next && this.speaking ? 0.35 + Math.random() * 0.45 : 0.04 + Math.random() * 0.06), 90)
    this.timers.push(tick)
    this.speaking = false
    if (!next) return // nothing scripted: behaves like silence
    const words = next.text.split(/\s+/)
    at(1000, () => {
      this.speaking = true
      onSpeechStart?.()
    })
    words.forEach((_, i) => at(1100 + i * 170, () => onInterim?.(words.slice(0, i + 1).join(' '))))
    at(1300 + words.length * 170, () => {
      this.speaking = false
      this.queue.shift()
      onResult?.({
        text: next.text,
        confidence: next.confidence ?? 0.9,
        noisy: Boolean(next.noisy),
        alternatives: [{ text: next.text, confidence: next.confidence ?? 0.9 }],
      })
      this.abort()
    })
  }

  stop() {}

  abort() {
    this.timers.forEach((t) => {
      clearTimeout(t)
      clearInterval(t)
    })
    this.timers = []
    this.speaking = false
  }
}
