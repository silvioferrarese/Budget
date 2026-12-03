// Service worker: tiene l'app disponibile anche senza rete.
// Contiene SOLO i file dell'app: i dati del foglio non vengono mai messi in cache qui.
// Quando aggiorni i file dell'app, aumenta il numero di versione qui sotto.
const VERSIONE = 'budget-v4';
const FILE = ['./', './index.html', './app.js', './icons.js', './styles.css', './manrope.woff2',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSIONE).then(function (c) { return c.addAll(FILE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n !== VERSIONE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  const url = new URL(e.request.url);
  // Solo file di questo sito e solo letture: tutto il resto (incluso il foglio) va direttamente in rete
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (inCache) {
      const daRete = fetch(e.request).then(function (r) {
        if (r && r.ok && r.type === 'basic') { const copia = r.clone(); caches.open(VERSIONE).then(function (c) { c.put(e.request, copia); }); }
        return r;
      }).catch(function () { return inCache; });
      return inCache || daRete;
    })
  );
});
