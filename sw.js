const CACHE = 'raisoni-nexus-v5';
const SHELL = ['/', '/index.html', '/assets/css/nexus.css', '/assets/js/theme-init.js', '/assets/js/nx.js', '/assets/icons/sprite.svg', '/manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin || u.pathname.startsWith('/admin')) return; // never cache admin or cross-origin (Supabase, signed URLs)
  if (r.mode === 'navigate') { // HTML: network first so deploys show up immediately; cache is only an offline fallback
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('/index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => { const net = fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; }).catch(() => hit); return hit || net; }));
});
