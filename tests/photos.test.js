import { describe, expect, it } from 'vitest'
import { DEMO_PHOTOS } from '../src/lib/demoPhotos.js'
import { emptyPatient } from '../src/lib/engine.js'
import { buildCase } from '../src/lib/storage.js'
import { triage } from '../src/lib/triage.js'

describe('offline photo attachment & privacy', () => {
  it('attaches photo to ordinary visits with pending status', () => {
    const patient = { ...emptyPatient(), name: 'Sunita Devi', age: 28, symptoms: ['pallor'], private: false }
    const c = buildCase({ patient, triage: triage(patient), transcript: [], source: 'voice', photo: DEMO_PHOTOS.pallor })
    expect(c.photo).toBeTruthy()
    expect(c.photo.status).toBe('pending')
    expect(c.photo.dataUrl).toContain('data:image/svg+xml')
  })

  it('never stores a photo on stigma-safe private visits', () => {
    const patient = { ...emptyPatient(), name: 'Sunita Devi', age: 28, symptoms: ['fever'], private: true }
    const c = buildCase({ patient, triage: triage(patient), transcript: [], source: 'voice', photo: DEMO_PHOTOS.rash })
    expect(c.photo).toBeNull()
  })
})
