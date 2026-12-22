// الشبكة أولًا حتى يصل كل تحديث فورًا، والنسخة المحفوظة عند انقطاع الإنترنت فقط
const C = 'taameem-1', F = ['./', 'icon-192.png', 'icon.svg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('taameem-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const nav = r.mode === 'navigate';
  e.respondWith(fetch(r, nav ? {cache:'no-cache'} : {}).then(x => { if (nav && x.ok) { const c = x.clone(); e.waitUntil(caches.open(C).then(k => k.put('./', c))); } return x; }).catch(() => caches.match(nav ? './' : r).then(x => x || Response.error())));
});
