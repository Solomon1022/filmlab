/* FILMLAB service worker: same-origin cache, network-first with offline fallback. */
const CACHE = 'filmlab-v1';
const CORE = ['./', './index.html', './css/style.css', './css/editor-enhance.css', './css/instagram.css', './js/data.js', './js/util.js', './js/i18n.js', './js/library.js', './js/booth.js', './js/editor.js', './js/instagram.js', './js/export.js', './js/main.js', './js/pwa.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(()=>{})); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const u = new URL(req.url);
  if(u.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => { if(res && res.ok) caches.open(CACHE).then(c => c.put(req, res.clone())).catch(()=>{}); return res; }).catch(async () => (await caches.match(req, {ignoreSearch:true})) || (req.mode === 'navigate' ? await caches.match('./index.html') : Response.error())));
});
