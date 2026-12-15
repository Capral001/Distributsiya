import CFG from './config.js';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grp = n => String(Math.abs(Math.round(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fm = n => ((+n || 0) < -0.5 ? '−' : '') + grp(n);
const fmi = n => ((+n || 0) < -0.5 ? '-' : '') + grp(n);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s ]/g, '').replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : 0; };
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => ymd(new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n));
const dFull = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '';
const hm = t => { if (!t) return ''; const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const tm = t => t ? dFull(ymd(new Date(t))) + ' ' + hm(t) : '';
const ago = t => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'hozir' : m < 60 ? `${m} daqiqa oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : tm(t); };
const fmDist = d => d == null ? '' : d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`;
const dayRange = d => { const n = new Date(d + 'T00:00:00+05:00'); return [n.toISOString(), new Date(+n + 864e5).toISOString()]; };
const opts = (arr, sel, empty) => (empty != null ? `<option value="">${esc(empty)}</option>` : '') + arr.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

const RL = { rahbar: 'Rahbar', operator: 'Operator', agent: 'Agent', driver: 'Dostavshik' };
const VR = ['Buyurtma oldim', 'Buyurtma bermadi', "Do'kon yopiq", 'Qarz undirildi', 'Boshqa'];
const DIST = ['Bektemir', 'Chilonzor', 'Mirobod', "Mirzo Ulug'bek", 'Olmazor', 'Sergeli', 'Shayxontohur', 'Uchtepa', 'Yakkasaroy', 'Yangihayot', 'Yashnobod', 'Yunusobod', 'Toshkent viloyati'];
const DEPOT = [41.2995, 69.2401];
const PM = { cash: 'Naqd', transfer: "O'tkazma", click: 'Click / Payme' };
const EXP = ["Yoqilg'i", 'Ish haqi', 'Ijara', "Mashina ta'miri", 'Kommunal', 'Soliq', 'Yuk tushirish', 'Boshqa'];
const MON = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const monthName = m => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
const shiftMonth = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
// this month and the 12 before it; with ahead, next month too (to plan it); the chosen month is always listed
const monthOpts = (sel, ahead = false) => { const c = today().slice(0, 7), l = Array.from({ length: 13 }, (x, i) => shiftMonth(c, -i)); if (ahead) l.unshift(shiftMonth(c, 1)); if (!l.includes(sel)) l.push(sel); return opts(l.sort().reverse().map(m => [m, monthName(m)]), sel); };
const monthSel = (ahead = false) => `<label class="fld"><span>Oy</span><select id="k_m">${monthOpts(S.month, ahead)}</select></label>`;
const dim = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const weekIx = d => d <= 7 ? 0 : d <= 14 ? 1 : d <= 21 ? 2 : 3; // day of month -> week 0..3
const WW = [.22, .27, .30, .21]; // how a month's plan is spread over its weeks
// how a share of the plan compares with the share of the month gone by
function rate(r, m) {
  if (r >= 1) return ['ok', 'Bajarildi'];
  if (m === today().slice(0, 7)) { const t = +today().slice(8, 10) / dim(m); return r >= t * .95 ? ['ok', "Sur'atda"] : r >= t * .8 ? ['warn', 'Biroz orqada'] : ['bad', 'Orqada']; }
  if (m > today().slice(0, 7)) return ['warn', 'Boshlanmagan'];
  return r >= .85 ? ['warn', 'Yaqin'] : ['bad', 'Orqada'];
}
const NAV = {
  rahbar: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['marshrut', 'Marshrutlar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['kassa', 'Kassa'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar'], ['sozlama', 'Sozlamalar']],
  operator: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['marshrut', 'Marshrutlar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['kassa', 'Kassa'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar']],
  agent: [['buyurtma', 'Buyurtmalarim'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlarim'], ['natija', 'Natijam']],
  driver: [['yetkazish', 'Yetkazish'], ['hisob', 'Kassam'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlar']],
};

const DEV = new URLSearchParams(location.search).has('dev');
let sb = null;
const S = { uid: null, me: null, role: null, view: null, pos: null, month: today().slice(0, 7), urls: new Map(), maps: [], ck: null, ph: null, od: null, dl: null, sel: new Set(), onClose: null, dev: { gps: 'near', cam: 'test' },
  f: { v: { date: today(), st: '', q: '' }, c: { q: '', dist: '', map: false }, o: { r: 'today', from: today(), to: today(), st: '', ag: '', dr: '', q: '' }, a: { date: today() }, d: { tab: 'act', map: false }, r: { dr: '' } } };
const D = { staff: [], products: [], clients: [], settings: {}, visits: [], locs: [], orders: [], debt: new Map(), lastOrd: new Map(),
  pays: [], exps: [], hands: [], cash: new Map(), stock: new Map(), receipts: [], costs: new Map(), plan: null, prevPlan: null, target: 0, rep: null, routes: [], closed: new Set(), arch: null, tg: new Map() };
const NOREP = { sales: 0, n: 0, gross: null, exp: null, days: {}, prod: {}, ag: {}, ap: {}, pay: { cash: 0, transfer: 0, click: 0 }, paydays: {} };
D.rep = NOREP;
const M = { staff: new Map(), clients: new Map(), products: new Map() };
const main = $('#main'), nav = $('#nav'), sheet = $('#sheet'), sbox = $('#sbox');

const isBoss = () => S.role === 'rahbar' || S.role === 'operator';
const sName = id => M.staff.get(id)?.name || '—';
const cName = id => M.clients.get(id)?.name || '—';
const hasLL = c => !!c && Number.isFinite(+c.lat) && Number.isFinite(+c.lng) && c.lat != null && c.lng != null;
const depot = () => hasLL({ lat: D.settings.depot_lat, lng: D.settings.depot_lng }) ? [D.settings.depot_lat, D.settings.depot_lng] : DEPOT;
const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const distM = (p, c) => Math.round(km([p.lat, p.lng], [+c.lat, +c.lng]) * 1000);
const radius = () => D.settings.checkin_radius || 30;
/* "41.31, 69.27", a Yandex link (lng,lat) or a Google link (lat,lng) -> [lat,lng]; null if empty, undefined if not readable */
function parseLoc(s) { s = String(s || '').trim(); if (!s) return null; try { s = decodeURIComponent(s); } catch (e) { } const m = s.match(/(-?\d{1,3}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/); if (!m) return undefined; let a = +m[1], b = +m[2]; if (a > 50 && b < 50) [a, b] = [b, a]; return a >= 37 && a <= 46 && b >= 55 && b <= 74 ? [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6] : undefined; }
const ymap = p => `https://yandex.uz/maps/?pt=${p[1]},${p[0]}&z=17&l=map`;

/* ---------- talking to the server ---------- */
function errText(e) {
  const m = e?.message || String(e || '');
  if (/Invalid login/i.test(m)) return "Login yoki parol noto'g'ri";
  if (/banned/i.test(m)) return "Akkauntingiz o'chirilgan. Rahbarga murojaat qiling.";
  if (/row-level security|permission denied/i.test(m)) return "Bu amalga ruxsatingiz yo'q";
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return "Internet aloqasi yo'q. Qayta urinib ko'ring.";
  return m;
}
async function q(p) { const { data, error } = await p; if (error) throw new Error(errText(error)); return data; }
/* the server returns at most 1000 rows a request: read page by page */
async function all(mk) { const out = []; for (let i = 0; ; i += 1000) { const d = await q(mk().range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } }
async function fn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (e) { } throw new Error(errText({ message: m })); }
  return data;
}

/* ---------- toasts, confirm, sheets ---------- */
function toast(t, err) { const d = document.createElement('div'); if (err) d.className = 'e'; d.innerHTML = `<span>${esc(t)}</span><button aria-label="Yopish">×</button>`; d.querySelector('button').onclick = () => d.remove(); $('#toast').append(d); setTimeout(() => d.remove(), err ? 7000 : 3500); }
function ask(t) { return new Promise(res => { $('#askT').textContent = t; $('#ask').hidden = false; const done = v => { $('#ask').hidden = true; res(v); }; $('#askY').onclick = () => done(true); $('#askN').onclick = () => done(false); }); }
function openSheet(html) { sbox.innerHTML = html; sheet.hidden = false; document.body.classList.add('lock'); }
function closeSheet() { const f = S.onClose; S.onClose = null; f?.(); sheet.hidden = true; sbox.innerHTML = ''; document.body.classList.remove('lock'); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
const shHead = t => `<div class="sh-h"><h2>${esc(t)}</h2><button class="x" data-a="close" aria-label="Yopish">×</button></div>`;
async function busy(btn, f) { if (btn) btn.disabled = true; try { return await f(); } catch (e) { toast(errText(e), 1); } finally { if (btn) btn.disabled = false; } }

/* ---------- GPS: real, or simulated in test mode ---------- */
function simPos() {
  const c = (S.ck?.cid && M.clients.get(S.ck.cid)) || (S.dl && M.clients.get(D.orders.find(o => o.id === S.dl.id)?.client_id)) || D.clients.find(hasLL);
  const b = c ? [+c.lat, +c.lng] : DEPOT, off = S.dev.gps === 'far' ? 0.0036 : 0.00009;
  return { lat: b[0] + off, lng: b[1] + off * 0.6, acc: S.dev.gps === 'weak' ? 120 : 14, at: Date.now() };
}
const geoErr = e => e?.code === 1 ? "Joylashuvga ruxsat berilmagan. Brauzer sozlamasida bu saytga joylashuvni ruxsat bering." : e?.code === 3 ? 'GPS javob bermayapti. Ochiqroq joyga chiqing.' : "Joylashuvni aniqlab bo'lmadi. Telefonda GPS'ni yoqing.";
const geo = {
  watch(ok, bad) {
    if (DEV && S.dev.gps !== 'real') { const tick = () => ok(simPos()); tick(); return { sim: setInterval(tick, 1500) }; }
    if (!navigator.geolocation) { bad({ code: 2 }); return null; }
    return { id: navigator.geolocation.watchPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, at: p.timestamp }), bad, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }) };
  },
  clear(h) { if (!h) return; if (h.sim) clearInterval(h.sim); else navigator.geolocation.clearWatch(h.id); },
};

/* agents and drivers report where they are while the app is open: on every 30 m move (at most once a minute) and every 5 minutes */
const track = {
  h: null, last: null, sentAt: 0,
  start() { this.stop(); this.h = geo.watch(p => this.on(p), e => this.show('bad', geoErr(e).split('.')[0])); },
  stop() { geo.clear(this.h); this.h = null; },
  async on(p) {
    S.pos = p; this.show(p.acc <= 100 ? 'on' : 'bad', p.acc <= 100 ? 'GPS yoqilgan' : `GPS ±${Math.round(p.acc)} m`);
    if (p.acc > 100) return;
    const now = Date.now(), moved = this.last ? km([this.last.lat, this.last.lng], [p.lat, p.lng]) * 1000 : Infinity;
    if (this.last && !(moved >= 30 && now - this.sentAt >= 60e3) && now - this.sentAt < 300e3) return;
    const prev = [this.last, this.sentAt]; this.last = p; this.sentAt = now;
    try { await q(sb.from('locations').insert({ lat: p.lat, lng: p.lng, accuracy: Math.round(p.acc) })); } catch (e) { [this.last, this.sentAt] = prev; }
  },
  show(cls, t) { const el = $('#gps'); el.hidden = false; el.className = 'gpsdot ' + cls; el.lastChild.textContent = t; },
};

/* ---------- camera: live only, there is no way to pick a saved picture ---------- */
const cam = {
  stream: null, fake: null,
  async open(video) {
    this.close();
    if (DEV && S.dev.cam === 'test') { this.stream = this.testStream(); }
    else {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Bu brauzerda kamera ishlamaydi. Chrome yoki Safari'da oching.");
      try { this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
      catch (e) { throw new Error(e.name === 'NotAllowedError' ? "Kameraga ruxsat berilmagan. Brauzer sozlamasida bu saytga kamerani ruxsat bering." : "Kamerani ochib bo'lmadi: " + e.message); }
    }
    video.srcObject = this.stream; video.muted = true; video.playsInline = true; await video.play();
  },
  close() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.fake) { clearInterval(this.fake); this.fake = null; } },
  testStream() { // test mode only: a moving picture that differs every time
    const c = document.createElement('canvas'); c.width = 960; c.height = 720; const x = c.getContext('2d'); const seed = Math.random() * 360;
    const draw = () => { const t = Date.now() / 1000; x.fillStyle = `hsl(${seed},40%,${30 + 10 * Math.sin(t)}%)`; x.fillRect(0, 0, 960, 720); for (let i = 0; i < 6; i++) { x.fillStyle = `hsl(${(seed + i * 57) % 360},70%,60%)`; x.fillRect(((i * 173 + seed * 3) % 800), ((i * 97 + seed * 5) % 600), 120 + i * 20, 90 + i * 15); } x.fillStyle = '#fff'; x.font = '600 40px sans-serif'; x.fillText('SINOV KAMERASI ' + new Date().toLocaleTimeString(), 30, 60); };
    draw(); this.fake = setInterval(draw, 200); return c.captureStream(10);
  },
};
/* 64-bit difference hash of a picture: near-identical pictures differ in only a few bits */
function dbits(src, w, h) {
  const a = document.createElement('canvas'); a.width = 72; a.height = 64; a.getContext('2d').drawImage(src, 0, 0, w, h, 0, 0, 72, 64);
  const c = document.createElement('canvas'); c.width = 9; c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(a, 0, 0, 9, 8);
  const d = x.getImageData(0, 0, 9, 8).data, L = p => d[p] * .3 + d[p + 1] * .59 + d[p + 2] * .11; let s = '';
  for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) { const p = (y * 9 + i) * 4; s += L(p) > L(p + 4) ? '1' : '0'; }
  return s;
}
function stamp(src, w0, h0, lines, max = 1280) {
  const k = Math.min(1, max / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(src, 0, 0, w0, h0, 0, 0, w, h);
  const fs = Math.max(13, Math.round(w / 34)); x.fillStyle = 'rgba(0,0,0,.62)'; x.fillRect(0, h - fs * 2.8, w, fs * 2.8);
  x.fillStyle = '#fff'; x.font = `600 ${fs}px sans-serif`; x.fillText(lines[0], fs * .6, h - fs * 1.6); x.font = `${Math.round(fs * .85)}px sans-serif`; x.fillText(lines[1], fs * .6, h - fs * .55);
  return c;
}
const toBlob = c => new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));

/* photos live in a private bucket: ask for short-lived links in batches */
async function fillPhotos() {
  const imgs = $$('img[data-ph]').filter(i => !i.src), need = [...new Set(imgs.map(i => i.dataset.ph))].filter(p => !S.urls.has(p));
  if (need.length) { const { data } = await sb.storage.from('photos').createSignedUrls(need, 3600); for (const r of data || []) if (r.signedUrl) S.urls.set(r.path, r.signedUrl); }
  for (const i of imgs) { const u = S.urls.get(i.dataset.ph); if (u) i.src = u; }
}

/* ---------- maps ---------- */
function lmap(id, pts) {
  const el = document.getElementById(id); if (!el || !window.L) { if (el) el.outerHTML = '<p class="note">Xarita yuklanmadi (internet aloqasini tekshiring).</p>'; return null; }
  const m = L.map(el).setView(depot(), 12); L.tileLayer(CFG.tiles, { maxZoom: 19, attribution: CFG.tilesAttr }).addTo(m); S.maps.push(m);
  // no animation on the first fit: leaving the page mid-animation made Leaflet throw after the map was removed
  if (pts?.length) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 16, animate: false });
  return m;
}
const pin = (ll, html, cls = '', title = '') => L.marker(ll, { title, icon: L.divIcon({ className: '', html: `<div class="pin ${cls}">${html}</div>`, iconSize: null, iconAnchor: [14, 14] }) });

/* ---------- data ---------- */
const LOAD = {
  staff: async () => { D.staff = await q(sb.from('staff').select('*').order('name')); M.staff = new Map(D.staff.map(s => [s.id, s])); },
  products: async () => { D.products = await q(sb.from('products').select('*').order('sort')); M.products = new Map(D.products.map(p => [p.id, p])); },
  // unfinished orders always; besides them, the period on screen (office), the chosen day (agent) or today's deliveries (driver)
  orders: async () => {
    const sel = '*, order_items(*)', lists = [all(() => sb.from('orders').select(sel).in('status', ACTIVE).order('date'))];
    if (isBoss()) lists.push(all(() => sb.from('orders').select(sel).gte('date', S.f.o.from).lte('date', S.f.o.to).order('date')),
      all(() => sb.from('orders').select(sel).eq('status', 'delivered').gte('delivered_at', dayRange(today())[0]).order('date'))); // for the Panel's "today" table
    else if (S.role === 'agent') lists.push(all(() => sb.from('orders').select(sel).eq('date', S.f.a.date).order('date')));
    else lists.push(all(() => sb.from('orders').select(sel).eq('status', 'delivered').gte('delivered_at', dayRange(today())[0]).order('date')));
    const m = new Map(); for (const l of await Promise.all(lists)) for (const o of l) m.set(o.id, o);
    D.orders = [...m.values()];
  },
  debts: async () => { const l = await q(sb.rpc('client_debts')); D.debt = new Map(l.map(r => [r.client_id, +r.debt])); D.lastOrd = new Map(l.map(r => [r.client_id, r.last_order])); },
  // money: the office gets the month on screen, a driver only their own payments of today
  pays: async () => {
    if (isBoss()) { const m = S.month; D.pays = await all(() => sb.from('payments').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false })); }
    else if (S.role === 'driver') D.pays = await all(() => sb.from('payments').select('*').eq('staff_id', S.me.id).eq('date', today()).order('created_at', { ascending: false }));
  },
  exps: async () => { if (!isBoss()) return; const m = S.month; D.exps = await all(() => sb.from('expenses').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false })); },
  hands: async () => {
    if (isBoss()) { const m = S.month; D.hands = await all(() => sb.from('handovers').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false })); }
    else if (S.role === 'driver') D.hands = await q(sb.from('handovers').select('*').eq('staff_id', S.me.id).order('date', { ascending: false }).limit(20));
  },
  cash: async () => { if (S.role === 'agent') return; D.cash = new Map((await q(sb.rpc('cash_on_hand'))).map(r => [r.staff_id, { got: +r.collected, gave: +r.handed }])); },
  // stock and purchase costs: office only
  stock: async () => { if (!isBoss()) return; D.stock = new Map((await q(sb.rpc('stock_levels'))).map(r => [r.product_id, { in: +r.qty_in, out: +r.qty_out, res: +r.reserved }])); },
  receipts: async () => { if (!isBoss()) return; D.receipts = await q(sb.from('receipts').select('*, receipt_items(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(100)); },
  costs: async () => { if (!isBoss()) return; D.costs = new Map((await q(sb.from('product_costs').select('*'))).map(r => [r.product_id, +r.cost])); },
  routes: async () => { if (S.role === 'agent') return; D.routes = await q(sb.from('routes').select('*').eq('date', today())); },
  // closed months are read-only; sizes and per-month counts only for the owner, and only on the Settings screen
  closed: async () => { D.closed = new Set((await q(sb.from('closed_months').select('month'))).map(r => r.month)); },
  arch: async () => { if (S.role !== 'rahbar') return; D.arch = await q(sb.rpc('archive_info')); },
  // the month's figures come from the server: an agent gets only their own, gross profit and expenses only the office
  rep: async () => { if (S.role === 'driver') return; D.rep = { ...NOREP, ...(await q(sb.rpc('month_report', { m: S.month }))) }; },
  plan: async () => {
    if (isBoss()) {
      D.plan = await q(sb.from('plans').select('*').eq('month', S.month).maybeSingle());
      D.prevPlan = await q(sb.from('plans').select('*').lt('month', S.month).order('month', { ascending: false }).limit(1).maybeSingle());
    } else if (S.role === 'agent') D.target = +(await q(sb.rpc('my_target', { m: S.month }))) || 0;
  },
  clients: async () => { D.clients = await all(() => sb.from('clients').select('*').order('name')); M.clients = new Map(D.clients.map(c => [c.id, c])); },
  settings: async () => { D.settings = (await q(sb.from('settings').select('*').eq('id', 1).maybeSingle())) || {}; },
  visits: async () => { D.visits = await all(() => sb.from('visits').select('*').eq('date', S.f.v.date).order('at', { ascending: false })); },
  tg: async () => {
    const r = isBoss() ? await q(sb.rpc('tg_status')) : await q(sb.from('tg_links').select('*').eq('staff_id', S.me.id));
    D.tg = new Map(r.map(x => [x.staff_id, x]));
  },
  locs: async () => { if (!isBoss()) return; const [a, b] = dayRange(S.f.v.date); D.locs = await all(() => sb.from('locations').select('*').gte('at', a).lt('at', b).order('at')); },
};
async function load(...keys) { await Promise.all(keys.map(k => LOAD[k]())); }
const ALL = ['staff', 'products', 'clients', 'settings', 'visits', 'locs', 'orders', 'debts', 'pays', 'exps', 'hands', 'cash', 'stock', 'receipts', 'costs', 'rep', 'plan', 'routes', 'closed', 'tg'];
const pending = new Set(); let pTimer = null;
function reloadSoon(k) { pending.add(k); clearTimeout(pTimer); pTimer = setTimeout(async () => { const ks = [...pending]; pending.clear(); try { await load(...ks); if (sheet.hidden) render(); } catch (e) { } }, 400); }
function subscribe() {
  const ch = sb.channel('live');
  for (const t of ['clients', 'staff', 'visits']) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => reloadSoon(t));
  const on = (t, ...ks) => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => ks.forEach(reloadSoon));
  on('orders', 'orders', 'debts', 'stock', 'rep'); on('order_items', 'orders', 'debts', 'stock', 'rep');
  on('payments', 'debts', 'pays', 'cash', 'rep'); on('handovers', 'hands', 'cash'); on('expenses', 'exps', 'rep'); on('plans', 'plan'); on('routes', 'routes'); on('closed_months', 'closed'); on('tg_links', 'tg');
  on('receipts', 'receipts', 'stock'); on('receipt_items', 'receipts', 'stock'); on('products', 'products', 'costs');
  if (isBoss()) ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'locations' }, p => {
    const r = p.new; if (!r) return;
    // the operator cannot see the link table itself, so a Telegram point is the sign that live sharing may have started
    if (r.source === 'telegram' && S.role === 'operator' && !tgLive(D.tg.get(r.staff_id))) reloadSoon('tg');
    const [a, b] = dayRange(S.f.v.date), t = new Date(r.at); if (t >= new Date(a) && t < new Date(b)) { D.locs.push(r); if (sheet.hidden && (S.view === 'xarita' || S.view === 'tashrif')) render(); }
  });
  ch.subscribe();
}

