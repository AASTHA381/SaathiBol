import { DISCLAIMER, LEVEL, pick, reasonPhrase } from '../lib/phrases.js'
import { SYMPTOMS } from '../lib/symptoms.js'

export default function ResultCard({ c, lang, onReplay, onNew, onDashboard, online }) {
  const info = LEVEL[c.level]
  const reason = reasonPhrase(c.rule, c.triggers, c.patient)
  const t = (hi, en) => (lang === 'en' ? en : hi)
  const icon = { urgent: '🚨', phc: '🏥', home: '🏠' }[c.level]
  return (
    <section className={`result ${c.level}`} aria-live="polite">
      <div className="result-icon" aria-hidden>{icon}</div>
      <div className="result-label">{pick(info.label, lang)}</div>
      {lang === 'hi' && <div className="result-label-sub">{info.label.rom}</div>}
      <div className="result-action">{pick(info.action, lang)}</div>
      <div className="result-reason">
        {pick(reason, lang)}
        {c.triggers.length > 0 && <span> {c.triggers.map((t) => SYMPTOMS[t].icon).join(' ')}</span>}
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
        <button onClick={onDashboard}>{t('ANM डैशबोर्ड', 'ANM dashboard')}</button>
        <button className="primary" onClick={onNew}>➕ {t('नया मरीज़', 'New patient')}</button>
      </div>
    </section>
  )
}
