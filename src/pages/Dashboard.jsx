import { useState } from 'react'
import { buildTrendSummary, casesToCsv } from '../lib/analytics.js'
import { LEVEL, agePhrase, durationPhrase, pick, reasonPhrase } from '../lib/phrases.js'
import { SYMPTOMS } from '../lib/symptoms.js'
import { clearCases, seedDemoCases, sortByUrgency } from '../lib/storage.js'
import { phoneticKey } from '../lib/text.js'
import ImageLightbox from '../components/ImageLightbox.jsx'
import { maskName } from '../components/PatientCard.jsx'
import PatientTimeline from '../components/PatientTimeline.jsx'
import PhotoQueue from '../components/PhotoQueue.jsx'
import RadarCard from '../components/RadarCard.jsx'
import VillageMap from '../components/VillageMap.jsx'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from '../lib/vaccines.js'

function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

const resolveAvatar = (p) => {
  const a = p?.avatar || ''
  if (!a || !a.startsWith('data:image/svg+xml')) return a
  if (a.includes('Sunita')) return '/photos/p-sunita.jpg'
  if (a.includes('Ramesh')) return '/photos/p-ramesh.jpg'
  if (a.includes('Meena')) return '/photos/p-meena.jpg'
  if (a.includes('4%20yrs')) return '/photos/p-geeta-child.jpg'
  if (a.includes('26%20yrs')) return '/photos/p-geeta-adult.jpg'
  return a
}

