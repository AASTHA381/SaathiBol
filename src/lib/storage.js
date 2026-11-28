import { LEVEL_ORDER } from './triage.js'
import { SAMPLES, SEED_EXTRA, simulate } from './demo.js'
import { DEMO_AVATARS, DEMO_PHOTOS } from './demoPhotos.js'
import { pushCases, pushPhotoReview, pushVaccines } from './sync.js'
import { patientVaccineKey } from './vaccines.js'

// Only the *text* of a visit is stored (never audio).
const KEY = 'saathibol.cases.v1'
const VAX_KEY = 'saathibol.vaccines.v1'
const SEEDED_KEY = 'saathibol.seeded.v10'
const EVENT = 'saathibol:cases'
const VAX_EVENT = 'saathibol:vaccines'

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

function write(cases) {
  localStorage.setItem(KEY, JSON.stringify(cases))
  window.dispatchEvent(new Event(EVENT))
}

function readVaccines() {
  try {
    return JSON.parse(localStorage.getItem(VAX_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeVaccines(map) {
  localStorage.setItem(VAX_KEY, JSON.stringify(map))
  window.dispatchEvent(new Event(VAX_EVENT))
}

export function loadVaccines() {
  return readVaccines()
}

export function subscribeVaccines(fn) {
  const onChange = () => fn(readVaccines())
  window.addEventListener(VAX_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(VAX_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function toggleVaccine(patientKey, vaccineId) {
  if (!patientKey || !vaccineId) return
  const map = readVaccines()
  const list = Array.isArray(map[patientKey]) ? map[patientKey] : []
  const next = list.includes(vaccineId) ? list.filter((id) => id !== vaccineId) : [...list, vaccineId]
  map[patientKey] = next
  writeVaccines(map)
  if (typeof navigator !== 'undefined' && navigator.onLine) pushVaccines(patientKey, next)
}

export function mergeRemoteVaccines(remoteMap) {
  if (!remoteMap || typeof remoteMap !== 'object') return
  const local = readVaccines()
  let changed = false
  for (const [k, ids] of Object.entries(remoteMap)) {
    if (!Array.isArray(ids)) continue
    const prev = Array.isArray(local[k]) ? local[k] : []
    const merged = [...new Set([...prev, ...ids])]
    if (merged.length !== prev.length) {
      local[k] = merged
      changed = true
    }
  }
  if (changed) writeVaccines(local)
}

export function updateCasePhotoReview(caseId, { status, note }) {
  write(
    read().map((c) =>
      c.id === caseId && c.photo
        ? { ...c, photo: { ...c.photo, status, note: note ?? c.photo.note ?? '', reviewedAt: new Date().toISOString() } }
        : c,
    ),
  )
  if (typeof navigator !== 'undefined' && navigator.onLine) pushPhotoReview(caseId, { status, note })
}

// Saves a patient portrait photo onto a registered visit (never on confidential visits)
// and syncs it to the PHC / ANM portal when online.
export function updateCaseAvatar(caseId, dataUrl) {
  let updatedCase = null
  write(
    read().map((c) => {
      if (c.id !== caseId || c.patient?.private) return c
      updatedCase = { ...c, patient: { ...c.patient, avatar: dataUrl } }
      return updatedCase
    }),
  )
  if (updatedCase && typeof navigator !== 'undefined' && navigator.onLine) {
    pushCases([updatedCase]).catch(() => {})
  }
}

// Merges synced cases pulled from another device without losing local unsynced offline cases.
export function mergeRemoteCases(remoteCases) {
  if (!Array.isArray(remoteCases) || remoteCases.length === 0) return
  const local = read()
  const byId = new Map(local.map((c) => [c.id, c]))
  let changed = false
  for (const r of remoteCases) {
    if (!r?.id) continue
    const existing = byId.get(r.id)
    if (!existing) {
      byId.set(r.id, { ...r, synced: true })
      changed = true
    } else if (existing.synced) {
      const rRev = r.photo?.reviewedAt || ''
      const lRev = existing.photo?.reviewedAt || ''
      if (rRev && rRev > lRev) {
        byId.set(r.id, { ...existing, photo: r.photo })
        changed = true
      }
    }
  }
  if (changed) write([...byId.values()])
}

export function loadCases() {
  return read()
}

export function subscribeCases(fn) {
  const onChange = () => fn(read())
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function buildCase({ patient, triage, transcript, source, photo = null }, extra = {}) {
  return {
    id: `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    patient,
    level: triage.level,
    rule: triage.rule,
    triggers: triage.triggers,
    protocol: triage.protocol ?? null,
    protocolSource: triage.source ?? null,
    photo: patient.private ? null : photo, // never store photos on stigma-safe visits
    transcript,
    source,
    synced: false,
    ...extra,
  }
}

export function saveCase(c) {
  write([c, ...read()])
  return c
}

export function markSynced(ids) {
  const set = new Set(ids)
  const at = new Date().toISOString()
  write(read().map((c) => (set.has(c.id) ? { ...c, synced: true, syncedAt: at } : c)))
}

export function clearCases() {
  write([])
}

// Sample cases are replaced (not duplicated) every time they are re-seeded, so
// their timestamps stay recent and the 72-hour outbreak radar has data to show.
export function seedDemoCases({ force = false } = {}) {
  if (!force && localStorage.getItem(SEEDED_KEY)) return
  localStorage.setItem(SEEDED_KEY, '1')
  const now = Date.now()
  const specs = [
    ...SAMPLES.map((sample, i) => ({
      script: sample.script,
      at: now - (i + 1) * 17 * 60 * 1000,
      avatar: DEMO_AVATARS[sample.id] ?? null,
      householdId: sample.id === 'sunita' ? 'Devi Household (Biswan, UP)' : null,
      photo: sample.id === 'sunita' ? { ...DEMO_PHOTOS.pallor, capturedAt: new Date(now - 17 * 60 * 1000).toISOString() } : null,
    })),
    ...SEED_EXTRA.map((x, i) => ({
      script: x.script,
      at: now - x.hoursAgo * 3600 * 1000,
      avatar: x.avatarKey ? DEMO_AVATARS[x.avatarKey] : null,
      householdId: i === 0 ? 'Devi Household (Biswan, UP)' : i === 2 ? 'Kumari Household (Biswan, UP)' : null,
      photo:
        i === 0
          ? { ...DEMO_PHOTOS.rash, capturedAt: new Date(now - x.hoursAgo * 3600 * 1000).toISOString() }
          : i === 1
            ? { ...DEMO_PHOTOS.swelling, capturedAt: new Date(now - x.hoursAgo * 3600 * 1000).toISOString() }
            : null,
    })),
  ]
  const seeds = specs
    .map(({ script, at, avatar, householdId, photo }) => {
      const finished = simulate(script)
      if (!finished) return null
      const patient = { ...finished.patient, ...(avatar ? { avatar } : {}), ...(householdId ? { householdId } : {}) }
      return { ...buildCase({ ...finished, patient, source: 'demo', photo }), createdAt: new Date(at).toISOString(), synced: true, demo: true }
    })
    .filter(Boolean)
  write([...read().filter((c) => !c.demo), ...seeds])
  // Seed routine infant/1-year vaccines for demo child Geeta (4y, Biswan, UP) so only her 2 realistic booster doses (MR-2, DPT Booster-1) are pending.
  const vax = readVaccines()
  const geetaKey = patientVaccineKey({ name: 'Geeta', village: 'Biswan' })
  if (geetaKey) {
    vax[geetaKey] = [
      'bcg', 'opv0', 'hepb0',
      'opv1', 'penta1', 'rvv1', 'fipv1', 'pcv1',
      'opv2', 'penta2', 'rvv2',
      'opv3', 'penta3', 'rvv3', 'fipv2', 'pcv2',
      'mr1', 'pcv_b', 'vita1', 'fipv3', 'opv_b',
    ]
    writeVaccines(vax)
  }
}

export function sortByUrgency(cases) {
  return [...cases].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || new Date(b.createdAt) - new Date(a.createdAt),
  )
}
