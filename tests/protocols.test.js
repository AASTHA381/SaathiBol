import { describe, expect, it } from 'vitest'
import { emptyPatient } from '../src/lib/engine.js'
import { extract } from '../src/lib/extract.js'
import { SYMPTOM_IDS } from '../src/lib/symptoms.js'
import { triage } from '../src/lib/triage.js'

const patient = (o) => ({ ...emptyPatient(), ...o })

describe('expanded 23-symptom lexicon', () => {
  it('has 23 symptoms', () => {
    expect(SYMPTOM_IDS).toHaveLength(23)
  })

  it.each([
    ['शरीर पर दाने निकल आए हैं', 'rash'],
    ['peeliya ho gaya, aankh peeli hai', 'jaundice'],
    ['chehre aur haath mein sujan hai', 'swelling'],
    ['खून की कमी और पीलापन है', 'pallor'],
    ['बच्चे की पसली धंस रही है', 'chest_indrawing'],
    ['गुड़िया 3 साल पसली धस रही है', 'chest_indrawing'],
    ['raat mein daure pad rahe hain', 'fits'],
    ['bachcha bahut sust hai', 'lethargy'],
    ['दूध नहीं पी रहा', 'unable_to_drink'],
    ['peshab mein jalan hai', 'painful_urination'],
    ['रात में पसीना आता है', 'night_sweats'],
    ['thand lag kar bukhaar, kampkampi', 'chills'],
  ])('extracts %s -> %s', (text, id) => {
    expect(extract(text).symptoms).toContain(id)
  })
})

describe('WHO-IMNCI & NHM protocols', () => {
  it.each([
    [{ age: 0, ageMonths: 1, symptoms: ['jaundice'] }, 'urgent', 'newborn_danger'],
    [{ age: 2, symptoms: ['chest_indrawing'] }, 'urgent', 'child_danger'],
    [{ age: 3, symptoms: ['fits'] }, 'urgent', 'child_danger'],
    [{ age: 26, pregnant: true, symptoms: ['swelling'] }, 'urgent', 'pregnant_danger'],
    [{ age: 30, symptoms: ['fits'] }, 'urgent', 'adult_danger'],
    [{ age: 3, symptoms: ['diarrhea', 'vomiting'] }, 'phc', 'child_dehydration'],
    [{ age: 30, symptoms: ['fever', 'chills'], durationDays: 1 }, 'phc', 'malaria_suspect'],
    [{ age: 25, symptoms: ['pallor', 'weakness'] }, 'phc', 'severe_anemia'],
    [{ age: 35, symptoms: ['jaundice'] }, 'phc', 'jaundice_check'],
    [{ age: 28, symptoms: ['painful_urination'] }, 'phc', 'uti_suspect'],
    [{ age: 40, symptoms: ['cough'], durationDays: 14 }, 'phc', 'tb_screen'],
    [{ age: 40, symptoms: ['cough', 'night_sweats'], durationDays: 5 }, 'phc', 'tb_screen'],
  ])('%j -> %s (%s)', (p, level, rule) => {
    const res = triage(patient(p))
    expect(res.level).toBe(level)
    expect(res.rule).toBe(rule)
    expect(res.source).toBeTruthy()
    expect(res.protocol.hi).toBeTruthy()
  })
})
