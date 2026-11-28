import { symptomLabel } from './symptoms.js'

// A phrase carries the same sentence in three renderings:
//   hi  – Devanagari (spoken by Hindi TTS, shown large on screen)
//   rom – Roman Hindi (small subtitle, easier for non-Devanagari readers)
//   en  – English (used when the ASHA says "English")
export const mk = (hi, rom, en) => ({ hi, rom, en })

const HI_NUM = ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस']
const ROM_NUM = ['shunya', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhah', 'saat', 'aath', 'nau', 'das']

export function durationPhrase(days) {
  if (days == null) return null
  if (days === 0) return mk('आज से', 'aaj se', 'since today')
  if (days === 7) return mk('एक हफ़्ते से', 'ek hafte se', 'for a week')
  if (days === 14) return mk('दो हफ़्ते से', 'do hafte se', 'for two weeks')
  const n = days <= 10 ? [HI_NUM[days], ROM_NUM[days]] : [String(days), String(days)]
  return mk(`${n[0]} दिन से`, `${n[1]} din se`, `for ${days} ${days === 1 ? 'day' : 'days'}`)
}

export function agePhrase(p) {
  if (p.ageLabel) {
    const range = p.ageLabel.match(/^(\d+)-(\d+)$/)
    if (range) return mk(`${range[1]} से ${range[2]} साल`, `${range[1]} se ${range[2]} saal`, `${range[1]} to ${range[2]} years`)
    const n = parseInt(p.ageLabel, 10)
    return mk(`${n} साल से ऊपर`, `${n} saal se upar`, `${n} years and above`)
  }
  if (p.age == null) return null
  if (p.age === 0 && p.ageMonths) return mk(`${p.ageMonths} महीने`, `${p.ageMonths} mahine`, `${p.ageMonths} months`)
  return mk(`${p.age} साल`, `${p.age} saal`, `${p.age} ${p.age === 1 ? 'year' : 'years'}`)
}

export function symptomList(ids, max = 3) {
  const list = ids.slice(0, max)
  if (!list.length) return null
  const join = (lang, and) => {
    const items = list.map((id) => symptomLabel(id, lang))
    return items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`
  }
  return mk(join('hi', 'और'), join('rom', 'aur'), join('en', 'and'))
}

const compose = (parts, sep = ' ') => ({
  hi: parts.map((x) => x.hi).join(sep),
  rom: parts.map((x) => x.rom).join(sep),
  en: parts.map((x) => x.en).join(sep),
})

export const SAHI_HAI = mk('सही है?', 'Sahi hai?', 'Is that correct?')
export const VERIFY_TEMP_HIGH = mk('बुखार तेज़ है। सही है?', 'Bukhaar tez hai. Sahi hai?', 'Fever is high. Correct?')
export const VERIFY_TEMP_MILD = mk('बुखार हल्का है। सही है?', 'Bukhaar halka hai. Sahi hai?', 'Fever is mild. Correct?')

export const READBACK_WORDS = {
  pregnant: mk('गर्भवती', 'garbhvati', 'pregnant'),
  privateMatter: mk('एक निजी बात', 'ek nijee baat', 'a private matter'),
  nameLabel: mk('नाम', 'Naam', 'Name'),
  ageLabel: mk('उम्र', 'Umar', 'Age'),
  lastTime: mk('पिछली बार', 'Pichhli baar', 'Last time'),
}

export function returningMatchPhrase(cand) {
  const age = agePhrase(cand)
  const parts = []
  if (cand.name) parts.push(mk(cand.name, cand.name, cand.name))
  if (age) parts.push(age)
  if (cand.pregnant) parts.push(READBACK_WORDS.pregnant)
  parts.push(P.returningConfirmPrompt)
  const hiDesc = [age?.hi, cand.pregnant ? 'गर्भवती' : null, cand.name].filter(Boolean).join(', ')
  const romDesc = [age?.rom, cand.pregnant ? 'garbhvati' : null, cand.name].filter(Boolean).join(', ')
  const enDesc = [cand.name, age?.en, cand.pregnant ? 'pregnant' : null].filter(Boolean).join(', ')
  return {
    ...mk(
      `क्या आप ${hiDesc} के बारे में बात कर रही हैं?`,
      `Kya aap ${romDesc} ke baare mein baat kar rahi hain?`,
      `Are you talking about ${enDesc}?`,
    ),
    parts,
  }
}

export function returningFollowUpPhrase(cand) {
  const syms = cand.lastVisit?.patient?.symptoms || []
  const sym = symptomList(syms, 2)
  const audioParts = []
  if (sym) {
    audioParts.push(READBACK_WORDS.lastTime)
    for (const id of syms.slice(0, 2)) {
      audioParts.push(mk(symptomLabel(id, 'hi'), symptomLabel(id, 'rom'), symptomLabel(id, 'en')))
    }
  }
  audioParts.push(P.returningAskChange)
  if (!sym) return P.returningAskChange
  return {
    ...mk(
      `पिछली बार ${sym.hi} थी। आज हालत बदली है, या कोई नई तकलीफ़ है?`,
      `Pichhli baar ${sym.rom} thi. Aaj haalat badli hai, ya koi nayi takleef hai?`,
      `Last time there was ${sym.en}. Has anything changed today, or any new symptom?`,
    ),
    parts: audioParts,
  }
}

export function confirmPhrase(p) {
  const parts = []
  const audioParts = []
  if (p.name) {
    const nm = mk(p.name, p.name, p.name)
    parts.push(nm)
    audioParts.push(nm)
  }
  const age = agePhrase(p)
  if (age) {
    parts.push(age)
    audioParts.push(age)
  }
  const dur = durationPhrase(p.durationDays)
  const sym = symptomList(p.symptoms)
  if (dur && sym) {
    parts.push({ hi: `${dur.hi} ${sym.hi}`, rom: `${dur.rom} ${sym.rom}`, en: `${sym.en} ${dur.en}` })
  } else if (sym || dur) {
    parts.push(sym || dur)
  }
  if (dur) audioParts.push(dur)
  for (const id of p.symptoms.slice(0, 3)) {
    audioParts.push(mk(symptomLabel(id, 'hi'), symptomLabel(id, 'rom'), symptomLabel(id, 'en')))
  }
  if (p.pregnant) {
    parts.push(READBACK_WORDS.pregnant)
    audioParts.push(READBACK_WORDS.pregnant)
  }
  if (p.private) {
    parts.push(READBACK_WORDS.privateMatter)
    audioParts.push(READBACK_WORDS.privateMatter)
  }
  audioParts.push(SAHI_HAI)
  const body = compose(parts.length ? parts : [mk('', '', '')], ', ')
  return { ...mk(`${body.hi}। सही है?`, `${body.rom}. Sahi hai?`, `${body.en}. Is that correct?`), parts: audioParts }
}

export function verifyPhrase(key, p) {
  switch (key) {
    case 'name':
      return {
        ...mk(`नाम ${p.name} है। सही है?`, `Naam ${p.name} hai. Sahi hai?`, `The name is ${p.name}. Correct?`),
        parts: [READBACK_WORDS.nameLabel, mk(p.name, p.name, p.name), SAHI_HAI],
      }
    case 'age': {
      const a = agePhrase(p)
      return {
        ...mk(`उम्र ${a.hi} है। सही है?`, `Umar ${a.rom} hai. Sahi hai?`, `Age is ${a.en}. Correct?`),
        parts: [READBACK_WORDS.ageLabel, a, SAHI_HAI],
      }
    }
    case 'duration': {
      const d = durationPhrase(p.durationDays)
      return {
        ...mk(`${d.hi}। सही है?`, `${d.rom}. Sahi hai?`, `${d.en}. Correct?`),
        parts: [d, SAHI_HAI],
      }
    }
    case 'temp':
      return p.tempLevel === 'high' ? VERIFY_TEMP_HIGH : VERIFY_TEMP_MILD
    default:
      return SAHI_HAI
  }
}

export const QUESTIONS = {
  symptoms: mk('क्या तकलीफ़ है?', 'Kya takleef hai?', 'What is the problem?'),
  age: mk('उम्र कितनी है?', 'Umar kitni hai?', 'How old is the patient?'),
  name: mk('नाम क्या है?', 'Naam kya hai?', 'What is the name?'),
  pregnant: mk('क्या गर्भवती हैं?', 'Kya garbhvati hain?', 'Is she pregnant?'),
  abdominal: mk('पेट में दर्द है?', 'Pet mein dard hai?', 'Is there stomach pain?'),
  bleeding: mk('खून आ रहा है?', 'Khoon aa raha hai?', 'Is there bleeding?'),
  fever: mk('बुखार है?', 'Bukhaar hai?', 'Is there fever?'),
  breathing: mk('साँस लेने में तकलीफ़ है?', 'Saans lene mein takleef hai?', 'Is there trouble breathing?'),
  village: mk('कौन से गाँव से हैं?', 'Kaun se gaon se hain?', 'Which village?'),
  duration: mk('कितने दिन से है?', 'Kitne din se hai?', 'Since how many days?'),
  temp: mk('बुखार कितना है?', 'Bukhaar kitna hai?', 'How high is the fever?'),
}

export const YES_NO_KEYS = ['pregnant', 'abdominal', 'bleeding', 'fever', 'breathing']

export const P = {
  greeting: mk('नमस्ते दीदी। मरीज़ के बारे में बताइए।', 'Namaste Didi. Mareez ke baare mein bataiye.', 'Hello Didi. Tell me about the patient.'),
  silence: mk('बोलिए दीदी, मैं सुन रहा हूँ।', 'Boliye Didi, main sun raha hoon.', 'Please speak Didi, I am listening.'),
  unclear: mk('आवाज़ साफ़ नहीं आई, फिर से बोलिए।', 'Awaaz saaf nahi aayi, phir se boliye.', 'I could not hear clearly. Please say it again.'),
  pickIcons: mk('कोई बात नहीं। आइकन छूकर चुनिए।', 'Koi baat nahi. Icon chhukar chuniye.', 'No problem. Please tap the icons.'),
  offline: mk('इंटरनेट नहीं है। आइकन छूकर चुनिए।', 'Internet nahi hai. Icon chhukar chuniye.', 'No internet. Please tap the icons.'),
  micDenied: mk('माइक की अनुमति दीजिए, या आइकन चुनिए।', 'Mic ki anumati dijiye, ya icon chuniye.', 'Please allow the microphone, or tap the icons.'),
  yesNo: mk('हाँ या नहीं बोलिए।', 'Haan ya nahi boliye.', 'Please say yes or no.'),
  confirmNo: mk('ठीक है। फिर से बताइए।', 'Theek hai. Phir se bataiye.', 'Okay. Please tell me again.'),
  askAgain: mk('समझ नहीं आया। फिर से बताइए।', 'Samajh nahi aaya. Phir se bataiye.', 'I did not understand. Please say it again.'),
  switchedHi: mk('ठीक है, अब हिंदी में।', 'Theek hai, ab Hindi mein.', 'Okay, now in Hindi.'),
  switchedEn: mk('ठीक है, अब अंग्रेज़ी में।', 'Theek hai, ab English mein.', 'Okay, now in English.'),
  savedOnline: mk('बहुत अच्छा दीदी, केस सेव हो गया। ए एन एम को भेज दिया।', 'Bahut achha Didi, case save ho gaya. ANM ko bhej diya.', 'Well done Didi, case saved and sent to the ANM.'),
  savedOffline: mk('बहुत अच्छा दीदी, केस सेव हो गया। इंटरनेट आने पर भेजेंगे।', 'Bahut achha Didi, case save ho gaya. Internet aane par bhejenge.', 'Well done Didi, case saved. It will be sent when online.'),
  paused: mk('माइक दबाइए और बोलिए।', 'Mic dabaiye aur boliye.', 'Press the mic and speak.'),
  headphones: mk('प्राइवेट मोड: हेडफ़ोन लगाइए।', 'Private mode: headphone lagaiye.', 'Private mode: please connect headphones.'),
  vaccineOverdue: mk('इस बच्चे के कुछ टीके देरी से बाकी हैं।', 'Is bachche ke kuch teeke deri se baaki hain.', 'This child has overdue vaccines.'),
  vaccineDue: mk('इस बच्चे का टीका अभी लगना है।', 'Is bachche ka teeka abhi lagna hai.', 'This child has a vaccine due now.'),
  vaccineAllDone: mk('इस उम्र के सभी टीके लग चुके हैं।', 'Is umar ke sabhi teeke lag chuke hain.', 'All vaccines for this age are done.'),
  returningConfirmPrompt: mk('क्या यही मरीज़ हैं?', 'Kya yahi mareez hain?', 'Is this the same patient?'),
  returningAskChange: mk('आज हालत बदली है, या कोई नई तकलीफ़ है?', 'Aaj haalat badli hai, ya koi nayi takleef hai?', 'Has the condition changed today, or any new symptom?'),
  returningNewPatient: mk('ठीक है, नया मरीज़। उम्र और तकलीफ़ बताइए।', 'Theek hai, naya mareez. Umar aur takleef bataiye.', 'Okay, new patient. Please tell me the age and symptoms.'),
  briefingIntro: mk('नमस्ते दीदी। आज का काम सुनिए।', 'Namaste Didi. Aaj ka kaam suniye.', 'Hello Didi. Here is today’s briefing.'),
  briefingOutbreak: mk('बिसवां में दस्त के केस बढ़े हैं। पानी और ओआरएस पर ध्यान दीजिए।', 'Biswan mein dast ke case badhe hain. Paani aur ORS par dhyaan dijiye.', 'Diarrhoea cases are up in Biswan. Focus on clean water and ORS.'),
  briefingVaccines: mk('कुछ बच्चों के टीके बाकी हैं। आज फॉलो-अप कीजिए।', 'Kuch bachchon ke teeke baaki hain. Aaj follow-up kijiye.', 'Some children have overdue vaccines. Follow up today.'),
  briefingClear: mk('आज सब सामान्य है। नया मरीज़ देखने के लिए माइक दबाइए।', 'Aaj sab saamanya hai. Naya mareez dekhne ke liye mic dabaiye.', 'Everything looks calm today. Tap the mic for your next visit.'),
  briefingAskFollowup: mk('कुछ और पूछना है दीदी? बोलकर पूछिए।', 'Kuch aur poochna hai Didi? Bolkar poochiye.', 'Any follow-up question Didi? Please ask.'),
  briefingDone: mk('ठीक है दीदी। नया मरीज़ देखने के लिए माइक दबाइए।', 'Theek hai Didi. Naya mareez dekhne ke liye mic dabaiye.', 'Okay Didi. Tap the mic when ready for a patient.'),
  briefingKidVaxDue: mk('के टीके बाकी हैं।', 'ke teeke baaki hain.', 'has overdue vaccines.'),
  briefingNoVaxDue: mk('अभी किसी बच्चे का टीका बाकी नहीं है।', 'Abhi kisi bachche ka teeka baaki nahi hai.', 'No children currently have overdue vaccines.'),
  briefingUrgentPrefix: mk('अर्जेंट केस हैं।', 'Urgent case hain.', 'Urgent cases are.'),
  briefingNoUrgent: mk('अभी कोई अर्जेंट केस नहीं है।', 'Abhi koi urgent case nahi hai.', 'There are no urgent cases right now.'),
  briefingNoOutbreak: mk('अभी किसी गाँव में बीमारी का फैलाव नहीं है।', 'Abhi kisi gaon mein bimari ka failav nahi hai.', 'No village outbreak clusters right now.'),
  briefingUnknown: mk('यह जानकारी मेरे पास नहीं है दीदी। आप टीके, अर्जेंट केस, या ओआरएस के बारे में पूछ सकती हैं।', 'Yeh jankari mere paas nahi hai Didi. Aap teeke, urgent case, ya ORS ke baare mein pooch sakti hain.', 'I do not have that information Didi. You can ask about vaccines, urgent cases, or ORS.'),
}

export const DISCLAIMER = mk('डेमो है, चिकित्सा सलाह नहीं।', 'Demo hai, medical salah nahi.', 'Demo only, not medical advice')

export const LEVEL = {
  urgent: {
    label: mk('अर्जेंट', 'Urgent', 'Urgent'),
    action: mk('आज ही पीएचसी भेजिए', 'Aaj hi PHC bhejiye', 'Send to PHC today'),
    say: [mk('घबराइए मत दीदी। इन्हें आज ही पीएचसी भेजिए।', 'Ghabraiye mat Didi. Inhe aaj hi PHC bhejiye.', 'Do not worry Didi. Send the patient to the PHC today.')],
  },
  phc: {
    label: mk('पीएचसी जाएँ', 'PHC visit', 'PHC visit'),
    action: mk('पीएचसी में दिखाइए', 'PHC mein dikhaiye', 'Show at the PHC'),
    say: [mk('इन्हें पीएचसी में दिखाइए।', 'Inhe PHC mein dikhaiye.', 'Please show the patient at the PHC.')],
  },
  home: {
    label: mk('घर पर देखभाल', 'Home care', 'Home care'),
    action: mk('घर पर देखभाल कीजिए', 'Ghar par dekhbhaal kijiye', 'Care at home'),
    say: [
      mk('घर पर देखभाल कीजिए।', 'Ghar par dekhbhaal kijiye.', 'Please care for the patient at home.'),
      mk('हालत बिगड़े तो पीएचसी भेजिए।', 'Haalat bigde to PHC bhejiye.', 'If it worsens, send to the PHC.'),
    ],
  },
}

export function reasonPhrase(rule, triggers = [], p = {}) {
  const trig = symptomList(triggers, 4)
  switch (rule) {
    case 'pregnant_danger':
      return mk(`गर्भवती हैं, साथ में ${trig.hi}`, `Garbhvati hain, saath mein ${trig.rom}`, `Pregnant with ${trig.en}`)
    case 'newborn_danger':
      return mk(`नवजात में ख़तरे का संकेत: ${trig.hi}`, `Navjaat mein khatre ka sanket: ${trig.rom}`, `Newborn danger sign: ${trig.en}`)
    case 'child_danger':
      return mk(`5 साल से छोटे बच्चे में ख़तरे का संकेत: ${trig.hi}`, `Chhote bachche mein khatre ka sanket: ${trig.rom}`, `Child under 5 danger sign: ${trig.en}`)
    case 'child_fever':
      return mk('5 साल से छोटे बच्चे को 3 दिन या ज़्यादा से बुखार', 'Paanch saal se chhote bachche ko 3+ din se bukhaar', 'Child under 5 with fever for 3 or more days')
    case 'child_breathing':
      return mk('5 साल से छोटे बच्चे को साँस की तकलीफ़', 'Paanch saal se chhote bachche ko saans ki takleef', 'Child under 5 with trouble breathing')
    case 'adult_danger':
      return mk(`गंभीर संकेत: ${trig.hi}`, `Gambhir sanket: ${trig.rom}`, `Emergency sign: ${trig.en}`)
    case 'child_dehydration':
      return mk('5 साल से छोटे बच्चे को दस्त और उल्टी', 'Chhote bachche ko dast aur ulti', 'Child under 5 with diarrhoea and vomiting')
    case 'malaria_suspect':
      return mk('कंपकंपी के साथ बुखार — मलेरिया जाँच ज़रूरी', 'Kampkampi ke saath bukhaar — malaria jaanch', 'Fever with chills — malaria test needed')
    case 'fever_3d':
      return mk(`${p.durationDays} दिन से बुखार`, `${p.durationDays} din se bukhaar`, `Fever for ${p.durationDays} days`)
    case 'severe_anemia':
      return mk(`खून की कमी के संकेत (${trig.hi})`, `Khoon ki kami ke sanket (${trig.rom})`, `Signs of anaemia (${trig.en})`)
    case 'jaundice_check':
      return mk('पीलिया के संकेत — पीएचसी में जाँच कराइए', 'Peeliya ke sanket — PHC mein jaanch', 'Signs of jaundice — check at PHC')
    case 'uti_suspect':
      return mk('पेशाब में जलन — पीएचसी में जाँच कराइए', 'Peshab mein jalan — PHC mein jaanch', 'Painful urination — check at PHC')
    case 'tb_screen':
      return mk('लंबे समय से खांसी / रात में पसीना — जाँच कराइए', 'Lambi khaansi / raat mein pasina — jaanch', 'Prolonged cough / night sweats — check at PHC')
    default:
      return mk('ख़तरे का कोई संकेत नहीं मिला', 'Khatre ka koi sanket nahi mila', 'No danger sign found')
  }
}

export function pick(phrase, lang) {
  return phrase?.[lang] ?? phrase?.hi ?? ''
}
