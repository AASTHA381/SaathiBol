// Minimal offline shell: network first, fall back to the cache. Saved cases
// live in localStorage, so they never depend on the network.
const CACHE = 'saathibol-shell-v21'

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        await c.addAll(['./', './favicon.svg', './manifest.webmanifest', './audio/manifest.json'])
        // Pre-cache the recorded replies so Saathi can speak with no internet.
        try {
          const { clips } = await (await fetch('./audio/manifest.json')).json()
          await Promise.allSettled(clips.map((id) => c.add(`./audio/${id}.mp3`)))
        } catch {
          /* audio is optional; speech synthesis is the fallback */
        }
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy))
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./'))),
  )
})
