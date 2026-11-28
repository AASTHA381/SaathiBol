import {
  extract,
  extractSymptoms,
  extractionScore,
  hasAnyField,
  parseAgeAnswer,
  parseDurationAnswer,
  parseNameAnswer,
  parseTempAnswer,
  parseVillageAnswer,
} from './extract.js'
import { findMatchingPatients } from './patients.js'
import { P, QUESTIONS, YES_NO_KEYS, confirmPhrase, returningFollowUpPhrase, returningMatchPhrase, verifyPhrase } from './phrases.js'
import { detectLangSwitch, normalize, parseYesNo } from './text.js'
import { scanSensitive } from './sensitive.js'
import { triage } from './triage.js'

// The dialogue engine is pure: step(session, utterance) -> { s, say, expect, ... }.
// It knows nothing about microphones or speakers, so it is easy to test and
// the speech layer can be swapped without touching the conversation logic.

export const MAX_QUESTIONS = 4
export const MAX_UNCLEAR = 3 // 1st and 2nd failure retry, 3rd offers the icon picker
export const REJECT_CONF = 0.45
export const LOW_CONF = 0.7

export function emptyPatient() {
  return {
    name: null,
    age: null,
    ageMonths: null,
    ageLabel: null,
    village: null,
    private: false,
    sex: null,
    avatar: null,
    returning: false,
    symptoms: [],
    denied: [],
    durationDays: null,
    pregnant: null,
    tempLevel: null,
    tempValue: null,
  }
}

export function newSession(lang = 'hi') {
  return {
    lang,
    stage: 'pre', // 'pre' = before the read-back is confirmed, 'post' = follow-ups
    patient: emptyPatient(),
    current: { kind: 'capture' },
    prompt: [P.greeting],
    expect: 'free',
    uncertain: [],
    verified: [],
    answered: [],
    qRetry: {},
    questionsAsked: 0,
    verifyCount: 0,
    unclear: 0,
    corrections: 0,
    source: 'voice',
    transcript: [],
  }
}

export function start(s) {
  return out(s, [P.greeting], 'free')
}

function out(s, say, expect, extra = {}) {
  return { s: { ...s, prompt: say, expect }, say, expect, ...extra }
}

const uniq = (a) => [...new Set(a)]

export function isUnclear(u) {
  if (!(u.text || '').trim()) return true
  const c = u.confidence
  if (c != null) {
    if (c < REJECT_CONF) return true
    if (u.noisy && c < LOW_CONF) return true
  }
  return false
}

function unclear(s, say = P.unclear) {
  const n = s.unclear + 1
  if (n >= MAX_UNCLEAR) return toPicker(s)
  const lines = s.current.kind === 'capture' ? [say] : [say, ...s.prompt]
  return { s: { ...s, unclear: n }, say: lines, expect: s.expect }
}

function toPicker(s) {
  return out({ ...s, current: { kind: 'picker' }, unclear: 0 }, [P.pickIcons], 'picker', { picker: true })
}

export function backToCapture(s) {
  return out({ ...s, current: { kind: 'capture' }, unclear: 0, patient: emptyPatient(), uncertain: [], verified: [] }, [P.greeting], 'free')
}

export function pickerNow(s, say = P.pickIcons) {
  return out({ ...s, current: { kind: 'picker' }, unclear: 0 }, [say], 'picker', { picker: true })
}

function chooseAlternative(s, u) {
  if (!u.alternatives || u.alternatives.length < 2 || s.current.kind !== 'capture') return u
  let best = u.alternatives[0]
  let bestScore = extractionScore(extract(best.text))
  for (const alt of u.alternatives.slice(1)) {
    const sc = extractionScore(extract(alt.text))
    if (sc > bestScore) {
      best = alt
      bestScore = sc
    }
  }
  return { ...u, text: best.text, confidence: best.confidence ?? u.confidence }
}

