const CACHE = 'timesup-v58';
const ASSETS = ['./', 'index.html', 'style.css?v=58', 'app.js?v=58', 'words.js?v=58', 'slot.js?v=58', 'slot.css?v=58', 'config.js?v=58', 'changelog.js?v=58', 'manifest.webmanifest', 'icon.svg', 'legal.js', 'fonts/fonts.css', 'fonts/gabarito-latin.woff2', 'fonts/gabarito-latin-ext.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Network first (fresh updates), cache fallback (offline)
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
