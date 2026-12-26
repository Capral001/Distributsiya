// The phone keeps the whole program and opens it from its own memory: at once, on a weak signal and with none.
// All its files are always of one version: files of two versions together would not open at all. A new version is
// downloaded whole, past the browser's own memory (GitHub lets it keep a file for 10 minutes), every file is checked by
// its sum, and only then it takes the place of the old one. Data requests to the server are never cached.
// A release: a new number here and in VER (base.js); the sums are written by testlar/run.py, never by hand.
const CACHE = 'dist-v48';
const FILES = { 'app.css': 'b649328f', 'app.js': 'd2b6c034', 'base.js': '9e8cd565', 'cash.js': '13973324', 'clients.js': 'e82f1d22', 'config.js': 'df095078', 'core.js': 'b1847045', 'equip.js': 'f1a9c084', 'icon-180.png': 'dbd1002a', 'icon-192.png': '028c9665', 'icon-512.png': 'b4cc05c1', 'icon.svg': '1c30f029', 'index.html': '61e4c77a', 'manifest.webmanifest': '2710a365', 'orders.js': 'b4bf427c', 'oylik.js': 'b0605c79', 'plan.js': '4b653007', 'promos.js': 'd9d3cca1', 'reports.js': '431a2f7f', 'returns.js': 'c803b8c8', 'routes.js': '2e8375e5', 'sanoq.js': '971e70be', 'sdimport.js': '60957258', 'settings.js': '93e8da4e', 'staff.js': '70bf5cac', 'stock.js': '100d593e', 'xlsx.js': 'f3db1135', 'xlsxread.js': 'bb4c264a' };
const NAME = CACHE + '-' + Object.values(FILES).join(''); // where this version is kept: other files, another place

const sumOf = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 4).map(x => x.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', e => e.waitUntil((async () => {
  const got = await Promise.all(Object.keys(FILES).map(async f => {
    const r = await fetch(f, { cache: 'no-store' }), b = r.ok ? await r.arrayBuffer() : null;
    if (!b || await sumOf(b) !== FILES[f]) throw new Error(f + ': ' + (b ? 'of another version' : r.status));   // the old version stays; tried again at the next opening
    return [f, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } })];
  }));
  const c = await caches.open(NAME); await Promise.all(got.map(([f, r]) => c.put(f, r)));
  // dist-v31 and older mixed the files themselves: they are replaced at once, a page open on them has all it needs
  if ((await caches.keys()).some(k => /^dist-v\d+$/.test(k))) self.skipWaiting();
})()));
// a downloaded version waits until no window works on the old one, or until the old one lets it in (see page)
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dist-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), home = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== home.origin || !u.pathname.startsWith(home.pathname)) return;
  const f = u.pathname.slice(home.pathname.length) || 'index.html';
  if (FILES[f]) e.respondWith(e.request.mode === 'navigate' ? page(e.request).catch(() => file(f)) : file(f));
});
const file = async f => { try { const r = await (await caches.open(NAME)).match(f); if (r) return r; } catch (e) { } return fetch(f); };

// Opening the app: a newer version on the site is waited for at most 3 seconds, as before; what is not in time is
// downloaded behind the open page and comes in at the next opening
let asked = false;
async function page(req) {
  const reg = self.registration;
  const wait = await Promise.race([newer(reg).catch(() => !!reg.waiting), new Promise(res => setTimeout(() => res(!!reg.waiting), 3000))]);
  if (!wait || asked) return file('index.html');
  // it comes in only when no other window works: the app is being opened, or its only window is being refreshed
  const wins = (await self.clients.matchAll({ type: 'window' })).length;
  if (wins > 1 || wins && req.cache === 'default') return file('index.html');
  reg.waiting.postMessage('go'); asked = true;
  return new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Distributsiya</title><p style="font:16px sans-serif;padding:24px">Yuklanmoqda…</p><script>
    const sw = navigator.serviceWorker, go = () => location.reload(); sw.addEventListener('controllerchange', go); setTimeout(go, 5000);
    sw.getRegistration().then(r => { if (!r || !r.waiting) go(); });</script>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
// is a whole newer version on the phone? (if the site has one, it is downloaded now)
async function newer(reg) {
  if (!reg.waiting && !reg.installing) {
    const r = await fetch('sw.js', { cache: 'no-store' }), t = r.ok ? await r.text() : '';
    if (!t || t.includes(`'${CACHE}'`) && Object.values(FILES).every(s => t.includes(s))) return !!reg.waiting;
    await reg.update();
  }
  const w = reg.installing; if (w) await new Promise(res => w.addEventListener('statechange', res));
  return !!reg.waiting;
}
