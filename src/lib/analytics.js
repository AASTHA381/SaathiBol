import { answerLocal } from './knowledge.js'
import { LEVEL, P, mk } from './phrases.js'
import { CLUSTERS, WINDOW_HOURS, detectOutbreaks } from './radar.js'
import { SYMPTOMS } from './symptoms.js'
import { normalize, phoneticKey } from './text.js'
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

// Answers a voice follow-up question right after the Morning Briefing, using
// ONLY live local/synced cases + vaccines + the 22-topic offline knowledge base
// (zero hallucination, works 100% offline).
export function answerBriefingQuestion(question, cases, vaccines = {}, now = Date.now()) {
  const t = normalize(question)

  // 1. Which children have overdue/due vaccines? (Also catches Chrome STT mishearing "टीके" as "तक" / "ठीक" in "किन बच्चों के तक बाकी है")
  if (
    /\b(?:tika|teeka|vaccin\w*|polio|bcg)\b|टीक[ेा]|टिक[ेा]|वैक्सीन/u.test(t) ||
    (/(?:बच्च[\p{L}\p{M}]*|bachch\w*|child|kid)/u.test(t) && /(?:बाकी|baki|due|pending|नाम|nam)/u.test(t))
  ) {
    const dueKids = []
    const seen = new Set()
    for (const c of cases) {
      const m = ageInMonths(c.patient)
      if (m == null) continue
      const k = patientVaccineKey(c.patient) || c.id
      if (seen.has(k)) continue
      seen.add(k)
      const vax = evaluateVaccines(m, (patientVaccineKey(c.patient) && vaccines[patientVaccineKey(c.patient)]) || [])
      const pending = [...vax.overdue, ...vax.due]
      if (pending.length > 0) {
        dueKids.push({
          name: c.patient.name || 'Unnamed',
          village: c.patient.village || '',
          pending,
          overdue: vax.overdue.length,
          due: vax.due.length,
        })
      }
    }
    if (!dueKids.length) {
      return P.briefingNoVaxDue
    }
    const topKids = dueKids.slice(0, 2)
    const cleanVax = (v) => v.hi.replace(/\./g, '') // smoother Hindi flow without dot pauses
    const listHi = topKids
      .map((k) => {
        const nextTwo = k.pending.slice(0, 2).map(cleanVax)
        const vText = nextTwo.length === 2 ? `${nextTwo[0]} और ${nextTwo[1]}` : nextTwo[0]
        return k.village ? `${k.village} की ${k.name} का ${vText} का टीका बाकी है` : `${k.name} का ${vText} का टीका बाकी है`
      })
      .join('। ')
    const listEn = topKids
      .map((k) => {
        const nextTwo = k.pending.slice(0, 2).map((v) => v.en)
        const vText = nextTwo.length === 2 ? `${nextTwo[0]} and ${nextTwo[1]}` : nextTwo[0]
        return k.village ? `${k.name} in ${k.village} is due for ${vText}` : `${k.name} is due for ${vText}`
      })
      .join('. ')
    const parts = topKids.flatMap((k) => [
      mk(k.name, k.name, k.name),
      ...(k.village ? [mk(k.village, k.village, k.village)] : []),
      ...k.pending.slice(0, 2).map((v) => mk(v.hi, v.en, v.en)),
      P.briefingKidVaxDue,
    ])
    return { ...mk(`${listHi}।`, `${listEn}.`, `${listEn}.`), parts }
  }

  // 2. Which cases are Urgent?
  if (/\b(?:urgent|gambhir|emergency|khatr\w*)\b|अर्जेंट|गंभीर|खतर/.test(t)) {
    const urg = cases.filter((c) => c.level === 'urgent' && !c.patient?.private).slice(0, 3)
    if (!urg.length) {
      return P.briefingNoUrgent
    }
    const namesHi = urg
      .map((c) => (c.patient.village ? `${c.patient.village} की ${c.patient.name || 'मरीज़'}` : c.patient.name || 'मरीज़'))
      .join(' और ')
    const namesEn = urg
      .map((c) => (c.patient.village ? `${c.patient.name || 'Patient'} from ${c.patient.village}` : c.patient.name || 'Patient'))
      .join(' and ')
    const parts = [
      P.briefingUrgentPrefix,
      ...urg.flatMap((c) => [
        ...(c.patient.name ? [mk(c.patient.name, c.patient.name, c.patient.name)] : []),
        ...(c.patient.village ? [mk(c.patient.village, c.patient.village, c.patient.village)] : []),
      ]),
      LEVEL.urgent.say[0],
    ]
    return { ...mk(`अर्जेंट केस में ${namesHi} हैं। इन्हें आज ही पीएचसी भेजिए।`, `Urgent cases: ${namesEn}. Inhe aaj hi PHC bhejiye.`, `Urgent cases are ${namesEn}. Send to PHC today.`), parts }
  }

  // 3. Outbreak / village cluster details ("बिसवां में कौन बीमार है", "दस्त के कितने केस")
  if (/\b(?:outbreak|cluster|bimari|bimar|kitne\s*case|kaun\s*kaun)\b|बिसवां|बिसवा|बीमार|कितने\s*केस|कौन\s*कौन|फैलाव/.test(t)) {
    const { alerts } = detectOutbreaks(cases, now)
    if (!alerts.length) {
      return P.briefingNoOutbreak
    }
    const top = alerts[0]
    const cl = CLUSTERS[top.cluster]
    const patients = top.cases.filter((c) => !c.patient?.private).slice(0, 3)
    const names = patients.map((c) => c.patient.name || 'मरीज़').join(', ')
    const parts = [P.briefingOutbreak, ...patients.map((c) => c.patient.name).filter(Boolean).map((n) => mk(n, n, n))]
    return {
      ...mk(
        `${top.village} में ${cl.hi} के ${top.count} केस हैं: ${names}।`,
        `${top.village} mein ${cl.en.toLowerCase()} ke ${top.count} case hain: ${names}.`,
        `${top.count} ${cl.en.toLowerCase()} cases in ${top.village}: ${names}.`,
      ),
      parts,
    }
  }

  // 4. Otherwise answer any health question from the 22-topic offline knowledge base!
  const local = answerLocal(question)
  if (local.matched) {
    return mk(local.answer.hi, local.answer.en, local.answer.en)
  }

  // 5. Honest fallback if not in database or knowledge base
  return P.briefingUnknown
}

