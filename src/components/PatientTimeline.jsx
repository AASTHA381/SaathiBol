import { LEVEL, agePhrase, durationPhrase, reasonPhrase } from '../lib/phrases.js'
import { findHouseholdMembers, findPriorVisits } from '../lib/patients.js'
import { SYMPTOMS } from '../lib/symptoms.js'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from '../lib/vaccines.js'
import { maskName } from './PatientCard.jsx'

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}

// Full visit history + household members + NIS vaccine summary for one patient.
export default function PatientTimeline({ patient, cases, vaccines = {}, privateMode, onClose }) {
  if (!patient) return null
  const visits = findPriorVisits(cases, patient)
  const household = findHouseholdMembers(cases, patient)
  const months = ageInMonths(patient)
  const vaxKey = patientVaccineKey(patient)
  const vax = months != null ? evaluateVaccines(months, (vaxKey && vaccines[vaxKey]) || []) : null
  const hideName = privateMode || patient.private

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Patient history">
      <div className="picker-inner timeline">
        <div className="timeline-head">
          <div>
            <h2>{patient.name ? (hideName ? maskName(patient.name) : patient.name) : 'Unnamed patient'}</h2>
            <div className="muted">
              {agePhrase(patient)?.en || ''}
              {patient.village ? ` · 📍 ${patient.village}` : ''}
              {patient.householdId ? ` · 🏠 ${patient.householdId}` : ''}
            </div>
          </div>
          <button className="timeline-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {vax && (
          <div className="timeline-section">
            <h3>💉 Vaccines (NIS 2024)</h3>
            <div className="vax-counts">
              <span className="vax-pill overdue">{vax.overdue.length} Overdue</span>
              <span className="vax-pill due">{vax.due.length} Due</span>
              <span className="vax-pill done">{vax.done.length} Done</span>
            </div>
          </div>
        )}

        {household.length > 1 && (
          <div className="timeline-section">
            <h3>🏠 Household members ({patient.householdId})</h3>
            <div className="chips">
              {household.map((c) => (
                <span key={c.id} className="chip soft">
                  {c.patient.name ? (privateMode || c.patient.private ? maskName(c.patient.name) : c.patient.name) : 'Unnamed'}
                  {c.patient.age != null ? ` (${c.patient.age}y)` : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="timeline-section">
          <h3>📋 Visit history ({visits.length})</h3>
          <ol className="timeline-list">
            {visits.map((v) => {
              const dur = durationPhrase(v.patient.durationDays)
              const reason = reasonPhrase(v.rule, v.triggers, v.patient)
              return (
                <li key={v.id} className={`timeline-item ${v.level}`}>
                  <div className="timeline-top">
                    <span className={`badge ${v.level}`}>{LEVEL[v.level].label.en}</span>
                    <span className="muted tiny">{fmtDate(v.createdAt)}</span>
                  </div>
                  <div className="chips">
                    {v.patient.symptoms.map((id) => (
                      <span key={id} className="chip">{SYMPTOMS[id].icon} {SYMPTOMS[id].en}</span>
                    ))}
                    {dur && <span className="chip soft">⏱ {dur.en.replace(/^for /, '')}</span>}
                  </div>
                  <div className="muted tiny">{reason.en}</div>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}
