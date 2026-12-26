import CFG from './config.js';
import { $, $$, esc, fm, fmi, amt, setSkew, today, addDays, dayRange, opts, RL, DIST, DEPOT, monthName, DEV, S, D, DV, LOOK, clean, HAS, VER, M, VIEWS, A, LOAD, WRITE, READS, LATER, STAY, buttons, changing, tkNow, tkHm, tkDay, dFull } from './base.js';
import { setRange } from './orders.js';
import { wkHold, yqGps } from './routes.js';
import { issWait, PING, fixWant } from './cash.js';
import { hTabs } from './reports.js';
import { watchTick, tgLive } from './settings.js';

const NAV = {
  rahbar: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['qaytarish', 'Qaytarish'], ['marshrut', 'Marshrutlar'], ['aksiya', 'Aksiyalar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['jihoz', 'Jihozlar'], ['kassa', 'Kassa'], ['farq', 'Farqlar'], ['foyda', 'Foyda'], ['hisobot', 'Hisobotlar'], ['narx', 'Narx siyosati'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar'], ['vazifa', 'Vazifalar'], ['kpi', 'KPI'], ['ishhaqi', 'Ish haqi'], ['malumot', "Ma'lumotnomalar"], ['sozlama', 'Sozlamalar'], ['nazorat', 'Nazorat']],
  operator: [['panel', 'Panel'], ['buyurtma', 'Buyurtmalar'], ['qaytarish', 'Qaytarish'], ['marshrut', 'Marshrutlar'], ['aksiya', 'Aksiyalar'], ['xarita', 'Xarita'], ['tashrif', 'Borilgan joylar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['jihoz', 'Jihozlar'], ['kassa', 'Kassa'], ['farq', 'Farqlar'], ['hisobot', 'Hisobotlar'], ['narx', 'Narx siyosati'], ['ombor', 'Ombor'], ['reja', 'Reja'], ['xodim', 'Xodimlar'], ['vazifa', 'Vazifalar'], ['kpi', 'KPI'], ['malumot', "Ma'lumotnomalar"]],
  agent: [['buyurtma', 'Buyurtmalarim'], ['yaqin', 'Xarita'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlarim'], ['qaytarish', 'Qaytarish'], ['aksiya', 'Aksiyalar'], ['natija', 'Natijam'], ['vazifa', 'Vazifalarim']],
  driver: [['yetkazish', 'Yetkazish'], ['qaytarish', 'Qaytarish'], ['hisob', 'Kassam'], ['keldim', 'Keldim'], ['mijoz', 'Mijozlar'], ['vazifa', 'Vazifalarim']],
  // a supervisor watches their agents: their orders and shops, their figures, and gives them permissions
  supervisor: [['buyurtma', 'Buyurtmalar'], ['mijoz', 'Mijozlar'], ['hafta', 'Haftalik reja'], ['kpi', 'KPI'], ['narx', 'Narx siyosati'], ['aksiya', 'Ruxsatlar']],
};
// screens that need a database update: shown unless the base has answered that it has no such tables
const NEED = { vazifa: 'task', kpi: 'kpi', ishhaqi: 'sal', hisobot: 'rep6', farq: 'iss', jihoz: 'eq', aksiya: 'promo', nazorat: 'watch', hafta: 'wk', narx: 'opt' };
const navOf = r => (NAV[r] || []).filter(([k]) => !NEED[k] || HAS[NEED[k]] !== false);
// what each role has of them before the base has answered: a list is read when a page needs it, and the page does not wait to learn whether the list exists
const has0 = r => { const o = r === 'rahbar' || r === 'operator', s = o || r === 'supervisor', d = o || r === 'driver', m = {};
  for (const [l, v] of [['ref ret opt promo chain eq task shop short', true], ['box far iss sup rep6 alog', o], ['kpi wk', s], ['qb col', d], ['pin', r !== 'agent'], ['aging rreq', r !== 'driver'], ['sal watch', r === 'rahbar']]) for (const k of l.split(' ')) m[k] = v; return m; };
/* ---------- the lock: only the common protection writes to the database (task № 2а of the CTO) ----------
   REAL, the client of the database, lives in this file alone and is given to nobody. What the sections import as sb only reads: tables
   (select), the functions of READS, live updates, sign-in and sign-out, photos to look at. Everything else it refuses before anything
   is sent. An access that writes, for what is named and nothing more, is lent by write() below to what it calls itself: to prep — for the
   files that go before the record, to send — for what its kind says it sends, to told — for the message to the shop once the record is
   confirmed. It is over when they are. The core itself writes past it in the three places of STAY (base.js), each by its name.
   The helpers that write (fn, uploadPhoto, notifyShop) have none of their own: it is the last thing given to them.
   A refusal: the person is told, «Nazorat» gets it with the file and the function, a test is red. */
let REAL = null;
const KEYS = new WeakSet();   // the accesses given out here: nothing else is taken for one
const WORKS = [];   // the buttons whose work is going on (busy)
const LOCKT = "Bu amal bazaga yozilmadi: dasturda xato bor. Qayta bosish yordam bermaydi. Ofisga ayting: xato ofisga yozildi.";
// the files and the functions of a stack, the last one called first: { f, n (the line), who }. Chrome, Firefox and Safari write it each in their own way
const calls = stack => String(stack || '').split('\n').map(s => /^\s*(?:at (?:async )?(?:(\S.*?) \()?|(.*?)@|(?=\w+:\/\/))\S*?\/([\w-]+\.js)[^\s:]*:(\d+)/.exec(s)).filter(Boolean)
  .map(m => ({ f: m[3], n: m[4], who: (m[1] || m[2] || '').replace(/ \[as .*$/, '').split(/[.*/]/).pop().replace(/^<.*>?$/, '') }));
// which file and function of the program asked: the first one in the stack that is not the core (or the helper that sends the shop's messages)
function whence(stack) {
  const l = calls(stack).filter(s => s.who !== 'notifyShop' && !(s.f === 'core.js' && /^(refuse|trueKey|place|wTold|may|insert|update|upsert|delete|rpc|invoke|upload|remove|move|copy)$/.test(s.who)));
  const x = l.find(s => s.f !== 'core.js') || l[0]; if (!x) return '?';
  // after a question («sure?») the stack does not know the button any more: the one whose work is going on, if it is the only one
  const b = [...new Set(WORKS.filter(Boolean))];
  return `${x.f}: ${l.find(s => s.f === x.f && s.who)?.who || (b.length === 1 ? b[0] : '?')} (${x.n})`;
}
const devNote = (k, t) => { if (DEV) try { (window.top[k] = window.top[k] || []).push(t); } catch (e) { } };   // for the tests: what was refused, which places wrote
function refuse(what) {
  const e = Object.assign(new Error(LOCKT), { lock: what }), at = whence(e.stack);
  devNote('__locks', `${at}: ${what}`); toast(LOCKT, 1, 12e3); logErr({ message: `Qulf: ${at}: ${what}`, stack: e.stack }, S.view);
  throw e;
}
// what a question may be narrowed with; the answer comes by await, as from the client itself. The client's own object stays here: it could be sent as something else
// The library repeats a reading that failed by itself, after 1, 2 and 4 seconds. The lists need that; but who asks whether a writing has
// arrived would stand there for 7 seconds and hear nothing: what is asked inside once() is asked one time (task № 2а, part 2; found over the real library)
let ONCE = false; const once = f => { ONCE = true; try { return f(); } finally { ONCE = false; } }, alone = q => ONCE && q.retry ? q.retry(false) : q;
const ASKS = ['select', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in', 'or', 'not', 'filter', 'match', 'contains', 'containedBy', 'overlaps', 'order', 'limit', 'range', 'single', 'maybeSingle'];
function view(b) {
  const v = { then: (y, n) => b.then(y, n) }; for (const k of ASKS) v[k] = (...a) => { const r = b[k](...a); return r === b ? v : view(r); };
  return Object.freeze(v);
}
function door(can) {
  const may = what => can(what) || refuse(what), fix = Object.freeze;
  return fix({
    from(t) { t = String(t); const b = REAL.from(t), o = { select: (...a) => view(alone(b.select(...a))) }; for (const k of ['insert', 'update', 'upsert', 'delete']) o[k] = (...a) => { may(`${k} ${t}`); return view(b[k](...a)); }; return fix(o); },
    rpc(n, ...a) { n = String(n); if (!READS.includes(n)) may(n); return view(REAL.rpc(n, ...a)); },
    functions: fix({ invoke(n, ...a) { n = String(n); may('invoke ' + n); return REAL.functions.invoke(n, ...a); } }),
    storage: fix({ from(t) { t = String(t); const b = REAL.storage.from(t), o = {}; for (const k of ['createSignedUrl', 'createSignedUrls', 'getPublicUrl', 'list', 'download']) o[k] = (...a) => b[k](...a);
      for (const k of ['upload', 'update', 'remove', 'move', 'copy', 'createSignedUploadUrl', 'uploadToSignedUrl']) o[k] = (...a) => { may(`${k} ${t}`); return b[k](...a); }; return fix(o); } }),
    // the sign-in without its keys: who it is, and no more
    auth: fix({ async getSession() { const { data, error } = await REAL.auth.getSession(), user = data?.session?.user; return { data: { session: user ? { user } : null }, error }; },
      async signInWithPassword(p) { const { data, error } = await REAL.auth.signInWithPassword(p); return { data: { user: data?.user || null }, error }; }, signOut: () => REAL.auth.signOut() }),
    channel(name) { const c = REAL.channel(name), o = fix({ on: (...a) => { c.on(...a); return o; }, subscribe: f => { c.subscribe(f); return o; }, unsubscribe: () => c.unsubscribe() }); return o; },
  });
}
const sb = door(() => false);
// an access that writes: who it was given to, and what it may do; over() ends it
function newKey(who, ops) { let on = true; const k = door(what => on && ops.includes(what) && (devNote('__places', `${who}: ${what}`), true)); KEYS.add(k); return { k, over: () => { on = false; } }; }
const byName = name => { const l = LATER[name] || STAY[name]; if (!l) refuse(`«${name}»`); return newKey(name, l.slice(1)).k; };
// a section has no way of its own to write: what asks for one gets a refusal, whatever it calls itself
const place = name => refuse(`«${name}»: a section writes only through write()`);
const lend = async (ops, f) => { const { k, over } = newKey('write()', ops); try { return await f(k); } finally { over(); } };
const trueKey = (k, what) => KEYS.has(k) ? k : refuse(what);
/* ---------- errors on a phone are written down for the owner (Nazorat): the same one once a minute, 100 at most ---------- */
const ERRS = new Map(); let errOff = false;
function logErr(e, where) {
  try {
    if (errOff || DEV || !REAL || !S.me) return;
    const msg = String(e?.message || e || '?').slice(0, 500), now = Date.now();
    if (/ResizeObserver loop|^Script error\.?$/.test(msg) || now - (ERRS.get(msg) || 0) < 6e4 || ERRS.size > 100) return;
    ERRS.set(msg, now);
    byName('core.js: logErr').rpc('log_error', { p: { msg, stack: String(e?.stack || '').slice(0, 2000), ver: VER, view: where || S.view || '', ua: navigator.userAgent.slice(0, 300) } })
      .then(({ error }) => { if (error && /Could not find|does not exist|schema cache/i.test(error.message)) errOff = true; }, () => { });
  } catch (x) { }
}
window.addEventListener('error', ev => logErr(ev.error || ev.message));
window.addEventListener('unhandledrejection', ev => { if (!ev.reason?.lock) logErr(ev.reason); });   // what the lock refused is written down already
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
// is the price of the lists to be believed: the goods, the shop and its price type are there. The lists of a man taken off the work come empty, and a price
// worked out of them would be 0 or the usual one instead of the shop's own: an open window keeps what stands in it
const priceSure = (pid, cid) => { const c = M.clients.get(cid); return M.products.has(pid) && (!cid || !!c && (!c.price_type_id || D.ptypes.some(t => t.id === c.price_type_id))); };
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
function parseLoc(s) { s = String(s || '').trim(); if (!s) return null; try { s = decodeURIComponent(s); } catch (e) { } const m = s.match(/(-?\d{1,3}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/) || s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/); if (!m) return undefined; let a = +m[1], b = +m[2]; if (a > 50 && b < 50) [a, b] = [b, a]; return a >= 37 && a <= 46 && b >= 55 && b <= 74 ? [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6] : undefined; }
const ymap = p => `https://yandex.uz/maps/?pt=${p[1]},${p[0]}&z=17&l=map`;

/* ---------- talking to the server ---------- */
function errText(e) {
  const m = e?.message || String(e || '');
  if (/Invalid login/i.test(m)) return "Login yoki parol noto'g'ri";
  if (/banned/i.test(m)) return "Akkauntingiz o'chirilgan. Rahbarga murojaat qiling.";
  if (/row-level security|permission denied/i.test(m)) return "Bu amalga ruxsatingiz yo'q";
  if (/Failed to fetch|NetworkError|Load failed|network|Failed to send a request/i.test(m)) return "Internet aloqasi yo'q. Qayta urinib ko'ring.";
  if (/statement timeout|canceling statement/i.test(m)) return "Server javob berishga ulgurmadi (juda uzoq kutildi). Birozdan keyin qayta urinib ko'ring.";
  if (/JWT expired|invalid JWT/i.test(m)) return "Kirish muddati tugagan: «Chiqish»ni bosib, qayta kiring.";
  if (/^PGRST00\d$/.test(e?.code || '') || /Could not query the database/i.test(m)) return "Server vaqtincha band. Birozdan keyin qayta urinib ko'ring.";   // its words name the «schema cache» too: not the same as «no such table»
  if (/chains_name_uq/.test(m)) return "Bunday nomli tarmoq bor: ro'yxatdan tanlang";
  if (/Could not find the (function|table)|schema cache|does not exist/i.test(m)) return "Bu imkoniyat uchun bazani yangilash kerak: Supabase'da yangi SQL fayllarni tartib bilan ishga tushiring (README, 2.4-qadam).";
  // the words of the database, the gateway and the file store are English: said in the person's own language
  if (/<html|<!doctype|bad gateway|gateway time|service unavailable|upstream/i.test(m)) return "Server vaqtincha javob bermayapti. Birozdan keyin qayta urinib ko'ring.";
  if (/non-2xx|relay error|edge function/i.test(m)) return 'Server xatosi. Takrorlansa, rahbarga ayting.';
  if (/duplicate key|already exists/i.test(m)) return 'Bunday yozuv bazada bor.';
  if (/violates foreign key/i.test(m)) return "Bu yozuvga bog'langan boshqa yozuvlar bor: o'chirib yoki o'zgartirib bo'lmaydi.";
  if (/violates not-null/i.test(m)) return "Majburiy maydon to'ldirilmagan.";
  if (/violates|invalid input|out of range|value too long|overflow/i.test(m)) return "Kiritilgan qiymat noto'g'ri: raqam va maydonlarni tekshiring.";
  if (e?.code && e.code !== 'P0001' && /^[\x20-\x7e]*$/.test(m) && /\b(the|is|not|of|or|to|for|in|must|cannot|failed|error)\b/i.test(m)) { logErr(e, 'server'); return `Server xatosi (${e.code}). Takrorlansa, rahbarga ayting.`; }
  return m;
}
// «no such table» (a database before its update): the list is empty, as before. Any other error — no internet, a busy
// server — is not «empty»: what was known stays and the person is told (load() below)
const noTbl = e => /42P01|42883|PGRST20\d|does not exist|schema cache|bazani yangilash/i.test(`${e?.code || ''} ${e?.message || ''}`);
async function q(p) { const { data, error } = await p; if (error) throw new Error(errText(error)); return data; }
/* the server returns at most 1000 rows a request: read page by page */
async function all(mk) { const out = []; for (let i = 0; ; i += 1000) { const d = await q(mk().range(i, i + 999)); out.push(...d); if (d.length < 1000) return out; } }
async function fn(name, body, k) {   // k: whose access it is (the lock)
  const { data, error } = await trueKey(k, 'invoke ' + name).functions.invoke(name, { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (e) { } throw new Error(errText({ message: m })); }
  return data;
}
/* a new record gets its id here, on the phone, when its window opens: if the answer is lost and «Saqlash» is pressed
   again, the server sees the same id and keeps one copy. Once it is saved, the next record gets a new id. */
const newId = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));



/* ---------- writing: one protection for every new record (task № 2а of the CTO) ----------
   The answer to a writing is one of three: written; refused (the server said why); not known (the line broke, the gateway
   answered instead of the server, the wait was too long). A window only says what it writes: write(kind, w, done). A kind is
   described once by its section — writes({ pay: { … } }) in base.js:
     t — its name; tbl — the table a row is put into, or rpc — the function of the database that writes; arg(w, id) — what the
     function is given, if not { p: { …w.p, rid: id } }; sel or look(id, w) — how it is found by its number
     see(x, p) — what a person typed, by names, the same from what was sent (x = w.p) and from the row of the base (p: what was sent): { Summa: [raw, shown] }
     txt(row) — the record in a few words; lists — the lists to read again
     act(row) — for an action on a record that is there: is it done, by anybody; ver(row) — the version of the record (w.seen: the
     one this window showed); about(row, w) — is the found record about the same thing (for what cannot be written twice: once)
     twin(w) — the same one written today by anybody, in the lists of this phone (rule 8); told(id, w, k) — the shop's Telegram (w: none when its window is closed; k: the access lent for it)
     blind: [name, p => …] — what was typed but is not kept in the base as such: only compared with what was sent before. Such a kind goes through rec_new, or says
       sure: 1 — its function itself compares what is sent again under its number (rec_sent): its «yes» means that exactly this is there
     redo(w, row) — how a record that holds exactly what this window sent is brought to what is typed now; open(id) — its window, to correct it; fix — else, in words
     far(e) — the office may have handed the record to somebody else: is it there? { row }, { hid } — nobody shows it to me; by(row) — where it came from, when nobody's name is on it
     again — the function of the base knows the number even of a record it does not show; old — the name this kind had in dist-v38 (its numbers in the phone's memory)
   w: { c — the shop (the driver, the supplier) it is about, s — the sum, p — what is written, id — the record and seen — its version, for an action,
        prep(id, k) — what has to be sent before it (photos, by the access k); false stops }
   done(id, row): what the window does once it is in the database.
   The number of a new record is made here before it is sent and is kept on the phone until its fate is known: only who and in what role, what
   kind, which shop, the sum, the time, the number, the version seen and a print of what was sent (a checksum: nothing can be read from it).
   Mine is what has my number and holds exactly what this window sent, never «written by the same employee»: two phones of
   one person are two people. The check of the fate only reads and tells: only a person's press sends.
   A new record takes the number of an earlier one only when that one surely did not arrive; «I am not shown it» is not «it did not arrive»: the base is asked (my_rec).
   Under a number nothing is ever changed: the base takes the very same thing once and refuses anything else (rec_new), whichever of the two comes first.
   One that was found to have arrived after its answer was lost is remembered till the end of the day (OKEY): the very same thing typed
   again is asked about, once; anything else is written without a question. */
const WKEY = 'dist.yozuv', OKEY = 'dist.yozuv.ok', WR = { next: 3e3, t: null, busy: false, mem: new Map(), gone: new Set(), ok: [], asked: new Set(), run: new Set() }, DAY = 864e5;
const wMs = () => S.dev.wait || 3e4;                       // longer without an answer: not known
const wNow = () => tkNow().getTime() - 5 * 36e5;           // by the server's clock
const wWhen = v => { if (!v) return ''; const d = tkDay(v); return `${d === today() ? 'soat' : dFull(d)} ${tkHm(v)}`; };
// the phone's memory: closed or full, the numbers live as long as the page does, and writing goes on as before
function wAll() {
  let l = []; try { l = JSON.parse(localStorage.getItem(WKEY) || '[]'); } catch (e) { }
  const old = wNow() - DAY;
  return [...(Array.isArray(l) ? l : []).filter(e => e && e.id && WRITE[e.k] && !WR.mem.has(e.id)), ...WR.mem.values()].filter(e => !WR.gone.has(e.id) && !(e.in || e.no < old));
}
// full: those known not to have arrived go first, the oldest of them; what is not known yet stays (forgotten, it could be written twice)
const wFit = l => { let n = l.length - 60; return n > 0 ? l.filter(e => !(e.no && n-- > 0)).slice(-600) : l; };
function wStore(l) { l = wFit(l); WR.mem.clear(); try { localStorage.setItem(WKEY, JSON.stringify(l)); } catch (e) { for (const x of l) WR.mem.set(x.id, x); } }
const wKeep = e => { WR.gone.delete(e.id); wStore([...wAll().filter(x => x.id !== e.id), e]); };
const wDrop = id => { wStore(wAll().filter(x => x.id !== id)); WR.gone.add(id); };
const wGet = id => wAll().find(e => e.id === id);
// a button of a page (there is no window whose opening would forget it): the page shows something else by now (old) than when it was pressed before — this press begins anew, with that
const wFresh = (kind, old) => { const a = S.wr?.[kind]; if (a && old && a.seen !== wSig(WRITE[kind], old)) delete S.wr[kind]; };
// this person's own only: on a shared phone nobody sees another's
const wMine = f => S.me ? wAll().filter(e => e.u === S.me.id && f(e)) : [];
// those that arrived after a lost answer, of today (Tashkent) only; e: { u, k, c, s, id, h } as above, t — when it was sent, at — when it was written
function okAll() { let l = []; try { l = JSON.parse(localStorage.getItem(OKEY) || '[]'); } catch (e) { } return [...(Array.isArray(l) ? l : []).filter(e => e && e.id && !WR.ok.some(x => x.id === e.id)), ...WR.ok].filter(e => WRITE[e.k] && !WR.asked.has(e.id) && tkDay(e.at) === today()); }
function okStore(l) { l = l.slice(-60); WR.ok = []; try { localStorage.setItem(OKEY, JSON.stringify(l)); } catch (e) { WR.ok = l; } }
const okDrop = id => { WR.asked.add(id); okStore(okAll()); };
// (not for what cannot be written twice: an action on a record that is there, or one the base takes once)
function okKeep(K, k, e, row, h) { if (!K.step && !K.act && !K.about && h && !e.asked) okStore([...okAll().filter(x => x.id !== e.id), { u: S.me.id, k, c: e.c || '', s: e.s ?? null, id: e.id, h, t: e.t, at: wAt(K, row, e) }]); }
// a new record in two steps: it is there, and its next step is not yet. Typed again today in a new window, it is asked about; done — nothing to ask (okDrop)
// (one that is remembered already — its own answer was lost — stays remembered: false)
const wHalf = (kind, id, p) => !okAll().some(x => x.id === id) && (okStore([...okAll(), { u: S.me.id, k: kind, c: '', s: null, id, h: wSig(WRITE[kind], p), t: wNow(), at: wNow() }]), true);
// no answer of the database itself: whether it was written is not known
// (its own answer has a code of its own: five signs of Postgres or PGRST…; a gateway or the browser may put any other there)
const wNone = r => !!r.error && (/^(PGRST\w+|[0-9A-Z]{5})$/.test(r.error.code || '') ? /^(PGRST00[01]|08...|57P0[12])$/.test(r.error.code) : !(r.status >= 400 && r.status < 500 && r.status !== 408));
const wAnswer = p => { let t; return Promise.race([Promise.resolve(p).then(r => wNone(r) ? { lost: true } : r, () => ({ lost: true })), new Promise(r => { t = setTimeout(() => r({ lost: true }), wMs()); })]).finally(() => clearTimeout(t)); };
// what the base has under this number: { row } — null when it is surely not there; { hid } — it may be there, but this person
// is not shown it: 'me' — dismissed or with another role, 'row' — the record may be somebody else's now, 'in' — it is there, and mine; { lost } — it could not be asked
const wTbl = (K, c) => typeof K.tbl === 'function' ? K.tbl(c) : K.tbl;
const wOpen = (k, id) => wMine(e => e.k === k && !e.no && (!id || wId(WRITE[k], e) === id)).length > 0;   // was sent by this person, and what became of it is not known yet
const wId = (K, e) => K.step ? e.id.slice(e.id.indexOf(':') + 1) : e.id;   // an action keeps its kind before the number: one record may have several of them
// sent by dist-v38 under a number the base did not keep then (guess; to be taken away in the next version): one just like what was sent (by its print), written by me since then
const wAlike = (K, e) => sb.from(K.tbl).select('*').eq('created_by', S.me.id).gte('created_at', new Date(e.t - 6e4).toISOString()).order('created_at').limit(50).then(r => r.error ? r : { data: r.data.find(x => wSame(K, e.h, x)) || null });
async function wLook(K, e, w) {
  const r = await wAnswer(once(() => K.guess ? wAlike(K, e) : K.look ? K.look(wId(K, e), w, e) : sb.from(wTbl(K, e.c)).select(K.sel || '*').eq(K.key || 'id', wId(K, e)).maybeSingle()));
  if (r.lost || r.error) return { lost: true }; if (r.data) return { row: r.data };
  // nothing is shown: would it be shown to me? A dismissed employee is not shown even the own row
  const m = await wAnswer(once(() => sb.from('staff').select('role, active').eq('id', S.me.id).maybeSingle()));
  if (m.lost || m.error) return { lost: true }; if (!m.data?.active) return { hid: 'me' };
  if (m.data.role !== S.role || e.r && e.r !== S.role) {   // e.r: what he was when he sent it
    // not shown in the new role: a new record of mine the base knows by its number in any role (0031). Not kept in that table, or a base without it: as before
    if (!K.step && (!K.act || K.about) && !K.guess) { const x = await wAnswer(once(() => sb.rpc('my_rec', { tbl: wTbl(K, e.c), rid: e.id }))); if (x.lost || x.error && !noTbl(x.error)) return { lost: true }; if (!x.error && x.data != null) return x.data ? { hid: 'in' } : { row: null }; }
    return { hid: 'me', role: true };
  }
  if (K.step) return { row: null };   // an action: what it means that there is none, its kind says (sFate)
  return K.act && (w || !K.look) ? { hid: 'row' } : K.far && !isBoss() ? K.far(e) : { row: null };   // an action: the record was there, and now it is not shown
}
// an action (step): what its section sends by the access lent to it for that; a function of the base, or an edge function; a row deleted
// or changed — changed only while it still holds what this person saw (old): of a change that comes late, or of another's, nothing is written over
const wSome = p => p.then(r => r.error || r.data?.length ? r : { none: true });   // not one row was there to change
function sSend(K, w, old) {
  if (K.send) return lend(K.ops, k => K.send(k, w, old));
  if (K.fn) return REAL.functions.invoke(K.fn, { body: K.arg(w) }).then(async ({ data, error }) => { if (!error) return { data }; let j = null; try { j = await error.context.json(); } catch (e) { } return j?.error && !(error.context.status >= 500) ? { error: { message: j.error, code: 'P0001' } } : { lost: true }; });
  if (K.doc) return REAL.rpc('delete_doc', { p: { tbl: K.tbl, id: w.id, reason: w.p.why } });   // money and stock: the document and its lines stay for the owner (Nazorat)
  if (K.rpc) return REAL.rpc(K.rpc, K.arg(w, old));
  const p = K.row ? K.row(w, old) : w.p; if (K.on && !old) return REAL.from(wTbl(K, w.c)).insert(p);   // there was none: if there is one now, it is somebody else's, and it is not written over
  const key = K.key || 'id', b = K.gone ? REAL.from(wTbl(K, w.c)).delete().eq(key, w.id) : REAL.from(wTbl(K, w.c)).update(p).eq(key, w.id);
  if (old && !K.gone) for (const c of K.cond || Object.keys(w.p)) if (old[c] == null) b.is(c, null); else b.eq(c, old[c]);
  return wSome(b.select(key));
}
// a new record goes through rec_new (0031): what lies under its number already is never changed, by whatever comes later. (A promotion, a permission,
// equipment, an assignment, a debt taken: their functions look themselves.) A base before the update has none: the function itself, as before
const NEWREC = ['save_order', 'order_from_request', 'save_return', 'cash_issue_save', 'save_receipt', 'save_write_off', 'save_stock_count', 'accept_returns', 'shop_new', 'col_fail'];
function wRpc(K, w, id) {
  const f = w.rpc || K.rpc, a = K.arg ? K.arg(w, id) : { p: { ...w.p, rid: id } }; if (w.id || !NEWREC.includes(f)) return REAL.rpc(f, a).then(r => K.sure && !w.id && !r.error ? { ...r, sure: true } : r);
  return REAL.rpc('rec_new', { fn: f, p: a.p, ...(a.rid ? { req: a.rid } : {}) }).then(r => /^(42883|PGRST202)$/.test(r.error?.code || '') ? REAL.rpc(f, a).then(o => ({ ...o, old: true })) : r.error ? r : { ...r, sure: true });   // sure: exactly this lies under the number now; old: not known what does
}
// w.saw: what the window showed beside what is typed in it, for a table that compares it with what is there now: it goes to the base only, it is no part of the record's print
const wSend = (K, w, id, ed) => wAnswer(K.step ? sSend(K, w, ed) : ed ? REAL.rpc(ed.rpc, ed.arg) : K.tbl && !K.rpc ? REAL.from(wTbl(K, w.c)).insert({ ...w.p, ...w.saw, id }) : wRpc(K, w, id));
// what the window showed of these fields: a function of the base compares it with what is there (0031). null — nothing was shown
const wPick = (x, keys) => x ? Object.fromEntries(keys.split(' ').map(k => [k, x[k] ?? null])) : null, wSaw = x => x ? x.updated_at || x.created_at : null;
// the same of a cell on a page: v — what the program knows now; the cell shows another number — then that one was seen
const wasIn = (i, v) => { const s = i.defaultValue.trim(); return s === (v == null ? '' : fmi(v)) ? v ?? null : s ? amt(s) : null; };
/* a cell of a table (a price, a shop's threshold, a stop's time): written only over what this person saw there. key — which cell; was — what was there
   (null: nothing), now — what is wanted (null: taken away). { ok } — it is so now, whoever did it; { row } — something else is there: nothing is written */
async function wCell(k, t, key, was, now) {
  const at = b => Object.entries(key).reduce((x, [c, v]) => x.eq(c, v), b), seen = b => Object.entries(was).reduce((x, [c, v]) => v == null ? x.is(c, null) : x.eq(c, v), b), one = Object.keys(key)[0];
  const same = (a, b) => typeof b === 'number' && a != null ? Math.abs(a - b) < 0.001 : (a ?? null) === (b ?? null), all = (row, o) => Object.keys(o).every(c => same(row[c], o[c]));
  const b = was && now ? seen(at(k.from(t).update(now)))
    : was ? seen(at(k.from(t).delete()))
    : now && k.from(t).insert({ ...key, ...now });
  const r = b ? await b.select(one) : { data: [] };
  if (r.error ? r.error.code !== '23505' : r.data.length) return r.error ? { error: r } : { ok: true };
  const x = await at(k.from(t).select('*')).maybeSingle(); if (x.error) return { error: x };
  if (x.data ? now && all(x.data, now) : !now) return x.data ? { ok: true } : { ok: true, none: true };
  return x.data && was && all(x.data, was) ? { error: { error: { code: '42501', message: 'permission denied' } } } : { row: x.data };
}
// several cells at once, each by itself: the answer of each, in their order. Nothing is seen at all: so it is for a dismissed person too (none)
async function wCells(l) {
  const r = await Promise.all(l), e = r.find(x => x.error); if (e) return e.error;
  if (!r.every(x => !x.row && (!x.ok || x.none))) return { data: r };
  const m = await sb.from('staff').select('active').eq('id', S.me.id).maybeSingle(); return m.error ? m : m.data?.active ? { data: r } : { none: true };
}
// what was typed and what is in the base, compared by everything the person typed
const wRaw = v => JSON.stringify(Array.isArray(v) ? v[0] ?? '' : v ?? ''), wShow = v => String((Array.isArray(v) ? v[1] : v) ?? '') || '—';
const wDiff = (K, p, row) => { if (!K.see) return []; const a = K.see(p, p), b = K.see(row, p); return Object.keys(a).filter(k => a[k] !== undefined && wRaw(a[k]) !== wRaw(b[k])).map(k => [k, wShow(b[k]), wShow(a[k])]); };
const wBlind = (K, p) => JSON.stringify(K.blind[1](p)) ?? '';   // nothing said of it: as if there were no such field (the prints of dist-v45 are the same)
// a print of what was typed, by the names of the fields: from what was sent, and from the row by the same fields
const wSum53 = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const wSig = (K, x, keys) => { const a = K.see ? K.see(x, keys ? null : x) : {}, l = keys || Object.keys(a).filter(k => a[k] !== undefined && !K.loose?.includes(k)); return wSum53(l.map(k => k + wRaw(a[k])).join('\n') + (K.blind && !keys ? wBlind(K, x) : '')) + '|' + l.map(k => k.replace(/,/g, ';')).join(); };   // a name may have a comma of its own («Chegirma, %»)
// of a kind with a blind field: the print of the part that the base shows (o of what is kept on the phone), to tell a row by it
const wBare = (K, p) => K.blind ? { o: wSig({ ...K, blind: null }, p) } : {};
const wSame = (K, h, row) => !!h && wSig(K, row, h.slice(h.indexOf('|') + 1).split(',').filter(Boolean).map(k => k.replace(/;/g, ','))) === h;
const wIn = (...l) => { const t = l.filter(Boolean).join(', '); return t && ` (${t})`; };
const wSum = v => v == null || v === '' ? '' : `${+v % 1 ? fmq(v) : fm(v)} so'm`;
const wWho = v => [v || '', v ? sName(v) : ''], wDay = v => [v || '', v ? dFull(v) : ''];
const wItems = l => { const x = (l || []).filter(i => +i.qty || +i.bonus).map(i => [i.product_id, +i.qty]).sort((a, b) => a[0] < b[0] ? -1 : 1); return [x, x.map(([p, n]) => `${M.products.get(p)?.short || M.products.get(p)?.name || '—'} × ${fmq(n)}`).join(', ')]; };
// a list where two of one name there cannot be: the refusal of the base in words; one found under its number is that very one
const noDup = e => /duplicate key|_key\b|_uq\b/i.test(e?.message || '') ? "Bunday nomli yozuv bazada bor: ro'yxatdan tanlang yoki boshqa nom yozing." : '';
const sameN = (x, w) => (x.name || '').trim().toLowerCase() === (w.p.name || '').trim().toLowerCase();
// in the window, above its buttons and always in sight with them: stays until the next step (a message on top of the screen goes away)
function wNote(t) { let n = $('#wr_note'); if (!t) return n?.remove(); if (!n) { const f = $('.sh-f', sbox); if (!f) return; f.insertAdjacentHTML('afterbegin', '<p class="note" id="wr_note" role="status"></p>'); n = $('#wr_note'); } n.textContent = t; }
// has anything in the window been changed since it was sent
const wPrint = () => JSON.stringify([$$('input, select, textarea', sbox).map(i => /^(checkbox|radio)$/.test(i.type) ? i.checked : i.value), $$('[data-kind], [data-mode]', sbox).map(i => i.dataset.kind || i.dataset.mode), $$('img', sbox).length, S.od?.client_id]);
const wOf = (K, id) => { if (typeof K.of === 'function') return K.of(id); const x = K.of[0]().find(y => y.id === id); return x ? K.of[1](x) : ''; };
const wName = (K, e, row) => { const s = row && K.txt && Object.keys(row).length ? K.txt(row) : K.of ? wOf(K, wId(K, e)) : [M.clients.get(e.c)?.name || M.staff.get(e.c)?.name, wSum(e.s)].filter(Boolean).join(', '); return K.t + (s ? ` (${s})` : ''); };
const wVer = (K, row) => K.step ? wAt(K, row) : K.ver?.(row) || row.updated_at || row.done_at || row.created_at;   // when it was last changed
const wAt = (K, row, e) => K.step ? row && (K.at ? K.at(row) : row.updated_at) || null : row && (K.at?.(row) || row.created_at) || e?.at || e?.t;   // when it was written
const wBy = (row, K) => K?.step ? row && (K.who ? K.who(row) : row.updated_by) || null : row.updated_by || row.edited_by || row.done_by || row.delivered_by || row.created_by;
// its fate is known: the mark goes at once and touches no other record; the shop is told, once
// (the number is gone from the phone's memory already: another window of the program has settled it, and told)
function wEnd(K, e, w) { const mine = !!wGet(e.id); wDrop(e.id); if (!e.told) { e.told = true; if (K.told && mine) lend(['invoke telegram'], k => K.told(e.id, w, k)).catch(x => console.warn('told', x)); } }
// the shop's message goes only from here, once a writing is confirmed: a section that asks for one gets a refusal
const wTold = () => refuse('told');
// what the base does not keep as it was typed (K.blind): was it the same in everything sent under this number that looks like what is there
// (or in an earlier record whose number this one has taken: it may be that one which is there)
const wBlindOff = (K, a, p, row) => !!K.blind && ((a.ps || []).some(x => wBlind(K, x) !== wBlind(K, p) && !wDiff(K, x, row).length) || !a.ps?.length && !!a.h0 && a.h0 !== wSig(K, p)
  || !!a.lent && a.lent.h !== wSig(K, p) && (!a.lent.o || wSame(K, a.lent.o, row)));
// several such ones were sent, what is typed now among them: which of them is there, only the base can tell — sent again, the very same is «written», another is refused
const wVague = (K, a, p, row) => !!row && !!K.blind && (K.sure || NEWREC.includes(K.rpc)) && !wDiff(K, p, row).length && wBlindOff(K, a, p, row) && (a.ps || []).some(x => JSON.stringify(x) === JSON.stringify(p));
/* what the base holds, by the number and by what is in it (never by whose name is on it):
   'no' — not arrived: the record is as this window saw it; 'is' — what is typed now is there;
   'mine' — exactly what this window sent before is there; 'other' — something else: changed from another phone, or by another person */
function wFate(K, a, row, p) {
  if (K.step) return sFate(K, a, row, p);
  if (!row || K.act && (!K.act(row) || a.seen && Date.parse(wVer(K, row)) === Date.parse(a.seen))) return 'no';
  if (!p) return !K.act || K.look || wSame(K, a.o || a.h, row) ? 'is' : 'other';  // its window is closed: its own number, or the print of what was sent
  const js = JSON.stringify(p), sent = (a.ps || []).filter(x => JSON.stringify(x) !== js).some(x => !wDiff(K, x, row).length);   // what this window sent before what is typed now
  // no difference to be seen, but the earlier one looks the same (what was changed is a field the base does not show back): it may be the earlier one
  if (!wDiff(K, p, row).length && !wBlindOff(K, a, p, row) && !(K.redo && sent)) return 'is';
  return sent ? 'mine' : 'other';
}
// the same of an action. K.gone: a deletion — no row is what was wanted; K.make: it makes a row; K.act(row): is it done, by anybody. Else it is a change:
// what is there is compared with what was typed, with what the person saw, and with what this window sent before. 'lack': there is no such record any more
function sFate(K, a, row, p) {
  if (K.gone) return row ? 'no' : 'is'; if (!row) return K.make ? 'no' : 'lack'; if (K.act && !K.act(row, p)) return 'no';
  if (p ? !wDiff(K, p, row).length : !a.h && !a.h0 || wSame(K, a.h || a.h0, row)) return 'is';
  if (a.seen && wSame(K, a.seen, row)) return 'no';
  return (a.ps || []).some(x => !wDiff(K, x, row).length) || wSame(K, a.h0, row) ? 'mine' : 'other';
}
function wUnk(K, e, before, part) {
  for (const k of K.lists || []) NET.due.set(k, NET.n);
  const t = before ? `Avvalgi yozuv — ${wName(K, e)}, ${wWhen(e.t)} — bazaga yetgan-yetmagani hali noma'lum, aloqa yo'qligi uchun tekshirib bo'lmadi. Yangisi yozilmadi: aloqa qaytgach yana bosing.`
    : K.step ? `Bajarilgan-bajarilmagani noma'lum: serverdan javob kelmadi. ${part || ''}${K.free ? "Aloqa qaytgach yana bosing: qayta bosishning zarari yo'q." : `${K.here ? 'Oynani yopmang: aloqa' : 'Aloqa'} qaytgach ilova o'zi tekshirib, shu yerda aytadi. Yana bossangiz ham ikki marta bajarilmaydi.`}`
    : `Yozilgan-yozilmagani noma'lum: serverdan javob kelmadi. ${K.part || ''}Aloqa qaytgach ilova o'zi tekshirib, shu yerda aytadi. Yana bossangiz ham ikkinchi yozuv bo'lmaydi.`;
  wNote(t); toast(t, 1, $('#wr_note') ? 7e3 : 12e3); WR.next = 3e3; if (!K.free) wPlan(); return false;   // in a window the words stay: the red one only covers its buttons
}
// the program would not see it even if it were there: it does not say «not arrived». The number stays until the fate is known
function wHid(K, e, hid, quiet) {
  const g = wGet(e.id); if (g) wKeep({ ...g, x: 1, hid: wNow() });
  const t = `${wName(K, e)}, ${wWhen(e.t)}: ` + (hid === 'new' ? `do'konlaringiz orasida ko'rinmayapti. Yo bazaga yetib bormagan, yo ofis uni boshqa agentga bergan: ofisdan so'rang.`
    : `bazaga yetgan-yetmaganini tekshirib bo'lmadi, ${hid === 'me' ? 'yozuvlar sizga hozir ko\'rsatilmayapti (hisobingiz yopilgan yoki lavozimingiz o\'zgargan)' : 'bu yozuv endi sizga ko\'rinmaydi (boshqa xodimga berilgan bo\'lishi mumkin)'}. Yozilgan-yozilmaganini ofisdan so'rang.`);
  if (!quiet) toast(t, 1, 15e3); return t;
}
// it is there, though this role is not shown it: nothing is unknown any more
const wThere = (K, e) => `${wName(K, e)}, ${wWhen(e.t)}: bazaga yozilgan. Lavozimingiz o'zgargani uchun u hozir sizga ko'rinmaydi.`;
// what the base says of an action that is done: when, and by whom, where it keeps that
// (a deleted document: the owner's list of deleted ones; else the time when this phone sent it)
const wTrace = (K, id) => (K.doc || K.kept) && isRahbar() ? wAnswer(sb.from('deleted_docs').select('at, actor').eq('tbl', K.tbl).eq('row_id', id).order('id', { ascending: false }).limit(1)).then(r => r.data?.[0] ? { updated_at: r.data[0].at, updated_by: r.data[0].actor } : null) : null;
const sDid = async (K, e, row) => { const x = row || await wTrace(K, wId(K, e)), by = wBy(x, K); return `${wName(K, e, row)}: ${['bajarilgan ekan', wWhen(wAt(K, x) || e.again !== false && e.t), by && by !== S.me.id && sName(by)].filter(Boolean).join(', ')}.`; };
async function wDone(K, kind, a, w, done, row, was) {
  if (a.over) return true; a.over = true;
  wEnd(K, a, w); if (was) okKeep(K, kind, a, row, wSig(K, w.p)); if (S.wr?.[kind] === a) delete S.wr[kind]; wNote('');
  if (K.step) {
    if (was) toast(await sDid(K, a, row), 0, 7e3); else if (w.ok) toast(typeof w.ok === 'function' ? w.ok(row) : w.ok);
    if (done) await done(w.id, row, !!was); else { if (a.win) closeSheet(); if ((K.doc || K.kept) && HAS.watch) renew('watch'); await saved(...K.lists); render(); }
    return true;
  }
  if (was && !K.quiet) toast(`${wName(K, a, row)}: bazaga yozilgan ekan, ${wWhen(wAt(K, row, a))}. Ikkinchi marta yozilmadi.`, 0, 7e3);
  await done(a.id, row); return true;
}
// what is in the base is not what was typed: shown — what, who, when — and never «written». Nothing is sent and what was typed stays in the window
async function wOther(K, a, p, row, quiet) {
  const by = wBy(row, K), own = wFate(K, a, row, p) === 'mine', who = own ? 'shu oynadan avval yuborganingiz' : !by ? '' : by === S.me.id ? 'sizning nomingizdan, boshqa telefon yoki oynadan' : sName(by), d = wDiff(K, p, row);
  if (wBlindOff(K, a, p, row)) d.push([K.blind[0], 'avvalgi tanlov', 'yangi tanlov']);
  if (K.step || K.act && !own) wDrop(a.id); else { wEnd(K, a); const x = (a.ps || []).find(x => !wDiff(K, x, row).length); okKeep(K, a.k, a, row, x ? wSig(K, x) : a.h || a.h0); }   // done by somebody else: the shop was told by them
  const said = d.length ? `Bazada — ${d.map(x => `${x[0]}: ${x[1]}`).join('; ')}. Siz yozganingiz — ${d.map(x => `${x[0]}: ${x[2]}`).join('; ')} — saqlanmadi.` : 'Siz hozir yozganingiz saqlanmadi.';
  const t = `Bazada boshqacha yozilgan${wIn(wWhen(wVer(K, row) || !K.step && a.t), who)}. ${said}`;
  if (!K.open) { const x = [t, K.fix].filter(Boolean).join(' '); wNote(x); if (!quiet) toast(x, 1, 12e3); if (K.step) readIn(K.lists || []).then(netDraw); return false; }
  wNote(t); if (quiet || !(await ask(`${t} Bazadagi yozuvni ochib tuzatasizmi?`, 0, ['Ochib tuzatish', 'Shu oynada qolish']))) return false;
  a.over = true; closeSheet(); await readIn(K.lists || []); render(); await K.open(wId(K, a), row); if (K.fix) toast(K.fix, 0, 9e3); return false;
}
// «is it a second one?»: the buttons say what will happen — true: another one, it is written; false: the same one, it is not
// (row: none — it is known to be there, but cannot be read now)
const wTwo = async (K, row, c, e) => ask(`${tkDay(wAt(K, row, e)) === today() ? 'Bugun' : 'Avvalroq'} yozilgan, ${wWhen(wAt(K, row, e))}: ${wName(K, e || { c }, row)}. Yozgan: ${e ? 'siz, shu telefondan' : row.created_by === S.me.id ? 'siz' : row.created_by ? sName(row.created_by) : await K.by?.(row) || "noma'lum"}. Bu ikkinchisimi?`, 0, ['Bu boshqa — yozilsin', "Bu o'sha — yozilmasin"]);
async function write(kind, w, done) {
  const K = WRITE[kind]; if (!K) refuse(`«${kind}»`); if (K.step) return wStep(K, kind, w, done);
  const c = w.c || '', wr = S.wr = S.wr || {}, seen = K.act ? w.seen || w.p.seen : null, stop = r => r.hid && (r.hid === 'me' ? !(r.role && !w.id) : !K.again), sig = wSig(K, w.p), now = JSON.stringify(w.p); let a = wr[kind], r = null, other = false, ed = null, had = null;
  if (a && w.id && a.id !== w.id) a = null;
  // one of the same kind and shop whose fate this phone does not know yet: first that one
  if (!a) for (const e of wMine(x => (x.k === kind || K.old && x.k === K.old) && (w.id ? x.id === w.id : x.c === c))) {
    const was = { id: e.id, t: e.t, c: e.c, s: e.s, r: e.r, sent: true, x: 1, k: kind };
    if (w.id) { a = { ...was, seen }; break; }                       // an action: the record itself says
    const l = await wLook(WRITE[e.k], e); if (l.lost) return wUnk(K, e, true);
    // it is there, though my new role is not shown it: said, and this one is another one (the very same is asked about below)
    if (l.hid === 'in') { wEnd(K, e); okKeep(K, kind, e, null, e.h); toast(wThere(K, e), 0, 9e3); continue; }
    // not shown to me: the earlier one stays unknown, which is said once, and this one has a number of its own. Taken for «did not arrive», its
    // number would make the base refuse this one, or change the earlier one. (K.again: asked by its number, the base itself says whether it has it)
    if (l.hid && !(K.again && l.hid === 'new')) { wHid(K, e, l.hid, e.hid); continue; }
    if (!l.row) { if (!a) { a = { ...was, h0: e.h, lent: e }; r = l; } continue; }   // did not arrive: this one goes under its number, so that the first can never become a second record
    if (K.about?.(l.row, w)) { a = { ...was, h0: e.h }; r = l; break; }
    wEnd(K, e); if (K.about || l.row.status === 'cancelled') continue;
    if (await wTwo(K, l.row, c, e)) { other = true; continue; }
    a = { ...was, h0: e.h, told: true }; r = l; break;                        // the same one: what is typed is compared with it
  }
  // exactly this was sent today, its answer was lost, and it was found later that it had arrived: is it a second one? (a person may not have read that it was written)
  if (!w.id && !other && (!a || !a.sent || a.lent) && S.wyes?.[kind] !== now) for (const e of okAll().filter(x => x.u === S.me.id && (x.k === kind || K.old && x.k === K.old) && x.c === c && x.h === sig)) {
    const l = await wLook(WRITE[e.k], e); if (!l.lost && !l.hid && (!l.row || l.row.status === 'cancelled')) { okDrop(e.id); continue; }   // taken away since: nothing to ask about
    const two = await wTwo(K, l.row, c, e); okDrop(e.id); if (two) { other = true; continue; }
    if (!l.row) { toast('Yozilmadi: avvalgisi bazada turibdi.', 0, 6e3); return false; }
    a = { id: e.id, t: e.t, c: e.c, s: e.s, h0: e.h, sent: true, told: true, asked: true }; r = l; break;
  }
  // what is there is not what is typed now. If the number was an earlier record's, and it is that one that has arrived after all, this one is another: asked (rule 4)
  const fresh = () => { wDrop(a.id); delete wr[kind]; S.wyes = { ...S.wyes, [kind]: JSON.stringify(w.p) }; return write(kind, w, done); };
  const differs = async row => { const l = a.lent, mine = l && l.r && l.r !== S.role && row.created_by === S.me.id;   // sent in another role: the fields of its window were others, so its print tells nothing, but its number does
    if (!l || l.h === sig || (!K.blind || l.o) && !mine && !wSame(K, l.o || l.h, row)) return wOther(K, a, w.p, row); wEnd(K, l); a.told = true; return await wTwo(K, row, c, l) ? fresh() : wOther(K, a, w.p, row); };
  // what was sent from this window is there, though it is not shown to me now: this very thing — done; typed over since — that is not written, and it is said
  const there = () => { if (a.ps?.length ? !a.ps.some(p => JSON.stringify(p) !== now) : a.h0 === sig) return wDone(K, kind, a, w, done, {}, true);
    wEnd(K, a); okKeep(K, kind, a, null, a.h || a.h0); const t = `${wThere(K, a)} Keyin o'zgartirganingiz saqlanmadi: tuzatishni ofisdan so'rang.`; wNote(t); toast(t, 1, 12e3); return false; };
  // the earlier one, whose number this one has taken, is not there: said once this one is written
  const missed = () => { const l = a.lent; if (l && l.h !== sig && !l.no) toast(`Avvalgisi — ${wName(K, l)}, ${wWhen(l.t)} — bazaga yetib bormagan. Kerak bo'lsa, uni qaytadan kiriting.`, 1, 12e3); };
  wr[kind] = a || (a = { id: w.id || newId(), t: wNow(), seen });
  if (a.sent) {
    if (!r) r = await wLook(K, a, w);
    if (a.over) return true; if (r.lost) return wUnk(K, a);
    // (it, or the earlier one whose number it has taken? the base tells when it is sent)
    if (r.hid === 'in' && !(a.lent && a.lent.h !== sig)) return there();
    if (r.hid !== 'in' && stop(r)) { wNote(wHid(K, a, r.hid)); return false; }
    const f = wFate(K, a, r.row, w.p); if (f === 'is') return wDone(K, kind, a, w, done, r.row, true);
    // sent on top only over exactly what this very window wrote, and only now, when the person has pressed
    if (wVague(K, a, w.p, r.row)) had = r.row; else if (f === 'mine') ed = K.redo?.(w, r.row); if (f !== 'no' && !ed && !had) return differs(r.row);
  }
  // the same one is written today already (rule 8): asked once for what is typed now
  const x2 = !other && !ed && !had && !w.id && S.wyes?.[kind] !== now && K.twin && guard(`${kind} (twin)`, () => K.twin(w));
  if (x2 && !(await wTwo(K, x2, c))) { toast('Yozilmadi: avvalgisi bazada turibdi.', 0, 6e3); return false; }
  if (x2 || other) S.wyes = { ...S.wyes, [kind]: now };
  if (w.prep && (await lend(['upload photos'], k => w.prep(a.id, k))) === false) return false;
  const again = a.sent, lent = a.lent, e = { u: S.me.id, r: S.role, k: kind, c, s: w.s ?? null, t: again ? a.t : a.t = wNow(), id: a.id, h: sig, ...wBare(K, w.p), ...(seen ? { v: seen } : {}) };
  wNote(''); wKeep(e); Object.assign(a, { k: kind, sent: true, w, done, c, s: e.s, h: sig, o: e.o, fp: wPrint(), x: 0, no: 0, hid: 0 });   // c — the shop of what was sent: another may be chosen in the window later
  (a.ps = a.ps || []).push(JSON.parse(JSON.stringify(w.p)));
  const x = await wSend(K, w, a.id, ed); if (a.over) return true;
  if (x.lost) { wKeep({ ...e, x: 1 }); a.x = 1; return wUnk(K, a); }
  // sent before under this number, or refused: the base says whether it is there, and with what in it
  // (or changed by another person while its window was open: what is there now is shown beside what was typed)
  const dup = x.error?.code === '23505', late = !!K.act && !!w.id && staleWin(x.error);
  if ((again || dup || late) && (x.error || K.rpc && !w.id && !ed && !x.sure)) {
    r = await wLook(K, a, w); if (r.lost) { wKeep({ ...e, x: 1 }); a.x = 1; return wUnk(K, a); }
    if (r.row) {
      const f = wFate(K, a, r.row, w.p); if (f === 'is') { missed(); return wDone(K, kind, a, w, done, r.row, !!x.error); }
      if (f !== 'no' && !(ed && f === 'mine')) return differs(r.row);   // it arrived at that very moment
    } else if (!x.error || r.hid === 'in' || dup && /_pkey|lekin boshqacha/.test(x.error.message) && again) {   // it is there, but not shown to me: the earlier one, somebody else's now
      const cur = JSON.stringify(w.p);   // with the names of the photos, which it has only since prep
      if (a.ps.some(p => JSON.stringify(p) !== cur)) { if (r.hid === 'in') return there(); wNote(wHid(K, a, r.hid || 'row')); return false; }   // corrected in the window meanwhile: which of them it holds cannot be seen
      if ((x.error || x.old) && lent && lent.h !== sig) { wEnd(K, lent); if (r.hid === 'in') toast(wThere(K, lent), 0, 9e3); return fresh(); }
      return wDone(K, kind, a, w, done, {}, true);
    } else if (r.hid && !(K.again && r.hid === 'new')) { wNote(`${wHid(K, a, r.hid)} Server javobi: «${errText(x.error)}»`); return false; }   // refused, and what was sent before cannot be seen: not «did not arrive»
  }
  if (!x.error) { missed(); return wDone(K, kind, a, w, done, had || x.data, !!had); }
  a.no = 1; const no = r?.hid ? {} : { no: lent?.no || wNow() };   // «did not arrive» — only when it would have been seen
  if (ed) wEnd(K, a); else if (lent) wKeep({ ...lent, ...no }); else if (again) wKeep({ ...e, x: 1, ...no }); else { wDrop(a.id); a.sent = false; a.ps = null; }   // nothing is on its way: the number stays this window's
  throw Object.assign(new Error(K.says?.(x.error) || errText(x.error)), { keep: again });   // keep: the window stays, whatever the server said: what was typed is not lost
}
const NOANS = "serverdan javob kelmadi";
/* an action on what is there: a change, a cancellation, a deletion, a list written over. Its kind says step: 1, and
     how it is sent — see sSend; ops: the only things its send may do; what it means — see sFate; of: [the list of this phone, a row in a few words] or of(id): its name while it is there no more, or cannot be read
     tbl or look(id, w, e) — where to see whether it is done; at(row), who(row) — when and by whom; doc — a document of money or stock deleted with its reason, kept — another one the owner's list of deleted ones has; says(error, row, w) — the refusal in other words
     one — nothing in the window can be typed for it: found done, it is finished whatever else was typed there
     on — by its key there can be only one (a plan of a month): one that is there already is shown, never written over
     free — sent again it does no harm, and there is nothing to look at: nothing is kept on the phone, nothing is promised
     here — only the window knows what to look at: it is not kept on the phone when that is closed
   w: { id — of what, p — what is typed, old — the row as this person saw it, part — which steps are done already, ok — what is said once it is done,
        hush — asked for by the program inside another action: that one says what came of it }; no done — its window is closed and its lists are read.
   Done already, by this person before the answer was lost or by another, is not an error: said calmly, with the time (rule 6) */
async function wStep(K, kind, w, done) {
  const id = `${kind}:${w.id}`; if (WR.run.has(id)) return false; WR.run.add(id);   // the list is drawn again and its button lives: the same thing is on its way
  try {
    const p = w.p || {}, sig = wSig(K, p), was = w.old && K.see && !K.act ? wSig(K, w.old) : null, wr = S.wr = S.wr || {}, c = w.c || '', s = w.s ?? null; let a = wr[kind], old = w.old || null, r = null;
    if (a?.id !== id) { const e = !K.free && !K.here && wMine(x => x.id === id)[0]; a = e ? { id, t: e.t, c: e.c, s: e.s, r: e.r, h0: e.h, seen: was || e.v, sent: true, x: 1, k: kind } : { id, t: wNow(), c, s, seen: was }; }
    wr[kind] = a; a.win = !sheet.hidden; const again = a.again = !!a.sent && !K.free, lack = () => { wDrop(id); delete wr[kind]; const t = `${wName(K, a)}: bu yozuv bazada topilmadi — o'chirilgan yoki endi sizga ko'rinmaydi. Hech narsa yozilmadi.`; wNote(t); toast(t, 1, 12e3); return false; };
    if (again) {
      r = await wLook(K, a, w); if (a.over) return true; if (r.lost) return wUnk(K, a, false, w.part); if (r.hid) { wNote(wHid(K, a, r.hid)); return false; }
      const f = sFate(K, a, r.row, p); if (f === 'is') return await wDone(K, kind, a, w, done, r.row, true); if (f === 'lack') return lack();
      if (f === 'other' || f === 'mine' && K.make) return await wOther(K, a, p, r.row); if (f === 'mine') old = r.row;   // over exactly what this very window wrote
    } else a.t = wNow();
    const e = { u: S.me.id, r: S.role, k: kind, c, s, t: a.t, id, h: sig, ...(a.seen ? { v: a.seen } : {}) }, keep = !K.free && !K.here;
    wNote(''); if (keep) wKeep(e); Object.assign(a, { k: kind, sent: true, w, done, c, s, h: sig, fp: wPrint(), x: 0, no: 0, hid: 0 }); if (!K.free) (a.ps = a.ps || []).push(JSON.parse(JSON.stringify(p)));
    const x = await wSend(K, w, id, old); if (a.over) return true;
    if (x.lost) { if (w.hush) throw new Error(NOANS); if (keep) wKeep({ ...e, x: 1 }); a.x = 1; return wUnk(K, a, false, x.part || w.part); }
    // not one row was there to change, and nothing is looked at (free): that is «no» only to a person who may not write any more
    if (x.none && K.free) { const m = await wAnswer(sb.from('staff').select('active').eq('id', S.me.id).maybeSingle()); if (m.data?.active) x.none = false; }
    if (!x.error && !x.none) return await wDone(K, kind, a, w, done, x.data);
    // refused, or not one row has changed: the base says what is there
    if (!K.free) {
      r = await wLook(K, a, w); if (a.over) return true;
      if (r.lost && (again || x.none)) { if (keep) wKeep({ ...e, x: 1 }); a.x = 1; return wUnk(K, a, false, w.part); }
      if (!r.lost && !r.hid) {
        const f = sFate(K, a, r.row, p); if (f === 'is' && (again || !K.make || K.on)) return await wDone(K, kind, a, w, done, r.row, true);
        if (f === 'lack') return lack(); if ((f === 'other' || f === 'mine') && (again || x.none || K.act || K.on && x.error?.code === '23505' || staleWin(x.error))) return await wOther(K, a, p, r.row);
      } else if (r.hid && again) { wNote(wHid(K, a, r.hid)); return false; }
    }
    if (again) { a.no = 1; if (keep) wKeep({ ...e, x: 1, no: wNow() }); } else { if (keep) wDrop(id); a.sent = false; a.ps = null; }
    const stale = staleWin(x.error) && !K.row; if (stale || K.act && r?.row && old && r.row.status !== old.status) await readIn(K.lists || []).then(netDraw);   // opened again, the window shows what is there now
    // the record has another version now, but what is changed in this window was not touched: it may go over that version, when the person presses again
    if (r?.row && w.old && K.row && staleWin(x.error)) { S.was = r.row; const by = wBy(r.row, K); throw Object.assign(new Error(`${wName(K, a, r.row)}: shu orada boshqa maydonlari o'zgargan${wIn(wWhen(wAt(K, r.row)), by && by !== S.me.id && sName(by))}. Siz o'zgartirganlar joyida turibdi: saqlash uchun yana bosing.`), { keep: true }); }
    throw Object.assign(new Error(x.none ? "Hech narsa o'zgarmadi: bu amalga ruxsatingiz yo'q yoki hisobingiz yopilgan. Ofisdan so'rang." : K.says?.(x.error, r?.row, w) || (stale && !a.win ? errText(x.error).replace('oynani yopib, qayta oching', "ro'yxat yangilandi, ko'rib chiqib, yana bosing") : errText(x.error))), { keep: true });   // a button of a list has no window to close
  } finally { WR.run.delete(id); }
}
/* before a window opens again: what was sent from it on this phone and never answered (rule 4). want(e): which of this person's own.
   Gives them one by one: { lost } — could not be asked, { hid } — not shown to this person (both are said here), { row, fate, by } — what
   the base holds, as wFate says it. One whose fate is known now is settled here: its number goes, the shop is told */
async function* wAgo(want) {
  for (const e of wMine(want)) {
    const K = WRITE[e.k], r = await wLook(K, e), x = { k: e.k, id: e.id, t: e.t };
    if (r.lost) { wUnk(K, e, true); yield { ...x, lost: true }; return; }
    if (r.hid) { if (r.hid === 'in') { wEnd(K, e); okKeep(K, e.k, e, null, e.h); } else wHid(K, e, r.hid, e.hid); yield { ...x, hid: r.hid }; continue; }
    const fate = wFate(K, { ...e, seen: e.v }, r.row); if (fate === 'is') wEnd(K, e); else if (fate !== 'no') wDrop(e.id);
    if (fate !== 'no' && S.wr?.[e.k]?.id === e.id) delete S.wr[e.k];
    yield { ...x, row: r.row, fate, by: r.row && wBy(r.row, K) };
  }
}
function wPlan() { clearTimeout(WR.t); WR.t = setTimeout(wCheck, WR.next); WR.next = Math.min(WR.next * 2, 3e5); }
// the internet is back, the app was opened or came to the front, or some time went by: did it arrive? Only reads and tells: there is no way from here to a writing
// (two windows of the program have one memory: a fate is settled by one of them at a time, so that the shop is told once — and each window says itself
// what it has promised, though the other one has settled it already. a.x — this window does not know yet, a.no — it has said «not there»)
// what was sent is named by the lists (the box, the factory, the number of the order), and the page on screen may be one that has none of them: they are read first
async function wNamed(K, e, row) {
  const was = LOOK.on, l = LOOK.on = new Set(); try { wName(K, e); if (row) { wName(K, e, row); K.see?.(row); } } catch (x) { } finally { LOOK.on = was; }
  const no = [...l].filter(k => LOAD[k] && isOld(k)); if (no.length) await take(no, 3e3);
}
const wLock = f => navigator.locks?.request ? navigator.locks.request(WKEY, f) : f();
async function wCheck(now) {
  clearTimeout(WR.t); WR.t = null; if (now) WR.next = 3e3;
  if (WR.busy || !S.me || !REAL || !NET.on) return;
  const ep = NET.ep, own = Object.values(S.wr || {}).filter(a => a.sent && a.x && !a.over && !a.no && !WRITE[a.k].free), l = [...wMine(e => now || !(e.no || e.hid) || own.some(a => a.id === e.id)), ...own.filter(a => !wGet(a.id)).map(a => ({ u: S.me.id, k: a.k, c: a.c, s: a.s, t: a.t, id: a.id, h: a.h, o: a.o, x: 1, own: 1 }))], keys = new Set(); let left = false; if (!l.length) return;
  WR.busy = true;
  try {
    for (const e of l) {
      const K = WRITE[e.k], win = () => { const a = S.wr?.[e.k]; return a && a.id === e.id && !a.over && (a.win === false || !sheet.hidden) ? a : null; };
      if (S.win?.size || WR.run.has(e.id) || !e.x && !e.no && wNow() - e.t < wMs() + 5e3) { left = true; continue; }   // it is being sent right now
      let r, a, f;
      const go = await wLock(async () => {
        r = await wLook(K, e, win()?.w); if (ep !== NET.ep) return 'end'; if (r.lost) return 'lost'; await wNamed(K, e, r.row); if (ep !== NET.ep) return 'end'; if (S.win?.size || WR.run.has(e.id)) return 'later';
        a = win(); if (!wGet(e.id) && !a) return 'next';   // the person was quicker, or the other window
        // (it, or the earlier one whose number it has taken: the base tells when it is sent again)
        if (r.hid === 'in' && a?.lent && a.lent.h !== a.h) return 'next';
        f = r.hid || (a && !K.step && wPrint() === a.fp && wVague(K, a, a.w.p, r.row) ? 'vague' : wFate(K, a || { ...e, seen: e.v }, r.row, a?.w.p)); if (f === 'is' || f === 'mine' || f === 'in') wEnd(K, a || e, a?.w);
      });
      if (go === 'end') return; if (go === 'lost') { left = true; break; } if (go === 'later') { left = true; continue; } if (go) continue;
      const still = a && (K.one || wPrint() === a.fp);
      if (f === 'in') {
        if (a && still) { await busy($('.sh-f .btn.pri', sbox), () => wDone(K, e.k, a, a.w, a.done, {}, true)); continue; }
        okKeep(K, e.k, e, null, e.h); const t = wThere(K, e); if (a) wNote(`Avvalgi bosganingiz: ${t}`); else toast(t, 0, 12e3); continue;
      }
      if (r.hid) { if (a) { if (a.hid === r.hid) continue; a.hid = r.hid; } const t = wHid(K, e, r.hid, e.hid); if (a) wNote(t); continue; }
      if (f === 'no') {
        if (a ? a.no : e.no) continue; if (a) a.no = 1; if (!e.own && !e.no) wKeep({ ...e, no: wNow(), hid: undefined });
        const t = `${wName(K, e)}, ${wWhen(e.t)}: ${K.step ? 'bazada bajarilmagan' : 'bazaga yetib bormagan, yozilmagan'}.`;
        if (a) { wNote(`${t} Kerak bo'lsa, yana bosing.`); toast(t, 1, 9e3); } else toast(`${t} ${K.step ? "Kerak bo'lsa, qaytadan bajaring" : "Kerak bo'lsa, qaytadan kiriting"}.`, 1, 15e3);
        continue;
      }
      if (f === 'vague') { if (a.vg) continue; a.vg = 1; wNote(`${wName(K, e, r.row)}: bazaga yozilgan. Qaysi tanlovingiz bilan (${K.blind[0]}) — bilish uchun yana bosing: ikkinchi marta yozilmaydi.`); continue; }
      (K.lists || []).forEach(k => keys.add(k));
      if (a && still && f !== 'lack') { await busy($('.sh-f .btn.pri', sbox), () => f === 'is' ? wDone(K, e.k, a, a.w, a.done, r.row, true) : wOther(K, a, a.w.p, r.row)); if (K.part && !sheet.hidden) wNote(K.next); continue; }
      if (a && f === 'other') { await wOther(K, a, a.w.p, r.row, true); continue; }   // he is typing: told in the window, no question over it
      if (f === 'other' || f === 'lack') wDrop(e.id); else wEnd(K, a || e, a?.w);
      okKeep(K, e.k, e, r.row, e.h);
      if (f === 'lack') { const t = `${wName(K, e)}, ${wWhen(e.t)}: bu yozuv bazada topilmadi — o'chirilgan yoki endi sizga ko'rinmaydi.`; if (a) wNote(t); toast(t, 1, 12e3); }
      else if (f === 'other') toast(`${wName(K, e, r.row)}: bazada siz yozgandek emas${wIn(wWhen(wVer(K, r.row)), wBy(r.row, K) && (wBy(r.row, K) === S.me.id ? 'sizning nomingizdan, boshqa telefon yoki oynadan' : sName(wBy(r.row, K))))}. Ochib tekshiring.`, 1, 15e3);
      else { const t = K.step ? await sDid(K, e, r.row) : `${wName(K, e, r.row)} bazaga yozilgan, ${wWhen(wAt(K, r.row, e))}.`; if (a) wNote(`Avvalgi bosganingiz: ${t} Shundan keyin oynada o'zgartirdingiz: saqlashni bossangiz, ilova farqini ko'rsatadi.`); else toast(t, 0, 12e3); }
    }
  } finally { WR.busy = false; }
  if (keys.size) { await readIn([...keys]); netDraw(); }
  if (left) wPlan();
}

/* ---------- toasts, confirm, sheets ---------- */
function toastEl(t, err, ms) { const d = document.createElement('div'); if (err) d.className = 'e'; d.innerHTML = `<span>${esc(t)}</span><button aria-label="Yopish">×</button>`; d.querySelector('button').onclick = () => d.remove(); $('#toast').append(d); setTimeout(() => d.remove(), ms || (err ? 7000 : 3500)); return d; }
function toast(t, err, ms) { if (t === LOCKT && [...$('#toast').children].some(d => d.textContent.includes(t))) return; toastEl(t, err, ms); }   // what the lock refused is said once, whoever else hears of it
// a yes/no question; with why it also asks the reason (the deleted document keeps it for the owner) and gives the reason back;
// words: what the two buttons say, when a plain «yes» and «no» would not tell what will happen
function ask(t, why, words) {
  return new Promise(res => {
    $('#askT').textContent = t; $('#askY').textContent = words?.[0] || 'Ha'; $('#askN').textContent = words?.[1] || "Yo'q";
    if (!$('#askW')) $('#askT').insertAdjacentHTML('afterend', `<label class="fld" id="askW"><span>Sababi (rahbar ko'radi)</span><input id="askR" maxlength="300" autocomplete="off"><small class="red" id="askE"></small></label>`);
    $('#askW').style.display = why ? '' : 'none'; $('#askR').value = ''; $('#askE').textContent = '';
    $('#ask').hidden = false; if (why) setTimeout(() => $('#askR').focus(), 50);
    const done = v => { $('#ask').hidden = true; res(v); };
    $('#askY').onclick = () => { if (!why) return done(true); const r = $('#askR').value.trim(); if (r.length < 3) { $('#askE').textContent = "Nega o'chirilayotganini yozing"; $('#askR').focus(); return; } done(r); };
    $('#askR').onkeydown = e => { if (e.key === 'Enter') $('#askY').click(); };
    $('#askN').onclick = () => done(false);
  });
}

// a quantity typed with letters («0.5L», «5 ta»): num() would read its first digits, and nobody would notice. The goods are named, and nothing is sent
const badQ = v => !/^([-−]?\d+([.,]\d+)?)?$/.test(String(v ?? '').replace(/\s/g, ''));
function qtyOk(sel = $('#o_bm')?.checked ? '.q, .bq' : '.q') {
  const i = $$(sel, sbox).find(x => badQ(x.value)); if (!i) return true;
  const d = i.closest('details'), p = M.products.get(i.closest('[data-p]')?.dataset.p); if (d) d.open = true; i.focus();
  toast(`«${p?.short || p?.name || '—'}»: miqdorni faqat raqam bilan yozing («${i.value.trim().slice(0, 20)}» emas). Hech narsa saqlanmadi.`, 1); return false;
}

// S.was: the row as the window that is open shows it (what was changed since is not written over); S.made: which steps of a writing in several steps it has done
// S.need: the lists this window was opened by (ready): while it is open they are read at once, and those of the page wait till it is closed
function openSheet(html) { S.wr = S.wyes = S.was = S.made = null; S.need = S.next || (sheet.hidden ? [] : S.need) || []; S.next = null; sbox.innerHTML = html; sheet.hidden = false; document.body.classList.add('lock'); readSoon(); }
function closeSheet() { const f = S.onClose; S.onClose = null; f?.(); S.win = S.wr = S.wyes = S.was = S.made = S.need = null; const was = !sheet.hidden; sheet.hidden = true; sbox.innerHTML = ''; document.body.classList.remove('lock'); if (was) setTimeout(pageAgain, 100); }
/* the base said «… hozirgina o'zgardi»: the number in the open window is another one now. ks are read again whatever live updates do (they may be silent: the window opened
   again would show the old number until the page is left), and f draws the window anew: what is typed stays, and so does what this window has sent.
   was — what the window shows, val — what the lists say. Gives the new number; none — it was not read, or the person is in another window: the base's own words say how much */
async function afresh(ks, was, val, f) {
  const box = sbox.firstChild; await readIn(ks); const now = val();
  if (now == null || now === was || sbox.firstChild !== box || sheet.hidden) return null;
  redraw(f); return { was, now };
}
function redraw(f) {
  const l = $$('input, select, textarea', sbox).filter(i => i.id).map(i => [i.id, i.value]), wr = S.wr;
  S.anew = true; try { f(); } finally { S.anew = false; }
  if (!sheet.hidden) { S.wr = wr; for (const [id, v] of l) { const i = document.getElementById(id); if (i) i.value = v; } }
}
// what the page under a window has been waiting with
const pageAgain = () => { if (!sheet.hidden || !NET.on) return; if (S.late) liveRender(); readNow(); };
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
  bs.forEach(b => { b.disabled = true; }); S.saving = true; S.jobs = (S.jobs || 0) + 1; const a = btn?.dataset?.a || ''; WORKS.push(a);
  try { return await f(() => win?.delete(job)); } catch (e) { toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, S.view); if (staleWin(e) && !e.keep) { closeSheet(); await load('orders', 'clients', 'rets').catch(() => { }); render(); } } finally { S.saving = --S.jobs > 0; WORKS.splice(WORKS.indexOf(a), 1); win?.delete(job); bs.forEach(b => { b.disabled = false; }); }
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
    try { await q(byName('core.js: track').from('locations').insert({ lat: p.lat, lng: p.lng, accuracy: Math.round(p.acc) })); } catch (e) { [this.last, this.sentAt] = prev; }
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

/* ---------- helpers that many sections use ---------- */
const debtOf = cid => D.debt.get(cid) || 0;
const staffBy = r => D.staff.filter(s => s.role === r && s.active);
// a quantity that may have a fraction (goods taken back)
const fmq = n => Math.abs(+n % 1) > 1e-9 ? String(Math.round(+n * 100) / 100).replace('.', ',') : fm(n);
const fmBytes = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
const isClosed = m => D.closed.has(m);
const closedNote = m => isClosed(m) ? `<p class="note"><b>${monthName(m)} yopilgan.</b> Bu oyning yozuvlarini o'zgartirib bo'lmaydi${S.role === 'rahbar' ? `; kerak bo'lsa, <a href="#sozlama">Sozlamalar</a>da qayta oching` : ''}.</p>` : '';
/* ---------- the day of a document of money or stock (0032) ----------
   the base takes no day ahead, an older one than 3 days only from the owner, and none of a closed month: the field does not offer them, and says why
   before anything is sent. was — the day the document has: left as it is, it may be as old as it is */
const dayMin = () => isRahbar() ? '2000-01-01' : addDays(today(), -3), dayHint = () => isRahbar() ? '' : 'Bugun yoki 3 kungacha oldin. Undan eskisini rahbar yozadi';
function dayBad(v, was = '') {
  const m = [was, v].map(x => (x || '').slice(0, 7)).find(x => x && isClosed(x));
  return m ? `${monthName(m)} yopilgan: bu oyning yozuvlarini o'zgartirib bo'lmaydi. Kerak bo'lsa, rahbar Sozlamalarda oyni qayta ochadi.`
    : !/^2\d{3}-/.test(v || '') ? "Sanani to'g'ri yozing" : v === was ? '' : v > today() ? `Keyingi kun sanasi bilan yozib bo'lmaydi: bugun — ${dFull(today())}`
    : v < dayMin() ? `Bu sana 3 kundan eski (${dFull(v)}): bunday hujjatni faqat rahbar yozadi` : '';
}
const dayFld = (id, was = '', off = false) => `<label class="fld"><span>Sana</span><input type="date" id="${id}" class="daf" value="${esc(was || today())}" data-was="${esc(was)}" min="${was && was < dayMin() ? was : dayMin()}" max="${was > today() ? was : today()}"${off ? ' disabled' : ''}><small role="status"${dayHint() && !off ? '' : ' hidden'}>${off ? '' : dayHint()}</small></label>`;
function dayShow(i) { const e = dayBad(i.value, i.dataset.was), s = i.nextElementSibling; s.className = e ? 'red' : ''; s.textContent = e || dayHint(); s.hidden = !s.textContent; }
// the day in the window; null — it may not be written, and it is said why. What was sent from this window already and never answered: the base says first whether it is there
function dayOk(id) {
  const i = $(id), was = i.dataset.was, v = i.value || (was ? '' : today()), e = v && Object.values(S.wr || {}).some(a => a.sent) ? '' : dayBad(v, was);
  if (!e) return v; dayShow(i); toast(e, 1); return null;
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

/* ---------- what has come and what has not (the audit's SD-01 and SD-02) ---------- */
// ok, bad: the number of the last reading of a list that came and of one that did not (a later reading decides);
// run: the reading on its way — n, when it began (at), for which month or day (sub); on: a page is on screen (not the login or «could not load»)
// due: written since — only a reading that began later knows it;
// at: the number of the reading each money or shop list on screen is of; lo: those begun before this login; err: what went wrong
// par: the month or the day a list was read for; when: the time it came; beg: when it was last asked for; slow: asked for more than 10 seconds ago, and no answer yet;
// up: the lists a page was opened without waiting for; live: when the latest reading that was answered began
const NET = { on: false, ep: 0, n: 0, lo: 0, at: new Map(), err: new Map(), due: new Map(), ok: new Map(), bad: new Map(), run: new Map(), par: new Map(), when: new Map(), beg: new Map(), slow: new Set(), up: new Set(), live: 0, t: null, ms: 15e3, busy: false };
// a slow answer that began earlier never covers a newer one (a payment just counted would go off the debt again, and be
// written twice), nor the lists of whoever has logged in since. n: NET.n when the loader began
const newer = (k, n) => n > NET.lo && n >= (NET.at.get(k) || 0) && !!NET.at.set(k, n);
// the month each list of one month on screen is of; the orders this phone has written that the list does not know yet
const MO = {}, TMP = new Map();
// their names for the warning
const NETN = { staff: 'xodimlar', products: 'mahsulotlar', clients: "do'konlar", settings: 'sozlamalar', ref: 'narx turlari va toifalar', opt: 'optom shartlari', reasons: 'sabablar', rets: 'qaytarishlar', rreq: "qaytarish so'rovlari", visits: 'tashriflar', locs: 'GPS izlari',
  orders: 'buyurtmalar', debts: 'qarzlar', pays: "to'lovlar", exps: 'xarajatlar', hands: 'topshirilgan pullar', cash: "qo'ldagi pul", stock: "ombor qoldig'i", receipts: 'kirimlar', costs: 'tannarxlar', rep: 'oy hisoboti', plan: 'reja', routes: 'marshrutlar',
  closed: 'yopilgan oylar', arch: 'arxiv hajmi', tg: 'Telegram ulanishlari', boxes: 'kassalar', boxrep: "kassa qoldig'i", moves: "pul ko'chirishlar", pnl: "o'tgan oy foydasi", sup: 'yetkazib beruvchilar', spays: "yetkazib beruvchi to'lovlari",
  woffs: 'hisobdan chiqarishlar', counts: 'sanoqlar', tasks: 'vazifalar', kpi: 'KPI', sal: 'ish haqi', reqs: "do'konlar xabarlari", shoptg: "do'konlar Telegrami", aging: 'qarz muddatlari', iss: 'farqlar', eq: 'jihozlar', promo: 'aksiyalar',
  wk: 'haftalik reja', watch: 'nazorat', alog: 'arxiv tarixi', chains: 'tarmoqlar', pins: 'borish vaqtlari', rpend: 'mashinadagi mollar', racc: 'qabul qilingan qaytarishlar', rstock: 'brak ombori', cols: 'inkassatsiya', fixes: 'tuzatishlar', ping: 'qarzlar', short: 'topshirilmagan mollar', late: 'almashtirishlar savoli' };
const netNames = l => { const n = [...new Set(l.map(k => NETN[k]).filter(Boolean))]; return n.slice(0, 2).join(', ') + (n.length > 2 ? ` va yana ${n.length - 2} ta` : ''); };
// the lists the app opens and works without, as before their database update: the person is told, nothing stops
const SOFT = new Set(['ref', 'opt', 'reasons', 'rets', 'rreq', 'rpend', 'racc', 'rstock', 'cols', 'boxes', 'boxrep', 'moves', 'pnl', 'sup', 'spays', 'woffs', 'counts', 'tasks', 'kpi', 'sal', 'reqs', 'shoptg', 'aging', 'iss', 'eq', 'promo', 'wk', 'watch', 'alog', 'chains', 'pins', 'hrep', 'fixes', 'short', 'late']);
/* ---------- the map: a page and a window read only what they show (task № С1, part 2) ----------
   Something is written: every open program hears of it and only MARKS the lists of that record (NET.due). A marked list is read if somebody looks at it now: the page on
   the screen (VIEWS.x.need, beside the page itself), the window that is open (what it gave to ready), or the store for a place without a connection (SPARE). The others stay
   marked and are read when their page or window is opened. A page or a window that looks at a list it has not named is found by guard() */
const BASE = ['staff', 'products', 'clients', 'settings', 'closed'], TOLD = ['iss', 'rreq'];   // TOLD: the numbers in the office's menu
// an agent and a driver work where there is no connection: what their windows need is kept fresh whatever page is open
const SPARE = { agent: 'orders debts ref opt promo reasons visits rreq rets tasks tg'.split(' '), supervisor: 'orders debts ref opt promo reasons visits rreq rets'.split(' '), driver: 'orders debts ref opt promo reasons visits cash hands pays tasks tg'.split(' ') };
// the heavy ones are the sums of the day: on a page not oftener than once in half a minute
const HEAVY = new Set(['rep', 'kpi', 'sal', 'stock', 'aging', 'boxrep', 'pnl', 'hrep', 'sup']);
const words = s => (s || '').split(' ').filter(Boolean);
// what the server adds up, and the lists of the records it adds up: one of these is written — the sum is marked with it, whether another program has written it (subscribe) or this one (saved).
// hrep: every figure of «Hisobotlar» and «Narx siyosati», and what the promotions gave: a record left out here is a report of ten minutes ago, on the page and in its file
// (nobody tells of a new cost, of the settings and of the GPS points written elsewhere: the base sends no event of them)
const SUMS = Object.entries({ hrep: 'orders debts pays exps rets racc receipts spays sup woffs counts short cols visits promo costs products clients staff opt settings',
  rep: 'orders pays exps rets racc receipts woffs counts costs', pnl: 'orders exps rets racc receipts woffs counts costs', aging: 'orders debts pays rets' }).map(([k, l]) => [k, words(l)]);
const withSums = l => [...new Set([...l, ...SUMS.filter(([, of]) => of.some(k => l.includes(k))).map(([k]) => k)])];
// need: the lists in one line, or a line for each role ({ office, supervisor, agent, driver }), or a function that gives either
const needOf = (v, k = 'need') => { let x = VIEWS[v]?.[k]; if (typeof x === 'function') x = x(); if (x && typeof x === 'object') x = x[S.role] ?? x[isBoss() ? 'office' : S.role]; return words(x); };
const MORE = {};   // what a page has looked at beside its map (guard): read with it from then on
const ownNeed = () => [...new Set([...BASE, ...needOf(S.view), ...(MORE[S.view] || [])])];
const pageNeed = () => S.role && S.view ? [...new Set([...ownNeed(), ...(isBoss() ? TOLD : [])])] : [];
const spare = () => SPARE[S.role] || [];
const wants = k => pageNeed().includes(k) || !!S.need?.includes(k) || spare().includes(k) || k === 'ping' && PING.size > 0;
const mark = l => { for (const k of l) NET.due.set(k, NET.n); };
// a list of a month or of a day: another one is chosen on the screen — what is here is not that
const MONTHLY = () => S.month, PAR = { exps: MONTHLY, moves: MONTHLY, boxrep: MONTHLY, pnl: MONTHLY, rep: MONTHLY, plan: MONTHLY, kpi: MONTHLY, sal: MONTHLY, pays: () => isBoss() ? S.month : today(), hands: () => isBoss() ? S.month : '',
  rets: () => isBoss() ? S.f.q.m : '', visits: () => S.f.v.date, locs: () => S.f.v.date, orders: () => isBoss() || S.role === 'supervisor' ? `${S.f.o.from} ${S.f.o.to}` : S.role === 'agent' ? S.f.a.date : '', fixes: () => fixWant()?.join() };
const par = k => PAR[k]?.();
const oldL = k => NET.bad.has(k) || (NET.ok.get(k) || 0) <= (NET.due.get(k) ?? 0) || NET.par.get(k) !== par(k);
const isOld = k => { const o = oldL(k); if (!o) LOOK.knew.add(k); return o; };   // (asked and fresh: the guard knows that a button may look at it)
// is it fresh? One answer for a window (ready), for a file (forFile) and for a button (freshen): the list is not marked. While live updates are silent nobody would have told: what was
// read more than 15 seconds ago (ms) is marked here, and so it is read again
const mute = () => LIVE.bad.size > 0 || navigator.onLine === false;
const oldOf = (keys, ms = 15e3) => { if (NET.on && mute()) mark(keys.filter(k => Date.now() - (NET.when.get(k) || 0) > ms && !coming(k))); return keys.filter(isOld); };
// a list the base tells only a part of: of what is let go of a debt and of the days of work (0040) it sends no event, so the salary written on another phone would stand here with its old number, and be
// paid by it. Read more than 10 seconds ago — it is marked by its page (anew) and by every window that stands on it (ready). Without the internet there is nobody to ask: as before (mute)
const UNTOLD = { sal: 1e4 }, untold = l => navigator.onLine === false ? [] : l.filter(k => UNTOLD[k] && Date.now() - (NET.when.get(k) || 0) > UNTOLD[k] && !coming(k));
// it is on its way already, and began after the last mark. One that hangs is not waited for longer than a minute and a half: a second one beside it only makes a busy server
// busier. The server answers what was asked later than that one: it is not busy, the answer was lost on the way — half a minute
const HANG = 9e4, hang = r => NET.live > r.at + 2e3 ? 3e4 : HANG, coming = k => { const r = NET.run.get(k); return !!r && r.n > (NET.due.get(k) ?? 0) && r.sub === par(k) && Date.now() - r.at < hang(r); };
// one list read once; gives back its error (never thrown) or null
function readOne(k) {
  const n = ++NET.n, ep = NET.ep, r = { n, at: Date.now(), sub: par(k) }; NET.run.set(k, r); NET.beg.set(k, r.at);
  const end = f => { if (ep !== NET.ep) return; if (NET.run.get(k) === r) { NET.run.delete(k); NET.slow.delete(k); } f(); netBar(); };
  return r.p = LOAD[k]().then(() => { end(() => { NET.live = Math.max(NET.live, r.at); if (n > (NET.ok.get(k) || 0)) { NET.ok.set(k, n); NET.par.set(k, r.sub); NET.when.set(k, Date.now()); } if ((NET.bad.get(k) || 0) <= n) NET.bad.delete(k); }); return null; },
    e => { console.warn(k, e); const t = errText(e), nt = /^Internet aloqasi/.test(t), was = NET.bad.has(k); if (ep === NET.ep) NET.err.set(k, nt ? '' : t);
      end(() => { if (n > (NET.ok.get(k) || 0)) NET.bad.set(k, Math.max(n, NET.bad.get(k) || 0)); }); if (SOFT.has(k) && !nt && !was) logErr(e, 'yuklash: ' + k); return e; });
}
// one reading of a list at a time: who asks meanwhile gets the same answer. It began before the last mark — one more follows it, one for all who wait
function read(k) {
  const r = NET.run.get(k), left = r ? r.at + hang(r) - Date.now() : 0; if (!r || left <= 0 || r.sub !== par(k)) return readOne(k);
  if (coming(k)) return r.p; const ep = NET.ep; let t;
  return r.next = r.next || Promise.race([r.p, new Promise(f => { t = setTimeout(f, left); })]).then(() => { clearTimeout(t); return ep !== NET.ep ? null : isOld(k) ? read(k) : null; });
}
// read again, whatever is known already. (load: a list the program cannot stand without throws its error; readIn: 10 seconds of patience)
async function load(...keys) { mark(keys); for (const k of keys) LOOK.knew.add(k); await Promise.all(keys.map(k => read(k).then(e => { if (e && !SOFT.has(k)) throw e; }))); }
function readIn(keys, ms) { mark(keys); return take(keys, ms); }
// marked, and read now if anybody looks at them
function renew(...keys) { mark(keys); return take(keys.filter(wants), 1e4, came); }
// read with 10 seconds of patience: a list that has not come by then counts as not loaded (its reading goes on, and the
// page is drawn when it comes). Gives back the lists that are missing. each: called as each of them comes
async function take(keys, ms = 1e4, each = null) {
  keys = [...new Set(keys)]; for (const k of keys) LOOK.knew.add(k); const all = Promise.all(keys.map(k => read(k).then(e => { each?.(k, e); return e; }))); let t;
  const late = await Promise.race([all.then(() => false), new Promise(r => { t = setTimeout(() => r(true), ms); })]); clearTimeout(t);
  if (late) { for (const k of keys) { const r = NET.run.get(k); if (r) { NET.bad.set(k, Math.max(NET.bad.get(k) || 0, r.n)); NET.err.set(k, ''); if (navigator.onLine !== false) NET.slow.add(k); } } netBar(); if (S.blank) drawSoon(); all.then(netDraw); }
  return keys.filter(k => NET.bad.has(k));
}
// a button that opens no window looks at these: what is not fresh is read first. Gives back what has not come
function freshen(...keys) { return take(oldOf(keys)); }
// a file is made of these: they are read first if they are not fresh, and without them there is no file (a debt that has not come would stand in it as nought)
const noFile = t => new Error(`Ro'yxat yuklanmadi: ${t}. Fayl noto'g'ri bo'lib qolmasligi uchun tayyorlanmadi: birozdan keyin yana bosing.`);
async function forFile(...keys) { const m = await freshen(...keys); if (m.length) throw noFile(netNames(m)); }
/* ---------- who reads what is marked, and when ----------
   Every program hears of a writing in the same second: they do not all ask at once. a, b: the first event sets the time of the reading, somewhere between them (ms), and the
   later ones do not put it off; drv: b of a driver, who waits for his order; h: the heavy ones; far: b after a broken line and at midnight; d: what comes together is drawn
   once; turn: how long a page that is opened waits for its marked lists; own: the lists of the window that is open. (S.dev.tempo: the tests have no time to wait) */
const TEMPO = { a: 300, b: 2800, drv: 1000, h: 3e4, far: 8e3, d: 150, turn: 400, own: 2e3, spare: 400 }, tempo = () => S.dev.tempo ? { ...TEMPO, ...S.dev.tempo } : TEMPO;
const SOON = { o: null, h: null, w: null, d: null, wAt: 0 };
// marked and looked at now. (One that did not come is asked for again by netRetry; here — only if it was marked since)
const toRead = () => { const l = sheet.hidden ? [...pageNeed(), ...spare().filter(k => NET.ok.has(k))] : [...BASE, ...(S.need || [])]; return [...new Set([...l, ...(PING.size && (sheet.hidden || l.includes('debts')) ? ['ping'] : [])])].filter(k => isOld(k) && !coming(k) && !(NET.bad.get(k) > (NET.due.get(k) ?? 0))); };
function readSoon(far) {
  if (!NET.on || document.hidden) return; const T = tempo(), l = toRead(), now = Date.now(); if (!l.length) return;
  const at = (g, ms) => { if (!SOON[g]) SOON[g] = setTimeout(() => { SOON[g] = null; fire(g); }, ms); };
  if (!sheet.hidden) return at('w', Math.max(T.d, SOON.wAt + T.own - now));
  const hv = l.filter(k => HEAVY.has(k)), wait = T.a + Math.random() * Math.max(0, (S.role === 'driver' ? T.drv : far ? T.far : T.b) - T.a);
  if (hv.length < l.length) at('o', wait);
  if (hv.length) at('h', Math.max(wait, Math.max(...hv.map(k => NET.beg.get(k) || 0)) + T.h - now));
}
function fire(g) {
  if (!NET.on || document.hidden || sheet.hidden === (g === 'w')) return; const l = toRead().filter(k => g === 'w' || HEAVY.has(k) === (g === 'h'));
  if (g === 'w') SOON.wAt = Date.now(); if (l.length) take(l, 1e4, came);
}
// at once: the person has come back to the page (the heavy ones too, if now), or has closed a window
function readNow(now) { if (now) { clearTimeout(SOON.h); SOON.h = null; } clearTimeout(SOON.o); SOON.o = null; fire('o'); if (now) fire('h'); else readSoon(); }
// a list has come: it is drawn at once, without waiting for the slowest of them; what comes together is drawn together
function came(k) { NET.up.delete(k); if (S.turning || !NET.on) return; if (!sheet.hidden) { S.late = true; return; } if (ownNeed().includes(k) || k === 'ping') drawSoon(); else if (TOLD.includes(k) && isBoss()) menuRender(); }
function drawSoon() { if (!SOON.d) SOON.d = setTimeout(() => { SOON.d = null; liveRender(); }, tempo().d); }
// a page is opened. Everything is fresh — drawn at once; something is marked — waited for a moment, then drawn as it was, and the bar under the header says what is on its way
function openPage() {
  S.turn = NET.n; S.shown = S.view; mark(needOf(S.view, 'anew')); const l = pageNeed().filter(isOld); if (navigator.onLine !== false) oldOf(ownNeed(), 6e4);   // (live updates are silent: what is older than a minute is read once more, after the usual pause. There is no clock for it: the server may be the busy one)
  if (!l.length) return render();
  const my = S.turning = {}; menuRender(); main.inert = true;   // (the page before is still there: not to be pressed any more)
  const show = () => { clearTimeout(t); if (S.turning !== my) return; NET.up = new Set(l.filter(k => isOld(k) && NET.ok.has(k))); render(); }, t = setTimeout(show, tempo().turn);
  take(l, 1e4, came).then(show);
}
// the program is in front of the person again: what was marked meanwhile is read at once, a driver's orders first
async function cameBack() {
  if (!NET.on || document.hidden) return; if (!sheet.hidden) return fire('w');
  const l = toRead(), one = S.role === 'driver' ? l.filter(k => ['orders', 'clients', 'debts', 'pins'].includes(k)) : []; if (!l.length) return store();
  setTimeout(() => { NET.up = new Set(l.filter(k => isOld(k) && NET.ok.has(k))); netBar(); }, tempo().turn); if (one.length) await take(one, 1e4, came); await take(l.filter(k => !one.includes(k)), 1e4, came); store();
}
// after the first page: the store, quietly, one list after another
let storing = null;   // for whom: somebody else has signed in — his own store is read
async function store() {
  const ep = NET.ep; if (storing === ep) return; storing = ep;
  try { for (const k of spare()) { if (NET.ok.has(k) || NET.bad.has(k)) continue; await new Promise(r => setTimeout(r, tempo().spare * (0.5 + Math.random()))); if (ep !== NET.ep || document.hidden) return; if (!NET.ok.has(k)) await take([k], 1e4, came); } }
  finally { if (storing === ep) storing = null; }
}
// (a telephone in a pocket stops the program's clock: more than a minute is missing — nobody knows what was not heard, everything is marked)
let beatAt = Date.now();
function beat() { const now = Date.now(), slept = now - beatAt > 75e3; beatAt = now; if (slept) { for (const r of NET.run.values()) r.at = 0; mark(ALL); if (!document.hidden) cameBack(); } }
setInterval(beat, 15e3);
/* the guard of the map: what is looked at while a page or a window is being drawn is written down (LOOK in base.js). A list that is not in its map is read all the same, the
   page is drawn again, and «Nazorat» gets it; a test is red. A button that opens no window asks, writes, tells or makes a file by what it sees: it is held to the map of the page
   or of the window it stands in, and what is not there it reads itself (readIn, forFile), before it looks */
const standsIn = () => new Set([...BASE, ...(sheet.hidden ? [...pageNeed(), ...needOf(S.view, 'own')] : S.need || []), ...(S.next || [])]);
// (it only writes down and reads: whatever goes wrong in it, the button has done its work already)
function guard(name, f, page) {
  if (!NET.on) return f(); const was = LOOK.on, l = LOOK.on = new Set(), gate = S.gate, knew = page ? LOOK.knew : (LOOK.knew = new Set()); let r; try { r = f(); } finally { LOOK.on = was; for (const k of l) was?.add(k); }
  try { if (page || S.gate === gate) judge(name, l, page, knew); } catch (e) { console.warn('guard', name, e); }   // (S.gate: its window waits for its lists, it is looked at when it opens)
  return r;
}
function judge(name, l, page, knew) {
  const has = page ? new Set([...BASE, ...ownNeed(), ...needOf(S.view, 'own')]) : standsIn(), no = [...l].filter(k => LOAD[k] && !has.has(k) && (page || !knew.has(k) || oldL(k))); if (!no.length) return;
  devNote('__karta', `${S.role}: ${name}: ${no.join(' ')}`); if (page) MORE[S.view] = [...new Set([...(MORE[S.view] || []), ...no])];
  const bad = no.filter(k => page || !pageNeed().includes(k)); if (bad.length) logErr({ message: `Xarita: ${name}: ${bad.join(', ')}` }, S.view); if (!page && no.some(isOld)) take(no.filter(isOld));
}
// …and after its first waiting (await) a button is out of the guard's sight. There only a test looks, by the way back that the browser keeps (Error.stack): at a list that is not
// in the map, and that the button has neither read nor asked about (or it is marked again). The window that the button is opening may name it a line later: it is judged when the step is over. On a telephone this is not done
if (DEV) LOOK.out = k => { try {
  if (!NET.on || !S.view || !LOAD[k] || standsIn().has(k) || LOOK.knew.has(k) && !oldL(k)) return;
  const l = new Error().stack.split('\n').slice(3).map(x => x.trim().replace(/\(?https?:\/\/[^/]+(\/app)?/, '(').replace(/\)$/, '')); if (!/\/web\//.test(l[0]) || l.some(x => LOAD[x.match(/Object\.(\w+) \(/)?.[1]] || / wCheck /.test(x) || TOLD.includes(k) && / mBadge /.test(x)) || k === 'orders' && / tmpOrder /.test(l[0])) return;   // (not a button: a reader of a list, wCheck, whose names wNamed has read, the menu counting its two numbers, and tmpOrder itself putting the order just written among the others: what the button looks at beside them is told of)
  const at = `${S.role}: ${S.view}${sheet.hidden ? '' : ' [oyna]'}, kutgandan keyin: ${k} — ${l.slice(0, 5).join(' < ')}`, gate = S.gate; setTimeout(() => { if (S.gate === gate && !standsIn().has(k)) devNote('__karta', at); });
} catch (e) { console.warn('guard', k, e); } };
// after a writing that went through: the lists are read again. If they do not come, the person is told that it IS written —
// never «try again», which would write it twice (SD-02). A refused writing never gets here: busy() says «try again», as before
async function saved(...keys) {
  const all = withSums(keys); mark(all); const l = await take(keys.filter(wants));   // those nobody looks at now stay marked
  if (all.length > keys.length) readSoon();   // the sums the writer did not name: with the pause of the heavy ones, as after anybody's writing
  if (l.length) toast(`Bazaga yozildi, takrorlash shart emas. Ekranda hali yangilanmadi: ${netNames(l)} — aloqa qaytganda o'zi yangilanadi.`, 0, 9e3);
  return !l.length;
}
// an order this phone has just written, changed, delivered or cancelled: the list shows it so until it is read again
function tmpOrder(o) { if (!o?.id) return; const x = { ...o, tmp: true }; TMP.set(o.id, { n: ++NET.n, o: x }); D.orders = [...D.orders.filter(y => y.id !== o.id), x]; }
const tmpOf = cid => [...TMP.values()].some(t => t.o.client_id === cid && t.o.status !== 'cancelled' && t.o.status !== 'delivered');
// such an order is opened only once the list is read (its number and its version are there)
function tmpWait(o, again) {
  if (!o?.tmp) return true;
  if (coming('orders') && !NET.bad.has('orders')) toast("Buyurtma yozildi, ro'yxat yangilanmoqda: bir necha soniyadan keyin oching");
  else ready(() => { if (D.orders.some(x => x.id === o.id && !x.tmp)) again(); }, ['orders']);
  return false;
}
// A window that writes back what the lists show opens only when they have come (SD-01): at once when nothing is missing;
// else they are read once more, and it opens then, or the person is told. strict: they must be up to date; had: enough
// that they came once since the app was opened (an agent goes on writing orders with the lists of the morning). One that has
// not come yet since then is missing whether its reading has failed or is still on its way: an empty list is not «there is none»
// nice: what the window shows or asks about beside that. Marked lists are read before it opens; if they do not come in 3 seconds (a weak connection), it opens with what
// there is, and says so where it matters (the debt: orders.js). While live updates are silent, a list older than 15 seconds counts as marked (oldOf)
const lack = (strict, had) => [...strict.filter(isOld), ...had.filter(k => !NET.ok.has(k))], WAITED = new Map();
// skip: opens the window without the strict lists that do not come
function ready(again, strict, had = [], skip = null, nice = []) {
  // (BASE: a price, a person or a closed month changed a second ago is waited for by every window, though none names them)
  const own = [...new Set([...strict, ...had, ...nice])], all = [...new Set([...own, ...BASE])], now = Date.now(); if (NET.on && !S.anew) mark(untold(own)); oldOf(own);
  if (S.anew) { S.next = all; return true; }   // (drawn anew from what has just been read)
  const l = lack(strict, had).filter(k => !S.given?.has(k)), old = all.filter(k => !l.includes(k) && isOld(k)), wait = navigator.onLine === false ? [] : old.filter(k => !S.given?.has(k) && !(now - (WAITED.get(k) || 0) < 15e3));   // (waited for in vain a moment ago: not again)
  if (!l.length && !wait.length) { S.next = all; if (old.length) take(old, 1e4, came); return true; }
  if (S.gate) S.gate.remove();   // the last tap counts
  let el = null; const was = sbox.firstChild, v = S.view, ep = NET.ep, due = new Map(strict.map(k => [k, NET.due.get(k) ?? 0])), tt = setTimeout(() => { el = toastEl(`Ro'yxat yuklanmoqda: ${netNames([...l, ...wait].filter(isOld))}…`, 0, 12e3); }, 200), d = S.gate = { remove() { clearTimeout(tt); el?.remove(); } };
  Promise.all([l.length && take(l, 1e4, came), wait.length && Promise.race([take(wait, 1e4, came), new Promise(r => setTimeout(r, 3e3))])]).then(() => {
    d.remove(); if (ep !== NET.ep || S.gate !== d) return; S.gate = null; for (const k of wait) if (isOld(k)) WAITED.set(k, Date.now());
    if (sbox.firstChild !== was || v && S.view !== v || S.win?.size || !$('#ask').hidden) return;   // the person went on to something else meanwhile
    // what was asked for since the tap is up to date: marked once more meanwhile, it is read again under the open window. Else on a busy day it would never open, and the internet would be blamed
    const m = lack(strict, had).filter(k => !(due.has(k) && !NET.bad.has(k) && NET.ok.get(k) > due.get(k) && NET.par.get(k) === par(k)));
    const er = m.map(k => NET.err.get(k)).find(Boolean);   // not the internet's fault: said as it is
    if (m.length && skip && m.every(k => strict.includes(k))) skip();
    else if (m.length) toast(`Ro'yxat yuklanmadi: ${netNames(m)}. Xato yozilib qolmasligi uchun oyna ochilmadi: ${er ? `server xatosi («${er}»). Birozdan keyin yana bosing, takrorlansa rahbarga ayting.` : 'internet qaytgach yana bosing.'}`, 1); else { S.given = new Set(all); try { guard(S.pressed || 'ready', again); } finally { S.given = null; } }
    if (sheet.hidden) netDraw(); else S.late = true;
  });
  return false;
}
// the warning under the header: which lists did not come. They are read again by themselves — at once when the internet
// is back or the app comes to the front, else after 15 s, 30 s … 5 min. Only read: nothing is ever sent again by itself
function netBar() {
  const seen = NET.on ? [...new Set([...pageNeed(), ...(S.need || []), ...(PING.size ? ['ping'] : [])])] : [], ks = seen.filter(k => NET.bad.has(k) && NETN[k]), up = ks.length ? [] : seen.filter(k => NET.up.has(k) && NETN[k] && isOld(k)), late = NET.on && !ks.length && S.netLate; let b = $('#netbar');
  if (!b) { if (!ks.length && !late && !up.length) return; main.insertAdjacentHTML('beforebegin', '<div id="netbar" class="netbar" role="status" hidden><span></span><button class="btn sm" type="button" data-a="netGo">Yangilash</button></div>'); b = $('#netbar'); }
  const t = ks.length ? `Yuklanmadi: ${netNames(ks)}. Ekrandagi ma'lumot eski yoki to'liq emas; ${ks.some(k => NET.err.get(k)) ? "server javob bermadi, ilova o'zi qayta so'raydi" : ks.some(k => NET.slow.has(k)) ? 'server hali javob bermadi: javobi kelishi bilan ekran yangilanadi' : "aloqa qaytganda o'zi yangilanadi"}.`
    : late ? "Yangi ma'lumot keldi: yozib bo'lishingiz bilan ekran yangilanadi." : up.length ? `Yangilanmoqda: ${netNames(up)}…` : '';
  if (b.firstElementChild.textContent !== t) b.firstElementChild.textContent = t;
  b.hidden = !t; b.lastElementChild.hidden = !ks.length;
  document.documentElement.style.setProperty('--nb', t ? b.offsetHeight + 'px' : '0px');
  if (!NET.t && !NET.busy && NET.on && [...NET.bad.keys()].some(wants)) netPlan();
}
function netPlan() { clearTimeout(NET.t); NET.t = setTimeout(() => netRetry(false), NET.ms); }
async function netRetry(now) {
  clearTimeout(NET.t); NET.t = null; if (now) NET.ms = 15e3;
  const bad = () => NET.on ? [...NET.bad.keys()].filter(wants) : []; if (!bad().length) { NET.ms = 15e3; return; }   // (those nobody looks at are read when their page is opened)
  const ks = document.hidden ? [] : bad(); if (now) for (const k of ks) { const r = NET.run.get(k); if (r && Date.now() - r.at > 2e4) r.at = 0; }   // asked by hand: not to wait for one that hangs
  if (ks.length) { NET.busy = true; const m = await take(ks); NET.busy = false; if (m.length < ks.length) netDraw(); }
  if (bad().length) { netPlan(); NET.ms = Math.min(NET.ms * 2, 3e5); } else NET.ms = 15e3;
}
// the page is drawn with the lists that came, but not under a person's hands: not while a window is open, a field is
// being written in, or something typed on the page is not saved yet
const typed = i => i.matches('select') ? i.selectedIndex !== Math.max(0, [...i.options].findIndex(o => o.defaultSelected)) : /^(checkbox|radio)$/.test(i.type) ? i.checked !== i.defaultChecked : i.type !== 'search' && i.value !== i.defaultValue;
// (what only chooses what the page shows — a date, a month, an agent — is not typing: drawn again, it keeps its choice)
const FILT = /^(om_all|a_date|v_date|v_st|k_m|q_m|o_(from|to|fst|fag|fdr)|t_f(st|who)|eq_(w|st)|is_f(m|b|w2)|np_\w+|pr_d[12]|h_(from|to|ag|rs|sleep|icd)|c_(dist|cat|ag|day|st|fl)|nz_d)$/;
const netHold = () => { const f = $$('input, select, textarea', main).filter(i => !FILT.test(i.id)); return !sheet.hidden || wkHold() || f.includes(document.activeElement) || f.some(typed); };
function netDraw() {
  if (!NET.on || S.turning) return; clearTimeout(NET.lt); NET.lt = null;
  if (netHold()) { S.netLate = true; NET.lt = setTimeout(netDraw, 1500); netBar(); return; }
  render();
}
// the internet is back: the readings that were on their way may never come, and what was written meanwhile was not heard
window.addEventListener('online', () => { for (const r of NET.run.values()) r.at = 0; if (NET.on) mark(ALL); netRetry(true); wCheck(true); readSoon(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; beat(); dayTick(); drvMark(); netRetry(true); wCheck(true); cameBack(); });
const ALL = ['staff', 'products', 'clients', 'settings', 'ref', 'opt', 'reasons', 'rets', 'rreq', 'visits', 'locs', 'orders', 'debts', 'pays', 'exps', 'hands', 'cash', 'stock', 'receipts', 'costs', 'rep', 'plan', 'routes', 'closed', 'tg',
  'boxes', 'boxrep', 'moves', 'pnl', 'sup', 'spays', 'woffs', 'counts', 'tasks', 'kpi', 'sal', 'reqs', 'shoptg', 'aging', 'iss', 'eq', 'promo', 'wk', 'watch', 'alog', 'chains', 'pins', 'rpend', 'racc', 'rstock', 'cols', 'fixes', 'hrep', 'short', 'late'];
// drawn again after a live update; on the weekly plan not while a day is being picked, the search typed or it saves:
// then once that is done
// (nor over prices typed and not saved yet)
// (a search that is being typed keeps its place and its cursor)
const liveRender = () => {
  if (!NET.on || S.turning) return; if (!sheet.hidden) { S.late = true; return; } if (wkHold()) { S.wkLate = true; return; }
  const a = document.activeElement, f = $$('input, select, textarea', main).filter(i => !FILT.test(i.id)), q = f.includes(a) && a.type === 'search'; if (f.some(typed) || f.includes(a) && !q) return netDraw();
  if (!q || !a.id) return render(); const [x, y] = [a.selectionStart, a.selectionEnd]; render(); const n = document.getElementById(a.id); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(x, y); } catch (e) { } }
};
document.addEventListener('focusout', e => { if (S.wkLate && e.target.matches?.('.wk_sel, #wk_q')) setTimeout(() => { if (S.wkLate && !wkHold() && sheet.hidden) render(); }, 400); });
function reloadSoon(k) { mark([k]); readSoon(); }
// (the office's changes to his shops reach him by no event: once in 5 minutes, and when he comes back to the program they are asked for)
const drvMark = () => { const ok = S.role === 'driver' && !document.hidden && NET.on && Date.now() - (S.drvAt || 0) > 6e4; if (ok) { S.drvAt = Date.now(); mark(['clients', 'debts', 'rpend', 'racc', 'cols', 'short']); } return ok; };   // and what the office took in of his van or wrote off, and his shops to collect from
async function drvTick() {
  const is = () => JSON.stringify([D.clients, [...D.debt], D.rpend, D.racc, D.cols, D.short]), was = is();
  if (drvMark()) { await take(['clients', 'debts', 'rpend', 'racc', 'cols', 'short'].filter(wants)); if (is() !== was) liveRender(); }
}
// Live updates. The tables every database has share one channel; the tables of each later database update get a channel
// of their own, opened only when they loaded: a channel that names a missing table stops all its live updates.
// The channels are opened before the first list is read: what is written while the first page is on its way is heard and marked, and read right after it.
// The answer waited for is «system»: SUBSCRIBED comes before the base has begun to listen. One that comes after its lists were read marks them: something may have been missed.
const LIVE = { bad: new Set(), t: null, r: null, ch: [], up: new Set() };
function subscribe() {
  for (const c of LIVE.ch.splice(0)) try { c.unsubscribe(); } catch (e) { } clearTimeout(LIVE.t); clearTimeout(LIVE.r); LIVE.t = LIVE.r = null; LIVE.bad.clear(); LIVE.up.clear(); const all = [];
  // own: a table the base may not have and the phone cannot know of. Its state is not watched: nothing is said, and the lists are not read again for its sake (the line
  // breaks for all the channels at once, and the others see to that). The others stand and this one is refused three times over: there is no such table, asked no more
  // flag: the sign (HAS) that the base has its tables. It refuses the channel while the others stand: is it because there is no such table? Its list says, and the channel is closed
  const mk = (name, f, own, flag) => {
    let no = 0, asked = false, ok; const lists = new Set(), ch = sb.channel(name); LIVE.ch.push(ch); all.push(new Promise(r => { ok = r; }));
    // (a line of an order, a return or a receipt is deleted only when its document is written again: that one tells. The test keeps it so in the base)
    const on = (t, ...of) => { const ks = withSums(of); for (const k of ks) lists.add(k); return ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, p => { if (p?.eventType === 'DELETE' && /_items$/.test(t)) return; mark(ks); readSoon(); }); }; f(on, ch, lists);
    ch.on('system', {}, m => { if (m?.status && m.status !== 'ok') return; ok?.(); if (LIVE.r) return; const l = [...lists].filter(k => NET.run.has(k) || NET.ok.has(k)); if (l.length) { mark(l); readSoon(); } });
    ch.subscribe(st => {
      if (own) { if (st === 'SUBSCRIBED') no = 0; else { ok(); if (st === 'CHANNEL_ERROR' && !LIVE.bad.size && ++no > 2) ch.unsubscribe(); } return; }
      if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        LIVE.bad.add(name); if (flag && !asked && LIVE.up.size && !LIVE.up.has(name)) { asked = true; take([[...lists][0]]).then(() => { if (HAS[flag] === false) { LIVE.bad.delete(name); ch.unsubscribe(); ok?.(); } }); }
        if (!LIVE.t) LIVE.t = setTimeout(() => { LIVE.t = null; if (LIVE.bad.size) logErr({ message: "Jonli yangilanish 2 daqiqadan ko'p uzilib qoldi", stack: [...LIVE.bad].join(', ') }, 'live'); }, 12e4);
      } else if (st === 'SUBSCRIBED') {
        LIVE.up.add(name); if (!LIVE.bad.delete(name) || LIVE.bad.size) return;
        clearTimeout(LIVE.t); LIVE.t = null; clearTimeout(LIVE.r); LIVE.r = setTimeout(() => { LIVE.r = null; mark(ALL); readSoon(true); }, 1500);   // what changed meanwhile: marked; read is what is looked at
      }
    });
  };
  const fx = HAS.fix !== false ? ['fixes'] : [];   // what was changed in the documents (0032): its loader reads only while a page shows it
  mk('live', (on, ch, lists) => {
    for (const t of ['clients', 'staff']) on(t, t, ...(isBoss() ? ['alog'] : []));   // a taking off brings its reason
    if (S.role === 'driver') on('orders', 'clients', ...(HAS.pin !== false ? ['pins'] : [])); // an order given to a driver brings its shop (and its time for the day) to him at once
    on('visits', 'visits', ...(HAS.kpi !== false ? ['kpi'] : []));
    on('orders', 'orders', 'debts', 'stock', 'rep', ...(HAS.task !== false ? ['kpi', 'sal'] : []), ...(HAS.aging !== false ? ['aging'] : [])); on('order_items', 'orders', 'debts', 'stock', 'rep');
    on('payments', 'debts', 'pays', 'cash', 'rep', 'boxrep', ...(HAS.aging !== false ? ['aging'] : [])); on('handovers', 'hands', 'cash', 'boxrep', ...fx); on('expenses', 'exps', 'rep', 'boxrep', 'pnl', 'sal', ...fx); on('plans', 'plan');
    on('routes', 'routes'); on('closed_months', 'closed'); on('tg_links', 'tg');
    on('receipts', 'receipts', 'stock', 'sup', 'costs', 'rep', 'pnl'); on('receipt_items', 'receipts', 'stock'); on('products', 'products', 'costs');
    if (isBoss()) lists.add('locs'); if (isBoss()) ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'locations' }, p => {
      const r = p.new; if (!r) return;
      // the operator cannot see the link table itself, so a Telegram point is the sign that live sharing may have started
      if (r.source === 'telegram' && S.role === 'operator' && !tgLive(D.tg.get(r.staff_id))) reloadSoon('tg');
      const [a, b] = dayRange(S.f.v.date), t = new Date(r.at); if (t >= new Date(a) && t < new Date(b)) { D.locs.push(r); if (sheet.hidden && (S.view === 'xarita' || S.view === 'tashrif')) render(); }
    });
  });
  // (HAS.x is false only when the database has no such table: a list that had no internet at the start still gets its channel)
  if (HAS.ref !== false) mk('live-ref', on => { for (const t of ['territories', 'client_categories', 'price_types', 'product_prices']) on(t, 'ref'); if (HAS.opt !== false) on('client_opt', 'opt'); }, false, 'ref');
  if (HAS.ret !== false) mk('live-ret', on => {
    on('returns', 'rets', 'debts', 'stock', 'rep', ...(HAS.task !== false ? ['kpi', 'sal'] : []), ...(HAS.aging !== false ? ['aging'] : []), ...(HAS.qb !== false ? ['rpend', 'rstock'] : []), ...(isBoss() ? ['late'] : [])); on('return_items', 'rets', 'stock', ...(HAS.qb !== false ? ['rpend', 'rstock'] : [])); on('reasons', 'reasons');
    if (S.role === 'driver') on('returns', 'clients', ...(HAS.pin !== false ? ['pins'] : [])); // a return given to a driver brings its shop (and its time for the day) into the driver's list (and a week later takes it away)
  }, false, 'ret');
  if (HAS.rreq !== false && S.role !== 'driver') mk('live-rreq', on => on('return_requests', 'rreq'), false, 'rreq');   // an agent's request, and what became of it (0036)
  if (HAS.box !== false && isBoss()) mk('live-box', on => { on('cashboxes', 'boxes', 'boxrep'); on('cash_moves', 'moves', 'boxrep', ...fx); on('expense_categories', 'boxes'); }, false, 'box');
  if (HAS.shop !== false) mk('live-shop', on => { on('shop_requests', 'reqs'); }, false, 'shop');
  if (HAS.iss !== false && isBoss()) mk('live-iss', on => on('cash_issues', 'iss', ...(S.role === 'rahbar' && HAS.oy !== false ? ['sal'] : [])), false, 'iss');   // (a fine is taken from the salary: 0040)
  if (HAS.eq !== false) mk('live-eq', on => on('equipment', 'eq'), false, 'eq');
  if (HAS.promo !== false) mk('live-promo', on => { on('promos', 'promo'); on('grants', 'promo'); }, false, 'promo');
  if (HAS.task !== false) mk('live-task', on => on('tasks', 'tasks', 'kpi'), false, 'task');
  if (HAS.sal !== false && S.role === 'rahbar') mk('live-sal', on => { on('salary_rules', 'sal'); on('salary_adj', 'sal'); }, false, 'sal');
  if (HAS.watch !== false && S.role === 'rahbar') mk('live-watch', on => on('deleted_docs', 'watch'), false, 'watch');
  if (HAS.wk !== false && (isBoss() || S.role === 'supervisor')) mk('live-wk', on => on('week_plans', 'wk'), false, 'wk');   // a saving by someone else
  if (HAS.chain !== false) mk('live-chain', on => on('chains', 'chains'), false, 'chain');   // also when the first loading had no internet
  if (HAS.pin !== false && S.role !== 'agent') mk('live-pin', on => on('stop_times', 'pins'), false, 'pin');
  // the office takes in a van: the goods leave it and go into the stock or the brak (0021); a driver hears his own evenings
  // an assignment reaches the driver (with its shop, its debt and its time for the day), its result the office (0022)
  if (HAS.col !== false && (isBoss() || S.role === 'driver')) mk('live-col', on => on('collections', 'cols', ...(S.role === 'driver' ? ['clients', 'debts', ...(HAS.pin !== false ? ['pins'] : [])] : [])), false, 'col');
  if (HAS.qb !== false && (isBoss() || S.role === 'driver')) mk('live-qb', on => { on('ret_accepts', 'rpend', 'racc', ...(isBoss() ? ['rstock', 'stock', 'rep', 'pnl'] : [])); if (isBoss()) on('ret_accept_items', 'rpend', 'racc', 'rstock', 'stock'); }, false, 'qb');
  // the goods that did not reach a shop (0037): in the car, taken in by the office, written off
  if (HAS.short !== false && (isBoss() || S.role === 'driver')) mk('live-short', on => { on('order_shorts', 'short', ...(isBoss() ? ['stock'] : [])); on('short_docs', 'short', ...(isBoss() ? ['stock', 'iss', 'woffs', 'rep', 'pnl'] : [])); }, false, 'short');
  if (HAS.fix !== false && isBoss()) mk('live-fix', on => on('debt_fixes', 'debts', 'aging', 'sup', 'fixes'), false, 'fix');   // a correction of a debt
  // the same one reaches who names the debt to the shop — its agent, his supervisor (0034): the signal says only which shop, and only that shop's debt is read again
  if (S.role === 'agent' || S.role === 'supervisor') mk('live-ping', (on, ch, lists) => lists.add('debts') && ch.on('postgres_changes', { event: '*', schema: 'public', table: 'debt_pings' }, p => { const c = p.new?.client_id; if (c) { PING.add(c); reloadSoon('ping'); } }), true);
  if (HAS.sup !== false && isBoss()) mk('live-sup', on => { on('suppliers', 'sup'); on('supplier_payments', 'sup', 'spays', 'boxrep', ...fx); on('write_offs', 'woffs', 'stock', 'rep', 'pnl'); on('stock_counts', 'counts', 'stock', 'rep', 'pnl', 'late'); }, false, 'sup');
  return Promise.all(all);
}

/* ---------- start ---------- */
async function makeClient() {
  if (DEV) { const m = await import('./dev/fake.js'), f = await m.createFake(); window.__sb = f; return f; }   // the test mode has a make-believe base inside the browser: only there the tests see it
  if (!CFG.supabaseUrl) throw new Error("Ilova hali bazaga ulanmagan. Sinov rejimida ochish uchun manzil oxiriga ?dev=1 qo'shing.");
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  return createClient(CFG.supabaseUrl, CFG.supabaseKey);
}
async function boot() {
  if (DEV) devBar();
  try { REAL = await makeClient(); } catch (e) { main.innerHTML = `<div class="login"><h1>Ulanib bo'lmadi</h1><p>${esc(e.message)}</p></div>`; return; }
  const { data } = await sb.auth.getSession();
  if (!data.session) return loginView();
  try { await start(data.session.user); } catch (e) { bootFail(e); }
}
// the app could not load (a slow server, no internet): plain words, «try again», and the error goes to «Nazorat»
function bootFail(e) {
  logErr(e, 'kirish');
  if (S.dy) { clearInterval(S.dy); S.dy = null; }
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
// the first page waits for its lists. A busy server may answer in half a minute: it is said that it is the server, and how long — a page that only stands there looks broken, and
// one opened again asks that server for everything anew
function waitView() {
  const t0 = Date.now(); clearInterval(S.tw); main.innerHTML = '<div class="login" role="status" id="wt"><h1>Yuklanmoqda…</h1><p hidden></p><button class="btn" data-a="reload" hidden>Qayta urinish</button></div>';
  S.tw = setInterval(() => {
    const el = $('#wt'); if (!el) { clearInterval(S.tw); return; } const s = Math.floor((Date.now() - t0) / 1000), [, p, b] = el.children; if (s < 10) return; p.hidden = false; b.hidden = s < 90;
    p.textContent = navigator.onLine === false ? `Internet aloqasi yo'q: aloqa qaytishini kutyapmiz (${s} soniya).` : `Server javobini kutyapmiz: ${s} soniya bo'ldi. Server hozir band yoki internet sekin. Sahifani yangilamang: javob kelishi bilan ilova o'zi ochiladi.`;
  }, 1000);
}
async function start(user) {
  S.uid = user.id;
  Object.assign(NET, { on: false, ep: NET.ep + 1, busy: false, lo: NET.n }); clearTimeout(NET.t); NET.t = null; clearTimeout(WR.t); S.wr = S.wyes = S.need = S.next = S.turning = null; S.late = false; main.inert = false; for (const g of ['o', 'h', 'w', 'd']) { clearTimeout(SOON[g]); SOON[g] = null; }
  for (const x of [NET.ok, NET.bad, NET.run, NET.at, NET.err, NET.due, NET.par, NET.when, NET.beg, NET.slow, NET.up, TMP, WAITED, PING]) x.clear(); for (const l of [MO, MORE]) for (const k in l) delete l[k]; clean(); S.gate = null; S.netLate = false; netBar(); waitView();
  const me = await q(sb.from('staff').select('*').eq('user_id', user.id).maybeSingle());
  $('#out').hidden = false; $('#out').onclick = () => A.logout();
  if (!me) return (await q(sb.rpc('has_owner'))) ? gate("Akkauntingiz hali xodimga biriktirilmagan. Rahbarga murojaat qiling.") : claimView();
  if (!me.active) return gate("Akkauntingiz arxivda (o'chirilgan). Rahbarga murojaat qiling.");
  S.me = me; S.role = me.role; Object.assign(HAS, has0(S.role));
  $('#who').textContent = `${me.name} · ${RL[me.role]}`;
  const want = location.hash.slice(1), nap = ms => new Promise(r => setTimeout(r, ms));
  S.view = navOf(S.role).some(([k]) => k === want) ? want : navOf(S.role)[0][0];
  // first the base begins to tell what is written (not longer than a second and a half), then the lists of the first page are read
  await Promise.race([Promise.all([clockSync().catch(() => { }), Promise.race([subscribe(), nap(1500)])]), nap(3000)]);
  S.day = today();
  if (!S.dy) S.dy = setInterval(dayTick, 6e4);
  S.turn = NET.n; const own = ownNeed(); take(pageNeed().filter(k => !own.includes(k)), 1e4, came); await load(...own);   // (the numbers of the menu: the page does not wait for them)
  if (D.settings.company) $('#cname').textContent = D.settings.company;
  if (S.role === 'agent' || S.role === 'driver') track.start();
  // the office's changes to his shops (his usual ones, a new location or phone) and the 7-day end reach a driver this way
  if (S.role === 'driver' && !S.dt) S.dt = setInterval(drvTick, 3e5); S.drvAt = Date.now();
  if (S.role === 'rahbar' && !S.wt) { S.wt = setInterval(watchTick, 6e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) watchTick(); }); }
  NET.on = true; S.shown = S.view; render(); readNow(true); store();   // (readNow: what was marked while they were being read)
  wCheck(true);   // what was sent before the app was closed: did it arrive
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
// filters and marks everything: what is on the screen is read again, not by all the programs in one second.
function dayTick() {
  const now = today(), was = S.day;
  if (document.hidden || !S.me || !was || now === was) return;
  S.day = now; moveDay(was, now); mark(ALL); readSoon(true);   // (what does not come is asked for again: netRetry)
}
const gate = t => { menuClear(); main.innerHTML = `<div class="login"><h1>Kirish cheklangan</h1><p>${esc(t)}</p><button class="btn" data-a="logout">Chiqish</button></div>`; };
function claimView() {
  menuClear();
  main.innerHTML = `<form class="login" id="cf"><h1>Birinchi sozlash</h1><p>Bu tizimga birinchi kirish. Siz <b>rahbar</b> bo'lasiz: barcha ma'lumotni ko'rasiz va xodimlarni qo'shasiz.</p>
    <label class="fld"><span>Ismingiz</span><input id="c_n" required></label><button class="btn pri big" type="submit">Rahbar sifatida boshlash</button></form>`;
  $('#cf').onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { await q(byName('core.js: claimView').rpc('claim_owner', { p_name: $('#c_n').value })); await start({ id: S.uid }); }); };
}

