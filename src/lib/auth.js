// Portal session auth for Doctors & ANM Supervisors (/portal).
// Validates against /api/auth/login on the backend; stores session token in
// sessionStorage (cleared when the browser tab closes).
const TOKEN_KEY = 'saathibol.portal.token'
const USER_KEY = 'saathibol.portal.user'

export function loadPortalSession() {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY)
    const user = JSON.parse(sessionStorage.getItem(USER_KEY) || 'null')
    return token && user ? { token, user } : null
  } catch {
    return null
  }
}

export async function loginPortal(username, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Invalid username or password')
  sessionStorage.setItem(TOKEN_KEY, data.token)
  sessionStorage.setItem(USER_KEY, JSON.stringify(data.user))
  return { token: data.token, user: data.user }
}

export async function verifyPortalSession() {
  const current = loadPortalSession()
  if (!current) return null
  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${current.token}` },
      cache: 'no-store',
    })
    if (!res.ok) {
      clearPortalSession()
      return null
    }
    const data = await res.json()
    return { token: current.token, user: data.user }
  } catch {
    // Offline: keep existing verified tab session so the doctor/ANM can still review cached cases.
    return current
  }
}

export async function logoutPortal() {
  const current = loadPortalSession()
  clearPortalSession()
  if (!current) return
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${current.token}` },
    })
  } catch { /* ignore offline */ }
}

export function clearPortalSession() {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(USER_KEY)
}
