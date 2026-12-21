import CFG from './config.js';
import { $, $$, esc, fm, setSkew, today, addDays, dayRange, opts, RL, DIST, DEPOT, shiftMonth, DEV, S, D, HAS, VER, NOREP, M, VIEWS } from './base.js';
import { ACTIVE, setRange } from './orders.js';
import { wkHold, yqGps } from './routes.js';
import { issWait } from './cash.js';
import { H, hTabs, RD, EF } from './reports.js';
import { watchTick, tgLive } from './settings.js';
import { A } from './actions.js';

const NAV = {
  rahbar: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['qaytarish', 'Qaytarish'], ['marshrut', 'Marshrutlar'], ['aksiya', 'Aksiyalar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['jihoz', 'Jihozlar'], ['kassa', 'Kassa'], ['farq', 'Kassa farqlari'], ['foyda', 'Foyda'], ['hisobot', 'Hisobotlar'], ['narx', 'Narx siyosati'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar'], ['vazifa', 'Vazifalar'], ['kpi', 'KPI'], ['ishhaqi', 'Ish haqi'], ['malumot', "Ma'lumotnomalar"], ['sozlama', 'Sozlamalar'], ['nazorat', 'Nazorat']],
  operator: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['qaytarish', 'Qaytarish'], ['marshrut', 'Marshrutlar'], ['aksiya', 'Aksiyalar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['jihoz', 'Jihozlar'], ['kassa', 'Kassa'], ['farq', 'Kassa farqlari'], ['hisobot', 'Hisobotlar'], ['narx', 'Narx siyosati'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar'], ['vazifa', 'Vazifalar'], ['kpi', 'KPI'], ['malumot', "Ma'lumotnomalar"]],
  agent: [['buyurtma', 'Buyurtmalarim'], ['yaqin', 'Xarita'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlarim'], ['qaytarish', 'Qaytarish'], ['aksiya', 'Aksiyalar'], ['natija', 'Natijam'], ['vazifa', 'Vazifalarim']],
  driver: [['yetkazish', 'Yetkazish'], ['qaytarish', 'Qaytarish'], ['hisob', 'Kassam'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlar'], ['vazifa', 'Vazifalarim']],
  // a supervisor watches their agents: their orders and shops, their figures, and gives them permissions
  supervisor: [['buyurtma', 'Buyurtmalar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['kpi', 'KPI'], ['narx', 'Narx siyosati'], ['aksiya', 'Ruxsatlar']],
};
// screens that need a database update: shown once its tables have loaded
const NEED = { vazifa: 'task', kpi: 'kpi', ishhaqi: 'sal', hisobot: 'rep6', farq: 'iss', jihoz: 'eq', aksiya: 'promo', nazorat: 'watch', hafta: 'wk', narx: 'opt' };
const navOf = r => (NAV[r] || []).filter(([k]) => !NEED[k] || HAS[NEED[k]]);
let sb = null;
/* ---------- errors on a phone are written down for the owner (Nazorat): the same one once a minute, 100 at most ---------- */
const ERRS = new Map(); let errOff = false;
function logErr(e, where) {
  try {
    if (errOff || DEV || !sb || !S.me) return;
    const msg = String(e?.message || e || '?').slice(0, 500), now = Date.now();
    if (/ResizeObserver loop|^Script error\.?$/.test(msg) || now - (ERRS.get(msg) || 0) < 6e4 || ERRS.size > 100) return;
    ERRS.set(msg, now);
    sb.rpc('log_error', { p: { msg, stack: String(e?.stack || '').slice(0, 2000), ver: VER, view: where || S.view || '', ua: navigator.userAgent.slice(0, 300) } })
      .then(({ error }) => { if (error && /Could not find|does not exist|schema cache/i.test(error.message)) errOff = true; }, () => { });
  } catch (x) { }
}
window.addEventListener('error', ev => logErr(ev.error || ev.message));
window.addEventListener('unhandledrejection', ev => logErr(ev.reason));
// a page from before the left menu (an old copy kept by a phone) gets the menu's places here
if (!$('#rail')) {
  const tb = $('.tb'), hr = $('.hdr-r'), n = $('#nav');
  tb.insertAdjacentHTML('afterbegin', `<button id="burger" class="burger" type="button" aria-label="Menyu" aria-expanded="false" aria-controls="drawer" hidden><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`);
  n.classList.remove('scroll'); tb.insertBefore(n, hr);
  $('header.top').insertAdjacentHTML('afterend', `<aside id="rail" aria-label="Bo'limlar" hidden></aside><div id="drawer" hidden><nav id="dbox" aria-label="Menyu"></nav></div>`);
}
const main = $('#main'), nav = $('#nav'), rail = $('#rail'), drawer = $('#drawer'), sheet = $('#sheet'), sbox = $('#sbox');

const isBoss = () => S.role === 'rahbar' || S.role === 'operator';
const isRahbar = () => S.role === 'rahbar';
const sName = id => M.staff.get(id)?.name || '—';
const cName = id => M.clients.get(id)?.name || '—';
const isMine = c => !!c && !!S.me && (c.agent_id === S.me.id || c.agent2_id === S.me.id);
// a shop's visit days: for one agent only theirs (first or second agent), for the office both
// a shop's address as people read it: district, street, and the landmark («oriyentir») that helps find it
const cAddr = c => [[c?.district, c?.address].filter(Boolean).join(', '), c?.landmark ? 'oriyentir: ' + c.landmark : ''].filter(Boolean).join(' · ');
const cDays = (c, who = null) => [...new Set([...(!who || c.agent_id === who ? c.visit_days || [] : []), ...(!who || c.agent2_id === who ? c.visit_days2 || [] : [])].map(Number))].sort((a, b) => a - b);
// territories in use; the shop's own value stays listed even if it was switched off
const terrNames = (keep = '') => { const l = D.terr.filter(t => t.active).map(t => t.name); const r = l.length ? l : DIST.slice(); if (keep && !r.includes(keep)) r.push(keep); return r; };
// the price a shop pays: its price type's price if set, else the product's own price
const ptOf = c => c?.price_type_id ? D.ptypes.find(t => t.id === c.price_type_id && t.active) : null;
const priceOf = (pid, cid) => { const t = ptOf(M.clients.get(cid)), v = t ? D.pp.get(t.id + '|' + pid) : undefined; return v ?? +(M.products.get(pid)?.price || 0); };
// the wholesale price (stage 27, the owner's word of 20.12.2026): a product's own, for a shop whose price for it is higher;
// allowed when the line reaches the shop's own threshold for the product, else the product's (the server works it out
// the same way and checks it)
const optMin = (pid, cid) => D.copt?.get(cid + '|' + pid) ?? +(M.products.get(pid)?.opt_min || 50);
const optOf = (pid, cid) => { const v = M.products.get(pid)?.opt_price; return HAS.opt && v != null && +v < priceOf(pid, cid) ? +v : null; };
// one line: is the threshold reached, is wholesale used (on by itself, unless the agent turned it off: ch '0'), the price,
// and how many more are missing for it (said only when it is near: at most 10, or 30 % of the threshold)
const optPick = (qv, mn, v, base, ch) => { const ok = v != null && qv >= mn, use = ok && ch !== '0', n = mn - qv;
  return { ok, use, price: use ? v : base, need: v != null && !ok && qv > 0 && n <= Math.max(10, mn * 0.3) ? n : 0 }; };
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
  if (/statement timeout|canceling statement/i.test(m)) return "Server javob berishga ulgurmadi (juda uzoq kutildi). Birozdan keyin qayta urinib ko'ring.";
  if (/JWT expired|invalid JWT/i.test(m)) return "Kirish muddati tugagan: «Chiqish»ni bosib, qayta kiring.";
  if (/^PGRST00\d$/.test(e?.code || '') || /Could not query the database/i.test(m)) return "Server vaqtincha band. Birozdan keyin qayta urinib ko'ring.";   // its words name the «schema cache» too: not the same as «no such table»
  if (/chains_name_uq/.test(m)) return "Bunday nomli tarmoq bor: ro'yxatdan tanlang";
  if (/Could not find the (function|table)|schema cache|does not exist/i.test(m)) return "Bu imkoniyat uchun bazani yangilash kerak: Supabase'da yangi SQL fayllarni tartib bilan ishga tushiring (README, 2.4-qadam).";
  return m;
}
// «no such table» (a database before its update): the list is empty, as before. Any other error — no internet, a busy
// server — is not «empty»: what was known stays and the person is told (load() below)
const noTbl = e => /42P01|42883|PGRST20\d|does not exist|schema cache|bazani yangilash/i.test(`${e?.code || ''} ${e?.message || ''}`);
async function q(p) { const { data, error } = await p; if (error) throw new Error(errText(error)); return data; }
/* the server returns at most 1000 rows a request: read page by page */
async function all(mk) { const out = []; for (let i = 0; ; i += 1000) { const d = await q(mk().range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } }
async function fn(name, body) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (e) { } throw new Error(errText({ message: m })); }
  return data;
}
/* a new record gets its id here, on the phone, when its window opens: if the answer is lost and «Saqlash» is pressed
   again, the server sees the same id and keeps one copy. Once it is saved, the next record gets a new id. */
const newId = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const nid = () => S.nid || (S.nid = newId());
// a new row of a table: if it is refused but a row with its id is there, the first sending was saved (its answer was lost)
async function addRow(tbl, row) {
  const id = nid(), { error } = await sb.from(tbl).insert({ ...row, id });
  if (error) {
    const was = (await sb.from(tbl).select('*').eq('id', id).maybeSingle()).data;
    if (!was) throw new Error(errText(error));
    // the first sending went through: it stands; if the amount, shop or method was changed since, saying «saved» would be untrue
    if ((row.amount != null && Math.abs(+was.amount - +row.amount) > 0.001) || ['client_id', 'method'].some(k => k in row && (was[k] ?? null) !== (row[k] ?? null)))
      throw new Error(`Bu yozuv avval saqlangan${was.amount != null ? ` (${fm(was.amount)} so'm)` : ''}. Boshqasi kerak bo'lsa, oynani yopib, yangisini kiriting`);
  }
  S.nid = null; return id;
}
// a new document through its server function, with its id (the server returns the one already written)
async function rpcOnce(name, p) { const r = await q(sb.rpc(name, { p: { ...p, rid: nid() } })); S.nid = null; return r; }

/* ---------- toasts, confirm, sheets ---------- */
function toastEl(t, err, ms) { const d = document.createElement('div'); if (err) d.className = 'e'; d.innerHTML = `<span>${esc(t)}</span><button aria-label="Yopish">×</button>`; d.querySelector('button').onclick = () => d.remove(); $('#toast').append(d); setTimeout(() => d.remove(), ms || (err ? 7000 : 3500)); return d; }
function toast(t, err, ms) { toastEl(t, err, ms); }
// a yes/no question; with why it also asks the reason (the deleted document keeps it for the owner) and gives the reason back
function ask(t, why) {
  return new Promise(res => {
    $('#askT').textContent = t;
    if (!$('#askW')) $('#askT').insertAdjacentHTML('afterend', `<label class="fld" id="askW"><span>Sababi (rahbar ko'radi)</span><input id="askR" maxlength="300" autocomplete="off"><small class="red" id="askE"></small></label>`);
    $('#askW').style.display = why ? '' : 'none'; $('#askR').value = ''; $('#askE').textContent = '';
    $('#ask').hidden = false; if (why) setTimeout(() => $('#askR').focus(), 50);
    const done = v => { $('#ask').hidden = true; res(v); };
    $('#askY').onclick = () => { if (!why) return done(true); const r = $('#askR').value.trim(); if (r.length < 3) { $('#askE').textContent = "Nega o'chirilayotganini yozing"; $('#askR').focus(); return; } done(r); };
    $('#askR').onkeydown = e => { if (e.key === 'Enter') $('#askY').click(); };
    $('#askN').onclick = () => done(false);
  });
}
// money and stock documents are deleted on the server with their reason; the document and its lines stay for the owner (Nazorat)
const delDoc = async (tbl, id, reason) => { await q(sb.rpc('delete_doc', { p: { tbl, id, reason } })); if (HAS.watch) load('watch').catch(() => { }); };
function openSheet(html) { S.nid = null; sbox.innerHTML = html; sheet.hidden = false; document.body.classList.add('lock'); }
function closeSheet() { const f = S.onClose; S.onClose = null; f?.(); S.win = null; sheet.hidden = true; sbox.innerHTML = ''; document.body.classList.remove('lock'); }
// closed by hand: not while it is saving (closed then, it could be written again in a new window)
const tryClose = () => S.win?.size ? toast("Saqlanmoqda, kuting…", 1) : closeSheet();
sheet.addEventListener('click', e => { if (e.target === sheet) tryClose(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) tryClose(); });
const shHead = t => `<div class="sh-h"><h2>${esc(t)}</h2><button class="x" data-a="close" aria-label="Yopish">×</button></div>`;
// while saving, every button of the sheet's footer is off (a second button cannot send the same thing again)
// «… o'zgargan: oynani yopib, qayta oching»: the window is closed and the lists are read again
const staleWin = e => /o'zgargan: oynani yopib/.test(e?.message || '');
async function busy(btn, f) {
  const box = btn?.closest('.sh-f'), bs = (box ? [...box.querySelectorAll('button')] : btn ? [btn] : []).filter(b => !b.disabled);
  // S.win: the writings of the window that is open; over when the window is closed by one of them or when they end
  const job = {}, win = !sheet.hidden && (!btn || sbox.contains(btn)) ? S.win || (S.win = new Set()) : null; win?.add(job);
  bs.forEach(b => { b.disabled = true; }); S.saving = true; S.jobs = (S.jobs || 0) + 1;
  try { return await f(() => win?.delete(job)); } catch (e) { toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, S.view); if (staleWin(e)) { closeSheet(); await load('orders', 'clients').catch(() => { }); render(); } } finally { S.saving = --S.jobs > 0; win?.delete(job); bs.forEach(b => { b.disabled = false; }); }
}

/* ---------- GPS: real, or simulated in test mode ---------- */
function simPos(cid) {
  const c = (cid && hasLL(M.clients.get(cid)) && M.clients.get(cid)) || (S.ck?.cid && M.clients.get(S.ck.cid)) || (S.dl && M.clients.get(D.orders.find(o => o.id === S.dl.id)?.client_id)) || D.clients.find(hasLL);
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
    try { yqGps(p); } catch (e) { logErr(e, 'yaqin'); }   // the agent's «Xarita»: his dot moves, the nearest shops are sorted again (never stops the sending)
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
    this.close(); const my = this.tok = {};
    if (DEV && S.dev.cam === 'test') { this.stream = this.testStream(); }
    else {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Bu brauzerda kamera ishlamaydi. Chrome yoki Safari'da oching.");
      let s; try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
      catch (e) { throw new Error(e.name === 'NotAllowedError' ? "Kameraga ruxsat berilmagan. Brauzer sozlamasida bu saytga kamerani ruxsat bering." : "Kamerani ochib bo'lmadi: " + e.message); }
      // closed (or opened again) while the phone was asking: this camera is not needed, it is switched off at once
      if (this.tok !== my) { s.getTracks().forEach(t => t.stop()); return; }
      this.stream = s;
    }
    video.srcObject = this.stream; video.muted = true; video.playsInline = true; await video.play();
  },
  close() { this.tok = null; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; if (this.fake) { clearInterval(this.fake); this.fake = null; } },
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
const toBlob = (c, k = 0.8) => new Promise(r => c.toBlob(r, 'image/jpeg', k));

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
    const n0 = NET.n, sel = '*, order_items(*)', lists = [all(() => sb.from('orders').select(sel).in('status', ACTIVE).order('date'))];
    if (S.role === 'supervisor') lists.push(all(() => sb.from('orders').select(sel).gte('date', S.f.o.from).lte('date', S.f.o.to).order('date')));
    else if (isBoss()) lists.push(all(() => sb.from('orders').select(sel).gte('date', S.f.o.from).lte('date', S.f.o.to).order('date')),
      all(() => sb.from('orders').select(sel).eq('status', 'delivered').gte('delivered_at', dayRange(today())[0]).order('date'))); // for the Panel's "today" table
    else if (S.role === 'agent') lists.push(...[...new Set([S.f.a.date, today()])].map(d => all(() => sb.from('orders').select(sel).eq('date', d).order('date'))));   // and today's: «Xarita» marks the shops of today's orders
    else lists.push(all(() => sb.from('orders').select(sel).eq('status', 'delivered').gte('delivered_at', dayRange(today())[0]).order('date')));
    const m = new Map(); for (const l of await Promise.all(lists)) for (const o of l) m.set(o.id, o);
    if (!newer('orders', n0)) return;
    // written on this phone after this reading began: it cannot know them yet; one that began later does
    for (const [id, t] of TMP) { if (t.n < n0) TMP.delete(id); else m.set(id, t.o); }
    D.orders = [...m.values()];
  },
  // a function also gives at most 1000 rows a request: read it page by page
  debts: async () => { const n = NET.n, l = await all(() => sb.rpc('client_debts').order('client_id')); if (!newer('debts', n)) return; D.debt = new Map(l.map(r => [r.client_id, +r.debt])); D.lastOrd = new Map(l.map(r => [r.client_id, r.last_order])); },
  // money: the office gets the month on screen, a driver only their own payments of today
  pays: async () => {
    if (!isBoss() && S.role !== 'driver') return; const n = NET.n, m = S.month;
    const l = isBoss() ? await all(() => sb.from('payments').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false }))
      : await all(() => sb.from('payments').select('*').eq('staff_id', S.me.id).eq('date', today()).order('created_at', { ascending: false }));
    if (newer('pays', n)) D.pays = l;
  },
  exps: async () => { if (!isBoss()) return; const n = NET.n, m = S.month, l = await all(() => sb.from('expenses').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false })); if (newer('exps', n)) D.exps = l; },
  hands: async () => {
    if (!isBoss() && S.role !== 'driver') return; const n = NET.n, m = S.month;
    const l = isBoss() ? await all(() => sb.from('handovers').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }))
      : await q(sb.from('handovers').select('*').eq('staff_id', S.me.id).order('date', { ascending: false }).limit(20));
    if (newer('hands', n)) D.hands = l;
  },
  cash: async () => { if (S.role === 'agent') return; const n = NET.n, l = await q(sb.rpc('cash_on_hand')); if (newer('cash', n)) D.cash = new Map(l.map(r => [r.staff_id, { got: +r.collected, gave: +r.handed }])); },
  // stock and purchase costs: office only
  stock: async () => { if (!isBoss()) return; const n = NET.n, l = await q(sb.rpc('stock_levels')); if (newer('stock', n)) D.stock = new Map(l.map(r => [r.product_id, { in: +r.qty_in, out: +r.qty_out, res: +r.reserved }])); },
  receipts: async () => { if (!isBoss()) return; D.receipts = await q(sb.from('receipts').select('*, receipt_items(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(100)); },
  costs: async () => { if (!isBoss()) return; D.costs = new Map((await q(sb.from('product_costs').select('*'))).map(r => [r.product_id, +r.cost])); },
  routes: async () => { if (S.role === 'agent') return; D.routes = await q(sb.from('routes').select('*').eq('date', today())); },
  // the office's times for today's shops («17:00 dan keyin»); a driver gets those of his own shops
  pins: async () => {
    if (S.role === 'agent') return;
    try { D.pins = await q(sb.from('stop_times').select('*').eq('date', today())); HAS.pin = true; }
    // no table (the database update is not run): no times; no internet: the times as they were
    catch (e) { if (!noTbl(e)) throw e; D.pins = []; HAS.pin = false; }
  },
  // closed months are read-only; sizes and per-month counts only for the owner, and only on the Settings screen
  closed: async () => { D.closed = new Set((await q(sb.from('closed_months').select('month'))).map(r => r.month)); },
  arch: async () => { if (S.role !== 'rahbar') return; D.arch = await q(sb.rpc('archive_info')); },
  // the month's figures come from the server: an agent gets only their own, gross profit and expenses only the office
  rep: async () => { if (S.role === 'driver') return; const n = NET.n, l = await q(sb.rpc('month_report', { m: S.month })); if (newer('rep', n)) D.rep = { ...NOREP, ...l }; },
  plan: async () => {
    if (isBoss()) {
      const n = NET.n, m = S.month, [p, was] = await Promise.all([q(sb.from('plans').select('*').eq('month', m).maybeSingle()),
        q(sb.from('plans').select('*').lt('month', m).order('month', { ascending: false }).limit(1).maybeSingle())]);
      if (m !== S.month || !newer('plan', n)) return; D.plan = p; D.prevPlan = was; MO.plan = m;
    } else if (S.role === 'agent') D.target = +(await q(sb.rpc('my_target', { m: S.month }))) || 0;
  },
  // a driver gets his shops from the server's list: his usual ones, those he serves now and for a week after, with
  // what the road needs only (a database before stage 17 still gives him the shop table)
  clients: async () => {
    const n = NET.n; let l;
    if (S.role === 'driver') try { l = await all(() => sb.rpc('driver_shops').order('name').order('id')); }
      catch (e) { if (!DSHOP_OLD.test(`${e.code || ''} ${e.message || ''}`)) throw e; console.warn('driver_shops', e); l = await all(() => sb.from('clients').select('*').order('name')); }
    else l = await all(() => sb.from('clients').select('*').order('name'));
    if (!newer('clients', n)) return;
    D.clients = l; M.clients = new Map(D.clients.map(c => [c.id, c]));
  },
  settings: async () => { D.settings = (await q(sb.from('settings').select('*').eq('id', 1).maybeSingle())) || {}; HAS.road = 'road_k' in D.settings; },
  // reference lists: territories, shop categories, price types and their prices
  // (until the database update is run these tables do not exist: the app then works as before, without them)
  ref: async () => {
    try {
      const [t, c, pt, pp] = await Promise.all([q(sb.from('territories').select('*').order('sort').order('name')), q(sb.from('client_categories').select('*').order('sort').order('name')),
        q(sb.from('price_types').select('*').order('sort').order('name')), all(() => sb.from('product_prices').select('*').order('price_type_id').order('product_id'))]);
      D.terr = t; D.cats = c; D.ptypes = pt; D.pp = new Map(pp.map(r => [r.price_type_id + '|' + r.product_id, +r.price])); M.cats = new Map(c.map(x => [x.id, x])); HAS.ref = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('ref', e); D.terr = []; D.cats = []; D.ptypes = []; D.pp = new Map(); M.cats = new Map(); HAS.ref = false; }
  },
  // a shop's own wholesale thresholds (stage 27; until the database update is run there are none, and no wholesale)
  opt: async () => {
    try { const r = await all(() => sb.from('client_opt').select('client_id, product_id, min_qty').order('client_id').order('product_id')); D.copt = new Map(r.map(x => [x.client_id + '|' + x.product_id, +x.min_qty])); HAS.opt = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('opt', e); D.copt = new Map(); HAS.opt = false; }
  },
  // reason lists and returns (until the database update is run they do not exist: built-in lists, no returns)
  reasons: async () => { try { D.reasons = await q(sb.from('reasons').select('*').order('sort').order('name')); HAS.ret = true; } catch (e) { if (!noTbl(e)) throw e; console.warn('reasons', e); D.reasons = []; HAS.ret = false; } },
  // waiting returns always; besides them the office's month on screen, for others the last 30 days
  rets: async () => {
    const m = S.f.q.m;
    try {
      const sel = '*, return_items(*)', lists = [all(() => sb.from('returns').select(sel).eq('status', 'new').order('date'))];
      lists.push(isBoss() ? all(() => sb.from('returns').select(sel).gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date'))
        : all(() => sb.from('returns').select(sel).gte('date', addDays(today(), -30)).order('date')));
      const got = await Promise.all(lists); if (m !== S.f.q.m) return;
      const mp = new Map(); for (const l of got) for (const r of l) mp.set(r.id, r);
      D.rets = [...mp.values()].sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at)); MO.rets = m;
    } catch (e) {
      if (noTbl(e)) { console.warn('rets', e); D.rets = []; MO.rets = m; return; }
      if (isBoss() && MO.rets !== m) D.rets = D.rets.filter(x => x.status === 'new');   // another month's: only the waiting ones are of any month
      throw e;
    }
  },
  // the goods drivers took back from shops that the office has not taken in yet (they are in the vans), the evenings
  // taken in (a driver: his own, their totals only — the lines carry the purchase cost) and the brak stock (0021).
  // Before that database update there are none: a return taken back goes into the stock at once, as before
  rpend: async () => {
    if (!isBoss() && S.role !== 'driver') return;
    try { D.rpend = (await q(sb.rpc('ret_pending'))) || []; HAS.qb = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('rpend', e); D.rpend = []; HAS.qb = false; }
  },
  racc: async () => {
    if (!isBoss() && S.role !== 'driver') return;
    try { D.racc = (await q(sb.from('ret_accepts').select(isBoss() ? '*, ret_accept_items(*)' : '*').order('created_at', { ascending: false }).limit(isBoss() ? 100 : 10))) || []; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('racc', e); D.racc = []; }
  },
  rstock: async () => {
    if (!isBoss()) return;
    try { D.rstock = new Map(((await q(sb.rpc('ret_stock'))) || []).map(r => [r.product_id, { b: +r.brak, c: +r.car }])); }
    catch (e) { if (!noTbl(e)) throw e; console.warn('rstock', e); D.rstock = new Map(); }
  },
  // cash collection (0022): the open assignments and those of the last week (a driver: his own). Before that database
  // update there are none, and the screens are as before
  cols: async () => {
    if (!isBoss() && S.role !== 'driver') return;
    try {
      const sel = () => sb.from('collections').select('*'), d = addDays(today(), -7);
      const L = await Promise.all([all(() => sel().eq('status', 'open').order('date').order('id')), all(() => sel().gte('date', d).order('date').order('id')),
        all(() => sel().gte('done_at', dayRange(d)[0]).order('done_at').order('id'))]);   // and done in the week, whatever day it was for
      const m = new Map(); for (const x of L.flat()) m.set(x.id, x);
      D.cols = [...m.values()].sort((x, y) => (x.date + x.created_at).localeCompare(y.date + y.created_at)); HAS.col = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('cols', e); D.cols = []; HAS.col = false; }
  },
  // cashboxes, expense types, money moves and the boxes' figures for the month on screen: office only
  // (until the database update is run they do not exist: the cash screen then works as before)
  boxes: async () => {
    if (!isBoss()) return;
    try { [D.boxes, D.ecats] = await Promise.all([q(sb.from('cashboxes').select('*').order('sort').order('name')), q(sb.from('expense_categories').select('*').order('sort').order('name'))]); HAS.box = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('boxes', e); D.boxes = []; D.ecats = []; HAS.box = false; }
  },
  // suppliers and what is owed to them, their payments, written-off goods and stock counts: office only
  // (until the database update is run they do not exist: the stock screen then works as before)
  sup: async () => {
    if (!isBoss()) return;
    try {
      const [s, d] = await Promise.all([q(sb.from('suppliers').select('*').order('name')), q(sb.rpc('supplier_debts'))]);
      D.sups = s; D.sdebt = new Map(d.map(r => [r.supplier_id, { b: +r.bought, p: +r.paid, d: +r.debt }])); HAS.sup = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('sup', e); D.sups = []; D.sdebt = new Map(); HAS.sup = false; }
  },
  spays: async () => { if (!isBoss()) return; try { D.spays = await q(sb.from('supplier_payments').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(100)); } catch (e) { if (!noTbl(e)) throw e; D.spays = []; } },
  woffs: async () => { if (!isBoss()) return; try { D.woffs = await q(sb.from('write_offs').select('*, write_off_items(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(50)); } catch (e) { if (!noTbl(e)) throw e; D.woffs = []; } },
  counts: async () => { if (!isBoss()) return; try { D.counts = await q(sb.from('stock_counts').select('*, stock_count_items(*)').order('seq', { ascending: false }).limit(20)); } catch (e) { if (!noTbl(e)) throw e; D.counts = []; } },
  // tasks: the office sees all open ones and those done in the last 60 days; everyone else their own (with the shops they name)
  tasks: async () => {
    try {
      const sel = () => sb.from('tasks').select('*');
      const [open, rest] = await Promise.all([all(() => sel().eq('status', 'open').order('due').order('created_at')),
        q(sel().neq('status', 'open').gte('done_at', addDays(today(), -60) + 'T00:00:00').order('done_at', { ascending: false }).limit(300))]);
      const ts = isBoss() ? null : new Map((await q(sb.rpc('task_shops'))).map(r => [r.task_id, r]));
      D.tasks = [...open, ...rest]; if (ts) D.tshops = ts; HAS.task = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('tasks', e); D.tasks = []; D.tshops = new Map(); HAS.task = false; }
  },
  // shops in Telegram: their unanswered messages (not for drivers), and who of each shop is linked
  reqs: async () => { if (S.role === 'driver') return; try { D.reqs = (await q(sb.from('shop_requests').select('*').eq('status', 'new').order('created_at', { ascending: false }).limit(300))).reverse(); HAS.shop = true; } catch (e) { if (!noTbl(e)) throw e; D.reqs = []; } },
  shoptg: async () => {
    try { const m = new Map(); for (const r of await all(() => sb.from('client_tg').select('*').order('linked_at'))) { if (!m.has(r.client_id)) m.set(r.client_id, []); m.get(r.client_id).push(r); } D.shopTg = m; HAS.shop = true; }
    catch (e) { if (!noTbl(e)) throw e; D.shopTg = new Map(); HAS.shop = false; }
  },
  // how old the shops' debts are (the reports; an agent's debtors list)
  aging: async () => { if (S.role === 'driver') return; try { D.aging = new Map((await all(() => sb.rpc('debt_aging').order('client_id'))).map(r => [r.client_id, r])); HAS.rep6 = isBoss(); HAS.aging = true; } catch (e) { if (!noTbl(e)) throw e; D.aging = new Map(); HAS.rep6 = false; HAS.aging = false; } },
  // the reports screen asks the server again next time it is shown
  hrep: async () => { H.key = ''; EF.at = 0; RD.at = 0; }, // reports read again when shown (the promotion effect keeps its figures until the new ones come)
  // cash differences (the office): all of them, newest first (until the database update is run there are none)
  // the archive's history (office): the last line of each shop and staff member, and the list for Nazorat
  alog: async () => {
    if (!isBoss()) { D.alog = []; M.alog = new Map(); return; }
    try { D.alog = await q(sb.from('archive_log').select('*').order('at', { ascending: false }).limit(2000)); HAS.alog = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('alog', e); D.alog = []; HAS.alog = false; }
    M.alog = new Map(); for (const r of D.alog) if (!M.alog.has(r.obj_id)) M.alog.set(r.obj_id, r);
  },
  // chains of shops («Tarmoq»): everybody working reads their names (until the database update is run there are none)
  // the weekly plan's savings (0030): the office everyone's, a supervisor his agents'; until the database update there are none
  wk: async () => {
    if (!isBoss() && S.role !== 'supervisor') { D.wk = []; return; }
    try { D.wk = await q(sb.from('week_plans').select('id, agent_id, at, by_id, n, undone_at, undone_by').order('at', { ascending: false }).limit(1000)); HAS.wk = true; }
    // no table (the database update is not run): no screen; no internet: the list as it was
    catch (e) { if (!noTbl(e)) throw e; console.warn('wk', e); D.wk = []; HAS.wk = false; }
  },
  chains: async () => {
    try { D.chains = await q(sb.from('chains').select('*').order('sort').order('name')); HAS.chain = true; }
    // no table (the database update is not run): no chains; no internet: the list as it was
    catch (e) { if (!noTbl(e)) throw e; console.warn('chains', e); D.chains = []; HAS.chain = false; }
    M.chains = new Map(D.chains.map(x => [x.id, x]));
  },
  watch: async () => { if (S.role !== 'rahbar') return; try { D.watch = await q(sb.rpc('watch_info')); HAS.watch = !!D.watch; } catch (e) { if (!noTbl(e)) throw e; console.warn('watch', e); D.watch = null; HAS.watch = false; } },
  iss: async () => { if (!isBoss()) return; try { D.iss = await all(() => sb.from('cash_issues').select('*').order('date', { ascending: false }).order('created_at', { ascending: false })); HAS.iss = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('iss', e); D.iss = []; HAS.iss = false; } },
  // the month's results of agents and drivers (the office: everyone; others: their own)
  // (a list of one month: when another month's did not come, the old month's figures are not left under its name; a slow
  // answer for a month already left is dropped)
  kpi: async () => {
    if (!S.role) return; const m = S.month;
    try { const l = await q(sb.rpc('kpi_report', { m })); if (m !== S.month) return; D.kpi = l; MO.kpi = m; HAS.kpi = isBoss() || S.role === 'supervisor'; }
    catch (e) { const no = noTbl(e); if (no || MO.kpi !== m) D.kpi = []; if (!no) throw e; HAS.kpi = false; }
  },
  // salary: the owner everyone's with the rules and the month's bonuses; others their own month
  sal: async () => {
    const m = S.month, own = S.role === 'rahbar';
    try {
      const [l, ru, ad] = await Promise.all([q(sb.rpc('salary_report', { m })), ...(own ? [q(sb.from('salary_rules').select('*').order('month', { ascending: false })), q(sb.from('salary_adj').select('*').eq('month', m).order('created_at'))] : [])]);
      if (m !== S.month) return;
      D.sal = l; if (own) { D.srules = ru; D.sadj = ad; } MO.sal = m; HAS.sal = own;
    } catch (e) {
      const no = noTbl(e); if (no || MO.sal !== m) { D.sal = []; D.sadj = []; }   // the rules are of every month: they stay
      if (!no) throw e; D.srules = []; MO.sal = m; HAS.sal = false;
    }
  },
  boxrep: async () => {
    if (!isBoss()) return; const n = NET.n, m = S.month;
    // MO.boxrep: the month the balances are of; for any other month the screen says «—», not nought
    try { const l = await q(sb.rpc('cashbox_report', { m })); if (m !== S.month || !newer('boxrep', n)) return; D.boxrep = new Map(l.map(r => [r.box_id, { b0: +r.bal0, inc: +r.inc, out: +r.outg, b1: +r.bal1 }])); MO.boxrep = m; }
    catch (e) { if (noTbl(e)) { D.boxrep = new Map(); MO.boxrep = m; } else throw e; }
  },
  // promotions and permissions (stage 10): every worker reads the promotions, the permissions as the database shows them to each
  promo: async () => {
    try {
      const [p, g] = await Promise.all([all(() => sb.from('promos').select('*').order('created_at').order('id')),
        S.role === 'driver' ? [] : all(() => sb.from('grants').select('*').order('created_at', { ascending: false }).order('id'))]);
      D.promos = p; D.grants = g; HAS.promo = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('promo', e); D.promos = []; D.grants = []; HAS.promo = false; }
  },
  // equipment at shops (stage 9): every worker sees it, the office writes it
  eq: async () => {
    try { D.equip = await all(() => sb.from('equipment').select('*').order('created_at')); HAS.eq = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('eq', e); D.equip = []; HAS.eq = false; }
  },
  moves: async () => {
    if (!isBoss()) return; const m = S.month;
    try { const l = await all(() => sb.from('cash_moves').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false })); if (m !== S.month) return; D.moves = l; MO.moves = m; }
    catch (e) { const no = noTbl(e); if (no || MO.moves !== m) D.moves = []; if (!no) throw e; }
  },
  // the owner's profit and loss compares with the month before
  pnl: async () => {
    if (S.role !== 'rahbar') return; const p = shiftMonth(S.month, -1);
    try {
      const [r, ex] = await Promise.all([q(sb.rpc('month_report', { m: p })), all(() => sb.from('expenses').select('category, amount').gte('date', p + '-01').lt('date', S.month + '-01').order('date'))]);
      if (p !== shiftMonth(S.month, -1)) return;
      D.pnl = { m: p, rep: { ...NOREP, ...r }, exps: ex }; MO.pnl = p;
    } catch (e) { const no = noTbl(e); if (no || MO.pnl !== p) D.pnl = null; if (!no) throw e; MO.pnl = p; console.warn('pnl', e); }
  },
  visits: async () => { D.visits = await all(() => sb.from('visits').select('*').eq('date', S.f.v.date).order('at', { ascending: false })); },
  tg: async () => {
    const r = isBoss() ? await q(sb.rpc('tg_status')) : await q(sb.from('tg_links').select('*').eq('staff_id', S.me.id));
    D.tg = new Map(r.map(x => [x.staff_id, x]));
  },
  locs: async () => { if (!isBoss()) return; const [a, b] = dayRange(S.f.v.date); D.locs = await all(() => sb.from('locations').select('*').gte('at', a).lt('at', b).order('at')); },
};
/* ---------- what has come and what has not (the audit's SD-01 and SD-02) ---------- */
// ok, bad: the number of the last reading of a list that came and of one that did not (a later reading decides);
// run: the reading on its way and when it began; on: a page is on screen (not the login or «could not load»)
// due: written since — only a reading that began later knows it;
// at: the number of the reading each money or shop list on screen is of; lo: those begun before this login; err: what went wrong
const NET = { on: false, ep: 0, n: 0, lo: 0, at: new Map(), err: new Map(), due: new Map(), ok: new Map(), bad: new Map(), run: new Map(), t: null, ms: 15e3, busy: false };
// a slow answer that began earlier never covers a newer one (a payment just counted would go off the debt again, and be
// written twice), nor the lists of whoever has logged in since. n: NET.n when the loader began
const newer = (k, n) => n > NET.lo && n >= (NET.at.get(k) || 0) && !!NET.at.set(k, n);
// the month each list of one month on screen is of; the orders this phone has written that the list does not know yet
const MO = {}, TMP = new Map();
// their names for the warning
const NETN = { staff: 'xodimlar', products: 'mahsulotlar', clients: "do'konlar", settings: 'sozlamalar', ref: 'narx turlari va toifalar', opt: 'optom shartlari', reasons: 'sabablar', rets: 'qaytarishlar', visits: 'tashriflar', locs: 'GPS izlari',
  orders: 'buyurtmalar', debts: 'qarzlar', pays: "to'lovlar", exps: 'xarajatlar', hands: 'topshirilgan pullar', cash: "qo'ldagi pul", stock: "ombor qoldig'i", receipts: 'kirimlar', costs: 'tannarxlar', rep: 'oy hisoboti', plan: 'reja', routes: 'marshrutlar',
  closed: 'yopilgan oylar', arch: 'arxiv hajmi', tg: 'Telegram ulanishlari', boxes: 'kassalar', boxrep: "kassa qoldig'i", moves: "pul ko'chirishlar", pnl: "o'tgan oy foydasi", sup: 'yetkazib beruvchilar', spays: "yetkazib beruvchi to'lovlari",
  woffs: 'hisobdan chiqarishlar', counts: 'sanoqlar', tasks: 'vazifalar', kpi: 'KPI', sal: 'ish haqi', reqs: "do'konlar xabarlari", shoptg: "do'konlar Telegrami", aging: 'qarz muddatlari', iss: 'kassa farqlari', eq: 'jihozlar', promo: 'aksiyalar',
  wk: 'haftalik reja', watch: 'nazorat', alog: 'arxiv tarixi', chains: 'tarmoqlar', pins: 'borish vaqtlari', rpend: 'mashinadagi mollar', racc: 'qabul qilingan qaytarishlar', rstock: 'brak ombori', cols: 'inkassatsiya' };
const netNames = l => { const n = [...new Set(l.map(k => NETN[k]).filter(Boolean))]; return n.slice(0, 2).join(', ') + (n.length > 2 ? ` va yana ${n.length - 2} ta` : ''); };
// the lists the app opens and works without, as before their database update: the person is told, nothing stops
const SOFT = new Set(['ref', 'opt', 'reasons', 'rets', 'rpend', 'racc', 'rstock', 'cols', 'boxes', 'boxrep', 'moves', 'pnl', 'sup', 'spays', 'woffs', 'counts', 'tasks', 'kpi', 'sal', 'reqs', 'shoptg', 'aging', 'iss', 'eq', 'promo', 'wk', 'watch', 'alog', 'chains', 'pins', 'hrep']);
// one list read once; gives back its error (never thrown) or null
function readOne(k) {
  const n = ++NET.n, ep = NET.ep; NET.run.set(k, [n, Date.now()]);
  const end = f => { if (ep !== NET.ep) return; if (NET.run.get(k)?.[0] === n) NET.run.delete(k); f(); netBar(); };
  return LOAD[k]().then(() => { end(() => { if (n > (NET.ok.get(k) || 0)) NET.ok.set(k, n); if ((NET.bad.get(k) || 0) <= n) NET.bad.delete(k); }); return null; },
    e => { console.warn(k, e); const t = errText(e), nt = /^Internet aloqasi/.test(t), was = NET.bad.has(k); if (ep === NET.ep) NET.err.set(k, nt ? '' : t);
      end(() => { if (n > (NET.ok.get(k) || 0)) NET.bad.set(k, Math.max(n, NET.bad.get(k) || 0)); }); if (SOFT.has(k) && !nt && !was) logErr(e, 'yuklash: ' + k); return e; });
}
async function load(...keys) { await Promise.all(keys.map(k => readOne(k).then(e => { if (e && !SOFT.has(k)) throw e; }))); }
// read with 10 seconds of patience: a list that has not come by then counts as not loaded (its reading goes on, and the
// page is drawn when it comes). Gives back the lists that are missing
async function readIn(keys, ms = 1e4) {
  const all = Promise.all(keys.map(readOne)); let t;
  const late = await Promise.race([all.then(() => false), new Promise(r => { t = setTimeout(() => r(true), ms); })]); clearTimeout(t);
  if (late) { for (const k of keys) { const r = NET.run.get(k); if (r) { NET.bad.set(k, Math.max(NET.bad.get(k) || 0, r[0])); NET.err.set(k, ''); } } netBar(); all.then(netDraw); }
  return keys.filter(k => NET.bad.has(k));
}
// after a writing that went through: the lists are read again. If they do not come, the person is told that it IS written —
// never «try again», which would write it twice (SD-02). A refused writing never gets here: busy() says «try again», as before
async function saved(...keys) {
  for (const k of keys) NET.due.set(k, NET.n);
  const l = await readIn([...new Set(keys)]);
  if (l.length) toast(`Bazaga yozildi, takrorlash shart emas. Ekranda hali yangilanmadi: ${netNames(l)} — aloqa qaytganda o'zi yangilanadi.`, 0, 9e3);
  return !l.length;
}
// an order this phone has just written, changed, delivered or cancelled: the list shows it so until it is read again
function tmpOrder(o) { if (!o?.id) return; const x = { ...o, tmp: true }; TMP.set(o.id, { n: ++NET.n, o: x }); D.orders = [...D.orders.filter(y => y.id !== o.id), x]; }
const tmpOf = cid => [...TMP.values()].some(t => t.o.client_id === cid && t.o.status !== 'cancelled' && t.o.status !== 'delivered');
// such an order is opened only once the list is read (its number and its version are there)
function tmpWait(o, again) {
  if (!o?.tmp) return true;
  if (!NET.bad.has('orders')) toast("Buyurtma yozildi, ro'yxat yangilanmoqda: bir necha soniyadan keyin oching");
  else ready(() => { if (D.orders.some(x => x.id === o.id && !x.tmp)) again(); }, ['orders']);
  return false;
}
// A window that writes back what the lists show opens only when they have come (SD-01): at once when nothing is missing;
// else they are read once more, and it opens then, or the person is told. strict: they must be up to date; had: enough
// that they came once since the app was opened (an agent goes on writing orders with the lists of the morning)
const lack = (strict, had) => [...strict.filter(k => NET.bad.has(k) || (NET.ok.get(k) || 0) <= (NET.due.get(k) ?? -1) || /^(sal|boxrep|plan)$/.test(k) && MO[k] !== S.month), ...had.filter(k => NET.bad.has(k) && !NET.ok.has(k))];
// skip: opens the window without the strict lists that do not come
function ready(again, strict, had = [], skip = null) {
  const l = lack(strict, had); if (!l.length) return true;
  if (S.gate) S.gate.remove();   // the last tap counts
  const was = sbox.firstChild, v = S.view, ep = NET.ep, d = S.gate = toastEl(`Ro'yxat yuklanmoqda: ${netNames(l)}…`, 0, 12e3);
  readIn(l).then(() => {
    d.remove(); if (ep !== NET.ep || S.gate !== d) return; S.gate = null;
    if (sbox.firstChild !== was || S.view !== v || S.win?.size || !$('#ask').hidden) return;   // the person went on to something else meanwhile
    const m = lack(strict, had);
    const er = m.map(k => NET.err.get(k)).find(Boolean);   // not the internet's fault: said as it is
    if (m.length && skip && m.every(k => strict.includes(k))) skip();
    else if (m.length) toast(`Ro'yxat yuklanmadi: ${netNames(m)}. Xato yozilib qolmasligi uchun oyna ochilmadi: ${er ? `server xatosi («${er}»). Birozdan keyin yana bosing, takrorlansa rahbarga ayting.` : 'internet qaytgach yana bosing.'}`, 1); else again();
    netDraw();
  });
  return false;
}
// the warning under the header: which lists did not come. They are read again by themselves — at once when the internet
// is back or the app comes to the front, else after 15 s, 30 s … 5 min. Only read: nothing is ever sent again by itself
function netBar() {
  const ks = NET.on ? [...NET.bad.keys()].filter(k => NETN[k]) : [], late = NET.on && !ks.length && S.netLate; let b = $('#netbar');
  if (!b) { if (!ks.length && !late) return; main.insertAdjacentHTML('beforebegin', '<div id="netbar" class="netbar" role="status" hidden><span></span><button class="btn sm" type="button" data-a="netGo">Yangilash</button></div>'); b = $('#netbar'); }
  const t = ks.length ? `Yuklanmadi: ${netNames(ks)}. Ekrandagi ma'lumot eski yoki to'liq emas; ${ks.some(k => NET.err.get(k)) ? "server javob bermadi, ilova o'zi qayta so'raydi" : "aloqa qaytganda o'zi yangilanadi"}.` : late ? "Yangi ma'lumot keldi: yozib bo'lishingiz bilan ekran yangilanadi." : '';
  if (b.firstElementChild.textContent !== t) b.firstElementChild.textContent = t;
  b.hidden = !t; b.lastElementChild.hidden = !ks.length;
  document.documentElement.style.setProperty('--nb', t ? b.offsetHeight + 'px' : '0px');
  if (ks.length && !NET.t && !NET.busy) netPlan();
}
function netPlan() { clearTimeout(NET.t); NET.t = setTimeout(() => netRetry(false), NET.ms); }
async function netRetry(now) {
  clearTimeout(NET.t); NET.t = null; if (now) NET.ms = 15e3;
  if (!NET.on || !NET.bad.size) { NET.ms = 15e3; return; }
  const old = Date.now() - 2e4, ks = document.hidden ? [] : [...NET.bad.keys()].filter(k => !(NET.run.get(k)?.[1] > old));   // not those being read right now
  if (ks.length) { NET.busy = true; const m = await readIn(ks); NET.busy = false; if (m.length < ks.length) netDraw(); }
  if (NET.on && NET.bad.size) { netPlan(); NET.ms = Math.min(NET.ms * 2, 3e5); } else NET.ms = 15e3;
}
// the page is drawn with the lists that came, but not under a person's hands: not while a window is open, a field is
// being written in, or something typed on the page is not saved yet
const typed = i => i.matches('select') ? i.selectedIndex !== Math.max(0, [...i.options].findIndex(o => o.defaultSelected)) : /^(checkbox|radio)$/.test(i.type) ? i.checked !== i.defaultChecked : i.type !== 'search' && i.value !== i.defaultValue;
// (what only chooses what the page shows — a date, a month, an agent — is not typing: drawn again, it keeps its choice)
const FILT = /^(om_all|a_date|v_date|v_st|k_m|q_m|o_(from|to|fst|fag|fdr)|t_f(st|who)|eq_(w|st)|is_f(m|b|w2)|np_\w+|pr_d[12]|h_(from|to|ag|rs|sleep|icd)|c_(dist|cat|ag|day|st|fl))$/;
const netHold = () => { const f = $$('input, select, textarea', main).filter(i => !FILT.test(i.id)); return !sheet.hidden || wkHold() || f.includes(document.activeElement) || f.some(typed); };
function netDraw() {
  if (!NET.on) return; clearTimeout(NET.lt); NET.lt = null;
  if (netHold()) { S.netLate = true; NET.lt = setTimeout(netDraw, 1500); netBar(); return; }
  render();
}
window.addEventListener('online', () => netRetry(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) netRetry(true); });
const ALL = ['staff', 'products', 'clients', 'settings', 'ref', 'opt', 'reasons', 'rets', 'visits', 'locs', 'orders', 'debts', 'pays', 'exps', 'hands', 'cash', 'stock', 'receipts', 'costs', 'rep', 'plan', 'routes', 'closed', 'tg',
  'boxes', 'boxrep', 'moves', 'pnl', 'sup', 'spays', 'woffs', 'counts', 'tasks', 'kpi', 'sal', 'reqs', 'shoptg', 'aging', 'iss', 'eq', 'promo', 'wk', 'watch', 'alog', 'chains', 'pins', 'rpend', 'racc', 'rstock', 'cols'];
const pending = new Set(); let pTimer = null;
// the database has no driver's list yet (before stage 17, or after its way back): q() turns that into «bazani yangilash»
const DSHOP_OLD = /driver_shops|PGRST202|does not exist|schema cache|bazani yangilash/i;
// drawn again after a live update; on the weekly plan not while a day is being picked, the search typed or it saves:
// then once that is done
// (nor over prices typed and not saved yet)
const liveRender = () => { if (!sheet.hidden) return; if (wkHold()) { S.wkLate = true; return; } if ($$('.ppi, .opi, .omi', main).some(typed)) return netDraw(); render(); };
document.addEventListener('focusout', e => { if (S.wkLate && e.target.matches?.('.wk_sel, #wk_q')) setTimeout(() => { if (S.wkLate && !wkHold() && sheet.hidden) render(); }, 400); });
function reloadSoon(k) { pending.add(k); clearTimeout(pTimer); pTimer = setTimeout(async () => { const ks = [...pending]; pending.clear(); if ((await readIn(ks)).length < ks.length) liveRender(); }, 400); }
async function drvTick() {
  if (S.role !== 'driver' || document.hidden) return;
  const was = JSON.stringify([D.clients, [...(D.debt || new Map())], D.rpend, D.racc, D.cols]);
  try { await load('clients', 'debts', ...(HAS.qb ? ['rpend', 'racc'] : []), ...(HAS.col !== false ? ['cols'] : [])); } catch (e) { return; }   // and what the office took in of his van, and his shops to collect from
  if (JSON.stringify([D.clients, [...D.debt], D.rpend, D.racc, D.cols]) !== was && sheet.hidden) render();
}
// Live updates. The tables every database has share one channel; the tables of each later database update get a channel
// of their own, opened only when they loaded: a channel that names a missing table stops all its live updates.
const LIVE = { bad: new Set(), t: null, r: null };
function subscribe() {
  const mk = (name, f) => {
    const ch = sb.channel(name), on = (t, ...ks) => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => ks.forEach(reloadSoon)); f(on, ch);
    ch.subscribe(st => {
      if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        LIVE.bad.add(name);
        if (!LIVE.t) LIVE.t = setTimeout(() => { LIVE.t = null; if (LIVE.bad.size) logErr({ message: "Jonli yangilanish 2 daqiqadan ko'p uzilib qoldi", stack: [...LIVE.bad].join(', ') }, 'live'); }, 12e4);
      } else if (st === 'SUBSCRIBED' && LIVE.bad.delete(name) && !LIVE.bad.size) {
        clearTimeout(LIVE.t); LIVE.t = null; clearTimeout(LIVE.r);
        LIVE.r = setTimeout(() => load(...ALL).then(liveRender, () => { }), 1500);   // what changed meanwhile
      }
    });
  };
  mk('live', (on, ch) => {
    for (const t of ['clients', 'staff']) on(t, t, ...(isBoss() ? ['alog'] : []));   // a taking off brings its reason
    if (S.role === 'driver') on('orders', 'clients', ...(HAS.pin !== false ? ['pins'] : [])); // an order given to a driver brings its shop (and its time for the day) to him at once
    on('visits', 'visits', ...(HAS.kpi !== false ? ['kpi'] : []));
    on('orders', 'orders', 'debts', 'stock', 'rep', ...(HAS.task !== false ? ['kpi', 'sal'] : []), ...(HAS.aging !== false ? ['aging'] : []), ...(HAS.rep6 !== false ? ['hrep'] : [])); on('order_items', 'orders', 'debts', 'stock', 'rep');
    on('payments', 'debts', 'pays', 'cash', 'rep', 'boxrep', ...(HAS.aging !== false ? ['aging'] : []), ...(HAS.rep6 !== false ? ['hrep'] : [])); on('handovers', 'hands', 'cash', 'boxrep'); on('expenses', 'exps', 'rep', 'boxrep', 'pnl', 'sal', ...(HAS.road !== false ? ['hrep'] : [])); on('plans', 'plan');
    on('routes', 'routes'); on('closed_months', 'closed'); on('tg_links', 'tg');
    on('receipts', 'receipts', 'stock', 'sup', 'costs', 'rep', 'pnl'); on('receipt_items', 'receipts', 'stock'); on('products', 'products', 'costs');
    if (isBoss()) ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'locations' }, p => {
      const r = p.new; if (!r) return;
      // the operator cannot see the link table itself, so a Telegram point is the sign that live sharing may have started
      if (r.source === 'telegram' && S.role === 'operator' && !tgLive(D.tg.get(r.staff_id))) reloadSoon('tg');
      const [a, b] = dayRange(S.f.v.date), t = new Date(r.at); if (t >= new Date(a) && t < new Date(b)) { D.locs.push(r); if (sheet.hidden && (S.view === 'xarita' || S.view === 'tashrif')) render(); }
    });
  });
  // (HAS.x is false only when the database has no such table: a list that had no internet at the start still gets its channel)
  if (HAS.ref !== false) mk('live-ref', on => { for (const t of ['territories', 'client_categories', 'price_types', 'product_prices']) on(t, 'ref'); if (HAS.opt !== false) on('client_opt', 'opt'); });
  if (HAS.ret !== false) mk('live-ret', on => {
    on('returns', 'rets', 'debts', 'stock', 'rep', ...(HAS.task !== false ? ['kpi', 'sal'] : []), ...(HAS.aging !== false ? ['aging'] : []), ...(HAS.rep6 !== false ? ['hrep'] : []), ...(HAS.qb !== false ? ['rpend', 'rstock'] : [])); on('return_items', 'rets', 'stock', ...(HAS.qb !== false ? ['rpend', 'rstock'] : [])); on('reasons', 'reasons');
    if (S.role === 'driver') on('returns', 'clients', ...(HAS.pin !== false ? ['pins'] : [])); // a return given to a driver brings its shop (and its time for the day) into the driver's list (and a week later takes it away)
  });
  if (HAS.box !== false && isBoss()) mk('live-box', on => { on('cashboxes', 'boxes', 'boxrep'); on('cash_moves', 'moves', 'boxrep'); on('expense_categories', 'boxes'); });
  if (HAS.shop !== false) mk('live-shop', on => { on('shop_requests', 'reqs'); });
  if (HAS.iss !== false && isBoss()) mk('live-iss', on => on('cash_issues', 'iss'));
  if (HAS.eq !== false) mk('live-eq', on => on('equipment', 'eq'));
  if (HAS.promo !== false) mk('live-promo', on => { on('promos', 'promo'); on('grants', 'promo'); });
  if (HAS.task !== false) mk('live-task', on => on('tasks', 'tasks', 'kpi'));
  if (HAS.sal !== false && S.role === 'rahbar') mk('live-sal', on => { on('salary_rules', 'sal'); on('salary_adj', 'sal'); });
  if (HAS.watch !== false && S.role === 'rahbar') mk('live-watch', on => on('deleted_docs', 'watch'));
  if (HAS.wk !== false && (isBoss() || S.role === 'supervisor')) mk('live-wk', on => on('week_plans', 'wk'));   // a saving by someone else
  if (HAS.chain !== false) mk('live-chain', on => on('chains', 'chains'));   // also when the first loading had no internet
  if (HAS.pin !== false && S.role !== 'agent') mk('live-pin', on => on('stop_times', 'pins'));
  // the office takes in a van: the goods leave it and go into the stock or the brak (0021); a driver hears his own evenings
  // an assignment reaches the driver (with its shop, its debt and its time for the day), its result the office (0022)
  if (HAS.col !== false && (isBoss() || S.role === 'driver')) mk('live-col', on => on('collections', 'cols', ...(S.role === 'driver' ? ['clients', 'debts', ...(HAS.pin !== false ? ['pins'] : [])] : [])));
  if (HAS.qb !== false && (isBoss() || S.role === 'driver')) mk('live-qb', on => { on('ret_accepts', 'rpend', 'racc', ...(isBoss() ? ['rstock', 'stock', 'rep', 'pnl'] : [])); if (isBoss()) on('ret_accept_items', 'rpend', 'racc', 'rstock', 'stock'); });
  if (HAS.sup !== false && isBoss()) mk('live-sup', on => { on('suppliers', 'sup'); on('supplier_payments', 'sup', 'spays', 'boxrep'); on('write_offs', 'woffs', 'stock', 'rep', 'pnl'); on('stock_counts', 'counts', 'stock', 'rep', 'pnl'); });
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
  try { await start(data.session.user); } catch (e) { bootFail(e); }
}
// the app could not load (a slow server, no internet): plain words, «try again», and the error goes to «Nazorat»
function bootFail(e) {
  logErr(e, 'kirish');
  if (S.dy) { clearInterval(S.dy); S.dy = null; document.removeEventListener('visibilitychange', dayTick); }
  main.innerHTML = `<div class="login"><h1>Ma'lumotlar yuklanmadi</h1><p>${esc(errText(e))}</p>
    <p class="mut">Internet sekin yoki server band bo'lishi mumkin: bir daqiqadan keyin «Qayta urinish»ni bosing.${S.me ? ' Takrorlansa, ofisga ayting: xato ofisga yozildi.' : ' Takrorlansa, ofisga ayting.'}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-a="reload">Qayta urinish</button><button class="btn" data-a="logout">Chiqish</button></div></div>`;
}
function loginView(msg = '') {
  menuClear(); $('#out').hidden = true;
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
    try { await start(data.user); } catch (e) { bootFail(e); }
  }); };
}
async function start(user) {
  S.uid = user.id;
  Object.assign(NET, { on: false, ep: NET.ep + 1, busy: false, lo: NET.n }); clearTimeout(NET.t); NET.t = null; for (const x of [NET.ok, NET.bad, NET.run, NET.at, NET.err, NET.due, TMP]) x.clear(); for (const k in MO) delete MO[k]; S.gate = null; S.netLate = false; netBar();
  const me = await q(sb.from('staff').select('*').eq('user_id', user.id).maybeSingle());
  $('#out').hidden = false; $('#out').onclick = () => A.logout();
  if (!me) return (await q(sb.rpc('has_owner'))) ? gate("Akkauntingiz hali xodimga biriktirilmagan. Rahbarga murojaat qiling.") : claimView();
  if (!me.active) return gate("Akkauntingiz arxivda (o'chirilgan). Rahbarga murojaat qiling.");
  S.me = me; S.role = me.role;
  $('#who').textContent = `${me.name} · ${RL[me.role]}`;
  await Promise.race([clockSync().catch(() => { }), new Promise(r => setTimeout(r, 3000))]);
  S.day = today();
  if (!S.dy) { S.dy = setInterval(dayTick, 6e4); document.addEventListener('visibilitychange', dayTick); }
  await load(...ALL);
  if (D.settings.company) $('#cname').textContent = D.settings.company;
  subscribe();
  if (S.role === 'agent' || S.role === 'driver') track.start();
  // the office's changes to his shops (his usual ones, a new location or phone) and the 7-day end reach a driver this way
  if (S.role === 'driver' && !S.dt) { S.dt = setInterval(drvTick, 3e5); document.addEventListener('visibilitychange', drvTick); }
  if (S.role === 'rahbar' && !S.wt) { S.wt = setInterval(watchTick, 6e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) watchTick(); }); }
  const want = location.hash.slice(1);
  S.view = navOf(S.role).some(([k]) => k === want) ? want : navOf(S.role)[0][0];
  NET.on = true; render();
}
// the server's clock: «today» follows it; the month and the date filters set when the app opened move with it
async function clockSync() {
  const t0 = Date.now(), { data, error } = await sb.rpc('server_time'), t1 = Date.now();
  if (error || !Number.isFinite(+data) || t1 - t0 > 1e4) return;
  const was = today(); setSkew(+data - (t0 + t1) / 2); const now = today();
  if (now === was) return;
  moveDay(was, now);
}
// what showed «today» (or this month) moves to the new day; a period of the office's orders is counted again
function moveDay(was, now) {
  if (S.month === was.slice(0, 7)) S.month = now.slice(0, 7);
  for (const f of Object.values(S.f)) for (const [k, v] of Object.entries(f)) { if (v === was) f[k] = now; else if (v === was.slice(0, 7)) f[k] = now.slice(0, 7); }
  if (S.f.o.r) setRange(S.f.o.r);
}
// the app kept open past midnight (a phone keeps it): the agent's list stayed on yesterday and his new order was not
// seen there (the role test of 20.12.2026). Once a minute and when the app comes back, a new day moves the date
// filters and reads everything again.
async function dayTick() {
  const now = today(), was = S.day;
  if (document.hidden || !S.me || !was || now === was) return;
  S.day = now; moveDay(was, now);
  try { await load(...ALL); } catch (e) { S.day = was; return; }   // tried again on the next tick
  liveRender();
}
const gate = t => { menuClear(); main.innerHTML = `<div class="login"><h1>Kirish cheklangan</h1><p>${esc(t)}</p><button class="btn" data-a="logout">Chiqish</button></div>`; };
function claimView() {
  menuClear();
  main.innerHTML = `<form class="login" id="cf"><h1>Birinchi sozlash</h1><p>Bu tizimga birinchi kirish. Siz <b>rahbar</b> bo'lasiz: barcha ma'lumotni ko'rasiz va xodimlarni qo'shasiz.</p>
    <label class="fld"><span>Ismingiz</span><input id="c_n" required></label><button class="btn pri big" type="submit">Rahbar sifatida boshlash</button></form>`;
  $('#cf').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await q(sb.rpc('claim_owner', { p_name: $('#c_n').value })); await start({ id: S.uid }); }); };
}

