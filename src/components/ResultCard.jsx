import { useRef, useState } from 'react'
import { DISCLAIMER, LEVEL, pick, reasonPhrase } from '../lib/phrases.js'
import { updateCaseAvatar } from '../lib/storage.js'
import { SYMPTOMS } from '../lib/symptoms.js'
import { compressImageFile } from './PhotoCapture.jsx'

export default function ResultCard({ c, lang, onReplay, onNew, online }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const info = LEVEL[c.level]
  const reason = reasonPhrase(c.rule, c.triggers, c.patient)
  const t = (hi, en) => (lang === 'en' ? en : hi)
  const icon = { urgent: '🚨', phc: '🏥', home: '🏠' }[c.level]

  const onAvatarFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const dataUrl = await compressImageFile(file)
      updateCaseAvatar(c.id, dataUrl)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`result ${c.level}`} aria-live="polite">
      <div className="result-icon" aria-hidden>{icon}</div>
      <div className="result-label">{pick(info.label, lang)}</div>
      {lang === 'hi' && <div className="result-label-sub">{info.label.rom}</div>}
      <div className="result-action">{pick(info.action, lang)}</div>
      <div className="result-reason">
        {pick(reason, lang)}
        {c.triggers.length > 0 && <span> {c.triggers.map((id) => SYMPTOMS[id].icon).join(' ')}</span>}
      </div>
      {c.protocolSource && (
        <div className="result-protocol">
          {c.protocol ? pick(c.protocol, lang) : ''} · {c.protocolSource}
        </div>
      )}
      {c.patient.private && (
        <div className="result-private">
          🔒 {t('निजी बात दर्ज है। अकेले में, चुपचाप सलाह दीजिए।', 'A private matter is noted. Advise quietly and in private.')}
        </div>
      )}
      {!c.patient.private && (
        <div className="result-avatar-box">
          <input ref={inputRef} type="file" accept="image/*" capture="user" className="sr-only" onChange={onAvatarFile} />
          {c.patient.avatar && <img className="result-avatar" src={c.patient.avatar} alt={c.patient.name || 'Patient'} />}
          <button type="button" className="result-avatar-btn" disabled={busy} onClick={() => inputRef.current?.click()}>
            🤳 {busy ? t('फ़ोटो सेव हो रही है…', 'Saving photo…') : c.patient.avatar ? t('मरीज़ की फ़ोटो बदलें', 'Change patient photo') : t('मरीज़ की फ़ोटो जोड़ें', 'Add patient photo')}
          </button>
        </div>
      )}
      <div className="demo-line">
        <strong>{DISCLAIMER.en}</strong>
        {lang === 'hi' && <div>{DISCLAIMER.hi}</div>}
      </div>
      <div className="result-meta">
        {c.synced
          ? t('✓ ANM को भेजा गया', '✓ Sent to ANM')
          : online
            ? t('⏳ भेज रहे हैं…', '⏳ Sending…')
            : t('📴 इंटरनेट आने पर भेजेंगे', '📴 Saved. Will sync when online')}
      </div>
      <div className="result-actions">
        <button onClick={onReplay}>🔊 {t('दोबारा सुनें', 'Replay')}</button>
        <button className="primary" onClick={onNew}>➕ {t('नया मरीज़', 'New patient')}</button>
      </div>
    </section>
  )
}
