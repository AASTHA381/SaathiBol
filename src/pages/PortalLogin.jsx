import { useState } from 'react'
import { loginPortal } from '../lib/auth.js'

// Dedicated login screen for PHC Doctors and ANM Supervisors at /portal.
export default function PortalLogin({ onSuccess }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const session = await loginPortal(username, password)
      onSuccess(session)
    } catch (err) {
      setError(err.message || 'Invalid username or password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page portal-login-page">
      <section className="card portal-login" aria-label="Doctor and ANM portal login">
        <div className="portal-login-badge">🏥 Uttar Pradesh PHC / ANM Portal</div>
        <h1>Doctor &amp; ANM Sign In</h1>
        <p className="muted">
          Restricted clinical surveillance portal for PHC Medical Officers and ANM Supervisors. ASHA field workers use the separate voice app.
        </p>

        <form className="login-form" onSubmit={submit}>
          <label>
            <span>Username</span>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="doctor or anm"
              required
            />
          </label>
          <label>
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </label>
          {error && <div className="banner warn" role="alert">⚠️ {error}</div>}
          <button type="submit" className="primary-big" disabled={busy}>
            {busy ? 'Signing in…' : '🔐 Sign in to Portal'}
          </button>
        </form>

        <div className="demo-creds">
          <strong>Demo accounts (zero-key setup):</strong>
          <div>🩺 <code>doctor</code> / <code>phc123</code> — PHC Medical Officer (Biswan, UP)</div>
          <div>📋 <code>anm</code> / <code>saathi123</code> — ANM Supervisor (Sitapur Block, UP)</div>
        </div>
      </section>
    </main>
  )
}
