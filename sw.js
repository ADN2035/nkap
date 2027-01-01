/* Service worker : l'application s'ouvre tout de suite, même hors connexion ou sur un réseau faible.
   En ligne, les fichiers viennent du téléphone. Chaque publication change EDITION (.github/workflows/pages.yml) :
   la nouvelle version se télécharge en entier, en arrière-plan, puis prend la place de l'ancienne quand
   l'application passe à l'arrière-plan ou se ferme (js/main.js). Jamais un mélange de deux versions.
   En local, EDITION reste « locale » : réseau d'abord, pour voir tout de suite ses modifications.
   Le budget n'est pas ici : il est dans IndexedDB, auquel ce fichier ne touche jamais. */

const EDITION = 'locale'; // remplacé à la publication
// D'autres applications partagent la même adresse (adn2035.github.io) : ne toucher qu'aux caches « nkap- ».
const PREFIX = 'nkap-';
const CACHE = PREFIX + EDITION;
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
  './js/lib/back.js',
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

const PATHS = new Set(ASSETS.map((a) => new URL(a, self.registration.scope).pathname));

self.addEventListener('install', (event) => {
  // Tout ou rien : si un fichier manque, l'ancienne version reste. « ?e= » évite une copie dépassée du serveur.
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        ASSETS.map(async (a) => {
          const response = await fetch(`${a}?e=${EDITION}`, { cache: 'reload' });
          if (!response.ok) throw new Error(`${a} : ${response.status}`);
          await cache.put(a, response);
        })
      )
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function fromCache(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreSearch: true })) || (request.mode === 'navigate' ? cache.match('./index.html') : undefined);
}

async function fromNetwork(request) {
  // « no-cache » : on redemande toujours au serveur s'il y a plus récent.
  const response = await fetch(request, { cache: 'no-cache' });
  if (response.ok && EDITION === 'locale') {
    const copy = response.clone();
    caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (EDITION !== 'locale' && PATHS.has(url.pathname)) {
    event.respondWith(fromCache(request).then((r) => r || fromNetwork(request)));
  } else {
    event.respondWith(fromNetwork(request).catch(async (e) => {
      const kept = await fromCache(request);
      if (kept) return kept;
      throw e;
    }));
  }
});
