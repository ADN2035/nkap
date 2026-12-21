/* Service worker : l'application s'ouvre même hors connexion.
   Réseau d'abord (toujours la dernière version), cache en secours. Les appels Google ne sont jamais mis en cache.
   Changer CACHE à chaque version publiée. */

const CACHE = 'nkap-v4';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/main.js',
  './js/config.js',
  './js/lib/crypto.js',
  './js/lib/dom.js',
  './js/lib/format.js',
  './js/lib/i18n.js',
  './js/lib/idb.js',
  './js/lib/pdf.js',
  './js/data/drive.js',
  './js/data/ledger.js',
  './js/data/model.js',
  './js/data/vault.js',
  './js/logic/advisor.js',
  './js/logic/budget.js',
  './js/logic/nudges.js',
  './js/logic/parser.js',
  './js/logic/statement.js',
  './js/ui/common.js',
  './js/ui/editors.js',
  './js/ui/forms.js',
  './js/ui/history.js',
  './js/ui/importer.js',
  './js/ui/jars.js',
  './js/ui/nav.js',
  './js/ui/onboarding.js',
  './js/ui/pots.js',
  './js/ui/settings.js',
  './js/ui/shell.js',
  './js/ui/today.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    // « no-cache » : on redemande toujours au serveur s'il y a plus récent (pas de vieux module gardé par le navigateur).
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
