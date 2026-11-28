import { collapseWord, lightNormalize } from './text.js'

// On-device health guidance for ASHA workers. It works offline and needs no
// key. Every answer is short, general, and ends by pointing to the PHC for
// danger signs. It is a demo reference, not medical advice or a diagnosis.
//
// Patterns run on text from `prepare()`: lowercase, Roman vowel runs collapsed
// (bukhaar -> bukhar), Devanagari kept as is. Devanagari patterns avoid \b.

const ans = (hi, en) => ({ hi, en })

export const ENTRIES = [
  {
    id: 'private_matters',
    title: ans('निजी स्वास्थ्य बातें', 'Private health matters'),
    patterns: [/\bhiv\b|\baids\b|एड्स|एचआईवी/, /\bstd\b|\bsti\b|gupt\s*rog|गुप्त\s*रोग/, /\bdepress\w*|\budas\w*|mental|मानसिक|उदास|तनाव|\btension\b/, /nasbandi|family\s*planning|contracep|copper\s*t|नसबंदी|परिवार\s*नियोजन|गर्भनिरोध/, /hinsa|violence|abuse|mar\s*pit|हिंसा|मार\s*पीट|मारपीट/],
    answer: ans(
      'ऐसी बातें अकेले में और बिना नाम लिए सुनिए। किसी को दोष मत दीजिए। गोपनीय रखिए। इलाज और सलाह पीएचसी या काउंसलर के पास चुपचाप भेजकर दिलाइए।',
      "Listen privately, without using names and without blame. Keep it confidential. Quietly refer the person to the PHC or a counsellor. These conditions can be treated, and they must never be discussed in public.",
    ),
  },
  {
    id: 'ors',
    title: ans('ओआरएस कैसे बनाएँ', 'How to make ORS'),
    patterns: [/\bors\b|ओआरएस|ओ\s*आर\s*एस/, /jivan\s*raksha|जीवन\s*रक्षक/, /\bnamak\s*chini\b|नमक\s*चीनी/],
    answer: ans(
      'ओआरएस का एक पैकेट एक लीटर साफ़ पानी में घोलिए। बच्चे को थोड़ा-थोड़ा बार-बार पिलाइए। घोल 24 घंटे बाद फेंक दीजिए। उल्टी हो तो 10 मिनट रुककर फिर पिलाइए।',
      'Mix one ORS packet in one litre of clean water. Give small sips often. Throw away what is left after 24 hours. If the child vomits, wait 10 minutes and start again slowly.',
    ),
  },
  {
    id: 'child_diarrhoea',
    title: ans('बच्चे को दस्त', 'Diarrhoea in a child'),
    patterns: [/\bdast\b|दस्त|loose\s*motion|diarrh|patl\w*\s*pakhan|पतला\s*पाखाना/, /bachch\w*|shishu|child|baby|kid|बच्च[\p{L}\p{M}]*|शिशु/u, /\bulti\b|उल्टी|vomit/],
    boost: 1,
    answer: ans(
      'ओआरएस पिलाइए और खाना व माँ का दूध जारी रखिए। डॉक्टर की सलाह पर ज़िंक दीजिए। मल में खून, बहुत सुस्ती, धँसी आँखें, पी न पाना या तीन दिन में आराम न हो तो तुरंत पीएचसी भेजिए।',
      'Give ORS and keep feeding and breastfeeding. Give zinc as advised by the ANM or doctor. Send to the PHC at once for blood in the stool, very sleepy or weak, sunken eyes, unable to drink, or no improvement in three days.',
    ),
  },
  {
    id: 'pregnancy_danger',
    title: ans('गर्भावस्था के ख़तरे के संकेत', 'Pregnancy danger signs'),
    patterns: [/garbh\w*|pregnan\w*|गर्भ[\p{L}\p{M}]*|प्रेग्नेंट/u, /bukhar|fever|बुखार|ताप/, /khun|bleeding|blood|spotting|खून|रक्त|ब्लीडिंग/, /pet\s*(?:me\s*|mein\s*)?(?:dard|pain)|पेट\s*(?:में\s*)?दर्द|abdominal/, /sar\s*dard|headache|dhundh\w*|blurred|sujan|swelling|सूजन|धुंधल|सिर\s*दर्द|दौरे|jhatke|convuls|fits/, /danger|khatre|ख़तरे|खतरे|emergency|आपात/],
    boost: 1,
    min: 2,
    answer: ans(
      'गर्भवती को बुखार, पेट में तेज़ दर्द, खून आना, तेज़ सिरदर्द या धुंधला दिखना, चेहरे-हाथ में सूजन, दौरे, या बच्चे का हिलना कम होना ख़तरे के संकेत हैं। इनमें से कुछ भी हो तो आज ही अस्पताल या पीएचसी भेजिए।',
      'In a pregnant woman, fever, severe stomach pain, bleeding, severe headache or blurred vision, swelling of face or hands, fits, or reduced baby movement are danger signs. For any of these, send her to the hospital or PHC today.',
    ),
  },
  {
    id: 'fast_breathing',
    title: ans('बच्चे की साँस तेज़ चलना', 'Fast breathing in a child'),
    patterns: [/\bsans\b|साँस|सांस|breath|\bhanf\w*|हांफ/, /tez|fast|rapid|तेज|jaldi|जल्दी/, /bachch\w*|shishu|child|baby|बच्च[\p{L}\p{M}]*|शिशु/u, /pasli|chest|indraw|पसली|छाती/],
    boost: 1,
    min: 2,
    answer: ans(
      'बच्चा शांत हो तब एक मिनट साँस गिनिए। दो महीने से छोटे में 60 या ज़्यादा, 2 से 11 महीने में 50 या ज़्यादा, 1 से 5 साल में 40 या ज़्यादा तेज़ है। पसली धँसना या पी न पाना हो तो तुरंत पीएचसी भेजिए।',
      'Count breaths for one full minute while the child is calm. Fast is 60 or more under 2 months, 50 or more at 2 to 11 months, and 40 or more at 1 to 5 years. Chest indrawing or inability to drink: send to the PHC at once.',
    ),
  },
  {
    id: 'child_fever',
    title: ans('बच्चे को बुखार', 'Fever in a child'),
    patterns: [/bukhar|fever|tap\b|बुखार|ताप|garam|गरम/, /bachch\w*|shishu|child|baby|kid|बच्च[\p{L}\p{M}]*|शिशु/u],
    boost: 1,
    min: 2,
    answer: ans(
      'बच्चे को हल्के कपड़े पहनाइए, गुनगुने पानी से पोंछिए, खूब पिलाइए और खिलाते रहिए। दवा की मात्रा ए.एन.एम. या डॉक्टर से पूछकर दीजिए। तीन दिन से ज़्यादा बुखार, दौरा, बहुत सुस्ती या तेज़ साँस हो तो पीएचसी भेजिए।',
      'Dress the child lightly, sponge with lukewarm water, give plenty of fluids and keep feeding. Ask the ANM or doctor for any medicine dose. Fever for more than three days, a fit, great drowsiness or fast breathing: send to the PHC.',
    ),
  },
  {
    id: 'adult_fever',
    title: ans('बड़े को बुखार', 'Fever in an adult'),
    patterns: [/bukhar|fever|बुखार|ताप|tap\b|thand\w*|chill|कंपकंपी|ठंड/],
    answer: ans(
      'आराम और खूब पानी ज़रूरी है। तीन दिन या ज़्यादा बुखार हो, या ठंड के साथ आए (मलेरिया इलाका), तो पीएचसी में जाँच कराइए। बिना सलाह के दवा मत दीजिए। गर्भवती हो तो आज ही भेजिए।',
      'Rest and plenty of fluids. Fever for three days or more, or with chills in a malaria area, needs a test at the PHC. Do not give medicines without advice. If she is pregnant, send her today.',
    ),
  },
  {
    id: 'anaemia',
    title: ans('ख़ून की कमी', 'Anaemia'),
    patterns: [/khun\s*(?:ki\s*)?kami|anaemi\w*|anemi\w*|खून\s*की\s*कमी|एनीमिया|पीला|pila|pallor|pale|safed\s*pan|सफ़ेद|कमजोर|kamzor|thakan|थकान|iron|आयरन|\bifa\b|ifa/],
    answer: ans(
      'थकान, पीली हथेली या आँख, चक्कर ख़ून की कमी के संकेत हैं। आयरन-फ़ोलिक गोली नियम से दीजिए और हरी सब्ज़ी, गुड़, दाल खिलाइए। बहुत पीलापन या साँस फूले तो पीएचसी भेजिए।',
      'Tiredness, pale palms or eyes and dizziness suggest anaemia. Give iron-folic acid tablets regularly, with green leafy vegetables, jaggery and dal. Severe paleness or breathlessness: send to the PHC.',
    ),
  },
  {
    id: 'newborn_danger',
    title: ans('नवजात के ख़तरे के संकेत', 'Newborn danger signs'),
    patterns: [/navjat|newborn|nav\s*jat|नवजात|नया\s*जन्मा|janm\w*\s*(?:ke\s*)?(?:ek|\d)\s*(?:hafte|din)/, /dudh\s*nahi|not\s*feeding|दूध\s*नहीं\s*पी|pila\w*|jaundice|पीलिया|nabhi|नाभि|umbilic/],
    answer: ans(
      'दूध न पीना, बुखार या शरीर ठंडा होना, तेज़ साँस, दौरे, हथेली-तलवे पीले होना या नाभि में पीप हो तो नवजात को तुरंत पीएचसी या अस्पताल ले जाइए। छह महीने तक सिर्फ़ माँ का दूध दीजिए।',
      'A newborn that is not feeding, has fever or a cold body, fast breathing, fits, yellow palms and soles, or pus at the umbilicus needs the PHC or hospital at once. Give only breast milk for the first six months.',
    ),
  },
  {
    id: 'vaccination',
    title: ans('टीकाकरण', 'Vaccination'),
    patterns: [/tika\w*|teek\w*|vaccin\w*|immuni\w*|टीका[\p{L}\p{M}]*|टिका[\p{L}\p{M}]*|\bbcg\b|measles|khasra|खसरा|\bmr\b/u],
    answer: ans(
      'टीकाकरण कार्ड देखकर चलिए। जन्म पर बीसीजी, पोलियो और हेपेटाइटिस-बी, फिर 6, 10 और 14 हफ़्ते पर टीके, और 9 महीने पर खसरा-रूबेला लगता है। छूटे टीके के लिए ए.एन.एम. से पूछिए।',
      'Follow the immunisation card. Birth doses (BCG, polio, hepatitis B), then doses at 6, 10 and 14 weeks, and measles-rubella at 9 months. Ask the ANM about any missed dose.',
    ),
  },
  {
    id: 'hygiene',
    title: ans('सफ़ाई और पानी', 'Hygiene and safe water'),
    patterns: [/hath\s*dho\w*|hand\s*wash\w*|हाथ\s*धो|sabun|soap|साबुन|saf\s*pani|safe\s*water|ubal\w*|boil\w*|उबाल|साफ़\s*पानी|साफ\s*पानी|shauch|toilet|शौच/],
    answer: ans(
      'खाने से पहले और शौच के बाद साबुन से हाथ धोइए। पीने का पानी ढककर रखिए, और शक हो तो उबालकर पिलाइए। खुले में शौच न करें। इससे दस्त और कई बीमारियाँ रुकती हैं।',
      'Wash hands with soap before eating and after using the toilet. Keep drinking water covered, and boil it if in doubt. Avoid open defecation. This prevents diarrhoea and many other illnesses.',
    ),
  },
]

export const FALLBACK = {
  id: 'fallback',
  title: ans('जवाब नहीं मिला', 'No ready answer'),
  answer: ans(
    'इसका तैयार जवाब मेरे पास नहीं है। मरीज़ बीमार दिखे तो ख़तरे के संकेत देखिए और पीएचसी भेजिए। ए.एन.एम. से पूछिए।',
    'I do not have a ready answer for that. If someone looks unwell, check for danger signs and send them to the PHC. Ask the ANM.',
  ),
}

// Same cleanup as symptom matching, so Roman spellings like "bukhaar" and "bukhar" agree.
export function prepare(q) {
  return lightNormalize(q).replace(/[a-z]+/g, collapseWord)
}

export function answerLocal(question) {
  const t = prepare(question)
  if (!t) return { ...FALLBACK, matched: false }
  let best = null
  let bestScore = 0
  for (const e of ENTRIES) {
    const hits = e.patterns.filter((re) => re.test(t)).length
    if (hits < (e.min ?? 1)) continue
    const score = hits + (hits >= 2 ? (e.boost ?? 0) : 0)
    if (score > bestScore) {
      best = e
      bestScore = score
    }
  }
  return best ? { ...best, matched: true } : { ...FALLBACK, matched: false }
}
