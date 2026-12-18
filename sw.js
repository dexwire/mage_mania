// Mage Mania service worker: makes the game installable and playable offline (solo, against the bots).
// Bump CACHE whenever you publish a new version of the game so everyone gets the update.
var CACHE = 'mage-mania-v1';
var PAGE = './index.html';
var LOCAL = [PAGE, './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
var CDN = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
var CDN_HOSTS = ['cdnjs.cloudflare.com', 'unpkg.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // one by one, so a CDN that is down at install time doesn't stop the install
    return Promise.all(LOCAL.concat(CDN).map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && CDN_HOSTS.indexOf(url.hostname) < 0) return;      // the PeerJS matchmaking server etc.: always straight to the network
  if (req.mode === 'navigate') {                                        // the game page: newest when online, the saved copy when offline (invite links with ?join= too)
    e.respondWith(fetch(req).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(PAGE, copy); }); }
      return r;
    }).catch(function () { return caches.match(PAGE); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {                 // everything else: saved copy at once, refreshed in the background
    var net = fetch(req).then(function (r) {
      if (r && (r.ok || r.type === 'opaque')) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
