// Cache only the public offline notice. Identity, learning and record APIs always use network.
const CACHE = 'vereum-offline-0.11.0';
const PUBLIC_NOTICE = [
  '/offline.html',
  '/offline.css',
  '/offline.js',
  '/assets/illustrated/app-icon-192.png',
];
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PUBLIC_NOTICE.map((path) => new Request(path, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('vereum-offline-') && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  )
    return;
  if (request.mode === 'navigate')
    event.respondWith(
      fetch(request).catch(
        async () => (await caches.match('/offline.html', { cacheName: CACHE })) ?? Response.error(),
      ),
    );
  else if (PUBLIC_NOTICE.includes(url.pathname))
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname, { cacheName: CACHE })));
});
