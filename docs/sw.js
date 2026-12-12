/**
 * Offline Service Worker for converters.dev PWA.
 * Precaches the complete client-side converter suite and serves same-origin requests
 * with a stale-while-revalidate strategy so updates apply automatically while working offline.
 */

const CACHE_NAME = 'converters-dev-v2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/catalog.js',
  './js/uiHelpers.js',
  './js/dateTimeEngine.js',
  './js/dateTimeViews.js',
  './js/encodingEngine.js',
  './js/encodingViews.js',
  './js/dataFormatsEngine.js',
  './js/dataFormatsViews.js',
  './js/colorEngine.js',
  './js/colorViews.js',
  './js/unitsEngine.js',
  './js/unitsViews.js',
  './js/numbersMathEngine.js',
  './js/numbersMathViews.js',
  './js/networkingEngine.js',
  './js/networkingViews.js',
  './js/textStringsEngine.js',
  './js/textStringsViews.js',
  './js/developerCodeEngine.js',
  './js/developerCodeViews.js',
  './js/schemasApiEngine.js',
  './js/schemasApiViews.js',
  './js/cryptoTokensEngine.js',
  './js/cryptoTokensViews.js',
  './js/x509Engine.js',
  './js/markupEngine.js',
  './js/markupViews.js',
  './js/geoEngine.js',
  './js/geoViews.js',
  './js/financeEngine.js',
  './js/financeViews.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for same-origin static files
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }
      const fresh = await networkPromise;
      if (fresh) return fresh;
      return cache.match('./index.html');
    })
  );
});
