/* Service worker de Verso : rendre l'app installable et garder ses fichiers de base. Il ne répond QUE pour les fichiers de sa
   liste (posée à la construction par vite.config.js) et pour l'ouverture d'une page de l'app. Supabase, Deezer, /api/ et tout
   le reste passent par le réseau sans qu'il y touche : jamais de donnée ni de session périmée. */
const FICHIERS = /*FICHIERS*/ [];
const CACHE = 'verso-' + /*VERSION*/ 'dev';

const gardee = chemin => caches.open(CACHE).then(c => c.match(chemin, { ignoreVary: true }));

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      // la page est redemandée au serveur ; les fichiers au nom unique peuvent venir du cache du navigateur
      .then(c => c.addAll(FICHIERS.map(f => new Request(f, f === '/' ? { cache: 'reload' } : {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(noms => Promise.all(noms.filter(n => n.startsWith('verso-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const { method, mode, url } = e.request;
  const { origin, pathname } = new URL(url);
  if (method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;
  // ouvrir une page : le réseau d'abord, une mise en ligne se voit tout de suite ; hors ligne, la page gardée
  if (mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await gardee('/')) || Response.error()));
  else if (FICHIERS.includes(pathname)) e.respondWith(gardee(pathname).then(r => r || fetch(e.request)));
});
