const DEV_DIGITS = '०१२३४५६७८९'

// Light cleanup used for names: keeps Roman spelling intact.
export function lightNormalize(input = '') {
  let t = String(input).toLowerCase().normalize('NFD').replace(/\u093c/g, '').normalize('NFC')
  t = t.replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)))
  t = t.replace(/\u0901/g, '\u0902')
  t = t.replace(/[।!?;:]/g, ',').replace(/(?<!\d)\.|\.(?!\d)/g, ',')
  return t.replace(/\s+/g, ' ').trim()
}

export function collapseWord(w) {
  return w.replace(/aa+/g, 'a').replace(/ee+/g, 'i').replace(/oo+/g, 'u').replace(/ii+/g, 'i')
}

// Heavy normalization used for matching: collapses repeated Roman vowels so
// "bukhaar"/"bukhar" and "teen"/"tin" compare equal.
export function normalize(input = '') {
  return lightNormalize(input).replace(/[a-z]+/g, collapseWord)
}

export const NEG_WORDS = ['nahi', 'nhi', 'nahin', 'nai', 'no', 'na', 'not', 'नहीं', 'नही', 'ना', 'नहि']
const NEG_BEFORE = ['bina', 'no', 'without', 'बिना', 'नो']

// Is the match [start, end) negated within its clause?
export function isNegated(text, start, end) {
  const after = text.slice(end).split(',')[0].trim().split(/\s+/).slice(0, 4)
  if (after.some((w) => NEG_WORDS.includes(w))) return true
  const before = text.slice(0, start).split(',').pop().trim().split(/\s+/).slice(-2)
  return before.some((w) => NEG_BEFORE.includes(w))
}

// Hindi / Roman number words (collapsed Roman spelling).
const NUMBER_WORDS = {
  ek: 1, एक: 1, do: 2, दो: 2, tin: 3, तीन: 3, char: 4, चार: 4, panch: 5, पांच: 5, chhe: 6, chhah: 6, छह: 6, छः: 6, छे: 6,
  sat: 7, सात: 7, ath: 8, आठ: 8, nau: 9, नौ: 9, das: 10, दस: 10, gyarah: 11, ग्यारह: 11, barah: 12, बारह: 12,
  terah: 13, तेरह: 13, chaudah: 14, चौदह: 14, pandrah: 15, पंद्रह: 15, पन्द्रह: 15, solah: 16, सोलह: 16,
  satrah: 17, सत्रह: 17, atharah: 18, अठारह: 18, unnis: 19, उन्नीस: 19, bis: 20, बीस: 20, pachis: 25, पच्चीस: 25,
  tis: 30, तीस: 30, paintis: 35, पैंतीस: 35, chalis: 40, चालीस: 40, paintalis: 45, पैंतालीस: 45, pachas: 50, पचास: 50,
  sath: 60, साठ: 60, sattar: 70, सत्तर: 70, assi: 80, अस्सी: 80,
}

export const NUM_WORD_RE = Object.keys(NUMBER_WORDS)
  .sort((a, b) => b.length - a.length)
  .join('|')
export const NUM_RE = `(?:\\d+(?:\\.\\d+)?|${NUM_WORD_RE})`

export function parseNum(tok) {
  if (tok == null) return null
  const s = String(tok).trim()
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s)
  return NUMBER_WORDS[s] ?? null
}

export function isNumberWord(tok) {
  return Object.prototype.hasOwnProperty.call(NUMBER_WORDS, tok)
}

