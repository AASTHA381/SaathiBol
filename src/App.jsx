import { useEffect, useState } from 'react'
import { useCases, useHeadphones, useOnline, useSettings, useSync } from './hooks/useDevice.js'
import { seedDemoCases } from './lib/storage.js'
import Dashboard from './pages/Dashboard.jsx'
import Visit from './pages/Visit.jsx'

const route = () => (window.location.hash === '#/anm' ? 'anm' : 'visit')

export default function App() {
  const [page, setPage] = useState(route)
  const [settings, setSettings] = useSettings()
  const online = useOnline()
  const cases = useCases()
  const sync = useSync(cases, online)
  const headphones = useHeadphones(settings.privateMode)

  useEffect(() => {
    seedDemoCases()
    const on = () => setPage(route())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = (p) => {
    window.location.hash = p === 'anm' ? '#/anm' : '#/'
  }

  return (
    <div className="app">
      <div className="chrome">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>🗣️</span>
          <div>
            <strong>साथी बोल</strong>
            <small>Saathi Bol</small>
          </div>
        </div>
        <span className={`net ${online ? 'on' : 'off'}`}>{online ? '● Online' : '● Offline'}</span>
      </header>

      <nav className="tabs">
        <button className={page === 'visit' ? 'sel' : ''} onClick={() => go('visit')}>🎙️ विज़िट <small>Visit</small></button>
        <button className={page === 'anm' ? 'sel' : ''} onClick={() => go('anm')}>
          📋 ANM <small>Dashboard</small>
          {cases.filter((c) => c.level === 'urgent').length > 0 && <span className="dot-urgent">{cases.filter((c) => c.level === 'urgent').length}</span>}
        </button>
      </nav>
      </div>

      {page === 'visit' ? (
        <Visit settings={settings} setSettings={setSettings} headphones={headphones} online={online} cases={cases} goDashboard={() => go('anm')} />
      ) : (
        <Dashboard cases={cases} online={online} sync={sync} privateMode={settings.privateMode} />
      )}
    </div>
  )
}
