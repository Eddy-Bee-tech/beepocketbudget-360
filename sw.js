/* BeePocketBudget 3.6.0 — offline cache hardening */
const CACHE = 'beepocketbudget-public-v3-6-0-offline-r1';
const ASSETS = [
  './', './index.html', './app.js', './learning.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './learning-assets/screens/dashboard.webp',
  './learning-assets/screens/income-form.webp',
  './learning-assets/screens/expense-form.webp',
  './learning-assets/screens/history.webp',
  './learning-assets/screens/calendar.webp',
  './learning-assets/screens/report-select.webp',
  './learning-assets/screens/report-summary.webp',
  './learning-assets/screens/backup.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('beepocketbudget-public-') && key !== CACHE)
            .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML: try the latest page first; use the installed copy when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
        }
        return response;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // App resources: serve cached files immediately, refresh cache when online.
  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      });
      return cached || network.catch(() => caches.match('./index.html'));
    })
  );
});
