import { normalize, phoneticKey } from './text.js'

// India National Immunization Schedule (NIS 2024) for infants & children (birth to 5 years).
// Demo reference only, not medical advice.
export const NIS_VACCINES = [
  // Birth
  { id: 'bcg', stage: 'birth', stageHi: 'जन्म पर', stageEn: 'At birth', dueMonths: 0, overdueAfterMonths: 1, hi: 'बी.सी.जी.', en: 'BCG', patterns: [/\bbcg\b|बी\.?सी\.?जी|बीसीजी/] },
  { id: 'opv0', stage: 'birth', stageHi: 'जन्म पर', stageEn: 'At birth', dueMonths: 0, overdueAfterMonths: 0.5, hi: 'पोलियो-0', en: 'OPV-0', patterns: [/\bopv\s*0\b|polio\s*0|पोलियो\s*0|पोलियो\s*जीरो/] },
  { id: 'hepb0', stage: 'birth', stageHi: 'जन्म पर', stageEn: 'At birth', dueMonths: 0, overdueAfterMonths: 0.5, hi: 'हेपेटाइटिस-बी', en: 'Hep B Birth', patterns: [/hep\s*b|hepatitis|हेपेटाइटिस/] },

  // 6 weeks (~1.5 months)
  { id: 'opv1', stage: '6w', stageHi: '6 हफ़्ते', stageEn: '6 weeks', dueMonths: 1.5, overdueAfterMonths: 2.5, hi: 'पोलियो-1', en: 'OPV-1', patterns: [/\bopv\s*1\b|polio\s*1|पोलियो\s*1|पोलियो\s*एक/] },
  { id: 'penta1', stage: '6w', stageHi: '6 हफ़्ते', stageEn: '6 weeks', dueMonths: 1.5, overdueAfterMonths: 2.5, hi: 'पेंटावेलेंट-1', en: 'Pentavalent-1', patterns: [/penta\w*\s*1|पेंटा\S*\s*1|पेंटा\S*\s*एक/] },
  { id: 'rvv1', stage: '6w', stageHi: '6 हफ़्ते', stageEn: '6 weeks', dueMonths: 1.5, overdueAfterMonths: 2.5, hi: 'रोटावायरस-1', en: 'Rotavirus-1', patterns: [/rota\w*\s*1|\brvv\s*1\b|रोटा\S*\s*1/] },
  { id: 'fipv1', stage: '6w', stageHi: '6 हफ़्ते', stageEn: '6 weeks', dueMonths: 1.5, overdueAfterMonths: 2.5, hi: 'आई.पी.वी.-1', en: 'fIPV-1', patterns: [/f?ipv\s*1|आई\.?पी\.?वी\.?\s*1/] },
  { id: 'pcv1', stage: '6w', stageHi: '6 हफ़्ते', stageEn: '6 weeks', dueMonths: 1.5, overdueAfterMonths: 2.5, hi: 'पी.सी.वी.-1', en: 'PCV-1', patterns: [/\bpcv\s*1\b|पी\.?सी\.?वी\.?\s*1/] },

  // 10 weeks (~2.5 months)
  { id: 'opv2', stage: '10w', stageHi: '10 हफ़्ते', stageEn: '10 weeks', dueMonths: 2.5, overdueAfterMonths: 3.5, hi: 'पोलियो-2', en: 'OPV-2', patterns: [/\bopv\s*2\b|polio\s*2|पोलियो\s*2|पोलियो\s*दो/] },
  { id: 'penta2', stage: '10w', stageHi: '10 हफ़्ते', stageEn: '10 weeks', dueMonths: 2.5, overdueAfterMonths: 3.5, hi: 'पेंटावेलेंट-2', en: 'Pentavalent-2', patterns: [/penta\w*\s*2|पेंटा\S*\s*2|पेंटा\S*\s*दो/] },
  { id: 'rvv2', stage: '10w', stageHi: '10 हफ़्ते', stageEn: '10 weeks', dueMonths: 2.5, overdueAfterMonths: 3.5, hi: 'रोटावायरस-2', en: 'Rotavirus-2', patterns: [/rota\w*\s*2|\brvv\s*2\b|रोटा\S*\s*2/] },

  // 14 weeks (~3.5 months)
  { id: 'opv3', stage: '14w', stageHi: '14 हफ़्ते', stageEn: '14 weeks', dueMonths: 3.5, overdueAfterMonths: 5, hi: 'पोलियो-3', en: 'OPV-3', patterns: [/\bopv\s*3\b|polio\s*3|पोलियो\s*3|पोलियो\s*तीन/] },
  { id: 'penta3', stage: '14w', stageHi: '14 हफ़्ते', stageEn: '14 weeks', dueMonths: 3.5, overdueAfterMonths: 5, hi: 'पेंटावेलेंट-3', en: 'Pentavalent-3', patterns: [/penta\w*\s*3|पेंटा\S*\s*3|पेंटा\S*\s*तीन/] },
  { id: 'rvv3', stage: '14w', stageHi: '14 हफ़्ते', stageEn: '14 weeks', dueMonths: 3.5, overdueAfterMonths: 5, hi: 'रोटावायरस-3', en: 'Rotavirus-3', patterns: [/rota\w*\s*3|\brvv\s*3\b|रोटा\S*\s*3/] },
  { id: 'fipv2', stage: '14w', stageHi: '14 हफ़्ते', stageEn: '14 weeks', dueMonths: 3.5, overdueAfterMonths: 5, hi: 'आई.पी.वी.-2', en: 'fIPV-2', patterns: [/f?ipv\s*2|आई\.?पी\.?वी\.?\s*2/] },
  { id: 'pcv2', stage: '14w', stageHi: '14 हफ़्ते', stageEn: '14 weeks', dueMonths: 3.5, overdueAfterMonths: 5, hi: 'पी.सी.वी.-2', en: 'PCV-2', patterns: [/\bpcv\s*2\b|पी\.?सी\.?वी\.?\s*2/] },

  // 9–12 months
  { id: 'mr1', stage: '9m', stageHi: '9 महीने', stageEn: '9 months', dueMonths: 9, overdueAfterMonths: 12, hi: 'खसरा-रूबेला-1', en: 'MR-1', patterns: [/\bmr\s*1\b|measles\s*1|khasra\s*1|खसरा\S*\s*1/] },
  { id: 'pcv_b', stage: '9m', stageHi: '9 महीने', stageEn: '9 months', dueMonths: 9, overdueAfterMonths: 12, hi: 'पी.सी.वी. बूस्टर', en: 'PCV Booster', patterns: [/pcv\s*b|pcv\s*booster|पी\.?सी\.?वी\.?\s*बूस्टर/] },
  { id: 'vita1', stage: '9m', stageHi: '9 महीने', stageEn: '9 months', dueMonths: 9, overdueAfterMonths: 12, hi: 'विटामिन-ए-1', en: 'Vitamin A-1', patterns: [/vit\w*\s*a|विटामिन\s*ए/] },
  { id: 'fipv3', stage: '9m', stageHi: '9 महीने', stageEn: '9 months', dueMonths: 9, overdueAfterMonths: 12, hi: 'आई.पी.वी.-3', en: 'fIPV-3', patterns: [/f?ipv\s*3|आई\.?पी\.?वी\.?\s*3/] },

  // 16–24 months
  { id: 'mr2', stage: '16m', stageHi: '16–24 महीने', stageEn: '16–24 months', dueMonths: 16, overdueAfterMonths: 24, hi: 'खसरा-रूबेला-2', en: 'MR-2', patterns: [/\bmr\s*2\b|measles\s*2|khasra\s*2|खसरा\S*\s*2/] },
  { id: 'dpt_b1', stage: '16m', stageHi: '16–24 महीने', stageEn: '16–24 months', dueMonths: 16, overdueAfterMonths: 24, hi: 'डी.पी.टी. बूस्टर-1', en: 'DPT Booster-1', patterns: [/\bdpt\b.*1|डी\.?पी\.?टी\.?.*1/] },
  { id: 'opv_b', stage: '16m', stageHi: '16–24 महीने', stageEn: '16–24 months', dueMonths: 16, overdueAfterMonths: 24, hi: 'पोलियो बूस्टर', en: 'OPV Booster', patterns: [/(?:opv|polio)\s*b|पोलियो\s*बूस्टर/] },

  // 5–6 years
  { id: 'dpt_b2', stage: '5y', stageHi: '5 साल', stageEn: '5 years', dueMonths: 60, overdueAfterMonths: 72, hi: 'डी.पी.टी. बूस्टर-2', en: 'DPT Booster-2', patterns: [/\bdpt\b.*2|डी\.?पी\.?टी\.?.*2/] },
]

