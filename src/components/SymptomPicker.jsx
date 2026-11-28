import { useState } from 'react'
import { SYMPTOMS, SYMPTOM_IDS } from '../lib/symptoms.js'

const BANDS = [
  { label: '0-4', age: 2, hi: '5 से छोटा', en: 'Under 5' },
  { label: '5-17', age: 10, hi: '5 से 17', en: '5 to 17' },
  { label: '18-49', age: 30, hi: '18 से 49', en: '18 to 49' },
  { label: '50+', age: 60, hi: '50 से ऊपर', en: '50 and above' },
]
const DAYS = [
  { d: 1, hi: '1 दिन', en: '1 day' },
  { d: 2, hi: '2 दिन', en: '2 days' },
  { d: 3, hi: '3 दिन', en: '3 days' },
  { d: 5, hi: '5 दिन', en: '5 days' },
  { d: 7, hi: '7+ दिन', en: '7+ days' },
]

// Tap-only fallback when the voice route fails (noise, no internet, no mic).
export default function SymptomPicker({ lang, villages = [], reason, onSubmit, onCancel, canVoice }) {
  const [symptoms, setSymptoms] = useState([])
  const [days, setDays] = useState(null)
  const [band, setBand] = useState(null)
  const [pregnant, setPregnant] = useState(false)
  const [village, setVillage] = useState(null)
  const [priv, setPriv] = useState(false)
  const t = (hi, en) => (lang === 'en' ? en : hi)
  const toggle = (id) => setSymptoms((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const ready = (symptoms.length > 0 || priv) && band
  const showPregnant = band && band.label !== '0-4'

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Pick symptoms">
      <div className="picker-inner">
        <h2>{t('आइकन छूकर चुनिए', 'Tap to choose')}</h2>
        {reason && <p className="picker-reason">{reason}</p>}

        <h3>{t('1. तकलीफ़', '1. Symptoms')}</h3>
        <div className="icon-grid">
          {SYMPTOM_IDS.map((id) => (
            <button key={id} className={`icon-btn ${symptoms.includes(id) ? 'sel' : ''}`} onClick={() => toggle(id)} aria-pressed={symptoms.includes(id)}>
              <span className="emoji">{SYMPTOMS[id].icon}</span>
              <span>{lang === 'en' ? SYMPTOMS[id].en : SYMPTOMS[id].hi}</span>
            </button>
          ))}
        </div>

        <button className={`pill wide private-toggle ${priv ? 'sel' : ''}`} onClick={() => setPriv(!priv)} aria-pressed={priv}>
          🔒 {t('निजी बात (नाम नहीं लिखा जाएगा)', 'A private matter (no details recorded)')}
        </button>

        <h3>{t('2. उम्र', '2. Age')}</h3>
        <div className="pill-row">
          {BANDS.map((b) => (
            <button key={b.label} className={`pill ${band?.label === b.label ? 'sel' : ''}`} onClick={() => setBand(b)}>
              {lang === 'en' ? b.en : b.hi}
            </button>
          ))}
        </div>

        <h3>{t('3. कितने दिन से', '3. For how long')}</h3>
        <div className="pill-row">
          {DAYS.map((x) => (
            <button key={x.d} className={`pill ${days === x.d ? 'sel' : ''}`} onClick={() => setDays(days === x.d ? null : x.d)}>
              {lang === 'en' ? x.en : x.hi}
            </button>
          ))}
        </div>

        {showPregnant && (
          <>
            <h3>{t('4. गर्भावस्था', '4. Pregnancy')}</h3>
            <div className="pill-row">
              <button className={`pill wide ${pregnant ? 'sel' : ''}`} onClick={() => setPregnant(!pregnant)} aria-pressed={pregnant}>
                🤰 {t('गर्भवती हैं', 'Pregnant')}
              </button>
            </div>
          </>
        )}

        {villages.length > 0 && (
          <>
            <h3>{t('5. गाँव (ज़रूरी नहीं)', '5. Village (optional)')}</h3>
            <div className="pill-row">
              {villages.map((v) => (
                <button key={v} className={`pill ${village === v ? 'sel' : ''}`} onClick={() => setVillage(village === v ? null : v)}>
                  📍 {v}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="picker-actions">
          {canVoice && <button onClick={onCancel}>{t('← बोलकर बताऊँ', '← Use voice')}</button>}
          <button className="primary" disabled={!ready} onClick={() => onSubmit({ symptoms, durationDays: days, ageBand: band, pregnant: showPregnant && pregnant, village, private: priv })}>
            {t('आगे बढ़ें ✓', 'Continue ✓')}
          </button>
        </div>
      </div>
    </div>
  )
}
