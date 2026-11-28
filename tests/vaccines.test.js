import { describe, expect, it } from 'vitest'
import { NIS_VACCINES, ageInMonths, evaluateVaccines, parseVaccineSpeech, patientVaccineKey } from '../src/lib/vaccines.js'

describe('India NIS 2024 vaccination tracker', () => {
  it('contains all 24 NIS birth-to-5-years doses', () => {
    expect(NIS_VACCINES).toHaveLength(24)
  })

  it('computes age in months for infants and children up to 6 years only', () => {
    expect(ageInMonths({ age: 0, ageMonths: 2 })).toBe(2)
    expect(ageInMonths({ age: 4, ageMonths: null })).toBe(48)
    expect(ageInMonths({ age: 28, ageMonths: null })).toBeNull()
    expect(ageInMonths({ age: null })).toBeNull()
  })

  it('marks birth doses due at 0 months and overdue at 2 months if not given', () => {
    const newborn = evaluateVaccines(0, [])
    expect(newborn.due.map((v) => v.id)).toEqual(['bcg', 'opv0', 'hepb0'])
    expect(newborn.overdue).toHaveLength(0)

    const twoMonths = evaluateVaccines(2, ['bcg', 'opv0', 'hepb0'])
    expect(twoMonths.done.map((v) => v.id)).toEqual(['bcg', 'opv0', 'hepb0'])
    expect(twoMonths.overdue).toHaveLength(0)
    expect(twoMonths.due.map((v) => v.id)).toEqual(['opv1', 'penta1', 'rvv1', 'fipv1', 'pcv1'])
  })

  it('flags overdue doses at 18 months while leaving 5-year booster upcoming', () => {
    const res = evaluateVaccines(18, ['bcg', 'opv0', 'hepb0'])
    expect(res.overdue.some((v) => v.id === 'mr1')).toBe(true)
    expect(res.due.map((v) => v.id)).toEqual(['mr2', 'dpt_b1', 'opv_b'])
    expect(res.upcoming.map((v) => v.id)).toEqual(['dpt_b2'])
  })

  it('matches spoken vaccine names in Hindi and Hinglish', () => {
    expect(parseVaccineSpeech('BCG lag gaya')).toContain('bcg')
    expect(parseVaccineSpeech('पोलियो 1 और पेंटावेलेंट 1 हो गया')).toEqual(expect.arrayContaining(['opv1', 'penta1']))
    expect(parseVaccineSpeech('khasra 1')).toContain('mr1')
  })

  it('builds a stable cross-script patient vaccine key (Hindi matches Roman)', () => {
    expect(patientVaccineKey({ name: 'Geeta', village: 'Rampur' })).toBe(
      patientVaccineKey({ name: 'गीता', village: 'रामपुर' }),
    )
    expect(patientVaccineKey({ name: null, village: 'Rampur' })).toBeNull()
  })
})
