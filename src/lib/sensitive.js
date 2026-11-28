import { lightNormalize } from './text.js'

// Stigma-safe handling. Some health matters (HIV/STIs, TB, mental health,
// family planning, violence) carry social stigma. When one is mentioned, the
// words are removed from the text *before* anything is read back, shown or
// stored, and the visit only carries a neutral "private matter" flag.
// Matching is deliberately broad (better to hide too much than too little).

const PATTERNS = [
  /\b(?:hiv|aids|std|sti|ictc|tb|tuberculosis|ti\s*bi)\b|एचआईवी|एड्स|टीबी|क्षय\s*रोग|तपेदिक|गुप्त\s*रोग|\bgupt\s*rog\b/giu,
  /\b(?:depress\w*|udas\w*|mental\w*|anxiety|suicid\w*|aatmahatya)\b|मानसिक|उदास[\p{L}\p{M}]*|अवसाद|तनाव|आत्महत्या/giu,
  /\b(?:nasbandi|contracep\w*|family\s*planning|copper\s*t|condom|abortion|garbhpat)\b|नसबंदी|परिवार\s*नियोजन|गर्भनिरोध[\p{L}\p{M}]*|कॉपर\s*टी|कंडोम|गर्भपात/giu,
  /\b(?:hinsa|violence|abuse|maar\s*peet|mar\s*pit)\b|हिंसा|मार\s*पीट|मारपीट/giu,
  /\b(?:safed\s*paani|white\s*discharge|mahavari|periods?|menstru\w*)\b|सफ़ेद\s*पानी|सफेद\s*पानी|माहवारी|मासिक\s*धर्म/giu,
  /\b(?:bawasir|bavasir|piles|h[ae]morr?h?oids?|fissure|masse)\b|बवासीर|बवासिर|पाइल्स|मस्से/giu,
]

export const MASK = '•••'

// Returns { found, text }: the same text with every sensitive term replaced by •••.
export function scanSensitive(input = '') {
  let text = lightNormalize(input)
  let found = false
  for (const re of PATTERNS) {
    text = text.replace(re, () => {
      found = true
      return MASK
    })
  }
  return { found, text: found ? text.replace(/(?:•••\s*){2,}/g, `${MASK} `).trim() : input }
}