export const YES_WORDS = ['han', 'ha', 'haan', 'ji', 'jee', 'thik', 'sahi', 'yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'bilkul', 'हां', 'हाँ', 'हा', 'जी', 'ठीक', 'सही', 'यस', 'बिल्कुल', 'हाजी']
export const NO_WORDS = ['nahi', 'nhi', 'nahin', 'na', 'no', 'nope', 'galat', 'wrong', 'नहीं', 'नही', 'ना', 'गलत', 'नो', 'नहि']

// Returns 'yes' | 'no' | null. The first yes/no word wins, except that
// "sahi nahi" / "thik nahi" is a no.
export function parseYesNo(input = '') {
  const toks = normalize(input).split(/[\s,]+/).filter(Boolean)
  for (let i = 0; i < toks.length; i++) {
    const w = toks[i]
    if (NO_WORDS.includes(w)) return 'no'
    if (YES_WORDS.includes(w)) {
      const next = toks[i + 1]
      return next && NO_WORDS.includes(next) ? 'no' : 'yes'
    }
  }
  return null
}

export function detectLangSwitch(input = '') {
  const t = normalize(input)
  const toks = t.split(/[\s,]+/).filter(Boolean)
  if (toks.length === 0 || toks.length > 5) return null
  if (/english|angrezi|angrej|इंग्लिश|अंग्रेज/.test(t)) return 'en'
  if (/\bhindi\b|हिंदी|हिन्दी/.test(t)) return 'hi'
  return null
}

// Hands-free Hindi & English voice commands usable anywhere in the flow.
export function detectVoiceCommand(input = '') {
  const t = normalize(input)
  const toks = t.split(/[\s,]+/).filter(Boolean)
  if (toks.length === 0 || toks.length > 6) return null
  if (/\b(?:replay|repeat)\b|dobara\s*(?:bolo|batao|sunao)|phir\s*se\s*(?:bolo|batao|sunao)|दोबारा\s*(?:बोलो|बताओ|सुनाओ)|फिर\s*से\s*(?:बोलो|बताओ|सुनाओ)/.test(t)) {
    return 'replay'
  }
  if (/\bnew\s*patient\b|naya\s*marez|shuru\s*se|नया\s*मरीज|नया\s*केस|शुरू\s*से/.test(t)) {
    return 'new_patient'
  }
  if (/\bhide\s*scr[ie]+n\b|scr[ie]+n\s*chh?upa|chh?upa\s*do|स्क्रीन\s*छुपा|छुपा\s*दो|सुरक्षित\s*स्क्रीन/.test(t)) {
    return 'hide_screen'
  }
  if (/\bask\s*(?:a\s*)?question\b|sawal\s*puchh|स्वास्थ्य\s*सवाल|सवाल\s*पूछ/.test(t)) {
    return 'open_ask'
  }
  if (/\bmorning\s*briefing\b|\btoday'?s?\s*briefing\b|aj\s*ka\s*kam|आज\s*का\s*काम/.test(t)) {
    return 'briefing'
  }
  return null
}

export function titleCase(s) {
  return s.replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase())
}

// Lightweight Devanagari -> phonetic Latin key so "गीता" matches "Geeta" and
// "रामपुर" matches "Rampur" across returning-patient lookup, vaccines & radar.
const DEV_CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng',
  च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm',
  य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h',
}
const DEV_VOWELS = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
}
const DEV_MATRAS = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
}

export function phoneticKey(input = '') {
  const s = lightNormalize(input)
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const next = s[i + 1]
    if (DEV_CONSONANTS[ch]) {
      out += DEV_CONSONANTS[ch]
      if (next === '्') {
        i++ // halant suppresses inherent vowel
      } else if (DEV_MATRAS[next]) {
        out += DEV_MATRAS[next]
        i++
      } else if (next && (DEV_CONSONANTS[next] || next === 'ं')) {
        // Keep inherent 'a' before a following consonant or anusvara (e.g. कमला -> kamla, रामपुर -> rampur)
        out += 'a'
      }
    } else if (DEV_VOWELS[ch]) {
      out += DEV_VOWELS[ch]
    } else if (ch === 'ं') {
      out += 'n'
    } else if (/[a-z0-9\s]/.test(ch)) {
      out += ch
    }
  }
  return out
    .replace(/[a-z]+/g, collapseWord)
    .replace(/w/g, 'v')
    .replace(/([bcdfghjklmnpqrstvwxyz])a(?=[bcdfghjklmnpqrstvwxyz])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}
