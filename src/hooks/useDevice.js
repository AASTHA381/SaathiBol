import { useCallback, useEffect, useRef, useState } from 'react'
import { loadCases, loadVaccines, markSynced, mergeRemoteCases, mergeRemoteVaccines, subscribeCases, subscribeVaccines } from '../lib/storage.js'
import { pullCases, pullVaccines, pushCases } from '../lib/sync.js'

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export function useCases() {
  const [cases, setCases] = useState(loadCases)
  useEffect(() => subscribeCases(setCases), [])
  return cases
}

export function useVaccines() {
  const [vaccines, setVaccines] = useState(loadVaccines)
  useEffect(() => subscribeVaccines(setVaccines), [])
  return vaccines
}

// Cases are always saved locally first. Anything not yet synced is pushed
// automatically as soon as the phone is online, and synced cases from other
// devices (e.g. an ASHA's phone -> ANM's laptop) are pulled into localStorage.
export function useSync(cases, online) {
  const [syncing, setSyncing] = useState(false)
  const busy = useRef(false)
  const pending = cases.filter((c) => !c.synced)

  const syncNow = useCallback(async () => {
    if (busy.current || !navigator.onLine) return
    busy.current = true
    setSyncing(true)
    try {
      const batch = loadCases().filter((c) => !c.synced)
      if (batch.length) markSynced(await pushCases(batch))
      const [remoteCases, remoteVax] = await Promise.all([pullCases(), pullVaccines()])
      if (remoteCases) mergeRemoteCases(remoteCases)
      if (remoteVax) mergeRemoteVaccines(remoteVax)
    } catch {
      // stays pending; retried on the next change or reconnect
    } finally {
      busy.current = false
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    if (online) syncNow()
  }, [online, pending.length, syncNow])

  return { syncing, syncNow, pending: pending.length }
}

export function useSettings() {
  const [s, setS] = useState(() => {
    try {
      return { ptt: false, privateMode: false, ...JSON.parse(localStorage.getItem('saathibol.settings') || '{}') }
    } catch {
      return { ptt: false, privateMode: false }
    }
  })
  const update = (patch) =>
    setS((prev) => {
      const next = { ...prev, ...patch }
      localStorage.setItem('saathibol.settings', JSON.stringify(next))
      return next
    })
  return [s, update]
}

// Private mode: nothing is spoken aloud until headphones are connected
// (auto-detected from output device names where the browser allows it, or
// confirmed by the ASHA with one tap).
export function useHeadphones(active) {
  const [detected, setDetected] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    if (!active || !navigator.mediaDevices?.enumerateDevices) return
    const check = async () => {
      try {
        const devs = await navigator.mediaDevices.enumerateDevices()
        setDetected(devs.some((d) => d.kind === 'audiooutput' && /head(phone|set)|airpods|earbud|earphone|buds|bluetooth/i.test(d.label)))
      } catch {
        setDetected(false)
      }
    }
    check()
    navigator.mediaDevices.addEventListener?.('devicechange', check)
    return () => navigator.mediaDevices.removeEventListener?.('devicechange', check)
  }, [active])
  useEffect(() => {
    if (!active) setConfirmed(false)
  }, [active])
  return { ok: detected || confirmed, detected, confirm: () => setConfirmed(true) }
}

// True once the service worker has cached the app, i.e. it will open with no internet.
export function useOfflineReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.ready.then(() => setReady(true)).catch(() => {})
  }, [])
  return ready
}
