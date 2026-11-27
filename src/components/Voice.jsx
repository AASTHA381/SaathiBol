import { useEffect, useRef, useState } from 'react'
import { pick } from '../lib/phrases.js'

const BARS = 14

export function LevelMeter({ meter, active }) {
  const bars = useRef([])
  const [noisy, setNoisy] = useState(false)

  useEffect(() => {
    if (!active) {
      bars.current.forEach((b) => b && (b.style.transform = 'scaleY(0.08)'))
      return
    }
    let raf
    let last = 0
    const loop = (t) => {
      const lvl = meter.level
      bars.current.forEach((b, i) => {
        if (!b) return
        const wobble = 0.55 + 0.45 * Math.sin(t / 110 + i * 0.9)
        b.style.transform = `scaleY(${Math.max(0.08, Math.min(1, lvl * wobble * 1.6))})`
      })
      if (t - last > 400) {
        last = t
        setNoisy(meter.noisy)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active, meter])

  return (
    <div className="meter-wrap" aria-label="Microphone level">
      <div className={`meter ${active ? 'on' : ''}`}>
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} ref={(el) => (bars.current[i] = el)} />
        ))}
      </div>
      {active && noisy && <div className="noise-warn">🔊 शोर ज़्यादा है · Too noisy</div>}
    </div>
  )
}

export function RecordingBadge({ on }) {
  return (
    <div className={`rec-badge ${on ? 'on' : ''}`} role="status">
      <span className="dot" />
      {on ? 'रिकॉर्डिंग चालू · Recording (audio is not saved)' : 'माइक बंद · Mic off'}
    </div>
  )
}

export function ReplyBox({ say, lang, onReplay, canReplay }) {
  return (
    <section className="reply" aria-live="polite">
      <div className="reply-lines">
        {say.map((ph, i) => (
          <div key={i} className="reply-line">
            <div className={`reply-main ${lang === 'en' ? 'en' : ''}`}>{pick(ph, lang)}</div>
            {lang === 'hi' && <div className="reply-rom">{ph.rom}</div>}
          </div>
        ))}
      </div>
      <button className="replay" onClick={onReplay} disabled={!canReplay} aria-label="Replay">
        🔊 <span>दोबारा सुनें · Replay</span>
      </button>
    </section>
  )
}

const STATUS_TEXT = {
  idle: ['माइक दबाइए और बोलिए', 'Tap the mic and speak'],
  speaking: ['साथी बोल रहा है…', 'Saathi is speaking…'],
  listening: ['सुन रहा हूँ — बोलिए', 'Listening — please speak'],
  hearing: ['आवाज़ आ रही है…', 'Hearing you…'],
  waiting: ['बटन दबाकर रखिए और बोलिए', 'Hold the button and speak'],
}

export function MicButton({ status, running, ptt, onToggle, onPressStart, onPressEnd, lang }) {
  const text = STATUS_TEXT[status === 'idle' && ptt ? 'waiting' : status] || STATUS_TEXT.idle
  const listening = status === 'listening' || status === 'hearing'
  const holdMode = ptt && running

  const handlers = holdMode
    ? {
        onPointerDown: (e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          onPressStart()
        },
        onPointerUp: onPressEnd,
        onPointerCancel: onPressEnd,
        onContextMenu: (e) => e.preventDefault(),
      }
    : { onClick: onToggle }

  return (
    <div className="mic-area">
      <button
        className={`mic ${status} ${running ? 'running' : ''} ${listening ? 'live' : ''}`}
        aria-label={running ? 'Stop' : 'Start talking'}
        aria-pressed={running}
        {...handlers}
      >
        {running && !holdMode ? (
          <svg viewBox="0 0 24 24" width="64" height="64" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="72" height="72" aria-hidden>
            <path fill="currentColor" d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm-6-4a1 1 0 1 0-2 0 8 8 0 0 0 7 7.94V21H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-2.06A8 8 0 0 0 20 11a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z" />
          </svg>
        )}
      </button>
      <div className="mic-status">{lang === 'en' ? text[1] : text[0]}</div>
      {lang !== 'en' && <div className="mic-status-sub">{text[1]}</div>}
    </div>
  )
}
