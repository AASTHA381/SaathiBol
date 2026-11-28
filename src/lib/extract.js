import { SYMPTOMS, SYMPTOM_IDS } from './symptoms.js'
import {
  NUM_RE,
  collapseWord,
  isNegated,
  isNumberWord,
  lightNormalize,
  normalize,
  parseNum,
  titleCase,
  NO_WORDS,
  YES_WORDS,
} from './text.js'

const L = '[\\p{L}\\p{M}\\d]'
const rx = (src, flags = '') => new RegExp(src, `u${flags}`)

const DAY = '(?:din|dino|dinon|day|days|दिन|दिनों|दिनो)'
const WEEK = '(?:hafte|hafta|hafton|week|weeks|saptah|हफ्ते|हफ्ता|हफ्तों|सप्ताह)'
const MONTH = '(?:mahine|mahina|mahino|month|months|महीने|महीना|महिने|माह)'
const YEAR = '(?:sal|varsh|year|years|yrs|yr|baras|साल|वर्ष|बरस)'
const SE = '(?:se|से)'
const CHILD_WORD = '(?:bachch\\p{L}*|baby|shishu|ladk\\p{L}*|बच्च[\\p{L}\\p{M}]*|शिशु|बेबी|लडक[\\p{L}\\p{M}]*)'

const DURATION_PATTERNS = [
  { re: rx(`(?<!${L})(${NUM_RE})\\s*${DAY}(?!${L})`), mult: 1 },
  { re: rx(`(?<!${L})(${NUM_RE})\\s*${WEEK}(?!${L})`), mult: 7, needsSeIfPregnant: true },
  { re: rx(`(?<!${L})(${NUM_RE})\\s*${MONTH}\\s*${SE}(?!${L})`), mult: 30 },
]

const NAME_STOP_PARTICLES = new Set(['ko', 'ki', 'ka', 'ke', 'ne', 'se', 'ka', 'को', 'की', 'का', 'के', 'ने', 'से'])
const NAME_STOP = new Set([
  ...NAME_STOP_PARTICLES,
  'mein', 'me', 'main', 'hai', 'hain', 'he', 'h', 'tha', 'thi', 'hu', 'hun', 'hon', 'ye', 'yeh', 'ya', 'aur', 'and', 'is', 'the', 'a', 'vahi', 'wahi', 'ab', 'sab',
  'age', 'umar', 'umr', 'sal', 'year', 'years', 'din', 'dino', 'day', 'days', 'hafta', 'hafte', 'week', 'mahine', 'mahina', 'naam', 'nam', 'name',
  'marez', 'patient', 'pregnant', 'mahila', 'aurat', 'ladki', 'ladka', 'admi', 'purush', 'bachcha', 'bachchi', 'baby', 'bimar', 'bimari',
  'takleef', 'taklif', 'pareshani', 'problem', 'dard', 'kal', 'aj', 'parson', 'subah', 'kai', 'kuch', 'bahut', 'tez', 'halka', 'nahi', 'nhi',
  'pet', 'pait', 'sar', 'sir', 'badan', 'sans', 'dam', 'body', 'head', 'stomach', 'belly', 'jod', 'khun', 'rakt', 'garbh', 'bimar',
  'gaon', 'gav', 'gao', 'gram', 'village', 'गांव', 'ग्राम',
  'में', 'मैं', 'है', 'हैं', 'था', 'थी', 'हूं', 'हूँ', 'ये', 'यह', 'या', 'और', 'वही', 'वैसा', 'अब', 'सब', 'उम्र', 'साल', 'वर्ष', 'दिन', 'हफ्ते', 'महीने', 'नाम', 'मरीज',
  'महिला', 'औरत', 'लडकी', 'लडका', 'आदमी', 'पुरुष', 'बच्चा', 'बच्ची', 'बीमार', 'तकलीफ', 'दर्द', 'कल', 'आज', 'परसों', 'सुबह', 'कई', 'कुछ',
  'बहुत', 'तेज', 'हल्का', 'नहीं', 'पेट', 'सिर', 'सर', 'बदन', 'सांस', 'दम', 'खून', 'गर्भवती',
  ...YES_WORDS,
  ...NO_WORDS,
])
const UNIT_TOKENS = new Set(['sal', 'year', 'years', 'din', 'dino', 'day', 'days', 'hafta', 'hafte', 'week', 'mahine', 'साल', 'वर्ष', 'दिन', 'हफ्ते', 'महीने'])
const NAME_FILLER = new Set(['marez', 'patient', 'ye', 'yeh', 'madam', 'namaste', 'namaskar', 'mera', 'meri', 'iska', 'iski', 'uska', 'uski', 'naam', 'nam', 'name', 'is', 'the', 'ek', 'my', 'her', 'his', 'this', 'mere', 'मरीज', 'यह', 'ये', 'नमस्ते', 'नमस्कार', 'मेरा', 'मेरी', 'इसका', 'इसकी', 'उसका', 'उसकी', 'नाम', 'एक'])
const HONORIFICS = new Set(['devi', 'kumari', 'kumar', 'bai', 'begum', 'khatun', 'bibi', 'rani', 'kaur', 'singh', 'lal', 'देवी', 'कुमारी', 'कुमार', 'बाई', 'बेगम', 'खातून', 'बीबी', 'रानी', 'कौर', 'सिंह', 'लाल'])
const FEMALE_NAME_HINT = new Set(['devi', 'kumari', 'bai', 'begum', 'khatun', 'bibi', 'rani', 'kaur', 'देवी', 'कुमारी', 'बाई', 'बेगम', 'खातून', 'बीबी', 'रानी', 'कौर'])
const MALE_NAME_HINT = new Set(['kumar', 'कुमार'])

