/**
 * AuraCast Controller Offline Service Worker
 */

const CACHE_NAME = 'auracast-controller-v1';
const ASSETS_TO_CACHE = [
  '/controller',
  '/apps/controller/index.html',
  '/apps/controller/controller.css',
  '/apps/controller/controller.js',
  '/apps/controller/manifest.json',
  '/shared/protocol/protocol.js',
  '/shared/gestures/recognizer.js',
  '/shared/types/types.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Ignore non-GET and websocket connections
  if (event.request.method !== 'GET' || event.request.url.includes('/ws')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).catch(() => cached);
    })
  );
});