/* ---------- render ---------- */
function render() {
  S.wkLate = false; S.netLate = false;
  for (const m of S.maps.splice(0)) { try { m.stop(); m.remove(); } catch (e) { } }
  menuRender();
  const v = VIEWS[S.view]; main.innerHTML = v.html(); v.after?.(); fillPhotos().catch(() => { });
  netBar();
}
// on phones a table turns into cards: each cell is labelled with its column's name
new MutationObserver(() => { for (const c of $$('.stack td:not([data-l])')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } })
  .observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { const k = location.hash.slice(1); S.menu = null; drawerClose(); if (S.role && navOf(S.role).some(([x]) => x === k)) { S.view = k; closeSheet(); render(); } else if (S.role) menuRender(); });

/* ---------- the menu: on a computer the sections are grouped on the left and the money, reports and GPS are on top,
   as in Sales Doctor; on a phone everything is behind ☰ ---------- */
const ICO = {
  plan: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
  ord: '<path d="M2.5 4h2.3l2.3 11h11.3L21 7.5H6"/><circle cx="9" cy="19.3" r="1.4"/><circle cx="17" cy="19.3" r="1.4"/>',
  stock: '<path d="M3 8.5 12 3.5l9 5V20H3z"/><path d="M7 20v-7h10v7M7 16.5h10"/>',
  cli: '<path d="M4 21V5.5l8-3V21M12 9h8v12M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.6 14.2c3 .3 5.4 2.7 5.4 5.8"/>',
  set: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M2.5 12h3M18.5 12h3M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
};
// [id, title, views]: a group with one view is a plain link, with more it opens a list
const RAIL = [['plan', 'Reja', ['reja']], ['ord', 'Buyurtmalar', ['buyurtma', 'yetkazish', 'qaytarish', 'marshrut', 'aksiya']], ['stock', 'Ombor', ['ombor']],
  ['cli', 'Mijozlar', ['mijoz', 'hafta', 'yaqin', 'jihoz', 'keldim']], ['team', 'Jamoa', ['xodim', 'vazifa', 'kpi', 'ishhaqi', 'natija']], ['set', 'Sozlamalar', ['malumot', 'sozlama', 'nazorat']]];
