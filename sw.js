// Service worker : l'application s'installe sur le téléphone et marche sans réseau.
const CACHE = 'doumouni-v102';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/account.js',
  'src/app.js',
  'src/data.js',
  'src/diet.js',
  'src/dish.js',
  'src/extras.js',
  'src/feed.js',
  'src/fridge.js',
  'src/i18n-en.js',
  'src/i18n-es.js',
  'src/i18n.js',
  'src/inbox.js',
  'src/help.js',
  'src/shopping.js',
  'src/icons.js',
  'src/settings.js',
  'src/social.js',
  'src/settingsView.js',
  'src/convert.js',
  'src/legal.js',
  'src/illus.js',
  'src/photos.js',
  'src/publish.js',
  'src/rules.js',
  'src/sha256.js',
  'src/store.js',
  'src/support.js',
  'src/tokens.js',
  'src/ui.js',
  'src/wallet.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Copie gardée d'abord (démarrage instantané), mise à jour en arrière-plan pour la prochaine ouverture.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request)
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => hit || cache.match('index.html'));
      return hit || net;
    }),
  );
});
