import { useEffect, useState } from 'react'
import { useCases, useHeadphones, useOfflineReady, useOnline, useSettings, useSync, useVaccines } from './hooks/useDevice.js'
import { seedDemoCases } from './lib/storage.js'
import Ask from './pages/Ask.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Visit from './pages/Visit.jsx'

const route = () => (window.location.hash === '#/anm' ? 'anm' : window.location.hash === '#/ask' ? 'ask' : 'visit')

export default function App() {
  const [page, setPage] = useState(route)
  const [settings, setSettings] = useSettings()
  const [askLang, setAskLang] = useState('hi')
  const online = useOnline()
  const offlineReady = useOfflineReady()
  const cases = useCases()
  const vaccines = useVaccines()
  const sync = useSync(cases, online)
  const headphones = useHeadphones(settings.privateMode)

  useEffect(() => {
    seedDemoCases()
    const on = () => setPage(route())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = (p) => {
    window.location.hash = p === 'anm' ? '#/anm' : p === 'ask' ? '#/ask' : '#/'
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
        <span className={`net ${online ? 'on' : 'off'}`}>
          {online ? '● Online' : '● Offline'}
          {offlineReady && <em> · ✓ offline-ready</em>}
        </span>
      </header>

      <nav className="tabs">
        <button className={page === 'visit' ? 'sel' : ''} onClick={() => go('visit')}>🎙️ विज़िट <small>Visit</small></button>
        <button className={page === 'ask' ? 'sel' : ''} onClick={() => go('ask')}>💬 सवाल <small>Ask</small></button>
        <button className={page === 'anm' ? 'sel' : ''} onClick={() => go('anm')}>
          📋 ANM <small>Dashboard</small>
          {cases.filter((c) => c.level === 'urgent').length > 0 && <span className="dot-urgent">{cases.filter((c) => c.level === 'urgent').length}</span>}
        </button>
      </nav>
      </div>

      {page === 'visit' && <Visit settings={settings} setSettings={setSettings} headphones={headphones} online={online} cases={cases} vaccines={vaccines} goDashboard={() => go('anm')} />}
      {page === 'ask' && <Ask lang={askLang} setLang={setAskLang} />}
      {page === 'anm' && <Dashboard cases={cases} vaccines={vaccines} online={online} sync={sync} privateMode={settings.privateMode} />}
    </div>
  )
}
