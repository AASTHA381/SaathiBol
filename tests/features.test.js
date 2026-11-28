import { describe, expect, it } from 'vitest'
import { KeyNotSetError, askCloud, qaConfigured } from '../src/lib/cloudQa.js'
import { SEED_EXTRA, simulate } from '../src/lib/demo.js'
import { emptyPatient } from '../src/lib/engine.js'
import { extract, parseVillageAnswer } from '../src/lib/extract.js'
import { findPriorVisits } from '../src/lib/patients.js'
import { detectOutbreaks } from '../src/lib/radar.js'

const NOW = Date.parse('2026-11-28T12:00:00Z')
const hoursAgo = (h) => new Date(NOW - h * 3600e3).toISOString()
const mkCase = (name, village, symptoms, h, extra = {}) => ({
  id: `${name}${h}`,
  createdAt: hoursAgo(h),
  level: 'home',
  patient: { ...emptyPatient(), name, village, symptoms, ...extra },
})

describe('village capture', () => {
  it('reads the village in Roman and Devanagari, before or after the keyword', () => {
    expect(extract('Sunita Devi, Rampur gaon, 28, bukhaar')).toMatchObject({ name: 'Sunita Devi', village: 'Rampur' })
    expect(extract('Geeta 4 saal gaon Devpur dast').village).toBe('Devpur')
    expect(extract('सुनीता देवी रामपुर गांव से 28 साल')).toMatchObject({ name: 'सुनीता देवी', village: 'रामपुर' })
    expect(extract('Meena Devi 35 saal khansi').village).toBeNull()
  })
  it('parses a one-word answer to "Which village?"', () => {
    expect(parseVillageAnswer('Sonpur')).toBe('Sonpur')
    expect(parseVillageAnswer('mera gaon Sonpur hai')).toBe('Sonpur')
  })
})

describe('outbreak radar', () => {
  it('raises an alert at 3 similar cases in one village inside 72 hours', () => {
    const cases = [
      mkCase('A', 'Rampur', ['diarrhea'], 5),
      mkCase('B', 'rampur ', ['vomiting'], 30),
      mkCase('C', 'Rampur', ['diarrhea', 'vomiting'], 60, { age: 3 }),
    ]
    const { alerts } = detectOutbreaks(cases, NOW)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ cluster: 'gastro', level: 'alert', count: 3, children: 1 })
  })
  it('only watches at 2, ignores old cases, other villages and unlocated cases', () => {
    const cases = [
      mkCase('A', 'Rampur', ['fever'], 2),
      mkCase('B', 'Rampur', ['fever'], 10),
      mkCase('C', 'Rampur', ['fever'], 100), // outside the window
      mkCase('D', 'Devpur', ['fever'], 3),
      mkCase('E', null, ['fever'], 3),
    ]
    const { alerts, unlocated } = detectOutbreaks(cases, NOW)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ level: 'watch', count: 2 })
    expect(unlocated).toBe(1)
  })
  it('the seeded demo data produces a diarrhoea alert for Biswan (UP)', () => {
    const cases = SEED_EXTRA.map((x, i) => {
      const f = simulate(x.script)
      return { id: `s${i}`, createdAt: hoursAgo(x.hoursAgo), patient: f.patient }
    })
    const { alerts } = detectOutbreaks(cases, NOW)
    expect(alerts[0]).toMatchObject({ village: 'Biswan', cluster: 'gastro', level: 'alert', count: 3 })
  })
})

describe('returning patient lookup', () => {
  const cases = [mkCase('Sunita Devi', 'Rampur', ['fever'], 48), mkCase('Sunita Devi', 'Rampur', ['cough'], 5), mkCase('Sunita Devi', 'Devpur', ['fever'], 1)]
  it('matches by name, case-insensitively, newest first', () => {
    const v = findPriorVisits(cases, { ...emptyPatient(), name: 'sunita  devi' })
    expect(v).toHaveLength(3)
    expect(v[0].createdAt).toBe(hoursAgo(1))
  })
  it('does not merge people from different villages, and skips the visit just saved', () => {
    const v = findPriorVisits(cases, { ...emptyPatient(), name: 'Sunita Devi', village: 'Rampur' }, { excludeId: cases[1].id })
    expect(v.map((c) => c.id)).toEqual([cases[0].id])
    expect(findPriorVisits(cases, emptyPatient())).toEqual([])
  })
})

describe('cloud Q&A', () => {
  it('reports "key not set" instead of failing when no endpoint is configured', async () => {
    expect(qaConfigured()).toBe(false)
    await expect(askCloud('test')).rejects.toBeInstanceOf(KeyNotSetError)
  })
})
