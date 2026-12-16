// Opens instantly and survives a weak signal: the app's own files come from the network when it answers
// within 3 seconds, otherwise from the copy saved on the phone. Data requests to the server are never cached.
const CACHE = 'dist-v14';
const SHELL = ['./', 'index.html', 'app.js', 'xlsx.js', 'xlsxread.js', 'sdimport.js', 'app.css', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    net.catch(() => { });
    const slow = new Promise(res => setTimeout(res, 3000));
    try { return (await Promise.race([net, slow])) || (await c.match(e.request)) || (await net); }
    catch { return (await c.match(e.request)) || Response.error(); }
  })());
});
