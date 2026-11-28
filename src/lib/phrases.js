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

export function confirmPhrase(p) {
  const parts = []
  if (p.name) parts.push(mk(p.name, p.name, p.name))
  const age = agePhrase(p)
  if (age) parts.push(age)
  const dur = durationPhrase(p.durationDays)
  const sym = symptomList(p.symptoms)
  if (dur && sym) {
    parts.push({ hi: `${dur.hi} ${sym.hi}`, rom: `${dur.rom} ${sym.rom}`, en: `${sym.en} ${dur.en}` })
  } else if (sym || dur) {
    parts.push(sym || dur)
  }
  if (p.pregnant) parts.push(mk('गर्भवती', 'garbhvati', 'pregnant'))
  if (p.private) parts.push(mk('एक निजी बात', 'ek nijee baat', 'a private matter'))
  const body = compose(parts.length ? parts : [mk('', '', '')], ', ')
  return mk(`${body.hi}। सही है?`, `${body.rom}. Sahi hai?`, `${body.en}. Is that correct?`)
}

export function verifyPhrase(key, p) {
  switch (key) {
    case 'name':
      return mk(`नाम ${p.name} है। सही है?`, `Naam ${p.name} hai. Sahi hai?`, `The name is ${p.name}. Correct?`)
    case 'age': {
      const a = agePhrase(p)
      return mk(`उम्र ${a.hi} है। सही है?`, `Umar ${a.rom} hai. Sahi hai?`, `Age is ${a.en}. Correct?`)
    }
    case 'duration': {
      const d = durationPhrase(p.durationDays)
      return mk(`${d.hi}। सही है?`, `${d.rom}. Sahi hai?`, `${d.en}. Correct?`)
    }
    case 'temp':
      return mk(
        `बुखार ${p.tempLevel === 'high' ? 'तेज़' : 'हल्का'} है। सही है?`,
        `Bukhaar ${p.tempLevel === 'high' ? 'tez' : 'halka'} hai. Sahi hai?`,
        `Fever is ${p.tempLevel === 'high' ? 'high' : 'mild'}. Correct?`,
      )
    default:
      return mk('सही है?', 'Sahi hai?', 'Is that correct?')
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
  greeting: mk('नमस्ते। मरीज़ के बारे में बताइए।', 'Namaste. Mareez ke baare mein bataiye.', 'Hello. Tell me about the patient.'),
  silence: mk('बोलिए, मैं सुन रहा हूँ।', 'Boliye, main sun raha hoon.', 'Please speak. I am listening.'),
  unclear: mk('आवाज़ साफ़ नहीं आई, फिर से बोलिए।', 'Awaaz saaf nahi aayi, phir se boliye.', 'I could not hear clearly. Please say it again.'),
  pickIcons: mk('कोई बात नहीं। आइकन छूकर चुनिए।', 'Koi baat nahi. Icon chhukar chuniye.', 'No problem. Please tap the icons.'),
  offline: mk('इंटरनेट नहीं है। आइकन छूकर चुनिए।', 'Internet nahi hai. Icon chhukar chuniye.', 'No internet. Please tap the icons.'),
  micDenied: mk('माइक की अनुमति दीजिए, या आइकन चुनिए।', 'Mic ki anumati dijiye, ya icon chuniye.', 'Please allow the microphone, or tap the icons.'),
  yesNo: mk('हाँ या नहीं बोलिए।', 'Haan ya nahi boliye.', 'Please say yes or no.'),
  confirmNo: mk('ठीक है। फिर से बताइए।', 'Theek hai. Phir se bataiye.', 'Okay. Please tell me again.'),
  askAgain: mk('समझ नहीं आया। फिर से बताइए।', 'Samajh nahi aaya. Phir se bataiye.', 'I did not understand. Please say it again.'),
  switchedHi: mk('ठीक है, अब हिंदी में।', 'Theek hai, ab Hindi mein.', 'Okay, now in Hindi.'),
  switchedEn: mk('ठीक है, अब अंग्रेज़ी में।', 'Theek hai, ab English mein.', 'Okay, now in English.'),
  savedOnline: mk('केस सेव हो गया। ANM को भेज दिया।', 'Case save ho gaya. ANM ko bhej diya.', 'Case saved and sent to the ANM.'),
  savedOffline: mk('केस सेव हो गया। इंटरनेट आने पर भेजेंगे।', 'Case save ho gaya. Internet aane par bhejenge.', 'Case saved. It will be sent when you are online.'),
  paused: mk('माइक दबाइए और बोलिए।', 'Mic dabaiye aur boliye.', 'Press the mic and speak.'),
  headphones: mk('प्राइवेट मोड: हेडफ़ोन लगाइए।', 'Private mode: headphone lagaiye.', 'Private mode: please connect headphones.'),
  checkScreen: mk('स्क्रीन पर देखिए। सही है?', 'Screen par dekhiye. Sahi hai?', 'Please check the screen. Is that correct?'),
}

export const DISCLAIMER = mk('डेमो है, चिकित्सा सलाह नहीं।', 'Demo hai, medical salah nahi.', 'Demo only, not medical advice')

export const LEVEL = {
  urgent: {
    label: mk('अर्जेंट', 'Urgent', 'Urgent'),
    action: mk('आज ही पीएचसी भेजिए', 'Aaj hi PHC bhejiye', 'Send to PHC today'),
    say: [mk('अर्जेंट। इन्हें आज ही पीएचसी भेजिए।', 'Urgent. Inhe aaj hi PHC bhejiye.', 'Urgent. Send the patient to the PHC today.')],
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
    case 'child_fever':
      return mk('5 साल से छोटे बच्चे को 3 दिन या ज़्यादा से बुखार', 'Paanch saal se chhote bachche ko 3+ din se bukhaar', 'Child under 5 with fever for 3 or more days')
    case 'child_breathing':
      return mk('5 साल से छोटे बच्चे को साँस की तकलीफ़', 'Paanch saal se chhote bachche ko saans ki takleef', 'Child under 5 with trouble breathing')
    case 'fever_3d':
      return mk(`${p.durationDays} दिन से बुखार`, `${p.durationDays} din se bukhaar`, `Fever for ${p.durationDays} days`)
    default:
      return mk('ख़तरे का कोई संकेत नहीं मिला', 'Khatre ka koi sanket nahi mila', 'No danger sign found')
  }
}

export function pick(phrase, lang) {
  return phrase?.[lang] ?? phrase?.hi ?? ''
}
