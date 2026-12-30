const cacheName = 'pulse-shell-v1'
const files = ['./','index.html','player.js','study.mjs','dsp.mjs','worklet.js',
  'engine.wasm','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png']
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)))
})
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !files.some(f => new URL(f,self.registration.scope).href === url.href)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    try {
      const response = await fetch(event.request)
      if (response.ok) await cache.put(event.request,response.clone())
      return response
    } catch {
      return await cache.match(event.request) || Response.error()
    }
  })())
})
