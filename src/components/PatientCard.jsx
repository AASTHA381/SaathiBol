import { agePhrase, durationPhrase, pick } from '../lib/phrases.js'
import { SYMPTOMS, symptomLabel } from '../lib/symptoms.js'

export const maskName = (n) =>
  n
    .split(/\s+/)
    .map((w) => w[0] + '•'.repeat(Math.max(2, w.length - 1)))
    .join(' ')

const TEMP = { high: ['तेज़', 'high'], mild: ['हल्का', 'mild'], normal: ['सामान्य', 'normal'] }

function Row({ label, sub, children, filled }) {
  return (
    <div className={`field ${filled ? 'filled' : ''}`}>
      <div className="field-label">
        {label} <small>{sub}</small>
      </div>
      <div className="field-value">{filled ? children : <span className="blank">—</span>}</div>
    </div>
  )
}

export default function PatientCard({ patient: p, lang, privateMode, live }) {
  const age = agePhrase(p)
  const dur = durationPhrase(p.durationDays)
  const temp = p.tempLevel ? TEMP[p.tempLevel] : null
  return (
    <section className={`card patient ${live ? 'live' : ''}`} aria-label="Patient card">
      <h2>
        मरीज़ कार्ड <small>Patient card</small>
        {live && <span className="live-pill">LIVE</span>}
      </h2>
      <Row label="नाम" sub="Name" filled={Boolean(p.name)}>
        {p.name && (privateMode ? maskName(p.name) : p.name)}
      </Row>
      <Row label="गाँव" sub="Village" filled={Boolean(p.village)}>
        {p.village}
      </Row>
      <Row label="उम्र" sub="Age" filled={Boolean(age)}>
        {age && pick(age, lang)}
      </Row>
      <Row label="तकलीफ़" sub="Symptoms" filled={p.symptoms.length > 0}>
        <div className="chips">
          {p.symptoms.map((id) => (
            <span key={id} className="chip">
              {SYMPTOMS[id].icon} {symptomLabel(id, lang === 'en' ? 'en' : 'hi')}
            </span>
          ))}
        </div>
      </Row>
      <Row label="कितने दिन" sub="Duration" filled={dur != null}>
        {dur && pick(dur, lang).replace(/^for /, '')}
      </Row>
      <Row label="गर्भावस्था" sub="Pregnancy" filled={p.pregnant != null}>
        {p.pregnant ? '🤰 ' + (lang === 'en' ? 'Pregnant' : 'गर्भवती') : lang === 'en' ? 'Not pregnant' : 'गर्भवती नहीं'}
      </Row>
      {p.private && <div className="private-note">🔒 {lang === 'en' ? 'Private matter: kept confidential' : 'निजी बात: गोपनीय रखी गई'}</div>}
      {(temp || p.denied.length > 0) && (
        <div className="extras">
          {temp && <span className="chip soft">🌡️ {lang === 'en' ? temp[1] : temp[0]} {p.tempValue ? `(${p.tempValue})` : ''}</span>}
          {p.denied.map((id) => (
            <span key={id} className="chip soft">✕ {symptomLabel(id, lang === 'en' ? 'en' : 'hi')}</span>
          ))}
        </div>
      )}
    </section>
  )
}
