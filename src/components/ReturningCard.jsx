import { LEVEL, agePhrase } from '../lib/phrases.js'
import { SYMPTOMS } from '../lib/symptoms.js'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from '../lib/vaccines.js'

function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000)
  if (m < 60) return `${Math.max(m, 1)} min ago`
  const h = Math.round(m / 60)
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

// Shown as soon as a spoken name matches a saved visit.
export default function ReturningCard({ visits, lang, vaccines = {} }) {
  const last = visits[0]
  const p = last.patient
  const age = agePhrase(p)
  const months = ageInMonths(p)
  const vaxKey = patientVaccineKey(p)
  const vax = months != null ? evaluateVaccines(months, (vaxKey && vaccines[vaxKey]) || []) : null
  const t = (hi, en) => (lang === 'en' ? en : hi)
  return (
    <section className={`returning ${last.level}`} aria-label="Returning patient">
      <div className="returning-title">
        🔁 {t('पहले भी आ चुके हैं', 'Returning patient')} <small>· {visits.length} {t('पिछली विज़िट', visits.length === 1 ? 'earlier visit' : 'earlier visits')}</small>
      </div>
      <div className="returning-body">
        <span className={`badge ${last.level}`}>{LEVEL[last.level].label.en}</span>
        <span>{ago(last.createdAt)}</span>
        {age && <span>· {age[lang === 'en' ? 'en' : 'hi']}</span>}
        {p.village && <span>· 📍 {p.village}</span>}
        {p.pregnant && <span>· 🤰 {t('गर्भवती थीं', 'was pregnant')}</span>}
        {vax && vax.overdue.length > 0 && (
          <span className="vax-pill overdue">💉 {vax.overdue.length} {t('टीके बाकी', 'vaccines overdue')}</span>
        )}
      </div>
      <div className="chips">
        {p.symptoms.map((id) => (
          <span key={id} className="chip soft">{SYMPTOMS[id].icon} {SYMPTOMS[id][lang === 'en' ? 'en' : 'hi']}</span>
        ))}
      </div>
      <p className="muted tiny">{t('पुरानी जानकारी सिर्फ़ याद दिलाने के लिए है। आज की हालत पूछी जाएगी।', "Past details are only a reminder. Today's condition is still asked.")}</p>
    </section>
  )
}
