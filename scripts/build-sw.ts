/** Writes the small service worker that lets the page open with the internet off. */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  // Windows puts a backslash between folders, and a web address never does.
  .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').replace(/^dist\//, ''))
  .filter((f) => f !== 'sw.js' && f !== 'index.html')
  .sort()
const hash = createHash('sha256')
for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(`dist/${f}`))
const version = hash.digest('hex').slice(0, 12)

writeFileSync('dist/sw.js', `const NAME = 'receipts-${version}'
const FILES = ${JSON.stringify(['./', ...files])}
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
`)
const size = files.reduce((n, f) => n + gzipSync(readFileSync(`dist/${f}`)).length, 0)
console.log(`Service worker ${version}: ${files.length + 1} files, about ${Math.round(size / 1024)} KB compressed in all.`)
