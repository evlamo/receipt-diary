const NAME = 'receipts-fc4cbd35d035'
const FILES = ["./","app.webmanifest","assets/index-B1QshNj4.css","assets/index-V0-Z4_BT.js","assets/share-tech-mono-latin-400-normal-CCqdbj5z.woff2","icon-180.png","icon-192.png","icon-512.png","icon.svg","licenses.txt"]
const HOME = new URL('./', location).href
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))))
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Other pages can share this address, so only our own old copies go.
  for (const k of await caches.keys()) if (k.startsWith('receipts-') && k !== NAME) await caches.delete(k)
  await self.clients.claim()
})()))
// A new version waits here until the person reloads.
self.addEventListener('message', (e) => { if (e.data === 'take over') self.skipWaiting() })
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(NAME)
    const hit = await cache.match(url.origin + url.pathname === HOME + 'index.html' ? HOME : e.request, { ignoreSearch: true })
    return hit ?? fetch(e.request)
  })())
})
