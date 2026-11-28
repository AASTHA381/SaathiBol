import { describe, expect, it } from 'vitest'
import { newSession, start, step } from '../src/lib/engine.js'
import { ENTRIES, answerLocal } from '../src/lib/knowledge.js'
import { scanSensitive } from '../src/lib/sensitive.js'

const u = (text, confidence = 0.9) => ({ text, confidence, noisy: false })

describe('on-device knowledge Q&A', () => {
  it.each([
    ['bachche ko dast ho to kya karein', 'child_diarrhoea'],
    ['गर्भवती को बुखार हो तो क्या करें?', 'pregnancy_danger'],
    ['bachche ki saans tez chal rahi hai', 'fast_breathing'],
    ['ORS kaise banate hain', 'ors'],
    ['mujhe bukhaar hai', 'adult_fever'],
    ['What to do if a pregnant woman has fever?', 'pregnancy_danger'],
    ['navjat ko doodh nahi pi raha', 'newborn_danger'],
  ])('%s -> %s', (q, id) => {
    expect(answerLocal(q).id).toBe(id)
  })
  it('admits when it has no answer instead of guessing', () => {
    expect(answerLocal('aaj mausam kaisa hai')).toMatchObject({ id: 'fallback', matched: false })
    expect(answerLocal('')).toMatchObject({ matched: false })
  })
  it('every answer is bilingual and non-empty', () => {
    for (const e of ENTRIES) {
      expect(e.answer.hi.length).toBeGreaterThan(20)
      expect(e.answer.en.length).toBeGreaterThan(20)
    }
  })
})

describe('stigma-safe handling', () => {
  it('removes sensitive terms in Roman and Devanagari', () => {
    expect(scanSensitive('Sunita ko HIV hai')).toMatchObject({ found: true })
    expect(scanSensitive('Sunita ko HIV hai').text).not.toMatch(/hiv/i)
    expect(scanSensitive('उसे टीबी है').text).not.toMatch(/टीबी/)
    expect(scanSensitive('teen din se bukhaar')).toMatchObject({ found: false, text: 'teen din se bukhaar' })
  })
  it('never reads back, extracts or stores the sensitive words', () => {
    let o = start(newSession())
    o = step(o.s, u('Sunita Devi, 28, HIV, teen din se bukhaar'))
    expect(o.s.patient.private).toBe(true)
    const spoken = o.say.map((p) => `${p.hi} ${p.rom} ${p.en}`).join(' ')
    expect(spoken).not.toMatch(/hiv/i)
    expect(spoken).toContain('private matter')
    expect(JSON.stringify(o.s.transcript)).not.toMatch(/hiv/i)
  })
  it('does not probe further around a private matter', () => {
    let o = start(newSession())
    o = step(o.s, u('Sunita Devi, 28 saal, garbhvati, mental tension'))
    o = step(o.s, u('haan'))
    const asked = []
    for (let i = 0; i < 6 && !o.finished; i++) {
      asked.push(o.s.current.key)
      o = step(o.s, u('nahi'))
    }
    expect(asked).not.toContain('bleeding')
    expect(asked).not.toContain('abdominal')
  })
})

describe('recorded voice clips', () => {
  it('every fixed sentence has a clip file listed in the manifest', async () => {
    const { readFileSync, existsSync } = await import('node:fs')
    const { clipId } = await import('../src/lib/hash.js')
    const { DISCLAIMER, LEVEL, P, QUESTIONS } = await import('../src/lib/phrases.js')
    const { FALLBACK } = await import('../src/lib/knowledge.js')
    const { clips } = JSON.parse(readFileSync('public/audio/manifest.json', 'utf8'))
    const fixed = [...Object.values(P), ...Object.values(QUESTIONS), DISCLAIMER, ...Object.values(LEVEL).flatMap((l) => l.say)]
    const texts = [
      ...fixed.flatMap((p) => [['hi', p.hi], ['en', p.en]]),
      ...[...ENTRIES, FALLBACK].flatMap((e) => [['hi', e.answer.hi], ['en', e.answer.en]]),
    ]
    for (const [lang, text] of texts) {
      const id = clipId(lang, text)
      expect(clips, `${lang}: ${text}`).toContain(id)
      expect(existsSync(`public/audio/${id}.mp3`)).toBe(true)
    }
  })

  it('every part of a structured read-back has a clip so it is spoken aloud', async () => {
    const { readFileSync } = await import('node:fs')
    const { clipId } = await import('../src/lib/hash.js')
    const { confirmPhrase } = await import('../src/lib/phrases.js')
    const { clips } = JSON.parse(readFileSync('public/audio/manifest.json', 'utf8'))
    const phrase = confirmPhrase({ ageLabel: '0-4', durationDays: 1, symptoms: ['fever'], pregnant: false, private: false })
    expect(phrase.parts.length).toBeGreaterThanOrEqual(4)
    for (const pt of phrase.parts) {
      expect(clips, `hi: ${pt.hi}`).toContain(clipId('hi', pt.hi))
      expect(clips, `en: ${pt.en}`).toContain(clipId('en', pt.en))
    }
  })
})