function CaseCard({ c, privateMode, vaccines = {}, onOpenTimeline, onPreview }) {
  const [open, setOpen] = useState(false)
  const p = c.patient
  const age = agePhrase(p)
  const dur = durationPhrase(p.durationDays)
  const reason = reasonPhrase(c.rule, c.triggers, p)
  const months = ageInMonths(p)
  const vaxKey = patientVaccineKey(p)
  const vax = months != null ? evaluateVaccines(months, (vaxKey && vaccines[vaxKey]) || []) : null
  const displayName = p.name ? (privateMode || p.private ? maskName(p.name) : p.name) : 'Unnamed patient'
  const avatarSrc = resolveAvatar(p)
  const symptomSrc = c.photo?.dataUrl?.includes('Pale%20Palm')
    ? '/photos/pale-palm.jpg'
    : c.photo?.dataUrl?.includes('Skin%20Rash')
      ? '/photos/skin-rash.jpg'
      : c.photo?.dataUrl
  return (
    <li className={`case ${c.level}`}>
      <div className="case-top-row">
        {avatarSrc && !p.private && (
          <button
            type="button"
            className="case-avatar-btn"
            onClick={() => onPreview?.({ src: avatarSrc, caption: `${displayName}${p.village ? ` · ${p.village}` : ''}` })}
            aria-label={`View photo of ${displayName}`}
          >
            <img className="case-avatar" src={avatarSrc} alt={displayName} />
          </button>
        )}
        <button className="case-head" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className={`badge ${c.level}`}>{LEVEL[c.level].label.en}</span>
          <span className="case-name">{displayName}
            {p.private && <span className="badge private lock">🔒 Confidential</span>}</span>
          <span className="case-age">{age ? age.en : ''}{p.pregnant ? ' · 🤰' : ''}{p.village ? ` · 📍 ${p.village}` : ''}{p.householdId ? ` · 🏠` : ''}</span>
          <span className="case-time">{ago(c.createdAt)}</span>
        </button>
      </div>
      <div className="case-sym">
        {p.symptoms.map((id) => (
          <span key={id} className="chip">{SYMPTOMS[id].icon} {SYMPTOMS[id].en}</span>
        ))}
        {dur && <span className="chip soft">⏱ {dur.en.replace(/^for /, '')}</span>}
        {vax && vax.overdue.length > 0 && <span className="chip vax-overdue">💉 {vax.overdue.length} overdue</span>}
        {c.photo && !p.private && (
          <button
            type="button"
            className="chip soft chip-photo-btn"
            onClick={() => onPreview?.({ src: symptomSrc, caption: `${displayName} · ${c.photo.label || 'Symptom photo'}` })}
          >
            📷 {c.photo.label || 'symptom photo'}
          </button>
        )}
      </div>
      <div className="case-foot">
        <span className={c.synced ? 'sync ok' : 'sync wait'}>{c.synced ? '✓ Synced' : '⏳ Waiting to sync'}</span>
        <div className="case-foot-right">
          {p.name && (
            <button className="history-btn" onClick={() => onOpenTimeline(p)}>
              📋 History
            </button>
          )}
          <span className="muted tiny">{c.demo ? 'sample case' : c.source === 'demo' ? 'demo run' : c.source === 'picker' ? 'icon entry' : 'voice'}</span>
        </div>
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

export default function Dashboard({ cases, vaccines = {}, online, sync, privateMode, user }) {
  const [levelFilter, setLevelFilter] = useState('all') // all | urgent | phc | home | unsynced
  const [villageFilter, setVillageFilter] = useState('')
  const [search, setSearch] = useState('')
  const [timelinePatient, setTimelinePatient] = useState(null)
  const [lightboxImg, setLightboxImg] = useState(null)

  const summary = buildTrendSummary(cases, vaccines)
  const villages = [...new Map(cases.filter((c) => c.patient?.village).map((c) => [phoneticKey(c.patient.village), c.patient.village])).entries()]

  const qKey = search.trim() ? phoneticKey(search) : ''
  const filtered = sortByUrgency(cases).filter((c) => {
    if (levelFilter === 'unsynced' && c.synced) return false
    if (['urgent', 'phc', 'home'].includes(levelFilter) && c.level !== levelFilter) return false
    if (villageFilter && phoneticKey(c.patient?.village || '') !== villageFilter) return false
    if (qKey) {
      const hay = `${phoneticKey(c.patient?.name || '')} ${phoneticKey(c.patient?.village || '')}`
      if (!hay.includes(qKey)) return false
    }
    return true
  })

  const count = (l) => cases.filter((c) => c.level === l).length

  const exportCsv = () => {
    const csv = casesToCsv(filtered)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `saathibol-register-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="page">
      <h1 className="dash-title">
        ANM / PHC डैशबोर्ड <small>{user ? `${user.block} · ${user.role}` : 'Supervisor view'}</small>
      </h1>
      {!online && <div className="banner warn">📴 Offline — cases are saved on this phone and will sync later.</div>}

      <section className="card trend" aria-label="72-hour trend summary">
        <h2>📊 72-hour brief</h2>
        <ul className="trend-list">
          {summary.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </section>

      <div className="tiles">
        {['urgent', 'phc', 'home'].map((l) => (
          <button key={l} className={`tile ${l} ${levelFilter === l ? 'active' : ''}`} onClick={() => setLevelFilter(levelFilter === l ? 'all' : l)}>
            <div className="tile-n">{count(l)}</div>
            <div className="tile-l">{LEVEL[l].label.en}</div>
          </button>
        ))}
      </div>

      <VillageMap cases={cases} selectedVillage={villageFilter} onSelect={setVillageFilter} online={online} />
      <RadarCard cases={cases} />
      <PhotoQueue cases={cases} privateMode={privateMode} onPreview={setLightboxImg} />

      <div className="dash-filters">
        <div className="pill-row">
          {[['all', 'All'], ['urgent', 'Urgent'], ['phc', 'PHC'], ['home', 'Home'], ['unsynced', 'Unsynced']].map(([id, label]) => (
            <button key={id} className={`pill filter-pill ${levelFilter === id ? 'sel' : ''}`} onClick={() => setLevelFilter(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="dash-filter-row">
          <input
            type="search"
            className="dash-search"
            aria-label="Search patient or village"
            placeholder="🔍 Search patient or village…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {villages.length > 0 && (
            <select className="village-select" aria-label="Filter by village" value={villageFilter} onChange={(e) => setVillageFilter(e.target.value)}>
              <option value="">All villages ({villages.length})</option>
              {villages.map(([key, name]) => (
                <option key={key} value={key}>📍 {name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="dash-actions">
        <button onClick={sync.syncNow} disabled={!online || sync.syncing}>
          {sync.syncing ? 'Syncing…' : `Sync now${sync.pending ? ` (${sync.pending})` : ''}`}
        </button>
        <button onClick={exportCsv} disabled={filtered.length === 0}>⬇️ Export CSV</button>
        <button onClick={() => seedDemoCases({ force: true })}>Add demo cases</button>
        <button onClick={() => window.confirm('Delete all saved cases from this phone?') && clearCases()}>Clear</button>
      </div>

      {filtered.length === 0 ? (
        <p className="empty">No matching cases. Adjust filters, record a visit, or add demo cases.</p>
      ) : (
        <ul className="cases">
          {filtered.map((c) => (
            <CaseCard key={c.id} c={c} privateMode={privateMode} vaccines={vaccines} onOpenTimeline={setTimelinePatient} onPreview={setLightboxImg} />
          ))}
        </ul>
      )}

      {timelinePatient && (
        <PatientTimeline
          patient={timelinePatient}
          cases={cases}
          vaccines={vaccines}
          privateMode={privateMode}
          onClose={() => setTimelinePatient(null)}
        />
      )}

      <ImageLightbox image={lightboxImg} onClose={() => setLightboxImg(null)} />
    </main>
  )
}