export function step(s0, u0, { cases = [] } = {}) {
  let s = s0
  let u = chooseAlternative(s, u0)
  if (isUnclear(u)) return unclear(s)

  // Stigma-safe: strip sensitive words first, so they are never read back, extracted or stored.
  const sens = scanSensitive(u.text)
  if (sens.found) {
    u = { ...u, text: sens.text }
    s = { ...s, patient: { ...s.patient, private: true } }
  }

  const sw = detectLangSwitch(u.text)
  if (sw) {
    s = { ...s, lang: sw }
    return { s, say: [sw === 'en' ? P.switchedEn : P.switchedHi, ...s.prompt], expect: s.expect, switched: sw }
  }

  switch (s.current.kind) {
    case 'capture':
      return onCapture(s, u, cases)
    case 'disambiguate':
      return onDisambiguate(s, u)
    case 'returning_update':
      return onReturningUpdate(s, u)
    case 'confirm':
      return onConfirm(s, u)
    case 'verify':
      return onVerify(s, u)
    case 'q':
      return onAnswer(s, u)
    default:
      return { s, say: [], expect: 'none' }
  }
}

// ---- merging --------------------------------------------------------------

function merge(s, ex, u, { override = false } = {}) {
  const p = { ...s.patient }
  const lowConf = (u.confidence ?? 1) < LOW_CONF
  const unc = [...s.uncertain]
  const flag = (k) => {
    if (!unc.includes(k) && !s.verified.includes(k)) unc.push(k)
  }
  if (ex.name && (override || !p.name)) {
    p.name = ex.name
    if (ex.nameAmbiguous || lowConf) flag('name')
  }
  if (ex.village && (override || !p.village)) p.village = ex.village
  if (ex.age != null && (override || p.age == null)) {
    p.age = ex.age
    p.ageMonths = ex.ageMonths
    p.ageLabel = null
    if (ex.ageAmbiguous || lowConf) flag('age')
  }
  if (override) p.symptoms = p.symptoms.filter((id) => !ex.denied.includes(id))
  p.symptoms = uniq([...p.symptoms, ...ex.symptoms])
  p.denied = uniq([...p.denied, ...ex.denied]).filter((id) => !p.symptoms.includes(id))
  if (ex.durationDays != null && (override || p.durationDays == null)) {
    p.durationDays = ex.durationDays
    if (ex.durationAmbiguous || lowConf) flag('duration')
  }
  if (ex.pregnant != null) p.pregnant = ex.pregnant
  if (ex.sex) p.sex = ex.sex
  if (p.pregnant === true) p.sex = 'F'
  if (ex.tempLevel) {
    p.tempLevel = ex.tempLevel
    p.tempValue = ex.tempValue
  }
  return { ...s, patient: p, uncertain: unc }
}

// Used for the live patient card while the ASHA is still talking.
export function previewPatient(s, interimText) {
  const sens = scanSensitive(interimText)
  const base = sens.found ? { ...s, patient: { ...s.patient, private: true } } : s
  const ex = extract(sens.text)
  if (!hasAnyField(ex)) return base.patient
  return merge(base, ex, { confidence: 1 }, { override: s.current.kind === 'capture' && s.corrections > 0 }).patient
}

// ---- capture / returning disambiguation / confirm / verify ------------------

const IMPROVED_RE = /\b(?:thik|theek|behtar|aram|aaram|better|fine|improved|normal|ok|okay)\b|ठीक|बेहतर|आराम|सुधार|कम\s*हो\s*गया/u
const SAME_RE = /\b(?:vahi|wahi|same|badla\s*nahi|unchanged)\b|वही|बदला\s*नहीं|वैसा\s*ही/u

