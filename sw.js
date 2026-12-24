const CACHE = 'raisoni-nexus-v7';
const SHELL = ['/', '/index.html?v=20261224', '/index.html', '/assets/css/nexus.css?v=20261224', '/assets/js/theme-init.js', '/assets/js/nx.js?v=20261224', '/assets/icons/sprite.svg', '/manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin || u.pathname.startsWith('/admin')) return; // never cache admin or cross-origin (Supabase, signed URLs)
  if (r.mode === 'navigate') { // HTML: network first so deploys show up immediately; cache is only an offline fallback
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('/index.html'))));
    return;
  }
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r)));
});
