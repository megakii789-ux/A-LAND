const CACHE_NAME = 'qingyu-island-offline-v2';
const LEGACY_CACHE_NAMES = ['sunny-island-offline-v1'];
const PRECACHE_URLS = ['/', '/index.html'];
const NETWORK_FIRST_PATHS = new Set(['/version.json', '/audio/tts/manifest.json']);

function offlineUnavailableResponse() {
  return new Response('Offline resource unavailable', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        const obsoleteKeys = new Set([
          ...LEGACY_CACHE_NAMES,
          ...keys.filter((key) => key !== CACHE_NAME),
        ]);
        return Promise.all(
          Array.from(obsoleteKeys)
            .filter((key) => key !== CACHE_NAME && keys.includes(key))
            .map((key) => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!request || request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  const isNetworkFirstJson = NETWORK_FIRST_PATHS.has(url.pathname);
  if (request.mode === 'navigate' || isNetworkFirstJson) {
    event.respondWith(
      fetch(request, isNetworkFirstJson ? { cache: 'no-store' } : undefined)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cachedExact = await caches.match(request);
          if (cachedExact) return cachedExact;
          if (isNetworkFirstJson) {
            return offlineUnavailableResponse();
          }
          const cachedIndex = await caches.match('/index.html');
          if (cachedIndex) return cachedIndex;
          const cachedRoot = await caches.match('/');
          if (cachedRoot) return cachedRoot;
          return Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || offlineUnavailableResponse()));
    })
  );
});
