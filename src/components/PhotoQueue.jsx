import { useState } from 'react'
import { LEVEL, agePhrase } from '../lib/phrases.js'
import { updateCasePhotoReview } from '../lib/storage.js'
import { maskName } from './PatientCard.jsx'

const STATUSES = [
  { id: 'needs_phc', label: 'Needs PHC' },
  { id: 'follow_up', label: 'Follow up' },
  { id: 'reviewed', label: 'Reviewed ✓' },
]

function PhotoItem({ c, privateMode }) {
  const [note, setNote] = useState(c.photo.note || '')
  const age = agePhrase(c.patient)
  const status = c.photo.status || 'pending'

  const setStatus = (next) => updateCasePhotoReview(c.id, { status: next, note })

  return (
    <li className={`pq-item ${status}`}>
      <img className="pq-img" src={c.photo.dataUrl} alt={c.photo.label || 'Patient photo'} />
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
        </div>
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

export default function PhotoQueue({ cases, privateMode }) {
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
            <PhotoItem key={c.id} c={c} privateMode={privateMode} />
          ))}
        </ul>
      )}
    </section>
  )
}
