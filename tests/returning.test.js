import { describe, expect, it } from 'vitest'
import { emptyPatient, newSession, start, step } from '../src/lib/engine.js'
import { findMatchingPatients } from '../src/lib/patients.js'

const u = (text, confidence = 0.92) => ({ text, confidence, noisy: false })

const TWO_GEETAS = [
  {
    id: 'g1',
    createdAt: '2026-11-28T06:00:00Z',
    level: 'phc',
    patient: { ...emptyPatient(), name: 'Geeta', village: 'Rampur', age: 4, sex: 'F', symptoms: ['diarrhea', 'vomiting'], avatar: 'data:image/svg+xml,child' },
  },
  {
    id: 'g2',
    createdAt: '2026-11-24T06:00:00Z',
    level: 'home',
    patient: { ...emptyPatient(), name: 'Geeta', village: 'Rampur', age: 26, sex: 'F', pregnant: true, symptoms: ['headache'], avatar: 'data:image/svg+xml,adult' },
  },
]

describe('returning-patient disambiguation & tailored follow-up flow', () => {
  it('finds two distinct Geetas in Rampur even when searched in Hindi Devanagari', () => {
    const matches = findMatchingPatients(TWO_GEETAS, { name: 'गीता', village: 'रामपुर' })
    expect(matches).toHaveLength(2)
    expect(matches.map((m) => m.age)).toEqual([4, 26])
    expect(matches[0].avatar).toContain('child')
    expect(matches[1].avatar).toContain('adult')
  })

  it('asks "Are you talking about this Geeta?" from just "गीता रामपुर गांव", cycles on No, and asks what changed on Yes', () => {
    let o = start(newSession('hi'))
    // 1. ASHA only says name + village (does not need to repeat age/symptoms)
    o = step(o.s, u('गीता रामपुर गांव'), { cases: TWO_GEETAS })
    expect(o.s.current.kind).toBe('disambiguate')
    expect(o.s.current.candidates).toHaveLength(2)
    expect(o.s.current.index).toBe(0)
    expect(o.say[0].hi).toContain('4 साल')

    // 2. ASHA says "नहीं" -> switches to 2nd Geeta (26 years, pregnant)
    o = step(o.s, u('नहीं'), { cases: TWO_GEETAS })
    expect(o.s.current.kind).toBe('disambiguate')
    expect(o.s.current.index).toBe(1)
    expect(o.say[0].hi).toContain('26 साल')
    expect(o.say[0].hi).toContain('गर्भवती')

    // 3. ASHA says "हाँ" -> pre-fills demographics and asks what changed since last time
    o = step(o.s, u('हाँ'), { cases: TWO_GEETAS })
    expect(o.s.current.kind).toBe('returning_update')
    expect(o.s.patient).toMatchObject({ name: 'Geeta', village: 'Rampur', age: 26, pregnant: true, returning: true })
    expect(o.say[0].hi).toContain('पिछली बार')
    expect(o.say[0].hi).toContain('आज हालत बदली है')

    // 4. ASHA says today's new symptom -> confirms and triages as Urgent (pregnant + fever)
    o = step(o.s, u('आज बुखार भी आ गया'), { cases: TWO_GEETAS })
    expect(o.s.current.kind).toBe('confirm')
    expect(o.s.patient.symptoms).toContain('fever')
    o = step(o.s, u('हाँ'), { cases: TWO_GEETAS })
    for (let i = 0; i < 4 && !o.finished; i++) o = step(o.s, u('नहीं'), { cases: TWO_GEETAS })
    expect(o.finished.triage.level).toBe('urgent')
  })

  it('falls back to a new patient when ASHA says No to all candidates', () => {
    let o = start(newSession('hi'))
    o = step(o.s, u('गीता रामपुर गांव'), { cases: TWO_GEETAS })
    o = step(o.s, u('नहीं'), { cases: TWO_GEETAS })
    o = step(o.s, u('नहीं'), { cases: TWO_GEETAS })
    expect(o.s.current.kind).toBe('capture')
    expect(o.say[0].hi).toContain('नया मरीज़')
  })
})