const FEMALE_RE = rx(`(?<!${L})(?:mahila|aurat|ladki|beti|bahu|biwi|patni|didi|behen|woman|female|girl|lady)(?!${L})|महिला|औरत|लडकी|बेटी|बहू|पत्नी|दीदी|बहन`)
const MALE_RE = rx(`(?<!${L})(?:admi|purush|ladka|beta|pati|male|man|boy|bhai|baba)(?!${L})|आदमी|पुरुष|लडका|बेटा|पति|भाई`)
const PREGNANT_SRC =
  `(?<!${L})(?:garbh\\p{L}*|gabh\\p{L}*|pregnan\\p{L}*|pragnen\\p{L}*|expecting)(?!${L})|(?<!${L})pet\\s+se\\s+(?:hai|hain|he|hu\\p{L}*|th\\p{L}*)(?!${L})|गर्भ[\\p{L}\\p{M}]*|प्रेग्नेंट|प्रेगनेंट|प्रेग्नेंसी|गाभिन|पेट\\s+से\\s+(?:है|हैं|हूं|थी|हुई)`
const PREGNANT_RE = rx(PREGNANT_SRC, 'g')
const PREGNANT_TOKEN_RE = rx(PREGNANT_SRC)

function emptyExtraction() {
  return {
    name: null,
    nameAmbiguous: false,
    village: null,
    age: null,
    ageMonths: null,
    ageAmbiguous: false,
    sex: null,
    symptoms: [],
    denied: [],
    durationDays: null,
    durationAmbiguous: false,
    pregnant: null,
    tempLevel: null,
    tempValue: null,
  }
}

function matchAll(re, text) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
  return [...text.matchAll(g)]
}

function mark(used, m) {
  for (let i = m.index; i < m.index + m[0].length; i++) used[i] = true
}

export function extractSymptoms(t) {
  const symptoms = []
  const denied = []
  for (const id of SYMPTOM_IDS) {
    let present = false
    let negated = false
    for (const re of SYMPTOMS[id].patterns) {
      for (const m of matchAll(re, t)) {
        if (isNegated(t, m.index, m.index + m[0].length)) negated = true
        else present = true
      }
    }
    if (present) symptoms.push(id)
    else if (negated) denied.push(id)
  }
  return { symptoms, denied }
}

function tokenIsLexicon(tok) {
  return SYMPTOM_IDS.some((id) => SYMPTOMS[id].patterns.some((re) => re.test(tok))) || PREGNANT_TOKEN_RE.test(tok)
}

