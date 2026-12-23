/* Basecamp service worker: the app opens without a network.
   - the page, manifest and icons: network first (a new version shows as soon as you are online), cached copy offline.
   - fonts and showcase pictures: from the cache once seen (they never change).
   - Supabase sign-in and data: never cached (the page keeps its own copy of your documents). */
const VERSION = 'basecamp-__VERSION__';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('basecamp-') && k !== VERSION && k !== 'basecamp-media').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const media = /\/storage\/v1\/object\/public\/showcase\//.test(u.pathname);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || media) {
    if (r.headers.has('range')) return; // videos stream from the network
    e.respondWith(
      caches.open('basecamp-media').then(c =>
        c.match(r).then(hit => hit || fetch(r).then(res => {
          if (res.ok || res.type === 'opaque') c.put(r, res.clone());
          return res;
        }))
      )
    );
    return;
  }
  if (u.origin !== self.location.origin) return;
  /* the public mountain and download pages are not the app: never keep them in its place */
  if (r.mode === 'navigate' && /\/(m|download)\/(index\.html)?$/.test(u.pathname)) return;
  e.respondWith(
    fetch(r)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(r.mode === 'navigate' ? './' : r, copy));
        }
        return res;
      })
      .catch(() => caches.match(r.mode === 'navigate' ? './' : r).then(hit => hit || caches.match('./')))
  );
});