function onCapture(s, u, cases = []) {
  const ex = extract(u.text)
  if (!hasAnyField(ex) && !s.patient.private) return unclear(s)

  // If the ASHA mentions a known patient's name (even just "Geeta, Rampur gaon"),
  // offer returning-patient confirmation & disambiguation instead of starting from scratch.
  if (ex.name && !s.patient.returning && cases.length > 0 && s.corrections === 0) {
    const candidates = findMatchingPatients(cases, ex)
    if (candidates.length > 0) {
      const next = {
        ...s,
        unclear: 0,
        transcript: [...s.transcript, u.text],
        current: { kind: 'disambiguate', candidates, index: 0, pendingEx: ex, pendingU: u },
      }
      return out(next, [returningMatchPhrase(candidates[0])], 'yesno')
    }
  }

  s = merge({ ...s, unclear: 0, transcript: [...s.transcript, u.text] }, ex, u)
  return afterCapture(s)
}

function onDisambiguate(s, u) {
  const { candidates, index, pendingEx, pendingU } = s.current
  const yn = parseYesNo(u.text)
  if (!yn) return unclear(s, P.yesNo)
  s = { ...s, unclear: 0, transcript: [...s.transcript, u.text] }

  if (yn === 'yes') {
    const cand = candidates[index]
    const prefilled = {
      ...s.patient,
      name: cand.name,
      village: cand.village ?? pendingEx.village ?? s.patient.village,
      age: cand.age ?? pendingEx.age ?? s.patient.age,
      ageMonths: cand.ageMonths ?? pendingEx.ageMonths ?? s.patient.ageMonths,
      sex: cand.sex ?? pendingEx.sex ?? s.patient.sex,
      pregnant: cand.pregnant ?? pendingEx.pregnant ?? s.patient.pregnant,
      avatar: cand.avatar ?? null,
      returning: true,
    }
    let next = { ...s, patient: prefilled, uncertain: [], verified: ['name', 'age'] }
    // If today's symptoms were already spoken in the opening sentence, confirm directly.
    if (pendingEx.symptoms.length > 0 || pendingEx.denied.length > 0) {
      next = merge(next, { ...pendingEx, name: null, age: null }, pendingU)
      return askConfirm(next)
    }
    return out({ ...next, current: { kind: 'returning_update', candidate: cand } }, [returningFollowUpPhrase(cand)], 'free')
  }

  // User said "no": show the next matching candidate if one exists (e.g. the 2nd Geeta in Rampur).
  if (index + 1 < candidates.length) {
    const nextIdx = index + 1
    return out({ ...s, current: { kind: 'disambiguate', candidates, index: nextIdx, pendingEx, pendingU } }, [returningMatchPhrase(candidates[nextIdx])], 'yesno')
  }

  // None of the candidates matched -> treat as a new patient.
  const merged = merge(s, pendingEx, pendingU)
  if (merged.patient.symptoms.length > 0 || merged.patient.age != null) {
    return afterCapture(merged)
  }
  return out({ ...merged, current: { kind: 'capture' }, corrections: merged.corrections + 1 }, [P.returningNewPatient], 'free')
}

function onReturningUpdate(s, u) {
  const { candidate } = s.current
  const ex = extract(u.text)
  const norm = normalize(u.text)
  s = { ...s, unclear: 0, transcript: [...s.transcript, u.text] }

  if (ex.symptoms.length > 0 || ex.denied.length > 0 || ex.durationDays != null || ex.pregnant != null || ex.tempLevel) {
    const merged = merge(s, { ...ex, name: null, age: null }, u, { override: true })
    return askConfirm({ ...merged, uncertain: [] })
  }

  if (SAME_RE.test(norm)) {
    const prevSyms = candidate.lastVisit?.patient?.symptoms || []
    const p = { ...s.patient, symptoms: uniq([...s.patient.symptoms, ...prevSyms]) }
    return askConfirm({ ...s, patient: p, uncertain: [] })
  }

  if (IMPROVED_RE.test(norm) || parseYesNo(u.text) === 'no') {
    return finish(s)
  }

  return { s, say: [P.askAgain, P.returningAskChange], expect: 'free' }
}