export function extractName(input) {
  const lt = lightNormalize(input)
  const explicit = lt.match(/(?:^|[\s,])(?:naa?m|नाम)\s+(?:hai\s+|है\s+)?([^,\d]+?)(?:\s+(?:hai|he|h|है)(?=[\s,]|$)|,|$)/u)
  let tokens
  let clean = false
  if (explicit) {
    tokens = explicit[1].trim().split(/\s+/)
    clean = true
  } else {
    const firstSeg = lt.split(',')[0]
    tokens = firstSeg.split(/\s+/).filter(Boolean)
    while (tokens.length && NAME_FILLER.has(collapseWord(tokens[0]))) tokens.shift()
  }
  const name = []
  let stoppedBy = null
  for (const raw of tokens) {
    const tok = collapseWord(raw)
    if (/\d/.test(tok)) { stoppedBy = 'digit'; break }
    if (!/\p{L}/u.test(raw)) continue // skip masked symbols like ••• or stray punctuation
    if (NAME_STOP.has(tok) || isNumberWord(tok) || tokenIsLexicon(tok)) { stoppedBy = tok; break }
    name.push(raw)
  }
  if (stoppedBy && UNIT_TOKENS.has(stoppedBy) && name.length) name.pop() // an unknown number word right before "saal"
  if (name.length === 0 || name.length > 4) return { name: null, ambiguous: false }
  const display = titleCase(name.join(' '))
  const last = name[name.length - 1]
  const honorific = name.some((n) => HONORIFICS.has(n))
  const ended = stoppedBy == null || stoppedBy === 'digit' || NAME_STOP_PARTICLES.has(stoppedBy)
  return {
    name: display,
    ambiguous: !(clean || honorific || ended),
    sex: FEMALE_NAME_HINT.has(last) ? 'F' : MALE_NAME_HINT.has(last) ? 'M' : null,
  }
}

function tempFrom(value) {
  const f = value < 45 ? (value * 9) / 5 + 32 : value
  return { tempValue: value, tempLevel: f >= 102 ? 'high' : f >= 99 ? 'mild' : 'normal' }
}

export function extractDuration(t, { pregnant = false } = {}) {
  for (const { re, mult, needsSeIfPregnant } of DURATION_PATTERNS) {
    const m = t.match(re)
    if (m) {
      if (needsSeIfPregnant && pregnant && !new RegExp(`${SE}`, 'u').test(t.slice(m.index + m[0].length, m.index + m[0].length + 6))) continue
      const n = parseNum(m[1])
      if (n != null) return { days: Math.round(n * mult), ambiguous: false, range: [m.index, m.index + m[0].length] }
    }
  }
  let m = t.match(rx(`(?<!${L})(?:kai|kuch|bahut|कई|कुछ)\\s+${DAY}`))
  if (m) return { days: 4, ambiguous: true, range: [m.index, m.index + m[0].length] }
  m = t.match(rx(`(?:hafte?|hafta|हफ्ते|हफ्ता|सप्ताह)\\s*(?:bhar|भर)`))
  if (m) return { days: 7, ambiguous: false, range: [m.index, m.index + m[0].length] }
  m = t.match(rx(`(?<!${L})(?:parson|parso)\\s+${SE}|परसों\\s*से|परसो\\s*से`))
  if (m) return { days: 2, ambiguous: false, range: [m.index, m.index + m[0].length] }
  m = t.match(rx(`(?<!${L})kal\\s+${SE}(?!${L})|कल\\s*से`))
  if (m) return { days: 1, ambiguous: false, range: [m.index, m.index + m[0].length] }
  m = t.match(rx(`(?<!${L})(?:aj|abhi|subah)\\s+(?:subah\\s+)?${SE}(?!${L})|आज\\s*(?:सुबह\\s*)?से|सुबह\\s*से|अभी\\s*से`))
  if (m) return { days: 0, ambiguous: false, range: [m.index, m.index + m[0].length] }
  return null
}


const VILLAGE_KW = '(?:gaon|gav|gao|gram|village|गांव|ग्राम)'
const VILLAGE_SKIP = new Set([
  'se', 'mein', 'me', 'ki', 'ka', 'ke', 'hai', 'he', 'h', 'ko', 'ne', 'mera', 'meri', 'is', 'us', 'ye', 'yeh', 'wo', 'woh', 'ek', 'the', 'of', 'in', 'from', 'name', 'naam', 'nam',
  'से', 'में', 'की', 'का', 'के', 'है', 'को', 'ने', 'मेरा', 'मेरी', 'इस', 'उस', 'ये', 'यह', 'एक', 'नाम',
])

