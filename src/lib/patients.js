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
    .filter((c) => patient.age == null || c.patient.age == null || Math.abs(patient.age - c.patient.age) <= 2)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}

// Groups all visits into households (by householdId, or by village if none).
export function findHouseholdMembers(cases, patient) {
  if (!patient?.householdId) return []
  const hh = phoneticKey(patient.householdId)
  if (!hh) return []
  const byPerson = new Map()
  for (const c of cases) {
    if (!c.patient?.householdId || phoneticKey(c.patient.householdId) !== hh) continue
    const key = `${phoneticKey(c.patient.name || '')}|${c.patient.age ?? ''}`
    if (!byPerson.has(key)) byPerson.set(key, c)
  }
  return [...byPerson.values()]
}

// Groups matching past visits into DISTINCT people so two patients with the
// same name in the same village (e.g. 4-year-old Geeta vs 26-year-old Geeta in
// Rampur) appear as separate candidates for voice + photo confirmation.
export function findMatchingPatients(cases, query = {}) {
  if (!query?.name) return []
  const nameKey = phoneticKey(query.name)
  if (!nameKey) return []
  const villageKey = query.village ? phoneticKey(query.village) : ''

  const matching = cases
    .filter((c) => c.patient?.name && phoneticKey(c.patient.name) === nameKey)
    .filter((c) => !villageKey || !c.patient.village || phoneticKey(c.patient.village) === villageKey)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

  const people = []
  for (const c of matching) {
    const p = c.patient
    const vKey = p.village ? phoneticKey(p.village) : ''
    const existing = people.find(
      (person) =>
        person.villageKey === vKey &&
        (person.age == null || p.age == null || Math.abs(person.age - p.age) <= 2),
    )
    if (existing) {
      existing.visits.push(c)
      if (!existing.avatar && p.avatar) existing.avatar = p.avatar
      if (existing.pregnant == null && p.pregnant != null) existing.pregnant = p.pregnant
    } else {
      people.push({
        id: c.id,
        name: p.name,
        village: p.village || null,
        villageKey: vKey,
        age: p.age ?? null,
        ageMonths: p.ageMonths ?? null,
        sex: p.sex ?? null,
        pregnant: p.pregnant ?? null,
        avatar: p.avatar || c.photo?.dataUrl || null,
        lastVisit: c,
        visits: [c],
      })
    }
  }

  // If the ASHA also mentioned an age, put the closest age match first.
  if (query.age != null) {
    people.sort((a, b) => {
      const da = a.age == null ? 999 : Math.abs(a.age - query.age)
      const db = b.age == null ? 999 : Math.abs(b.age - query.age)
      return da - db
    })
  }
  return people
}
