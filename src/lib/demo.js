import { newSession, start, step } from './engine.js'

// Scripted utterances for the seeded demo mode. Each entry is what the speech
// adapter would have returned, so the demo exercises exactly the same engine
// path as a real microphone session.
const u = (text, confidence = 0.92, extra = {}) => ({ text, confidence, ...extra })

export const SAMPLES = [
  {
    id: 'sunita',
    name: 'Sunita Devi',
    level: 'urgent',
    blurb: { hi: 'गर्भवती, बुखार + पेट दर्द', rom: 'Garbhvati, bukhaar + pet dard', en: 'Pregnant, fever + stomach pain' },
    script: [
      u('Sunita Devi, 28, teen din se bukhaar, pet mein dard, garbhvati hai.'),
      u('haan'),
      u('nahi'),
      u('tez bukhaar, 102'),
    ],
  },
  {
    id: 'ramesh',
    name: 'Ramesh Kumar',
    level: 'phc',
    blurb: { hi: 'भोजपुरी शब्द: "ताप", "पेट दुखाता है"', rom: 'Bhojpuri words: "tap", "pet dukhata hai"', en: 'Bhojpuri words: "tap", "pet dukhata hai"' },
    script: [u('रमेश कुमार, 45 साल, तीन दिन से ताप, पेट दुखाता है'), u('हाँ'), u('हल्का')],
  },
  {
    id: 'meena',
    name: 'Meena Devi',
    level: 'home',
    blurb: { hi: 'खांसी और सर्दी', rom: 'Khaansi aur sardi', en: 'Cough and cold' },
    script: [u('Meena Devi, 35 saal, do din se khansi aur sardi'), u('haan'), u('nahi'), u('nahi')],
  },
]

// Three failed attempts in a row: shows the retry prompt twice, then the icon
// picker. The last three lines answer the read-back and follow-ups once the
// ASHA has used the icons.
export const NOISE_TEST = {
  id: 'noise',
  script: [
    u('suni ... ', 0.18, { noisy: true }),
    u('devi ... bukh', 0.3, { noisy: true }),
    u('...', 0.2, { noisy: true }),
    u('haan'),
    u('nahi'),
    u('tez'),
  ],
}

// Runs a script through the engine without any audio. Used to seed the dashboard.
export function simulate(script) {
  let s = newSession('hi')
  s = start(s).s
  for (const utt of script) {
    const o = step(s, utt)
    s = o.s
    if (o.finished) return o.finished
  }
  return null
}
