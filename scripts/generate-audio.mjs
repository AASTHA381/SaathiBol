// Pre-generates smooth neural audio clips for every fixed sentence, symptom,
// vaccine, UP village, and demo name using Microsoft Neural voices via edge-tts:
//   hi -> hi-IN-SwaraNeural  (warm, natural Indian Hindi female voice)
//   en -> en-IN-NeerjaNeural (natural Indian English female voice)
// Falls back to macOS `say` + `ffmpeg` if edge-tts is unavailable.
// Run: node scripts/generate-audio.mjs [--force]
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { clipId } from '../src/lib/hash.js'
import { ENTRIES, FALLBACK } from '../src/lib/knowledge.js'
import {
  DISCLAIMER,
  LEVEL,
  P,
  QUESTIONS,
  READBACK_WORDS,
  SAHI_HAI,
  VERIFY_TEMP_HIGH,
  VERIFY_TEMP_MILD,
  agePhrase,
  durationPhrase,
  mk,
} from '../src/lib/phrases.js'
import { SYMPTOMS, SYMPTOM_IDS } from '../src/lib/symptoms.js'
import { NIS_VACCINES } from '../src/lib/vaccines.js'

const execFileAsync = promisify(execFile)
const FORCE_ALL = process.argv.includes('--force')
const OUT = new URL('../public/audio/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const ageBands = ['0-4', '5-17', '18-49', '50+'].map((ageLabel) => agePhrase({ ageLabel }))
const commonAges = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 22, 24, 25, 26, 28, 30, 32, 35, 38, 40, 45, 50, 55, 60, 65, 70].map((age) =>
  agePhrase({ age }),
)
const infantMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((ageMonths) => agePhrase({ age: 0, ageMonths }))
const durations = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14].map((d) => durationPhrase(d))
const symptomPhrases = SYMPTOM_IDS.map((id) => mk(SYMPTOMS[id].hi, SYMPTOMS[id].rom, SYMPTOMS[id].en))
const vaccinePhrases = NIS_VACCINES.map((v) => mk(v.hi, v.en, v.en))

// Map Latin names & UP villages to Devanagari for Hindi voice SwaraNeural so pronunciation is natural.
const NAME_PAIRS = [
  ['Sunita Devi', 'सुनीता देवी'],
  ['Ramesh Kumar', 'रमेश कुमार'],
  ['Meena Devi', 'मीना देवी'],
  ['Geeta', 'गीता'],
  ['Pinky Kumari', 'पिंकी कुमारी'],
  ['Raju', 'राजू'],
  ['Suresh', 'सुरेश'],
  ['Kiran Devi', 'किरण देवी'],
  ['Gudiya', 'गुड़िया'],
  ['Rekha', 'रेखा'],
  ['Mohan', 'मोहन'],
  ['Biswan', 'बिसवां'],
  ['Sidhauli', 'सिधौली'],
  ['Mahmudabad', 'महमूदाबाद'],
  ['Sitapur', 'सीतापुर'],
  ['Rampur', 'रामपुर'],
  ['Devpur', 'देवपुर'],
  ['Sonpur', 'सोनपुर'],
  ['Barabanki', 'बाराबंकी'],
  ['Dewasharif', 'देवा शरीफ़'],
  ['Mohanlalganj', 'मोहनलालगंज'],
  ['Malihabad', 'मलिहाबाद'],
  ['Safipur', 'सफीपुर'],
]

const phrases = [
  ...Object.values(P),
  ...Object.values(QUESTIONS),
  DISCLAIMER,
  SAHI_HAI,
  VERIFY_TEMP_HIGH,
  VERIFY_TEMP_MILD,
  ...Object.values(READBACK_WORDS),
  ...Object.values(LEVEL).flatMap((l) => l.say),
  ...ageBands,
  ...commonAges,
  ...infantMonths,
  ...durations,
  ...symptomPhrases,
  ...vaccinePhrases,
]

const items = []
for (const p of phrases) {
  items.push({ lang: 'hi', text: p.hi, speak: p.hi }, { lang: 'en', text: p.en, speak: p.en })
}
for (const [lat, dev] of NAME_PAIRS) {
  items.push(
    { lang: 'hi', text: lat, speak: dev },
    { lang: 'hi', text: dev, speak: dev },
    { lang: 'en', text: lat, speak: lat },
    { lang: 'en', text: dev, speak: lat },
  )
}
for (const e of [...ENTRIES, FALLBACK]) {
  items.push({ lang: 'hi', text: e.answer.hi, speak: e.answer.hi }, { lang: 'en', text: e.answer.en, speak: e.answer.en })
}

const NEURAL_VOICE = { hi: 'hi-IN-SwaraNeural', en: 'en-IN-NeerjaNeural' }
const seen = new Set()
const queue = []

for (const item of items) {
  if (!item.text) continue
  const id = clipId(item.lang, item.text)
  if (seen.has(id)) continue
  seen.add(id)
  const out = join(OUT, `${id}.mp3`)
  if (!existsSync(out) || FORCE_ALL) queue.push({ ...item, id, out })
}

let made = 0
let neuralCount = 0
async function worker() {
  while (queue.length) {
    const job = queue.shift()
    const voice = NEURAL_VOICE[job.lang]
    let ok = false
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        await execFileAsync('edge-tts', ['--voice', voice, '--rate=-4%', '--text', job.speak || job.text, '--write-media', job.out], {
          timeout: 25000,
        })
        ok = true
        neuralCount++
        made++
      } catch {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
      }
    }
    if (!ok) {
      const aiff = join(OUT, `${job.id}.aiff`)
      await execFileAsync('say', ['-v', job.lang === 'hi' ? 'Lekha' : 'Rishi', '-r', job.lang === 'hi' ? '150' : '165', '-o', aiff, job.speak || job.text])
      await execFileAsync('ffmpeg', ['-y', '-loglevel', 'error', '-i', aiff, '-ac', '1', '-ar', '22050', '-b:a', '48k', job.out])
      rmSync(aiff, { force: true })
      made++
    }
  }
}

await Promise.all(Array.from({ length: 8 }, () => worker()))

for (const f of readdirSync(OUT)) {
  if (f.endsWith('.mp3') && !seen.has(f.replace('.mp3', ''))) rmSync(join(OUT, f))
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ voice: 'SwaraNeural+NeerjaNeural', clips: [...seen].sort() }))
console.log(`clips: ${seen.size} (${made} generated, ${neuralCount} neural)`)