function afterCapture(s) {
  const pending = s.uncertain.filter((k) => !s.verified.includes(k))
  // A single doubtful field is read back on its own; several are covered by the full read-back.
  if (pending.length === 1 && s.verifyCount < 3) return askVerify(s, pending[0])
  return askConfirm({ ...s, uncertain: [], verified: uniq([...s.verified, ...pending]) })
}

function askConfirm(s) {
  return out({ ...s, current: { kind: 'confirm' } }, [confirmPhrase(s.patient)], 'yesno')
}

function askVerify(s, key) {
  return out({ ...s, current: { kind: 'verify', key }, verifyCount: s.verifyCount + 1 }, [verifyPhrase(key, s.patient)], 'yesno')
}

function onConfirm(s, u) {
  const yn = parseYesNo(u.text)
  const ex = extract(u.text)
  if (yn === 'yes') return advance({ ...s, stage: 'post', transcript: [...s.transcript, u.text] })
  if (hasAnyField(ex)) {
    // A spoken correction ("nahi, umar 38 hai") replaces the earlier value.
    const m = merge({ ...s, unclear: 0, transcript: [...s.transcript, u.text] }, ex, u, { override: true })
    return askConfirm({ ...m, uncertain: [] })
  }
  if (yn === 'no') {
    return out(
      { ...s, patient: emptyPatient(), uncertain: [], verified: [], corrections: s.corrections + 1, current: { kind: 'capture' }, unclear: 0 },
      [P.confirmNo],
      'free',
    )
  }
  return unclear(s, P.yesNo)
}

function onVerify(s, u) {
  const { key } = s.current
  const yn = parseYesNo(u.text)
  if (!yn) return unclear(s, P.yesNo)
  s = { ...s, unclear: 0, transcript: [...s.transcript, u.text], uncertain: s.uncertain.filter((k) => k !== key) }
  if (yn === 'yes') return resume({ ...s, verified: uniq([...s.verified, key]) })
  const p = { ...s.patient }
  if (key === 'name') p.name = null
  if (key === 'age') Object.assign(p, { age: null, ageMonths: null, ageLabel: null })
  if (key === 'duration') p.durationDays = null
  if (key === 'temp') Object.assign(p, { tempLevel: null, tempValue: null })
  return askQuestion({ ...s, patient: p, verified: uniq([...s.verified, key]) }, key)
}

function resume(s) {
  return s.stage === 'post' ? advance(s) : afterCapture(s)
}

// ---- follow-up questions ------------------------------------------------------

export function nextQuestion(s) {
  const p = s.patient
  const has = (id) => p.symptoms.includes(id)
  const no = (id) => p.denied.includes(id)
  const child = p.age != null && p.age < 5
  const urgent = triage(p).level === 'urgent'
  const order = [
    ['symptoms', !p.symptoms.length],
    ['age', p.age == null],
    ['breathing', child && !has('breathing') && !no('breathing')],
    ['pregnant', p.pregnant == null && p.sex === 'F' && p.age != null && p.age >= 12 && p.age <= 50],
    ['bleeding', p.pregnant === true && !has('bleeding') && !no('bleeding')],
    ['abdominal', p.pregnant === true && !has('abdominal') && !no('abdominal')],
    ['fever', !has('fever') && !no('fever')],
    ['duration', p.symptoms.length > 0 && p.durationDays == null],
    ['temp', has('fever') && !p.tempLevel],
    ['name', !p.name],
    ['village', !p.village],
  ]
  // Once the case is already urgent, only danger signs and the fever level are still worth asking.
  const allowed = urgent ? ['bleeding', 'breathing', 'temp'] : null
  const skipPrivate = p.private ? ['pregnant', 'bleeding', 'abdominal'] : [] // do not probe further around a private matter
  const hit = order.find(
    ([k, need]) =>
      need &&
      !s.answered.includes(k) &&
      !skipPrivate.includes(k) &&
      (!allowed || allowed.includes(k)) &&
      (!s.noVoice || YES_NO_KEYS.includes(k)), // without a working microphone only tap-able yes/no questions make sense
  )
  return hit ? hit[0] : null
}