/* ---------- start ---------- */
async function makeClient() {
  if (DEV) { const m = await import('./dev/fake.js'); return m.createFake(); }
  if (!CFG.supabaseUrl) throw new Error("Ilova hali bazaga ulanmagan. Sinov rejimida ochish uchun manzil oxiriga ?dev=1 qo'shing.");
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  return createClient(CFG.supabaseUrl, CFG.supabaseKey);
}
async function boot() {
  if (DEV) devBar();
  try { sb = await makeClient(); } catch (e) { main.innerHTML = `<div class="login"><h1>Ulanib bo'lmadi</h1><p>${esc(e.message)}</p></div>`; return; }
  const { data } = await sb.auth.getSession();
  if (!data.session) return loginView();
  try { await start(data.session.user); } catch (e) { main.innerHTML = `<div class="login"><h1>Xatolik</h1><p>${esc(errText(e))}</p><button class="btn" data-a="logout">Chiqish</button></div>`; }
}
function loginView(msg = '') {
  nav.innerHTML = ''; $('#out').hidden = true;
  main.innerHTML = `<form class="login" id="lf"><h1>Kirish</h1>
    ${DEV ? `<p class="note">Sinov rejimi: baza shu brauzer ichida, sahifa yangilansa tozalanadi. Loginlar: <b>rahbar</b>, <b>operator</b>, <b>aziz</b> (agent), <b>bekzod</b> (dostavshik). Parol: <b>123456</b></p>` : ''}
    <label class="fld"><span>Login</span><input id="l_u" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <label class="fld"><span>Parol</span><input id="l_p" type="password" autocomplete="current-password" required></label>
    <small class="red" id="l_e">${esc(msg)}</small>
    <button class="btn pri big" type="submit">Kirish</button></form>`;
  $('#lf').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => {
    const u = $('#l_u').value.trim().toLowerCase(), email = u.includes('@') ? u : `${u}@${CFG.loginDomain}`;
    const { data, error } = await sb.auth.signInWithPassword({ email, password: $('#l_p').value });
    if (error) { $('#l_e').textContent = errText(error); return; }
    await start(data.user);
  }); };
}
async function start(user) {
  S.uid = user.id;
  const me = await q(sb.from('staff').select('*').eq('user_id', user.id).maybeSingle());
  $('#out').hidden = false; $('#out').onclick = () => A.logout();
  if (!me) return (await q(sb.rpc('has_owner'))) ? gate("Akkauntingiz hali xodimga biriktirilmagan. Rahbarga murojaat qiling.") : claimView();
  if (!me.active) return gate("Akkauntingiz o'chirilgan. Rahbarga murojaat qiling.");
  S.me = me; S.role = me.role;
  $('#who').textContent = `${me.name} · ${RL[me.role]}`;
  await load(...ALL);
  if (D.settings.company) $('#cname').textContent = D.settings.company;
  subscribe();
  if (S.role === 'agent' || S.role === 'driver') track.start();
  const want = location.hash.slice(1);
  S.view = NAV[S.role].some(([k]) => k === want) ? want : NAV[S.role][0][0];
  render();
}
const gate = t => { nav.innerHTML = ''; main.innerHTML = `<div class="login"><h1>Kirish cheklangan</h1><p>${esc(t)}</p><button class="btn" data-a="logout">Chiqish</button></div>`; };
function claimView() {
  nav.innerHTML = '';
  main.innerHTML = `<form class="login" id="cf"><h1>Birinchi sozlash</h1><p>Bu tizimga birinchi kirish. Siz <b>rahbar</b> bo'lasiz: barcha ma'lumotni ko'rasiz va xodimlarni qo'shasiz.</p>
    <label class="fld"><span>Ismingiz</span><input id="c_n" required></label><button class="btn pri big" type="submit">Rahbar sifatida boshlash</button></form>`;
  $('#cf').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await q(sb.rpc('claim_owner', { p_name: $('#c_n').value })); await start({ id: S.uid }); }); };
}

/* ---------- render ---------- */
function render() {
  for (const m of S.maps.splice(0)) { try { m.stop(); m.remove(); } catch (e) { } }
  nav.innerHTML = NAV[S.role].map(([k, t]) => `<a href="#${k}" class="${k === S.view ? 'on' : ''}"${k === S.view ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('');
  const v = VIEWS[S.view]; main.innerHTML = v.html(); v.after?.(); fillPhotos().catch(() => { });
}
// on phones a table turns into cards: each cell is labelled with its column's name
new MutationObserver(() => { for (const c of $$('.stack td:not([data-l])')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } })
  .observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { const k = location.hash.slice(1); if (S.role && NAV[S.role].some(([x]) => x === k)) { S.view = k; closeSheet(); render(); } });

const vBadge = v => v.verified ? `<span class="bdg ok">GPS ✓ ${fmDist(v.distance_m)}</span>` : `<span class="bdg bad">GPS tasdiqlanmagan${v.distance_m != null ? ' · ' + fmDist(v.distance_m) : ''}</span>`;
const visitRow = (v, who) => `<div class="vrow">${v.photo ? `<button class="thumbb" data-a="photo" data-id="${esc(v.id)}" aria-label="Rasmni kattalashtirish"><img class="thumb" data-ph="${esc(v.photo)}" alt="Tashrif rasmi"></button>` : '<span class="thumb"></span>'}
  <div><b>${esc(cName(v.client_id))}</b><div class="mut" style="font-size:14px">${hm(v.at)}${who ? ' · ' + esc(sName(v.staff_id)) : ''} · ${esc(v.kind === 'delivery' ? 'Yetkazish' : v.result || 'Tashrif')}${v.note ? ' · ' + esc(v.note) : ''}</div></div>${vBadge(v)}</div>`;

const VIEWS = {};

/* agent / driver: check in at a shop */
VIEWS.keldim = {
  html() {
    const mine = D.visits.filter(v => v.staff_id === S.me.id);
    return `<div class="vh"><h1>Keldim</h1></div>
      <button class="btn pri big" data-a="ckOpen">Do'konga keldim</button>
      <p class="mut" style="margin-top:-4px">Do'konni tanlaysiz, telefon joylashuvingizni tekshiradi (${radius()} m ichida bo'lishingiz kerak) va kamerada shu zahoti rasm olasiz.</p>
      <div class="sec"><h2>Bugungi tashriflarim</h2><p class="sub">${mine.length} ta</p>
      ${mine.length ? mine.map(v => visitRow(v)).join('') : '<p class="empty">Bugun hali tashrif yo\'q</p>'}</div>
      ${tgCard()}`;
  },
};

/* a live-camera box used by "Keldim" and by delivery: S.ph = { live, photo, lines(), onChange() } */
const gpsLine = p => p ? ` · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} ±${Math.round(p.acc)} m` : '';
function phRender() {
  const st = S.ph, el = $('#ph_cam'); if (!st || !el) return;
  if (st.photo) { el.innerHTML = `<img src="${esc(st.photo.url)}" alt="Olingan rasm"><button class="btn" data-a="phRetake">Qayta olish</button>`; return; }
  if (st.live) { el.innerHTML = `<video id="ph_v" playsinline muted></video><button class="btn pri" data-a="phShot">Rasmga olish</button>`; cam.open($('#ph_v')).catch(e => { st.live = false; phRender(); toast(e.message, 1); }); return; }
  el.innerHTML = `<button class="btn pri" data-a="phLive">Kamerani ochish</button>`;
}
async function phShot() {
  const v = $('#ph_v'), st = S.ph; if (!st || !v || !v.videoWidth) return toast('Kamera hali tayyor emas', 1);
  const w = v.videoWidth, h = v.videoHeight, bits = dbits(v, w, h), blob = await toBlob(stamp(v, w, h, st.lines()));
  cam.close(); st.live = false; st.photo = { blob, bits, url: URL.createObjectURL(blob) }; phRender(); st.onChange?.();
}
async function uploadPhoto(photo) {
  const path = `${S.me.id}/${today()}/${crypto.randomUUID()}.jpg`;
  const up = await sb.storage.from('photos').upload(path, photo.blob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw new Error('Rasm yuklanmadi: ' + errText(up.error));
  return path;
}

function ckOpen(cid = '') {
  S.ck = { cid, pos: null, q: '', h: null };
  S.ph = { live: false, photo: null, onChange: () => ckGps(), lines: () => [`${cName(S.ck?.cid)} · ${tm(Date.now())}`, `${S.me.name}${gpsLine(S.ck?.pos)}`] };
  S.ck.h = geo.watch(p => {
    const k = S.ck; if (!k) return; k.pos = p; ckGps();
    // redraw the shop list only when the position really changed, so a tap on the list is not lost
    if (!k.cid && (!k.listPos || km([k.listPos.lat, k.listPos.lng], [p.lat, p.lng]) * 1000 > 15)) { k.listPos = p; ckList(); }
  }, e => { if (S.ck) { S.ck.err = geoErr(e); ckGps(); } });
  S.onClose = () => { geo.clear(S.ck?.h); cam.close(); S.ck = null; S.ph = null; };
  ckRender();
}
function ckRender() {
  const k = S.ck, c = M.clients.get(k.cid);
  if (!c) {
    openSheet(`${shHead("Qaysi do'konga keldingiz?")}<div class="sh-b"><div id="ck_gps"></div>
      <input type="search" id="ck_q" placeholder="Do'kon nomi bo'yicha qidirish" aria-label="Qidirish" value="${esc(k.q)}"><div class="plist" id="ck_list"></div></div>`);
    ckGps(); ckList(); return;
  }
  openSheet(`${shHead('Keldim')}<div class="sh-b">
    <div class="chip"><div><b>${esc(c.name)}</b><small>${esc([c.district, c.address].filter(Boolean).join(', '))}</small></div><button class="btn sm" data-a="ckPick" data-id="">O'zgartirish</button></div>
    <div id="ck_gps"></div>
    <div class="fld"><span>Rasm — faqat kamerada shu zahoti</span><div class="cam" id="ph_cam"></div></div>
    <label class="fld"><span>Natija</span><select id="ck_res">${opts(VR.map(x => [x, x]), k.res || VR[0])}</select></label>
    <label class="fld"><span>Izoh</span><input id="ck_note" value="${esc(k.note || '')}"></label></div>
    <div class="sh-f"><span class="tot mut" id="ck_why"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" id="ck_save" data-a="ckSave" disabled>Keldim</button></div>`);
  ckGps(); phRender();
}
function gpsEval(c, k) {
  if (k.err && !k.pos) return { t: k.err, cls: 'bad' };
  const p = k.pos; if (!p) return { t: 'Joylashuv aniqlanmoqda…', cls: '' };
  if (!c) return { t: `Joylashuvingiz aniqlandi (±${Math.round(p.acc)} m)`, cls: '' };
  if (!hasLL(c)) return { t: "Bu do'konning joylashuvi belgilanmagan. Ofisga ayting: belgilangach «Keldim» ishlaydi.", cls: 'bad' };
  const d = distM(p, c), r = radius();
  if (p.acc > 50) return { d, t: `GPS aniqligi past: ±${Math.round(p.acc)} m. Ochiqroq joyga chiqing yoki biroz kuting.`, cls: 'bad' };
  return d <= r + Math.min(p.acc, 20) ? { ok: true, d, t: `Siz do'kon yonidasiz: ${fmDist(d)} (GPS ±${Math.round(p.acc)} m)`, cls: 'ok' }
    : { d, t: `Do'kondan ${fmDist(d)} uzoqdasiz. «Keldim» ${r} m ichida qabul qilinadi.`, cls: 'bad' };
}
function ckGps() {
  const k = S.ck, box = $('#ck_gps'); if (!k || !box) return;
  const g = gpsEval(M.clients.get(k.cid), k);
  box.className = 'gpsbox ' + g.cls; box.innerHTML = `<b>${g.ok ? 'Joylashuv tasdiqlandi' : g.cls === 'bad' ? 'Joylashuv mos emas' : 'GPS'}</b><span>${esc(g.t)}</span>`;
  const s = $('#ck_save'), ph = S.ph?.photo; if (s) { s.disabled = !(g.ok && ph); $('#ck_why').textContent = !g.ok || ph ? '' : 'Rasm oling'; }
}
function ckList() {
  const k = S.ck, el = $('#ck_list'); if (!k || !el) return;
  const qq = k.q.toLowerCase(); let list = D.clients.filter(c => c.active !== false && (!qq || c.name.toLowerCase().includes(qq)));
  const d = c => k.pos && hasLL(c) ? distM(k.pos, c) : Infinity;
  list = list.map(c => [c, d(c)]).sort((a, b) => a[1] - b[1] || a[0].name.localeCompare(b[0].name)).slice(0, 60);
  el.innerHTML = list.length ? list.map(([c, dd]) => `<button data-a="ckPick" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><small>${esc([c.district, c.address].filter(Boolean).join(', ') || '—')}</small></span><span class="dist ${dd <= radius() + 20 ? 'grn' : 'mut'}">${dd < Infinity ? fmDist(dd) : hasLL(c) ? '' : 'joylashuvsiz'}</span></button>`).join('')
    : '<p class="empty">Do\'kon topilmadi</p>';
}
async function ckSave(btn) {
  const k = S.ck, c = M.clients.get(k.cid), g = gpsEval(c, k), ph = S.ph?.photo;
  if (!g.ok) return toast(g.t, 1); if (!ph) return toast('Rasm oling', 1);
  await busy(btn, async () => {
    if (!k.path) k.path = await uploadPhoto(ph); // kept, so a retry after a network error does not upload twice
    await q(sb.from('visits').insert({ client_id: c.id, kind: 'visit', result: $('#ck_res').value, note: $('#ck_note').value.trim() || null, lat: k.pos.lat, lng: k.pos.lng, accuracy: Math.round(k.pos.acc), photo: k.path, phash: ph.bits }));
    closeSheet(); toast(`Tashrif saqlandi: ${c.name}`); await load('visits'); render();
  });
}

/* ---------- orders ---------- */
const ST = { new: 'Yangi', confirmed: 'Tasdiqlangan', onway: "Yo'lda", delivered: 'Yetkazildi', cancelled: 'Bekor qilingan' };
const ACTIVE = ['new', 'confirmed', 'onway'];
const badge = s => `<span class="bdg b-${esc(s)}">${esc(ST[s] || s)}</span>`;
const pShort = id => M.products.get(id)?.short || M.products.get(id)?.name || '—';
const itemsOf = o => o?.order_items || [];
const itemsLine = o => itemsOf(o).map(i => `${pShort(i.product_id)} × ${fm(i.qty)}`).join(', ');
const debtOf = cid => D.debt.get(cid) || 0;
const telA = p => p ? `<a href="tel:${esc(String(p).replace(/[^\d+]/g, ''))}">${esc(p)}</a>` : '';
const navLinks = c => hasLL(c) ? `<a href="${esc(`https://yandex.uz/maps/?rtext=~${c.lat},${c.lng}&rtt=auto`)}" target="_blank" rel="noopener">Yo'l: Yandex</a><a href="${esc(`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`)}" target="_blank" rel="noopener">Google</a>` : '<span class="mut">Joylashuvi kiritilmagan</span>';
const staffBy = r => D.staff.filter(s => s.role === r && s.active);
function setRange(r) {
  const t = today(), f = S.f.o; f.r = r;
  if (r === 'today') f.from = f.to = t;
  else if (r === 'yest') f.from = f.to = addDays(t, -1);
  else if (r === 'week') { f.from = addDays(t, -((new Date().getDay() + 6) % 7)); f.to = t; }
  else if (r === 'month') { f.from = t.slice(0, 8) + '01'; f.to = t; }
}
function ordersF() {
  const f = S.f.o, qq = f.q.trim().toLowerCase();
  return D.orders.filter(o => o.date >= f.from && o.date <= f.to
    && (!f.st || (f.st === 'active' ? ACTIVE.includes(o.status) : o.status === f.st))
    && (!f.ag || (f.ag === '-' ? !o.agent_id : o.agent_id === f.ag)) && (!f.dr || (f.dr === '-' ? !o.driver_id : o.driver_id === f.dr))
    && (!qq || [o.no, cName(o.client_id), M.clients.get(o.client_id)?.phone].join(' ').toLowerCase().includes(qq)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.no).localeCompare(String(a.no), undefined, { numeric: true }));
}
const oCard = (o, acts = '', n = null) => { const c = M.clients.get(o.client_id), dv = debtOf(o.client_id); return `<div class="card" ${acts ? 'style="cursor:default"' : `data-a="oOpen" data-id="${esc(o.id)}"`}><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : "Marshrutga kirmagan"}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span>${badge(o.status)}</div>
  <div class="m">${esc([c?.district, c?.address].filter(Boolean).join(', '))} · ${esc(o.no)}</div>${acts && c?.phone ? `<div class="m">Tel: ${telA(c.phone)}${c.contact ? ' · ' + esc(c.contact) : ''}</div>` : ''}
  <div class="m">${esc(itemsLine(o))}</div>${o.note ? `<div class="m">Izoh: ${esc(o.note)}</div>` : ''}${acts ? `<div class="links" style="margin-top:6px">${navLinks(c)}</div>` : ''}
  <div class="s"><b>${fm(o.total)} so'm</b>${dv > 0.5 ? `<small class="red">Qarz: ${fm(dv)}</small>` : o.driver_id && !acts ? `<small>${esc(sName(o.driver_id))}</small>` : ''}</div>${acts}</div>`; };