/* ---------- render ---------- */
// the lists as the page on the screen shows them. The program may know more already: they are read again by themselves, and the page waits while something
// is being typed or chosen on it. A button of the page that says to the base «this is what was seen» takes it from here (a window remembers its own: S.was)
const SEEN = {};
// a page whose lists have never come shows no empty tables and no noughts: they are on their way, or they did not come. '' — it can be drawn
// (one that does without them, as before their database update, is drawn, and the bar under the header says what is missing. hrep asks nothing itself: that it «has come» says nothing of the internet)
function blank() {
  const own = [...needOf(S.view), ...(MORE[S.view] || [])].filter(k => k !== 'hrep'), no = ownNeed().filter(k => !NET.ok.has(k)); if (!no.length) return '';
  const way = no.some(k => !NET.bad.has(k) || NET.slow.has(k)), slow = no.filter(k => NET.slow.has(k)); if (!way && no.every(k => SOFT.has(k)) && !(own.length && own.every(k => !NET.ok.has(k)))) return '';
  return `<div class="vh"><h1>${esc((NAV[S.role] || []).find(([k]) => k === S.view)?.[1] || '')}</h1></div><p class="mut" role="status">${!way ? `Yuklanmadi: ${esc(netNames(no))}.` : slow.length ? `Server javobini kutyapmiz: ${esc(netNames(slow))}. Javob kelishi bilan sahifa ochiladi.` : 'Yuklanmoqda…'}</p>`;
}
// a page is drawn by something that has not read for it (its month was changed, it was opened by a button): what is missing is read now
function chase(jump) {
  if (!NET.on || document.hidden) return; const l = pageNeed().filter(k => isOld(k) && !coming(k) && (jump || !NET.bad.has(k))), now = l.filter(k => jump || !NET.ok.has(k) || NET.par.get(k) !== par(k));
  if (now.length) take(now, 1e4, came); if (l.length > now.length) readSoon();
}
function render() {
  S.wkLate = S.netLate = S.late = false; S.turning = null; main.inert = false; const jump = S.shown !== S.view; S.shown = S.view;
  for (const m of S.maps.splice(0)) { try { m.stop(); m.remove(); } catch (e) { } }
  menuRender();
  const v = VIEWS[S.view], no = NET.on ? blank() : ''; S.blank = !!no; Object.assign(SEEN, DV);
  if (no) main.innerHTML = no; else guard(S.view, () => { main.innerHTML = v.html(); v.after?.(); fillPhotos().catch(() => { }); }, true);
  chase(jump); netBar();
}
// on phones a table turns into cards: each cell is labelled with its column's name
new MutationObserver(() => { for (const c of $$('.stack td:not([data-l])')) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } })
  .observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { const k = location.hash.slice(1); S.menu = null; drawerClose(); if (S.role && navOf(S.role).some(([x]) => x === k)) { S.view = k; closeSheet(); if (NET.on) openPage(); } else if (S.role) menuRender(); });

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
const mBadge = k => { const n = k === 'farq' ? issWait().length : k === 'qaytarish' && isBoss() ? D.rreq.filter(x => x.status === 'new').length : 0; return n ? `<span class="cnt bad" title="${k === 'farq' ? "E'tibor kutayotgan farqlar" : "Kutayotgan qaytarish so'rovlari"}">${n}</span>` : ''; };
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
  }).join('') + `<small class="ver">${VER}</small>`;
  rail.hidden = false;
  // the phone's list: single sections first, then the groups with their names
  const all = [...top, ...side], single = all.filter(g => g[2].length === 1).map(g => g[2][0]), multi = all.filter(g => g[2].length > 1);
  $('#dbox').innerHTML = `<div class="dh"><div><b>${esc(D.settings.company || 'Distributsiya')}</b><br><small>${esc(S.me?.name || '')} · ${esc(RL[S.role] || '')}</small></div><button class="x" data-a="mClose" aria-label="Menyuni yopish">×</button></div>
    <div class="dg">${single.map(link).join('')}</div>${multi.map(([, t, items]) => `<div class="dg"><h4>${esc(t)}</h4>${items.map(link).join('')}</div>`).join('')}<small class="ver">${VER}</small>`;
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
async function uploadPhoto(photo, k) {
  const path = `${S.me.id}/${today()}/${newId()}.jpg`;
  const up = await trueKey(k, 'upload photos').storage.from('photos').upload(path, photo.blob, { contentType: 'image/jpeg', upsert: false });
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

/* ---------- the section's own buttons, loaders and fields (base.js) ---------- */
buttons({
  close: () => tryClose(),
  async logout() { track.stop(); if (REAL) await sb.auth.signOut(); location.hash = ''; location.reload(); },
  phLive() { S.ph.live = true; phRender(); },
  phShot: () => phShot().catch(e => toast(errText(e), 1)),
  phRetake() { S.ph.photo = null; S.ph.live = true; if (S.ck) S.ck.path = null; if (S.dl) S.dl.path = null; phRender(); S.ph.onChange?.(); },
  reload() { location.reload(); },
  netGo: (id, b) => { b.disabled = true; netRetry(true).finally(() => { b.disabled = false; }); },
  async xShare() { try { await navigator.share({ files: [S.file.file], title: S.file.file.name }); } catch (e) { if (e.name !== 'AbortError') toast(errText(e), 1); } },
  mOpen: id => { S.menu = S.menu === id ? null : id; menuRender(); $(`[data-a="mOpen"][data-id="${id}"]`)?.focus(); },
  mClose: () => drawerClose(),
});
changing({
  '#k_m': async t => { S.month = t.value; await load(...pageNeed().filter(k => PAR[k] === MONTHLY || /^(pays|hands)$/.test(k))); render(); },   // the month on screen: one for the money, the results and the salary
  '.daf': t => dayShow(t),
});

// for the tests: what is read for whom
const theMap = () => ({ own: ownNeed(), page: pageNeed(), spare: spare(), open: S.need, stale: ALL.filter(isOld) });

export { theMap, wOpen, wCheck, forFile, noFile, wHalf, okDrop, sb, place, logErr, sheet, sbox, isBoss, isRahbar, sName, cName, isMine, cAddr, cDays, terrNames, ptOf, priceOf, priceSure, optMin, optOf, optPick, hasLL, depot, km, distM, radius, parseLoc, ymap, errText, noTbl, q, all, fn, newId, write, wAnswer, wMine, wAgo, wTold, wWhen, wSum, wItems, wWho, wDay, wSome, wSame, wPick, wSaw, wasIn, wFresh, wCell, wCells, noDup, sameN, NOANS, toast, ask, openSheet, closeSheet, redraw, afresh, shHead, busy, simPos, geoErr, geo, track, cam, stamp, toBlob, fillPhotos, lmap, pin, debtOf, staffBy, fmq, fmBytes, isClosed, closedNote, untold, dayBad, dayFld, dayOk, fileSheet, NET, newer, MO, TMP, load, readIn, freshen, renew, isOld, guard, saved, tmpOrder, tmpOf, tmpWait, ready, netDraw, ALL, boot, start, render, SEEN, drawerClose, gpsLine, phRender, uploadPhoto, badQ, qtyOk };
