import { LEVEL_ORDER } from './triage.js'
import { SAMPLES, SEED_EXTRA, simulate } from './demo.js'

// Only the *text* of a visit is stored (never audio).
const KEY = 'saathibol.cases.v1'
const SEEDED_KEY = 'saathibol.seeded.v2'
const EVENT = 'saathibol:cases'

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

export function buildCase({ patient, triage, transcript, source }, extra = {}) {
  return {
    id: `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    patient,
    level: triage.level,
    rule: triage.rule,
    triggers: triage.triggers,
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
    ...SAMPLES.map((sample, i) => ({ script: sample.script, at: now - (i + 1) * 17 * 60 * 1000 })),
    ...SEED_EXTRA.map((x) => ({ script: x.script, at: now - x.hoursAgo * 3600 * 1000 })),
  ]
  const seeds = specs
    .map(({ script, at }) => {
      const finished = simulate(script)
      return finished && { ...buildCase({ ...finished, source: 'demo' }), createdAt: new Date(at).toISOString(), synced: true, demo: true }
    })
    .filter(Boolean)
  write([...read().filter((c) => !c.demo), ...seeds])
}

export function sortByUrgency(cases) {
  return [...cases].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || new Date(b.createdAt) - new Date(a.createdAt),
  )
}