function advance(s) {
  const key = s.questionsAsked < MAX_QUESTIONS ? nextQuestion(s) : null
  return key ? askQuestion(s, key) : finish(s)
}

function askQuestion(s, key) {
  const expect = YES_NO_KEYS.includes(key) ? 'yesno' : 'free'
  return out(
    { ...s, current: { kind: 'q', key }, answered: uniq([...s.answered, key]), questionsAsked: s.questionsAsked + 1 },
    [QUESTIONS[key]],
    expect,
  )
}

function onAnswer(s, u) {
  const { key } = s.current
  const p = { ...s.patient }
  const conf = u.confidence ?? 1
  let ok = false

  if (YES_NO_KEYS.includes(key)) {
    const yn = parseYesNo(u.text)
    if (yn) {
      ok = true
      const yes = yn === 'yes'
      if (key === 'pregnant') {
        p.pregnant = yes
        if (yes) p.sex = 'F'
      } else if (yes) {
        p.symptoms = uniq([...p.symptoms, key])
        p.denied = p.denied.filter((id) => id !== key)
      } else {
        p.denied = uniq([...p.denied, key])
        p.symptoms = p.symptoms.filter((id) => id !== key)
      }
      const extra = extract(u.text)
      if (yes && p.durationDays == null && extra.durationDays != null) p.durationDays = extra.durationDays
    }
  } else if (key === 'symptoms') {
    const { symptoms, denied } = extractSymptoms(normalize(u.text))
    if (symptoms.length) {
      ok = true
      p.symptoms = uniq([...p.symptoms, ...symptoms])
      p.denied = uniq([...p.denied, ...denied])
    }
  } else if (key === 'age') {
    const a = parseAgeAnswer(u.text)
    if (a) { ok = true; Object.assign(p, a, { ageLabel: null }) }
  } else if (key === 'duration') {
    const d = parseDurationAnswer(u.text)
    if (d) { ok = true; p.durationDays = d.days }
  } else if (key === 'temp') {
    const t = parseTempAnswer(u.text)
    if (t) { ok = true; Object.assign(p, t) }
  } else if (key === 'village') {
    const v = parseVillageAnswer(u.text)
    if (v) { ok = true; p.village = v }
  } else if (key === 'name') {
    const n = parseNameAnswer(u.text)
    if (n) { ok = true; p.name = n }
  }

  s = { ...s, patient: p, unclear: 0, transcript: [...s.transcript, u.text] }
  if (!ok) {
    const tries = (s.qRetry[key] ?? 0) + 1
    s = { ...s, qRetry: { ...s.qRetry, [key]: tries } }
    if (tries >= 2) return resume(s) // give up on this one rather than loop
    return { s, say: [P.askAgain, QUESTIONS[key]], expect: s.expect }
  }
  if (conf < LOW_CONF && ['age', 'duration', 'temp', 'name'].includes(key) && !s.verified.includes(key)) {
    return askVerify(s, key)
  }
  return resume(s)
}

function finish(s) {
  const result = triage(s.patient)
  return out({ ...s, current: { kind: 'done' } }, result.say, 'none', {
    finished: { patient: s.patient, triage: result, transcript: s.transcript, source: s.source },
  })
}

// ---- icon picker fallback -------------------------------------------------------

export function fromPicker(s, sel) {
  const p = {
    ...emptyPatient(),
    symptoms: sel.symptoms,
    durationDays: sel.durationDays ?? null,
    village: sel.village ?? null,
    private: Boolean(sel.private),
    pregnant: sel.pregnant ? true : null,
    sex: sel.pregnant ? 'F' : null,
    age: sel.ageBand.age,
    ageLabel: sel.ageBand.label,
  }
  return askConfirm({ ...s, patient: p, uncertain: [], verified: [], unclear: 0, stage: 'pre', source: 'picker' })
}