// "gaon Rampur", "Rampur gaon se", "village Rampur"
export function extractVillage(input) {
  const lt = lightNormalize(input)
  const ok = (w) => w && !VILLAGE_SKIP.has(w) && !isNumberWord(collapseWord(w)) && !/\d/.test(w)
  const after = lt.match(rx(`(?<!${L})${VILLAGE_KW}(?!${L})\\s+(?:ka\\s+naam\\s+|का\\s+नाम\\s+)?([\\p{L}\\p{M}]+)`))
  if (after && ok(after[1])) return titleCase(after[1])
  const before = lt.match(rx(`([\\p{L}\\p{M}]+)\\s+${VILLAGE_KW}(?!${L})`))
  if (before && ok(before[1])) return titleCase(before[1])
  return null
}

export function extract(input) {
  const out = emptyExtraction()
  const t = normalize(input)
  if (!t) return out
  const used = new Array(t.length).fill(false)

  // Pregnancy
  for (const m of matchAll(PREGNANT_RE, t)) {
    const neg = isNegated(t, m.index, m.index + m[0].length)
    if (neg) { if (out.pregnant == null) out.pregnant = false } else out.pregnant = true
    mark(used, m)
  }

  // Age in months (infants) must be detected before month-durations.
  const infant = t.match(rx(`(?<!${L})(${NUM_RE})\\s*${MONTH}\\s*(?:ka|ki|ke|old|का|की|के)?\\s*${CHILD_WORD}`))
  if (infant) {
    out.age = 0
    out.ageMonths = parseNum(infant[1])
    mark(used, infant)
  }

  // Age in years
  if (out.age == null) {
    const ageM =
      t.match(rx(`(?<!${L})(${NUM_RE})\\s*${YEAR}(?!${L})(?!\\s*${SE}(?!${L}))`)) ||
      t.match(rx(`(?:umar|umr|um|उम्र|age)\\s*(?:is\\s*|hai\\s*|है\\s*)?(${NUM_RE})`))
    if (ageM) {
      const n = parseNum(ageM[1])
      if (n != null && n <= 110) { out.age = n; mark(used, ageM) }
    }
  }

  // Duration
  const dur = extractDuration(t, { pregnant: out.pregnant === true })
  if (dur) {
    out.durationDays = dur.days
    out.durationAmbiguous = dur.ambiguous
    for (let i = dur.range[0]; i < dur.range[1]; i++) used[i] = true
  }

  // Symptoms (with negation)
  const { symptoms, denied } = extractSymptoms(t)
  out.symptoms = symptoms
  out.denied = denied

  // Explicit temperature, e.g. "102 degree" (note: normalize collapses "degree" -> "degri")
  const deg = t.match(rx(`(\\d{2,3}(?:\\.\\d)?)\\s*(?:degree|degri|digri|dig\\p{L}*|°|f(?!${L})|c(?!${L})|fahrenheit|डिग्री)`))
  if (deg) {
    Object.assign(out, tempFrom(parseFloat(deg[1])))
    mark(used, deg)
    if (!out.symptoms.includes('fever')) out.symptoms.push('fever')
  }
  const lvl = t.match(rx(`(?<!${L})(tez|jyada|zyada|bahut|high|तेज|ज्यादा|बहुत|halka|halki|thoda|kam|low|हल्का|हल्की|थोडा|कम)\\s+(?:bukh?ar|tap|fever|बुखार|ताप)`))
  if (lvl && !out.tempLevel) out.tempLevel = /^(?:halka|halki|thoda|kam|low|हल्क|थोडा|कम)/u.test(lvl[1]) ? 'mild' : 'high'

  // Remaining bare numbers: temperature when fever is present, otherwise age
  const bare = []
  for (const m of t.matchAll(/(?<![\d.])\d+(?:\.\d+)?(?![\d.])/g)) {
    if (!used[m.index]) bare.push(parseFloat(m[0]))
  }
  const temps = bare.filter((n) => n >= 95 && n <= 108)
  if (temps.length && out.symptoms.includes('fever') && out.tempValue == null) Object.assign(out, tempFrom(temps[0]))
  if (out.age == null) {
    const ages = bare.filter((n) => n >= 0 && n <= 110 && !(n >= 95 && out.symptoms.includes('fever')))
    if (ages.length) {
      out.age = ages[0]
      out.ageAmbiguous = ages.length > 1
    }
  }

  out.village = extractVillage(input)

  // Sex and name
  if (FEMALE_RE.test(t)) out.sex = 'F'
  else if (MALE_RE.test(t)) out.sex = 'M'
  const nm = extractName(input)
  if (nm.name && out.village) {
    // "Sunita Devi Rampur gaon": the village word directly before the keyword is not part of the name.
    const words = nm.name.split(' ')
    if (words.length > 1 && words[words.length - 1].toLowerCase() === out.village.toLowerCase()) {
      nm.name = words.slice(0, -1).join(' ')
      nm.ambiguous = false
    }
  }
  if (nm.name) {
    out.name = nm.name
    out.nameAmbiguous = nm.ambiguous
    out.sex = out.sex ?? nm.sex ?? null
  }
  if (out.pregnant === true) out.sex = 'F'
  return out
}

