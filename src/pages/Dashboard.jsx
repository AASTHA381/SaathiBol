import { useState } from 'react'
import { LEVEL, agePhrase, pick, reasonPhrase } from '../lib/phrases.js'
import { SYMPTOMS } from '../lib/symptoms.js'
import { clearCases, seedDemoCases, sortByUrgency } from '../lib/storage.js'
import { durationPhrase } from '../lib/phrases.js'
import { maskName } from '../components/PatientCard.jsx'
import PhotoQueue from '../components/PhotoQueue.jsx'
import RadarCard from '../components/RadarCard.jsx'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from '../lib/vaccines.js'

function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

function CaseCard({ c, privateMode, vaccines = {} }) {
  const [open, setOpen] = useState(false)
  const p = c.patient
  const age = agePhrase(p)
  const dur = durationPhrase(p.durationDays)
  const reason = reasonPhrase(c.rule, c.triggers, p)
  const months = ageInMonths(p)
  const vaxKey = patientVaccineKey(p)
  const vax = months != null ? evaluateVaccines(months, (vaxKey && vaccines[vaxKey]) || []) : null
  return (
    <li className={`case ${c.level}`}>
      <button className="case-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`badge ${c.level}`}>{LEVEL[c.level].label.en}</span>
        <span className="case-name">{p.name ? (privateMode || p.private ? maskName(p.name) : p.name) : 'Unnamed patient'}
          {p.private && <span className="badge private lock">🔒 Confidential</span>}</span>
        <span className="case-age">{age ? age.en : ''}{p.pregnant ? ' · 🤰' : ''}{p.village ? ` · 📍 ${p.village}` : ''}</span>
        <span className="case-time">{ago(c.createdAt)}</span>
      </button>
      <div className="case-sym">
        {p.symptoms.map((id) => (
          <span key={id} className="chip">{SYMPTOMS[id].icon} {SYMPTOMS[id].en}</span>
        ))}
        {dur && <span className="chip soft">⏱ {dur.en.replace(/^for /, '')}</span>}
        {vax && vax.overdue.length > 0 && <span className="chip vax-overdue">💉 {vax.overdue.length} overdue</span>}
        {c.photo && !p.private && <span className="chip soft">📷 {c.photo.status === 'pending' ? 'photo pending' : c.photo.status}</span>}
      </div>
      <div className="case-foot">
        <span className={c.synced ? 'sync ok' : 'sync wait'}>{c.synced ? '✓ Synced' : '⏳ Waiting to sync'}</span>
        <span className="muted tiny">{c.demo ? 'sample case' : c.source === 'demo' ? 'demo run' : c.source === 'picker' ? 'icon entry' : 'voice'}</span>
      </div>
      {open && (
        <div className="case-detail">
          <p><strong>Action:</strong> {pick(LEVEL[c.level].action, 'en')} <span className="muted">({LEVEL[c.level].action.rom})</span></p>
          <p><strong>Why:</strong> {reason.en}</p>
          {c.protocolSource && <p><strong>Protocol:</strong> {c.protocol?.en || c.rule} <span className="muted">({c.protocolSource})</span></p>}
          {vax && <p><strong>Vaccines (NIS 2024):</strong> {vax.done.length} done · {vax.due.length} due · {vax.overdue.length} overdue</p>}
          {p.denied.length > 0 && <p><strong>Not present:</strong> {p.denied.map((id) => SYMPTOMS[id].en).join(', ')}</p>}
          {p.tempLevel && <p><strong>Fever:</strong> {p.tempLevel}{p.tempValue ? ` (${p.tempValue})` : ''}</p>}
          {p.private && <p><strong>Private matter:</strong> details are not stored or shown. Follow up discreetly and in person.</p>}
          {!p.private && c.transcript?.length > 0 && (
            <p><strong>Said (text only):</strong> {c.transcript.map((x) => `“${x}”`).join(' → ')}</p>
          )}
          <p className="demo-line"><strong>Demo only, not medical advice</strong></p>
        </div>
      )}
    </li>
  )
}

export default function Dashboard({ cases, vaccines = {}, online, sync, privateMode }) {
  const sorted = sortByUrgency(cases)
  const count = (l) => cases.filter((c) => c.level === l).length
  return (
    <main className="page">
      <h1 className="dash-title">ANM डैशबोर्ड <small>Supervisor view</small></h1>
      {!online && <div className="banner warn">📴 Offline — cases are saved on this phone and will sync later.</div>}
      <div className="tiles">
        {['urgent', 'phc', 'home'].map((l) => (
          <div key={l} className={`tile ${l}`}>
            <div className="tile-n">{count(l)}</div>
            <div className="tile-l">{LEVEL[l].label.en}</div>
          </div>
        ))}
      </div>
      <RadarCard cases={cases} />
      <PhotoQueue cases={cases} privateMode={privateMode} />
      <div className="dash-actions">
        <button onClick={sync.syncNow} disabled={!online || sync.pending === 0 || sync.syncing}>
          {sync.syncing ? 'Syncing…' : `Sync now${sync.pending ? ` (${sync.pending})` : ''}`}
        </button>
        <button onClick={() => seedDemoCases({ force: true })}>Add demo cases</button>
        <button onClick={() => window.confirm('Delete all saved cases from this phone?') && clearCases()}>Clear</button>
      </div>
      {sorted.length === 0 ? (
        <p className="empty">No cases yet. Record a visit on the first tab, or add demo cases.</p>
      ) : (
        <ul className="cases">
          {sorted.map((c) => (
            <CaseCard key={c.id} c={c} privateMode={privateMode} vaccines={vaccines} />
          ))}
        </ul>
      )}
    </main>
  )
}
