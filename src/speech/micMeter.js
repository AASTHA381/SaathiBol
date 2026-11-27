// Live microphone level + ambient-noise estimate. It only *measures* the
// signal with an AnalyserNode; nothing is recorded, buffered or uploaded.

export class MicMeter {
  constructor() {
    this.level = 0
    this.stream = null
    this.ctx = null
    this.timer = null
    this.reset()
  }

  reset() {
    this.t0 = Date.now()
    this.speechStarted = false
    this.ambientSum = 0
    this.ambientN = 0
  }

  markSpeech() {
    this.speechStarted = true
  }

  set(level) {
    this.level = level
    this.sample(level)
  }

  sample(level) {
    // Ambient noise = average level before speech starts, ignoring the first
    // 400 ms so the tail of our own spoken prompt is not counted.
    if (!this.speechStarted && Date.now() - this.t0 > 400) {
      this.ambientSum += level
      this.ambientN++
    }
  }

  get ambient() {
    return this.ambientN ? this.ambientSum / this.ambientN : 0
  }

  get noisy() {
    return this.ambientN >= 5 && this.ambient > 0.4
  }

  async start() {
    if (this.stream || !navigator.mediaDevices?.getUserMedia) return false
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
      })
      const AC = window.AudioContext || window.webkitAudioContext
      this.ctx = new AC()
      const src = this.ctx.createMediaStreamSource(this.stream)
      const an = this.ctx.createAnalyser()
      an.fftSize = 512
      src.connect(an)
      const buf = new Uint8Array(an.fftSize)
      this.timer = setInterval(() => {
        an.getByteTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += ((v - 128) / 128) ** 2
        const raw = Math.min(1, Math.sqrt(sum / buf.length) * 5)
        this.level = this.level * 0.6 + raw * 0.4
        this.sample(this.level)
      }, 80)
      return true
    } catch {
      this.stop()
      return false
    }
  }

  stop() {
    clearInterval(this.timer)
    this.timer = null
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.ctx?.close().catch(() => {})
    this.ctx = null
    this.level = 0
  }
}
