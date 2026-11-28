import { CLUSTERS, WINDOW_HOURS, detectOutbreaks } from './radar.js'
import { SYMPTOMS } from './symptoms.js'
import { phoneticKey } from './text.js'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from './vaccines.js'

// Builds a concise 72-hour supervisor brief from local/synced cases.
export function buildTrendSummary(cases, vaccines = {}, now = Date.now()) {
  const since = now - WINDOW_HOURS * 3600 * 1000
  const recent = cases.filter((c) => new Date(c.createdAt).getTime() >= since)
  const urgent = recent.filter((c) => c.level === 'urgent').length
  const phc = recent.filter((c) => c.level === 'phc').length
  const pendingPhotos = cases.filter((c) => c.photo && !c.patient.private && (c.photo.status || 'pending') === 'pending').length
  const { alerts } = detectOutbreaks(cases, now)

  // Count distinct children under 6 with overdue vaccines.
  const seenChildren = new Set()
  let overdueChildren = 0
  for (const c of cases) {
    const m = ageInMonths(c.patient)
    if (m == null) continue
    const k = patientVaccineKey(c.patient) || c.id
    if (seenChildren.has(k)) continue
    seenChildren.add(k)
    const vax = evaluateVaccines(m, (patientVaccineKey(c.patient) && vaccines[patientVaccineKey(c.patient)]) || [])
    if (vax.overdue.length > 0) overdueChildren++
  }

  const lines = []
  if (alerts.length > 0) {
    const top = alerts[0]
    const cl = CLUSTERS[top.cluster]
    lines.push(`${top.level === 'alert' ? 'Outbreak alert' : 'Watch'}: ${top.count} ${cl.en.toLowerCase()} cases in ${top.village} (last 72h).`)
  }
  if (urgent > 0) lines.push(`${urgent} urgent case${urgent > 1 ? 's' : ''} and ${phc} PHC visit${phc === 1 ? '' : 's'} in the last 72h.`)
  else if (recent.length > 0) lines.push(`${recent.length} visit${recent.length > 1 ? 's' : ''} logged in the last 72h, no urgent cases.`)
  else lines.push('No visits recorded in the last 72 hours.')
  if (overdueChildren > 0) lines.push(`${overdueChildren} child${overdueChildren > 1 ? 'ren' : ''} with overdue NIS vaccines.`)
  if (pendingPhotos > 0) lines.push(`${pendingPhotos} symptom photo${pendingPhotos > 1 ? 's' : ''} waiting for review.`)

  return { recentCount: recent.length, urgent, phc, pendingPhotos, overdueChildren, alerts, lines }
}

// Deterministic offline coordinates for villages on the 360x180 SVG map.
function hashPos(key, index) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0
  const cols = 3
  const col = index % cols
  const row = Math.floor(index / cols) % 2
  const baseX = 72 + col * 108
  const baseY = 58 + row * 72
  const jitterX = ((h & 0xf) - 7) * 2
  const jitterY = (((h >> 4) & 0xf) - 7) * 1.5
  return { x: Math.max(46, Math.min(314, baseX + jitterX)), y: Math.max(36, Math.min(144, baseY + jitterY)) }
}

export function villageMapData(cases, now = Date.now()) {
  const { alerts } = detectOutbreaks(cases, now)
  const alertByVillage = new Map()
  for (const a of alerts) {
    const k = phoneticKey(a.village)
    if (!alertByVillage.has(k) || a.level === 'alert') alertByVillage.set(k, a.level)
  }

  const byVillage = new Map()
  for (const c of cases) {
    if (!c.patient?.village) continue
    const k = phoneticKey(c.patient.village)
    const entry = byVillage.get(k) ?? { key: k, village: c.patient.village, total: 0, urgent: 0, phc: 0, home: 0 }
    entry.total++
    entry[c.level] = (entry[c.level] || 0) + 1
    byVillage.set(k, entry)
  }

  return [...byVillage.values()].map((v, i) => {
    const radarLevel = alertByVillage.get(v.key)
    const severity = radarLevel === 'alert' || v.urgent > 0 ? 'urgent' : radarLevel === 'watch' || v.phc > 0 ? 'phc' : 'home'
    return { ...v, radarLevel: radarLevel || null, severity, ...hashPos(v.key, i) }
  })
}

const csvCell = (val) => {
  const s = String(val ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Privacy-safe CSV export for the ANM register: confidential visits always have
// masked names and no transcript details.
export function casesToCsv(cases) {
  const header = ['Date', 'Urgency', 'Name', 'Age', 'Village', 'Household', 'Pregnant', 'Symptoms', 'DurationDays', 'Protocol', 'Synced', 'Private']
  const rows = cases.map((c) => {
    const p = c.patient
    const safeName = p.private ? 'Confidential' : p.name || 'Unnamed'
    const syms = p.private ? 'Private matter' : p.symptoms.map((id) => SYMPTOMS[id]?.en || id).join('; ')
    return [
      c.createdAt,
      c.level,
      safeName,
      p.age ?? '',
      p.village || '',
      p.householdId || '',
      p.pregnant ? 'Yes' : 'No',
      syms,
      p.durationDays ?? '',
      c.protocol?.en || c.rule || '',
      c.synced ? 'Yes' : 'Pending',
      p.private ? 'Yes' : 'No',
    ]
      .map(csvCell)
      .join(',')
  })
  return [header.join(','), ...rows].join('\n')
}
