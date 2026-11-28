import { useEffect, useState } from 'react'
import { useCases, useHeadphones, useOfflineReady, useOnline, useSettings, useSync, useVaccines } from './hooks/useDevice.js'
import { loadPortalSession, logoutPortal, verifyPortalSession } from './lib/auth.js'
import { seedDemoCases } from './lib/storage.js'
import Ask from './pages/Ask.jsx'
import Dashboard from './pages/Dashboard.jsx'
import PortalLogin from './pages/PortalLogin.jsx'
import Visit from './pages/Visit.jsx'

const isPortalUrl = () =>
  window.location.pathname.startsWith('/portal') || window.location.hash === '#/portal' || window.location.hash === '#/anm'

const ashaRoute = () => (window.location.hash === '#/ask' ? 'ask' : 'visit')

export default function App() {
  const [portalMode, setPortalMode] = useState(isPortalUrl)
  const [page, setPage] = useState(ashaRoute)
  const [portalSession, setPortalSession] = useState(loadPortalSession)
  const [settings, setSettings] = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [askLang, setAskLang] = useState('hi')
  const online = useOnline()
  const offlineReady = useOfflineReady()
  const cases = useCases()
  const vaccines = useVaccines()
  const sync = useSync(cases, online)
  const headphones = useHeadphones(settings.privateMode)

  useEffect(() => {
    seedDemoCases()
    const onNav = () => {
      setPortalMode(isPortalUrl())
      setPage(ashaRoute())
    }
    window.addEventListener('hashchange', onNav)
    window.addEventListener('popstate', onNav)
    return () => {
      window.removeEventListener('hashchange', onNav)
      window.removeEventListener('popstate', onNav)
    }
  }, [])

  useEffect(() => {
    if (!portalMode) return
    verifyPortalSession().then((valid) => setPortalSession(valid))
  }, [portalMode])

  const go = (p) => {
    window.location.hash = p === 'ask' ? '#/ask' : '#/'
  }

  const handleLogout = async () => {
    await logoutPortal()
    setPortalSession(null)
  }

  // Dedicated web address (/portal) for PHC Doctors & ANM Supervisors — separate from ASHA's voice app.
  if (portalMode) {
    return (
      <div className="app portal-app">
        <div className="chrome">
          <header className="top portal-top">
            <div className="brand">
              <span className="logo" aria-hidden>🏥</span>
              <div>
                <strong>PHC / ANM Portal</strong>
                <small>{portalSession ? `${portalSession.user.name} · ${portalSession.user.role}` : 'Uttar Pradesh Surveillance'}</small>
              </div>
            </div>
            <div className="portal-top-right">
              <span className={`net ${online ? 'on' : 'off'}`}>{online ? '● Online' : '● Offline'}</span>
              {portalSession && (
                <button className="signout-btn" onClick={handleLogout}>Sign out</button>
              )}
            </div>
          </header>
        </div>

        {portalSession ? (
          <Dashboard
            cases={cases}
            vaccines={vaccines}
            online={online}
            sync={sync}
            privateMode={settings.privateMode}
            user={portalSession.user}
          />
        ) : (
          <PortalLogin onSuccess={setPortalSession} />
        )}
      </div>
    )
  }

  // ASHA field worker voice-first app (/) — strictly Visit & Ask, no doctor dashboard tab.
  return (
    <div className="app">
      <div className="chrome">
        <header className="top">
          <div className="brand">
            <span className="logo" aria-hidden>🗣️</span>
            <div>
              <strong>साथी बोल</strong>
              <small>Saathi Bol · ASHA</small>
            </div>
          </div>
          <div className="portal-top-right">
            <span className={`net ${online ? 'on' : 'off'}`}>
              {online ? '● Online' : '● Offline'}
              {offlineReady && <em> · ✓ offline-ready</em>}
            </span>
            {page === 'visit' && (
              <button className="gear-btn" onClick={() => setSettingsOpen(true)} aria-label="Open settings">
                ⚙️
              </button>
            )}
          </div>
        </header>

        <nav className="tabs">
          <button className={page === 'visit' ? 'sel' : ''} onClick={() => go('visit')}>🎙️ विज़िट <small>Visit</small></button>
          <button className={page === 'ask' ? 'sel' : ''} onClick={() => go('ask')}>💬 सवाल <small>Ask</small></button>
        </nav>
      </div>

      {page === 'visit' && (
        <Visit
          settings={settings}
          setSettings={setSettings}
          settingsOpen={settingsOpen}
          setSettingsOpen={setSettingsOpen}
          headphones={headphones}
          online={online}
          cases={cases}
          vaccines={vaccines}
          goAsk={() => go('ask')}
        />
      )}
      {page === 'ask' && <Ask lang={askLang} setLang={setAskLang} />}
    </div>
  )
}
