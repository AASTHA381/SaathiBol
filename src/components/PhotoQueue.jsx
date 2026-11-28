import { useState } from 'react'
import { LEVEL, agePhrase } from '../lib/phrases.js'
import { updateCasePhotoReview } from '../lib/storage.js'
import { maskName } from './PatientCard.jsx'

const STATUSES = [
  { id: 'needs_phc', label: 'Needs PHC' },
  { id: 'follow_up', label: 'Follow up' },
  { id: 'reviewed', label: 'Reviewed ✓' },
]

const cleanMarkdown = (text = '') =>
  String(text)
    .replace(/\*\*/g, '')
    .replace(/^\s*[-*•]\s+/gm, '• ')
    .trim()

const resolvePhotoSrc = (dataUrl = '') => {
  if (dataUrl.includes('Pale%20Palm')) return '/photos/pale-palm.jpg'
  if (dataUrl.includes('Skin%20Rash')) return '/photos/skin-rash.jpg'
  return dataUrl
}

function PhotoItem({ c, privateMode, onPreview }) {
  const [note, setNote] = useState(c.photo.note || '')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiReport, setAiReport] = useState('')
  const age = agePhrase(c.patient)
  const status = c.photo.status || 'pending'
  const imgSrc = resolvePhotoSrc(c.photo.dataUrl)
  const caption = `${c.patient.name ? (privateMode ? maskName(c.patient.name) : c.patient.name) : 'Patient'} · ${c.photo.label || 'Symptom photo'}`

  const setStatus = (next) => updateCasePhotoReview(c.id, { status: next, note })

  const runAiScreening = async () => {
    setAiBusy(true)
    setAiReport('')
    try {
      const res = await fetch('/api/analyze-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: c.id, dataUrl: imgSrc, label: c.photo.label, patient: c.patient }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.keyNotSet) {
        setAiReport('🔑 AI key not set — manual doctor review works offline.')
      } else if (!res.ok || !data.analysis) {
        setAiReport(data.error || 'Could not analyze photo right now.')
      } else {
        const clean = cleanMarkdown(data.analysis)
        setAiReport(`${clean}\n\n${data.disclaimer}`)
        if (!note.trim()) {
          const compact = clean.replace(/\s*\n+\s*/g, ' ').slice(0, 220)
          setNote(compact)
          updateCasePhotoReview(c.id, { status, note: compact })
        }
      }
    } catch {
      setAiReport('Offline — AI photo screening requires internet or local Ollama.')
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <li className={`pq-item ${status}`}>
      <button type="button" className="img-zoom-btn" onClick={() => onPreview?.({ src: imgSrc, caption })} aria-label="View full-size photo">
        <img className="pq-img" src={imgSrc} alt={c.photo.label || 'Patient photo'} />
        <span className="zoom-hint">🔍 Tap to enlarge</span>
      </button>
      <div className="pq-body">
        <div className="pq-top">
          <span className={`badge ${c.level}`}>{LEVEL[c.level].label.en}</span>
          <strong>{c.patient.name ? (privateMode ? maskName(c.patient.name) : c.patient.name) : 'Unnamed'}</strong>
          <span className="muted tiny">
            {age ? age.en : ''}{c.patient.village ? ` · 📍 ${c.patient.village}` : ''}
          </span>
        </div>
        <div className="pq-label">
          {c.photo.label || 'Symptom photo'} · <span className={`pq-status ${status}`}>{status === 'pending' ? 'Pending review' : status.replace('_', ' ')}</span>
        </div>
        <div className="pq-actions">
          {STATUSES.map((s) => (
            <button key={s.id} className={`pill ${status === s.id ? 'sel' : ''}`} onClick={() => setStatus(s.id)}>
              {s.label}
            </button>
          ))}
          <button className="pill ai-btn" onClick={runAiScreening} disabled={aiBusy}>
            {aiBusy ? '⏳ Analyzing…' : '✨ AI Screening'}
          </button>
        </div>
        {aiReport && <div className="ai-report">{aiReport}</div>}
        <div className="pq-note">
          <input
            type="text"
            value={note}
            placeholder="Doctor / ANM note (optional)"
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => updateCasePhotoReview(c.id, { status, note })}
          />
        </div>
      </div>
    </li>
  )
}

export default function PhotoQueue({ cases, privateMode, onPreview }) {
  const items = cases
    .filter((c) => c.photo && !c.patient.private)
    .sort((a, b) => ((a.photo.status === 'pending') === (b.photo.status === 'pending') ? 0 : a.photo.status === 'pending' ? -1 : 1))
  const pending = items.filter((c) => (c.photo.status || 'pending') === 'pending').length

  return (
    <section className="card pq" aria-label="Photo review queue">
      <h2>
        📷 Photo review queue <small>{pending} pending · {items.length} total</small>
      </h2>
      {items.length === 0 ? (
        <p className="muted">No symptom photos yet. Attach a photo on the Visit tab to review it here.</p>
      ) : (
        <ul className="pq-list">
          {items.map((c) => (
            <PhotoItem key={c.id} c={c} privateMode={privateMode} onPreview={onPreview} />
          ))}
        </ul>
      )}
    </section>
  )
}
