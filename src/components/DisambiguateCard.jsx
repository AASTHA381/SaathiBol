import { LEVEL, agePhrase } from '../lib/phrases.js'
import { SYMPTOMS } from '../lib/symptoms.js'

function ago(iso) {
  const h = Math.round((Date.now() - new Date(iso)) / 3600000)
  if (h < 1) return 'just now'
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

// Shown when a spoken name matches one or more existing patients in the database
// (e.g. two Geetas in Rampur). Displays the patient's photo/portrait, age,
// village, and last visit so the ASHA can confirm "Haan" or "Nahi".
export default function DisambiguateCard({ info, lang, onAnswer }) {
  if (!info) return null
  const { candidate: c, index, total } = info
  const age = agePhrase(c)
  const last = c.lastVisit
  const t = (hi, en) => (lang === 'en' ? en : hi)

  return (
    <section className="card disambig" aria-label="Confirm returning patient">
      <div className="disambig-head">
        <span>🔁 {t('पहचान पुष्टि', 'Confirm patient')}</span>
        {total > 1 && <span className="disambig-count">{index + 1} / {total}</span>}
      </div>

      {c.avatar ? (
        <img className="disambig-img" src={c.avatar} alt={c.name} />
      ) : (
        <div className="disambig-avatar-fallback" aria-hidden>
          {c.age != null && c.age < 5 ? '👧🏽' : c.pregnant ? '🤰🏽' : '🧑🏽'}
        </div>
      )}

      <div className="disambig-info">
        <div className="disambig-name">{c.name}</div>
        <div className="disambig-meta">
          {age ? age[lang === 'en' ? 'en' : 'hi'] : ''}
          {c.village ? ` · 📍 ${c.village}` : ''}
          {c.pregnant ? ` · 🤰 ${t('गर्भवती', 'Pregnant')}` : ''}
        </div>
        {last && (
          <div className="disambig-last">
            <span className={`badge ${last.level}`}>{LEVEL[last.level].label.en}</span>
            <span>{t('पिछली विज़िट:', 'Last visit:')} {ago(last.createdAt)}</span>
          </div>
        )}
        {last?.patient?.symptoms?.length > 0 && (
          <div className="chips">
            {last.patient.symptoms.map((id) => (
              <span key={id} className="chip soft">
                {SYMPTOMS[id].icon} {SYMPTOMS[id][lang === 'en' ? 'en' : 'hi']}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="yesno">
        <button className="yes" onClick={() => onAnswer(true)}>
          {t('हाँ, यही हैं', 'Yes, same patient')}
        </button>
        <button className="no" onClick={() => onAnswer(false)}>
          {index + 1 < total ? t('नहीं, अगली दिखाएँ', 'No, show next') : t('नहीं, नया मरीज़', 'No, new patient')}
        </button>
      </div>
    </section>
  )
}