// Real Uttar Pradesh (UP) village & block GPS coordinates (Sitapur / Barabanki / Lucknow / Unnao belt).
export const UP_VILLAGES = {
  biswan: { name: 'Biswan', district: 'Sitapur, UP', lat: 27.4926, lng: 81.0005 },
  sidhauli: { name: 'Sidhauli', district: 'Sitapur, UP', lat: 27.2785, lng: 80.8342 },
  mahmudabad: { name: 'Mahmudabad', district: 'Sitapur, UP', lat: 27.2955, lng: 81.1235 },
  sitapur: { name: 'Sitapur', district: 'Sitapur, UP', lat: 27.5619, lng: 80.6820 },
  dewasharif: { name: 'Dewasharif', district: 'Barabanki, UP', lat: 27.0378, lng: 81.1680 },
  barabanki: { name: 'Barabanki', district: 'Barabanki, UP', lat: 26.9240, lng: 81.1904 },
  mohanlalganj: { name: 'Mohanlalganj', district: 'Lucknow, UP', lat: 26.6828, lng: 80.9810 },
  malihabad: { name: 'Malihabad', district: 'Lucknow, UP', lat: 26.9195, lng: 80.7136 },
  bakshikatalab: { name: 'Bakshi Ka Talab', district: 'Lucknow, UP', lat: 26.9920, lng: 80.9035 },
  safipur: { name: 'Safipur', district: 'Unnao, UP', lat: 26.7375, lng: 80.3485 },
  rampur: { name: 'Rampur', district: 'Rampur, UP', lat: 28.8089, lng: 79.0250 },
  devpur: { name: 'Devpur', district: 'Sitapur, UP', lat: 27.3810, lng: 80.7610 },
  sonpur: { name: 'Sonpur', district: 'Sitapur, UP', lat: 27.4120, lng: 81.1450 },
}

const UP_LOOKUP = new Map(Object.entries(UP_VILLAGES).map(([k, v]) => [phoneticKey(k), v]))

export function lookupUpCoords(village) {
  const key = phoneticKey(village || '')
  const hit = UP_LOOKUP.get(key)
  if (hit) return { lat: hit.lat, lng: hit.lng, district: hit.district }
  // Deterministic fallback near Sitapur/Lucknow belt in Uttar Pradesh for any other spoken village.
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0
  const lat = 27.18 + ((h & 0xff) / 255 - 0.5) * 0.45
  const lng = 80.92 + (((h >> 8) & 0xff) / 255 - 0.5) * 0.55
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)), district: 'Uttar Pradesh' }
}

function outbreakPrediction(alert) {
  if (!alert) return 'Baseline activity — routine ASHA follow-up'
  const cl = CLUSTERS[alert.cluster]
  if (alert.level === 'alert') {
    if (alert.cluster === 'gastro') return `Outbreak risk (${alert.count} ${cl.en.toLowerCase()} in 72h) — check drinking water source & deploy ORS/Zinc`
    if (alert.cluster === 'fever') return `Outbreak risk (${alert.count} fever cases in 72h) — deploy malaria/dengue RDT & fogging`
    return `Outbreak risk (${alert.count} ${cl.en.toLowerCase()} in 72h) — dispatch PHC rapid response team`
  }
  return `Early cluster (${alert.count} ${cl.en.toLowerCase()} in 72h) — monitor village closely for next 48h`
}

export function villageMapData(cases, now = Date.now()) {
  const { alerts } = detectOutbreaks(cases, now)
  const alertByVillage = new Map()
  for (const a of alerts) {
    const k = phoneticKey(a.village)
    const prev = alertByVillage.get(k)
    if (!prev || (a.level === 'alert' && prev.level !== 'alert') || a.count > prev.count) alertByVillage.set(k, a)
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

  return [...byVillage.values()].map((v) => {
    const alert = alertByVillage.get(v.key) || null
    const radarLevel = alert?.level || null
    const severity = radarLevel === 'alert' || v.urgent > 0 ? 'urgent' : radarLevel === 'watch' || v.phc > 0 ? 'phc' : 'home'
    const coords = lookupUpCoords(v.village)
    return {
      ...v,
      ...coords,
      radarLevel,
      alert,
      prediction: outbreakPrediction(alert),
      severity,
    }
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
