// Pre-generates audio clips for every fixed sentence (macOS `say`, converted to MP3 with ffmpeg).
// The clips play through a normal <audio> element, so Saathi is audible even in
// browsers with no Hindi voice or with broken speech synthesis. Run:
//   node scripts/generate-audio.mjs
// Names, ages and other patient-specific read-backs are not pre-recorded; those
// use the browser's speech synthesis.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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

const OUT = new URL('../public/audio/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

// Building blocks for voice-first read-backs so age, duration, symptoms and
// confirmation are spoken aloud via MP3 clips even when browser speechSynthesis stalls.
const ageBands = ['0-4', '5-17', '18-49', '50+'].map((ageLabel) => agePhrase({ ageLabel }))
const commonAges = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 22, 24, 25, 26, 28, 30, 32, 35, 38, 40, 45, 50, 55, 60, 65, 70].map((age) =>
  agePhrase({ age }),
)
const infantMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((ageMonths) => agePhrase({ age: 0, ageMonths }))
const durations = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14].map((d) => durationPhrase(d))
const symptomPhrases = SYMPTOM_IDS.map((id) => mk(SYMPTOMS[id].hi, SYMPTOMS[id].rom, SYMPTOMS[id].en))
const demoNames = ['Sunita Devi', 'रमेश कुमार', 'Meena Devi', 'Geeta', 'Pinky Kumari', 'Raju', 'Suresh', 'Kiran Devi'].map((n) => mk(n, n, n))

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
  ...demoNames,
]
const items = []
for (const p of phrases) {
  items.push({ lang: 'hi', text: p.hi }, { lang: 'en', text: p.en })
}
for (const e of [...ENTRIES, FALLBACK]) {
  items.push({ lang: 'hi', text: e.answer.hi }, { lang: 'en', text: e.answer.en })
}

const VOICE = { hi: ['Lekha', '150'], en: ['Rishi', '165'] }
const seen = new Set()
let made = 0
for (const { lang, text } of items) {
  if (!text) continue
  const id = clipId(lang, text)
  if (seen.has(id)) continue
  seen.add(id)
  const out = join(OUT, `${id}.mp3`)
  if (existsSync(out)) continue
  const aiff = join(OUT, `${id}.aiff`)
  const [voice, rate] = VOICE[lang]
  execFileSync('say', ['-v', voice, '-r', rate, '-o', aiff, text])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', aiff, '-ac', '1', '-ar', '22050', '-b:a', '48k', out])
  rmSync(aiff)
  made++
}

// Drop clips for sentences that no longer exist (and the old .m4a files).
for (const f of readdirSync(OUT)) if (f.endsWith('.m4a')) rmSync(join(OUT, f))
for (const f of readdirSync(OUT)) {
  if (f.endsWith('.mp3') && !seen.has(f.replace('.mp3', ''))) rmSync(join(OUT, f))
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ clips: [...seen].sort() }))
console.log(`clips: ${seen.size} (${made} new)`)
