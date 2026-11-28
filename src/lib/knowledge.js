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
    id: 'death_reporting',
    priority: true, // Always overrides fever/diarrhoea/etc. — never give home-care advice for a deceased person!
    title: ans('मृत्यु की सूचना (तुरंत रिपोर्ट करें)', 'Death Reporting (Notify Immediately)'),
    patterns: [
      /\b(?:mar\s*gay[aei]|mar\s*chuk[aei]|maut|mrityu|guzar\s*gay[aei]|dam\s*tod|dead|died|death|passed\s*away|expired|no\s*more)\b/u,
      /मर\s*गय[ेा]|मर\s*गई|मर\s*चुक[ेाी]|मौत|मृत्यु|गुज़र\s*ग|गुजर\s*ग|दम\s*तोड़|दम\s*तोड|निधन|देहांत|शव|लाश/u,
    ],
    keywords: 'death died dead passed away expired report anm phc medical officer death register outbreak',
    answer: ans(
      'यह बहुत दुखद है दीदी। तुरंत अपनी ए.एन.एम. और पीएचसी के चिकित्सा अधिकारी को सूचना दीजिए। अगर बुखार या दस्त के बाद मृत्यु हुई है, तो गाँव में बीमारी फैलने से रोकने के लिए आज ही पीएचसी टीम को बताइए और मृत्यु रजिस्टर में दर्ज कराइए।',
      'I am very sorry to hear this Didi. Inform your ANM and PHC Medical Officer immediately. If the death followed fever or diarrhoea, alert the PHC team today to check for an outbreak in the village, and record it in the death register.',
    ),
  },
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
    patterns: [/\bdast\b|दस्त|loose\s*motion|diarrh|patl\w*\s*pakhan|पतला\s*पाखाना/, /\bulti\b|उल्टी|vomit/],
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
    keywords: 'handwashing soap clean drinking water boil toilet sanitation hygiene diarrhoea prevention',
    answer: ans(
      'खाने से पहले और शौच के बाद साबुन से हाथ धोइए। पीने का पानी ढककर रखिए, और शक हो तो उबालकर पिलाइए। खुले में शौच न करें। इससे दस्त और कई बीमारियाँ रुकती हैं।',
      'Wash hands with soap before eating and after using the toilet. Keep drinking water covered, and boil it if in doubt. Avoid open defecation. This prevents diarrhoea and many other illnesses.',
    ),
  },
  {
    id: 'malaria',
    title: ans('मलेरिया और कंपकंपी', 'Malaria and chills'),
    patterns: [/malari\w*|मलेरिया/, /kamp\w*|kapkapi|shiver\w*|chills?|कंपकंपी|कपकपी|ठंड\s*लग/, /machchhar|mosquito|मच्छर|मच्छरदानी/],
    keywords: 'malaria chills shivering fever mosquito net rdt blood test nvbdcp',
    answer: ans(
      'ठंड और कंपकंपी के साथ बुखार आए तो पीएचसी या आशा किट से मलेरिया की जाँच कराइए। घर के पास पानी जमा न होने दें और मच्छरदानी में सोएँ। पूरी दवा डॉक्टर की सलाह से लें।',
      'For fever with chills or shivering, get a malaria blood test (RDT) at the PHC or with the ASHA kit. Prevent standing water and sleep under a mosquito net. Complete the full medicine course as advised.',
    ),
  },
  {
    id: 'malnutrition',
    title: ans('बच्चे में कुपोषण', 'Child malnutrition'),
    patterns: [/kuposh\w*|malnutri\w*|कुपोषण|वजन\s*कम|vajan\s*kam|underweight|du[bp]la|दुबला|muac|पोषण\s*पुनर्वास|\bnrc\b/],
    keywords: 'malnutrition underweight thin child wasting swelling feet muac nutrition rehabilitation centre nrc',
    answer: ans(
      'बच्चे का वज़न न बढ़े, बांह बहुत पतली हो या दोनों पैरों में सूजन हो तो यह कुपोषण का संकेत है। छह महीने बाद घर का गाढ़ा खाना बार-बार खिलाएँ। गंभीर कमज़ोरी या सूजन पर पीएचसी या पोषण केंद्र भेजें।',
      'Poor weight gain, very thin arms, or swelling in both feet are signs of malnutrition. After six months, feed thick home-cooked meals often. For severe thinness or foot swelling, refer to the PHC or Nutrition Rehabilitation Centre.',
    ),
  },
  {
    id: 'tuberculosis',
    title: ans('दो हफ़्ते से ज़्यादा खांसी (टीबी जाँच)', 'Prolonged cough (TB screening)'),
    patterns: [/\btb\b|tuberculosis|टीबी|क्षय\s*रोग|तपेदिक/, /do\s*hafte\s*(?:se\s*)?(?:jyada|zyada)?\s*khans|दो\s*हफ्ते\s*से\s*खांसी|lambi\s*khans|रात\s*में\s*पसीना|night\s*sweat|balgam|बलगम/],
    keywords: 'tb tuberculosis cough two weeks sputum test night sweats weight loss dots free treatment',
    answer: ans(
      'दो हफ़्ते से ज़्यादा खांसी, शाम को हल्का बुखार, रात में पसीना या वज़न कम हो तो पीएचसी में मुफ़्त बलगम जाँच कराइए। टीबी का पूरा इलाज सरकारी केंद्र पर मुफ़्त है और इससे पूरी तरह ठीक हो सकते हैं।',
      'For a cough lasting more than two weeks, evening fever, night sweats or weight loss, get a free sputum test at the PHC. TB treatment is completely free at government centres and is fully curable.',
    ),
  },
  {
    id: 'uti',
    title: ans('पेशाब में जलन', 'Painful urination (UTI)'),
    patterns: [/peshab\s*(?:me\s*|mein\s*)?(?:jalan|dard)|पेशाब\s*(?:में\s*)?(?:जलन|दर्द)|\buti\b|urinary\s*(?:tract|infection)|burning\s*urin/],
    keywords: 'uti urinary tract infection burning painful urination water hygiene phc test',
    answer: ans(
      'पेशाब में जलन या बार-बार पेशाब आए तो साफ़ पानी ज़्यादा पिएँ और सफ़ाई रखें। बुखार, कमर या पेट में दर्द हो, या गर्भवती महिला को जलन हो, तो पीएचसी में जाँच कराइए।',
      'For burning or frequent urination, drink plenty of clean water and maintain hygiene. If there is fever, back or stomach pain, or if the woman is pregnant, refer to the PHC for testing.',
    ),
  },
  {
    id: 'lymphatic_filariasis',
    title: ans('हाथीपाँव (फ़ाइलेरिया)', 'Lymphatic filariasis'),
    patterns: [/hathi\s*pan?v|hathipav|filari\w*|हाथी\s*पांव|हाथीपांव|फाइलेरिया|फ़ाइलेरिया|elephantiasis/],
    keywords: 'filariasis elephantiasis swollen leg lymphedema mda mosquito prevention',
    answer: ans(
      'पैर या हाथ में पुरानी सूजन फ़ाइलेरिया का संकेत हो सकती है। प्रभावित हिस्से को रोज़ साबुन और साफ़ पानी से धोकर सुखाएँ। साल में एक बार सरकारी एम.डी.ए. दवा ज़रूर लें और पीएचसी में दिखाएँ।',
      'Long-term swelling in a leg or arm may be filariasis. Wash and dry the affected limb daily with soap and clean water. Take the annual government MDA tablets and show at the PHC.',
    ),
  },
  {
    id: 'family_planning',
    title: ans('परिवार नियोजन', 'Family planning'),
    patterns: [/parivar\s*niyojan|family\s*planning|bachch\w*\s*me\s*antar|बच्चों\s*में\s*अंतर|antara|अंतरा|mala\s*n|माला\s*एन|chhaya|छाया|copper\s*t|कॉपर\s*टी/],
    keywords: 'family planning spacing birth control copper-t antara chhaya condom phc confidential',
    answer: ans(
      'दो बच्चों के बीच कम से कम तीन साल का अंतर माँ और बच्चे दोनों के लिए सुरक्षित है। कंडोम, छाया गोली, अंतरा सुई और कॉपर-टी पीएचसी पर मुफ़्त और गोपनीय रूप से मिलते हैं।',
      'Spacing children by at least three years keeps both mother and baby safer. Condoms, Chhaya pills, Antara injections and Copper-T are available free and confidentially at the PHC.',
    ),
  },
  {
    id: 'piles',
    title: ans('बवासीर (पाइल्स)', 'Piles / Haemorrhoids'),
    patterns: [/bawasir|bavasir|piles|h[ae]morr?h?oids?|बवासीर|बवासिर|पाइल्स|मस्से|mal\s*(?:me\s*|mein\s*)?khun|मल\s*(?:में\s*)?खून|kabz|कब्ज़|कब्ज/],
    keywords: 'piles bawasir hemorrhoids constipation bleeding stool fibre water sitz bath confidential phc',
    answer: ans(
      'खूब पानी पिएँ और हरी सब्ज़ी, फल व रेशेदार खाना खाएँ। झोलाछाप से इलाज न कराएँ। शौच में खून, ज़्यादा दर्द या कमज़ोरी हो तो गोपनीय रूप से पीएचसी या सीएचसी डॉक्टर को दिखाएँ।',
      'Drink plenty of water and eat green vegetables, fruit and high-fibre foods. Avoid unqualified quacks. For bleeding with stool, severe pain or weakness, refer discreetly to the PHC or CHC doctor.',
    ),
  },
  {
    id: 'snake_dog_bite',
    title: ans('साँप या कुत्ते का काटना', 'Snakebite or dog bite'),
    patterns: [/sanp|saamp|snake\s*bite|सांप|साँप|kutt[ae]\s*(?:ne\s*)?kat|dog\s*bite|rabies|कुत्त[ेा]\s*(?:ने\s*)?काट|रेबीज/],
    keywords: 'snakebite snake dog bite rabies anti-venom arv soap water emergency hospital phc',
    answer: ans(
      'साँप काटे तो झाड़-फूँक में समय न गँवाएँ, अंग को हिलाएँ नहीं और तुरंत अस्पताल ले जाएँ। कुत्ता काटे तो घाव को 15 मिनट साबुन और बहते पानी से धोएँ और पीएचसी में रेबीज़ का टीका लगवाएँ।',
      'For a snakebite, do not waste time on faith healers, keep the limb still and rush to the hospital for anti-venom. For a dog bite, wash the wound with soap and running water for 15 minutes and get the rabies vaccine at the PHC.',
    ),
  },
  {
    id: 'ncd_bp_sugar',
    title: ans('बी.पी. और शुगर की जाँच', 'High BP and diabetes'),
    patterns: [/\bbp\b|blood\s*pressure|hypertension|उच्च\s*रक्तचाप|बी\.?पी\.?|sugar|diabet\w*|शुगर|मधुमेह/],
    keywords: 'high blood pressure hypertension diabetes sugar ncd screening 30 plus salt medicine hwc phc',
    answer: ans(
      'तीस साल से ऊपर के हर व्यक्ति की बी.पी. और शुगर की मुफ़्त जाँच आयुष्मान आरोग्य मंदिर या पीएचसी पर होती है। नमक और मीठा कम खाएँ, रोज़ टहलें, और डॉक्टर की दवा बिना छोड़े समय से लें।',
      'Everyone over 30 can get free blood pressure and sugar screening at the Ayushman Arogya Mandir or PHC. Cut down on salt and sugar, walk daily, and take prescribed medicines regularly without skipping.',
    ),
  },
  {
    id: 'dengue',
    title: ans('डेंगू बुखार', 'Dengue fever'),
    patterns: [/dengu\w*|डेंगू|haddi\s*tod|हड्डी\s*तोड़|platelet|प्लेटलेट/],
    keywords: 'dengue high fever joint pain eye pain rash mosquito standing water fluids bleeding danger phc',
    answer: ans(
      'तेज़ बुखार के साथ बदन व आँखों के पीछे दर्द या दाने हों तो डेंगू हो सकता है। खूब पानी व ओआरएस पिएँ और कूलर-गमलों में पानी जमा न होने दें। खून आए, लगातार उल्टी या कमज़ोरी हो तो तुरंत पीएचसी ले जाएँ।',
      'High fever with body ache, pain behind the eyes or rash may be dengue. Give plenty of fluids and ORS, and empty standing water around the house. For bleeding, persistent vomiting or severe weakness, go to the PHC at once.',
    ),
  },
  {
    id: 'heatstroke',
    title: ans('लू लगना (गर्मी)', 'Heatstroke / Loo'),
    patterns: [/\blu\b|loo\s*lag|heat\s*stroke|लू\s*लग|गर्मी\s*लग|dhoop|धूप/],
    keywords: 'heatstroke loo summer dehydration shade ors wet cloth fever unconscious phc',
    answer: ans(
      'लू लगे तो व्यक्ति को छाया में लिटाएँ, गीले कपड़े से शरीर पोंछें और थोड़ा-थोड़ा पानी या ओआरएस पिलाएँ। अगर बेहोशी, बहुत तेज़ बुखार या उल्टी हो तो तुरंत पीएचसी या अस्पताल ले जाएँ।',
      'Move the person to shade, sponge the body with cool wet cloth, and give sips of water or ORS. If unconscious, very high fever or vomiting, rush to the PHC or hospital immediately.',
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

const STOP = new Set(['the', 'is', 'in', 'to', 'of', 'a', 'and', 'for', 'or', 'if', 'has', 'what', 'do', 'how', 'with', 'are', 'can', 'be', 'my', 'kya', 'hai', 'hain', 'ko', 'ka', 'ki', 'ke', 'se', 'mein', 'me', 'ho', 'toh', 'karein', 'karen', 'क्या', 'है', 'हैं', 'को', 'का', 'की', 'के', 'से', 'में', 'हो', 'तो', 'करें'])

const tokenize = (str) =>
  prepare(str)
    .split(/[^\p{L}\p{M}\d]+/u)
    .filter((w) => w.length >= 2 && !STOP.has(w))

// Build a lightweight client-side TF-IDF index over all offline NHM/WHO entries.
const DOC_TOKENS = ENTRIES.map((e) => {
  const bag = tokenize(`${e.title.hi} ${e.title.en} ${e.keywords || ''} ${e.answer.hi} ${e.answer.en}`)
  const tf = new Map()
  for (const w of bag) tf.set(w, (tf.get(w) || 0) + 1)
  return { tf, len: Math.max(1, bag.length) }
})
const DF = new Map()
for (const doc of DOC_TOKENS) for (const w of doc.tf.keys()) DF.set(w, (DF.get(w) || 0) + 1)
const IDF = (w) => Math.log((ENTRIES.length + 1) / ((DF.get(w) || 0) + 1)) + 1

function tfidfScore(qTokens, docIdx) {
  if (!qTokens.length) return 0
  const doc = DOC_TOKENS[docIdx]
  let score = 0
  for (const w of qTokens) {
    const f = doc.tf.get(w)
    if (f) score += (f / doc.len) * IDF(w)
  }
  return score
}

export function answerLocal(question) {
  const t = prepare(question)
  if (!t) return { ...FALLBACK, matched: false }

  // Safety override: priority entries (such as death reporting) always win before symptom matching.
  for (const e of ENTRIES) {
    if (e.priority && e.patterns.some((re) => re.test(t))) {
      return { ...e, matched: true }
    }
  }

  const qTokens = tokenize(question)
  let best = null
  let bestScore = 0
  for (let i = 0; i < ENTRIES.length; i++) {
    const e = ENTRIES[i]
    const hits = e.patterns.filter((re) => re.test(t)).length
    const regexScore = hits >= (e.min ?? 1) ? hits + (hits >= 2 ? (e.boost ?? 0) : 0) : 0
    const lexical = tfidfScore(qTokens, i)
    // Require either a pattern match OR a strong TF-IDF overlap (avoids guessing on unrelated questions).
    const score = regexScore > 0 ? regexScore + lexical : lexical >= 0.25 ? lexical : 0
    if (score > bestScore) {
      best = e
      bestScore = score
    }
  }
  return best ? { ...best, matched: true } : { ...FALLBACK, matched: false }
}
