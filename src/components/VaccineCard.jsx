import { useRef, useState } from 'react'
import { ageInMonths, evaluateVaccines, parseVaccineSpeech, patientVaccineKey } from '../lib/vaccines.js'
import { P } from '../lib/phrases.js'
import { WebSpeechAdapter } from '../speech/WebSpeechAdapter.js'
import { primeTts, speakText } from '../speech/tts.js'

// Voice-first India NIS 2024 vaccination card for children up to 6 years.
// Shows done / due / overdue doses; ASHA can tap once or speak ("BCG lag gaya")
// to mark a dose administered.
export default function VaccineCard({ patient, lang, administered = [], onToggle }) {
  const months = ageInMonths(patient)
  const [expanded, setExpanded] = useState(false)
  const [listening, setListening] = useState(false)
  const [spokenNote, setSpokenNote] = useState('')
  const adapter = useRef(null)
  if (months == null) return null

  const summary = evaluateVaccines(months, administered)
  const key = patientVaccineKey(patient)
  const t = (hi, en) => (lang === 'en' ? en : hi)
  const pendingCount = summary.overdue.length + summary.due.length

  const speakStatus = () => {
    primeTts()
    const ph = summary.overdue.length > 0 ? P.vaccineOverdue : summary.due.length > 0 ? P.vaccineDue : P.vaccineAllDone
    speakText(ph, { lang })
  }

  const markByVoice = () => {
    primeTts()
    if (listening) {
      adapter.current?.stop()
      setListening(false)
      return
    }
    if (!WebSpeechAdapter.isSupported()) {
      setSpokenNote(t('इस ब्राउज़र में आवाज़ नहीं है, नीचे टीका छूकर चुनिए।', 'Voice not available here; tap a vaccine below.'))
      return
    }
    setSpokenNote('')
    adapter.current = new WebSpeechAdapter()
    setListening(true)
    adapter.current.start({
      lang: lang === 'en' ? 'en-IN' : 'hi-IN',
      onResult: (r) => {
        setListening(false)
        const ids = parseVaccineSpeech(r.text)
        if (!ids.length) {
          setSpokenNote(t(`समझ नहीं आया: “${r.text}”`, `Did not match a vaccine: “${r.text}”`))
          return
        }
        ids.forEach((id) => {
          if (!administered.includes(id)) onToggle(key, id)
        })
        setSpokenNote(t(`दर्ज हो गया (${ids.length})`, `Marked administered (${ids.length})`))
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    })
  }

  const visible = expanded ? summary.all : [...summary.overdue, ...summary.due, ...summary.done].slice(0, 6)

  return (
    <section className={`card vax ${summary.overdue.length > 0 ? 'has-overdue' : ''}`} aria-label="Vaccination tracker">
      <div className="vax-head">
        <h2>
          💉 {t('टीकाकरण (NIS 2024)', 'Vaccines (NIS 2024)')}
        </h2>
        <button className="vax-speak" onClick={speakStatus} aria-label="Speak vaccine status">
          🔊 {t('सुनें', 'Hear')}
        </button>
      </div>

      <div className="vax-counts">
        <span className="vax-pill overdue">{summary.overdue.length} {t('बाक़ी (देरी)', 'Overdue')}</span>
        <span className="vax-pill due">{summary.due.length} {t('अभी लगना है', 'Due')}</span>
        <span className="vax-pill done">{summary.done.length} {t('लग चुके', 'Done')}</span>
      </div>

      {key && (
        <button className={`vax-mic ${listening ? 'live' : ''}`} onClick={markByVoice}>
          🎙️ {listening ? t('सुन रहा हूँ… टीका बोलिए', 'Listening… say vaccine name') : t('बोलकर टीका दर्ज करें (जैसे “BCG लग गया”)', 'Mark by voice (e.g. “BCG done”)')}
        </button>
      )}
      {spokenNote && <div className="muted tiny">{spokenNote}</div>}

      <div className="vax-list">
        {visible.map((v) => (
          <button
            key={v.id}
            className={`vax-item ${v.status}`}
            disabled={!key}
            onClick={() => key && onToggle(key, v.id)}
            aria-pressed={v.status === 'done'}
          >
            <span className="vax-name">{lang === 'en' ? v.en : v.hi}</span>
            <span className="vax-meta">{lang === 'en' ? v.stageEn : v.stageHi}</span>
            <span className="vax-state">
              {v.status === 'done' ? '✓' : v.status === 'overdue' ? '!' : v.status === 'due' ? '●' : '○'}
            </span>
          </button>
        ))}
      </div>

      {summary.all.length > visible.length && (
        <button className="vax-more" onClick={() => setExpanded(!expanded)}>
          {expanded ? t('कम दिखाएँ', 'Show fewer') : t(`सभी ${summary.all.length} टीके दिखाएँ`, `Show all ${summary.all.length} vaccines`)}
        </button>
      )}
      {!key && pendingCount > 0 && (
        <p className="muted tiny">{t('टीका सेव करने के लिए बच्चे का नाम दर्ज होना चाहिए।', 'Record the child’s name to save vaccine marks.')}</p>
      )}
    </section>
  )
}
