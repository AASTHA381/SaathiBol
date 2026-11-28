import { describe, expect, it } from 'vitest'
import { buildTrendSummary, casesToCsv, villageMapData } from '../src/lib/analytics.js'
import { emptyPatient } from '../src/lib/engine.js'
import { ENTRIES, answerLocal } from '../src/lib/knowledge.js'
import { findHouseholdMembers } from '../src/lib/patients.js'

const NOW = Date.parse('2026-11-28T12:00:00Z')
const hoursAgo = (h) => new Date(NOW - h * 3600e3).toISOString()

const SAMPLE_CASES = [
  {
    id: 'c1',
    createdAt: hoursAgo(2),
    level: 'urgent',
    rule: 'pregnant_danger',
    protocol: { en: 'Pregnancy Danger Signs' },
    synced: true,
    patient: { ...emptyPatient(), name: 'Sunita Devi', village: 'Rampur', householdId: 'Devi Household', age: 28, pregnant: true, symptoms: ['fever', 'abdominal'] },
  },
  {
    id: 'c2',
    createdAt: hoursAgo(4),
    level: 'phc',
    rule: 'child_dehydration',
    protocol: { en: 'Child Diarrhoea Assessment' },
    synced: false,
    photo: { dataUrl: 'data:image/svg+xml,test', status: 'pending' },
    patient: { ...emptyPatient(), name: 'Geeta', village: 'Rampur', householdId: 'Devi Household', age: 4, symptoms: ['diarrhea', 'vomiting'] },
  },
  {
    id: 'c3',
    createdAt: hoursAgo(6),
    level: 'home',
    rule: 'none',
    synced: true,
    patient: { ...emptyPatient(), name: 'Meena Devi', village: 'Devpur', age: 35, private: true, symptoms: ['cough'] },
  },
]

describe('Phase 2: households, analytics, village map & CSV', () => {
  it('groups household members by householdId', () => {
    const members = findHouseholdMembers(SAMPLE_CASES, SAMPLE_CASES[0].patient)
    expect(members.map((c) => c.patient.name)).toEqual(['Sunita Devi', 'Geeta'])
  })

  it('builds a 72-hour supervisor trend summary with urgent, vaccine & photo counts', () => {
    const summary = buildTrendSummary(SAMPLE_CASES, {}, NOW)
    expect(summary.recentCount).toBe(3)
    expect(summary.urgent).toBe(1)
    expect(summary.phc).toBe(1)
    expect(summary.pendingPhotos).toBe(1)
    expect(summary.overdueChildren).toBe(1)
    expect(summary.lines.length).toBeGreaterThanOrEqual(2)
  })

  it('computes real Uttar Pradesh village GPS coordinates with severity and outbreak predictions', () => {
    const nodes = villageMapData(SAMPLE_CASES, NOW)
    expect(nodes).toHaveLength(2)
    const rampur = nodes.find((n) => n.village === 'Rampur')
    const devpur = nodes.find((n) => n.village === 'Devpur')
    expect(rampur).toMatchObject({ total: 2, severity: 'urgent', district: 'Rampur, UP' })
    expect(devpur).toMatchObject({ total: 1, severity: 'home', district: 'Sitapur, UP' })
    expect(rampur.lat).toBeGreaterThan(26)
    expect(rampur.lng).toBeGreaterThan(78)
    expect(rampur.prediction).toBeTruthy()
  })

  it('exports privacy-safe CSV masking confidential names and symptoms', () => {
    const csv = casesToCsv(SAMPLE_CASES)
    const lines = csv.split('\n')
    expect(lines).toHaveLength(4) // header + 3 rows
    expect(csv).toContain('Sunita Devi')
    expect(csv).not.toContain('Meena Devi') // private: true -> masked
    expect(csv).toContain('Confidential')
    expect(csv).toContain('Private matter')
  })
})

describe('Phase 2: expanded 17-topic offline NHM/WHO Q&A with TF-IDF', () => {
  it('has at least 15 NHM/WHO topics', () => {
    expect(ENTRIES.length).toBeGreaterThanOrEqual(15)
  })

  it.each([
    ['मलेरिया में ठंड लग रही है क्या करें', 'malaria'],
    ['बच्चे में कुपोषण के लक्षण क्या हैं', 'malnutrition'],
    ['दो हफ्ते से खांसी और रात में पसीना', 'tuberculosis'],
    ['पेशाब में जलन हो रही है', 'uti'],
    ['हाथीपांव की दवा और देखभाल', 'lymphatic_filariasis'],
    ['परिवार नियोजन के लिए कॉपर टी', 'family_planning'],
    ['free sputum test dots', 'tuberculosis'], // matched via TF-IDF keywords
    ['बवासीर में खून आ रहा है', 'piles'],
    ['hemorrhoids piles care', 'piles'],
    ['सांप ने काट लिया क्या करें', 'snake_dog_bite'],
    ['bp aur sugar ki jaanch', 'ncd_bp_sugar'],
    ['dengue bukhaar ke lakshan', 'dengue'],
    ['लू लग गई है क्या करें', 'heatstroke'],
  ])('matches %s -> %s', (q, id) => {
    const res = answerLocal(q)
    expect(res.matched).toBe(true)
    expect(res.id).toBe(id)
  })

  it('still refuses to guess on unrelated questions', () => {
    expect(answerLocal('kal cricket match kaun jeeta').matched).toBe(false)
  })

  it('overrides fever/diarrhoea advice with death-reporting guidance when a death is mentioned', () => {
    const res = answerLocal('एक आदमी है जिसे दस्त की बीमारी थी 102 डिग्री बुखार था तीन दिन से वह मर गया है क्या करूं')
    expect(res.matched).toBe(true)
    expect(res.id).toBe('death_reporting')
    expect(res.answer.hi).toContain('ए.एन.एम.')
    expect(res.answer.hi).not.toContain('खूब पानी')
  })
})

describe('edge & adversarial extraction fixes', () => {
  it('parses "104 degree" as fever temperature, not age 104', async () => {
    const { extract } = await import('../src/lib/extract.js')
    const ex = extract('104 degree')
    expect(ex.tempValue).toBe(104)
    expect(ex.age).toBeNull()
    expect(ex.symptoms).toContain('fever')
  })

  it('redacts bawasir / piles and never turns masked symbols or filler words into a patient name', async () => {
    const { newSession, start, step } = await import('../src/lib/engine.js')
    const { scanSensitive } = await import('../src/lib/sensitive.js')
    expect(scanSensitive('रमेश को बवासीर है').found).toBe(true)
    expect(scanSensitive('रमेश को बवासीर है').text).not.toMatch(/बवासीर/)

    const hiv = step(start(newSession('hi')).s, { text: 'HIV hai', confidence: 0.9 })
    expect(hiv.s.patient.private).toBe(true)
    expect(hiv.s.patient.name).toBeNull()

    const { extract } = await import('../src/lib/extract.js')
    expect(extract('वही है').name).toBeNull()
  })
})
