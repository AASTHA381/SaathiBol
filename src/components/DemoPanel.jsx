import { NOISE_TEST, SAMPLES } from '../lib/demo.js'
import { LEVEL } from '../lib/phrases.js'

export default function DemoPanel({ lang, onPlay, onNoise }) {
  return (
    <details className="card demo" open>
      <summary>
        🎭 डेमो मोड <small>Demo mode — works without a microphone</small>
      </summary>
      <p className="muted">
        {lang === 'en'
          ? 'Plays a scripted visit through the same speech, extraction and triage pipeline.'
          : 'बिना माइक के नमूना मरीज़ चलाइए। Scripted visit, same pipeline.'}
      </p>
      <div className="demo-list">
        {SAMPLES.map((s) => (
          <button key={s.id} className={`demo-btn ${s.level}`} onClick={() => onPlay(s)}>
            <span className="demo-name">▶ {s.name}</span>
            <span className="demo-blurb">{lang === 'en' ? s.blurb.en : s.blurb.hi}</span>
            <span className="demo-level">{LEVEL[s.level].label.en}</span>
          </button>
        ))}
        <button className="demo-btn noise" onClick={() => onNoise(NOISE_TEST.script)}>
          <span className="demo-name">▶ शोर वाला कमरा</span>
          <span className="demo-blurb">Noisy room: retry twice, then icons</span>
        </button>
      </div>
    </details>
  )
}
