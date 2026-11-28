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
import { DISCLAIMER, LEVEL, P, QUESTIONS } from '../src/lib/phrases.js'

const OUT = new URL('../public/audio/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const phrases = [...Object.values(P), ...Object.values(QUESTIONS), DISCLAIMER, ...Object.values(LEVEL).flatMap((l) => l.say)]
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
