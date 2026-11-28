// Gentle Web Audio API earcons ("chimes") so an ASHA worker looking at the
// patient or holding her register always hears when the mic turns on, when her
// voice was captured, and when the case is saved. Never stores or records audio.

let ctx = null

function getCtx() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function playNotes(notes) {
  const c = getCtx()
  if (!c) return
  try {
    let t = c.currentTime + 0.01
    for (const [freq, dur, gain = 0.08] of notes) {
      const osc = c.createOscillator()
      const g = c.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(gain, t + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(g)
      g.connect(c.destination)
      osc.start(t)
      osc.stop(t + dur + 0.02)
      t += dur * 0.85
    }
  } catch {
    /* ignore audio context restrictions */
  }
}

export const playListenChime = () => playNotes([[523.25, 0.09], [659.25, 0.11]]) // gentle C5 -> E5 ("your turn")
export const playHeardChime = () => playNotes([[783.99, 0.08, 0.06]]) // soft G5 ("got it")
export const playSavedChime = () => playNotes([[523.25, 0.09], [659.25, 0.09], [783.99, 0.16]]) // warm C5-E5-G5 triad
