import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from '../server/index.js'
import { emptyPatient } from '../src/lib/engine.js'

let server
let store
let baseUrl

beforeAll(async () => {
  const app = createServer({ dbPath: ':memory:' })
  server = app.server
  store = app.store
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  store.close()
})

const json = async (path, opts = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  })
  return { status: res.status, data: await res.json() }
}

describe('Phase 3: zero-key Node + SQLite sync backend', () => {
  it('GET /api/health reports sqlite engine and zero-key status', async () => {
    const { status, data } = await json('/api/health')
    expect(status).toBe(200)
    expect(data).toMatchObject({ ok: true, storage: 'sqlite', cases: 0, cloudQaConfigured: false })
  })

  it('POST /api/sync-record persists cases, enforces stigma-safe privacy, and GET /api/records returns sorted cases', async () => {
    const now = new Date().toISOString()
    const cases = [
      {
        id: 'c_home',
        createdAt: now,
        level: 'home',
        rule: 'none',
        triggers: [],
        patient: { ...emptyPatient(), name: 'Meena', village: 'Devpur', age: 35, symptoms: ['cough'] },
        transcript: ['Meena 35 cough'],
      },
      {
        id: 'c_urgent',
        createdAt: now,
        level: 'urgent',
        rule: 'pregnant_danger',
        triggers: ['fever'],
        patient: { ...emptyPatient(), name: 'Sunita', village: 'Rampur', age: 28, pregnant: true, symptoms: ['fever'] },
        photo: { dataUrl: 'data:image/svg+xml,demo', label: 'Pale palm', status: 'pending', note: '' },
        transcript: ['Sunita 28 pregnant fever'],
      },
      {
        id: 'c_private',
        createdAt: now,
        level: 'home',
        rule: 'none',
        triggers: [],
        patient: { ...emptyPatient(), name: 'Ramesh', village: 'Rampur', age: 40, private: true, symptoms: [] },
        photo: { dataUrl: 'data:image/svg+xml,should-strip', status: 'pending' },
        transcript: ['sensitive words that must be stripped'],
      },
    ]

    const sync = await json('/api/sync-record', { method: 'POST', body: JSON.stringify({ cases }) })
    expect(sync.status).toBe(200)
    expect(sync.data.syncedIds).toEqual(['c_home', 'c_urgent', 'c_private'])

    const rec = await json('/api/records')
    expect(rec.status).toBe(200)
    expect(rec.data.cases).toHaveLength(3)
    expect(rec.data.cases[0].id).toBe('c_urgent') // urgent sorted first

    const priv = rec.data.cases.find((c) => c.id === 'c_private')
    expect(priv.photo).toBeNull() // server stripped photo on private visit
    expect(priv.transcript).toEqual([]) // server stripped transcript on private visit
  })

  it('GET /api/photo-queue and POST /api/photo-review update review status persistently', async () => {
    const q = await json('/api/photo-queue')
    expect(q.status).toBe(200)
    expect(q.data.photos).toHaveLength(1)
    expect(q.data.photos[0].id).toBe('c_urgent')

    const rev = await json('/api/photo-review', {
      method: 'POST',
      body: JSON.stringify({ caseId: 'c_urgent', status: 'needs_phc', note: 'Send today' }),
    })
    expect(rev.status).toBe(200)
    expect(rev.data.case.photo).toMatchObject({ status: 'needs_phc', note: 'Send today' })
  })

  it('GET /api/outbreak-radar detects multi-ASHA village clusters on the server', async () => {
    const now = new Date().toISOString()
    const gastro = ['g1', 'g2', 'g3'].map((id) => ({
      id,
      createdAt: now,
      level: 'home',
      rule: 'none',
      triggers: [],
      patient: { ...emptyPatient(), name: id, village: 'Sonpur', age: 4, symptoms: ['diarrhea', 'vomiting'] },
    }))
    await json('/api/sync-record', { method: 'POST', body: JSON.stringify({ cases: gastro }) })
    const radar = await json('/api/outbreak-radar')
    expect(radar.status).toBe(200)
    expect(radar.data.alerts[0]).toMatchObject({ village: 'Sonpur', cluster: 'gastro', level: 'alert', count: 3 })
  })

  it('POST/GET /api/vaccines syncs vaccine marks across devices', async () => {
    const post = await json('/api/vaccines', {
      method: 'POST',
      body: JSON.stringify({ patientKey: 'gita|rmpur', vaccineIds: ['bcg', 'opv0', 'bcg'] }),
    })
    expect(post.status).toBe(200)
    expect(post.data.vaccineIds).toEqual(['bcg', 'opv0'])

    const get = await json('/api/vaccines')
    expect(get.status).toBe(200)
    expect(get.data.vaccines['gita|rmpur']).toEqual(['bcg', 'opv0'])
  })

  it('POST /api/ask returns keyNotSet cleanly when no cloud key is configured, and enforces local safety overrides', async () => {
    const res = await json('/api/ask', { method: 'POST', body: JSON.stringify({ question: 'test', lang: 'hi' }) })
    expect(res.status).toBe(200)
    expect(res.data.keyNotSet).toBe(true)

    const death = await json('/api/ask', { method: 'POST', body: JSON.stringify({ question: 'वह मर गया है क्या करूं', lang: 'hi' }) })
    expect(death.status).toBe(200)
    expect(death.data.source).toBe('local-safety')
    expect(death.data.answer).toContain('ए.एन.एम.')
  })

  it('POST /api/analyze-photo and /api/transcribe return keyNotSet cleanly without keys and block private photos', async () => {
    const photoRes = await json('/api/analyze-photo', {
      method: 'POST',
      body: JSON.stringify({ dataUrl: 'data:image/jpeg;base64,abc', label: 'Rash' }),
    })
    expect(photoRes.status).toBe(200)
    expect(photoRes.data.keyNotSet).toBe(true)

    const privPhoto = await json('/api/analyze-photo', {
      method: 'POST',
      body: JSON.stringify({ dataUrl: 'data:image/jpeg;base64,abc', patient: { private: true } }),
    })
    expect(privPhoto.status).toBe(403)

    const stt = await json('/api/transcribe', { method: 'POST', body: JSON.stringify({ audioBase64: 'AAAA', lang: 'hi' }) })
    expect(stt.status).toBe(200)
    expect(stt.data.keyNotSet).toBe(true)
  })

  it('authenticates PHC doctor & ANM portal login, verifies session token, and logs out', async () => {
    const bad = await json('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'doctor', password: 'wrong' }) })
    expect(bad.status).toBe(401)

    const ok = await json('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'doctor', password: 'phc123' }) })
    expect(ok.status).toBe(200)
    expect(ok.data.token).toBeTruthy()
    expect(ok.data.user).toMatchObject({ username: 'doctor', role: 'PHC Medical Officer' })

    const me = await json('/api/auth/me', { headers: { Authorization: `Bearer ${ok.data.token}` } })
    expect(me.status).toBe(200)
    expect(me.data.user.username).toBe('doctor')

    await json('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${ok.data.token}` } })
    const after = await json('/api/auth/me', { headers: { Authorization: `Bearer ${ok.data.token}` } })
    expect(after.status).toBe(401)
  })

  it('rejects malformed JSON with 400 and unknown API routes with 404', async () => {
    const bad = await fetch(`${baseUrl}/api/sync-record`, { method: 'POST', body: '{broken json' })
    expect(bad.status).toBe(400)
    const missing = await json('/api/does-not-exist')
    expect(missing.status).toBe(404)
  })
})