VIEWS.buyurtma = {
  html() {
    if (S.role === 'agent') {
      const l = D.orders.filter(o => o.agent_id === S.me.id && o.date === S.f.a.date), act = l.filter(o => o.status !== 'cancelled');
      return `<div class="vh"><h1>Buyurtmalarim</h1></div><button class="btn pri big" data-a="oNew">+ Yangi buyurtma</button>
        <div class="tools"><label class="fld"><span>Sana</span><input type="date" id="a_date" value="${esc(S.f.a.date)}"></label></div>
        <p class="sumline"><span>Buyurtmalar: <b>${act.length}</b></span><span>Summa: <b>${fm(sum(act, o => o.total))}</b> so'm</span><span>Yetkazildi: <b>${act.filter(o => o.status === 'delivered').length}</b></span></p>
        ${l.length ? `<div class="cards">${l.map(o => oCard(o)).join('')}</div>` : `<p class="empty">${S.f.a.date === today() ? 'Bugun' : 'Bu kunda'} buyurtma yo'q</p>`}`;
    }
    const f = S.f.o, l = ordersF(), act = l.filter(o => o.status !== 'cancelled'), shown = l.slice(0, 400);
    return `<div class="vh"><h1>Buyurtmalar</h1><button class="btn pri" data-a="oNew">+ Yangi buyurtma</button></div>${lowStock()}
      <div class="tools"><div class="seg" role="group" aria-label="Davr">${[['today', 'Bugun'], ['yest', 'Kecha'], ['week', 'Shu hafta'], ['month', 'Shu oy']].map(([k, t]) => `<button data-a="oRange" data-id="${k}" class="${f.r === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="fld"><span>Dan</span><input type="date" id="o_from" value="${esc(f.from)}"></label><label class="fld"><span>Gacha</span><input type="date" id="o_to" value="${esc(f.to)}"></label>
      <label class="fld"><span>Holat</span><select id="o_fst">${opts([['active', 'Jarayonda (yakunlanmagan)'], ...Object.entries(ST)], f.st, 'Barchasi')}</select></label>
      <label class="fld"><span>Agent</span><select id="o_fag">${opts([['-', 'Agentsiz'], ...staffBy('agent').map(s => [s.id, s.name])], f.ag, 'Barchasi')}</select></label>
      <label class="fld"><span>Dostavshik</span><select id="o_fdr">${opts([['-', 'Biriktirilmagan'], ...staffBy('driver').map(s => [s.id, s.name])], f.dr, 'Barchasi')}</select></label>
      <input type="search" id="o_q" value="${esc(f.q)}" placeholder="Mijoz, telefon yoki №" aria-label="Qidirish"></div>
      ${S.sel.size ? `<div class="bulk"><b>Tanlandi: ${S.sel.size}</b><select id="bk_dr" aria-label="Dostavshik">${opts(staffBy('driver').map(s => [s.id, s.name]), '', 'Dostavshikni tanlang')}</select><button class="btn sm pri" data-a="oAssign">Biriktirish va tasdiqlash</button><button class="btn sm" data-a="oSelClear">Bekor</button></div>` : ''}
      <p class="sumline"><span>Buyurtmalar: <b>${l.length}</b></span><span>Summa: <b>${fm(sum(act, o => o.total))}</b> so'm</span><span>Yetkazilgan: <b>${fm(sum(act.filter(o => o.status === 'delivered'), o => o.total))}</b></span><span>Yangi: <b>${l.filter(o => o.status === 'new').length}</b></span></p>
      ${l.length ? `<table class="stack"><thead><tr><th><input type="checkbox" data-a="oSelAll" aria-label="Hammasini tanlash"${shown.every(o => S.sel.has(o.id)) ? ' checked' : ''}></th><th>№</th><th>Sana</th><th>Mijoz</th><th>Agent</th><th>Dostavshik</th><th class="n">Summa</th><th>Holat</th></tr></thead><tbody>
      ${shown.map(o => `<tr class="click" data-a="oOpen" data-id="${esc(o.id)}"><td>${ACTIVE.includes(o.status) ? `<input type="checkbox" data-a="oSel" data-id="${esc(o.id)}" aria-label="Tanlash"${S.sel.has(o.id) ? ' checked' : ''}>` : ''}</td><td>${esc(o.no)}</td><td>${dFull(o.date)}</td><td><b>${esc(cName(o.client_id))}</b><br><small>${esc(itemsLine(o))}</small></td><td>${o.agent_id ? esc(sName(o.agent_id)) : '<span class="mut">Ofis</span>'}</td><td>${o.driver_id ? esc(sName(o.driver_id)) : '<span class="mut">—</span>'}</td><td class="n">${fm(o.total)}</td><td>${badge(o.status)}</td></tr>`).join('')}</tbody></table>${l.length > 400 ? '<p class="mut">Birinchi 400 tasi ko\'rsatildi: davrni toraytiring.</p>' : ''}`
      : '<p class="empty">Tanlangan davrda buyurtma yo\'q</p>'}`;
  },
};

VIEWS.yetkazish = {
  html() {
    const act = S.f.d.tab === 'act', me = S.me.id, t0 = new Date(dayRange(today())[0]), r = routeOf(me);
    const l = act ? pendingOf(me).sort((a, b) => (stopNo(me, a.client_id) ?? 1e4) - (stopNo(me, b.client_id) ?? 1e4) || String(M.clients.get(a.client_id)?.district || '').localeCompare(M.clients.get(b.client_id)?.district || '') || a.date.localeCompare(b.date))
      : D.orders.filter(o => o.driver_id === me && o.status === 'delivered' && new Date(o.delivered_at) >= t0);
    const goods = {}; for (const o of l) for (const i of itemsOf(o)) goods[i.product_id] = (goods[i.product_id] || 0) + +i.qty;
    return `<div class="vh"><h1>Yetkazish</h1></div><div class="tools"><div class="seg" role="group"><button data-a="dTab" data-id="act" class="${act ? 'on' : ''}">Yetkazilishi kerak</button><button data-a="dTab" data-id="done" class="${act ? '' : 'on'}">Bugun yetkazilgan</button></div></div>
      <p class="sumline"><span>Buyurtmalar: <b>${l.length}</b></span><span>Summa: <b>${fm(sum(l, o => o.total))}</b> so'm</span>${act ? `<span>Mahsulot: <b>${esc(Object.entries(goods).map(([p, n]) => pShort(p) + ' × ' + fm(n)).join(', ') || '—')}</b></span>` : ''}</p>
      ${act && l.length ? routeHtml(me, true) : ''}
      ${l.length ? `<div class="cards" style="margin-top:14px">${l.map(o => oCard(o, act ? `<div class="acts">${o.status === 'confirmed' ? `<button class="btn" data-a="oOnway" data-id="${esc(o.id)}">Yo'lga chiqdim</button>` : ''}<button class="btn pri" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi</button></div>` : '', act && r ? stopNo(me, o.client_id) || 0 : null)).join('')}</div>`
      : `<p class="empty">${act ? "Sizga biriktirilgan faol buyurtma yo'q" : "Bugun hali yetkazilmagan"}</p>`}`;
  },
  after() { if (S.f.d.tab === 'act' && S.f.d.map) routeMap(S.me.id); },
};

/* ---------- routes: the order a driver visits today's shops in ---------- */
const pendingOf = did => D.orders.filter(o => o.driver_id === did && (o.status === 'confirmed' || o.status === 'onway'));
const routeOf = did => D.routes.find(r => r.driver_id === did && r.date === today());
const stopNo = (did, cid) => { const i = routeOf(did)?.stops.indexOf(cid) ?? -1; return i < 0 ? null : i + 1; };
const llOf = c => [+c.lat, +c.lng];
const hasDepot = () => hasLL({ lat: D.settings.depot_lat, lng: D.settings.depot_lng });
const kmTxt = k => String(Math.round(k * 10) / 10).replace('.', ',');
// Yandex takes a start and many stops in one link; with no start the phone's own position is used
const ynav = (pts, from) => `https://yandex.uz/maps/?rtext=${from ? from.join(',') : ''}~${pts.map(p => p.join(',')).join('~')}&rtt=auto`;
/* shortest open path from the start through every point: nearest neighbour, then 2-opt and single-point moves */
function tsp(start, pts) {
  const n = pts.length; if (n < 2) return pts.slice();
  const P = [start, ...pts.map(p => p.ll)], Mx = P.map(a => P.map(b => km(a, b)));
  const left = new Set(pts.map((x, i) => i + 1)); let rt = [0];
  while (left.size) { const c = rt[rt.length - 1]; let b = -1, bd = Infinity; for (const j of left) if (Mx[c][j] < bd) { bd = Mx[c][j]; b = j; } rt.push(b); left.delete(b); }
  const d = (i, j) => i < 0 || j < 0 ? 0 : Mx[i][j];
  for (let pass = 0, imp = true; imp && pass < 60; pass++) {
    imp = false;
    for (let i = 1; i < rt.length - 1; i++) for (let k = i + 1; k < rt.length; k++) { const e = k + 1 < rt.length ? rt[k + 1] : -1; if (d(rt[i - 1], rt[k]) + d(rt[i], e) < d(rt[i - 1], rt[i]) + d(rt[k], e) - 1e-9) { rt = rt.slice(0, i).concat(rt.slice(i, k + 1).reverse(), rt.slice(k + 1)); imp = true; } }
    for (let i = 1; i < rt.length; i++) {
      const x = rt[i], a = rt[i - 1], b = i + 1 < rt.length ? rt[i + 1] : -1, gain = d(a, x) + d(x, b) - d(a, b), r2 = rt.slice(0, i).concat(rt.slice(i + 1));
      let best = -1, bc = gain - 1e-9; for (let j = 1; j <= r2.length; j++) { const p = r2[j - 1], q2 = j < r2.length ? r2[j] : -1, c = d(p, x) + d(x, q2) - d(p, q2); if (c < bc) { bc = c; best = j; } }
      if (best > 0) { r2.splice(best, 0, x); rt = r2; imp = true; }
    }
  }
  return rt.slice(1).map(i => pts[i - 1]);
}
// distance is along straight lines times 1.3 for the streets, so it is only an estimate
function makeRoute(did) {
  const cids = [...new Set(pendingOf(did).map(o => o.client_id))], pts = cids.filter(id => hasLL(M.clients.get(id))).map(id => ({ id, ll: llOf(M.clients.get(id)) }));
  const no = cids.filter(id => !hasLL(M.clients.get(id))), st = depot(), ord = tsp(st, pts);
  let k = 0, prev = st; for (const p of ord) { k += km(prev, p.ll); prev = p.ll; }
  return { date: today(), driver_id: did, stops: ord.map(p => p.id).concat(no), km: Math.round(k * 1.3 * 10) / 10, noLoc: no.length };
}
async function saveRoute(did, quiet = false) {
  const r = makeRoute(did); if (!r.stops.length) { if (!quiet) toast(`${sName(did)}: faol buyurtma yo'q`); return false; }
  await q(sb.from('routes').upsert({ date: r.date, driver_id: did, stops: r.stops, km: r.km }, { onConflict: 'date,driver_id' }));
  if (!quiet) toast(`${S.role === 'driver' ? 'Marshrut' : sName(did) + ': marshrut'} tuzildi · ${r.stops.length} ta do'kon · taxminan ${kmTxt(r.km)} km${r.noLoc ? ` · ${r.noLoc} ta do'kon joylashuvsiz, oxirida` : ''}`);
  return true;
}
// shops of the driver's active orders in route order; shops added after the route was made come last, without a number
function routeStops(did) {
  const byC = new Map(); for (const o of pendingOf(did)) { if (!byC.has(o.client_id)) byC.set(o.client_id, []); byC.get(o.client_id).push(o); }
  const r = routeOf(did), ids = r ? r.stops.filter(id => byC.has(id)).concat([...byC.keys()].filter(id => !r.stops.includes(id))) : [...byC.keys()];
  return ids.map(id => ({ id, c: M.clients.get(id), n: stopNo(did, id), orders: byC.get(id) }));
}
function routeHtml(did, driver) {
  const stops = routeStops(did), r = routeOf(did);
  if (!stops.length) return `<p class="empty">${driver ? 'Sizga' : esc(sName(did)) + 'ga'} biriktirilgan faol buyurtma yo'q</p>`;
  if (!r) return `<button class="btn pri big" data-a="rtMake" data-id="${esc(did)}">Eng qisqa marshrutni tuzish (${stops.length} ta do'kon)</button>`;
  const geo = stops.filter(s => hasLL(s.c)), chunks = []; for (let i = 0; i < geo.length; i += 10) chunks.push(geo.slice(i, i + 10));
  const stale = stops.some(s => !s.n);
  return `<div class="rbar"><span><b>Marshrut:</b> ${r.stops.length} ta do'kon · taxminan ${kmTxt(+r.km)} km · ${hm(r.created_at)} da${r.created_by && r.created_by !== S.me.id ? ` ${esc(sName(r.created_by))}` : ''} tuzilgan${stale ? ' · <span class="red">yangi buyurtmalar qo\'shilgan, yangilang</span>' : ''}</span>
    <button class="btn sm${stale ? ' pri' : ''}" data-a="rtMake" data-id="${esc(did)}">Yangilash</button>${driver ? `<button class="btn sm" data-a="rtMap">${S.f.d.map ? 'Xaritani yopish' : 'Xaritada'}</button>` : ''}</div>
    ${chunks.length ? `<div class="links" style="margin-bottom:12px"><span>Navigatorda ochish (Yandex):</span>${chunks.map((c, i) => `<a href="${esc(ynav(c.map(s => llOf(s.c)), driver ? null : depot()))}" target="_blank" rel="noopener">${c[0].n ?? i * 10 + 1}–${c[c.length - 1].n ?? i * 10 + c.length}</a>`).join('')}</div>` : ''}
    ${!driver || S.f.d.map ? `<div id="rt_map" class="lmap"></div><p class="mut" style="font-size:13px;margin:6px 0 0">O: ${hasDepot() ? 'ombor' : 'Toshkent markazi (ombor joylashuvini Sozlamalarda kiriting)'}. Raqamlar: borish tartibi. Chiziq to'g'ri yo'nalishni ko'rsatadi; ko'chalar bo'yicha yo'lni navigator havolasi beradi.</p>` : ''}`;
}
function routeMap(did) {
  const stops = routeStops(did).filter(s => hasLL(s.c)), st = depot(), m = lmap('rt_map', [st, ...stops.map(s => llOf(s.c))]); if (!m) return;
  L.polyline([st, ...stops.filter(s => s.n).map(s => llOf(s.c))], { color: '#1d2bd8', weight: 3, opacity: .75, dashArray: '6 6' }).addTo(m);
  pin(st, 'O', 'st', 'Ombor').addTo(m);
  for (const s of stops) pin(llOf(s.c), s.n || '+', s.n ? '' : 'mut', `${s.n ? s.n + '. ' : ''}${s.c.name}`).bindPopup(`<b>${s.n ? s.n + '. ' : ''}${esc(s.c.name)}</b><br>${esc([s.c.district, s.c.address].filter(Boolean).join(', '))}<br>${s.orders.map(o => esc(o.no)).join(', ')} · ${fm(sum(s.orders, o => o.total))} so'm`).addTo(m);
}
const routeList = did => `<div class="rlist">${routeStops(did).map(s => `<div><span class="num${s.n ? '' : ' x'}">${s.n ?? '+'}</span><span><b>${esc(s.c?.name || '—')}</b><br><small>${esc([s.c?.district, s.c?.address].filter(Boolean).join(', '))}${hasLL(s.c) ? '' : ' · <span class="red">joylashuvsiz</span>'} · ${s.orders.map(o => esc(o.no)).join(', ')}</small></span><span class="n">${fm(sum(s.orders, o => o.total))}</span></div>`).join('')}</div>`;

VIEWS.marshrut = {
  html() {
    const drs = staffBy('driver'), un = D.orders.filter(o => o.status === 'new' && !o.driver_id), sel = drs.some(d => d.id === S.f.r.dr) ? S.f.r.dr : drs.find(d => pendingOf(d.id).length)?.id || '';
    S.f.r.dr = sel;
    return `<div class="vh"><h1>Marshrutlar</h1><button class="btn" data-a="rtSplit">Yangi buyurtmalarni bo'lish</button><button class="btn pri" data-a="rtAll">Hammasi uchun marshrut tuzish</button></div>
      <p class="note">Marshrut ${hasDepot() ? 'ombordan' : 'Toshkent markazidan (ombor joylashuvini <a href="#sozlama">Sozlamalar</a>da kiriting)'} boshlanib, do'konlar orasidagi eng qisqa tartibda tuziladi. Masofa to'g'ri chiziq bo'yicha hisoblanib, ko'chalar uchun 1,3 ga ko'paytiriladi, shuning uchun taxminiy. Dostavshik shu tartibni o'z telefonida «Yetkazish» bo'limida ko'radi.</p>
      ${un.length ? `<p class="note"><b>${un.length} ta yangi buyurtma</b> hali dostavshikka biriktirilmagan. «Yangi buyurtmalarni bo'lish» ularni hududlar bo'yicha teng taqsimlaydi.</p>` : ''}
      ${drs.length ? `<table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Buyurtmalar</th><th class="n">Do'konlar</th><th class="n">Summa</th><th>Marshrut</th><th></th></tr></thead><tbody>
      ${drs.map(d => { const os = pendingOf(d.id), r = routeOf(d.id), nc = new Set(os.map(o => o.client_id)).size, stale = r && os.some(o => !r.stops.includes(o.client_id));
        return `<tr class="click" data-a="rtShow" data-id="${esc(d.id)}"${sel === d.id ? ' style="background:var(--soft)"' : ''}><td><b>${esc(d.name)}</b></td><td class="n">${os.length}</td><td class="n">${nc}</td><td class="n">${fm(sum(os, o => o.total))}</td>
        <td>${r ? `<span class="bdg ${stale ? 'warn' : 'ok'}">~${kmTxt(+r.km)} km</span> <small>${hm(r.created_at)}${stale ? ' · eskirgan' : ''}</small>` : os.length ? '<span class="mut">Tuzilmagan</span>' : ''}</td>
        <td>${os.length ? `<button class="btn sm" data-a="rtMake" data-id="${esc(d.id)}">${r ? 'Yangilash' : 'Tuzish'}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
      ${sel ? `<section class="sec" style="margin-top:24px"><h2>${esc(sName(sel))} marshruti</h2>${routeHtml(sel, false)}${routeOf(sel) ? routeList(sel) : ''}</section>` : '<p class="mut" style="margin-top:14px">Dostavshiklarda faol buyurtma yo\'q.</p>'}`
      : '<p class="empty">Dostavshiklar qo\'shilmagan. <a href="#xodim">Xodimlar</a></p>'}`;
  },
  after() { if (S.f.r.dr && routeOf(S.f.r.dr)) routeMap(S.f.r.dr); },
};
/* split new orders between drivers: by angle around the warehouse, equal in count, so each gets shops near each other */
function sweep(pts, k) {
  const o = depot(), cs = Math.cos(o[0] * Math.PI / 180), a = pts.map(p => ({ ...p, g: Math.atan2(p.ll[0] - o[0], (p.ll[1] - o[1]) * cs) })).sort((x, y) => x.g - y.g);
  let gi = 0, gm = -1; for (let i = 0; i < a.length; i++) { const g = i ? a[i].g - a[i - 1].g : a[0].g + 2 * Math.PI - a[a.length - 1].g; if (g > gm) { gm = g; gi = i; } }
  const r = a.slice(gi).concat(a.slice(0, gi)), out = Array.from({ length: k }, () => []); r.forEach((p, i) => out[Math.min(k - 1, Math.floor(i * k / r.length))].push(p.id)); return out;
}
function splitSheet() {
  const un = D.orders.filter(o => o.status === 'new' && !o.driver_id), drs = staffBy('driver');
  if (!un.length) return toast("Biriktirilmagan yangi buyurtma yo'q"); if (!drs.length) return toast("Dostavshiklar qo'shilmagan", 1);
  openSheet(`${shHead("Buyurtmalarni bo'lish")}<div class="sh-b"><p style="margin:0">${un.length} ta yangi buyurtma tanlangan dostavshiklarga hududlar bo'yicha teng bo'linadi: har biriga bir-biriga yaqin do'konlar tushadi. Buyurtmalar «Tasdiqlangan» bo'ladi va marshrut o'zi tuziladi.</p>
    <div class="fld"><span>Dostavshiklar</span>${drs.map(d => `<label class="chk"><input type="checkbox" class="sp_dr" value="${esc(d.id)}" checked> ${esc(d.name)} <small>· hozir ${pendingOf(d.id).length} ta buyurtmasi bor</small></label>`).join('')}</div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rtSplitSave">Bo'lish va tasdiqlash</button></div>`);
}
async function splitSave(btn) {
  const dids = $$('.sp_dr', sbox).filter(x => x.checked).map(x => x.value); if (!dids.length) return toast('Kamida bitta dostavshikni tanlang', 1);
  const un = D.orders.filter(o => o.status === 'new' && !o.driver_id), pts = un.filter(o => hasLL(M.clients.get(o.client_id))).map(o => ({ id: o.id, ll: llOf(M.clients.get(o.client_id)) }));
  const g = sweep(pts, dids.length); un.filter(o => !hasLL(M.clients.get(o.client_id))).forEach((o, i) => g[i % dids.length].push(o.id));
  await busy(btn, async () => {
    let n = 0; for (let i = 0; i < dids.length; i++) if (g[i].length) n += await q(sb.rpc('assign_driver', { ids: g[i], drv: dids[i] }));
    await load('orders'); for (const d of dids) await saveRoute(d, true); await load('routes');
    closeSheet(); toast(`${n} ta buyurtma ${dids.length} ta dostavshikka bo'lindi, marshrutlar tuzildi`); render();
  });
}

/* order editor */
function pickHtml() {
  const d = S.od;
  if (d.client_id) { const c = M.clients.get(d.client_id), dv = debtOf(d.client_id);
    return `<div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc([c?.district, c?.address].filter(Boolean).join(', '))}${c?.phone ? ' · ' + esc(c.phone) : ''}</small>${dv > 0.5 ? `<small class="red">Qarzi: ${fm(dv)} so'm</small>` : ''}</div>${d.ro ? '' : '<button class="btn sm" type="button" data-a="oPick" data-id="">O\'zgartirish</button>'}</div>`; }
  return `<input type="search" id="o_cq" placeholder="Do'kon nomi, telefon yoki manzil" value="${esc(d.pick)}" autocomplete="off" aria-label="Mijozni qidirish"><div class="plist" id="o_clist">${clistHtml()}</div>`;
}
function clistHtml() {
  const qq = S.od.pick.trim().toLowerCase();
  let l = D.clients.filter(c => c.active !== false && (!qq || [c.name, c.phone, c.address, c.contact, c.district].join(' ').toLowerCase().includes(qq)));
  if (S.role === 'agent') l.sort((a, b) => (b.agent_id === S.me.id) - (a.agent_id === S.me.id));
  return l.slice(0, 12).map(c => { const dv = debtOf(c.id); return `<button type="button" data-a="oPick" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><small>${esc([c.district, c.address].filter(Boolean).join(', '))}</small></span>${dv > 0.5 ? `<small class="red">${fm(dv)}</small>` : ''}</button>`; }).join('') || '<p class="mut" style="padding:10px 12px;margin:0">Topilmadi. Yangi do\'konni «Mijozlar» bo\'limida qo\'shing.</p>';
}
function itemsHtml(list, { editPrice = false, ro = false, only = false, stock = false } = {}) {
  const map = new Map(list.map(i => [i.product_id, i]));
  return `<div class="items">${D.products.filter(p => only ? map.has(p.id) : p.active || map.has(p.id)).map(p => { const it = map.get(p.id), qv = +it?.qty || 0, pr = it ? +it.price : +p.price, s = D.stock.get(p.id);
    return `<div class="it${qv ? ' has' : ''}${stock ? ' np' : ''}" data-p="${esc(p.id)}"><div class="it-n"><b>${esc(p.name)}</b><small>${stock ? `Omborda: ${fm(s ? s.in - s.out : 0)} ${esc(p.unit || 'dona')}` : `${fm(p.price)} so'm / ${esc(p.unit || 'dona')}`}</small></div>
      ${stock ? '' : `<input class="pr" inputmode="numeric" aria-label="Narx" value="${fmi(pr)}"${editPrice && !ro ? '' : ' readonly tabindex="-1"'}>`}
      <div class="step"><button type="button" data-a="qm" aria-label="Kamaytirish"${ro ? ' disabled' : ''}>−</button><input class="q" inputmode="numeric" aria-label="Soni" value="${qv || ''}" placeholder="0"${ro ? ' readonly' : ''}><button type="button" data-a="qp" aria-label="Ko'paytirish"${ro ? ' disabled' : ''}>+</button></div></div>`; }).join('')}</div>`;
}
const readItems = (keepZero = false) => $$('.it', sbox).map(r => ({ product_id: r.dataset.p, qty: num($('.q', r).value), price: num($('.pr', r)?.value) })).filter(i => keepZero || i.qty > 0);
function recalc() {
  let t = 0; for (const r of $$('.it', sbox)) { const qv = num($('.q', r).value); r.classList.toggle('has', qv !== 0); t += qv * num($('.pr', r)?.value); }
  const el = $('#o_tot'); if (el) el.textContent = fm(t);
  const rest = $('#d_rest'); if (rest) { const r = t - num($('#pc')?.value) - num($('#pt')?.value) - num($('#pk')?.value);
    rest.innerHTML = r > 0.5 ? `Qarzga qoladi: <b class="red">${fm(r)} so'm</b>` : r < -0.5 ? `Ortiqcha to'lov (eski qarzga): <b class="grn">${fm(-r)} so'm</b>` : '<b class="grn">To\'liq to\'landi</b>'; }
  return t;
}
function orderSheet(id, preset = {}) {
  const o = id ? D.orders.find(x => x.id === id) : null, ag = S.role === 'agent';
  const ro = ag && !!o && (o.status !== 'new' || o.agent_id !== S.me.id);
  S.od = { id: o?.id || '', client_id: o?.client_id || preset.client_id || '', pick: '', ro };
  const editPrice = !ag || !!D.settings.agent_price;
  openSheet(`${shHead(o ? 'Buyurtma ' + o.no : 'Yangi buyurtma')}<div class="sh-b">
    ${o ? `<div>${badge(o.status)}</div>` : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="o_date" value="${esc(o?.date || today())}"${ro ? ' readonly' : ''}></label>
    ${isBoss() ? `<label class="fld"><span>Holat</span><select id="o_st">${opts(Object.entries(ST).filter(([k]) => k !== 'delivered' || o?.status === 'delivered'), o?.status || 'new')}</select></label>` : ''}</div>
    ${isBoss() ? `<div class="row2"><label class="fld"><span>Agent</span><select id="o_ag">${opts(staffBy('agent').map(s => [s.id, s.name]), o?.agent_id || '', "Mijozning agenti")}</select></label><label class="fld"><span>Dostavshik</span><select id="o_dr">${opts(staffBy('driver').map(s => [s.id, s.name]), o?.driver_id || '', 'Biriktirilmagan')}</select></label></div>` : ''}
    <div class="fld"><span>Mahsulotlar</span>${itemsHtml(itemsOf(o), { editPrice, ro })}</div>
    <label class="fld"><span>Izoh</span><textarea id="o_note" rows="2"${ro ? ' readonly' : ''}>${esc(o?.note || '')}</textarea></label>
    ${o?.status === 'cancelled' && o.cancel_reason ? `<p class="note red">Bekor qilish sababi: ${esc(o.cancel_reason)}</p>` : ''}
    ${o?.photo_visit ? '<div class="fld"><span>Topshirish rasmi</span><div class="phbox" id="o_ph"><small class="mut">Yuklanmoqda…</small></div></div>' : ''}
    ${o ? `<p class="mut" style="font-size:13px;margin:0">Yaratildi: ${tm(o.created_at)}${o.created_by ? ' · ' + esc(sName(o.created_by)) : ''}${o.updated_at ? `<br>Oxirgi o'zgarish: ${tm(o.updated_at)}${o.updated_by ? ' · ' + esc(sName(o.updated_by)) : ''}` : ''}${o.delivered_at ? `<br>Yetkazildi: ${tm(o.delivered_at)}${o.delivered_by ? ' · ' + esc(sName(o.delivered_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot">Jami: <b id="o_tot">0</b> so'm</span>
    ${o && isBoss() && o.status !== 'delivered' ? `<button class="btn danger" data-a="oDel" data-id="${esc(o.id)}">O'chirish</button>` : ''}
    ${o && ag && !ro && o.status === 'new' ? `<button class="btn danger" data-a="oCancel" data-id="${esc(o.id)}">Bekor qilish</button>` : ''}
    ${o && isBoss() && ACTIVE.includes(o.status) ? `<button class="btn" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi…</button>` : ''}
    ${ro ? '<button class="btn" data-a="close">Yopish</button>' : `<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="oSave">Saqlash</button>`}</div>`);
  recalc();
  if (o?.photo_visit) sb.from('visits').select('*').eq('id', o.photo_visit).maybeSingle().then(({ data: v }) => { const el = $('#o_ph'); if (!el) return;
    el.innerHTML = v?.photo ? `<img data-ph="${esc(v.photo)}" alt="Topshirish rasmi"><small>${tm(v.at)} · ${esc(sName(v.staff_id))}<br>${vBadge(v)}</small>`
      : v ? `<small class="mut">Rasm joy bo'shatish uchun o'chirilgan.<br>${tm(v.at)} · ${esc(sName(v.staff_id))}</small> ${vBadge(v)}` : '<small class="mut">Rasm topilmadi</small>'; fillPhotos(); });
}
async function oSave(btn) {
  const d = S.od, items = readItems();
  if (!d.client_id) return toast('Mijozni tanlang', 1);
  if (!items.length) return toast('Kamida bitta mahsulot sonini kiriting', 1);
  const p = { id: d.id || null, client_id: d.client_id, date: $('#o_date').value || today(), items, note: $('#o_note').value.trim() };
  if (isBoss()) Object.assign(p, { agent_id: $('#o_ag').value, driver_id: $('#o_dr').value, status: $('#o_st').value });
  await busy(btn, async () => { await q(sb.rpc('save_order', { p })); closeSheet(); toast(d.id ? 'Buyurtma saqlandi' : 'Buyurtma yozildi'); await load('orders', 'debts', 'stock'); render(); });
}

/* delivery: what was handed over, the money taken, and a live photo as proof */
function deliverSheet(id) {
  const o = D.orders.find(x => x.id === id), c = M.clients.get(o.client_id), dv = debtOf(o.client_id), need = S.role === 'driver' && D.settings.photo_deliver !== false;
  S.dl = { id, visit: null, path: null, pos: null, need };
  S.dl.h = geo.watch(p => { if (S.dl) S.dl.pos = p; }, () => { });
  S.ph = { live: false, photo: null, lines: () => [`${c?.name || ''} · ${tm(Date.now())}`, `${S.me.name} · ${o.no}${gpsLine(S.dl?.pos)}`] };
  S.onClose = () => { geo.clear(S.dl?.h); cam.close(); S.dl = null; S.ph = null; };
  openSheet(`${shHead('Yetkazish · ' + o.no)}<div class="sh-b">
    <div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc([c?.district, c?.address].filter(Boolean).join(', '))}</small>${c?.phone ? `<small>Tel: ${telA(c.phone)}</small>` : ''}${dv > 0.5 ? `<small class="red">Oldingi qarzi: ${fm(dv)} so'm</small>` : ''}</div></div>
    <div class="fld"><span>${need ? 'Topshirish rasmi (majburiy)' : 'Topshirish rasmi'} — faqat kamerada shu zahoti</span><div class="cam" id="ph_cam"></div></div>
    <div class="fld"><span>Topshirilgan miqdor (o'zgargan bo'lsa tuzating)</span>${itemsHtml(itemsOf(o), { only: true })}</div>
    <div class="fld"><span>Olingan pul</span><div class="pays">
      <label class="fld"><span>Naqd</span><input id="pc" inputmode="numeric" placeholder="0"></label>
      <label class="fld"><span>O'tkazma</span><input id="pt" inputmode="numeric" placeholder="0"></label>
      <label class="fld"><span>Click / Payme</span><input id="pk" inputmode="numeric" placeholder="0"></label></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" data-a="dAllCash">Hammasi naqd</button><button class="btn sm" type="button" data-a="dAllDebt">Hammasi qarzga</button></div>
    <p id="d_rest" style="margin:0"></p>
    <label class="fld"><span>Izoh</span><textarea id="o_note" rows="2">${esc(o.note || '')}</textarea></label></div>
    <div class="sh-f"><span class="tot">Jami: <b id="o_tot">0</b> so'm</span><button class="btn danger" data-a="oCancel" data-id="${esc(o.id)}">Bekor qilish</button><button class="btn pri" data-a="dSave">Yetkazildi</button></div>`);
  phRender(); recalc();
}
async function dSave(btn) {
  const d = S.dl, o = D.orders.find(x => x.id === d.id), items = readItems(true), ph = S.ph?.photo;
  if (!items.some(i => i.qty > 0)) return toast("Miqdor kiritilmagan. Buyurtma bekor bo'lsa, «Bekor qilish»ni bosing", 1);
  if (d.need && !ph && !d.visit) return toast('Topshirish rasmini oling: «Kamerani ochish»', 1);
  const pays = { cash: num($('#pc').value), transfer: num($('#pt').value), click: num($('#pk').value) };
  if (Object.values(pays).some(v => v < 0)) return toast("To'lov manfiy bo'lishi mumkin emas", 1);
  await busy(btn, async () => {
    if (ph && !d.visit) {
      if (!d.path) d.path = await uploadPhoto(ph);
      const p = d.pos, v = await q(sb.from('visits').insert({ client_id: o.client_id, kind: 'delivery', order_id: o.id, lat: p?.lat ?? null, lng: p?.lng ?? null, accuracy: p ? Math.round(p.acc) : null, photo: d.path, phash: ph.bits }).select('id').single());
      d.visit = v.id; // kept: if the next step fails, a retry reuses this photo instead of tripping the "photo already used" check
    }
    await q(sb.rpc('deliver_order', { p: { id: o.id, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), pays, note: $('#o_note').value.trim(), visit_id: d.visit } }));
    closeSheet(); toast(`Yetkazildi: ${o.no}`); await load('orders', 'debts', 'visits', 'pays', 'cash', 'stock'); render();
  });
}
function cancelSheet(id) {
  const o = D.orders.find(x => x.id === id); S.onClose?.(); S.onClose = null;
  openSheet(`${shHead('Buyurtmani bekor qilish')}<div class="sh-b"><p style="margin:0"><b>${esc(cName(o.client_id))}</b> · ${esc(o.no)} · ${fm(o.total)} so'm</p>
    <label class="fld"><span>Sababi</span><select id="cr">${opts(["Do'kon yopiq", 'Mijoz rad etdi', "Pul yo'q", 'Mahsulot yetmadi', 'Manzil topilmadi', 'Boshqa'].map(x => [x, x]), "Do'kon yopiq")}</select></label>
    <label class="fld"><span>Izoh</span><textarea id="crn" rows="2"></textarea></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="oCancelSave" data-id="${esc(o.id)}">Bekor qilish</button></div>`);
}

/* office: visits by person and day */
VIEWS.tashrif = {
  html() {
    const f = S.f.v, field = D.staff.filter(s => s.role === 'agent' || s.role === 'driver');
    const vs = D.visits.filter(v => (!f.st || v.staff_id === f.st) && (!f.q || (f.q === 'ok' ? v.verified : !v.verified))), kv = D.visits.filter(v => !f.st || v.staff_id === f.st);
    const by = new Map(); for (const v of D.visits) { const a = by.get(v.staff_id) || []; a.push(v); by.set(v.staff_id, a); }
    const path = id => D.locs.filter(l => l.staff_id === id);
    // distance walked: GPS wobbles by tens of metres, so count only moves of 40 m or more from the last counted point
    const kmOf = id => { let s = 0, a = null; for (const p of path(id)) { if ((p.accuracy ?? 0) > 60) continue; if (!a) { a = p; continue; } const d = km([a.lat, a.lng], [p.lat, p.lng]); if (d >= 0.04) { s += d; a = p; } } return s; };
    const rows = field.map(s => { const a = by.get(s.id) || []; return { s, a, ok: a.filter(v => v.verified).length, first: a.at(-1)?.at, last: a[0]?.at, km: kmOf(s.id), seen: path(s.id).at(-1)?.at }; }).filter(r => r.a.length || r.seen || r.s.active);
    return `<div class="vh"><h1>Borilgan joylar</h1></div>
      <div class="tools"><label class="fld"><span>Sana</span><input type="date" id="v_date" value="${esc(f.date)}" max="${today()}"></label>
      <label class="fld"><span>Xodim</span><select id="v_st">${opts(field.map(s => [s.id, `${s.name} (${RL[s.role]})`]), f.st, 'Hammasi')}</select></label>
      <div class="seg" role="group" aria-label="GPS">${[['', 'Hammasi'], ['ok', 'GPS tasdiqlangan'], ['no', 'Tasdiqlanmagan']].map(([v, t]) => `<button data-a="vq" data-id="${v}" class="${f.q === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="kpis"><div class="kpi"><span>Tashriflar</span><b>${kv.length}</b></div><div class="kpi"><span>GPS tasdiqlangan</span><b class="acc">${kv.filter(v => v.verified).length}</b></div>
      <div class="kpi"><span>Do'konlar</span><b>${new Set(kv.map(v => v.client_id)).size}</b></div><div class="kpi"><span>${f.st ? "Yurgan yo'li" : 'Xodimlar'}</span><b>${f.st ? kmOf(f.st).toFixed(1) + ' km' : by.size}</b></div></div>
      <div class="sec"><h2>Xodimlar bo'yicha</h2><div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Tashrif</th><th class="n">GPS ✓</th><th>Birinchi</th><th>Oxirgi</th><th class="n">Yurgan yo'li</th><th>Oxirgi joylashuv</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="click" data-a="vSt" data-id="${esc(r.s.id)}"><td><b>${esc(r.s.name)}</b> <span class="tag">${RL[r.s.role]}</span></td><td class="n">${r.a.length}</td><td class="n">${r.ok}</td><td>${hm(r.first)}</td><td>${hm(r.last)}</td><td class="n">${r.km ? r.km.toFixed(1) + ' km' : '—'}</td><td>${r.seen ? hm(r.seen) : '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">Ma\'lumot yo\'q</td></tr>'}</tbody></table></div></div>
      <div class="sec"><h2>Xarita</h2><p class="sub">${f.st ? `${esc(sName(f.st))}: kun davomidagi yo'li va tashriflari` : "Barcha tashriflar. Xodimni tanlasangiz, uning yurgan yo'li ham chiziladi."} Yashil — GPS tasdiqlangan, qizil — tasdiqlanmagan.</p><div id="v_map" class="lmap"></div></div>
      <div class="sec"><h2>Ro'yxat</h2><p class="sub">${vs.length} ta</p>${vs.map(v => visitRow(v, true)).join('') || '<p class="empty">Bu kunda tashrif yo\'q</p>'}</div>`;
  },
  after() {
    const f = S.f.v, vs = D.visits.filter(v => (!f.st || v.staff_id === f.st) && (!f.q || (f.q === 'ok' ? v.verified : !v.verified)));
    const pts = [], path = f.st ? D.locs.filter(l => l.staff_id === f.st).map(l => [l.lat, l.lng]) : [];
    const vpts = vs.map(v => { const c = M.clients.get(v.client_id); return hasLL(c) ? [v, [+c.lat, +c.lng]] : null; }).filter(Boolean);
    pts.push(...vpts.map(x => x[1]), ...path);
    const m = lmap('v_map', pts); if (!m) return;
    if (path.length > 1) L.polyline(path, { color: '#1d2bd8', weight: 3, opacity: .7 }).addTo(m);
    vpts.slice().reverse().forEach(([v, ll], i) => pin(ll, hm(v.at), 'st ' + (v.verified ? 'ok' : 'bad'), cName(v.client_id)).bindPopup(`<b>${esc(cName(v.client_id))}</b><br>${esc(sName(v.staff_id))}, ${hm(v.at)}<br>${esc(v.result || '')}`).addTo(m));
  },
};

/* office: where everyone is now */
VIEWS.xarita = {
  html() {
    const field = D.staff.filter(s => (s.role === 'agent' || s.role === 'driver') && s.active), last = new Map();
    for (const l of D.locs) last.set(l.staff_id, l);
    const isToday = S.f.v.date === today();
    return `<div class="vh"><h1>Xodimlar qayerda</h1>${isToday ? '' : `<span class="bdg warn">${dFull(S.f.v.date)} holati</span> <button class="btn sm" data-a="vToday">Bugunga qaytish</button>`}</div>
      <div id="x_map" class="lmap"></div>
      <div class="sec" style="margin-top:20px"><div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th>Oxirgi joylashuv</th><th class="n">Aniqlik</th><th>Bugungi tashrif</th><th>Telegram</th><th></th></tr></thead><tbody>
      ${field.map(s => { const l = last.get(s.id); return `<tr><td><b>${esc(s.name)}</b> <span class="tag">${RL[s.role]}</span></td><td>${l ? `${hm(l.at)} <span class="mut">(${ago(l.at)}${l.source === 'telegram' ? ', Telegram' : ''})</span>` : '<span class="mut">Bugun yubormagan</span>'}</td><td class="n">${l?.accuracy ? '±' + Math.round(l.accuracy) + ' m' : ''}</td><td>${D.visits.filter(v => v.staff_id === s.id).length}</td><td>${tgBadge(D.tg.get(s.id))}</td><td>${l ? `<a href="${esc(ymap([l.lat, l.lng]))}" target="_blank" rel="noopener">Yandex</a> · ` : ''}<button class="btn sm" data-a="vSt" data-id="${esc(s.id)}">Yo'li</button></td></tr>`; }).join('')}</tbody></table></div>
      <p class="note">Joylashuv ikki yo'l bilan keladi: xodimning telefonida ilova ochiq turganda, va Telegram'da jonli joylashuvni ulashganda (ilova yopiq bo'lsa ham). Telegram bot Sozlamalarda ulanadi, xodim esa «Keldim» bo'limidan o'z akkauntini ulaydi.</p></div>`;
  },
  after() {
    const last = new Map(); for (const l of D.locs) last.set(l.staff_id, l);
    const ls = [...last.values()].filter(l => M.staff.get(l.staff_id)?.active);
    const m = lmap('x_map', ls.map(l => [l.lat, l.lng])); if (!m) return;
    for (const l of ls) { const s = M.staff.get(l.staff_id), fresh = Date.now() - new Date(l.at) < 15 * 60e3; pin([l.lat, l.lng], esc(s?.name || '?'), 'st ' + (fresh ? 'ok' : 'mut'), s?.name).bindPopup(`<b>${esc(s?.name)}</b><br>${hm(l.at)} (${ago(l.at)})`).addTo(m); }
  },
};

/* clients */
VIEWS.mijoz = {
  html() {
    const f = S.f.c, qq = f.q.toLowerCase();
    const list = D.clients.filter(c => (!qq || [c.name, c.contact, c.phone, c.address].join(' ').toLowerCase().includes(qq)) && (!f.dist || c.district === f.dist));
    const canAdd = isBoss() || S.role === 'agent';
    return `<div class="vh"><h1>${S.role === 'agent' ? 'Mijozlarim' : 'Mijozlar'}</h1>${canAdd ? '<button class="btn pri" data-a="cNew">+ Yangi mijoz</button>' : ''}</div>
      <div class="tools"><input type="search" id="c_q" placeholder="Nomi, telefon, manzil" aria-label="Qidirish" value="${esc(f.q)}">
      <select id="c_dist" aria-label="Tuman">${opts(DIST.map(d => [d, d]), f.dist, 'Barcha tumanlar')}</select>
      <button class="btn" data-a="cMap">${f.map ? "Ro'yxat" : 'Xaritada'}</button></div>
      <p class="sumline"><span>Jami: <b>${list.length}</b></span><span>Joylashuvi bor: <b>${list.filter(hasLL).length}</b></span></p>
      ${f.map ? '<div id="c_map" class="lmap"></div>' : `<div class="cards">${list.slice(0, 300).map(c => `<button class="card" data-a="cEdit" data-id="${esc(c.id)}"><div class="t"><b>${esc(c.name)}</b>${hasLL(c) ? '' : '<span class="bdg warn">Joylashuvsiz</span>'}</div>
        <div class="m">${esc([c.district, c.address].filter(Boolean).join(', ') || '—')}</div><div class="m">${esc([c.contact, c.phone].filter(Boolean).join(' · '))}${isBoss() && c.agent_id ? ' · Agent: ' + esc(sName(c.agent_id)) : ''}</div>${debtOf(c.id) > 0.5 ? `<div class="s"><small class="red">Qarz: ${fm(debtOf(c.id))} so'm</small></div>` : ''}</button>`).join('') || '<p class="empty">Mijoz topilmadi</p>'}</div>`}`;
  },
  after() {
    if (!S.f.c.map) return; const f = S.f.c, qq = f.q.toLowerCase();
    const list = D.clients.filter(c => hasLL(c) && (!qq || c.name.toLowerCase().includes(qq)) && (!f.dist || c.district === f.dist));
    const m = lmap('c_map', list.map(c => [+c.lat, +c.lng])); if (!m) return;
    for (const c of list) L.circleMarker([+c.lat, +c.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#1d2bd8', fillOpacity: 1 }).bindPopup(`<b>${esc(c.name)}</b><br>${esc(c.address || '')}`).addTo(m);
  },
};
function clientSheet(id) {
  const c = id ? M.clients.get(id) : { name: '', agent_id: S.role === 'agent' ? S.me.id : '' }, boss = isBoss(), locked = !boss && id && hasLL(c);
  const agents = D.staff.filter(s => s.role === 'agent' && s.active);
  openSheet(`${shHead(id ? c.name : 'Yangi mijoz')}<div class="sh-b">
    <label class="fld"><span>Do'kon nomi</span><input id="c_name" value="${esc(c.name)}" required></label>
    <div class="row2"><label class="fld"><span>Mas'ul shaxs</span><input id="c_contact" value="${esc(c.contact || '')}"></label><label class="fld"><span>Telefon</span><input id="c_phone" type="tel" value="${esc(c.phone || '')}"></label></div>
    <div class="row2"><label class="fld"><span>Tuman</span><select id="c_district">${opts(DIST.map(d => [d, d]), c.district || '', '—')}</select></label><label class="fld"><span>Manzil</span><input id="c_address" value="${esc(c.address || '')}"></label></div>
    ${boss ? `<label class="fld"><span>Agent</span><select id="c_agent">${opts(agents.map(s => [s.id, s.name]), c.agent_id || '', 'Biriktirilmagan')}</select></label>` : ''}
    <div class="fld"><span>Joylashuv${locked ? " (o'zgartirish faqat ofisda)" : ''}</span>
      <div class="tools" style="margin:0"><input id="c_loc" value="${hasLL(c) ? `${(+c.lat).toFixed(6)}, ${(+c.lng).toFixed(6)}` : ''}" placeholder="41.311, 69.279 yoki Yandex havolasi"${locked ? ' readonly' : ''}>${locked ? '' : '<button class="btn" data-a="cHere">Hozirgi joyim</button>'}</div>
      <small class="mut" id="c_loc_m">${hasLL(c) ? `<a href="${esc(ymap([+c.lat, +c.lng]))}" target="_blank" rel="noopener">Yandex xaritada ko'rish</a>` : "Do'kon ichida turib «Hozirgi joyim»ni bosing."}</small></div>
    <label class="fld"><span>Izoh</span><input id="c_note" value="${esc(c.note || '')}"></label>
    ${id && debtOf(id) > 0.5 ? `<p class="red" style="margin:0"><b>Qarzi: ${fm(debtOf(id))} so'm</b></p>` : ''}</div>
    <div class="sh-f"><span class="tot"></span>${id && boss ? `<button class="btn" data-a="kPay" data-id="${esc(id)}">To'lov qabul qilish</button>` : ''}${id && (boss || S.role === 'agent') ? `<button class="btn" data-a="cOrder" data-id="${esc(id)}">Buyurtma yozish</button>` : ''}<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cSave" data-id="${esc(id || '')}">Saqlash</button></div>`);
}
async function hereOnce() {
  return new Promise((res, rej) => { let best = null; const h = geo.watch(p => { if (!best || p.acc < best.acc) best = p; if (best.acc <= 20) done(); }, e => { geo.clear(h); rej(new Error(geoErr(e))); });
    const done = () => { geo.clear(h); clearTimeout(t); best ? res(best) : rej(new Error("Joylashuvni aniqlab bo'lmadi")); }; const t = setTimeout(done, 15000); });
}

/* staff */
VIEWS.xodim = {
  html() {
    const last = new Map(); for (const l of D.locs) last.set(l.staff_id, l);
    return `<div class="vh"><h1>Xodimlar</h1><button class="btn pri" data-a="sNew">+ Xodim qo'shish</button></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Ism</th><th>Lavozim</th><th>Login</th><th>Telefon</th><th>Holat</th></tr></thead><tbody>
      ${D.staff.map(s => `<tr class="click${s.active ? '' : ' stale'}" data-a="sEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${RL[s.role]}</td><td>${esc(s.login || (s.role === 'rahbar' ? '(email)' : '—'))}</td><td>${esc(s.phone || '')}</td><td>${s.active ? '<span class="bdg ok">Faol</span>' : '<span class="bdg bad">O\'chirilgan</span>'}</td></tr>`).join('')}</tbody></table></div>
      <p class="note" style="margin-top:16px">Har bir xodimga login va parol berasiz. Xodim telefonida shu sayt manzilini ochib, login-parol bilan kiradi va «Bosh ekranga qo'shish» orqali ilova sifatida o'rnatadi.</p>`;
  },
};
function staffSheet(id) {
  const s = id ? M.staff.get(id) : null, roles = S.role === 'rahbar' ? ['operator', 'agent', 'driver'] : ['agent', 'driver'];
  const canEdit = !s ? true : S.role === 'rahbar' ? (s.role !== 'rahbar' || s.id === S.me.id) : roles.includes(s.role);
  openSheet(`${shHead(s ? s.name : 'Yangi xodim')}<div class="sh-b">
    <label class="fld"><span>Ism familiya</span><input id="s_name" value="${esc(s?.name || '')}"${canEdit ? '' : ' readonly'}></label>
    <div class="row2">${s?.role === 'rahbar' ? '' : `<label class="fld"><span>Lavozim</span><select id="s_role"${canEdit ? '' : ' disabled'}>${opts(roles.map(r => [r, RL[r]]), s?.role || 'agent')}</select></label>`}
    <label class="fld"><span>Telefon</span><input id="s_phone" type="tel" value="${esc(s?.phone || '')}"${canEdit ? '' : ' readonly'}></label></div>
    ${s ? `<p class="mut">Login: <b>${esc(s.login || '—')}</b></p>` : `<div class="row2"><label class="fld"><span>Login (lotin harflari, raqam)</span><input id="s_login" autocapitalize="none" spellcheck="false" placeholder="masalan: aziz"></label>
      <label class="fld"><span>Parol (kamida 8 belgi)</span><input id="s_pass" type="text" autocomplete="new-password"></label></div>`}
    ${s && canEdit && s.role !== 'rahbar' ? `<div class="row2"><label class="fld"><span>Yangi parol</span><input id="s_np" type="text" autocomplete="new-password" placeholder="kamida 8 belgi"></label><div class="fld"><span>&nbsp;</span><button class="btn" data-a="sPass" data-id="${esc(s.id)}">Parolni almashtirish</button></div></div>` : ''}
    </div><div class="sh-f">${s && canEdit && s.role !== 'rahbar' ? `<button class="btn danger" data-a="sActive" data-id="${esc(s.id)}">${s.active ? "O'chirish" : 'Qayta yoqish'}</button>` : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button>${canEdit ? `<button class="btn pri" data-a="sSave" data-id="${esc(id || '')}">Saqlash</button>` : ''}</div>`);
}

/* ---------- money ---------- */
const onHand = id => { const c = D.cash.get(id); return c ? c.got - c.gave : 0; };
const delBtn = (a, id) => `<button class="btn sm danger" data-a="${a}" data-id="${esc(id)}">O'chirish</button>`;
VIEWS.kassa = {
  html() {
    const m = S.month, by = k => sum(D.pays.filter(p => p.method === k), p => p.amount), inc = by('cash') + by('transfer') + by('click'), xs = sum(D.exps, e => e.amount);
    const hold = D.staff.filter(s => s.role !== 'rahbar' && D.cash.get(s.id) && (D.cash.get(s.id).got || D.cash.get(s.id).gave)).sort((a, b) => onHand(b.id) - onHand(a.id));
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id));
    return `<div class="vh"><h1>Kassa</h1><button class="btn" data-a="kHand">Naqd topshirildi</button><button class="btn" data-a="kExp">+ Xarajat</button><button class="btn pri" data-a="kPay">+ To'lov</button></div>
      <div class="tools">${monthSel()}</div>${closedNote(m)}
      <section class="kpis"><div class="kpi"><span>Naqd</span><b>${fm(by('cash'))}</b></div><div class="kpi"><span>O'tkazma</span><b>${fm(by('transfer'))}</b></div><div class="kpi"><span>Click / Payme</span><b>${fm(by('click'))}</b></div>
      <div class="kpi"><span>Tushum − xarajat</span><b class="acc">${fm(inc - xs)}</b><small>Tushum ${fm(inc)} · xarajat ${fm(xs)}</small></div></section>
      <section class="sec"><h2>Xodimlar qo'lidagi naqd pul</h2><p class="sub">Yig'ilgan naqd minus kassaga topshirilgan, butun davr uchun</p>
      ${hold.length ? `<table class="stack"><thead><tr><th>Xodim</th><th class="n">Yig'gan naqd</th><th class="n">Topshirgan</th><th class="n">Qo'lida</th><th></th></tr></thead><tbody>${hold.map(s => { const c = D.cash.get(s.id), h = c.got - c.gave;
        return `<tr><td><b>${esc(s.name)}</b> <small>${RL[s.role]}</small></td><td class="n">${fm(c.got)}</td><td class="n">${fm(c.gave)}</td><td class="n"><b class="${h > 0.5 ? 'red' : ''}">${fm(h)}</b></td><td>${h > 0.5 ? `<button class="btn sm" data-a="kHand" data-id="${esc(s.id)}">Qabul qildim</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Hali hech kim naqd yig\'magan</p>'}</section>
      <section class="sec"><h2>Qarzdor do'konlar</h2><p class="sub">Jami qarz: <b>${fm(sum(debtors, c => debtOf(c.id)))}</b> so'm · ${debtors.length} ta do'kon</p>
      ${debtors.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Agent</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th><th></th></tr></thead><tbody>${debtors.slice(0, 50).map(c => `<tr><td><b>${esc(c.name)}</b><br><small>${esc([c.district, c.phone].filter(Boolean).join(' · '))}</small></td><td>${c.agent_id ? esc(sName(c.agent_id)) : '—'}</td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n"><b class="red">${fm(debtOf(c.id))}</b></td><td><button class="btn sm" data-a="kPay" data-id="${esc(c.id)}">To'lov</button></td></tr>`).join('')}</tbody></table>${debtors.length > 50 ? '<p class="mut">Eng katta 50 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Qarzdor do\'kon yo\'q</p>'}</section>
      <section class="sec"><h2>To'lovlar · ${monthName(m)}</h2>${D.pays.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mijoz</th><th>Usul</th><th>Kim oldi</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.pays.slice(0, 300).map(p => `<tr><td>${dFull(p.date)}</td><td>${esc(cName(p.client_id))}${p.note ? `<br><small>${esc(p.note)}</small>` : ''}</td><td>${esc(PM[p.method] || p.method)}</td><td>${p.staff_id ? esc(sName(p.staff_id)) : 'Ofis'}</td><td class="n">${fm(p.amount)}</td><td>${delBtn('kPayDel', p.id)}</td></tr>`).join('')}</tbody></table>${D.pays.length > 300 ? '<p class="mut">Oxirgi 300 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Bu oyda to\'lov yo\'q</p>'}</section>
      <section class="sec"><h2>Xarajatlar · ${monthName(m)}</h2>${D.exps.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Turi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.exps.map(e => `<tr><td>${dFull(e.date)}</td><td>${esc(e.category)}</td><td>${esc(e.note || '')}</td><td class="n">${fm(e.amount)}</td><td>${delBtn('kExpDel', e.id)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jami</td><td></td><td></td><td class="n">${fm(xs)}</td><td></td></tr></tfoot></table>` : '<p class="empty">Bu oyda xarajat kiritilmagan</p>'}</section>
      ${D.hands.length ? `<section class="sec"><h2>Kassaga topshirilgan naqd · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Sana</th><th>Kim topshirdi</th><th>Kim qabul qildi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${esc(sName(h.staff_id))}</td><td>${h.created_by ? esc(sName(h.created_by)) : '—'}</td><td>${esc(h.note || '')}</td><td class="n">${fm(h.amount)}</td><td>${delBtn('kHandDel', h.id)}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  },
};
VIEWS.hisob = {
  html() {
    const me = S.me.id, c = D.cash.get(me) || { got: 0, gave: 0 }, t0 = new Date(dayRange(today())[0]);
    const dl = D.orders.filter(o => o.driver_id === me && o.status === 'delivered' && new Date(o.delivered_at) >= t0);
    const by = k => sum(D.pays.filter(p => p.method === k), p => p.amount), sale = sum(dl, o => o.total), got = sum(D.pays, p => p.amount);
    return `<div class="vh"><h1>Kassam</h1></div><section class="kpis">
      <div class="kpi"><span>Qo'limdagi naqd</span><b class="acc">${fm(c.got - c.gave)}</b><small>so'm · kassaga topshirganingizda ofis belgilaydi</small></div>
      <div class="kpi"><span>Bugun yetkazildi</span><b>${dl.length}</b><small>${fm(sale)} so'm</small></div>
      <div class="kpi"><span>Bugun olingan pul</span><b>${fm(got)}</b><small>Naqd ${fm(by('cash'))} · O'tkazma ${fm(by('transfer'))} · Click ${fm(by('click'))}</small></div>
      <div class="kpi"><span>Bugun qarzga berildi</span><b class="${sale - got > 0.5 ? 'red' : ''}">${fm(Math.max(0, sale - got))}</b><small>so'm</small></div></section>
      <section class="sec"><h2>Bugungi to'lovlar</h2>${D.pays.length ? `<table class="stack"><thead><tr><th>Mijoz</th><th>Usul</th><th class="n">Summa</th></tr></thead><tbody>${D.pays.map(p => `<tr><td>${esc(cName(p.client_id))}</td><td>${esc(PM[p.method])}</td><td class="n">${fm(p.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Bugun to\'lov olinmagan</p>'}</section>
      <section class="sec"><h2>Kassaga topshirganlarim</h2>${D.hands.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Kim qabul qildi</th><th class="n">Summa</th></tr></thead><tbody>${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${h.created_by ? esc(sName(h.created_by)) : 'Ofis'}</td><td class="n">${fm(h.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Hali topshirilmagan</p>'}</section>`;
  },
};
function paySheet(cid = '') {
  S.od = { id: '', client_id: cid, pick: '', ro: false };
  const takers = D.staff.filter(s => s.active && (s.role === 'driver' || s.role === 'agent'));
  openSheet(`${shHead("To'lov qabul qilish")}<div class="sh-b">
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="p_amt" inputmode="numeric" value="${cid && debtOf(cid) > 0.5 ? fmi(debtOf(cid)) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="p_date" value="${today()}"></label></div>
    <div class="row2"><label class="fld"><span>Usul</span><select id="p_m">${opts(Object.entries(PM), 'cash')}</select></label>
    <label class="fld"><span>Pulni kim oldi</span><select id="p_st">${opts(takers.map(s => [s.id, `${s.name} (${RL[s.role]})`]), '', 'Ofis (kassaga tushdi)')}</select></label></div>
    <p class="mut" style="margin:0;font-size:13px">Naqd pulni dostavshik yoki agent olgan bo'lsa, uni tanlang: pul uning qo'lida hisoblanadi, kassaga topshirgach «Naqd topshirildi» bilan belgilaysiz.</p>
    <label class="fld"><span>Izoh</span><input id="p_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kPaySave">Saqlash</button></div>`);
}
async function paySave(btn) {
  const cid = S.od?.client_id, amt = num($('#p_amt').value);
  if (!cid) return toast('Mijozni tanlang', 1);
  if (!(amt > 0)) return toast('Summani kiriting', 1);
  await busy(btn, async () => {
    await q(sb.from('payments').insert({ client_id: cid, amount: amt, date: $('#p_date').value || today(), method: $('#p_m').value, staff_id: $('#p_st').value || null, note: $('#p_note').value.trim() || null }));
    closeSheet(); toast(`To'lov saqlandi: ${cName(cid)}, ${fm(amt)} so'm`); await load('pays', 'debts', 'cash'); render();
  });
}
function expSheet() {
  openSheet(`${shHead("Xarajat qo'shish")}<div class="sh-b"><div class="row2"><label class="fld"><span>Turi</span><select id="e_cat">${opts(EXP.map(x => [x, x]), EXP[0])}</select></label><label class="fld"><span>Sana</span><input type="date" id="e_date" value="${today()}"></label></div>
    <label class="fld"><span>Summa, so'm</span><input id="e_amt" inputmode="numeric"></label><label class="fld"><span>Izoh</span><input id="e_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kExpSave">Saqlash</button></div>`);
}
async function expSave(btn) {
  const amt = num($('#e_amt').value); if (!(amt > 0)) return toast('Summani kiriting', 1);
  await busy(btn, async () => { await q(sb.from('expenses').insert({ category: $('#e_cat').value, date: $('#e_date').value || today(), amount: amt, note: $('#e_note').value.trim() || null })); closeSheet(); toast('Xarajat saqlandi'); await load('exps'); render(); });
}
function handSheet(sid = '') {
  const l = D.staff.filter(s => s.active && s.role !== 'rahbar').sort((a, b) => onHand(b.id) - onHand(a.id));
  openSheet(`${shHead('Naqd pul topshirildi')}<div class="sh-b"><p class="note" style="margin:0">Dostavshik yoki agent yig'gan naqd pulni kassaga topshirganini yozing. Uning qo'lidagi qoldiq shuncha kamayadi.</p>
    <label class="fld"><span>Kim topshirdi</span><select id="h_st">${opts(l.map(s => [s.id, `${s.name} · qo'lida ${fm(onHand(s.id))}`]), sid, 'Tanlang')}</select></label>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="h_amt" inputmode="numeric" value="${sid && onHand(sid) > 0.5 ? fmi(onHand(sid)) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="h_date" value="${today()}"></label></div>
    <label class="fld"><span>Izoh</span><input id="h_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kHandSave">Saqlash</button></div>`);
}
async function handSave(btn) {
  const sid = $('#h_st').value, amt = num($('#h_amt').value);
  if (!sid) return toast('Kim topshirganini tanlang', 1); if (!(amt > 0)) return toast('Summani kiriting', 1);
  if (amt > onHand(sid) + 0.5 && !(await ask(`${sName(sid)} qo'lida ${fm(onHand(sid))} so'm hisoblangan, siz ${fm(amt)} so'm yozyapsiz. Shunday saqlansinmi?`))) return;
  await busy(btn, async () => { await q(sb.from('handovers').insert({ staff_id: sid, amount: amt, date: $('#h_date').value || today(), note: $('#h_note').value.trim() || null })); closeSheet(); toast(`Qabul qilindi: ${sName(sid)}, ${fm(amt)} so'm`); await load('hands', 'cash'); render(); });
}

/* ---------- stock ---------- */
function lowStock() {
  if (![...D.stock.values()].some(s => s.in)) return '';
  const low = D.products.filter(p => p.active).map(p => { const s = D.stock.get(p.id) || { in: 0, out: 0, res: 0 }; return [p, s.in - s.out - s.res]; }).filter(x => x[1] <= 0);
  return low.length ? `<p class="note"><b class="red">Omborda tugagan yoki yetmaydi:</b> ${low.map(([p, f]) => `${esc(p.name)} (${fm(f)})`).join(', ')} · <a href="#ombor">Ombor</a></p>` : '';
}
VIEWS.ombor = {
  html() {
    const rows = D.products.map(p => { const s = D.stock.get(p.id) || { in: 0, out: 0, res: 0 }; return { p, s, q: s.in - s.out, f: s.in - s.out - s.res }; });
    const started = rows.some(r => r.s.in);
    return `<div class="vh"><h1>Ombor</h1><button class="btn" data-a="pNew">+ Mahsulot</button><button class="btn pri" data-a="rNew">+ Zavoddan kirim</button></div>
      ${started ? '' : `<p class="note">Hali kirim kiritilmagan. Ombordagi joriy qoldiqni «+ Zavoddan kirim» orqali bir marta kiriting (izohga «Boshlang'ich qoldiq» deb yozing). Keyin har bir yetkazish qoldiqni o'zi kamaytiradi.</p>`}
      <table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Kirim</th><th class="n">Chiqim</th><th class="n">Qoldiq</th><th class="n">Buyurtmalarda band</th><th class="n">Bo'sh qoldiq</th></tr></thead><tbody>
      ${rows.filter(r => r.p.active || r.q).map(r => `<tr><td><b>${esc(r.p.name)}</b> <small>${esc(r.p.unit || '')}</small></td><td class="n">${fm(r.s.in)}</td><td class="n">${fm(r.s.out)}</td><td class="n"><b>${fm(r.q)}</b></td><td class="n">${fm(r.s.res)}</td><td class="n"><b class="${started && r.f <= 0 ? 'red' : ''}">${fm(r.f)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Qoldiq qiymati (tannarxda)</td><td></td><td></td><td class="n">${fm(sum(rows, r => Math.max(0, r.q) * (D.costs.get(r.p.id) || 0)))} so'm</td><td></td><td></td></tr></tfoot></table>
      <p class="mut" style="font-size:13px">Chiqim: yetkazilgan va yo'ldagi buyurtmalar. Band: yangi va tasdiqlangan, hali ombordan chiqmagan buyurtmalar.</p>
      <section class="sec" style="margin-top:30px"><h2>Mahsulotlar va narxlar</h2><p class="sub">Yangi narx keyingi buyurtmalarga qo'llanadi; yozilgan buyurtmalar o'z narxida qoladi. Tannarxni faqat ofis ko'radi.</p>
      <table class="stack"><thead><tr><th>Mahsulot</th><th>Birlik</th><th class="n">Sotish narxi</th><th class="n">Tannarx</th><th class="n">Ustama</th><th>Holat</th></tr></thead><tbody>
      ${D.products.map(p => { const c = D.costs.get(p.id) || 0, mg = +p.price - c; return `<tr class="click${p.active ? '' : ' stale'}" data-a="pEdit" data-id="${esc(p.id)}"><td><b>${esc(p.name)}</b>${p.short ? ` <small>${esc(p.short)}</small>` : ''}</td><td>${esc(p.unit)}</td><td class="n">${fm(p.price)}</td><td class="n">${c ? fm(c) : '—'}</td><td class="n${c && mg <= 0 ? ' red' : ''}">${c ? `${fm(mg)} <small>${Math.round(mg / +p.price * 100)}%</small>` : '—'}</td><td>${p.active ? '<span class="bdg ok">Sotuvda</span>' : '<span class="bdg bad">To\'xtatilgan</span>'}</td></tr>`; }).join('')}</tbody></table></section>
      <section class="sec"><h2>Kirimlar tarixi</h2>${D.receipts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mahsulotlar</th><th>Izoh</th><th>Kim kiritdi</th><th></th></tr></thead><tbody>
      ${D.receipts.map(r => `<tr><td>${dFull(r.date)}</td><td>${esc((r.receipt_items || []).map(i => `${pShort(i.product_id)} × ${fm(i.qty)}`).join(', '))}</td><td>${esc(r.note || '')}</td><td>${r.created_by ? esc(sName(r.created_by)) : '—'}</td><td>${delBtn('rDel', r.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Kirimlar yo\'q</p>'}</section>`;
  },
};
function recSheet() {
  openSheet(`${shHead('Zavoddan kirim')}<div class="sh-b">
    <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="r_date" value="${today()}"></label><label class="fld"><span>Hujjat yoki izoh</span><input id="r_note" placeholder="Nakladnoy raqami"></label></div>
    <div class="fld"><span>Kelgan miqdor (xatoni tuzatish uchun minus bilan kiriting)</span>${itemsHtml([], { stock: true })}</div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rSave">Saqlash</button></div>`);
}
async function recSave(btn) {
  const items = readItems(true).filter(i => i.qty !== 0).map(i => ({ product_id: i.product_id, qty: i.qty }));
  if (!items.length) return toast('Kamida bitta mahsulot miqdorini kiriting', 1);
  await busy(btn, async () => { await q(sb.rpc('save_receipt', { p: { date: $('#r_date').value || today(), note: $('#r_note').value.trim(), items } })); closeSheet(); toast('Kirim saqlandi'); await load('receipts', 'stock'); render(); });
}
function prodSheet(id) {
  const p = id ? M.products.get(id) : { name: '', short: '', unit: 'blok', price: 0, sort: D.products.length + 1, active: true };
  openSheet(`${shHead(id ? p.name : 'Yangi mahsulot')}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="pr_name" value="${esc(p.name)}"></label>
    <div class="row2"><label class="fld"><span>Qisqa nomi</span><input id="pr_short" value="${esc(p.short || '')}" placeholder="0.5L"></label><label class="fld"><span>O'lchov birligi</span><select id="pr_unit">${opts(['blok', 'dona', 'quti', 'litr'].map(x => [x, x]), p.unit)}</select></label></div>
    <div class="row2"><label class="fld"><span>Sotish narxi, so'm</span><input id="pr_price" inputmode="numeric" value="${p.price ? fmi(p.price) : ''}"></label><label class="fld"><span>Tannarx (zavod narxi), so'm</span><input id="pr_cost" inputmode="numeric" value="${D.costs.get(p.id) ? fmi(D.costs.get(p.id)) : ''}"></label></div>
    <label class="fld"><span>Ro'yxatdagi o'rni</span><input id="pr_sort" inputmode="numeric" value="${esc(p.sort ?? '')}"></label>
    <label class="chk"><input type="checkbox" id="pr_act"${p.active ? ' checked' : ''}> Sotuvda (agentlar buyurtmaga qo'sha oladi)</label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="pSave" data-id="${esc(id || '')}">Saqlash</button></div>`);
}
async function prodSave(id, btn) {
  const name = $('#pr_name').value.trim(), price = num($('#pr_price').value), cost = num($('#pr_cost').value);
  if (!name) return toast('Mahsulot nomini kiriting', 1);
  if (!(price > 0)) return toast('Sotish narxini kiriting', 1);
  if (cost < 0) return toast("Tannarx manfiy bo'lishi mumkin emas", 1);
  if (cost && cost >= price && !(await ask(`Sotish narxi (${fm(price)}) tannarxdan (${fm(cost)}) past yoki teng. Shunday saqlansinmi?`))) return;
  const row = { name, short: $('#pr_short').value.trim() || null, unit: $('#pr_unit').value, price, sort: parseInt($('#pr_sort').value, 10) || 99, active: $('#pr_act').checked };
  await busy(btn, async () => {
    const pid = id ? (await q(sb.from('products').update(row).eq('id', id).select('id').single())).id : (await q(sb.from('products').insert(row).select('id').single())).id;
    await q(sb.from('product_costs').upsert({ product_id: pid, cost }, { onConflict: 'product_id' }));
    closeSheet(); toast(id ? 'Mahsulot saqlandi' : `Mahsulot qo'shildi: ${name}`); await load('products', 'costs', 'stock'); render();
  });
}

/* ---------- dashboard and plan ---------- */
const bepOf = () => +(D.plan?.bep ?? D.prevPlan?.bep ?? 50000000);
const planSum = pl => pl ? sum(D.products, p => (+pl.items?.[p.id] || 0) * +p.price) : 0;
const pctTxt = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
// days of the month gone by: all of a past month, none of a future one
const elapsed = m => { const c = today().slice(0, 7); return m === c ? +today().slice(8, 10) : m < c ? dim(m) : 0; };
const bar = (r, cls, m) => `<div class="bar"><i class="${cls}" style="width:${Math.min(100, Math.max(0, r * 100))}%"></i>${m === today().slice(0, 7) ? `<em style="left:${elapsed(m) / dim(m) * 100}%" title="Oyning o'tgan qismi"></em>` : ''}</div>`;
function dailyBars(F, m, perDay = 0) {
  const days = dim(m), bd = Array.from({ length: days }, (x, i) => ({ d: i + 1, v: +F.days[i + 1] || 0, we: new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, i + 1).getDay() === 0 }));
  const mx = Math.max(1, perDay * 1.15, ...bd.map(x => x.v)), on = bd.filter(x => x.v > 0).length;
  return `<p class="sub">${on ? `O'rtacha kuniga ${fm(F.sales / on)} so'm (savdo bo'lgan ${on} kun)` : "Bu oyda hali savdo yo'q"}</p>
    <div class="cols" role="img" aria-label="Kunlik savdo ustunlari">${bd.map((x, i) => `<div class="col${x.we ? ' we' : ''}${i === 0 || (i + 1) % 5 === 0 ? ' lb' : ''}" title="${x.d}-kun: ${fm(x.v)} so'm"><i style="height:${x.v / mx * 100}%"></i><span>${x.d}</span></div>`).join('')}${perDay ? `<div class="pline" style="bottom:${perDay / mx * 100}%"><b>Kunlik reja ${fm(perDay)}</b></div>` : ''}</div>
    <div class="legend"><span>Och rangli ustun: yakshanba</span><span>Faqat yetkazilgan buyurtmalar</span></div>`;
}
const weekSums = F => { const w = [0, 0, 0, 0], k = [0, 0, 0, 0];
  for (const [d, v] of Object.entries(F.days)) w[weekIx(+d)] += +v || 0;
  for (const [d, v] of Object.entries(F.paydays || {})) k[weekIx(+d)] += sum(Object.values(v), x => x);
  return { w, k }; };

VIEWS.panel = {
  html() {
    const m = S.month, F = D.rep, cur = m === today().slice(0, 7), days = dim(m), el = elapsed(m), owner = S.role === 'rahbar';
    const pl = D.plan, ps = planSum(pl), pct = ps ? F.sales / ps : 0, fc = cur && el ? F.sales / el * days : 0;
    const inc = F.pay.cash + F.pay.transfer + F.pay.click, gr = +F.gross || 0, exp = +F.exp || 0, bep = bepOf();
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id)), dsum = sum(debtors, c => debtOf(c.id));
    const pend = D.orders.filter(o => ACTIVE.includes(o.status)), t0 = new Date(dayRange(today())[0]);
    const { w, k } = weekSums(F);
    const ags = staffBy('agent').map(a => ({ a, ...(F.ag[a.id] || { n: 0, s: 0, akb: 0 }), pl: +pl?.agents?.[a.id] || 0 })).sort((x, y) => y.s - x.s), na = F.ag['-'];
    return `<div class="vh"><h1>Panel</h1>${monthSel(true)}<button class="btn" data-a="xlsx">Excel'ga yuklab olish</button></div>${closedNote(m)}${lowStock()}
      <section class="kpis">
      <div class="kpi"><span>Savdo · ${monthName(m)}</span><b class="acc">${fm(F.sales)}</b><small>${ps ? `Reja ${fm(ps)} · <b>${pctTxt(F.sales, ps)}</b>` : 'Reja kiritilmagan'}${fc ? ` · prognoz ${fm(fc)}` : ''}</small>${ps ? bar(pct, rate(pct, m)[0], m) : ''}</div>
      <div class="kpi"><span>Pul tushumi</span><b>${fm(inc)}</b><small>Naqd ${fm(F.pay.cash)} · O'tkazma ${fm(F.pay.transfer)} · Click ${fm(F.pay.click)}</small></div>
      <div class="kpi"><span>Mijozlar qarzi (jami)</span><b class="${dsum > 0.5 ? 'red' : ''}">${fm(dsum)}</b><small>${debtors.length} ta qarzdor do'kon</small></div>
      ${owner ? `<div class="kpi"><span>Yalpi foyda</span><b>${fm(gr)}</b><small>${gr >= bep ? `<span class="grn">BEP yutildi, ortiqcha ${fm(gr - bep)}</span>` : `BEP ${fm(bep)} uchun yana ${fm(bep - gr)}`}${exp ? ` · xarajat ${fm(exp)} · sof ${fm(gr - exp)}` : ''}</small>${bar(bep ? gr / bep : 0, gr >= bep ? 'ok' : 'warn')}</div>`
        : `<div class="kpi"><span>Jarayondagi buyurtmalar</span><b>${pend.length}</b><small>${fm(sum(pend, o => o.total))} so'm</small></div>`}
      </section>
      <div class="grid2"><section class="sec"><h2>Kunlik savdo</h2>${dailyBars(F, m, ps / days)}</section>
      <section class="sec"><h2>Haftalar kesimida</h2><p class="sub">1-hafta: 1–7, 2: 8–14, 3: 15–21, 4: 22–${days}</p>
      <table class="stack"><thead><tr><th>Hafta</th><th class="n">Reja</th><th class="n">Savdo</th><th class="n">Tushum</th><th class="n">Savdo − tushum</th></tr></thead><tbody>
      ${WW.map((x, i) => `<tr><td>${i + 1}-hafta</td><td class="n">${fm(ps * x)}</td><td class="n">${fm(w[i])}</td><td class="n">${fm(k[i])}</td><td class="n ${w[i] - k[i] > 0.5 ? 'red' : 'grn'}">${fm(w[i] - k[i])}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${fm(ps)}</td><td class="n">${fm(F.sales)}</td><td class="n">${fm(inc)}</td><td class="n">${fm(F.sales - inc)}</td></tr></tfoot></table></section></div>
      <section class="sec"><h2>Mahsulotlar: reja va fakt</h2><p class="sub">${cur ? `Oyning ${Math.round(el / days * 100)}% qismi o'tdi, chiziq shu joyni ko'rsatadi` : el ? "Oy yakuni bo'yicha" : 'Oy hali boshlanmagan'}</p>
      ${D.products.map(p => { const q = F.prod[p.id]?.q || 0, pq = +pl?.items?.[p.id] || 0; if (!q && !pq) return ''; const r = pq ? q / pq : 0, [c, t] = pq ? rate(r, m) : ['warn', 'Rejasiz'];
        return `<div class="prow"><div class="nm">${esc(p.name)}<small>${fm(q)} / ${fm(pq)} ${esc(p.unit || '')}</small></div>${bar(r, c, pq ? m : '')}<div><b>${pq ? pctTxt(q, pq) : ''}</b> <span class="bdg ${c}">${t}</span></div></div>`; }).join('') || '<p class="empty">Ma\'lumot yo\'q</p>'}</section>
      <div class="grid2"><section class="sec"><h2>Agentlar</h2><p class="sub">AKB: shu oyda xarid qilgan do'konlar soni</p>
      ${ags.length ? `<table class="stack"><thead><tr><th>Agent</th><th class="n">Buyurtma</th><th class="n">AKB</th><th class="n">Savdo</th><th class="n">Reja</th></tr></thead><tbody>
      ${ags.map(r => `<tr><td>${esc(r.a.name)}</td><td class="n">${r.n}</td><td class="n">${r.akb}</td><td class="n">${fm(r.s)}</td><td class="n">${r.pl ? `${pctTxt(r.s, r.pl)} <small>${fm(r.pl)}</small>` : '—'}</td></tr>`).join('')}
      ${na?.n ? `<tr><td class="mut">Agentsiz (ofis)</td><td class="n">${na.n}</td><td class="n">${na.akb}</td><td class="n">${fm(na.s)}</td><td class="n">—</td></tr>` : ''}</tbody></table>` : '<p class="empty">Agentlar qo\'shilmagan</p>'}</section>
      <section class="sec"><h2>Bugungi yetkazish</h2><p class="sub">${dFull(today())} · qo'lidagi naqd: hali kassaga topshirilmagan pul</p>
      ${staffBy('driver').length ? `<table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Kutilmoqda</th><th class="n">Yo'lda</th><th class="n">Yetkazildi</th><th class="n">Qo'lidagi naqd</th></tr></thead><tbody>
      ${staffBy('driver').map(d => { const mine = D.orders.filter(o => o.driver_id === d.id); return `<tr><td>${esc(d.name)}</td><td class="n">${mine.filter(o => o.status === 'confirmed').length}</td><td class="n">${mine.filter(o => o.status === 'onway').length}</td><td class="n">${mine.filter(o => o.status === 'delivered' && new Date(o.delivered_at) >= t0).length}</td><td class="n"><b>${fm(onHand(d.id))}</b></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Dostavshiklar qo\'shilmagan</p>'}
      <p style="margin-top:14px"><a href="#buyurtma">Jarayonda: ${pend.filter(o => o.status === 'new').length} yangi, ${pend.filter(o => o.status === 'confirmed').length} tasdiqlangan, ${pend.filter(o => o.status === 'onway').length} yo'lda</a></p></section></div>
      <section class="sec"><h2>Eng katta qarzdorlar</h2>${debtors.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Tuman</th><th>Agent</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th></tr></thead><tbody>
      ${debtors.slice(0, 10).map(c => `<tr class="click" data-a="cEdit" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b></td><td>${esc(c.district || '')}</td><td>${c.agent_id ? esc(sName(c.agent_id)) : '—'}</td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n red"><b>${fm(debtOf(c.id))}</b></td></tr>`).join('')}</tbody></table>
      <p><a href="#kassa">Barcha qarzdorlar: Kassa</a></p>` : '<p class="empty">Qarzdor do\'kon yo\'q</p>'}</section>`;
  },
};

VIEWS.natija = {
  html() {
    const me = S.me.id, m = S.month, F = D.rep, g = F.ag[me] || { n: 0, s: 0, akb: 0 }, pl = D.target;
    const myc = D.clients.filter(c => c.agent_id === me && c.active !== false), nw = myc.filter(c => c.created_at && ymd(new Date(c.created_at)).startsWith(m)).length;
    const debtors = myc.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id));
    return `<div class="vh"><h1>Natijam</h1>${monthSel()}</div>
      <section class="kpis"><div class="kpi"><span>Savdom · ${monthName(m)}</span><b class="acc">${fm(g.s)}</b><small>${pl ? `Reja ${fm(pl)} · <b>${pctTxt(g.s, pl)}</b>` : 'Reja belgilanmagan'}</small>${pl ? bar(g.s / pl, rate(g.s / pl, m)[0], m) : ''}</div>
      <div class="kpi"><span>Yetkazilgan buyurtmalar</span><b>${g.n}</b><small>O'rtacha ${fm(g.n ? g.s / g.n : 0)} so'm</small></div>
      <div class="kpi"><span>AKB (xarid qilgan do'konlar)</span><b>${g.akb} / ${myc.length}</b><small>Shu oyda yangi do'konlar: ${nw}</small></div>
      <div class="kpi"><span>Do'konlarim qarzi</span><b class="${debtors.length ? 'red' : ''}">${fm(sum(debtors, c => debtOf(c.id)))}</b><small>${debtors.length} ta qarzdor</small></div></section>
      <section class="sec"><h2>Kunlik savdom</h2>${dailyBars(F, m, pl / dim(m))}</section>
      <section class="sec"><h2>Mahsulotlar bo'yicha</h2>${D.products.map(p => { const q = F.ap[me]?.[p.id] || 0; return q ? `<div class="prow" style="grid-template-columns:1fr auto"><div class="nm">${esc(p.name)}</div><b>${fm(q)} ${esc(p.unit || '')}</b></div>` : ''; }).join('') || '<p class="empty">Bu oyda yetkazilgan savdo yo\'q</p>'}</section>
      ${debtors.length ? `<section class="sec"><h2>Qarzdor do'konlarim</h2><table class="stack"><thead><tr><th>Do'kon</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th></tr></thead><tbody>
      ${debtors.map(c => `<tr class="click" data-a="cEdit" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b><br><small>${esc(c.phone || '')}</small></td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n red">${fm(debtOf(c.id))}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  },
};

VIEWS.reja = {
  html() {
    const m = S.month, pl = D.plan, F = D.rep, owner = S.role === 'rahbar';
    const head = `<div class="vh"><h1>Sotuv rejasi</h1>${monthSel(true)}${isClosed(m) ? '' : `<button class="btn pri" data-a="plEdit">${pl ? 'Rejani tahrirlash' : 'Reja tuzish'}</button>`}</div>${closedNote(m)}`;
    if (!pl) return `${head}<p class="empty">${monthName(m)} uchun reja kiritilmagan.${D.prevPlan ? ` Oxirgi reja: ${monthName(D.prevPlan.month)}. «Reja tuzish» oynasida undan nusxa olish yoki o'tgan oy faktidan hisoblash mumkin.` : ''}</p>`;
    const rows = D.products.map(p => { const q = +pl.items?.[p.id] || 0, f = F.prod[p.id] || { q: 0, s: 0 }; return { p, q, ps: q * +p.price, pg: q * (+p.price - (D.costs.get(p.id) || 0)), fq: +f.q, fs: +f.s }; }).filter(r => r.q || r.fq);
    const T = k => sum(rows, r => r[k]), bep = bepOf(), pg = T('pg'), { w } = weekSums(F), ag = staffBy('agent').filter(a => pl.agents?.[a.id] || F.ag[a.id]);
    return `${head}${pl.note ? `<p class="mut">${esc(pl.note)}</p>` : ''}
      <section class="kpis"><div class="kpi"><span>Reja, so'm</span><b>${fm(T('ps'))}</b><small>${fm(T('q'))} birlik</small></div>
      <div class="kpi"><span>Fakt, so'm</span><b class="acc">${fm(T('fs'))}</b><small>${T('ps') ? pctTxt(T('fs'), T('ps')) + ' bajarildi' : ''}</small>${T('ps') ? bar(T('fs') / T('ps'), rate(T('fs') / T('ps'), m)[0], m) : ''}</div>
      ${owner ? `<div class="kpi"><span>Rejadagi yalpi foyda</span><b>${fm(pg)}</b><small>${pg >= bep ? `<span class="grn">BEP (${fm(bep)}) yutiladi, +${fm(pg - bep)}</span>` : `<span class="red">BEP ${fm(bep)} ga ${fm(bep - pg)} yetmaydi</span>`}</small></div>` : ''}</section>
      <table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Narx</th><th class="n">Reja</th><th class="n">Reja, so'm</th><th class="n">Fakt</th><th class="n">Fakt, so'm</th><th class="n">%</th><th>Holat</th></tr></thead><tbody>
      ${rows.map(r => { const x = r.q ? r.fq / r.q : 0, [c, t] = r.q ? rate(x, m) : ['warn', 'Rejasiz']; return `<tr><td><b>${esc(r.p.name)}</b></td><td class="n">${fm(r.p.price)}</td><td class="n">${fm(r.q)}</td><td class="n">${fm(r.ps)}</td><td class="n">${fm(r.fq)}</td><td class="n">${fm(r.fs)}</td><td class="n">${r.q ? pctTxt(r.fq, r.q) : '—'}</td><td><span class="bdg ${c}">${t}</span></td></tr>`; }).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td></td><td class="n">${fm(T('q'))}</td><td class="n">${fm(T('ps'))}</td><td class="n">${fm(T('fq'))}</td><td class="n">${fm(T('fs'))}</td><td class="n">${T('ps') ? pctTxt(T('fs'), T('ps')) : ''}</td><td></td></tr></tfoot></table>
      <div class="grid2" style="margin-top:30px"><section class="sec"><h2>Haftalik taqsimot</h2><p class="sub">Reja haftalarga 22% · 27% · 30% · 21% ulushda bo'linadi</p>
      <table class="stack"><thead><tr><th>Hafta</th><th class="n">Reja, so'm</th><th class="n">Fakt, so'm</th><th class="n">%</th></tr></thead><tbody>
      ${WW.map((x, i) => `<tr><td>${i + 1}-hafta</td><td class="n">${fm(T('ps') * x)}</td><td class="n">${fm(w[i])}</td><td class="n">${pctTxt(w[i], T('ps') * x)}</td></tr>`).join('')}</tbody></table></section>
      ${ag.length ? `<section class="sec"><h2>Agentlar rejasi</h2><table class="stack"><thead><tr><th>Agent</th><th class="n">Reja</th><th class="n">Fakt</th><th class="n">%</th></tr></thead><tbody>
      ${ag.map(a => { const f = F.ag[a.id]?.s || 0, p = +pl.agents?.[a.id] || 0; return `<tr><td>${esc(a.name)}</td><td class="n">${p ? fm(p) : '—'}</td><td class="n">${fm(f)}</td><td class="n">${pctTxt(f, p)}</td></tr>`; }).join('')}</tbody></table></section>` : ''}</div>
      <p class="mut" style="font-size:13px">Fakt: shu oyda yetkazilgan buyurtmalar.${pl.updated_by ? ` Reja oxirgi marta ${tm(pl.updated_at)} da o'zgartirildi: ${esc(sName(pl.updated_by))}.` : ''}</p>`;
  },
};
function planSheet() {
  const m = S.month, p = D.plan || { items: {}, agents: {}, note: '' }, owner = S.role === 'rahbar';
  const bases = Array.from({ length: 12 }, (x, i) => shiftMonth(m, -1 - i));
  openSheet(`${shHead('Reja · ' + monthName(m))}<div class="sh-b">
    <div class="note"><b>Tez hisoblash:</b> tanlangan oy faktiga o'sish foizini qo'shib, mahsulot va agent rejalarini to'ldiradi.
      <div class="row2" style="margin-top:8px"><label class="fld"><span>Asos oy</span><select id="pl_base">${opts(bases.map(x => [x, monthName(x)]), bases[0])}</select></label><label class="fld"><span>O'sish, %</span><input id="pl_g" inputmode="decimal" value="10"></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" type="button" data-a="plCalc">Faktdan hisoblash</button><button class="btn sm" type="button" data-a="plCopy">Asos oy rejasidan nusxa</button></div></div>
    ${owner ? `<label class="fld"><span>BEP: oylik yalpi foyda maqsadi (doimiy xarajatlar), so'm</span><input id="pl_bep" inputmode="numeric" value="${fmi(p.bep ?? bepOf())}"></label>` : ''}
    <div class="fld"><span>Mahsulotlar rejasi (soni)</span><div class="items">${D.products.filter(x => x.active || p.items?.[x.id]).map(x => `<div class="it np" data-p="${esc(x.id)}"><div class="it-n"><b>${esc(x.name)}</b><small>${fm(x.price)} so'm / ${esc(x.unit || 'dona')}</small></div><input class="q" inputmode="numeric" aria-label="${esc(x.name)} rejasi" value="${p.items?.[x.id] || ''}" placeholder="0" style="text-align:right"></div>`).join('')}</div></div>
    ${staffBy('agent').length ? `<div class="fld"><span>Agentlar rejasi, so'm <button class="btn sm" type="button" data-a="plSplit" style="margin-left:8px">Jami rejani teng bo'lish</button></span><div class="items">${staffBy('agent').map(a => `<div class="it np" data-ag="${esc(a.id)}"><div class="it-n"><b>${esc(a.name)}</b></div><input class="aq" inputmode="numeric" aria-label="${esc(a.name)} rejasi" value="${p.agents?.[a.id] ? fmi(p.agents[a.id]) : ''}" placeholder="0" style="text-align:right"></div>`).join('')}</div></div>` : ''}
    <label class="fld"><span>Izoh</span><input id="pl_note" value="${esc(p.note || '')}"></label></div>
    <div class="sh-f"><span class="tot">Jami reja: <b id="pl_tot">0</b> so'm</span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="plSave">Saqlash</button></div>`);
  planTot();
}
function planTot() {
  let t = 0; for (const r of $$('.it[data-p]', sbox)) { const qv = num($('.q', r).value); r.classList.toggle('has', qv > 0); t += qv * (+M.products.get(r.dataset.p)?.price || 0); }
  const el = $('#pl_tot'); if (el) el.textContent = fm(t); return t;
}
async function planCalc(btn) {
  const b = $('#pl_base').value, g = num($('#pl_g').value) / 100;
  await busy(btn, async () => {
    const F = { ...NOREP, ...(await q(sb.rpc('month_report', { m: b }))) };
    if (!F.n) return toast(`${monthName(b)} oyida yetkazilgan savdo yo'q`, 1);
    for (const r of $$('.it[data-p]', sbox)) { const v = F.prod[r.dataset.p]?.q || 0; $('.q', r).value = v ? Math.ceil(v * (1 + g)) : ''; }
    for (const r of $$('.it[data-ag]', sbox)) { const v = F.ag[r.dataset.ag]?.s || 0; $('.aq', r).value = v ? fmi(Math.round(v * (1 + g) / 1000) * 1000) : ''; }
    planTot(); toast(`${monthName(b)} faktiga +${Math.round(g * 100)}% qo'shildi`);
  });
}
async function planCopy(btn) {
  const b = $('#pl_base').value;
  await busy(btn, async () => {
    const p = await q(sb.from('plans').select('*').eq('month', b).maybeSingle());
    if (!p) return toast(`${monthName(b)} uchun reja yo'q`, 1);
    for (const r of $$('.it[data-p]', sbox)) $('.q', r).value = p.items?.[r.dataset.p] || '';
    for (const r of $$('.it[data-ag]', sbox)) { const v = p.agents?.[r.dataset.ag]; $('.aq', r).value = v ? fmi(v) : ''; }
    if (p.bep != null && $('#pl_bep')) $('#pl_bep').value = fmi(p.bep);
    planTot(); toast(`${monthName(b)} rejasidan nusxa olindi`);
  });
}
async function planSave(btn) {
  const items = {}, agents = {};
  for (const r of $$('.it[data-p]', sbox)) { const v = num($('.q', r).value); if (v < 0) return toast("Reja manfiy bo'lishi mumkin emas", 1); if (v) items[r.dataset.p] = v; }
  for (const r of $$('.it[data-ag]', sbox)) { const v = num($('.aq', r).value); if (v < 0) return toast("Reja manfiy bo'lishi mumkin emas", 1); if (v) agents[r.dataset.ag] = v; }
  if (!Object.keys(items).length) return toast('Kamida bitta mahsulot rejasini kiriting', 1);
  const row = { month: S.month, items, agents, note: $('#pl_note').value.trim() || null };
  if ($('#pl_bep')) row.bep = num($('#pl_bep').value); // only the owner sets the break-even target
  await busy(btn, async () => { await q(sb.from('plans').upsert(row, { onConflict: 'month' })); closeSheet(); toast(`${monthName(S.month)} rejasi saqlandi`); await load('plan'); render(); });
}

/* settings */
VIEWS.sozlama = {
  html() {
    const s = D.settings;
    return `<div class="vh"><h1>Sozlamalar</h1></div><div class="sh-b" style="padding:0;max-width:640px">
      <label class="fld"><span>Kompaniya nomi</span><input id="z_co" value="${esc(s.company || '')}"></label>
      <label class="fld"><span>«Keldim» uchun ruxsat etilgan masofa, metr</span><input id="z_r" type="number" min="10" max="500" value="${esc(s.checkin_radius || 30)}"></label>
      <label class="fld"><span>Ombor (marshrut boshlanadigan joy)</span><input id="z_dep" value="${hasLL({ lat: s.depot_lat, lng: s.depot_lng }) ? `${s.depot_lat}, ${s.depot_lng}` : ''}" placeholder="41.2995, 69.2401 yoki Yandex havolasi"></label>
      <label class="chk"><input type="checkbox" id="z_ph"${s.photo_deliver !== false ? ' checked' : ''}> Dostavshik yetkazishda rasm olishi majburiy</label>
      <label class="chk"><input type="checkbox" id="z_ap"${s.agent_price ? ' checked' : ''}> Agent narxni o'zgartira oladi</label>
      <div><button class="btn pri" data-a="zSave">Saqlash</button></div></div>
      <section class="sec" style="margin-top:36px"><h2>Telegram bot</h2>${tgAdmin()}</section>
      <section class="sec" style="margin-top:36px"><h2>Arxiv va joy</h2><div id="arch"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec" style="margin-top:36px"><h2>Sinov ma'lumotlari</h2><div id="demo"><p class="mut">Yuklanmoqda…</p></div></section>`;
  },
  after() { archFill(true); demoFill(); },
};

/* ---------- Telegram: live location keeps arriving while the app is closed ---------- */
const tgLive = l => !!(l?.live_until && new Date(l.live_until) > Date.now());
const tgBadge = l => tgLive(l) ? `<span class="bdg ok">Jonli, ${hm(l.live_until)} gacha</span>` : (l?.linked || l?.tg_user_id) ? '<span class="bdg warn">Ulangan, jonli emas</span>' : '<span class="mut">Ulanmagan</span>';
const TG_HOW = "Telegram'da botni oching: qisqich (📎) → Joylashuv → «Jonli joylashuvni ulashish» → 8 soat.";
function tgAdmin() {
  const bot = D.settings.tg_bot, field = D.staff.filter(s => (s.role === 'agent' || s.role === 'driver') && s.active);
  return `<p class="sub">Agent va dostavshiklar Telegram'da jonli joylashuvni ulashsa, ilova yopiq bo'lsa ham ular xaritada ko'rinib turadi. Bot bir marta ulanadi: BotFather'da bot ochiladi, uning tokeni Supabase'ga sir sifatida kiritiladi (yo'riqnomada qadamma-qadam), keyin shu tugma bosiladi.</p>
    <p>${bot ? `Bot: <a href="https://t.me/${esc(bot)}" target="_blank" rel="noopener"><b>@${esc(bot)}</b></a> <span class="bdg ok">Ulangan</span>` : '<span class="bdg warn">Bot hali ulanmagan</span>'}</p>
    <div class="tools"><button class="btn${bot ? '' : ' pri'}" data-a="tgSetup">${bot ? 'Qayta ulash' : 'Botni ulash'}</button></div>
    ${bot ? `<div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th>Telegram</th><th></th></tr></thead><tbody>${field.map(s => { const l = D.tg.get(s.id); return `<tr><td><b>${esc(s.name)}</b> <span class="tag">${RL[s.role]}</span></td><td>${tgBadge(l)}</td><td>${l?.linked ? `<button class="btn sm" data-a="tgOff" data-id="${esc(s.id)}">Uzish</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="note">Xodim o'zi ulanadi: ilovadagi «Keldim» bo'limida «Telegram'ni ulash» tugmasini bosadi.</p>` : ''}`;
}
// on the staff member's own "Keldim" page
function tgCard() {
  const l = D.tg.get(S.me.id), bot = D.settings.tg_bot;
  if (!bot && !l?.tg_user_id) return '';
  const head = `<div class="sec tgc"><h2>Telegram orqali kuzatish</h2>`;
  if (l?.tg_user_id) return `${head}<p>${tgBadge(l)}</p>
    <p class="sub">${tgLive(l) ? "Ilovani yopsangiz ham ofis sizni xaritada ko'radi. Ish tugagach Telegram'da ulashishni to'xtating." : TG_HOW + ' Shunda ilova yopiq bo\'lsa ham ofis sizni xaritada ko\'radi.'}</p>
    <div class="tools">${bot ? `<a class="btn${tgLive(l) ? '' : ' pri'}" href="https://t.me/${esc(bot)}" target="_blank" rel="noopener">Botni ochish</a>` : ''}<button class="btn" data-a="tgOff">Uzish</button></div></div>`;
  return `${head}<p class="sub">Ilova yopiq bo'lsa ham ish vaqtida joylashuvingiz ofisga borib turishi uchun Telegram akkauntingizni bir marta ulang.</p>
    <div id="tg_code"><button class="btn pri" data-a="tgLink">Telegram'ni ulash</button></div></div>`;
}

/* ---------- sample data: made and removed on the server in one step each ---------- */
async function demoFill() {
  let n; try { n = await q(sb.rpc('demo_info')); } catch (e) { const b = $('#demo'); if (b) b.innerHTML = `<p class="red">${esc(errText(e))}</p>`; return; }
  const b = $('#demo'); if (!b) return;
  const has = n.staff || n.clients;
  b.innerHTML = `<p class="sub">Ilovani sinab ko'rish uchun: Toshkent tumanlari bo'yicha 150 ta do'kon (xaritadagi nuqtalari bilan), 4 agent va 3 dostavshik, so'nggi 30 kunlik savdo, to'lov, kirim va xarajatlar, bugungi buyurtmalar va tashriflar. Hammasi «sinov» belgisi bilan yoziladi va bitta tugma bilan o'chiriladi; haqiqiy ma'lumotlaringizga tegilmaydi. Sinov xodimlarining logini yo'q.</p>
    ${has ? `<p>Hozir bazada: <b>${fm(n.clients)}</b> ta sinov do'koni, <b>${fm(n.staff)}</b> ta sinov xodimi, <b>${fm(n.orders)}</b> ta buyurtma, <b>${fm(n.payments)}</b> ta to'lov.</p><button class="btn danger" data-a="dmDrop">Sinov ma'lumotlarini o'chirish</button>`
      : `<button class="btn pri" data-a="dmMake">Sinov ma'lumotlarini yaratish</button>${D.products.some(p => p.active !== false && +p.price > 0) ? '' : '<p class="mut">Avval Ombor bo\'limida mahsulotlar va narxlarni kiriting.</p>'}`}`;
}
async function demoRun(btn, rpc, label) {
  await busy(btn, async () => {
    btn.textContent = label;
    const r = await q(sb.rpc(rpc));
    if (r?.photos?.length) for (let i = 0; i < r.photos.length; i += 100) await q(sb.storage.from('photos').remove(r.photos.slice(i, i + 100)));
    await load(...ALL); render();
    toast(rpc === 'make_demo' ? `Tayyor: ${fm(r.clients)} ta do'kon, ${fm(r.orders)} ta buyurtma, ${fm(r.payments)} ta to'lov yaratildi` : `Sinov ma'lumotlari o'chirildi (${fm(r.rows)} ta yozuv)`);
  });
}

/* ---------- closing months, freeing space ---------- */
const fmBytes = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
const isClosed = m => D.closed.has(m);
const closedNote = m => isClosed(m) ? `<p class="note"><b>${monthName(m)} yopilgan.</b> Bu oyning yozuvlarini o'zgartirib bo'lmaydi${S.role === 'rahbar' ? `; kerak bo'lsa, <a href="#sozlama">Sozlamalar</a>da qayta oching` : ''}.</p>` : '';
const LIMITS = { db: 500 * 1048576, photos: 1024 * 1048576 }; // Supabase free plan
async function archFill(again = false) {
  if (!$('#arch')) return;
  if (again || !D.arch) try { await load('arch'); } catch (e) { const b = $('#arch'); if (b) b.innerHTML = `<p class="red">${esc(errText(e))}</p>`; return; }
  const b = $('#arch'); if (b && D.arch) b.innerHTML = archHtml();
}
function archHtml() {
  const a = D.arch, cur = today().slice(0, 7);
  const meter = (used, lim, label) => { const p = used / lim; return `<div class="fld" style="margin-bottom:12px"><span>${label}: <b>${fmBytes(used)}</b> / ${fmBytes(lim)} (${String(Math.round(p * 1000) / 10).replace('.', ',')}%)</span><div class="bar"><i class="${p > .85 ? 'bad' : p > .6 ? 'warn' : 'ok'}" style="width:${Math.max(.5, Math.min(100, p * 100))}%"></i></div></div>`; };
  return `<p class="sub">Bepul tarifda baza 500 MB, rasmlar 1 GB gacha sig'adi. Eng ko'p joyni rasmlar egallaydi.</p>
    ${meter(+a.db, LIMITS.db, 'Baza')}${meter(+a.photos, LIMITS.photos, `Rasmlar (${fm(a.photo_n)} ta)`)}
    ${a.months.length ? `<table class="stack" style="margin-top:8px"><thead><tr><th>Oy</th><th class="n">Buyurtmalar</th><th class="n">To'lovlar</th><th class="n">Tashriflar</th><th class="n">Rasmlar</th><th>Holat</th><th></th></tr></thead><tbody>
    ${a.months.map(x => { const closed = !!x.closed_at, m = esc(x.month); return `<tr><td><b>${monthName(x.month)}</b></td><td class="n">${fm(x.orders)}</td><td class="n">${fm(x.payments)}</td><td class="n">${fm(x.visits)}</td><td class="n">${x.photo_n ? `${fm(x.photo_n)} ta · ${fmBytes(+x.photo_bytes)}` : '—'}</td>
      <td>${closed ? `<span class="bdg ok">Yopilgan</span> <small>${tm(x.closed_at)}${x.closed_by ? ' · ' + esc(sName(x.closed_by)) : ''}</small>` : x.month < cur ? '<span class="mut">Ochiq</span>' : x.month === cur ? '<span class="mut">Joriy oy</span>' : ''}</td>
      <td><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-a="xlsx" data-id="${m}">Excel</button>${!closed && x.month < cur ? `<button class="btn sm" data-a="arClose" data-id="${m}">Oyni yopish</button>` : ''}${closed ? `<button class="btn sm" data-a="arOpen" data-id="${m}">Qayta ochish</button>` : ''}${closed && x.photo_n ? `<button class="btn sm danger" data-a="arPhotos" data-id="${m}">Rasmlarni o'chirish</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Hali yozuvlar yo\'q</p>'}
    <p class="mut" style="font-size:14px;margin-top:12px"><b>Oyni yopish:</b> tugagan oyning buyurtma, to'lov, xarajat, kirim, kassa topshirish va tashriflarini hech kim o'zgartira olmaydi, orqa sana bilan yangi yozuv ham qo'shib bo'lmaydi. Hisobotlar va qarzlar o'zgarmaydi; kerak bo'lsa, oyni qayta ochasiz.<br>
    <b>Rasmlarni o'chirish</b> (faqat yopilgan oy uchun) joy bo'shatadi: tashrif va yetkazish yozuvlari, vaqti va GPS ma'lumoti qoladi, faqat rasm o'chadi. Avval oyni Excel'ga yuklab oling.</p>`;
}

/* ---------- a month to Excel: every list the office needs to check or keep it ---------- */
async function monthBook(m) {
  const d1 = m + '-01', d2 = shiftMonth(m, 1) + '-01', owner = S.role === 'rahbar', R = Math.round, cl = id => M.clients.get(id) || {};
  const rangeOf = (t, sel = '*') => () => sb.from(t).select(sel).gte('date', d1).lt('date', d2).order('date').order('id');
  const [rep, plan, orders, pays, exps, hands, recs, visits] = await Promise.all([
    q(sb.rpc('month_report', { m })), q(sb.from('plans').select('*').eq('month', m).maybeSingle()),
    all(rangeOf('orders', '*, order_items(*)')), all(rangeOf('payments')), all(rangeOf('expenses')), all(rangeOf('handovers')), all(rangeOf('receipts', '*, receipt_items(*)')), all(rangeOf('visits'))]);
  const F = { ...NOREP, ...rep }, P = D.products, ps = planSum(plan), S1 = (l, f) => R(sum(l, f)), inc = F.pay.cash + F.pay.transfer + F.pay.click;
  const total = (n, at, vals) => ({ bold: true, v: Array.from({ length: n }, (x, i) => i === 0 ? 'Jami' : at.includes(i) ? vals[at.indexOf(i)] : '') });
  orders.sort((a, b) => a.date.localeCompare(b.date) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true }));
  pays.sort((a, b) => a.date.localeCompare(b.date) || String(a.created_at).localeCompare(String(b.created_at)));
  visits.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const live = orders.filter(o => o.status !== 'cancelled'), done = orders.filter(o => o.status === 'delivered');
  const pq = (o, pid) => sum(itemsOf(o).filter(i => i.product_id === pid), i => i.qty);
  const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id));
  const sheets = [];
  sheets.push({ name: 'Xulosa', rows: [["Ko'rsatkich", 'Qiymat'],
    ['Kompaniya', D.settings.company || ''], ['Oy', monthName(m)], ['Holat', isClosed(m) ? 'Yopilgan' : 'Ochiq'],
    ["Savdo (yetkazilgan), so'm", R(F.sales)], ["Reja, so'm", R(ps) || ''], ['Bajarilish, %', ps ? R(F.sales / ps * 100) : ''],
    ['Yetkazilgan buyurtmalar', F.n], ['Bekor qilingan buyurtmalar', orders.length - live.length],
    ["Tushum: naqd, so'm", R(F.pay.cash)], ["Tushum: o'tkazma, so'm", R(F.pay.transfer)], ["Tushum: Click / Payme, so'm", R(F.pay.click)], ["Tushum jami, so'm", R(inc)],
    ["Xarajatlar, so'm", R(+F.exp || 0)],
    ...(owner ? [["Yalpi foyda, so'm", R(+F.gross || 0)], ["Sof foyda (yalpi foyda − xarajatlar), so'm", R((+F.gross || 0) - (+F.exp || 0))], ["Zararsizlik nuqtasi (yalpi foyda), so'm", plan?.bep != null ? R(+plan.bep) : '']] : []),
    ["Mijozlar qarzi (fayl olingan paytda), so'm", S1(debtors, c => debtOf(c.id))], ['Fayl olingan', `${tm(new Date())} · ${S.me.name}`]] });
  const days = Array.from({ length: dim(m) }, (x, i) => { const s = +F.days[i + 1] || 0, p = F.paydays[i + 1] || {}, c = +p.cash || 0, t = +p.transfer || 0, k = +p.click || 0; return [dFull(`${m}-${pad(i + 1)}`), R(s), R(c), R(t), R(k), R(c + t + k), R(s - c - t - k)]; });
  sheets.push({ name: 'Kunlik', rows: [['Sana', "Savdo, so'm", 'Naqd', "O'tkazma", 'Click / Payme', 'Tushum jami', 'Savdo − tushum'], ...days, total(7, [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6].map(j => sum(days, d => d[j])))] });
  sheets.push({ name: 'Mahsulotlar', rows: [['Mahsulot', 'Birlik', 'Reja', 'Fakt', "Fakt summa, so'm", 'Bajarilish, %'],
    ...P.map(p => { const r = +plan?.items?.[p.id] || 0, f = F.prod[p.id] || {}; return [p.name, p.unit || '', r || '', +f.q || 0, R(+f.s || 0), r ? R((+f.q || 0) / r * 100) : '']; }), total(6, [4], [S1(P, p => F.prod[p.id]?.s)])] });
  const agIds = [...new Set([...staffBy('agent').map(a => a.id), ...Object.keys(F.ag)])];
  sheets.push({ name: 'Agentlar', rows: [['Agent', "Reja, so'm", "Savdo, so'm", 'Bajarilish, %', 'Buyurtmalar', 'AKB (mijozlar)'],
    ...agIds.map(id => { const g = F.ag[id] || { n: 0, s: 0, akb: 0 }, t = +plan?.agents?.[id] || 0; return [id === '-' ? 'Ofis (agentsiz)' : sName(id), t || '', R(+g.s), t ? R(g.s / t * 100) : '', +g.n, +g.akb]; })] });
  const drIds = [...new Set([...staffBy('driver').map(d => d.id), ...done.map(o => o.driver_id).filter(Boolean)])];
  sheets.push({ name: 'Dostavshiklar', rows: [['Dostavshik', 'Yetkazgan buyurtmalar', "Summa, so'm", "Naqd olgan, so'm", "Topshirgan, so'm"],
    ...drIds.map(id => { const os = done.filter(o => o.driver_id === id); return [sName(id), os.length, S1(os, o => o.total), S1(pays.filter(p => p.staff_id === id && p.method === 'cash'), p => p.amount), S1(hands.filter(h => h.staff_id === id), h => h.amount)]; })] });
  sheets.push({ name: 'Buyurtmalar', rows: [['№', 'Sana', 'Mijoz', 'Tuman', 'Agent', 'Dostavshik', 'Holat', "Summa, so'm", ...P.map(p => p.short || p.name), 'Yetkazilgan', 'Izoh'],
    ...orders.map(o => [o.no, dFull(o.date), cl(o.client_id).name || '—', cl(o.client_id).district || '', o.agent_id ? sName(o.agent_id) : 'Ofis', o.driver_id ? sName(o.driver_id) : '', ST[o.status] || o.status, R(+o.total), ...P.map(p => pq(o, p.id) || ''), o.delivered_at ? tm(o.delivered_at) : '', [o.note, o.cancel_reason && 'Bekor qilish sababi: ' + o.cancel_reason].filter(Boolean).join(' · ')]),
    { bold: true, v: ['Jami', `${live.length} ta`, '', '', '', '', 'bekor qilinganlarsiz', S1(live, o => o.total), ...P.map(p => sum(live, o => pq(o, p.id)) || ''), '', ''] }] });
  sheets.push({ name: "To'lovlar", rows: [['Sana', 'Vaqt', 'Mijoz', 'Usul', 'Kim qabul qildi', "Summa, so'm", 'Izoh'],
    ...pays.map(p => [dFull(p.date), hm(p.created_at), cl(p.client_id).name || '—', PM[p.method] || p.method, p.staff_id ? sName(p.staff_id) : 'Ofis', R(+p.amount), p.note || '']), total(7, [5], [S1(pays, p => p.amount)])] });
  sheets.push({ name: 'Xarajatlar', rows: [['Sana', 'Turi', "Summa, so'm", 'Izoh', 'Kiritgan'],
    ...exps.map(e => [dFull(e.date), e.category, R(+e.amount), e.note || '', e.created_by ? sName(e.created_by) : '']), total(5, [2], [S1(exps, e => e.amount)])] });
  sheets.push({ name: 'Kassa topshirish', rows: [['Sana', 'Xodim', "Summa, so'm", 'Izoh', 'Qabul qilgan'],
    ...hands.map(h => [dFull(h.date), sName(h.staff_id), R(+h.amount), h.note || '', h.created_by ? sName(h.created_by) : '']), total(5, [2], [S1(hands, h => h.amount)])] });
  const rq = (r, pid) => sum((r.receipt_items || []).filter(i => i.product_id === pid), i => i.qty);
  sheets.push({ name: 'Kirimlar', rows: [['Sana', 'Izoh', ...P.map(p => p.short || p.name), 'Kiritgan'],
    ...recs.map(r => [dFull(r.date), r.note || '', ...P.map(p => rq(r, p.id) || ''), r.created_by ? sName(r.created_by) : '']), { bold: true, v: ['Jami', '', ...P.map(p => sum(recs, r => rq(r, p.id)) || ''), ''] }] });
  sheets.push({ name: 'Tashriflar', rows: [['Sana', 'Vaqt', 'Xodim', 'Mijoz', 'Tuman', 'Turi', 'Natija', 'Masofa, m', 'GPS', 'Rasm', 'Izoh'],
    ...visits.map(v => [dFull(v.date), hm(v.at), sName(v.staff_id), cl(v.client_id).name || '—', cl(v.client_id).district || '', v.kind === 'delivery' ? 'Yetkazish' : 'Tashrif', v.result || '', v.distance_m ?? '', v.verified ? 'Tasdiqlangan' : 'Tasdiqlanmagan', v.photo ? 'Bor' : '', v.note || ''])] });
  sheets.push({ name: 'Qarzlar', rows: [['Mijoz', 'Telefon', 'Tuman', 'Agent', "Qarz, so'm", 'Oxirgi buyurtma'],
    ...debtors.map(c => [c.name, c.phone || '', c.district || '', c.agent_id ? sName(c.agent_id) : '', R(debtOf(c.id)), dFull(D.lastOrd.get(c.id) || '')]), total(6, [4], [S1(debtors, c => debtOf(c.id))])] });
  const { xlsx } = await import('./xlsx.js');
  return xlsx(sheets);
}
async function exportMonth(m, btn) {
  const t = btn?.textContent;
  await busy(btn, async () => {
    if (btn) btn.textContent = 'Tayyorlanmoqda…';
    try {
      const blob = await monthBook(m), name = `${String(D.settings.company || 'Hisobot').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'Hisobot'}_${m}.xlsx`;
      fileSheet(blob, name);
    } finally { if (btn) btn.textContent = t; }
  });
}
// a ready file: saved with a link; on a phone it can also go straight to Telegram, mail or Files
function fileSheet(blob, name) {
  if (S.file) URL.revokeObjectURL(S.file.url);
  const file = new File([blob], name, { type: blob.type }), share = !!navigator.canShare?.({ files: [file] });
  S.file = { file, url: URL.createObjectURL(blob) };
  openSheet(`${shHead('Excel fayl tayyor')}<div class="sh-b"><p style="margin:0"><b>${esc(name)}</b> · ${fmBytes(blob.size)}</p>
    <p class="mut" style="margin:0">Faylni saqlang${share ? ' yoki «Ulashish» orqali Telegram, pochta yoki Fayllarga yuboring' : ''}. Uni Excel, Google Sheets va telefondagi jadval ilovalari ochadi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button>${share ? '<button class="btn" data-a="xShare">Ulashish</button>' : ''}<a class="btn pri" id="x_dl" href="${S.file.url}" download="${esc(name)}">Yuklab olish</a></div>`);
}

/* ---------- actions ---------- */
const A = {
  close: () => closeSheet(),
  async logout() { track.stop(); await sb?.auth.signOut(); location.hash = ''; location.reload(); },
  ckOpen: () => ckOpen(),
  ckPick(id) { S.ck.cid = id; S.ck.path = null; S.ph.photo = null; S.ph.live = false; cam.close(); ckRender(); },
  ckSave: (id, b) => ckSave(b),
  phLive() { S.ph.live = true; phRender(); },
  phShot: () => phShot().catch(e => toast(errText(e), 1)),
  phRetake() { S.ph.photo = null; S.ph.live = true; if (S.ck) S.ck.path = null; if (S.dl) S.dl.path = null; phRender(); S.ph.onChange?.(); },
  // orders
  oNew: () => orderSheet(''),
  cOrder: id => orderSheet('', { client_id: id }),
  oOpen: id => orderSheet(id),
  oPick(id) { S.od.client_id = id; S.od.pick = ''; $('#o_pick').innerHTML = pickHtml(); if (!id) $('#o_cq')?.focus();
    const a = $('#p_amt'); if (a && id && !a.value && debtOf(id) > 0.5) a.value = fmi(debtOf(id)); },
  qm(id, b) { const i = $('.q', b.closest('.it')); i.value = Math.max(0, num(i.value) - 1) || ''; recalc(); },
  qp(id, b) { const i = $('.q', b.closest('.it')); i.value = num(i.value) + 1; recalc(); },
  oSave: (id, b) => oSave(b),
  async oRange(id) { setRange(id); S.sel.clear(); await load('orders'); render(); },
  oSel(id) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); render(); },
  oSelAll() { const ids = ordersF().slice(0, 400).filter(o => ACTIVE.includes(o.status)).map(o => o.id), all = ids.every(i => S.sel.has(i)); ids.forEach(i => all ? S.sel.delete(i) : S.sel.add(i)); render(); },
  oSelClear() { S.sel.clear(); render(); },
  oAssign: (id, b) => busy(b, async () => { const dr = $('#bk_dr').value; if (!dr) return toast('Dostavshikni tanlang', 1); const n = await q(sb.rpc('assign_driver', { ids: [...S.sel], drv: dr })); S.sel.clear(); toast(`${n} ta buyurtma ${sName(dr)}ga biriktirildi`); await load('orders'); render(); }),
  oDel: (id, b) => busy(b, async () => { const o = D.orders.find(x => x.id === id); if (!(await ask(`${o.no} buyurtma butunlay o'chirilsinmi? Buni qaytarib bo'lmaydi.`))) return; await q(sb.from('orders').delete().eq('id', id)); closeSheet(); toast("O'chirildi"); await load('orders', 'debts', 'stock'); render(); }),
  oCancel: id => cancelSheet(id),
  oCancelSave: (id, b) => busy(b, async () => { const r = [$('#cr').value, $('#crn').value.trim()].filter(Boolean).join(': '); await q(sb.rpc('set_order_status', { oid: id, st: 'cancelled', reason: r })); closeSheet(); toast('Buyurtma bekor qilindi'); await load('orders', 'stock'); render(); }),
  oOnway: (id, b) => busy(b, async () => { await q(sb.rpc('set_order_status', { oid: id, st: 'onway' })); await load('orders', 'stock'); render(); }),
  dTab(id) { S.f.d.tab = id; render(); },
  dOpen: id => deliverSheet(id),
  dAllCash() { $('#pc').value = fmi(recalc()); $('#pt').value = ''; $('#pk').value = ''; recalc(); },
  dAllDebt() { for (const k of ['#pc', '#pt', '#pk']) $(k).value = ''; recalc(); },
  dSave: (id, b) => dSave(b),
  // money
  kPay: id => paySheet(id),
  kPaySave: (id, b) => paySave(b),
  kExp: () => expSheet(),
  kExpSave: (id, b) => expSave(b),
  kHand: id => handSheet(id),
  kHandSave: (id, b) => handSave(b),
  kPayDel: (id, b) => busy(b, async () => { const p = D.pays.find(x => x.id === id), o = p.order_id && D.orders.find(x => x.id === p.order_id);
    if (!(await ask(`${cName(p.client_id)}: ${fm(p.amount)} so'm (${PM[p.method]}${p.order_id ? `, ${o ? o.no + ' ' : ''}yetkazishda olingan` : ''}) to'lovi o'chirilsinmi? Do'konning qarzi shuncha oshadi.`))) return;
    await q(sb.from('payments').delete().eq('id', id)); toast("To'lov o'chirildi"); await load('pays', 'debts', 'cash'); render(); }),
  kExpDel: (id, b) => busy(b, async () => { const e = D.exps.find(x => x.id === id); if (!(await ask(`«${e.category}» xarajati, ${fm(e.amount)} so'm, o'chirilsinmi?`))) return; await q(sb.from('expenses').delete().eq('id', id)); toast("Xarajat o'chirildi"); await load('exps'); render(); }),
  kHandDel: (id, b) => busy(b, async () => { const h = D.hands.find(x => x.id === id); if (!(await ask(`${sName(h.staff_id)} topshirgan ${fm(h.amount)} so'm o'chirilsinmi? Pul yana uning qo'lida hisoblanadi.`))) return; await q(sb.from('handovers').delete().eq('id', id)); toast("O'chirildi"); await load('hands', 'cash'); render(); }),
  // stock
  rNew: () => recSheet(),
  rSave: (id, b) => recSave(b),
  rDel: (id, b) => busy(b, async () => { const r = D.receipts.find(x => x.id === id); if (!(await ask(`${dFull(r.date)} kirimi${r.note ? ` («${r.note}»)` : ''} o'chirilsinmi? Ombor qoldig'i shuncha kamayadi.`))) return; await q(sb.from('receipts').delete().eq('id', id)); toast("Kirim o'chirildi"); await load('receipts', 'stock'); render(); }),
  // Telegram
  async tgSetup(id, b) { await busy(b, async () => { const r = await fn('telegram', { action: 'setup' }); await load('settings'); render(); toast(`Bot ulandi: @${r.bot}`); }); },
  async tgLink(id, b) {
    await busy(b, async () => {
      const code = await q(sb.rpc('tg_link_code')), bot = D.settings.tg_bot, box = $('#tg_code');
      box.innerHTML = `<p>Kodingiz: <b class="tgcode">${esc(code)}</b> <span class="mut">(15 daqiqa amal qiladi)</span></p>
        <p class="sub">Tugmani bosing va Telegram'da «Start» (yoki «Boshlash») ni bosing. Agar ochilmasa, botga shu 6 ta raqamni yozib yuboring.</p>
        <a class="btn pri" href="https://t.me/${esc(bot)}?start=${esc(code)}" target="_blank" rel="noopener">Telegram'da ochish</a>`;
    });
  },
  async tgOff(id, b) {
    const other = id && id !== S.me.id;
    if (!await ask(other ? `${sName(id)} ning Telegram akkaunti ilovadan uzilsinmi? Uning jonli joylashuvi kelmay qoladi.` : "Telegram akkauntingiz ilovadan uzilsinmi? Jonli joylashuvingiz ofisga kelmay qoladi.")) return;
    await busy(b, async () => { await q(sb.rpc('tg_unlink', other ? { sid: id } : {})); await load('tg'); render(); toast('Uzildi'); });
  },
  // sample data
  async dmMake(id, b) { if (await ask("Sinov ma'lumotlari yaratilsinmi? 150 ta do'kon, 7 ta xodim va so'nggi 30 kunlik savdo qo'shiladi (taxminan 3 000 ta yozuv). Keyin bitta tugma bilan o'chirasiz.")) demoRun(b, 'make_demo', 'Yaratilmoqda…'); },
  async dmDrop(id, b) { if (await ask("Barcha sinov ma'lumotlari o'chirilsinmi? Sinov do'konlari va xodimlari, ularning buyurtma, to'lov, tashrif va marshrutlari o'chadi, sinov paytida siz shu do'konlarga kiritganlaringiz ham. Haqiqiy do'konlaringiz ma'lumotlariga tegilmaydi. Buni qaytarib bo'lmaydi.")) demoRun(b, 'drop_demo', "O'chirilmoqda…"); },
  // Excel, closing months, freeing space
  xlsx: (m, b) => exportMonth(m || S.month, b),
  async xShare() { try { await navigator.share({ files: [S.file.file], title: S.file.file.name }); } catch (e) { if (e.name !== 'AbortError') toast(errText(e), 1); } },
  arClose: (m, b) => busy(b, async () => {
    if (!(await ask(`${monthName(m)} yopilsinmi? Shundan keyin bu oyning buyurtma, to'lov, xarajat, kirim va tashriflarini hech kim o'zgartira olmaydi, orqa sana bilan yozuv ham qo'shib bo'lmaydi. Kerak bo'lsa, oyni qayta ochishingiz mumkin.`))) return;
    await q(sb.rpc('close_month', { m })); toast(`${monthName(m)} yopildi`); await load('closed'); await archFill(true); }),
  arOpen: (m, b) => busy(b, async () => {
    if (!(await ask(`${monthName(m)} qayta ochilsinmi? Bu oyning yozuvlarini yana o'zgartirish mumkin bo'ladi.`))) return;
    await q(sb.rpc('reopen_month', { m })); toast(`${monthName(m)} qayta ochildi`); await load('closed'); await archFill(true); }),
  arPhotos: (m, b) => busy(b, async () => {
    const x = D.arch?.months.find(r => r.month === m); if (!x?.photo_n) return;
    if (!(await ask(`${monthName(m)}ning ${fm(x.photo_n)} ta rasmi (${fmBytes(+x.photo_bytes)}) butunlay o'chirilsinmi? Tashrif va yetkazish yozuvlari qoladi, faqat rasmlar o'chadi. Buni qaytarib bo'lmaydi.`))) return;
    const paths = (await all(() => sb.from('visits').select('id, photo').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('id'))).map(v => v.photo).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) { await q(sb.storage.from('photos').remove(paths.slice(i, i + 100))); b.textContent = `${fm(Math.min(i + 100, paths.length))} / ${fm(paths.length)}`; }
    const n = await q(sb.rpc('photos_forgotten', { m })); toast(`${fm(n)} ta rasm o'chirildi`); await archFill(true); }),
  // routes
  rtMake: (id, b) => busy(b, async () => { if (await saveRoute(id)) { await load('routes'); if (S.role === 'driver') S.f.d.map = true; render(); } }),
  rtAll: (id, b) => busy(b, async () => { const drs = staffBy('driver').filter(d => pendingOf(d.id).length); if (!drs.length) return toast("Dostavshiklarda faol buyurtma yo'q");
    for (const d of drs) await saveRoute(d.id, true); await load('routes'); toast(`${drs.length} ta dostavshik uchun marshrut tuzildi`); render(); }),
  rtShow(id) { S.f.r.dr = id; render(); $('#rt_map')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  rtMap() { S.f.d.map = !S.f.d.map; render(); },
  rtSplit: () => splitSheet(),
  rtSplitSave: (id, b) => splitSave(b),
  // plan
  plEdit: () => planSheet(),
  plCalc: (id, b) => planCalc(b),
  plCopy: (id, b) => planCopy(b),
  plSave: (id, b) => planSave(b),
  plSplit() { const rows = $$('.it[data-ag]', sbox), t = planTot(); if (!t) return toast('Avval mahsulotlar rejasini kiriting', 1); for (const r of rows) $('.aq', r).value = fmi(Math.round(t / rows.length / 1000) * 1000); },
  pNew: () => prodSheet(''),
  pEdit: id => prodSheet(id),
  pSave: (id, b) => prodSave(id, b),
  photo(id) { const v = D.visits.find(x => x.id === id); if (!v) return; openSheet(`${shHead(cName(v.client_id))}<div class="sh-b"><img class="bigimg" data-ph="${esc(v.photo)}" alt="Tashrif rasmi"><p>${esc(sName(v.staff_id))} · ${tm(v.at)} · ${esc(v.result || '')}</p>${vBadge(v)}${v.lat ? `<p><a href="${esc(ymap([v.lat, v.lng]))}" target="_blank" rel="noopener">Rasm olingan joy (Yandex)</a></p>` : ''}</div>`); fillPhotos(); },
  vq(id) { S.f.v.q = id; render(); },
  vSt(id) { S.f.v.st = id; S.view = 'tashrif'; history.replaceState(null, '', '#tashrif'); render(); },
  async vToday() { S.f.v.date = today(); await load('visits', 'locs'); render(); },
  cMap() { S.f.c.map = !S.f.c.map; render(); },
  cNew: () => clientSheet(''),
  cEdit: id => clientSheet(id),
  cHere: (id, b) => busy(b, async () => { const p = await hereOnce(); $('#c_loc').value = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`; $('#c_loc_m').textContent = `Aniqlik ±${Math.round(p.acc)} m`; }),
  cSave: (id, b) => busy(b, async () => {
    const name = $('#c_name').value.trim(); if (!name) return toast('Do\'kon nomini kiriting', 1);
    const loc = parseLoc($('#c_loc').value); if (loc === undefined) return toast("Joylashuvni o'qib bo'lmadi. Masalan: 41.311, 69.279", 1);
    const row = { name, contact: $('#c_contact').value.trim() || null, phone: $('#c_phone').value.trim() || null, district: $('#c_district').value || null, address: $('#c_address').value.trim() || null, note: $('#c_note').value.trim() || null, lat: loc?.[0] ?? null, lng: loc?.[1] ?? null };
    if ($('#c_agent')) row.agent_id = $('#c_agent').value || null; else if (!id) row.agent_id = S.me.id;
    if (id) await q(sb.from('clients').update(row).eq('id', id)); else await q(sb.from('clients').insert(row));
    closeSheet(); toast('Saqlandi'); await load('clients'); render();
  }),
  sNew: () => staffSheet(''),
  sEdit: id => staffSheet(id),
  sSave: (id, b) => busy(b, async () => {
    const name = $('#s_name').value.trim(), role = $('#s_role')?.value, phone = $('#s_phone').value.trim() || null;
    if (!name) return toast('Ismni kiriting', 1);
    if (id) { const row = { name, phone }; if (role) row.role = role; await q(sb.from('staff').update(row).eq('id', id)); }
    else {
      const login = $('#s_login').value.trim().toLowerCase(), password = $('#s_pass').value;
      if (!/^[a-z0-9._-]{3,32}$/.test(login)) return toast('Login 3–32 ta lotin harfi yoki raqamdan iborat bo\'lsin', 1);
      if (password.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1);
      await fn('staff-admin', { action: 'create', login, password, name, role, phone });
      toast(`Xodim qo'shildi. Login: ${login}`);
    }
    closeSheet(); await load('staff'); render();
  }),
  sPass: (id, b) => busy(b, async () => { const p = $('#s_np').value; if (p.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1); await fn('staff-admin', { action: 'password', staff_id: id, password: p }); $('#s_np').value = ''; toast('Parol almashtirildi'); }),
  sActive: (id, b) => busy(b, async () => { const s = M.staff.get(id); if (!(await ask(s.active ? `${s.name} tizimga kira olmaydigan bo'lsinmi?` : `${s.name} qayta kira oladigan bo'lsinmi?`))) return; await fn('staff-admin', { action: 'active', staff_id: id, active: !s.active }); closeSheet(); await load('staff'); render(); }),
  zSave: (id, b) => busy(b, async () => {
    const dep = parseLoc($('#z_dep').value); if (dep === undefined) return toast("Ombor joylashuvini o'qib bo'lmadi", 1);
    const r = Math.round(+$('#z_r').value); if (!(r >= 10 && r <= 500)) return toast('Masofa 10 dan 500 metrgacha bo\'lsin', 1);
    await q(sb.from('settings').update({ company: $('#z_co').value.trim() || null, checkin_radius: r, depot_lat: dep?.[0] ?? null, depot_lng: dep?.[1] ?? null, photo_deliver: $('#z_ph').checked, agent_price: $('#z_ap').checked, updated_at: new Date().toISOString() }).eq('id', 1));
    await load('settings'); $('#cname').textContent = D.settings.company || 'Distributsiya'; toast('Saqlandi'); render();
  }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.id ?? '', b, e); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'ck_q' && S.ck) { S.ck.q = t.value; ckList(); }
  else if (t.id === 'o_cq' && S.od) { S.od.pick = t.value; $('#o_clist').innerHTML = clistHtml(); }
  else if (t.matches('.it .q, .it .pr, #pc, #pt, #pk')) $('#pl_tot') ? planTot() : recalc();
  else if (t.id === 'o_q') { S.f.o.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#o_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'c_q') { S.f.c.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#c_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'v_date' && t.value) { S.f.v.date = t.value; await load('visits', 'locs'); render(); }
  else if (t.id === 'v_st') { S.f.v.st = t.value; render(); }
  else if ((t.id === 'o_from' || t.id === 'o_to') && t.value) { S.f.o[t.id.slice(2)] = t.value; S.f.o.r = ''; await load('orders'); render(); }
  else if (t.id === 'o_fst' || t.id === 'o_fag' || t.id === 'o_fdr') { S.f.o[t.id.slice(3)] = t.value; render(); }
  else if (t.id === 'a_date' && t.value) { S.f.a.date = t.value; await load('orders'); render(); }
  else if (t.id === 'k_m') { S.month = t.value; await load('pays', 'exps', 'hands', 'rep', 'plan'); render(); }
  else if (t.id === 'c_dist') { S.f.c.dist = t.value; render(); }
  else if (t.id === 'ck_res' && S.ck) S.ck.res = t.value;
  else if (t.id === 'ck_note' && S.ck) S.ck.note = t.value;
});

/* ---------- test mode bar ---------- */
function devBar() {
  const b = $('#devbar'); b.hidden = false;
  b.innerHTML = `<b>Sinov rejimi</b><span>Baza shu brauzerda; sahifa yangilansa qaytadan yaratiladi.</span>
    <label>GPS: <select id="dv_gps">${opts([['near', "Do'kon yonida (15 m)"], ['far', "Do'kondan 400 m"], ['weak', 'Aniqlik past (±120 m)'], ['real', 'Haqiqiy GPS']], S.dev.gps)}</select></label>
    <label>Kamera: <select id="dv_cam">${opts([['test', 'Sinov tasviri'], ['real', 'Haqiqiy kamera']], S.dev.cam)}</select></label>`;
  $('#dv_gps').onchange = e => { S.dev.gps = e.target.value; if (track.h) track.start(); };
  $('#dv_cam').onchange = e => { S.dev.cam = e.target.value; };
}

if ('serviceWorker' in navigator && !DEV && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
boot();
// test mode only: switch user without reloading (a reload rebuilds the in-browser database)
if (DEV) window.__app = { S, D, M, A, get sb() { return sb; },
  async login(l, pw = '123456') { closeSheet(); track.stop(); $('#gps').hidden = true; const { data, error } = await sb.auth.signInWithPassword({ email: `${l}@${CFG.loginDomain}`, password: pw }); if (error) throw error; S.sel.clear(); await start(data.user); } };
