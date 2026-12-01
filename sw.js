// Service worker : le calculateur s'ouvre sans réseau (au bord du bassin) et s'installe sur l'écran d'accueil.
// Réseau d'abord, pour servir la dernière version publiée ; la copie en cache sert hors connexion, ou si le
// réseau ne répond pas en 4 s. Changer CACHE à chaque changement de la liste des fichiers.
var CACHE = 'piscine-1';
var FICHIERS = [
  './', 'index.html', 'mode.js', 'calculs.js', 'page.js', 'socle-shadcn.css', 'manifest.webmanifest',
  'polices/inter-latin-wght-normal.woff2', 'polices/inter-latin-ext-wght-normal.woff2',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-masquable-512.png', 'icones/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FICHIERS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function depuisCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (r) {
    return r || (req.mode === 'navigate' ? caches.match('index.html') : undefined);
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(new Promise(function (resolve) {
    var fini = false;
    var finir = function (r) { if (!fini && r) { fini = true; resolve(r); } };
    var minuteur = setTimeout(function () { depuisCache(req).then(finir); }, 4000);
    fetch(req).then(function (rep) {
      if (rep.ok) {
        var copie = rep.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copie); });
      }
      clearTimeout(minuteur);
      finir(rep);
    }).catch(function () {
      clearTimeout(minuteur);
      depuisCache(req).then(function (r) { finir(r || Response.error()); });
    });
  }));
});
