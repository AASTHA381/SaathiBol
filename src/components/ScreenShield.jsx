// Stigma-safe "Family Nearby" screen shield. Covers all patient details and
// clinical labels with a calm, neutral general-health-tips screen when family
// or neighbors are standing nearby. Voice stays silenced unless headphones are on.
export default function ScreenShield({ lang, onClose }) {
  const t = (hi, en) => (lang === 'en' ? en : hi)
  return (
    <div className="shield" role="dialog" aria-modal="true" aria-label="Safe screen shield">
      <div className="shield-inner">
        <div className="shield-badge">🌿 {t('सामान्य स्वास्थ्य सुझाव', 'General Health Tips')}</div>
        <h2>{t('स्वस्थ परिवार के 3 आसान नियम', '3 Simple Habits for a Healthy Family')}</h2>
        <ul className="shield-tips">
          <li>🧼 {t('खाने से पहले और शौच के बाद साबुन से हाथ धोएँ।', 'Wash hands with soap before eating and after using the toilet.')}</li>
          <li>💧 {t('पीने का पानी हमेशा ढककर और साफ़ रखें।', 'Keep drinking water clean and covered.')}</li>
          <li>🥗 {t('रोज़ हरी सब्ज़ी, दाल और मौसमी फल खाएँ।', 'Eat green vegetables, dal and seasonal fruits daily.')}</li>
        </ul>
        <p className="muted tiny">
          🔒 {t('निजी जानकारी छिपी हुई है। सुरक्षित होने पर नीचे दबाएँ।', 'Patient details are hidden. Tap below when it is private again.')}
        </p>
        <button className="primary-big" onClick={onClose}>
          👁️ {t('वापस विज़िट पर जाएँ', 'Return to visit')}
        </button>
      </div>
    </div>
  )
}
