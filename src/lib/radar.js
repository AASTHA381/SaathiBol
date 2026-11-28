import { phoneticKey } from './text.js'

// Outbreak radar: looks for clusters of the same kind of illness in one
// village within a 72-hour window. Rule-based and demo only; it is a prompt
// for the ANM to look closer, not a diagnosis.

export const WINDOW_HOURS = 72
export const ALERT_AT = 3
export const WATCH_AT = 2

export const CLUSTERS = {
  gastro: { symptoms: ['diarrhea', 'vomiting'], en: 'Diarrhoea / vomiting', hi: 'दस्त / उल्टी', icon: '🚽' },
  fever: { symptoms: ['fever'], en: 'Fever', hi: 'बुखार', icon: '🤒' },
  respiratory: { symptoms: ['cough', 'cold', 'breathing'], en: 'Cough / breathing', hi: 'खांसी / साँस', icon: '😷' },
}

const normVillage = (v) => phoneticKey(v)

export function clustersOf(patient) {
  return Object.entries(CLUSTERS)
    .filter(([, c]) => c.symptoms.some((id) => patient.symptoms.includes(id)))
    .map(([key]) => key)
}

// Returns clusters sorted by size (largest first). `unlocated` counts recent
// cases that cannot be placed on the radar because no village was recorded.
export function detectOutbreaks(cases, now = Date.now()) {
  const since = now - WINDOW_HOURS * 3600 * 1000
  const groups = new Map()
  let unlocated = 0
  for (const c of cases) {
    if (new Date(c.createdAt).getTime() < since) continue
    if (!c.patient.village) {
      unlocated++
      continue
    }
    for (const key of clustersOf(c.patient)) {
      const id = `${normVillage(c.patient.village)}|${key}`
      const g = groups.get(id) ?? { id, village: c.patient.village, cluster: key, cases: [] }
      g.cases.push(c)
      groups.set(id, g)
    }
  }
  const alerts = [...groups.values()]
    .filter((g) => g.cases.length >= WATCH_AT)
    .map((g) => ({
      ...g,
      count: g.cases.length,
      level: g.cases.length >= ALERT_AT ? 'alert' : 'watch',
      children: g.cases.filter((c) => c.patient.age != null && c.patient.age < 5).length,
      latest: g.cases.reduce((a, c) => (c.createdAt > a ? c.createdAt : a), ''),
    }))
    .sort((a, b) => b.count - a.count || (a.latest < b.latest ? 1 : -1))
  return { alerts, unlocated }
}
