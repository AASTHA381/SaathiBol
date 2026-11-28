// Real multi-device sync client talking to /api/* (server/index.js).
// Everything is offline-first: cases & vaccine marks are always saved to
// localStorage first, then pushed/pulled whenever the backend is reachable.

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function pushCases(cases) {
  if (!cases.length) return []
  const res = await fetch('/api/sync-record', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ cases }),
  })
  if (!res.ok) throw new Error(`Sync failed (${res.status})`)
  const data = await res.json()
  return Array.isArray(data.syncedIds) ? data.syncedIds : []
}

export async function pullCases() {
  try {
    const res = await fetch('/api/records', { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data.cases) ? data.cases : null
  } catch {
    return null
  }
}

export async function pushPhotoReview(caseId, { status, note }) {
  try {
    await fetch('/api/photo-review', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ caseId, status, note }),
    })
  } catch {
    /* stays saved locally in localStorage */
  }
}

export async function pullVaccines() {
  try {
    const res = await fetch('/api/vaccines', { cache: 'no-store' })
    if (!res.ok) return null
    const data = await res.json()
    return data.vaccines && typeof data.vaccines === 'object' ? data.vaccines : null
  } catch {
    return null
  }
}

export async function pushVaccines(patientKey, vaccineIds) {
  try {
    await fetch('/api/vaccines', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ patientKey, vaccineIds }),
    })
  } catch {
    /* stays saved locally in localStorage */
  }
}
