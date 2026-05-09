/// <reference lib="webworker" />
// Custom Workbox service worker (injectManifest mode).
// App shell: precache hashed assets, NetworkFirst for navigations with offline.html fallback,
// SWR for hashed JS/CSS, CacheFirst for fonts and images.

import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.navigationPreload?.enable?.() ?? Promise.resolve());
});

const offlineFallback = `${self.registration.scope}offline.html`;

// HTML navigation — NetworkFirst with 3s timeout, fallback to offline.html.
registerRoute(
  new NavigationRoute(
    new NetworkFirst({
      cacheName: 'pages',
      networkTimeoutSeconds: 3,
      plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
    }),
  ),
);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.mode === 'navigate' && req.destination === 'document') {
    event.respondWith(
      (async () => {
        try {
          const preload = await (event as FetchEvent).preloadResponse;
          if (preload) return preload;
          return await fetch(req);
        } catch {
          const cache = await caches.open('pages');
          return (
            (await cache.match(req)) ||
            (await caches.match(offlineFallback)) ||
            Response.error()
          );
        }
      })(),
    );
  }
});

// Hashed JS/CSS — StaleWhileRevalidate.
registerRoute(
  ({ request }) => request.destination === 'script' || request.destination === 'style',
  new StaleWhileRevalidate({
    cacheName: 'static-resources',
    plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
  }),
);

// Images — CacheFirst, 30 days, 60 entries.
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  }),
);

// Fonts (Google Fonts CDN + same-origin) — CacheFirst, 1 year.
registerRoute(
  ({ url, request }) =>
    request.destination === 'font' ||
    url.origin === 'https://fonts.gstatic.com' ||
    url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'fonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 365 * 24 * 60 * 60 }),
    ],
  }),
);

// Consent-gated skipWaiting — only when the app explicitly asks.
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | undefined)?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