export function ageInMonths(p) {
  if (!p || p.age == null) return null
  if (p.age === 0 && p.ageMonths != null) return p.ageMonths
  if (p.age > 6) return null
  return p.age * 12
}

export function patientVaccineKey(p) {
  if (!p?.name) return null
  const name = phoneticKey(p.name)
  if (!name) return null
  const village = p.village ? phoneticKey(p.village) : ''
  return `${name}|${village}`
}

export function evaluateVaccines(months, administeredIds = []) {
  if (months == null || months < 0) return { done: [], due: [], overdue: [], upcoming: [], all: [] }
  const set = new Set(administeredIds)
  const done = []
  const due = []
  const overdue = []
  const upcoming = []
  const all = NIS_VACCINES.map((v) => {
    let status = 'upcoming'
    if (set.has(v.id)) status = 'done'
    else if (months > v.overdueAfterMonths) status = 'overdue'
    else if (months >= v.dueMonths) status = 'due'
    const item = { ...v, status }
    if (status === 'done') done.push(item)
    else if (status === 'overdue') overdue.push(item)
    else if (status === 'due') due.push(item)
    else upcoming.push(item)
    return item
  })
  return { done, due, overdue, upcoming, all }
}

// Match spoken vaccine names ("BCG lag gaya", "polio 1 ho gaya") to vaccine IDs.
export function parseVaccineSpeech(input = '') {
  const t = normalize(input)
  if (!t) return []
  return NIS_VACCINES.filter((v) => v.patterns.some((re) => re.test(t))).map((v) => v.id)
}
