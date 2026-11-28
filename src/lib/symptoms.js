// Symptom catalogue: labels (Hindi / Roman Hindi / English), icon, and the
// patterns used to detect them in free speech. Patterns run on text produced
// by `normalize()` in text.js: lowercase, Roman vowel runs collapsed
// (khaansi -> khansi, bukhaar -> bukhar, teen -> tin), nukta removed,
// chandrabindu -> anusvara. Devanagari patterns avoid \b (JS word boundaries
// do not work for Devanagari).

export const SYMPTOMS = {
  fever: {
    icon: '🤒',
    hi: 'बुखार',
    rom: 'bukhaar',
    en: 'fever',
    patterns: [
      /\b(?:bukh?ar|bukar|fever|tap|jwar|jvar|temperature|temp)\b/,
      /\bbadan\s+(?:garam|tap\w*)\b/,
      /बुखार|बुखर|ज्वर|ताप|फीवर|तापमान|टेम्प्रेचर|बदन\s*गरम|बदन\s*तप|तपत/,
    ],
  },
  abdominal: {
    icon: '😣',
    hi: 'पेट दर्द',
    rom: 'pet dard',
    en: 'stomach pain',
    patterns: [
      /\b(?:pet|pait|stomach|belly|abdomen|abdominal)\b(?:\s+\w+){0,3}?\s+(?:dard\w*|dukh\w*|pir\w*|pain|marod\w*|mrod\w*|kasak\w*|ainth\w*)/,
      /\bdard\w*\s+(?:\w+\s+){0,2}pet\b/,
      /पेट(?:\s+[^\s,]+){0,3}?\s*(?:दर्द|दुख[^\s,]*|पीड[^\s,]*|मरोड[^\s,]*|ऐंठन)/,
      /दर्द\s+(?:[^\s,]+\s+){0,2}पेट/,
    ],
  },
  bleeding: {
    icon: '🩸',
    hi: 'खून आना',
    rom: 'khoon aana',
    en: 'bleeding',
    patterns: [
      /\b(?:khun|rakt|rakat|bleeding|blood|spotting)\b(?!\s+(?:ki|ke|me|mein)?\s*(?:kami))/,
      /(?:खून|रक्त|रकत|ब्लीडिंग|ब्लड|स्पॉटिंग)(?!\s*(?:की|के)?\s*कमी)/,
    ],
  },
  breathing: {
    icon: '😮‍💨',
    hi: 'सांस की तकलीफ़',
    rom: 'saans ki takleef',
    en: 'trouble breathing',
    patterns: [
      /\b(?:sans|dam)\b(?:\s+\w+){0,5}?\s+(?:dikkat|takl\w*|phul\w*|phool\w*|ful\w*|tez|ruk\w*|kast\w*|kasht|problem|difficult\w*|mushkil|nahi|nhi)/,
      /\bhanf\w*|\bhamph\w*/,
      /breathless|breathing\s+(?:problem|difficulty|issue|trouble)|difficulty\s+(?:in\s+)?breathing|short\s+of\s+breath/,
      /(?:सांस|दम)(?:\s+[^\s,]+){0,5}?\s*(?:दिक्कत|तकलीफ|फूल|तेज|रुक|कष्ट|मुश्किल|नहीं)/,
      /हांफ|दम\s*फूल/,
    ],
  },
  cough: {
    icon: '😷',
    hi: 'खांसी',
    rom: 'khaansi',
    en: 'cough',
    patterns: [
      /\b(?:khans\w*|khas\w*|cough\w*|khokh\w*)\b/,
      /खांसी|खासी|खांस[^\s,]*|खोखी|कफ/,
    ],
  },
  cold: {
    icon: '🤧',
    hi: 'सर्दी-जुकाम',
    rom: 'sardi-zukaam',
    en: 'cold',
    patterns: [/\b(?:sardi|zukam|jukam|cold|nazla)\b/, /सर्दी|जुकाम|नजला/],
  },
  vomiting: {
    icon: '🤮',
    hi: 'उल्टी',
    rom: 'ulti',
    en: 'vomiting',
    patterns: [/\b(?:ulti\w*|ulati|vomit\w*|michl\w*|nausea)\b/, /उल्टी|उलटी|मिचली|मितली|वोमिट|जी\s*मचल/],
  },
  diarrhea: {
    icon: '🚽',
    hi: 'दस्त',
    rom: 'dast',
    en: 'diarrhoea',
    patterns: [
      /\b(?:dast|diarrh\w*)\b|loose\s*motion\w*|patl\w*\s+pakhan\w*/,
      /दस्त|लूज\s*मोशन|पतला\s*पाखाना|पेचिश/,
    ],
  },
  headache: {
    icon: '🤕',
    hi: 'सिर दर्द',
    rom: 'sir dard',
    en: 'headache',
    patterns: [
      /\b(?:sar|sir|head)\s*(?:me\s+|mein\s+)?(?:dard\w*|dukh\w*|pain|ache)/,
      /\bheadache\b|\bsardard\b|\bsirdard\b/,
      /(?:सिर|सर)\s*(?:में\s+)?(?:दर्द|दुख[^\s,]*)|सरदर्द|सिरदर्द|हेडेक/,
    ],
  },
  weakness: {
    icon: '😩',
    hi: 'कमज़ोरी',
    rom: 'kamzori',
    en: 'weakness',
    patterns: [/\b(?:kamzor\w*|weak\w*|thakan|thak\w*|tired\w*)\b/, /कमजोर[^\s,]*|थकान|थका[^\s,]*/],
  },
  dizziness: {
    icon: '💫',
    hi: 'चक्कर',
    rom: 'chakkar',
    en: 'dizziness',
    patterns: [/\b(?:chakkar|chakar|dizz\w*)\b/, /चक्कर/],
  },
  bodyache: {
    icon: '🦴',
    hi: 'बदन दर्द',
    rom: 'badan dard',
    en: 'body pain',
    patterns: [
      /\b(?:badan|body|jod\w*)\s*(?:me\s+|mein\s+)?(?:dard\w*|dukh\w*|pain|ache)/,
      /बदन\s*(?:में\s+)?(?:दर्द|टूट[^\s,]*)|जोडों\s*(?:में\s+)?दर्द|बॉडी\s*पेन/,
    ],
  },
  rash: {
    icon: '🔴',
    hi: 'दाने / चकत्ते',
    rom: 'daane',
    en: 'rash',
    patterns: [/\b(?:dane|dana|chakat\w*|rash\w*|khujli|measles|khasra)\b/, /दाने|चकत्त[^\s,]*|रैश|खुजली|खसरा/],
  },
  jaundice: {
    icon: '🟡',
    hi: 'पीलिया / पीली आँखें',
    rom: 'peeliya',
    en: 'jaundice',
    patterns: [/\b(?:piliya|jaundice)\b|\bpil[ai]\s+(?:ankh\w*|peshab|twacha|skin|eyes?)\b/, /पीलिया|पिलिया|पीली\s*आंख[^\s,]*|पीला\s*पेशाब|आंख\s*पीली/],
  },
  swelling: {
    icon: '🦵',
    hi: 'सूजन',
    rom: 'sujan',
    en: 'swelling',
    patterns: [/\b(?:sujan|suj\w*|swell\w*|edema|oedema)\b/, /सूजन|सुजन|सूज[^\s,]*|स्वेलिंग/],
  },
  pallor: {
    icon: '🤍',
    hi: 'पीलापन (खून की कमी)',
    rom: 'khoon ki kami',
    en: 'pale / anaemia',
    patterns: [/\b(?:khun\s*(?:ki\s*)?kami|pallor|pale|anaemi\w*|anemi\w*)\b|\bhatheli\s+safed\b/, /खून\s*की\s*कमी|पीलापन|एनीमिया|हथेली\s*सफेद|सफेद\s*पन/],
  },
  chest_indrawing: {
    icon: '🫁',
    hi: 'पसली धँसना',
    rom: 'pasli dhasna',
    en: 'chest indrawing',
    patterns: [/\bpasli\w*\s*(?:dhas\w*|dab\w*|chal\w*|andar)\b|chest\s*indraw\w*/, /पसली\s*(?:धं?स[^\s,]*|दब[^\s,]*|चल[^\s,]*|अंदर)|छाती\s*(?:धं?स|दब)[^\s,]*/],
  },
  fits: {
    icon: '⚡',
    hi: 'दौरे / झटके',
    rom: 'daure',
    en: 'fits / convulsions',
    patterns: [/\b(?:daure|daura|jhatke|mirgi|fits|convuls\w*|seizur\w*)\b/, /दौरे|दौरा|झटके|मिरगी|फिट्स/],
  },
  lethargy: {
    icon: '😴',
    hi: 'बहुत सुस्त / बेहोशी',
    rom: 'bahut sust',
    en: 'very drowsy / unconscious',
    patterns: [/\b(?:behosh\w*|unconscious|letharg\w*|drowsy)\b|\b(?:bahut|zyada|jyada)\s+sust\b/, /बेहोश[^\s,]*|बहुत\s*सुस्त|सुस्ती|होश\s*नहीं/],
  },
  unable_to_drink: {
    icon: '🥤',
    hi: 'पी नहीं पा रहा',
    rom: 'pee nahi pa raha',
    en: 'unable to drink',
    patterns: [/\b(?:pi|dudh|pani)\s+(?:nahi|nhi)\s+(?:pa\s+)?(?:rah\w*|pi\s*rah\w*)\b|unable\s+to\s+(?:drink|feed)|not\s+(?:drinking|feeding)/, /(?:दूध|पानी)\s*नहीं\s*पी|पी\s*नहीं\s*पा/],
  },
  painful_urination: {
    icon: '💧',
    hi: 'पेशाब में जलन',
    rom: 'peshab mein jalan',
    en: 'painful urination',
    patterns: [/\b(?:peshab|urin\w*)\s*(?:me\s+|mein\s+)?(?:jalan|dard|pain|burn\w*)\b|\buti\b/, /पेशाब\s*(?:में\s+)?(?:जलन|दर्द)/],
  },
  night_sweats: {
    icon: '💦',
    hi: 'रात में पसीना',
    rom: 'raat mein pasina',
    en: 'night sweats',
    patterns: [/\b(?:rat\s*(?:me\s+|mein\s+)?pasina|night\s*sweats?)\b/, /रात\s*(?:में\s+)?पसीना/],
  },
  chills: {
    icon: '🥶',
    hi: 'कंपकंपी / ठंड लगना',
    rom: 'kampkampi',
    en: 'chills / shivering',
    patterns: [/\b(?:kamp\w*|kapkapi|thand\s*lag\w*|shiver\w*|chills?|rigors?)\b/, /कंपकंपी|कपकपी|कंपकपी|कांप[^\s,]*|ठंड\s*लग[^\s,]*|ठिठुर[^\s,]*/],
  },
}

export const SYMPTOM_IDS = Object.keys(SYMPTOMS)

export function symptomLabel(id, lang = 'hi') {
  return SYMPTOMS[id]?.[lang] ?? id
}
