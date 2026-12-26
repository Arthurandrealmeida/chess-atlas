const { version, files } = self.atlas
const assets = new Set(files)

async function install() {
  const cache = await caches.open(version)
  await cache.addAll(files)
  await self.skipWaiting()
}

async function activate() {
  // An open tab may still request a lazy module from the previous build.
  const previous = (await caches.keys())
    .filter((key) => key.startsWith('atlas-') && key !== version)
    .sort()
  await Promise.all(previous.slice(0, -1).map((key) => caches.delete(key)))
  await self.clients.claim()
}

async function serve(request, path) {
  const cached = assets.has(path)
    ? await (await caches.open(version)).match(path)
    : await caches.match(path)
  return cached ?? fetch(request)
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(activate()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || request.method !== 'GET') return
  const path = request.mode === 'navigate' ? '/index.html' : url.pathname
  if (assets.has(path) || path.startsWith('/assets/')) event.respondWith(serve(request, path))
})
