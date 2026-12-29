const CACHE_VERSION = '2026-12-2';
const SHELL_CACHE = `study-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = 'study-runtime-v1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './assets/shared.css',
  './assets/home.css',
  './assets/shared.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.addAll(PRECACHE_URLS.map(function (url) {
        return new Request(url, { cache: 'reload' });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf('study-shell-') === 0 && key !== SHELL_CACHE) return caches.delete(key);
        return Promise.resolve();
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

async function cachedNavigation(request) {
  const cached = await caches.match(request, { ignoreSearch: false });
  if (cached) return cached;
  const offline = await caches.match('./offline.html');
  if (offline) return offline;
  return new Response('离线中，请联网后再试。', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === new URL('./sw.js', self.registration.scope).pathname) return;

  if (request.mode === 'navigate') {
    event.respondWith((async function () {
      try {
        const fresh = await fetch(request, { cache: 'no-cache' });
        if (fresh && fresh.ok && fresh.type === 'basic') {
          const runtime = await caches.open(RUNTIME_CACHE);
          await runtime.put(request, fresh.clone()).catch(function () {});
        }
        return fresh;
      } catch (error) {
        return cachedNavigation(request);
      }
    })());
    return;
  }

  event.respondWith((async function () {
    const cached = await caches.match(request);
    if (cached) return cached;
    const fresh = await fetch(request);
    if (fresh && fresh.ok && fresh.type === 'basic') {
      const runtime = await caches.open(RUNTIME_CACHE);
      await runtime.put(request, fresh.clone()).catch(function () {});
    }
    return fresh;
  })());
});
