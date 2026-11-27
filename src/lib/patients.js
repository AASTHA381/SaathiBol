// Returning-patient lookup. Matching is on the spoken name (case-insensitive),
// and on village when both visits recorded one, so two different people with
// the same first name in different villages are not merged.
const norm = (n) => n.trim().toLowerCase().replace(/\s+/g, ' ')

export function findPriorVisits(cases, patient, { excludeId } = {}) {
  if (!patient?.name) return []
  const name = norm(patient.name)
  return cases
    .filter((c) => c.id !== excludeId && c.patient.name && norm(c.patient.name) === name)
    .filter((c) => !patient.village || !c.patient.village || norm(c.patient.village) === norm(patient.village))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}
