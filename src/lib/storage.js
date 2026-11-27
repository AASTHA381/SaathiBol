import { LEVEL_ORDER } from './triage.js'
import { SAMPLES, simulate } from './demo.js'

// Only the *text* of a visit is stored (never audio).
const KEY = 'saathibol.cases.v1'
const SEEDED_KEY = 'saathibol.seeded.v1'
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

export function seedDemoCases({ force = false } = {}) {
  if (!force && localStorage.getItem(SEEDED_KEY)) return
  localStorage.setItem(SEEDED_KEY, '1')
  const now = Date.now()
  const seeds = SAMPLES.map((sample, i) => {
    const finished = simulate(sample.script)
    return {
      ...buildCase({ ...finished, source: 'demo' }),
      createdAt: new Date(now - (i + 1) * 17 * 60 * 1000).toISOString(),
      synced: true,
      demo: true,
    }
  })
  write([...read(), ...seeds])
}

export function sortByUrgency(cases) {
  return [...cases].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || new Date(b.createdAt) - new Date(a.createdAt),
  )
}
