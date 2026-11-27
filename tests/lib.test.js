import { describe, expect, it } from 'vitest'
import { extract } from '../src/lib/extract.js'
import { triage } from '../src/lib/triage.js'
import { emptyPatient, newSession, start, step, MAX_QUESTIONS } from '../src/lib/engine.js'
import { NOISE_TEST, SAMPLES, simulate } from '../src/lib/demo.js'
import { parseYesNo } from '../src/lib/text.js'
import { confirmPhrase } from '../src/lib/phrases.js'

const patient = (o) => ({ ...emptyPatient(), ...o })

describe('extract', () => {
  it('parses the spec example', () => {
    const ex = extract('Sunita Devi, 28, teen din se bukhaar, pet mein dard, garbhvati hai.')
    expect(ex).toMatchObject({ name: 'Sunita Devi', age: 28, durationDays: 3, pregnant: true })
    expect(ex.symptoms).toEqual(expect.arrayContaining(['fever', 'abdominal']))
  })
  it('understands Devanagari STT output and Bhojpuri words', () => {
    const ex = extract('रमेश कुमार 45 साल तीन दिन से ताप और पेट दुखाता है')
    expect(ex).toMatchObject({ name: 'रमेश कुमार', age: 45, durationDays: 3 })
    expect(ex.symptoms).toEqual(['fever', 'abdominal'])
    expect(extract('pet dukhata hai').symptoms).toEqual(['abdominal'])
    expect(extract('tap hai').symptoms).toEqual(['fever'])
  })
  it('handles negation and mixed English words', () => {
    const ex = extract('Rekha 30 years, bukhaar nahi, pregnant nahi hai')
    expect(ex.pregnant).toBe(false)
    expect(ex.denied).toContain('fever')
    expect(extract('Meena 35 saal khansi, bukhaar nahi hai').symptoms).toEqual(['cough'])
  })
  it('reads infant age in months', () => {
    expect(extract('Geeta 6 mahine ka bachcha, ulti')).toMatchObject({ age: 0, ageMonths: 6 })
  })
  it('yes/no', () => {
    expect(parseYesNo('haan ji')).toBe('yes')
    expect(parseYesNo('नहीं')).toBe('no')
    expect(parseYesNo('sahi nahi hai')).toBe('no')
  })
})

describe('triage rules', () => {
  it.each([
    [{ pregnant: true, symptoms: ['fever'] }, 'urgent'],
    [{ pregnant: true, symptoms: ['abdominal'] }, 'urgent'],
    [{ pregnant: true, symptoms: ['bleeding'] }, 'urgent'],
    [{ pregnant: true, symptoms: ['cough'] }, 'home'],
    [{ age: 3, symptoms: ['fever'], durationDays: 3 }, 'urgent'],
    [{ age: 3, symptoms: ['fever'], durationDays: 2 }, 'home'],
    [{ age: 4, symptoms: ['breathing'] }, 'urgent'],
    [{ age: 30, symptoms: ['breathing'] }, 'home'],
    [{ age: 30, symptoms: ['fever'], durationDays: 3 }, 'phc'],
    [{ age: 30, symptoms: ['fever'], durationDays: 2 }, 'home'],
    [{ age: 30, symptoms: ['cough'], durationDays: 9 }, 'home'],
  ])('%j -> %s', (p, level) => {
    expect(triage(patient(p)).level).toBe(level)
  })
})

describe('dialogue engine', () => {
  it.each(SAMPLES)('demo patient $name ends in $level', (sample) => {
    expect(simulate(sample.script).triage.level).toBe(sample.level)
  })

  it('reads back the patient before asking follow-ups', () => {
    let o = start(newSession())
    o = step(o.s, SAMPLES[0].script[0])
    expect(o.expect).toBe('yesno')
    expect(o.say[0].rom).toMatch(/^Sunita Devi, 28 saal, teen din se bukhaar aur pet dard, garbhvati\. Sahi hai\?$/)
    expect(o.say[0].hi.split(/\s+/).length).toBeLessThan(15)
  })

  it('asks at most 4 follow-up questions', () => {
    let o = start(newSession())
    o = step(o.s, { text: 'Rita Devi', confidence: 0.9 })
    o = step(o.s, { text: 'haan', confidence: 0.9 })
    for (let i = 0; i < 12 && !o.finished; i++) o = step(o.s, { text: 'nahi', confidence: 0.9 })
    expect(o.finished).toBeTruthy()
    expect(o.s.questionsAsked).toBeLessThanOrEqual(MAX_QUESTIONS)
  })

  it('retries twice on unclear speech, then offers the icon picker', () => {
    let o = start(newSession())
    const says = []
    for (const utt of NOISE_TEST.script.slice(0, 3)) {
      o = step(o.s, utt)
      says.push(o.say[0].rom)
    }
    expect(says[0]).toBe('Awaaz saaf nahi aayi, phir se boliye.')
    expect(says[1]).toBe('Awaaz saaf nahi aayi, phir se boliye.')
    expect(o.picker).toBe(true)
  })

  it('switches reply language on "English" and repeats the question', () => {
    let o = start(newSession())
    o = step(o.s, { text: 'English', confidence: 0.9 })
    expect(o.s.lang).toBe('en')
    expect(o.say).toHaveLength(2)
  })

  it('reads back a doubtful field instead of guessing', () => {
    let o = start(newSession())
    o = step(o.s, { text: 'Sita bukhaar teen din se', confidence: 0.9 }) // no clear boundary after the name
    expect(o.s.current.kind).toBe('verify')
    expect(o.say[0].rom).toContain('Naam Sita')
  })

  it('accepts a spoken correction at the read-back', () => {
    let o = start(newSession())
    o = step(o.s, { text: 'Sunita Devi, 28, bukhaar', confidence: 0.9 })
    o = step(o.s, { text: 'nahi, umar 38 hai', confidence: 0.9 })
    expect(o.s.patient.age).toBe(38)
    expect(o.s.current.kind).toBe('confirm')
  })

  it('confirmPhrase omits unknown fields', () => {
    expect(confirmPhrase(patient({ name: 'Asha', symptoms: ['cough'] })).rom).toBe('Asha, khaansi. Sahi hai?')
  })
})