const TOP = [['panel', 'Panel', ['panel']], ['hisobot', 'Hisobotlar', ['hisobot']], ['narx', 'Narx siyosati', ['narx']], ['money', 'Kassa', ['kassa', 'hisob', 'farq', 'foyda']], ['gps', 'GPS', ['xarita', 'tashrif']]];
function menuGroups(list) {
  const have = new Map(navOf(S.role)), used = new Set(list.flatMap(g => g[2]));
  const out = list.map(([id, t, ks]) => [id, t, ks.filter(k => have.has(k)).map(k => [k, have.get(k)])]).filter(g => g[2].length);
  return { out, rest: [...have].filter(([k]) => !used.has(k)) };
}
const mBadge = k => { const n = k === 'farq' ? issWait().length : 0; return n ? `<span class="cnt bad" title="E'tibor kutayotgan farqlar">${n}</span>` : ''; };
function menuRender() {
  if (!S.role) return menuClear();
  document.body.classList.add('menu'); $('#burger').hidden = false;
  const cur = S.view, top = menuGroups(TOP).out, railG = menuGroups(RAIL), side = [...railG.out, ...(railG.rest.length ? [['set', 'Boshqa', railG.rest.filter(([k]) => !TOP.some(g => g[2].includes(k)))]] : [])].filter(g => g[2].length);
  const link = ([k, t]) => `<a href="#${k}" class="${k === cur ? 'on' : ''}"${k === cur ? ' aria-current="page"' : ''}>${esc(t)}${mBadge(k)}</a>`;
  const open = id => S.menu === id;
  const ddBtn = (id, t, on, extra = '') => `<button class="ddb${on ? ' on' : ''}" data-a="mOpen" data-id="${id}" aria-expanded="${open(id)}" aria-haspopup="true">${esc(t)}${extra}<i aria-hidden="true">▾</i></button>`;
  nav.innerHTML = top.map(([id, t, items]) => {
    if (id === 'hisobot') {
      const tabs = hTabs();
      return `<div class="dd">${ddBtn('t-hisobot', items[0][1], cur === 'hisobot')}${open('t-hisobot') ? `<div class="ddm">${tabs.map(([k, tt]) => `<a href="#hisobot" data-a="mRep" data-id="${k}" class="${cur === 'hisobot' && S.f.h.tab === k ? 'on' : ''}">${esc(tt)}</a>`).join('')}</div>` : ''}</div>`;
    }
    if (items.length === 1) return link(items[0]);
    return `<div class="dd">${ddBtn('t-' + id, t, items.some(([k]) => k === cur), items.map(([k]) => mBadge(k)).join(''))}${open('t-' + id) ? `<div class="ddm">${items.map(link).join('')}</div>` : ''}</div>`;
  }).join('');
  rail.innerHTML = side.map(([id, t, items]) => {
    const on = items.some(([k]) => k === cur), body = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[id] || ICO.set}</svg><span>${esc(t)}</span>${items.map(([k]) => mBadge(k)).join('')}`;
    if (items.length === 1) return `<a href="#${items[0][0]}" class="ri${on ? ' on' : ''}"${on ? ' aria-current="page"' : ''} title="${esc(items[0][1])}">${body}</a>`;
    return `<div class="rg"><button class="ri${on ? ' on' : ''}" data-a="mOpen" data-id="r-${id}" aria-expanded="${open('r-' + id)}" aria-haspopup="true">${body}</button>${open('r-' + id) ? `<div class="fly"><b>${esc(t)}</b>${items.map(link).join('')}</div>` : ''}</div>`;
  }).join('');
  rail.hidden = false;
  // the phone's list: single sections first, then the groups with their names
  const all = [...top, ...side], single = all.filter(g => g[2].length === 1).map(g => g[2][0]), multi = all.filter(g => g[2].length > 1);
  $('#dbox').innerHTML = `<div class="dh"><div><b>${esc(D.settings.company || 'Distributsiya')}</b><br><small>${esc(S.me?.name || '')} · ${esc(RL[S.role] || '')}</small></div><button class="x" data-a="mClose" aria-label="Menyuni yopish">×</button></div>
    <div class="dg">${single.map(link).join('')}</div>${multi.map(([, t, items]) => `<div class="dg"><h4>${esc(t)}</h4>${items.map(link).join('')}</div>`).join('')}`;
}
function menuClear() {
  nav.innerHTML = ''; rail.innerHTML = ''; rail.hidden = true; document.body.classList.remove('menu'); $('#burger').hidden = true; S.menu = null; drawerClose();
}
function drawerClose() { if (drawer.hidden) return; drawer.hidden = true; $('#burger').setAttribute('aria-expanded', 'false'); if (sheet.hidden) document.body.classList.remove('lock'); }
$('#burger').addEventListener('click', () => { menuRender(); drawer.hidden = false; $('#burger').setAttribute('aria-expanded', 'true'); document.body.classList.add('lock'); ($('#dbox a.on') || $('#dbox a'))?.focus(); });
drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('#dbox a[href]')) drawerClose(); });
// a list opened from the menu closes on a click elsewhere or on Escape
document.addEventListener('click', e => { if (S.menu && !e.target.closest('.dd, .rg')) { S.menu = null; menuRender(); } }, true);
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!drawer.hidden) drawerClose(); else if (S.menu) { S.menu = null; menuRender(); } });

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

/* ---------- test mode bar ---------- */
function devBar() {
  const b = $('#devbar'); b.hidden = false;
  b.innerHTML = `<b>Sinov rejimi</b><span>Baza shu brauzerda; sahifa yangilansa qaytadan yaratiladi.</span>
    <label>GPS: <select id="dv_gps">${opts([['near', "Do'kon yonida (15 m)"], ['far', "Do'kondan 400 m"], ['weak', 'Aniqlik past (±120 m)'], ['real', 'Haqiqiy GPS']], S.dev.gps)}</select></label>
    <label>Kamera: <select id="dv_cam">${opts([['test', 'Sinov tasviri'], ['real', 'Haqiqiy kamera']], S.dev.cam)}</select></label>`;
  $('#dv_gps').onchange = e => { S.dev.gps = e.target.value; if (track.h) track.start(); };
  $('#dv_cam').onchange = e => { S.dev.cam = e.target.value; };
}

export { sb, logErr, sheet, sbox, isBoss, isRahbar, sName, cName, isMine, cAddr, cDays, terrNames, ptOf, priceOf, optMin, optOf, optPick, hasLL, depot, km, distM, radius, parseLoc, ymap, errText, q, all, fn, newId, nid, addRow, rpcOnce, toast, ask, delDoc, openSheet, closeSheet, tryClose, shHead, busy, simPos, geoErr, geo, track, cam, stamp, toBlob, fillPhotos, lmap, pin, NET, MO, load, readIn, saved, tmpOrder, tmpOf, tmpWait, ready, netRetry, netDraw, ALL, boot, start, render, menuRender, drawerClose, gpsLine, phRender, phShot, uploadPhoto };
