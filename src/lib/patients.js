import { phoneticKey } from './text.js'

// Returning-patient lookup. Matches across Hindi Devanagari and English/Roman
// spelling (e.g. "गीता" matches "Geeta", "रामपुर" matches "Rampur").
export function findPriorVisits(cases, patient, { excludeId } = {}) {
  if (!patient?.name) return []
  const name = phoneticKey(patient.name)
  if (!name) return []
  const village = patient.village ? phoneticKey(patient.village) : ''
  return cases
    .filter((c) => c.id !== excludeId && c.patient.name && phoneticKey(c.patient.name) === name)
    .filter((c) => !village || !c.patient.village || phoneticKey(c.patient.village) === village)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}