export function hasAnyField(ex) {
  return Boolean(
    ex.name || ex.village || ex.age != null || ex.symptoms.length || ex.denied.length || ex.durationDays != null || ex.pregnant != null,
  )
}

// Rough score used to pick the best of several speech-recognition alternatives.
export function extractionScore(ex) {
  return (
    (ex.name ? 1 : 0) + (ex.village ? 1 : 0) + (ex.age != null ? 1 : 0) + ex.symptoms.length + (ex.durationDays != null ? 1 : 0) + (ex.pregnant != null ? 1 : 0)
  )
}

// ---- Answers to follow-up questions ---------------------------------------

export function parseDurationAnswer(input) {
  const t = normalize(input)
  const d = extractDuration(t)
  if (d) return { days: d.days, ambiguous: d.ambiguous }
  const n = t.match(rx(`(?<!${L})(${NUM_RE})(?!${L})`))
  if (n) {
    const v = parseNum(n[1])
    if (v != null && v <= 60) return { days: v, ambiguous: false }
  }
  return null
}

export function parseAgeAnswer(input) {
  const t = normalize(input)
  const infant = t.match(rx(`(${NUM_RE})\\s*${MONTH}`))
  if (infant) return { age: 0, ageMonths: parseNum(infant[1]) }
  const n = t.match(rx(`(?<!${L})(${NUM_RE})(?!${L})`))
  const v = n ? parseNum(n[1]) : null
  return v != null && v <= 110 ? { age: v, ageMonths: null } : null
}

export function parseTempAnswer(input) {
  const t = normalize(input)
  const n = t.match(/(?<![\d.])(\d{2,3}(?:\.\d)?)(?![\d.])/)
  if (n) {
    const v = parseFloat(n[1])
    if ((v >= 95 && v <= 108) || (v >= 35 && v <= 42)) return tempFrom(v)
  }
  const high = rx('(?<!' + L + ')(?:tez|jyada|zyada|bahut|high|bohot)(?!' + L + ')|तेज|ज्यादा|बहुत')
  const low = rx('(?<!' + L + ')(?:halka|halki|thoda|kam|low|normal)(?!' + L + ')|हल्का|हल्की|थोडा|कम')
  if (high.test(t)) return { tempLevel: 'high', tempValue: null }
  if (low.test(t)) return { tempLevel: 'mild', tempValue: null }
  return null
}

export function parseNameAnswer(input) {
  const nm = extractName(input)
  if (nm.name) return nm.name
  const t = lightNormalize(input).replace(/,/g, ' ').trim()
  const toks = t.split(/\s+/).filter((w) => w && /\p{L}/u.test(w) && !NAME_STOP.has(collapseWord(w)) && !NAME_FILLER.has(collapseWord(w)))
  return toks.length && toks.length <= 4 ? titleCase(toks.join(' ')) : null
}

export function parseVillageAnswer(input) {
  const v = extractVillage(input)
  if (v) return v
  const toks = lightNormalize(input)
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !VILLAGE_SKIP.has(w) && !NAME_STOP.has(collapseWord(w)) && !/\d/.test(w))
  return toks.length && toks.length <= 2 ? titleCase(toks.join(' ')) : null
}
