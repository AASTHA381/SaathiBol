import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

// Server-side stigma-safe enforcement: never persist photos or raw transcripts
// for confidential visits even if a client sends them.
function sanitizeCase(c) {
  const patient = c?.patient || {}
  const isPrivate = Boolean(patient.private)
  const syncedAt = c.syncedAt || new Date().toISOString()
  return {
    ...c,
    patient,
    photo: isPrivate ? null : (c.photo ?? null),
    transcript: isPrivate ? [] : (Array.isArray(c.transcript) ? c.transcript : []),
    synced: true,
    syncedAt,
  }
}

export function createStore(dbPath) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      level TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vaccines (
      patient_key TEXT PRIMARY KEY,
      vaccine_ids TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  const upsertCaseStmt = db.prepare(`
    INSERT INTO cases (id, created_at, level, payload)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      created_at = excluded.created_at,
      level = excluded.level,
      payload = excluded.payload
  `)
  const listCasesStmt = db.prepare(`SELECT payload FROM cases ORDER BY created_at DESC`)
  const getCaseStmt = db.prepare(`SELECT payload FROM cases WHERE id = ?`)
  const clearCasesStmt = db.prepare(`DELETE FROM cases`)

  const upsertVaxStmt = db.prepare(`
    INSERT INTO vaccines (patient_key, vaccine_ids, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(patient_key) DO UPDATE SET
      vaccine_ids = excluded.vaccine_ids,
      updated_at = excluded.updated_at
  `)
  const listVaxStmt = db.prepare(`SELECT patient_key, vaccine_ids FROM vaccines`)

  return {
    engine: 'sqlite',
    upsertCases(items) {
      const syncedIds = []
      for (const raw of items) {
        if (!raw || typeof raw.id !== 'string' || !raw.id.trim() || !raw.patient) continue
        const clean = sanitizeCase(raw)
        upsertCaseStmt.run(clean.id, clean.createdAt || new Date().toISOString(), clean.level || 'home', JSON.stringify(clean))
        syncedIds.push(clean.id)
      }
      return syncedIds
    },
    listCases() {
      return listCasesStmt.all().map((row) => JSON.parse(row.payload))
    },
    getCase(id) {
      const row = getCaseStmt.get(id)
      return row ? JSON.parse(row.payload) : null
    },
    updatePhotoReview(caseId, { status, note }) {
      const existing = this.getCase(caseId)
      if (!existing || !existing.photo || existing.patient?.private) return null
      const updated = {
        ...existing,
        photo: {
          ...existing.photo,
          status: status || existing.photo.status || 'pending',
          note: note ?? existing.photo.note ?? '',
          reviewedAt: new Date().toISOString(),
        },
      }
      upsertCaseStmt.run(updated.id, updated.createdAt, updated.level, JSON.stringify(updated))
      return updated
    },
    clearCases() {
      clearCasesStmt.run()
    },
    listVaccines() {
      const map = {}
      for (const row of listVaxStmt.all()) map[row.patient_key] = JSON.parse(row.vaccine_ids)
      return map
    },
    setVaccines(patientKey, vaccineIds) {
      if (!patientKey || !Array.isArray(vaccineIds)) return null
      const clean = [...new Set(vaccineIds.map(String))]
      upsertVaxStmt.run(patientKey, JSON.stringify(clean), new Date().toISOString())
      return clean
    },
    close() {
      db.close()
    },
  }
}

export const defaultDbPath = () => join(process.env.DATA_DIR || join(process.cwd(), 'data'), 'saathibol.sqlite')
