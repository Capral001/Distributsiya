import CFG from './config.js';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grp = n => String(Math.abs(Math.round(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fm = n => ((+n || 0) < -0.5 ? '−' : '') + grp(n);
const fmi = n => ((+n || 0) < -0.5 ? '-' : '') + grp(n);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s ]/g, '').replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : 0; };
// a money amount typed by hand. Spaces go; a dot or a comma before exactly three digits groups thousands («500.000»,
// «1,500,000» — amounts are kept with at most two decimals, so three digits are never a fraction), one before one or two
// digits is the decimal mark («12.5», «1.500,50»). Anything else («0.500», «1.50.000») is NaN: a typo is refused, not guessed
const amt = v => { const s = String(v ?? '').replace(/\s/g, ''), g = s.match(/^[1-9]\d{0,2}(([.,])\d{3})(\2\d{3})*(([.,])\d{1,2})?$/); if (g) return g[5] === g[2] ? NaN : +s.split(g[2]).join('').replace(',', '.'); return /^\d+([.,]\d{1,2})?$/.test(s) ? +s.replace(',', '.') : NaN; };
const amt0 = v => String(v ?? '').trim() === '' ? 0 : amt(v); // an amount that may be left empty (= 0)
const qn = v => { const s = String(v ?? '').replace(/\s/g, ''); return /^\d+([.,]\d+)?$/.test(s) ? +s.replace(',', '.') : NaN; }; // a counted quantity
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// «today» by Tashkent time (UTC+5, no summer time) and by the server's clock, not the phone's: a phone set to another
// time zone or a few minutes off would otherwise put a payment near midnight on the wrong day
let SKEW = 0; // the server's clock minus the phone's, in ms (set at sign-in by clockSync)
const tkNow = () => new Date(Date.now() + SKEW + 5 * 36e5);
const today = () => { const d = tkNow(); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const tkHm = t => { const d = new Date(new Date(t).getTime() + 5 * 36e5); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const tkDay = t => { const d = new Date(new Date(t).getTime() + 5 * 36e5); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const addDays = (s, n) => ymd(new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n));
const dFull = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '';
const hm = t => { if (!t) return ''; const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const tm = t => t ? dFull(ymd(new Date(t))) + ' ' + hm(t) : '';
const ago = t => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'hozir' : m < 60 ? `${m} daqiqa oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : tm(t); };
const fmDist = d => d == null ? '' : d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`;
const dayRange = d => { const n = new Date(d + 'T00:00:00+05:00'); return [n.toISOString(), new Date(+n + 864e5).toISOString()]; };
const opts = (arr, sel, empty) => (empty != null ? `<option value="">${esc(empty)}</option>` : '') + arr.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

const RL = { rahbar: 'Rahbar', operator: 'Operator', supervisor: 'Supervayzer', agent: 'Agent', driver: 'Dostavshik' };
const VR = ['Buyurtma oldim', 'Buyurtma bermadi', "Do'kon yopiq", 'Qarz undirildi', 'Boshqa'];
// the office keeps these lists in Ma'lumotnomalar; these are used until it has (or before the database update)
const NPR = ['Dostavshikning telefoni ishlamadi', 'Dostavshik rasm ololmadi (kamera ishlamadi)', "Do'kon mollarni o'zi olib ketdi", 'Boshqa'];
// the reason sent: the one picked, or «Boshqa: » and the words typed for it ('' = no reason yet)
const npOf = (s, x) => s === 'Boshqa' ? (x ? 'Boshqa: ' + x : '') : s;
const RSN0 = { visit: VR, cancel: ["Do'kon yopiq", 'Mijoz rad etdi', "Pul yo'q", 'Mahsulot yetmadi', 'Manzil topilmadi', 'Boshqa'], return: ["Muddati o'tgan", 'Shikastlangan', 'Sifatsiz', 'Sotilmadi', "Noto'g'ri mahsulot", 'Boshqa'],
  cash: ['Sanashda xato', "Qaytim noto'g'ri berilgan", "To'lov yozilmagan", 'Xarajat yozilmagan', "Pul yo'qolgan", 'Soxta pul', 'Boshqa'],
  arch_client: ["Do'kon yopildi", "Ko'chib ketdi", 'Takror (ikkinchi karta)', 'Biz bilan ishlamaydi', 'Boshqa'], arch_staff: ['Ishdan ketdi', 'Vaqtincha ishlamaydi', 'Boshqa'] };
const RST = { new: 'Kutilmoqda', done: 'Olindi', cancelled: 'Bekor qilingan' }, RK = { return: 'Qaytarish', exchange: 'Almashtirish' };
const DIST = ['Bektemir', 'Chilonzor', 'Mirobod', "Mirzo Ulug'bek", 'Olmazor', 'Sergeli', 'Shayxontohur', 'Uchtepa', 'Yakkasaroy', 'Yangihayot', 'Yashnobod', 'Yunusobod', 'Toshkent viloyati'];
const DAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], DAYN = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const isoDay = () => (tkNow().getUTCDay() + 6) % 7 + 1; // 1 = Monday ... 7 = Sunday, as the visit days are kept
const daysTxt = a => a.length === 7 ? 'har kuni' : a.map(d => DAYS[d - 1]).join(', ');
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

const DEV = new URLSearchParams(location.search).has('dev');
let sb = null;
const S = { uid: null, me: null, role: null, view: null, pos: null, month: today().slice(0, 7), urls: new Map(), maps: [], ck: null, ph: null, od: null, dl: null, sel: new Set(), onClose: null, dev: { gps: 'near', cam: 'test' },
  f: { v: { date: today(), st: '', q: '' }, c: { q: '', dist: '', map: false, cat: '', ag: '', day: '', loc: '', who: 'mine' }, y: { tab: 'near', who: 'mine', q: '' }, o: { r: 'today', from: today(), to: today(), st: '', ag: '', dr: '', q: '' }, t: { st: 'open', who: '' }, a: { date: today() }, d: { tab: 'act', map: false }, r: { dr: '' }, q: { m: today().slice(0, 7), st: '' } } };
const D = { staff: [], products: [], clients: [], settings: {}, visits: [], locs: [], orders: [], debt: new Map(), lastOrd: new Map(),
  pays: [], exps: [], hands: [], cash: new Map(), stock: new Map(), receipts: [], costs: new Map(), plan: null, prevPlan: null, target: 0, rep: null, routes: [], pins: [], closed: new Set(), arch: null, tg: new Map(),
  terr: [], cats: [], ptypes: [], pp: new Map(), rets: [], reasons: [], boxes: [], ecats: [], boxrep: new Map(), moves: [], pnl: null,
  sups: [], sdebt: new Map(), spays: [], woffs: [], counts: [], tasks: [], tshops: new Map(), kpi: [], sal: [], srules: [], sadj: [], reqs: [], shopTg: new Map(), aging: new Map(), iss: [], equip: [], s30: null,
  promos: [], grants: [], watch: null, chains: [], copt: new Map(), wk: [], alog: [], rpend: [], racc: [], rstock: new Map(), cols: [] };
// which database updates have been run (their tables loaded): set by the loaders
const HAS = {};
// the app's version, the same as CACHE in sw.js: it goes with every error the phone sends
const VER = 'dist-v31';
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
const NOREP = { sales: 0, n: 0, gross: null, exp: null, days: {}, prod: {}, ag: {}, ap: {}, pay: { cash: 0, transfer: 0, click: 0 }, paydays: {}, ret: 0, retn: 0, ret_ag: {} };
const rsn = k => { const l = D.reasons.filter(r => r.kind === k && r.active).map(r => r.name); return l.length ? l : RSN0[k]; };
D.rep = NOREP;
const M = { staff: new Map(), clients: new Map(), products: new Map(), cats: new Map(), chains: new Map(), alog: new Map() };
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
  const was = today(); SKEW = +data - (t0 + t1) / 2; const now = today();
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

/* a shop's photos from outside and from inside, 1 to 3 of each, taken on the spot (stage 18). The office, the shop's agent
   and supervisor and the driver who sees the shop see them; the agent adds to his own shop, only the office removes one.
   S.shp = { cid, isNew (an agent's new shop: kept on the phone until «Saqlash»), list (saved ones; null while loading,
   false on an older base), add: { out: [], in: [] } (the new shop's shots), live ('out' | 'in' while the camera is open), can, big } */
const SHP_SIDE = { out: 'Tashqaridan', in: 'Ichkaridan' }, SHP_MAX = 3;
const SHP_OLD = /shop_photos[^\n]*(does not exist|schema cache)|42P01|PGRST205|bazani yangilash/i;   // a database before this stage: no shop photos yet
const shpPath = cid => `${S.me.id}/shop/${cid}/${newId()}.jpg`;
function shpOpen(cid, isNew, can) {
  S.shp = { cid, isNew, list: isNew ? [] : null, add: { out: [], in: [] }, live: null, vid: null, can, big: null, saving: false };
  S.onClose = () => { cam.close(); for (const a of Object.values(S.shp?.add || {})) a.forEach(x => URL.revokeObjectURL(x.url)); S.shp = null; };
  shpRender(); if (!isNew) shpLoad(cid);
}
// wrote: a photo has just been written or taken off: if the list does not come, it stays as this window knows it
async function shpLoad(cid, wrote) {
  const st = S.shp; if (!st || st.cid !== cid) return;
  try { st.list = await q(sb.from('shop_photos').select('id, side, path, created_at').eq('client_id', cid).order('created_at').order('id')); }
  catch (e) {
    if (SHP_OLD.test(e.message)) st.list = false;
    else if (Array.isArray(st.list)) { if (wrote) toast("Bazaga yozildi, takrorlash shart emas. Rasmlar ro'yxati hali yangilanmadi: aloqa qaytgach kartochkani qayta oching.", 0, 9e3); }
    else { toast(errText(e), 1); st.list = false; st.miss = true; }
  }
  if (S.shp === st) shpRender();
}
function shpRender() {
  const st = S.shp, el = $('#c_ph'); if (!st || !el) return;
  if (st.list === null) { el.innerHTML = '<p class="mut" style="margin:0">Rasmlar yuklanmoqda…</p>'; return; }
  if (st.list === false) { el.innerHTML = st.miss ? '<p class="mut" style="margin:0">Rasmlar yuklanmadi: internet qaytgach kartochkani qayta oching.</p>' : ''; return; }
  const big = !st.isNew && st.big && st.list.find(x => x.id === st.big);
  const side = s => {
    const have = st.isNew ? st.add[s] : st.list.filter(x => x.side === s);
    const th = have.map((x, i) => `<div class="spt">${st.isNew ? `<img src="${esc(x.url)}" alt="${SHP_SIDE[s]} rasm">${st.saving ? '' : `<button class="btn sm" data-a="shpDrop" data-id="${s}:${i}">Olib tashlash</button>`}`
      : `<button class="thumbb" data-a="shpBig" data-id="${esc(x.id)}" aria-label="Kattalashtirish"><img class="thumb" data-ph="${esc(x.path)}" alt="${SHP_SIDE[s]} rasm"></button>${isBoss() ? `<button class="btn sm" data-a="shpDel" data-id="${esc(x.id)}">O'chirish</button>` : ''}`}</div>`).join('');
    const more = st.can && !st.saving && !st.live && have.length < SHP_MAX;
    return `<div class="fld"><span>${SHP_SIDE[s]}${st.isNew ? ' <b class="red">*</b>' : ''} <small class="mut">${have.length} / ${SHP_MAX}</small></span>
      <div class="spr">${th}${more ? `<button class="btn" data-a="shpLive" data-id="${s}">+ Rasm</button>` : ''}${!th && !more && st.live !== s ? '<span class="mut">Rasm yo\'q</span>' : ''}</div>
      ${st.live === s ? `<div class="cam"><video id="shp_v" playsinline muted></video></div><div class="tools"><button class="btn pri" data-a="shpShot">Rasmga olish</button><button class="btn" data-a="shpStop">Bekor</button></div>` : ''}</div>`;
  };
  el.innerHTML = `${big ? `<button class="thumbb" data-a="shpBig" data-id="" aria-label="Kichraytirish"><img class="bigimg" data-ph="${esc(big.path)}" alt="Do'kon rasmi"></button>` : ''}${side('out')}${side('in')}`;
  // the camera is opened once and its picture kept when the box is drawn again (a list that arrived, another photo saved)
  if (st.live) {
    const ph = $('#shp_v');
    if (st.vid) ph.replaceWith(st.vid);
    else { st.vid = ph; cam.open(ph).catch(e => { if (S.shp !== st || st.vid !== ph) return; cam.close(); st.live = null; st.vid = null; shpRender(); toast(e.message, 1); }); }
  }
  fillPhotos();
}
async function shpShot() {
  const st = S.shp, v = $('#shp_v'); if (!st?.live || !v || !v.videoWidth) return toast('Kamera hali tayyor emas', 1);
  const s = st.live, name = st.isNew ? ($('#c_name')?.value.trim() || "Yangi do'kon") : cName(st.cid), loc = $('#c_loc')?.value.trim();
  // about 80 KB a photo: the free plan keeps 1 GB of photos for all shops and deliveries
  const blob = await toBlob(stamp(v, v.videoWidth, v.videoHeight, [`${name} · ${tm(Date.now())}`, `${S.me.name} · ${SHP_SIDE[s].toLowerCase()}${loc ? ' · ' + loc : ''}`], 960), 0.72);
  cam.close(); st.live = null; st.vid = null;
  if (st.isNew) { st.add[s].push({ blob, url: URL.createObjectURL(blob), path: null }); shpRender(); return; }
  // a shop that is saved already gets the photo at once (no other photo is taken meanwhile)
  st.saving = true; shpRender(); let ok = false;
  try {
    const path = shpPath(st.cid), up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (up.error) throw new Error('Rasm yuklanmadi: ' + errText(up.error));
    const row = { id: newId(), client_id: st.cid, side: s, path };
    await q(sb.from('shop_photos').insert(row)); ok = true; toast('Rasm saqlandi'); if (Array.isArray(st.list)) st.list = [...st.list, row];
  } finally { st.saving = false; await shpLoad(st.cid, ok); }
}
// an agent's new shop: the photos go to the store first, then the shop and its photos are saved together (or nothing is)
async function shpNew(row) {
  const st = S.shp, miss = [];
  if (!row.category_id) miss.push('toifasi');
  if (!row.trade_kind) miss.push('savdo turi');
  if (!row.contact) miss.push('sotuvchi ismi');
  if ((row.phone || '').replace(/\D/g, '').length < 9) miss.push('telefon');
  if (!row.district) miss.push('hudud');
  if (!row.address) miss.push('manzil');
  if (row.lat == null || row.lng == null) miss.push('joylashuv («Hozirgi joyim»)');
  if (!st.add.out.length) miss.push('tashqaridan rasm');
  if (!st.add.in.length) miss.push('ichkaridan rasm');
  if (miss.length) return toast('Yetishmaydi: ' + miss.join(', '), 1);
  // while it is sent, the photos are not changed: what is on the screen is what is saved
  cam.close(); st.live = null; st.vid = null; st.saving = true; shpRender();
  try {
    const cid = nid(), shots = [...st.add.out.map(x => ['out', x]), ...st.add.in.map(x => ['in', x])];
    for (const [, x] of shots) {
      if (x.path) continue;   // sent before the connection broke
      const path = shpPath(cid), up = await sb.storage.from('photos').upload(path, x.blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw new Error('Rasm yuklanmadi: ' + errText(up.error));
      x.path = path;
    }
    await q(sb.rpc('shop_new', { p: { ...row, id: cid, photos: shots.map(([side, x]) => ({ side, path: x.path })) } }));
  } finally { if (S.shp === st) { st.saving = false; shpRender(); } }
  closeSheet(); toast("Saqlandi. Ofis do'konni tekshirib tasdiqlaydi; buyurtma yozaverishingiz mumkin"); await saved('clients'); render();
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
    <div class="chip"><div><b>${esc(c.name)}</b><small>${esc(cAddr(c))}</small></div><button class="btn sm" data-a="ckPick" data-id="">O'zgartirish</button></div>
    <div id="ck_gps"></div>
    <div class="fld"><span>Rasm — faqat kamerada shu zahoti</span><div class="cam" id="ph_cam"></div></div>
    <label class="fld"><span>Natija</span><select id="ck_res">${opts(rsn('visit').map(x => [x, x]), k.res || rsn('visit')[0])}</select></label>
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
  el.innerHTML = list.length ? list.map(([c, dd]) => `<button data-a="ckPick" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><small>${esc(cAddr(c) || '—')}</small></span><span class="dist ${dd <= radius() + 20 ? 'grn' : 'mut'}">${dd < Infinity ? fmDist(dd) : hasLL(c) ? '' : 'joylashuvsiz'}</span></button>`).join('')
    : '<p class="empty">Do\'kon topilmadi</p>';
}
async function ckSave(btn) {
  const k = S.ck, c = M.clients.get(k.cid), g = gpsEval(c, k), ph = S.ph?.photo;
  if (!g.ok) return toast(g.t, 1); if (!ph) return toast('Rasm oling', 1);
  await busy(btn, async () => {
    if (!k.path) k.path = await uploadPhoto(ph); // kept, so a retry after a network error does not upload twice
    await q(sb.from('visits').insert({ client_id: c.id, kind: 'visit', result: $('#ck_res').value, note: $('#ck_note').value.trim() || null, lat: k.pos.lat, lng: k.pos.lng, accuracy: Math.round(k.pos.acc), photo: k.path, phash: ph.bits }));
    closeSheet(); toast(`Tashrif saqlandi: ${c.name}`); await saved('visits'); render();
  });
}

/* ---------- orders ---------- */
const ST = { new: 'Yangi', confirmed: 'Tasdiqlangan', onway: "Yo'lda", delivered: 'Yetkazildi', cancelled: 'Bekor qilingan' };
const ACTIVE = ['new', 'confirmed', 'onway'];
const badge = s => `<span class="bdg b-${esc(s)}">${esc(ST[s] || s)}</span>`;
const pShort = id => M.products.get(id)?.short || M.products.get(id)?.name || '—';
const itemsOf = o => o?.order_items || [];
const itemsLine = o => itemsOf(o).map(i => +i.qty ? `${pShort(i.product_id)} × ${fm(i.qty)}${+i.bonus ? ` + ${fm(i.bonus)} bonus` : ''}` : `${pShort(i.product_id)} × ${fm(i.bonus)} bonus`).join(', ');
const mMark = o => o?.manual ? ' <span class="bdg warn" title="Chegirma yoki bonus ruxsat bilan berilgan">Ruxsat bilan</span>' : '';
const debtOf = cid => D.debt.get(cid) || 0;
const telA = p => p ? `<a href="tel:${esc(String(p).replace(/[^\d+]/g, ''))}">${esc(p)}</a>` : '';
const navLinks = c => hasLL(c) ? `<a href="${esc(`https://yandex.uz/maps/?rtext=~${c.lat},${c.lng}&rtt=auto`)}" target="_blank" rel="noopener">Yo'l: Yandex</a><a href="${esc(`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`)}" target="_blank" rel="noopener">Google</a>` : '<span class="mut">Joylashuvi kiritilmagan</span>';
const staffBy = r => D.staff.filter(s => s.role === r && s.active);
function setRange(r) {
  const t = today(), f = S.f.o; f.r = r;
  if (r === 'today') f.from = f.to = t;
  else if (r === 'yest') f.from = f.to = addDays(t, -1);
  else if (r === 'week') { f.from = addDays(t, -((tkNow().getUTCDay() + 6) % 7)); f.to = t; }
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
const oCard = (o, acts = '', n = null) => { const c = M.clients.get(o.client_id), dv = debtOf(o.client_id); return `<div class="card" ${acts ? 'style="cursor:default"' : `data-a="oOpen" data-id="${esc(o.id)}"`}><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : "Marshrutga kirmagan"}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span><span>${badge(o.status)}${o.nophoto_reason ? ' <span class="bdg warn">Rasmsiz</span>' : ''}</span></div>
  ${o.tmp ? '<div class="m"><span class="bdg ok">Yozildi</span> ro\'yxat hali yangilanmagan</div>' : ''}<div class="m">${[esc(cAddr(c)), esc(o.no || '')].filter(Boolean).join(' · ')}</div>${acts && c?.phone ? `<div class="m">Tel: ${telA(c.phone)}${c.contact ? ' · ' + esc(c.contact) : ''}</div>` : ''}
  <div class="m">${esc(itemsLine(o))}${mMark(o)}</div>${o.note ? `<div class="m">Izoh: ${esc(o.note)}</div>` : ''}${acts ? `<div class="links" style="margin-top:6px">${navLinks(c)}</div>` : ''}
  <div class="s"><b>${fm(o.total)} so'm</b>${dv > 0.5 ? `<small class="red">Qarz: ${fm(dv)}</small>` : o.driver_id && !acts ? `<small>${esc(sName(o.driver_id))}</small>` : ''}</div>${acts}</div>`; };

VIEWS.buyurtma = {
  html() {
    if (S.role === 'agent') {
      const l = D.orders.filter(o => o.agent_id === S.me.id && o.date === S.f.a.date), act = l.filter(o => o.status !== 'cancelled');
      return `<div class="vh"><h1>Buyurtmalarim</h1></div>${reqsHtml()}<button class="btn pri big" data-a="oNew">+ Yangi buyurtma</button>
        <div class="tools"><label class="fld"><span>Sana</span><input type="date" id="a_date" value="${esc(S.f.a.date)}"></label></div>
        <p class="sumline"><span>Buyurtmalar: <b>${act.length}</b></span><span>Summa: <b>${fm(sum(act, o => o.total))}</b> so'm</span><span>Yetkazildi: <b>${act.filter(o => o.status === 'delivered').length}</b></span></p>
        ${l.length ? `<div class="cards">${l.map(o => oCard(o)).join('')}</div>` : `<p class="empty">${S.f.a.date === today() ? 'Bugun' : 'Bu kunda'} buyurtma yo'q</p>`}`;
    }
    const f = S.f.o, l = ordersF(), act = l.filter(o => o.status !== 'cancelled'), shown = l.slice(0, 400);
    const sv = S.role === 'supervisor';
    return `<div class="vh"><h1>Buyurtmalar</h1>${sv ? '' : '<button class="btn pri" data-a="oNew">+ Yangi buyurtma</button>'}</div>${sv ? '' : reqsHtml() + lowStock()}
      <div class="tools${f.open ? '' : ' folded'}"><div class="seg" role="group" aria-label="Davr">${[['today', 'Bugun'], ['yest', 'Kecha'], ['week', 'Shu hafta'], ['month', 'Shu oy']].map(([k, t]) => `<button data-a="oRange" data-id="${k}" class="${f.r === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <button class="btn ftog" data-a="oFold" aria-expanded="${f.open ? 'true' : 'false'}">${f.open ? 'Filtrlarni yopish' : 'Filtrlar'}${[!f.r, f.st, f.ag, f.dr].filter(Boolean).length ? ` · ${[!f.r, f.st, f.ag, f.dr].filter(Boolean).length}` : ''}</button>
      <label class="fld fold"><span>Dan</span><input type="date" id="o_from" value="${esc(f.from)}"></label><label class="fld fold"><span>Gacha</span><input type="date" id="o_to" value="${esc(f.to)}"></label>
      <label class="fld fold"><span>Holat</span><select id="o_fst">${opts([['active', 'Jarayonda (yakunlanmagan)'], ...Object.entries(ST)], f.st, 'Barchasi')}</select></label>
      <label class="fld fold"><span>Agent</span><select id="o_fag">${opts([...(sv ? [] : [['-', 'Agentsiz']]), ...staffBy('agent').filter(s => !sv || s.supervisor_id === S.me.id).map(s => [s.id, s.name])], f.ag, 'Barchasi')}</select></label>
      <label class="fld fold"><span>Dostavshik</span><select id="o_fdr">${opts([['-', 'Biriktirilmagan'], ...staffBy('driver').map(s => [s.id, s.name])], f.dr, 'Barchasi')}</select></label>
      <input type="search" id="o_q" value="${esc(f.q)}" placeholder="Mijoz, telefon yoki №" aria-label="Qidirish"><button class="btn" data-a="oMap">${f.map ? "Ro'yxat" : 'Xaritada'}</button></div>
      ${S.sel.size ? `<div class="bulk"><b>Tanlandi: ${S.sel.size}</b><select id="bk_dr" aria-label="Dostavshik">${opts(staffBy('driver').map(s => [s.id, s.name]), '', 'Dostavshikni tanlang')}</select><button class="btn sm pri" data-a="oAssign">Biriktirish va tasdiqlash</button><button class="btn sm" data-a="oSelClear">Bekor</button></div>` : ''}
      <p class="sumline"><span>Buyurtmalar: <b>${l.length}</b></span><span>Summa: <b>${fm(sum(act, o => o.total))}</b> so'm</span><span>Yetkazilgan: <b>${fm(sum(act.filter(o => o.status === 'delivered'), o => o.total))}</b></span><span>Yangi: <b>${l.filter(o => o.status === 'new').length}</b></span></p>
      ${f.map ? oMapHtml(l) : l.length ? `<table class="stack"><thead><tr><th>${sv ? '' : `<input type="checkbox" data-a="oSelAll" aria-label="Hammasini tanlash"${shown.every(o => S.sel.has(o.id)) ? ' checked' : ''}>`}</th><th>№</th><th>Sana</th><th>Mijoz</th><th>Agent</th><th>Dostavshik</th><th class="n">Summa</th><th>Holat</th></tr></thead><tbody>
      ${shown.map(o => `<tr class="click" data-a="oOpen" data-id="${esc(o.id)}"><td>${ACTIVE.includes(o.status) && !sv ? `<input type="checkbox" data-a="oSel" data-id="${esc(o.id)}" aria-label="Tanlash"${S.sel.has(o.id) ? ' checked' : ''}>` : ''}</td><td>${esc(o.no)}</td><td>${dFull(o.date)}</td><td><b>${esc(cName(o.client_id))}</b><br><small>${esc(itemsLine(o))}</small>${mMark(o)}</td><td>${o.agent_id ? esc(sName(o.agent_id)) : '<span class="mut">Ofis</span>'}</td><td>${o.driver_id ? esc(sName(o.driver_id)) : '<span class="mut">—</span>'}</td><td class="n">${fm(o.total)}</td><td>${badge(o.status)}${o.tmp ? '<br><small>Yozildi, ro\'yxat hali yangilanmagan</small>' : ''}${o.nophoto_reason ? ' <span class="bdg warn">Rasmsiz</span>' : ''}</td></tr>`).join('')}</tbody></table>${l.length > 400 ? '<p class="mut">Birinchi 400 tasi ko\'rsatildi: davrni toraytiring.</p>' : ''}`
      : '<p class="empty">Tanlangan davrda buyurtma yo\'q</p>'}`;
  },
  after() {
    if (S.role === 'agent' || !S.f.o.map) return;
    const l = ordersF().filter(o => hasLL(M.clients.get(o.client_id) || {})), m = lmap('o_map', l.map(o => { const c = M.clients.get(o.client_id); return [+c.lat, +c.lng]; })); if (!m) return;
    const r = L.canvas({ padding: .3 }), col = { new: '#e8a400', confirmed: '#1d2bd8', onway: '#7a3ff2', delivered: '#18a058', cancelled: '#8a8f98' };
    for (const o of l) { const c = M.clients.get(o.client_id);
      L.circleMarker([+c.lat, +c.lng], { renderer: r, radius: 7, color: '#fff', weight: 1.5, fillColor: col[o.status] || '#1d2bd8', fillOpacity: 1 })
        .bindPopup(`<b>${esc(c.name)}</b><br>№ ${esc(o.no)} · ${esc(ST[o.status])} · ${fm(o.total)} so'm${o.agent_id ? '<br>Agent: ' + esc(sName(o.agent_id)) : ''}${o.driver_id ? '<br>Dostavshik: ' + esc(sName(o.driver_id)) : ''}`).addTo(m); }
  },
};
// the orders of the list on a map, coloured by status
function oMapHtml(l) {
  const no = l.filter(o => !hasLL(M.clients.get(o.client_id) || {})).length;
  return `<div id="o_map" class="lmap"></div><p class="mut" style="font-size:13px"><span style="color:#e8a400">●</span> Yangi · <span style="color:#1d2bd8">●</span> Tasdiqlangan · <span style="color:#7a3ff2">●</span> Yo'lda · <span style="color:#18a058">●</span> Yetkazildi · <span style="color:#8a8f98">●</span> Bekor qilingan${no ? ` · joylashuvi yo'q do'konlar: ${no} ta buyurtma` : ''}</p>`;
}

VIEWS.yetkazish = {
  html() {
    const act = S.f.d.tab === 'act', me = S.me.id, t0 = new Date(dayRange(today())[0]), r = routeOf(me);
    const l = act ? pendingOf(me).sort((a, b) => (stopNo(me, a.client_id) ?? 1e4) - (stopNo(me, b.client_id) ?? 1e4) || String(M.clients.get(a.client_id)?.district || '').localeCompare(M.clients.get(b.client_id)?.district || '') || a.date.localeCompare(b.date))
      : D.orders.filter(o => o.driver_id === me && o.status === 'delivered' && new Date(o.delivered_at) >= t0);
    const goods = {}; for (const o of l) for (const i of itemsOf(o)) goods[i.product_id] = (goods[i.product_id] || 0) + +i.qty + +(i.bonus || 0);
    // the goods to take back are stops of the same route: at one shop, the order and the return come one after the other
    const rl = act ? retsOf(me) : [], cl = act ? colsOf(me) : [], sn = id => stopNo(me, id) ?? 1e4;
    const jobs = [...l.map((x, i) => ({ k: 'o', x, i })), ...rl.map((x, i) => ({ k: 'r', x, i: 1e5 + i })), ...cl.map((x, i) => ({ k: 'c', x, i: 2e5 + i }))];
    if (act) jobs.sort((a, b) => sn(a.x.client_id) - sn(b.x.client_id) || a.i - b.i);
    return `<div class="vh"><h1>Yetkazish</h1></div><div class="tools"><div class="seg" role="group"><button data-a="dTab" data-id="act" class="${act ? 'on' : ''}">Yetkazilishi kerak</button><button data-a="dTab" data-id="done" class="${act ? '' : 'on'}">Bugun yetkazilgan</button></div></div>
      <p class="sumline"><span>Buyurtmalar: <b>${l.length}</b></span><span>Summa: <b>${fm(sum(l, o => o.total))}</b> so'm</span>${act ? `<span>Mahsulot: <b>${esc(Object.entries(goods).map(([p, n]) => pShort(p) + ' × ' + fm(n)).join(', ') || '—')}</b></span>` : ''}${rl.length ? `<span>Qaytarib olish: <b>${rl.length}</b></span>` : ''}${cl.length ? `<span>Qarz yig'ish: <b>${cl.length}</b> · ${fm(sum(cl, x => x.amount))} so'm</span>` : ''}</p>
      ${act && jobs.length ? routeHtml(me, true) : ''}
      ${jobs.length ? `<div class="cards" style="margin-top:14px">${jobs.map(({ k, x: o }) => k === 'c' ? drvColCard(o, r ? stopNo(me, o.client_id) || 0 : null) : k === 'r' ? drvRetCard(o, r ? stopNo(me, o.client_id) || 0 : null)
        : oCard(o, act ? `${pinLine(o.client_id)}<div class="acts">${o.status === 'confirmed' ? `<button class="btn" data-a="oOnway" data-id="${esc(o.id)}">Yo'lga chiqdim</button>` : ''}<button class="btn pri" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi</button></div>` : '', act && r ? stopNo(me, o.client_id) || 0 : null)).join('')}</div>`
      : `<p class="empty">${act ? "Sizga biriktirilgan faol buyurtma yoki qaytarish yo'q" : "Bugun hali yetkazilmagan"}</p>`}${drvCar(me)}`;
  },
  after() { if (S.f.d.tab === 'act' && S.f.d.map) routeMap(S.me.id); },
};

/* ---------- routes: the order a driver visits today's shops in ---------- */
const pendingOf = did => D.orders.filter(o => o.driver_id === did && (o.status === 'confirmed' || o.status === 'onway'));
// the goods a driver is to take back (a return or an exchange), the shops he is to collect an old debt from today
// (0022; one given for a later day waits for its day), and every shop he has a job at
const retsOf = did => D.rets.filter(x => x.driver_id === did && x.status === 'new');
const colsOf = did => (D.cols || []).filter(x => x.driver_id === did && x.status === 'open' && x.date <= today());
const jobCids = did => [...new Set([...pendingOf(did).map(o => o.client_id), ...retsOf(did).map(x => x.client_id), ...colsOf(did).map(x => x.client_id)])];
// the office's time for a shop today: «… gacha» goes first (0), «… dan keyin» last (2), the rest between (1)
const pinOf = cid => D.pins.find(p => p.client_id === cid && p.date === today());
const pinTxt = p => p ? `${String(p.at).slice(0, 5)} ${p.mode === 'after' ? 'dan keyin' : 'gacha'}` : '';
const pinGrp = cid => ({ before: 0, after: 2 })[pinOf(cid)?.mode] ?? 1;
// two stops can change places by hand when neither has a time, or both have the same one
const pinSame = (a, b) => pinGrp(a) === pinGrp(b) && (pinGrp(a) === 1 || String(pinOf(a)?.at) === String(pinOf(b)?.at));
const pinLine = cid => { const p = pinOf(cid); return p ? `<div class="m"><span class="bdg warn">${esc(pinTxt(p))}</span>${p.note ? ' ' + esc(p.note) : ''}</div>` : ''; };
const jobsTxt = s => [...s.orders.map(o => o.no), ...s.rets.map(x => (x.kind === 'exchange' ? 'Almashtirish ' : 'Qaytarish ') + x.no), ...(s.cols || []).map(x => "Qarz yig'ish " + fm(x.amount))].join(', ');
const drvRetCard = (x, n) => { const c = M.clients.get(x.client_id); return `<div class="card" style="cursor:default"><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : 'Marshrutga kirmagan'}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span><span class="bdg warn">${x.kind === 'exchange' ? 'Almashtirish' : 'Qaytarish'}</span></div>
  <div class="m">${esc(cAddr(c))} · ${esc(x.no)}</div>${c?.phone ? `<div class="m">Tel: ${telA(c.phone)}${c.contact ? ' · ' + esc(c.contact) : ''}</div>` : ''}
  <div class="m">${esc(rItems(x))}${x.reason ? ' · ' + esc(x.reason) : ''}</div>${x.note ? `<div class="m">Izoh: ${esc(x.note)}</div>` : ''}<div class="links" style="margin-top:6px">${navLinks(c)}</div>
  ${pinLine(x.client_id)}<div class="acts"><button class="btn pri" data-a="rtOpen" data-id="${esc(x.id)}">Mollarni olish</button></div></div>`; };
/* ---------- cash collection (0022): the office gives a driver shops to collect an old debt from; at the shop he writes
   the cash he took (a cash payment of the shop, in his hands until handed in) or why he could not ---------- */
const capDebt = (a, d) => a > d && a <= Math.round(d) ? d : a;
const COL_WHY = ["Do'kon yopiq", "Pul yo'q", 'Summaga rozi emas', "Mas'ul yo'q", 'Boshqa sabab'];
const colOpenOf = cid => HAS.col ? D.cols.find(x => x.client_id === cid && x.status === 'open') : null;
// the stop card: the sum asked for, the shop's debt now, the person in charge there (a branch has its own)
const drvColCard = (x, n) => { const c = M.clients.get(x.client_id), d = debtOf(x.client_id), o = pendingOf(x.driver_id).some(y => y.client_id === x.client_id);
  return `<div class="card" style="cursor:default"><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : 'Marshrutga kirmagan'}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span><span class="bdg warn">${o ? 'Yetkazish + qarz' : "Qarz yig'ish"}</span></div>
  <div class="m">${esc(cAddr(c))}</div>${c?.contact || c?.phone ? `<div class="m">Mas'ul: ${esc(c.contact || '—')}${c.phone ? ' · ' + telA(c.phone) : ''}</div>` : ''}
  <div class="m">Yig'ish: <b>${fm(x.amount)}</b> so'm · hozirgi qarzi: <b class="red">${fm(d)}</b> so'm${x.date < today() ? ` · <span class="red">${dFull(x.date)} uchun edi</span>` : ''}</div>${x.note ? `<div class="m">Ofis: ${esc(x.note)}</div>` : ''}
  <div class="links" style="margin-top:6px">${navLinks(c)}</div>${pinLine(x.client_id)}<div class="acts"><button class="btn pri" data-a="colOpen" data-id="${esc(x.id)}">Qarz yig'ish</button></div></div>`; };
function colSheet(id) {
  const x = D.cols.find(y => y.id === id); if (!x || x.status !== 'open') { closeSheet(); render(); return toast('Bu topshiriq yopilgan yoki bekor qilingan', 1); }
  const c = M.clients.get(x.client_id), d = debtOf(x.client_id), v = Math.max(0, Math.min(+x.amount, d));
  openSheet(`${shHead("Qarz yig'ish · " + (c?.name || ''))}<div class="sh-b">
    <section class="kpis"><div class="kpi"><span>Topshirilgan</span><b>${fm(x.amount)}</b><small>so'm</small></div><div class="kpi"><span>Hozirgi qarzi</span><b class="red">${fm(d)}</b><small>so'm</small></div></section>
    ${c?.contact || c?.phone ? `<p style="margin:0">Mas'ul: <b>${esc(c.contact || '—')}</b>${c.phone ? ' · ' + telA(c.phone) : ''}</p>` : ''}${x.note ? `<p class="note" style="margin:0">Ofis: ${esc(x.note)}</p>` : ''}
    <label class="fld"><span>Olingan naqd pul, so'm</span><input id="cl_amt" inputmode="numeric" autocomplete="off" value="${v > 0.5 ? fmi(v) : ''}"></label>
    <p class="mut" style="margin:0;font-size:13px">Faqat naqd pul. Do'kon topshirilgandan ko'p bersa — qarzigacha olsa bo'ladi; kam bersa — borini yozing, qolgani qarz bo'lib qoladi. Pul qo'lingizda hisoblanadi: kechqurun kassaga topshirasiz.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="colNo" data-id="${esc(id)}">Ololmadim</button><button class="btn pri" data-a="colGot" data-id="${esc(id)}">Oldim</button></div>`);
}
function colFailSheet(id) {
  const x = D.cols.find(y => y.id === id); if (!x || x.status !== 'open') return colSheet(id);
  openSheet(`${shHead('Ololmadim · ' + cName(x.client_id))}<div class="sh-b">
    <label class="fld"><span>Nega?</span><select id="cl_why">${opts(COL_WHY.map(w => [w, w]), COL_WHY[0])}</select></label>
    <label class="fld"><span>Izoh</span><input id="cl_note" maxlength="190" autocomplete="off" placeholder="Masalan: ertaga 17:00 dan keyin keling"></label>
    <p class="mut" style="margin:0;font-size:13px">Topshiriq ofisga qaytadi: ofis qaytadan beradi yoki bekor qiladi. Do'kon qarzi o'zgarmaydi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="colOpen" data-id="${esc(id)}">Orqaga</button><button class="btn danger" data-a="colFail" data-id="${esc(id)}">Saqlash</button></div>`);
}
// where the phone is: the tracker's last point when fresh and fine, else asked once (up to 15 s); none is all right
// (the report then says «joylashuvsiz»)
async function colPos(cid) { if (DEV && S.dev.gps !== 'real') return simPos(cid);   // the test mode: by the shop being collected from
  const p = S.pos; if (p && Date.now() - p.at < 120e3 && p.acc <= 50) return p; try { return await hereOnce(); } catch (e) { return null; } }
const colLL = p => p ? { lat: +p.lat, lng: +p.lng, acc: Math.round(+p.acc) } : {};
// the office cancelled it, or the shop's card changed, meanwhile: the sheet closes and the list comes again
async function colSend(name, p) {
  try { return await rpcOnce(name, p); }
  catch (e) { if (/yopilgan|berilmagan|kartasi o'zgargan/.test(e?.message || '')) { closeSheet(); await load('cols', 'debts').catch(() => { }); render(); } throw e; }
}
async function colGot(id, btn) {
  const x = D.cols.find(y => y.id === id); if (!x) return;
  const d = debtOf(x.client_id), v = amt($('#cl_amt')?.value);
  if (Number.isNaN(v)) return toast("Summani to'g'ri yozing, masalan: 1 500 000", 1);
  const a = capDebt(Math.round(v * 100) / 100, d);
  if (!(a > 0)) return toast('Olingan summani kiriting', 1);
  if (a > d + 0.005) return toast(`Do'konning qarzi ${fm(d)} so'm: undan ko'p olib bo'lmaydi`, 1);
  await busy(btn, async () => {
    if (a < +x.amount - 0.5 && !(await ask(`Topshirilgan ${fm(x.amount)} so'm, olindi ${fm(a)} so'm. Qolgan ${fm(d - a)} so'm qarz bo'lib qoladi. Shunday yozilsinmi?`))) return;
    const p = await colPos(x.client_id);
    await colSend('col_collect', { id, amount: a, ...colLL(p) });
    closeSheet(); toast(`${fm(a)} so'm yozildi: pul qo'lingizda (Kassam)`); await saved('cols', 'debts', 'pays', 'cash', 'clients'); render();
  });
}
async function colFail(id, btn) {
  const why = $('#cl_why')?.value, note = ($('#cl_note')?.value || '').trim(); if (!why) return;
  if (why === 'Boshqa sabab' && !note) return toast('Sababini izohga yozing', 1);
  const cid = D.cols.find(y => y.id === id)?.client_id;
  await busy(btn, async () => { const p = await colPos(cid); await colSend('col_fail', { id, reason: why, note, ...colLL(p) }); closeSheet(); toast("Yozildi: ofis ko'radi"); await saved('cols', 'clients'); render(); });
}
// an assignment's result and where it was written, in words (the screens) and as plain text (the report, Excel)
const colStT = x => x.status === 'open' ? 'Kutilmoqda' : x.status === 'cancelled' ? 'Bekor' : x.status === 'failed' ? 'Ololmadi'
  : !x.payment_id ? "To'lov o'chirilgan" : +x.got < +x.amount - 0.5 ? 'Qisman' : 'Olindi';
const colSt = x => { const s = colStT(x), c = { Kutilmoqda: 'warn', Qisman: 'warn', Olindi: 'ok' }[s] || (s === 'Bekor' ? '' : 'bad');
  return `<span class="bdg ${c}">${esc(s)}</span>${(x.status === 'failed' || x.status === 'cancelled') && x.reason ? ` <small>${esc(x.reason)}</small>` : ''}`; };
const colPlaceT = x => x.status !== 'done' && x.status !== 'failed' ? '' : x.lat == null ? 'joylashuvsiz' : x.distance_m == null ? "do'kon joylashuvi yo'q"
  : x.far ? `${fmDist(x.distance_m)} uzoqda${+x.accuracy > 50 ? ` (GPS ±${Math.round(+x.accuracy)} m)` : ''}` : "do'kon yonida";
const colPlace = x => { const s = colPlaceT(x); return !s ? '' : `<span class="${x.far || x.lat == null ? 'red' : x.distance_m == null ? 'mut' : 'grn'}">${esc(s)}</span>`; };
const colNoGps = x => (x.status === 'done' || x.status === 'failed') && x.lat == null;
// the driver's day: what is left to collect, what he did
function colDrvHtml(did) {
  const t0 = new Date(dayRange(today())[0]), open = colsOf(did), done = D.cols.filter(x => x.driver_id === did && x.done_at && new Date(x.done_at) >= t0 && x.status !== 'cancelled');
  if (!open.length && !done.length) return '';
  const got = done.filter(x => x.status === 'done' && x.payment_id), no = done.filter(x => x.status === 'failed');
  return `<section class="sec"><h2>Inkassatsiya · bugun</h2><p class="sumline"><span>Yig'ish kerak: <b>${open.length}</b> ta · ${fm(sum(open, x => x.amount))} so'm</span><span>Olindi: <b>${got.length}</b> ta · ${fm(sum(got, x => x.got))} so'm</span>${no.length ? `<span>Ololmadim: <b class="red">${no.length}</b></span>` : ''}</p>
    ${done.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Natija</th><th class="n">Topshirilgan</th><th class="n">Olindi</th></tr></thead><tbody>${done.map(x => `<tr><td>${esc(cName(x.client_id))}</td><td>${colSt(x)}</td><td class="n">${fm(x.amount)}</td><td class="n">${x.got ? fm(x.got) : '—'}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
}
// the office: the open assignments (cancel one with a reason) and the results of the last week
function colOfficeHtml() {
  const open = D.cols.filter(x => x.status === 'open').sort((a, b) => a.date.localeCompare(b.date) || sName(a.driver_id).localeCompare(sName(b.driver_id)));
  const t7 = new Date(dayRange(addDays(today(), -7))[0]), last = D.cols.filter(x => x.status !== 'open' && x.done_at && new Date(x.done_at) >= t7).sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)));
  if (!open.length && !last.length) return '';
  return `<section class="sec"><h2>Inkassatsiya</h2><p class="sub">Dostavshiklarga topshirilgan qarzlar. Olingan naqd uning qo'lida hisoblanadi — kassaga topshirgach «Qabul qildim». To'liq hisobot: Hisobotlar → Inkassatsiya.</p>
    ${open.length ? `<table class="stack"><thead><tr><th>Kun</th><th>Dostavshik</th><th>Do'kon</th><th class="n">Yig'ish</th><th class="n">Hozirgi qarzi</th><th></th></tr></thead><tbody>${open.map(x => `<tr><td>${dFull(x.date)}${x.date < today() ? ' <span class="red">kechikdi</span>' : ''}</td><td>${esc(sName(x.driver_id))}</td><td><b>${esc(cName(x.client_id))}</b>${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</td><td class="n">${fm(x.amount)}</td><td class="n">${fm(debtOf(x.client_id))}</td><td><button class="btn sm" data-a="colCancel" data-id="${esc(x.id)}">Bekor qilish</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut">Ochiq topshiriq yo\'q</p>'}
    ${last.length ? `<h3 style="margin:14px 0 6px;font-size:15px">Oxirgi 7 kun</h3><table class="stack"><thead><tr><th>Kun</th><th>Dostavshik</th><th>Do'kon</th><th>Natija</th><th class="n">Topshirilgan</th><th class="n">Olindi</th><th>Joy</th></tr></thead><tbody>${last.slice(0, 100).map(x => `<tr><td>${dFull(x.date)}</td><td>${esc(sName(x.driver_id))}</td><td>${esc(cName(x.client_id))}</td><td>${colSt(x)}</td><td class="n">${fm(x.amount)}</td><td class="n">${x.got ? fm(x.got) : '—'}</td><td>${colPlace(x)}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
}
const colBadge = cid => { const x = colOpenOf(cid); return x ? `<br><span class="bdg warn">Inkassatsiyada: ${esc(sName(x.driver_id))} · ${fm(x.amount)}</span>` : ''; };
// the office picks the shops (the whole debt unless changed), the driver and the day
function colNewSheet(cid = '') {
  const drv = staffBy('driver'); if (!drv.length) return toast("Faol dostavshik yo'q", 1);
  S.cn = { sel: new Set(cid && !colOpenOf(cid) && debtOf(cid) > 0.5 ? [cid] : []), amt: new Map() };
  openSheet(`${shHead('Inkassatsiya topshirish')}<div class="sh-b">
    <div class="row2"><label class="fld"><span>Dostavshik</span><select id="cn_dr">${opts(drv.map(s => [s.id, s.name]), drv[0].id)}</select></label>
    <label class="fld"><span>Qaysi kuni</span><input type="date" id="cn_d" value="${today()}" min="${today()}"></label></div>
    <label class="fld"><span>Qarzdor do'konlar</span><input id="cn_q" autocomplete="off" placeholder="Nomi, tumani yoki manzili bo'yicha qidirish"></label>
    <div id="cn_list" class="cnl"></div>
    <p class="mut" style="margin:0;font-size:13px">Summa — to'liq qarz; kerak bo'lsa o'zgartiring. Dostavshik do'konda faqat naqd oladi, qarzdan ko'p emas. Do'kon uning marshrutiga «Qarz yig'ish» bo'lib qo'shiladi.</p></div>
    <div class="sh-f"><span class="tot" id="cn_t"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="colGive" id="cn_go">Topshirish</button></div>`);
  cnList();
}
function cnList() {
  const box = $('#cn_list'); if (!box || !S.cn) return;
  const qq = ($('#cn_q')?.value || '').trim().toLowerCase(), l = D.clients.filter(c => !c.merged_into && debtOf(c.id) > 0.5);
  const sel = l.filter(c => S.cn.sel.has(c.id)), rest = l.filter(c => !S.cn.sel.has(c.id) && (!qq || `${c.name} ${c.district || ''} ${c.address || ''}`.toLowerCase().includes(qq))).sort((a, b) => debtOf(b.id) - debtOf(a.id)).slice(0, 60);
  box.innerHTML = [...sel, ...rest].map(c => { const o = colOpenOf(c.id), on = S.cn.sel.has(c.id), a = S.cn.amt.get(c.id) ?? debtOf(c.id);
    return `<div class="cnr${on ? ' on' : ''}"><label class="chk"><input type="checkbox" class="cn_c" value="${esc(c.id)}"${on ? ' checked' : ''}${o ? ' disabled' : ''}> <span><b>${esc(c.name)}</b><br><small class="mut">${esc([c.district, c.agent_id ? sName(c.agent_id) : ''].filter(Boolean).join(' · '))}</small>${o ? `<small class="red"> · inkassatsiyada: ${esc(sName(o.driver_id))}</small>` : ''}</span></label>
      <span class="n">qarzi <b class="red">${fm(debtOf(c.id))}</b></span><input class="cn_a" data-id="${esc(c.id)}" inputmode="numeric" autocomplete="off" value="${Number.isNaN(a) ? '' : esc(fmi(a))}"${o ? ' disabled' : ''} aria-label="Yig'iladigan summa"></div>`; }).join('')
    || `<p class="mut" style="margin:6px 10px">${l.length ? 'Topilmadi' : "Qarzdor do'kon yo'q"}</p>`;
  cnTot();
}
function cnTot() {
  const ids = [...(S.cn?.sel || [])], t = sum(ids, id => S.cn.amt.get(id) ?? debtOf(id)), el = $('#cn_t'), b = $('#cn_go'), bad = ids.some(id => Number.isNaN(S.cn.amt.get(id)));
  if (el) el.textContent = bad ? "Summani to'g'ri yozing" : ids.length ? `${ids.length} ta do'kon · ${fm(t)} so'm` : '';
  if (b) { b.textContent = ids.length ? `Topshirish (${ids.length} ta do'kon)` : 'Topshirish'; b.disabled = !ids.length; }
}
async function colGive(btn) {
  const did = $('#cn_dr').value, d = $('#cn_d').value || today(), ids = [...(S.cn?.sel || [])];
  if (!ids.length) return toast("Do'konlarni belgilang", 1);
  if (d < today()) return toast("Kun bugundan oldin bo'lmasin", 1);
  const items = [];
  for (const id of ids) {
    const v = S.cn.amt.get(id) ?? debtOf(id), dbt = debtOf(id);
    if (Number.isNaN(v)) return toast(`${cName(id)}: summani to'g'ri yozing, masalan: 1 500 000`, 1);
    const a = capDebt(Math.round(v * 100) / 100, dbt);
    if (!(a > 0)) return toast(`${cName(id)}: summani kiriting`, 1);
    if (a > dbt + 0.005) return toast(`${cName(id)}: summa qarzidan (${fm(dbt)} so'm) ko'p bo'lmasin`, 1);
    items.push({ client_id: id, amount: a });
  }
  await busy(btn, async () => { const n = await rpcOnce('col_assign', { driver_id: did, date: d, items }); closeSheet(); toast(`${sName(did)}: ${n} ta do'kon topshirildi${d > today() ? ` (${dFull(d)})` : ''}`); await saved('cols'); render(); });
}
// the goods taken back (0021): a quantity may have a fraction; grouped by shop, and the totals by product
const fmq = n => Math.abs(+n % 1) > 1e-9 ? String(Math.round(+n * 100) / 100).replace('.', ',') : fm(n);
const qbTot = l => { const m = new Map(); for (const x of l) m.set(x.product_id, (m.get(x.product_id) || 0) + +x.qty); return m; };
const qbTxt = m => [...m].filter(([, n]) => Math.abs(n) > 1e-9).map(([p, n]) => `${pShort(p)} × ${fmq(n)}`).join(', ') || '—';
const qbBy = (l, k) => { const m = new Map(); for (const x of l) { const v = k(x); if (!m.has(v)) m.set(v, []); m.get(v).push(x); } return m; };
// the driver's returns of the day, by shop, with the totals: still in his van, or handed in at the warehouse
function drvCar(did) {
  if (!HAS.qb) return '';
  const pend = new Set(D.rpend.filter(x => x.driver_id === did).map(x => x.return_id)), t0 = new Date(dayRange(today())[0]);
  const l = D.rets.filter(r => r.driver_id === did && r.status === 'done' && (pend.has(r.id) || (r.done_at && new Date(r.done_at) >= t0)));
  const acc = D.racc.filter(a => a.driver_id === did && a.date === today() && !a.cancelled_at);
  if (!l.length && !acc.length) return '';
  const its = rs => rs.flatMap(r => (r.return_items || []).filter(i => +i.qty > 0)), car = D.rpend.filter(x => x.driver_id === did);
  return `<section class="sec" style="margin-top:24px"><h2>Bugungi qaytarishlar</h2><p class="sub">Do'konlardan olgan mollaringiz. «Mashinada» — omborga hali topshirilmagan: kechqurun omborga topshiring, operator sanab qabul qiladi.</p>
    ${l.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Mollar</th><th>Holat</th></tr></thead><tbody>
    ${[...qbBy(l, r => r.client_id)].map(([cid, rs]) => `<tr><td><b>${esc(cName(cid))}</b><br><small class="mut">${esc(rs.map(r => r.no).join(', '))}</small></td><td>${esc(qbTxt(qbTot(its(rs))))}</td><td>${rs.some(r => pend.has(r.id)) ? '<span class="bdg warn">Mashinada</span>' : '<span class="bdg ok">Omborda</span>'}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Jami</td><td colspan="2">${esc(qbTxt(qbTot(its(l))))}</td></tr>${car.length && qbTxt(qbTot(car)) !== qbTxt(qbTot(its(l))) ? `<tr><td>Mashinada</td><td colspan="2">${esc(qbTxt(qbTot(car)))}</td></tr>` : ''}</tfoot></table>` : ''}
    ${acc.map(a => `<p class="sumline"><span>Omborga topshirildi: <b>${esc(a.no)}</b> · ${hm(a.created_at)}</span><span>Sotuvga: <b>${fmq(a.good)}</b></span><span>Brak: <b>${fmq(a.brak)}</b></span><span>Kam: <b class="${+a.lost ? 'red' : ''}">${fmq(a.lost)}</b></span>${a.note ? `<span>Izoh: ${esc(a.note)}</span>` : ''}</p>`).join('')}</section>`;
}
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
const stopsKm = stops => { let k = 0, prev = depot(); for (const id of stops) { const c = M.clients.get(id); if (hasLL(c)) { k += km(prev, llOf(c)); prev = llOf(c); } } return Math.round(k * roadK() * 10) / 10; };
// every shop the driver has a job at. A shop the office put at a time goes first («… gacha») or last («… dan keyin»),
// in the order of the times. keep: the order the office set by hand (the route's stops) — the other shops keep it,
// a new one is put in where the way gets the least longer; without it the way is made shortest
function makeRoute(did, keep = null) {
  const pos = new Map((keep || []).map((id, i) => [id, i])), at = id => String(pinOf(id)?.at || ''), kp = id => pos.get(id) ?? 1e9;
  const byT = (a, b) => at(a).localeCompare(at(b)) || kp(a) - kp(b), ll = id => hasLL(M.clients.get(id)) ? llOf(M.clients.get(id)) : null;
  const cids = jobCids(did), B = cids.filter(id => pinGrp(id) === 0).sort(byT), A = cids.filter(id => pinGrp(id) === 2).sort(byT), F = cids.filter(id => pinGrp(id) === 1);
  const from = [...B].reverse().map(ll).find(Boolean) || depot(), to = A.map(ll).find(Boolean);
  let mid;
  if (keep) {
    mid = F.filter(id => pos.has(id)).sort((a, b) => kp(a) - kp(b));
    for (const id of F.filter(id => !pos.has(id) && ll(id))) {
      const p = ll(id); let bi = mid.length, bc = Infinity;
      for (let i = 0; i <= mid.length; i++) {
        const a = mid.slice(0, i).reverse().map(ll).find(Boolean) || from, b = mid.slice(i).map(ll).find(Boolean) || to, c = km(a, p) + (b ? km(p, b) - km(a, b) : 0);
        if (c < bc - 1e-9) { bc = c; bi = i; }
      }
      mid.splice(bi, 0, id);
    }
    mid.push(...F.filter(id => !pos.has(id) && !ll(id)));
  } else mid = tsp(from, F.filter(ll).map(id => ({ id, ll: ll(id) }))).map(p => p.id).concat(F.filter(id => !ll(id)));
  const stops = [...B, ...mid, ...A];
  return { date: today(), driver_id: did, stops, km: stopsKm(stops), noLoc: cids.filter(id => !ll(id)).length };
}
// fresh: the office lets go of its order by hand and makes the way shortest again; hold: keep today's order (a shop's
// time was just set: only that shop moves, new ones are put in) without marking it as set by hand.
// Every saving says which version of the route it changes (rev): when another phone changed it meanwhile, the route is
// loaded again and made once more from what is saved
async function saveRoute(did, quiet = false, fresh = false, hold = false) {
  for (let n = 0; ; n++) {
    await load('routes', 'pins');   // the office may have just set the order or a time on another phone: start from what is saved
    const r0 = routeOf(did), man = !fresh && !!r0?.manual, keep = man || (hold && r0) ? r0.stops : null, r = makeRoute(did, keep);
    if (!r.stops.length) { if (!quiet) toast(`${sName(did)}: faol buyurtma yoki qaytarish yo'q`); return false; }
    try {
      await q(sb.from('routes').upsert({ date: r.date, driver_id: did, stops: r.stops, km: r.km, ...(HAS.pin !== false ? { rev: (r0?.rev ?? 0) + 1, ...(isBoss() ? { manual: man } : {}) } : {}) }, { onConflict: 'date,driver_id' }));
    } catch (e) { if (n < 2 && routeRace(e)) continue; throw e; }
    if (!quiet) toast(`${S.role === 'driver' ? 'Marshrut' : sName(did) + ': marshrut'} tuzildi · ${r.stops.length} ta do'kon · taxminan ${kmTxt(r.km)} km${r.noLoc ? ` · ${r.noLoc} ta do'kon joylashuvsiz` : ''}`);
    return true;
  }
}
const routeRace = e => /boshqa telefonda o'zgardi/.test(e?.message || '');
// shops of the driver's jobs (orders to take, goods to take back, debts to collect) in route order; several jobs at
// one shop are one stop; shops added after the route was made come last, without a number
function routeStops(did) {
  const byC = new Map(), add = (cid, k, x) => { if (!byC.has(cid)) byC.set(cid, { orders: [], rets: [], cols: [] }); byC.get(cid)[k].push(x); };
  for (const o of pendingOf(did)) add(o.client_id, 'orders', o);
  for (const x of retsOf(did)) add(x.client_id, 'rets', x);
  for (const x of colsOf(did)) add(x.client_id, 'cols', x);
  const r = routeOf(did), ids = r ? r.stops.filter(id => byC.has(id)).concat([...byC.keys()].filter(id => !r.stops.includes(id))) : [...byC.keys()];
  return ids.map(id => ({ id, c: M.clients.get(id), n: stopNo(did, id), pin: pinOf(id), ...byC.get(id) }));
}
// the route no longer fits: a shop came after it was made ('new'), or a shop's time does not fit its place ('time')
function routeStale(did) {
  const st = routeStops(did); if (st.some(s => !s.n)) return 'new';
  const g = st.map(s => [pinGrp(s.id), String(s.pin?.at || '')]);
  return g.some((x, i) => i && (x[0] < g[i - 1][0] || (x[0] === g[i - 1][0] && x[0] !== 1 && x[1] < g[i - 1][1]))) ? 'time' : '';
}
function routeHtml(did, driver) {
  const stops = routeStops(did), r = routeOf(did);
  if (!stops.length) return `<p class="empty">${driver ? 'Sizga' : esc(sName(did)) + 'ga'} biriktirilgan faol buyurtma yoki qaytarish yo'q</p>`;
  if (!r) return `<button class="btn pri big" data-a="rtMake" data-id="${esc(did)}">Eng qisqa marshrutni tuzish (${stops.length} ta do'kon)</button>`;
  const geo = stops.filter(s => hasLL(s.c)), chunks = []; for (let i = 0; i < geo.length; i += 10) chunks.push(geo.slice(i, i + 10));
  const stale = routeStale(did);
  return `<div class="rbar"><span><b>Marshrut:</b> ${r.stops.length} ta do'kon · taxminan ${kmTxt(+r.km)} km · ${hm(r.created_at)} da${r.created_by && r.created_by !== S.me.id ? ` ${esc(sName(r.created_by))}` : ''} tuzilgan${r.manual ? " · tartibni ofis qo'lda belgilagan" : ''}${stale ? ` · <span class="red">${stale === 'new' ? "yangi buyurtma yoki qaytarish qo'shilgan" : "do'kon vaqti o'zgargan"}, yangilang</span>` : ''}</span>
    <button class="btn sm${stale ? ' pri' : ''}" data-a="rtMake" data-id="${esc(did)}">Yangilash</button>${!driver && r.manual && isBoss() ? `<button class="btn sm" data-a="rtFresh" data-id="${esc(did)}">Qo'lda tartibsiz, eng qisqa</button>` : ''}${driver ? `<button class="btn sm" data-a="rtMap">${S.f.d.map ? 'Xaritani yopish' : 'Xaritada'}</button>` : ''}</div>
    ${chunks.length ? `<div class="links" style="margin-bottom:12px"><span>Navigatorda ochish (Yandex):</span>${chunks.map((c, i) => `<a href="${esc(ynav(c.map(s => llOf(s.c)), driver ? null : depot()))}" target="_blank" rel="noopener">${c[0].n ?? i * 10 + 1}–${c[c.length - 1].n ?? i * 10 + c.length}</a>`).join('')}</div>` : ''}
    ${!driver || S.f.d.map ? `<div id="rt_map" class="lmap"></div><p class="mut" style="font-size:13px;margin:6px 0 0">O: ${hasDepot() ? 'ombor' : 'Toshkent markazi (ombor joylashuvini Sozlamalarda kiriting)'}. Raqamlar: borish tartibi. Chiziq to'g'ri yo'nalishni ko'rsatadi; ko'chalar bo'yicha yo'lni navigator havolasi beradi.</p>` : ''}`;
}
function routeMap(did) {
  const stops = routeStops(did).filter(s => hasLL(s.c)), st = depot(), m = lmap('rt_map', [st, ...stops.map(s => llOf(s.c))]); if (!m) return;
  L.polyline([st, ...stops.filter(s => s.n).map(s => llOf(s.c))], { color: '#1d2bd8', weight: 3, opacity: .75, dashArray: '6 6' }).addTo(m);
  pin(st, 'O', 'st', 'Ombor').addTo(m);
  for (const s of stops) pin(llOf(s.c), s.n || '+', s.n ? '' : 'mut', `${s.n ? s.n + '. ' : ''}${s.c.name}`).bindPopup(`<b>${s.n ? s.n + '. ' : ''}${esc(s.c.name)}</b>${s.pin ? ` · ${esc(pinTxt(s.pin))}` : ''}<br>${esc(cAddr(s.c))}<br>${esc(jobsTxt(s))}${s.orders.length ? ` · ${fm(sum(s.orders, o => o.total))} so'm` : ''}`).addTo(m);
}
// the office's list of stops: every job at the shop, its time, and the buttons to move it (among the stops of its kind:
// a shop with a time stands by its time) or to set its time
const routeList = did => {
  const st = routeStops(did), num = st.filter(s => s.n), ed = isBoss() && HAS.pin, key = s => esc(did + '|' + s.id);
  return `<div class="rlist">${st.map(s => {
    const i = num.indexOf(s), up = ed && i > 0 && pinSame(num[i - 1].id, s.id), dn = ed && i >= 0 && i < num.length - 1 && pinSame(num[i + 1].id, s.id);
    return `<div><span class="num${s.n ? '' : ' x'}">${s.n ?? '+'}</span><span><b>${esc(s.c?.name || '—')}</b>${s.pin ? ` <span class="bdg warn">${esc(pinTxt(s.pin))}</span>` : ''}<br><small>${[esc(cAddr(s.c)), hasLL(s.c) ? '' : '<span class="red">joylashuvsiz</span>', esc(jobsTxt(s))].filter(Boolean).join(' · ')}</small>${s.pin?.note ? `<br><small>«${esc(s.pin.note)}»</small>` : ''}</span>
    <span class="n">${s.orders.length ? fm(sum(s.orders, o => o.total)) : ''}${ed ? `<span class="rmv">${up ? `<button class="btn sm" data-a="rtUp" data-id="${key(s)}" aria-label="Yuqoriga" title="Yuqoriga">↑</button>` : ''}${dn ? `<button class="btn sm" data-a="rtDown" data-id="${key(s)}" aria-label="Pastga" title="Pastga">↓</button>` : ''}<button class="btn sm" data-a="rtPin" data-id="${key(s)}">Vaqt</button></span>` : ''}</span></div>`; }).join('')}</div>`;
};
// the office moves a stop one place up or down among the numbered stops of its kind (and hour); the route keeps that
// order. A route changed meanwhile on another phone is shown again, not overwritten
async function rtMove(key, dir) {
  const [did, cid] = key.split('|'); await load('routes', 'pins'); const r = routeOf(did); if (!r) return render();
  const num = routeStops(did).filter(s => s.n), i = num.findIndex(s => s.id === cid), j = i + dir;
  if (i < 0 || j < 0 || j >= num.length) return render();
  if (!pinSame(num[j].id, cid)) { render(); return toast("Vaqti belgilangan do'kon vaqti bo'yicha turadi: uni «Vaqt» bilan o'zgartiring"); }
  const st = r.stops.slice(), a = st.indexOf(cid), b = st.indexOf(num[j].id); [st[a], st[b]] = [st[b], st[a]];
  try { await q(sb.from('routes').update({ stops: st, km: stopsKm(st), manual: true, rev: (r.rev ?? 0) + 1 }).eq('date', r.date).eq('driver_id', did)); }
  catch (e) { if (routeRace(e)) { await load('routes'); render(); } throw e; }
  await saved('routes'); render();
}
function pinSheet(key) {
  if (!ready(() => pinSheet(key), ['pins'])) return;
  const [, cid] = key.split('|'), p = pinOf(cid), c = M.clients.get(cid);
  openSheet(`${shHead('Vaqt · ' + (c?.name || ''))}<div class="sh-b">
    <p class="mut" style="margin:0">Bugun shu do'konga qachon borish kerak. «… dan keyin» — marshrut oxiriga, «… gacha» — boshiga qo'yiladi (bir nechtasi bo'lsa, soat tartibida). Marshrut qayta tuzilganda ham joyida qoladi, izoh dostavshikka ko'rinadi.</p>
    <div class="row2"><label class="fld"><span>Qachon</span><select id="pn_m">${opts([['', "Vaqt yo'q"], ['after', '… dan keyin'], ['before', '… gacha']], p?.mode || '')}</select></label>
    <label class="fld"><span>Soat</span><input id="pn_t" type="time" value="${esc(String(p?.at || '').slice(0, 5))}"></label></div>
    <label class="fld"><span>Dostavshikka izoh</span><input id="pn_n" maxlength="200" value="${esc(p?.note || '')}" placeholder="Mas'ul kechqurun bo'ladi"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rtPinSave" data-id="${esc(key)}">Saqlash</button></div>`);
}
async function pinSave(key) {
  const [did, cid] = key.split('|'), m = $('#pn_m').value, t = $('#pn_t').value, n = $('#pn_n').value.trim();
  if (m && !/^\d\d:\d\d/.test(t)) { $('#pn_t').focus(); return toast('Soatni yozing', 1); }
  if (m) await q(sb.from('stop_times').upsert({ date: today(), client_id: cid, mode: m, at: t, note: n || null }, { onConflict: 'date,client_id' }));
  else await q(sb.from('stop_times').delete().eq('date', today()).eq('client_id', cid));
  closeSheet();
  // the time is written: if the routes cannot be made again now, that is said by itself, not as «try again»
  let ok = await saved('pins', 'routes');
  if (ok) try {
    for (const d of staffBy('driver').filter(d => (d.id === did || routeOf(d.id)) && jobCids(d.id).includes(cid))) await saveRoute(d.id, true, false, true);
    await saved('routes');
  } catch (e) { ok = false; console.warn('marshrut', e); if (e?.constructor !== Error) logErr(e, 'marshrut'); }
  render();
  if (ok) toast(m ? 'Vaqt saqlandi, marshrut yangilandi' : 'Vaqt olib tashlandi, marshrut yangilandi');
  else toast(`${m ? 'Vaqt yozildi' : 'Vaqt olib tashlandi'}, lekin marshrut hali qayta tuzilmadi: internet qaytgach marshrutda «Yangilash»ni bosing.`, 0, 9e3);
}

VIEWS.marshrut = {
  html() {
    const drs = staffBy('driver'), un = D.orders.filter(o => o.status === 'new' && !o.driver_id), sel = drs.some(d => d.id === S.f.r.dr) ? S.f.r.dr : drs.find(d => jobCids(d.id).length)?.id || '';
    S.f.r.dr = sel;
    return `<div class="vh"><h1>Marshrutlar</h1><button class="btn" data-a="rtSplit">Yangi buyurtmalarni bo'lish</button><button class="btn pri" data-a="rtAll">Hammasi uchun marshrut tuzish</button></div>
      <p class="note">Marshrut ${hasDepot() ? 'ombordan' : 'Toshkent markazidan (ombor joylashuvini <a href="#sozlama">Sozlamalar</a>da kiriting)'} boshlanib, do'konlar orasidagi eng qisqa tartibda tuziladi: yetkaziladigan buyurtmalar va qaytarib olinadigan mollar birga, bitta do'kondagi ishlar — bitta to'xtash. Masofa to'g'ri chiziq bo'yicha hisoblanib, ko'chalar uchun 1,3 ga ko'paytiriladi, shuning uchun taxminiy. Do'konni ↑ ↓ bilan suring yoki «Vaqt» bilan soatini belgilang (masalan, «17:00 dan keyin» — marshrut oxiriga): marshrut yangilanganda ham shunday qoladi. Dostavshik shu tartibni o'z telefonida «Yetkazish» bo'limida ko'radi.</p>
      ${un.length ? `<p class="note"><b>${un.length} ta yangi buyurtma</b> hali dostavshikka biriktirilmagan. «Yangi buyurtmalarni bo'lish» ularni hududlar bo'yicha teng taqsimlaydi.</p>` : ''}
      ${drs.length ? `<table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Buyurtmalar</th><th class="n">Qaytarish</th>${HAS.col ? '<th class="n">Qarz yig\'ish</th>' : ''}<th class="n">Do'konlar</th><th class="n">Summa</th><th>Marshrut</th><th></th></tr></thead><tbody>
      ${drs.map(d => { const os = pendingOf(d.id), rs = retsOf(d.id), cs = colsOf(d.id), r = routeOf(d.id), nc = jobCids(d.id).length, stale = r && routeStale(d.id);
        return `<tr class="click" data-a="rtShow" data-id="${esc(d.id)}"${sel === d.id ? ' style="background:var(--soft)"' : ''}><td><b>${esc(d.name)}</b></td><td class="n">${os.length}</td><td class="n">${rs.length}</td>${HAS.col ? `<td class="n">${cs.length ? `${cs.length} · ${fm(sum(cs, x => x.amount))}` : '0'}</td>` : ''}<td class="n">${nc}</td><td class="n">${fm(sum(os, o => o.total))}</td>
        <td>${r ? `<span class="bdg ${stale ? 'warn' : 'ok'}">~${kmTxt(+r.km)} km</span> <small>${hm(r.created_at)}${stale ? ' · eskirgan' : ''}${r.manual ? " · qo'lda" : ''}</small>` : nc ? '<span class="mut">Tuzilmagan</span>' : ''}</td>
        <td>${nc ? `<button class="btn sm" data-a="rtMake" data-id="${esc(d.id)}">${r ? 'Yangilash' : 'Tuzish'}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
      ${sel ? `<section class="sec" style="margin-top:24px"><h2>${esc(sName(sel))} marshruti</h2>${routeHtml(sel, false)}${routeOf(sel) ? routeList(sel) : ''}</section>` : '<p class="mut" style="margin-top:14px">Dostavshiklarda faol buyurtma yoki qaytarish yo\'q.</p>'}`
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
    // the orders are given to the drivers: if the routes cannot be made now, that is said by itself, not as «try again»
    closeSheet(); let ok = await saved('orders');
    if (ok) try { for (const d of dids) await saveRoute(d, true); await saved('routes'); } catch (e) { ok = false; console.warn('marshrut', e); if (e?.constructor !== Error) logErr(e, 'marshrut'); }
    if (ok) toast(`${n} ta buyurtma ${dids.length} ta dostavshikka bo'lindi, marshrutlar tuzildi`);
    else toast(`${n} ta buyurtma ${dids.length} ta dostavshikka bo'lindi. Marshrutlar hali tuzilmadi: internet qaytgach «Hammasi uchun marshrut tuzish»ni bosing.`, 0, 9e3);
    render();
  });
}

/* order editor */
function pickHtml() {
  const d = S.od;
  if (d.client_id) { const c = M.clients.get(d.client_id), dv = d.nd ? 0 : debtOf(d.client_id), pt = S.role === 'driver' ? null : ptOf(c), over = c?.debt_limit != null && dv > +c.debt_limit + 0.5;
    return `<div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc(cAddr(c))}${c?.phone ? ' · ' + esc(c.phone) : ''}</small>${pt ? `<small>Narx turi: ${esc(pt.name)}</small>` : ''}${!d.id && !d.ret && !d.pay && tmpOf(d.client_id) ? '<small class="grn"><b>Bu do\'konga hozirgina buyurtma yozildi</b> (ro\'yxat hali yangilanmagan)</small>' : ''}
      ${dv > 0.5 ? `<small class="red">Qarzi: ${fm(dv)} so'm${c?.debt_limit != null ? ` · limit ${fm(c.debt_limit)}` : ''}</small>` : ''}${over && !d.ret ?`<small class="red"><b>Qarz limitdan oshgan${S.role === 'agent' ? ": buyurtma qabul qilinmaydi, avval qarzni undiring" : ''}</b></small>` : ''}</div>${d.ro ? '' : '<button class="btn sm" type="button" data-a="oPick" data-id="">O\'zgartirish</button>'}</div>`; }
  return `<input type="search" id="o_cq" placeholder="Do'kon nomi, telefon yoki manzil" value="${esc(d.pick)}" autocomplete="off" aria-label="Mijozni qidirish"><div class="plist" id="o_clist">${clistHtml()}</div>`;
}
function clistHtml() {
  const qq = S.od.pick.trim().toLowerCase(), ag = S.role === 'agent', day = isoDay(), pos = S.pos, MAX = 40;
  // an agent picks only from its own shops (an order and a return); others as before
  let l = D.clients.filter(c => !c.merged_into && (c.active !== false || (isBoss() && (S.od.ret || (S.od.pay && debtOf(c.id) > 0.5)))) && (isBoss() || isMine(c) || (!S.od.ret && !ag)) && (!qq || [c.name, c.firm, c.phone, c.address, c.landmark, c.contact, c.district].join(' ').toLowerCase().includes(qq)));
  // the agent: their own first, then today's plan, then the nearest (by the phone's GPS), then the rest as they are
  const plan = c => ag && cDays(c, S.me?.id).includes(day), far = c => pos && hasLL(c) ? distM(pos, c) : Infinity;
  if (ag || pos) l = l.map((c, i) => [c, isMine(c), plan(c), far(c), i]).sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[3] - b[3] || a[4] - b[4]).map(x => x[0]);
  const km1 = m => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  const html = l.slice(0, MAX).map(c => { const dv = S.od.nd ? 0 : debtOf(c.id), m = far(c); return `<button type="button" data-a="oPick" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b>${plan(c) ? ' <span class="tag">Bugun</span>' : ''}${!S.od.ret && !S.od.pay && tmpOf(c.id) ? ' <span class="bdg ok">Buyurtma yozildi</span>' : ''}<br><small>${[esc(cAddr(c)), m < Infinity ? km1(m) : ''].filter(Boolean).join(' · ')}</small></span>${dv > 0.5 ? `<small class="red">${fm(dv)}</small>` : ''}</button>`; }).join('');
  return html ? html + (l.length > MAX ? `<p class="mut" style="padding:10px 12px;margin:0">Yana ${l.length - MAX} ta: nomini yozing</p>` : '')
    : '<p class="mut" style="padding:10px 12px;margin:0">Topilmadi. Yangi do\'konni «Mijozlar» bo\'limida qo\'shing.</p>';
}
// stock: the warehouse quantity instead of the price; cost (with stock): an editable purchase price, filled with the current cost
function itemsHtml(list, { editPrice = false, ro = false, only = false, stock = false, cost = false, bonus = false, notes = null, brak = false, opt = false } = {}) {
  const map = new Map(list.map(i => [i.product_id, i]));
  const cid = S.od?.client_id, np = stock && !cost;
  return `<div class="items">${D.products.filter(p => only ? map.has(p.id) : p.active || map.has(p.id)).map(p => { const it = map.get(p.id), qv = +it?.qty || 0, base = priceOf(p.id, cid), pr = it ? +it.price : base, s = D.stock.get(p.id);
    // a saved line keeps its wholesale choice: on when it got wholesale; off when it could have and did not (or a price by hand)
    const oc = opt && p.opt_price != null, och = !oc || !it?.price_kind ? '' : it.price_kind === 'optom' ? '1' : it.price_kind === 'qolda' || qv >= optMin(p.id, cid) ? '0' : '';
    // a saved wholesale line, opened by whoever may write prices, keeps its wholesale price, the threshold it reached and its
    // usual price (for that shop only)
    const sv = oc && editPrice && it?.price_kind === 'optom' && it.base_price != null && it.opt_min != null ? ` data-sv="${+it.base_price}|${+it.opt_min}|${+it.reg_price || ''}|${esc(cid || '')}"` : '';
    return `<div class="it${qv || +it?.bonus ? ' has' : ''}${np ? ' np' : ''}" data-p="${esc(p.id)}"${och ? ` data-opt="${och}"` : ''}${sv}><div class="it-n"><b>${esc(p.name)}</b><small>${brak ? `Brakda: ${fmq(D.rstock.get(p.id)?.b || 0)} ${esc(p.unit || 'dona')}` : stock ? `Omborda: ${fm(s ? s.in - s.out : 0)} ${esc(p.unit || 'dona')}` : `<span class="bp">${fm(only && it ? pr : base)}</span> so'm / ${esc(p.unit || 'dona')}`}</small>${stock || cost ? '' : `<small class="bn">${notes?.get(p.id) || ''}</small>`}${oc ? '<label class="ochk" hidden><input type="checkbox" class="oc"> <span></span></label><small class="oh"></small>' : ''}${bonus ? `<label class="bql">Bonus: <input class="bq" inputmode="numeric" aria-label="Bonus soni" value="${+it?.bonus || ''}" placeholder="0"></label>` : ''}</div>
      ${np ? '' : cost ? `<input class="pr" inputmode="numeric" aria-label="Xarid narxi" placeholder="narx" value="${D.costs.get(p.id) ? fmi(D.costs.get(p.id)) : ''}">`
        : `<input class="pr" inputmode="numeric" aria-label="Narx" value="${fmi(pr)}"${editPrice && !ro ? '' : ` readonly tabindex="-1"${pr % 1 ? ` data-v="${pr}"` : ''}`}>`}
      <div class="step"><button type="button" data-a="qm" aria-label="Kamaytirish"${ro ? ' disabled' : ''}>−</button><input class="q" inputmode="numeric" aria-label="Soni" value="${qv || ''}" placeholder="0"${ro ? ' readonly' : ''}><button type="button" data-a="qp" aria-label="Ko'paytirish"${ro ? ' disabled' : ''}>+</button></div></div>`; }).join('')}</div>`;
}
const readItems = (keepZero = false) => { const bm = !!$('#o_bm')?.checked; return $$('.it', sbox).map(r => ({ product_id: r.dataset.p, qty: num($('.q', r).value), price: amt0($('.pr', r)?.value), ...(bm ? { bonus: num($('.bq', r)?.value) } : {}), ...(r.dataset.ou ? { opt: r.dataset.ou === '1' } : {}) })).filter(i => keepZero || i.qty > 0 || i.bonus > 0); };
// the wholesale choice on each line of the order being written: offered once the line reaches its threshold (on by itself;
// the agent may turn it off and sell at the usual price), a hint while it does not; the price follows the choice, unless
// the office wrote its own by hand
function optSync() {
  if (!S.od || S.od.ro || S.od.ret || S.dl || !HAS.opt) return;
  const cid = S.od.client_id, near = (a, b) => b != null && Math.abs(a - b) < 0.005, nbs = n => (fm(n) + " so'm").replace(/ /g, '\u00a0');
  for (const r of $$('.it', sbox)) {
    const oc = $('.oc', r); if (!oc) continue;
    // a kept line (see itemsHtml) of the same shop; below its threshold in the owner's fix of a delivered order it goes back to
    // its own usual price, as the delivery would have
    const pid = r.dataset.p, pi = $('.pr', r), s0 = r.dataset.sv?.split('|'), sv = s0 && s0[3] === cid ? s0.slice(0, 3).map(Number) : null;
    const base = sv && sv[2] && S.od.o?.status === 'delivered' ? sv[2] : priceOf(pid, cid);
    const v = sv ? sv[0] : cid ? optOf(pid, cid) : null, x = optPick(num($('.q', r).value), sv ? sv[1] : optMin(pid, cid), v, base, r.dataset.opt);
    oc.parentElement.hidden = !x.ok; oc.checked = x.use; oc.nextElementSibling.textContent = v != null ? `Optom narx: ${nbs(v)}` : '';
    $('.oh', r).textContent = x.need ? `Yana ${fm(x.need)} ${M.products.get(pid)?.unit || 'dona'} — optom: ${nbs(v)}` : '';
    if (v == null) delete r.dataset.ou; else r.dataset.ou = x.use ? '1' : '0';
    // the price moves only when the choice, the shop's price or the wholesale price changed (a price typed by hand stays)
    const key = `${x.use ? 1 : 0}|${base}|${v}`; if (!pi || r.dataset.ak === key) continue;
    r.dataset.ak = key;
    const cur = amt0(pi.dataset.v ?? pi.value);
    if (pi.readOnly || near(cur, r.dataset.ap == null ? null : +r.dataset.ap) || near(cur, base) || near(cur, v)) {
      pi.value = fmi(x.price); if (x.price % 1) pi.dataset.v = x.price; else pi.removeAttribute('data-v'); r.dataset.ap = x.price;
      const bp = $('.bp', r); if (bp) bp.textContent = fm(x.price);
    }
  }
}
function recalc() {
  optSync();
  let t = 0; const pc = promoCtx();
  if (pc) t = promoShow(pc);
  else for (const r of $$('.it', sbox)) { const qv = num($('.q', r).value), pi = $('.pr', r); r.classList.toggle('has', qv !== 0); t += qv * (amt0(pi?.dataset.v ?? pi?.value) || 0); } // data-v: a price with tiyins, shown rounded
  const el = $('#o_tot'); if (el) el.textContent = fm(t);
  const rest = $('#d_rest'); if (rest) { const r = t - (amt0($('#pc')?.value) || 0) - (amt0($('#pt')?.value) || 0) - (amt0($('#pk')?.value) || 0);
    rest.innerHTML = r > 0.5 ? `Qarzga qoladi: <b class="red">${fm(r)} so'm</b>` : r < -0.5 ? `Ortiqcha to'lov (eski qarzga): <b class="grn">${fm(-r)} so'm</b>` : '<b class="grn">To\'liq to\'landi</b>'; }
  return t;
}
function orderSheet(id, preset = {}) {
  const o = id ? D.orders.find(x => x.id === id) : null, ag = S.role === 'agent';
  // only the owner changes an order with something given by permission; a supervisor only reads
  const lockM = !!o?.manual && S.role === 'operator';
  // a delivered order is fixed only by the owner, with a reason (the operator and the rest only read it)
  const ro = (ag && !!o && (o.status !== 'new' || o.agent_id !== S.me.id)) || S.role === 'supervisor' || lockM || (!!o && o.status === 'delivered' && !isRahbar());
  // the prices of the window come from these lists. The office sends the price it sees, so they must be up to date; an
  // agent's price is worked out by the server: the lists of the morning are enough (unless he may write prices himself),
  // and a new order needs no promotions or wholesale terms (a written one does: it is sent back with what it was given)
  const again = () => orderSheet(id, preset), own = ag && !D.settings.agent_price, pl = ['ref', ...(own && !o ? [] : ['opt', 'promo']), 'products', 'clients'];
  if (!tmpWait(o, again) || (!ro && !ready(again, own ? [] : pl, own ? pl : []))) return;
  S.od = { id: o?.id || '', client_id: o?.client_id || preset.client_id || '', pcid: o?.client_id || preset.client_id || '', pick: '', ro, req: o ? '' : preset.req || '', o };
  const oldO = !!o && itemsOf(o).length > 0 && !itemsOf(o).some(i => i.base_price != null); // written before promotions: stays without them
  const editPrice = !ag || !!D.settings.agent_price, pOn = HAS.promo && !ro && !oldO;
  // on screen the price before discounts (the line keeps it); a saved order shows what it got; an agent who cannot set
  // prices gets today's price from the server, so they see that one
  const lines = itemsOf(o).map(i => ({ ...i, price: ro ? i.price : !editPrice ? priceOf(i.product_id, o.client_id) : i.base_price ?? i.price }));
  openSheet(`${shHead(o ? 'Buyurtma ' + o.no : 'Yangi buyurtma')}<div class="sh-b">
    ${o ? `<div>${badge(o.status)}</div>` : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="o_date" value="${esc(o?.date || today())}"${S.role === 'agent' && !(o?.date < today()) ? ` min="${today()}"` : ''}${ro ? ' readonly' : ''}></label>
    ${isBoss() ? `<label class="fld"><span>Holat</span><select id="o_st"${ro || o?.status === 'delivered' ? ' disabled' : ''}>${opts(Object.entries(ST).filter(([k]) => (k !== 'delivered' && k !== 'cancelled') || o?.status === k), o?.status || 'new')}</select></label>` : ''}</div>
    ${isBoss() ? `<div class="row2"><label class="fld"><span>Agent</span><select id="o_ag"${ro ? ' disabled' : ''}>${opts(staffBy('agent').map(s => [s.id, s.name]), o?.agent_id || '', "Mijozning agenti")}</select></label><label class="fld"><span>Dostavshik</span><select id="o_dr"${ro ? ' disabled' : ''}>${opts(staffBy('driver').map(s => [s.id, s.name]), o ? o.driver_id || '' : M.clients.get(preset.client_id)?.driver_id || '', 'Biriktirilmagan')}</select></label></div>` : ''}
    <div class="fld"><span>Mahsulotlar</span>${itemsHtml(lines, { editPrice, ro, bonus: pOn && isBoss(), notes: ro ? savedNotes(o) : null, opt: HAS.opt && !ro && !oldO })}</div>
    ${HAS.promo ? `<div id="o_promo" class="promo" aria-live="polite">${ro ? savedPromo(o) : ''}</div>${pOn ? promoCtl(o) : ''}` : ''}${lockM ? '<p class="note" style="margin:0">Bu buyurtmada ruxsat bilan chegirma yoki bonus bor: uni faqat rahbar o\'zgartiradi yoki o\'chiradi.</p>' : ''}
    ${S.od.req ? `<p class="note" style="margin:0">Telegram'dan xabar: «${esc(preset.note || '')}». Mahsulotlarni shunga qarab kiriting; saqlangach, do'konga «Buyurtmangiz yozildi» xabari boradi.</p>` : ''}
    <label class="fld"><span>Izoh</span><textarea id="o_note" rows="2"${ro ? ' readonly' : ''}>${esc(o?.note || (preset.req ? 'Telegram: ' + (preset.note || '') : ''))}</textarea></label>
    ${o?.status === 'cancelled' && o.cancel_reason ? `<p class="note red">Bekor qilish sababi: ${esc(o.cancel_reason)}</p>` : ''}
    ${o?.fix_note ? `<p class="note">Rahbar tuzatgan: ${esc(o.fix_note)}</p>` : ''}
    ${o?.status === 'delivered' && !ro ? `<label class="fld"><span>Tuzatish sababi (majburiy)</span><input id="o_fix" placeholder="Nega o'zgartirilyapti"></label><p class="mut" style="margin:-6px 0 0;font-size:13px">Yetkazilgan buyurtma: o'zgarish sababi va avvalgi miqdorlar jurnalga yoziladi. Mol qaytgan bo'lsa, «Qaytarish» yozing.</p>` : ''}
    ${o?.photo_visit ? '<div class="fld"><span>Topshirish rasmi</span><div class="phbox" id="o_ph"><small class="mut">Yuklanmoqda…</small></div></div>' : ''}
    ${o?.nophoto_reason ? `<p class="note">Ofis rasmsiz yopdi${o.delivered_by ? ': ' + esc(sName(o.delivered_by)) : ''}. Sababi: ${esc(o.nophoto_reason)}</p>` : ''}
    ${o ? `<p class="mut" style="font-size:13px;margin:0">Yaratildi: ${tm(o.created_at)}${o.created_by ? ' · ' + esc(sName(o.created_by)) : ''}${o.updated_at ? `<br>Oxirgi o'zgarish: ${tm(o.updated_at)}${o.updated_by ? ' · ' + esc(sName(o.updated_by)) : ''}` : ''}${o.delivered_at ? `<br>Yetkazildi: ${tm(o.delivered_at)}${o.delivered_by ? ' · ' + esc(sName(o.delivered_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot">Jami: <b id="o_tot">0</b> so'm</span>
    ${o && isBoss() && o.status !== 'delivered' && !lockM ? `<button class="btn danger" data-a="oDel" data-id="${esc(o.id)}">O'chirish</button>` : ''}
    ${o && ((ag && !ro && o.status === 'new') || (isBoss() && !lockM && ACTIVE.includes(o.status)) || (isRahbar() && o.status === 'delivered')) ? `<button class="btn danger" data-a="oCancel" data-id="${esc(o.id)}">Bekor qilish</button>` : ''}
    ${o && isBoss() && ACTIVE.includes(o.status) ? `<button class="btn" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi…</button>` : ''}
    ${o && o.status === 'delivered' && (isBoss() || (ag && o.agent_id === S.me.id)) ? `<button class="btn" data-a="oRet" data-id="${esc(o.id)}">Qaytarish</button>` : ''}
    ${ro ? '<button class="btn" data-a="close">Yopish</button>' : `<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="oSave">Saqlash</button>`}</div>`);
  if (o?.bonus_manual && !ro) $('.items', sbox)?.classList.add('bm');
  recalc();
  if (o?.photo_visit) sb.from('visits').select('*').eq('id', o.photo_visit).maybeSingle().then(({ data: v }) => { const el = $('#o_ph'); if (!el) return;
    el.innerHTML = v?.photo ? `<img data-ph="${esc(v.photo)}" alt="Topshirish rasmi"><small>${tm(v.at)} · ${esc(sName(v.staff_id))}<br>${vBadge(v)}</small>`
      : v ? `<small class="mut">${v.phash ? "Rasm joy bo'shatish uchun o'chirilgan." : 'Rasmsiz'}<br>${tm(v.at)} · ${esc(sName(v.staff_id))}</small> ${vBadge(v)}` : '<small class="mut">Rasm topilmadi</small>'; fillPhotos(); });
}
async function oSave(btn) {
  const d = S.od, items = readItems();
  if (!d.client_id) return toast('Mijozni tanlang', 1);
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.length) return toast('Kamida bitta mahsulot sonini kiriting', 1);
  // seen: the version this window showed; if someone changed the order since, the server refuses (no silent overwrite)
  const dt = $('#o_date').value || today(), p = { id: d.id || null, client_id: d.client_id, date: S.role === 'agent' && !d.id && dt < today() ? today() : dt, items, note: $('#o_note').value.trim(), ...(d.id && d.o ? { seen: d.o.updated_at || d.o.created_at } : {}) };
  if ($('#o_fix')) { p.reason = $('#o_fix').value.trim(); if (!p.reason) { $('#o_fix').focus(); return toast('Tuzatish sababini yozing', 1); } }
  if (isBoss()) Object.assign(p, { agent_id: $('#o_ag').value, driver_id: $('#o_dr').value, status: $('#o_st').value });
  const pf = promoForm();
  if (pf) {
    if (pf.disc_pct < 0 || pf.disc_pct >= 100) return toast("Chegirma 0 dan 100 foizgacha bo'lsin", 1);
    if (isBoss() && (pf.disc_pct > 0 || pf.promos.length || pf.bonus_manual) && !pf.manual_note) { $('#o_mn')?.focus(); return toast('Chegirma yoki bonus nega berilganini izohda yozing', 1); }
    Object.assign(p, pf);
  }
  await busy(btn, async () => {
    // for a shop's Telegram message the order is written and the message closed in one step (never two orders for it)
    const oid = await (d.req ? q(sb.rpc('order_from_request', { rid: d.req, p: { ...p, rid: nid() } })) : rpcOnce('save_order', p));
    // it is in the database: the list shows it at once, even if it cannot be read again now
    if (typeof oid === 'string') tmpOrder({ ...(d.o || { status: 'new', created_at: new Date().toISOString(), created_by: S.me.id, driver_id: null }), id: oid, client_id: p.client_id, date: p.date, note: p.note, total: recalc(), order_items: items.map(i => ({ ...i })),
      ...(isBoss() ? { agent_id: p.agent_id || M.clients.get(p.client_id)?.agent_id || null, driver_id: p.driver_id || null, status: p.driver_id && (p.status || 'new') === 'new' ? 'confirmed' : p.status || d.o?.status || 'new' } : { agent_id: d.o?.agent_id || S.me.id }) });
    if (d.req) notifyShop('request', d.req, d.client_id);
    if (S.role === 'agent' && !d.id && p.date !== S.f.a.date) S.f.a.date = p.date;
    closeSheet(); toast(d.id ? 'Buyurtma saqlandi' : 'Buyurtma yozildi'); render(); await saved('orders', 'debts', 'stock', ...(d.req ? ['reqs'] : [])); render();
  });
}

/* delivery: what was handed over, the money taken, and a live photo as proof */
function deliverSheet(id) {
  const o = D.orders.find(x => x.id === id); if (!tmpWait(o, () => deliverSheet(id))) return;
  const c = M.clients.get(o.client_id), dv = debtOf(o.client_id), need = S.role === 'driver' && D.settings.photo_deliver !== false;
  S.dl = { id, visit: null, path: null, pos: null, need, o };
  S.dl.h = geo.watch(p => { if (S.dl) S.dl.pos = p; }, () => { });
  S.ph = { live: false, photo: null, lines: () => [`${c?.name || ''} · ${tm(Date.now())}`, `${S.me.name} · ${o.no}${gpsLine(S.dl?.pos)}`] };
  S.onClose = () => { geo.clear(S.dl?.h); cam.close(); S.dl = null; S.ph = null; };
  openSheet(`${shHead('Yetkazish · ' + o.no)}<div class="sh-b">
    <div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc(cAddr(c))}</small>${c?.phone ? `<small>Tel: ${telA(c.phone)}</small>` : ''}${dv > 0.5 ? `<small class="red">Oldingi qarzi: ${fm(dv)} so'm</small>` : ''}</div></div>
    <div class="fld"><span>${need ? 'Topshirish rasmi (majburiy)' : 'Topshirish rasmi'} — faqat kamerada shu zahoti</span><div class="cam" id="ph_cam"></div></div>
    ${isBoss() && D.settings.photo_deliver !== false ? `<div class="fld"><label for="d_np">Rasm olinmasa — sababi (majburiy)</label><select id="d_np">${opts(NPR.map(x => [x, x]), '', 'Sababni tanlang')}</select><input id="d_npo" maxlength="250" placeholder="Qanday sabab? (majburiy)" aria-label="Boshqa sabab" hidden></div>` : ''}
    <div class="fld"><span>Topshirilgan miqdor (o'zgargan bo'lsa tuzating)</span>${itemsHtml(itemsOf(o), { only: true, notes: savedNotes(o) })}</div>
    ${HAS.promo ? `<div id="o_promo" class="promo" aria-live="polite"></div>${o.manual ? `<p class="mut" style="margin:0;font-size:13px">${savedPromo(o)}</p>` : ''}` : ''}
    <div class="fld"><span>Olingan pul</span><div class="pays">
      <label class="fld"><span>Naqd</span><input id="pc" inputmode="numeric" placeholder="0"></label>
      ${isBoss() ? `<label class="fld"><span>O'tkazma</span><input id="pt" inputmode="numeric" placeholder="0"></label>
      <label class="fld"><span>Click / Payme</span><input id="pk" inputmode="numeric" placeholder="0"></label>` : ''}</div>
      ${isBoss() ? '' : `<p class="mut" style="margin:6px 0 0;font-size:13px">O'tkazma yoki Click bo'lsa, izohga yozing: ofis pul bankka tushganda kiritadi.</p>`}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" data-a="dAllCash">Hammasi naqd</button><button class="btn sm" type="button" data-a="dAllDebt">Hammasi qarzga</button></div>
    <p id="d_rest" style="margin:0"></p>
    <label class="fld"><span>Izoh</span><textarea id="o_note" rows="2">${esc(o.note || '')}</textarea></label></div>
    <div class="sh-f"><span class="tot">Jami: <b id="o_tot">0</b> so'm</span><button class="btn danger" data-a="oCancel" data-id="${esc(o.id)}">Bekor qilish</button><button class="btn pri" data-a="dSave">Yetkazildi</button></div>`);
  phRender(); recalc();
}
async function dSave(btn) {
  const d = S.dl, o = D.orders.find(x => x.id === d.id), items = readItems(true), ph = S.ph?.photo;
  if (!items.some(i => i.qty > 0) && !(o.bonus_manual && itemsOf(o).length)) return toast("Miqdor kiritilmagan. Buyurtma bekor bo'lsa, «Bekor qilish»ni bosing", 1);
  if (d.need && !ph && !d.visit) return toast('Topshirish rasmini oling: «Kamerani ochish»', 1);
  // the office without a photo: a reason (with «Boshqa», its own words)
  let np = '';
  if (isBoss() && D.settings.photo_deliver !== false && !ph && !d.visit) {
    const s = $('#d_np')?.value || '';
    np = npOf(s, ($('#d_npo')?.value || '').trim());
    if (!np) { $(s === 'Boshqa' ? '#d_npo' : '#d_np')?.focus(); return toast(s === 'Boshqa' ? '«Boshqa»: qanday sabab — yozing' : 'Rasm olinmagan: sababini tanlang', 1); }
  }
  const pays = { cash: amt0($('#pc').value), transfer: amt0($('#pt')?.value), click: amt0($('#pk')?.value) };
  if (Object.values(pays).some(v => !Number.isFinite(v))) return toast("Summani to'g'ri yozing: masalan 500000 yoki 500 000", 1);
  // more than ordered is a new order (the server refuses it too)
  const over = isBoss() ? null : items.find(i => i.qty > (+itemsOf(d.o).find(x => x.product_id === i.product_id)?.qty || 0));
  if (over) return toast(`«${pShort(over.product_id)}»: buyurtmada ${fm(+itemsOf(d.o).find(x => x.product_id === over.product_id)?.qty || 0)} ta. Ko'prog'iga yangi buyurtma yozing`, 1);
  if (Object.values(pays).some(v => v < 0)) return toast("To'lov manfiy bo'lishi mumkin emas", 1);
  await busy(btn, async () => {
    if (ph && !d.visit) {
      if (!d.path) d.path = await uploadPhoto(ph);
      const p = d.pos;
      d.visit = await addRow('visits', { client_id: o.client_id, kind: 'delivery', order_id: o.id, lat: p?.lat ?? null, lng: p?.lng ?? null, accuracy: p ? Math.round(p.acc) : null, photo: d.path, phash: ph.bits });
      // kept: if the next step fails, a retry reuses this photo instead of tripping the "photo already used" check
    }
    const sent = d.sent; d.sent = true;
    try { await q(sb.rpc('deliver_order', { p: { id: o.id, seen: d.o.updated_at || d.o.created_at, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), pays, note: $('#o_note').value.trim(), visit_id: d.visit, ...(np ? { nophoto_reason: np } : {}) } })); }
    catch (e) { // pressed again after a lost answer: the first sending delivered it
      const x = sent && (await sb.from('orders').select('status, delivered_by').eq('id', o.id).maybeSingle()).data;
      if (!(x && x.status === 'delivered' && x.delivered_by === S.me?.id)) throw e;
    }
    notifyShop('order', o.id, o.client_id);
    tmpOrder({ ...o, status: 'delivered', delivered_at: new Date().toISOString(), delivered_by: S.me.id, total: recalc(), order_items: itemsOf(o).map(i => ({ ...i, qty: items.find(x => x.product_id === i.product_id)?.qty ?? i.qty })), nophoto_reason: np || null });
    closeSheet(); toast(`Yetkazildi: ${o.no}`); render(); await saved('orders', 'debts', 'visits', 'pays', 'cash', 'stock'); render();
  });
}
function cancelSheet(id) {
  const o = D.orders.find(x => x.id === id); S.onClose?.(); S.onClose = null;
  openSheet(`${shHead('Buyurtmani bekor qilish')}<div class="sh-b"><p style="margin:0"><b>${esc(cName(o.client_id))}</b> · ${esc(o.no)} · ${fm(o.total)} so'm</p>
    ${o.status === 'delivered' ? `<p class="note" style="margin:0">Yetkazilgan buyurtma bekor qilinsa, mollar omborga qaytgan hisoblanadi va do'kon qarzi kamayadi; olingan to'lovlar qoladi. Faqat xato yozilgan bo'lsa bekor qiling; mol qaytsa — «Qaytarish» yozing.</p>` : ''}
    <label class="fld"><span>Sababi</span><select id="cr">${opts(rsn('cancel').map(x => [x, x]), rsn('cancel')[0])}</select></label>
    <label class="fld"><span>Izoh</span><textarea id="crn" rows="2"></textarea></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="oCancelSave" data-id="${esc(o.id)}">Bekor qilish</button></div>`);
}

/* returns and exchanges: an agent (or the office) writes one, the driver or the office takes the goods back */
const rBadge = s => `<span class="bdg ${s === 'done' ? 'ok' : s === 'cancelled' ? 'bad' : 'warn'}">${RST[s] || s}</span>`;
const rItems = r => (r.return_items || []).map(i => `${pShort(i.product_id)} × ${fm(i.qty)}`).join(', ');
const rCard = r => `<button class="card${r.status === 'cancelled' ? ' stale' : ''}" data-a="rtOpen" data-id="${esc(r.id)}"><div class="t"><b>${esc(cName(r.client_id))}</b><span>${rBadge(r.status)}${HAS.qb && r.status === 'done' ? (D.rpend.some(x => x.return_id === r.id) ? ' <span class="bdg warn">Mashinada</span>' : qbAccOf(r) ? ' <span class="bdg ok">Omborda</span>' : '') : ''}</span></div>
  <div class="m">${esc(r.no)} · ${dFull(r.date)} · ${RK[r.kind] || ''}${r.reason ? ' · ' + esc(r.reason) : ''}</div><div class="m">${esc(rItems(r))}</div>
  <div class="s"><small class="mut">${esc([r.agent_id && 'Agent: ' + sName(r.agent_id), r.driver_id && 'Dostavshik: ' + sName(r.driver_id)].filter(Boolean).join(' · '))}</small>${r.kind === 'return' ? `<b>${fm(r.total)}</b>` : ''}</div></button>`;
VIEWS.qaytarish = {
  html() {
    const f = S.f.q, boss = isBoss(), drv = S.role === 'driver';
    const l = D.rets.filter(r => (!f.st || r.status === f.st) && (!drv || (r.driver_id === S.me.id && (r.status === 'new' || M.clients.has(r.client_id)))));
    const credit = sum(l.filter(r => r.status === 'done'), r => r.total);
    return `<div class="vh"><h1>${drv ? 'Qaytarishlar' : 'Qaytarish va almashtirish'}</h1>${drv ? '' : '<button class="btn pri" data-a="rtNew">+ Qaytarish</button>'}</div>
      <div class="tools">${boss ? `<select id="q_m" aria-label="Oy">${monthOpts(f.m)}</select>` : ''}
      <div class="seg" role="group" aria-label="Holat">${[['', 'Hammasi'], ['new', 'Kutilmoqda'], ['done', 'Olingan'], ['cancelled', 'Bekor']].map(([k, t]) => `<button data-a="rtSt" data-id="${k}" class="${f.st === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <p class="sumline"><span>Jami: <b>${l.length}</b></span><span>Kutilmoqda: <b>${l.filter(r => r.status === 'new').length}</b></span><span>Olingan qaytarishlar: <b>${fm(credit)}</b> so'm</span></p>
      <p class="mut" style="margin-top:0;font-size:14px">${drv ? "Sizga berilgan qaytarishlar: do'kondan mollarni olib, «Mollarni oldim»ni bosing." : boss ? `${monthName(f.m)} va hali kutilayotganlar.` : "So'nggi 30 kun va hali kutilayotganlar."} Qaytarish do'kon qarzini kamaytiradi, almashtirishda pul o'zgarmaydi.</p>
      <div class="cards">${l.map(rCard).join('') || '<p class="empty">Qaytarish yo\'q</p>'}</div>`;
  },
};
function retSheet(id, preset = {}) {
  const r = id ? D.rets.find(x => x.id === id) : null; if (id && !r) return;
  const boss = isBoss(), ag = S.role === 'agent', drv = S.role === 'driver', me = S.me.id;
  const od = !r && preset.order_id ? D.orders.find(o => o.id === preset.order_id) || S.rtOd?.get(preset.order_id) : null, oid = r?.order_id || od?.id || '';
  const edit = r ? r.status === 'new' && (boss || (ag && r.created_by === me)) : boss || ag;
  if (edit && !ready(() => retSheet(id, preset), [...(boss ? ['ref', 'clients'] : []), ...(id ? ['rets'] : [])], ['ref', 'reasons'])) return;   // its prices and reasons come from them
  const fin = !!r && r.status === 'new' && !edit && drv && r.driver_id === me;
  S.od = { id: r?.id || '', client_id: r?.client_id || od?.client_id || preset.client_id || '', pick: '', ro: !edit || !!oid, order_id: oid, ret: true };
  S.od.pcid = S.od.client_id;
  const kind = r?.kind || 'return', oNo = (od || D.orders.find(o => o.id === oid) || S.rtOd?.get(oid))?.no;
  // an order return lists that order's products at its prices; otherwise the catalogue at the shop's prices
  const list = r ? r.return_items || [] : od ? itemsOf(od).map(i => ({ product_id: i.product_id, qty: 0, price: +i.bonus > 0 ? Math.round(+i.qty * +i.price / (+i.qty + +i.bonus) * 100) / 100 : i.price })) : [];
  const reasons = [...new Set([...rsn('return'), ...(r?.reason ? [r.reason] : [])])];
  const dis = edit ? '' : ' disabled';
  openSheet(`${shHead(r ? `${RK[r.kind]} ${r.no}` : 'Qaytarish yoki almashtirish')}<div class="sh-b">
    ${r ? `<div>${rBadge(r.status)}</div>` : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    ${oid ? `<p class="mut" style="margin:0;font-size:14px">Buyurtma${oNo ? ' ' + esc(oNo) : ''} bo'yicha: narxlar o'sha buyurtmadan (bonusli mol o'rtacha narxda: summa ÷ bonus bilan birga soni), yetkazilganidan ko'p qaytarib bo'lmaydi.</p>` : !r ? '<div id="r_ord"></div>' : ''}
    <div class="row2"><label class="fld"><span>Turi</span><select id="r_kind"${dis}>${opts(Object.entries(RK), kind)}</select></label>
      <label class="fld"><span>Sababi</span><select id="r_reason"${dis}>${opts(reasons.map(x => [x, x]), r?.reason || reasons[0])}</select></label></div>
    ${boss ? `<div class="row2"><label class="fld"><span>Sana</span><input type="date" id="r_date" value="${esc(r?.date || today())}"${edit ? '' : ' readonly'}></label>
      <label class="fld"><span>Dostavshik (mollarni olib keladi)</span><select id="o_dr"${dis}>${opts(staffBy('driver').map(s => [s.id, s.name]), r ? r.driver_id || '' : M.clients.get(S.od.client_id)?.driver_id || '', 'Biriktirilmagan')}</select></label></div>
      <label class="chk"><input type="checkbox" id="r_restock"${(r ? r.restock : kind === 'return') ? ' checked' : ''}${dis}> ${HAS.qb ? "Mollar sotishga yaroqli bo'lsa kerak (omborda qabulda sanab tekshiriladi)" : 'Qaytgan mollar sotishga yaroqli: omborga qaytadi'}</label>` : ''}
    <div class="fld"><span>${fin ? "Olingan miqdor (kam bo'lsa tuzating)" : 'Mahsulotlar'}</span>${itemsHtml(list, { editPrice: edit && boss && !oid, ro: !edit && !fin, only: !!oid || !edit })}</div>
    <p class="mut" id="r_hint" style="margin:0;font-size:13px">${rHint(kind)}</p>
    <label class="fld"><span>Izoh</span><textarea id="r_note" rows="2"${edit || fin ? '' : ' readonly'}>${esc(r?.note || '')}</textarea></label>
    ${r?.status === 'cancelled' && r.cancel_reason ? `<p class="note red">Bekor qilish sababi: ${esc(r.cancel_reason)}</p>` : ''}${r && HAS.qb && r.status === 'done' ? qbWhere(r) : ''}
    ${r ? `<p class="mut" style="font-size:13px;margin:0">Yozildi: ${tm(r.created_at)}${r.created_by ? ' · ' + esc(sName(r.created_by)) : ''}${r.done_at ? `<br>Olindi: ${tm(r.done_at)}${r.done_by ? ' · ' + esc(sName(r.done_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot">Qiymati: <b id="o_tot">0</b> so'm</span>
    ${r && r.status !== 'cancelled' && (boss || (r.status === 'new' && (r.created_by === me || r.driver_id === me))) ? `<button class="btn danger" data-a="rtCancel" data-id="${esc(r.id)}">Bekor qilish</button>` : ''}
    ${edit ? `<button class="btn" data-a="close">Yopish</button><button class="btn${boss ? '' : ' pri'}" data-a="rtSave">Saqlash</button>${boss ? '<button class="btn pri" data-a="rtSave" data-id="done">Olindi</button>' : ''}`
      : fin ? `<button class="btn" data-a="close">Yopish</button><button class="btn pri" data-a="rtFinish" data-id="${esc(r.id)}">Mollarni oldim</button>` : '<button class="btn" data-a="close">Yopish</button>'}</div>`);
  recalc();
  if (!r && !oid) rtOrders(S.od.client_id);
}
// a new return may be tied to one of the shop's delivered orders (last 90 days): then its prices and quantities come from it
async function rtOrders(cid) {
  const box = $('#r_ord'); if (!box) return;
  box.innerHTML = ''; if (!cid) return;
  try {
    const l = await q(sb.from('orders').select('*, order_items(*)').eq('client_id', cid).eq('status', 'delivered').gte('date', ymd(new Date(Date.now() - 90 * 864e5))).order('date', { ascending: false }).limit(20));
    if (S.od?.client_id !== cid || !$('#r_ord')) return;
    S.rtOd = new Map(l.map(o => [o.id, o]));
    $('#r_ord').innerHTML = l.length ? `<label class="fld"><span>Buyurtma bo'yicha (ixtiyoriy)</span><select id="r_oid">${opts(l.map(o => [o.id, `${o.no} · ${dFull(o.date)} · ${fm(o.total)} so'm`]), '', 'Buyurtmasiz')}</select></label>` : '';
  } catch { /* the list is only a help: without it the return is written without an order */ }
}
const rHint = k => k === 'exchange' ? "Almashtirish: yaroqsiz mol o'rniga shuncha yangi mol beriladi, pul o'zgarmaydi." : "Qaytarish: do'kon qarzi mollar qiymaticha kamayadi (naqd pul qaytarilmaydi).";
async function rtSave(btn, done) {
  const d = S.od, items = readItems();
  if (!d.client_id) return toast('Mijozni tanlang', 1);
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.length) return toast('Kamida bitta mahsulot sonini kiriting', 1);
  const p = { id: d.id || null, client_id: d.client_id, order_id: d.order_id || null, kind: $('#r_kind').value, reason: $('#r_reason').value, note: $('#r_note').value.trim(), items };
  if (isBoss()) Object.assign(p, { driver_id: $('#o_dr').value, restock: $('#r_restock').checked, date: $('#r_date').value || today(), done: !!done });
  if (done && !(await ask(`Mollar qaytib keldimi?${p.kind === 'return' ? ` Do'kon qarzi ${fm(recalc())} so'mga kamayadi.` : ''}`))) return;
  await busy(btn, async () => { await rpcOnce('save_return', p); closeSheet(); toast(done ? 'Olindi' : d.id ? 'Saqlandi' : 'Qaytarish yozildi'); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : [])); render(); });
}
async function rtFinish(id, btn) {
  const items = readItems(true), r = D.rets.find(x => x.id === id), was = new Map((r?.return_items || []).map(i => [i.product_id, +i.qty]));
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.some(i => i.qty > 0)) return toast("Miqdor kiritilmagan. Qaytarish bo'lmasa, «Bekor qilish»ni bosing", 1);
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lishi mumkin emas", 1);
  const over = items.find(i => i.qty > (was.get(i.product_id) || 0) + 1e-9);
  if (over) return toast(`«${pShort(over.product_id)}»: so'ralgani ${fm(was.get(over.product_id) || 0)}, undan ko'p qabul qilib bo'lmaydi. Ko'proq bo'lsa, ofisga ayting.`, 1);
  await busy(btn, async () => { await q(sb.rpc('finish_return', { p: { id, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), note: $('#r_note').value.trim() } }));
    closeSheet(); toast('Mollar qabul qilindi'); await saved('rets', 'debts', 'stock', ...(HAS.qb ? ['rpend'] : [])); render(); });
}
// a return taken back (0021): its goods are in the van until the office takes them in
const qbAccOf = r => isBoss() ? D.racc.find(a => !a.cancelled_at && (a.ret_accept_items || []).some(i => i.active && i.return_id === r.id)) : null;
const qbWhere = r => { const a = qbAccOf(r);
  return D.rpend.some(x => x.return_id === r.id) ? '<p class="note" style="margin:0">Mollar hali mashinada: omborga qabul qilinmagan.</p>'
    : a ? `<p class="mut" style="margin:0;font-size:13px">Omborga qabul qilingan: ${esc(a.no)} · ${tm(a.created_at)}</p>` : ''; };
function rtCancelSheet(id) {
  const r = D.rets.find(x => x.id === id); if (!r) return;
  openSheet(`${shHead('Qaytarishni bekor qilish')}<div class="sh-b"><p style="margin:0"><b>${esc(cName(r.client_id))}</b> · ${esc(r.no)}${r.kind === 'return' ? ` · ${fm(r.total)} so'm` : ''}</p>
    ${r.status !== 'done' ? '' : HAS.qb && qbAccOf(r) ? `<p class="note red" style="margin:0">Bu qaytarishning mollari omborga qabul qilingan (${esc(qbAccOf(r).no)}): avval «Ombor → Brak ombori»da o'sha qabulni bekor qiling (rahbar).</p>`
      : HAS.qb && D.rpend.some(x => x.return_id === r.id) ? `<p class="note red" style="margin:0">Mollar olingan, hali mashinada: bekor qilinsa, do'kon qarzi avvalgi holiga qaytadi, mollar omborga qabul qilinmaydi.</p>`
      : `<p class="note red" style="margin:0">Bu qaytarish qabul qilingan: bekor qilinsa, do'kon qarzi va ombor qoldig'i avvalgi holiga qaytadi.</p>`}
    <label class="fld"><span>Sababi</span><select id="cr">${opts(rsn('cancel').map(x => [x, x]), rsn('cancel')[0])}</select></label>
    <label class="fld"><span>Izoh</span><textarea id="crn" rows="2"></textarea></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="rtCancelSave" data-id="${esc(r.id)}">Bekor qilish</button></div>`);
}

/* office: visits by person and day */
// distance moved by GPS, counted as on the server (track_km): GPS wobbles by tens of metres, so only a move of 40 m or
// more from the last counted point counts; a point less accurate than 60 m is left out, and so is a jump (faster than
// 150 km/h from the good point just before it)
function trackKm(pts) {
  let s = 0, a = null, pv = null;
  for (const p of pts) {
    if ((p.accuracy ?? 0) > 60) continue;
    if (!a) { a = pv = p; continue; }
    if (km([pv.lat, pv.lng], [p.lat, p.lng]) / Math.max((new Date(p.at) - new Date(pv.at)) / 3600e3, 1 / 3600) > 150) continue;
    pv = p;
    const d = km([a.lat, a.lng], [p.lat, p.lng]);
    if (d >= 0.04) { s += d; a = p; }
  }
  return s;
}
const roadK = () => +D.settings?.road_k || 1.3;
// the distance the day's route needs: the shops in the order they were visited (a driver from the warehouse and back),
// straight lines times the road factor (roads are longer than straight lines)
function routeKm(id) {
  const [a, b] = dayRange(S.f.v.date), A = +new Date(a), B = +new Date(b), seen = new Set();
  const st = [...D.visits.filter(v => v.staff_id === id).map(v => [v.at, v.client_id]),
    ...D.orders.filter(o => o.driver_id === id && o.status === 'delivered' && o.delivered_at && +new Date(o.delivered_at) >= A && +new Date(o.delivered_at) < B).map(o => [o.delivered_at, o.client_id])];
  const pts = st.sort((x, y) => new Date(x[0]) - new Date(y[0]))
    .map(x => M.clients.get(x[1])).filter(c => hasLL(c) && !seen.has(c.id) && seen.add(c.id)).map(c => [+c.lat, +c.lng]);
  if (!pts.length) return 0;
  if (M.staff.get(id)?.role === 'driver' && hasDepot()) { const w = [+D.settings.depot_lat, +D.settings.depot_lng]; pts.unshift(w); pts.push(w); }
  let s = 0; for (let i = 1; i < pts.length; i++) s += km(pts[i - 1], pts[i]);
  return s * roadK();
}
VIEWS.tashrif = {
  html() {
    const f = S.f.v, field = D.staff.filter(s => s.role === 'agent' || s.role === 'driver');
    const vs = D.visits.filter(v => (!f.st || v.staff_id === f.st) && (!f.q || (f.q === 'ok' ? v.verified : !v.verified))), kv = D.visits.filter(v => !f.st || v.staff_id === f.st);
    const by = new Map(); for (const v of D.visits) { const a = by.get(v.staff_id) || []; a.push(v); by.set(v.staff_id, a); }
    const path = id => D.locs.filter(l => l.staff_id === id);
    const kmOf = id => trackKm(path(id));
    const rows = field.map(s => { const a = by.get(s.id) || []; return { s, a, ok: a.filter(v => v.verified).length, first: a.at(-1)?.at, last: a[0]?.at, km: kmOf(s.id), rk: routeKm(s.id), seen: path(s.id).at(-1)?.at }; }).filter(r => r.a.length || r.seen || r.s.active);
    return `<div class="vh"><h1>Borilgan joylar</h1></div>
      <div class="tools"><label class="fld"><span>Sana</span><input type="date" id="v_date" value="${esc(f.date)}" max="${today()}"></label>
      <label class="fld"><span>Xodim</span><select id="v_st">${opts(field.map(s => [s.id, `${s.name} (${RL[s.role]})`]), f.st, 'Hammasi')}</select></label>
      <div class="seg" role="group" aria-label="GPS">${[['', 'Hammasi'], ['ok', 'GPS tasdiqlangan'], ['no', 'Tasdiqlanmagan']].map(([v, t]) => `<button data-a="vq" data-id="${v}" class="${f.q === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="kpis"><div class="kpi"><span>Tashriflar</span><b>${kv.length}</b></div><div class="kpi"><span>GPS tasdiqlangan</span><b class="acc">${kv.filter(v => v.verified).length}</b></div>
      <div class="kpi"><span>Do'konlar</span><b>${new Set(kv.map(v => v.client_id)).size}</b></div><div class="kpi"><span>${f.st ? "Yurgan yo'li (GPS)" : 'Xodimlar'}</span><b>${f.st ? kmOf(f.st).toFixed(1) + ' km' : by.size}</b></div>
      ${f.st ? `<div class="kpi"><span>Marshrut bo'yicha</span><b>~${routeKm(f.st).toFixed(1)} km</b><small>${M.staff.get(f.st)?.role === 'driver' && hasDepot() ? "ombor → do'konlar → ombor" : "do'konlar orasida"}, borgan tartibida; to'g'ri chiziq × ${String(roadK()).replace('.', ',')}</small></div>` : ''}</div>
      <div class="sec"><h2>Xodimlar bo'yicha</h2><div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Tashrif</th><th class="n">GPS ✓</th><th>Birinchi</th><th>Oxirgi</th><th class="n">Yurgan yo'li (GPS)</th><th class="n">Marshrut bo'yicha</th><th>Oxirgi joylashuv</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="click" data-a="vSt" data-id="${esc(r.s.id)}"><td><b>${esc(r.s.name)}</b> <span class="tag">${RL[r.s.role]}</span></td><td class="n">${r.a.length}</td><td class="n">${r.ok}</td><td>${hm(r.first)}</td><td>${hm(r.last)}</td><td class="n">${r.km ? r.km.toFixed(1) + ' km' : '—'}</td><td class="n">${r.rk ? '~' + r.rk.toFixed(1) + ' km' : '—'}</td><td>${r.seen ? hm(r.seen) : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="mut">Ma\'lumot yo\'q</td></tr>'}</tbody></table></div></div>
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
const CF = { c_dist: 'dist', c_cat: 'cat', c_ag: 'ag', c_day: 'day', c_st: 'st', c_fl: 'loc' }; // filter selects → S.f.c keys
// the shops on screen: search, territory, category, agent (or a Sales Doctor agent not yet given to anyone), visit day, location, active
const newShops = () => D.clients.filter(c => c.approved === false && c.active !== false);
// equipment standing at a shop, on its card
function eqOfShop(cid, give) {
  const l = D.equip.filter(e => e.client_id === cid && e.state !== 'off'); if (!l.length && !give) return '';
  return `<div class="fld"><span>Jihozlar</span><div>${l.length ? '' : '<span class="mut">Berilmagan</span>'}${l.map(e => `${isBoss() ? `<a href="#jihoz" data-a="eqOpen" data-id="${esc(e.id)}">` : ''}<b>${esc(e.name)}</b>${isBoss() ? '</a>' : ''}${e.serial ? ` <small>№ ${esc(e.serial)}</small>` : ''} <span class="bdg ${EQS[e.state][0]}">${EQS[e.state][1]}</span>${e.since ? ` <small class="mut">${dFull(e.since)} dan</small>` : ''}`).join('<br>')}${give ? ` <button class="btn sm" data-a="eqGive" data-id="${esc(cid)}">Jihoz berish</button>` : ''}</div></div>`;
}
// two cards of one shop: everything of the second goes to the first (rahbar)
function mergeSheet(id) {
  const c = M.clients.get(id); if (!c) return;
  openSheet(`${shHead("Do'konlarni birlashtirish")}<div class="sh-b">
    <p style="margin:0">Qoladigan do'kon: <b>${esc(c.name)}</b>${cAddr(c) ? ` · ${esc(cAddr(c))}` : ''}${c.phone ? ` · ${esc(c.phone)}` : ''}</p>
    <div class="fld"><span>Shunga qo'shiladigan takror karta</span><input id="mg_q" placeholder="Nomi, manzil yoki telefon bo'yicha qidirish" data-not="${esc(id)}"><select id="mg_c">${opts([], '', 'Avval qidiring')}</select></div>
    <p class="note" style="margin:0">Ikkinchi kartaning buyurtmalari, to'lovlari, qaytarishlari, tashriflari, vazifalari, Telegram ulanishi, jihozlari va eski qarzi «${esc(c.name)}»ga o'tadi; bo'sh maydonlari (telefon, manzil, joylashuv) ikkinchisidan olinadi. Ikkinchi karta faol emas bo'lib qoladi. Buni ortga qaytarib bo'lmaydi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="mgSave" data-id="${esc(id)}">Birlashtirish</button></div>`);
  $('#mg_q').focus();
}
// a shop picked by typing part of its name, address or phone: the select lists what matches
function shopPick(inp, sel, none, extra = []) {
  const s = inp.value.trim().toLowerCase(), cur = sel.value, not = inp.dataset.not;
  const l = s.length < 2 ? [] : D.clients.filter(c => c.id !== not && !c.merged_into && `${c.name} ${c.firm || ''} ${c.address || ''} ${c.phone || ''}`.toLowerCase().includes(s)).slice(0, 40);
  const keep = cur && !extra.some(([k]) => k === cur) && !l.some(c => c.id === cur) && M.clients.get(cur) ? [M.clients.get(cur)] : [];
  sel.innerHTML = opts([...extra, ...[...keep, ...l].map(c => [c.id, `${c.name}${c.active === false ? ' (arxivda)' : ''}${cAddr(c) ? ' · ' + cAddr(c) : ''}${c.phone ? ' · ' + c.phone : ''}`])], cur, l.length && !cur ? `Topildi: ${l.length} ta — tanlang` : none);
}
function clientsF() {
  const f = S.f.c, qq = f.q.trim().toLowerCase(), ag = S.role === 'agent', day = ag && f.who === 'today' ? isoDay() : +f.day || 0;
  return D.clients.filter(c => (!qq || [c.name, c.firm, c.contact, c.phone, c.phone2, c.address, c.landmark, c.inn, c.ext_id, chName(c)].join(' ').toLowerCase().includes(qq))
    && (!f.dist || c.district === f.dist) && (!f.cat || (f.cat === '-' ? !c.category_id : c.category_id === f.cat))
    && (!ag || f.who === 'all' || isMine(c)) && (!day || cDays(c, ag ? S.me.id : null).includes(day))
    && (ag || !f.ag || (f.ag === '-' ? !c.agent_id : f.ag.startsWith('sd:') ? !c.agent_id && c.sd_agent === f.ag.slice(3)
      : f.ag.startsWith('sd2:') ? !c.agent2_id && c.sd_agent2 === f.ag.slice(4) : c.agent_id === f.ag || c.agent2_id === f.ag))
    && (!f.loc || (f.loc === 'yes') === hasLL(c))
    && (isBoss() ? f.st === 'all' || (f.st === 'new' ? c.approved === false && c.active !== false : (f.st === 'off') === (c.active === false))
      : c.active !== false || (S.role === 'driver' && c.kind === 'active')));   // a driver still sees a shop he delivers to
}
// the chains to pick from: those on, and the shop's own even if it is off
// (a chain made on another phone that has not come here yet stays picked, not dropped on saving)
const chOpts = cur => opts([...D.chains.filter(x => x.active || x.id === cur).map(x => [x.id, x.name]), ...(cur && !M.chains.has(cur) ? [[cur, 'Tarmoq (yangilanmoqda…)']] : [])], cur || '', "Yo'q");
// a chain's name as kept: no spaces at the ends, one space between words (as the database compares them)
const chNorm = s => s.trim().replace(/\s+/g, ' ');
// a chain's branches (office): each with its own person in charge, phone, debt and last order; a branch opens its own card or act
function chainSheet(id) {
  const ch = M.chains.get(id); if (!ch) return;
  const l = D.clients.filter(c => c.chain_id === id && !c.merged_into).sort((a, b) => (a.active === false) - (b.active === false) || a.name.localeCompare(b.name));
  const tot = sum(l, c => Math.max(0, debtOf(c.id))), miss = l.filter(c => !c.contact || !c.phone).length;
  openSheet(`${shHead('Tarmoq: ' + ch.name)}<div class="sh-b">
    <p class="mut" style="margin:0">${l.length} ta filial · qarz jami <b class="${tot > 0.5 ? 'red' : ''}">${fm(tot)}</b> so'm. Har filialning qarzi va hisobi alohida.</p>
    ${miss ? `<p class="note" style="margin:0">${miss} ta filialda mas'ul shaxs yoki telefon yozilmagan: kartasini ochib yozing.</p>` : ''}
    ${l.length ? l.map(c => { const lo = D.lastOrd.get(c.id), dv = debtOf(c.id);
      return `<div class="card"><div class="t"><b>${esc(c.name)}</b><span>${c.active === false ? '<span class="bdg bad">Arxivda</span>' : ''}</span></div>
        <div class="m">${esc(cAddr(c) || '—')}</div>
        <div class="m">Mas'ul: ${c.contact ? esc(c.contact) : `<span class="red">yozilmagan</span>`} · ${c.phone ? telA(c.phone) : `<span class="red">telefon yo'q</span>`}</div>
        <div class="m">${dv > 0.5 ? `<span class="red">Qarz: ${fm(dv)} so'm</span>` : dv < -0.5 ? `Avans: ${fm(-dv)} so'm` : "Qarzi yo'q"}${lo ? ' · oxirgi buyurtma ' + dFull(lo) : ''}</div>
        <div class="tools" style="margin:6px 0 0"><button class="btn sm" data-a="cEdit" data-id="${esc(c.id)}">Kartasi</button><button class="btn sm" data-a="chAct" data-id="${esc(c.id)}">Tarixi (solishtirma dalolatnoma)</button></div></div>`; }).join('')
      : `<p class="empty">Hali filial yo'q: do'kon kartasida «Tarmoq»ni tanlang.</p>`}
  </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button></div>`);
}
// a shop's chain («Tarmoq»), by name ('' when it has none)
const chName = c => (c?.chain_id && M.chains.get(c.chain_id)?.name) || '';
const cCard = (c, vis, ord) => { const dv = debtOf(c.id), days = cDays(c, S.role === 'agent' ? S.me.id : null), cat = S.role === 'driver' ? '' : M.cats.get(c.category_id)?.name;
  return `<button class="card${c.active === false ? ' stale' : ''}" data-a="cEdit" data-id="${esc(c.id)}"><div class="t"><b>${esc(c.name)}</b><span>${c.active === false && !c.merged_into ? '<span class="bdg bad">Arxivda</span> ' : ''}${c.ctype ? `<span class="tag">${esc(c.ctype)}</span> ` : ''}${vis.has(c.id) ? '<span class="bdg ok">Borildi</span> ' : ''}${ord.has(c.id) ? '<span class="bdg ok">Buyurtma</span> ' : ''}${c.kind === 'active' ? '<span class="tag">Yetkazish</span> ' : c.kind === 'fixed' ? '<span class="tag">Doimiy</span> ' : ''}${hasLL(c) ? '' : '<span class="bdg warn">Joylashuvsiz</span>'}${c.approved === false ? ' <span class="bdg warn">Tasdiqlanmagan</span>' : ''}${c.merged_into ? ' <span class="bdg">Birlashtirilgan</span>' : ''}</span></div>
    ${c.firm ? `<div class="m">${esc(c.firm)}</div>` : ''}<div class="m">${esc(cAddr(c) || '—')}</div>
    <div class="m">${esc([cat, chName(c) && 'Tarmoq: ' + chName(c), c.contact, c.phone].filter(Boolean).join(' · '))}${isBoss() ? (c.agent_id ? ' · Agent: ' + esc(sName(c.agent_id)) : c.sd_agent ? ' · SD: ' + esc(c.sd_agent) : '') : ''}${days.length ? ' · Kunlar: ' + daysTxt(days) : ''}</div>
    ${isBoss() && c.active === false ? `<div class="m">${c.merged_into ? `Birlashtirilgan: «${esc(cName(c.merged_into))}»` : esc(archLine(c.id))}</div>` : ''}
    ${dv > 0.5 ? `<div class="s"><small class="red">Qarz: ${fm(dv)} so'm${c.debt_limit != null ? ` · limit ${fm(c.debt_limit)}` : ''}</small></div>` : ''}</button>`; };
VIEWS.mijoz = {
  html() {
    const f = S.f.c, ag = S.role === 'agent', boss = isBoss(), list = clientsF(), canAdd = boss || ag, me = S.me.id, td = today();
    const vis = new Set(D.visits.filter(v => v.date === td && (boss || v.staff_id === me)).map(v => v.client_id));
    const ord = new Set(D.orders.filter(o => o.date === td && o.status !== 'cancelled' && (boss || o.agent_id === me)).map(o => o.client_id));
    const plan = ag ? D.clients.filter(c => c.active !== false && cDays(c, me).includes(isoDay())) : [];
    // Sales Doctor agents whose shops nobody here has taken yet: pick one, then «birdan o'zgartirish» gives them to a staff member
    const sdAg = boss ? [...new Set(D.clients.filter(c => !c.agent_id && c.sd_agent).map(c => c.sd_agent))].sort() : [];
    const sdAg2 = boss ? [...new Set(D.clients.filter(c => !c.agent2_id && c.sd_agent2).map(c => c.sd_agent2))].sort() : [];
    return `<div class="vh"><h1>${ag ? 'Mijozlarim' : 'Mijozlar'}</h1>${canAdd ? '<button class="btn pri" data-a="cNew">+ Yangi mijoz</button>' : ''}${boss ? `<button class="btn" data-a="cImp">Sales Doctor'dan yuklash</button><button class="btn" data-a="cXls">Excel'ga</button>` : ''}</div>
      ${ag ? `<div class="tools"><div class="seg" role="group" aria-label="Qaysi do'konlar">${[['mine', 'Meniki'], ['today', `Bugungi reja (${plan.length})`]].map(([k, t]) => `<button data-a="cWho" data-id="${k}" class="${f.who === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
        ${f.who === 'today' ? `<p class="note">${DAYN[isoDay() - 1]}: rejada <b>${plan.length}</b> ta do'kon · borildi <b>${plan.filter(c => vis.has(c.id)).length}</b> · buyurtma olindi <b>${plan.filter(c => ord.has(c.id)).length}</b></p>` : ''}` : ''}
      ${S.role === 'driver' ? `<p class="note">Sizga biriktirilgan do'konlar, yetkazish va qaytarishingiz bor do'konlar, hamda oxirgi 7 kunda borgan do'konlaringiz.</p>` : ''}
      <div class="tools"><input type="search" id="c_q" placeholder="${S.role === 'driver' ? 'Nomi, telefon, manzil' : 'Nomi, firma, telefon, manzil, INN'}" aria-label="Qidirish" value="${esc(f.q)}">
      <select id="c_dist" aria-label="Hudud">${opts(terrNames(f.dist).map(d => [d, d]), f.dist, 'Barcha hududlar')}</select>
      ${D.cats.length && S.role !== 'driver' ? `<select id="c_cat" aria-label="Toifa">${opts([['-', 'Toifasiz'], ...D.cats.map(c => [c.id, c.name])], f.cat, 'Barcha toifalar')}</select>` : ''}
      ${boss ? `<select id="c_ag" aria-label="Agent">${opts([['-', 'Agentsiz'], ...staffBy('agent').map(s => [s.id, s.name]), ...sdAg.map(n => ['sd:' + n, 'Sales Doctor: ' + n]), ...sdAg2.map(n => ['sd2:' + n, 'Sales Doctor, 2-agent: ' + n])], f.ag, 'Barcha agentlar')}</select>
        <select id="c_day" aria-label="Tashrif kuni">${opts(DAYN.map((d, i) => [String(i + 1), d]), f.day, 'Har qanday kun')}</select>
        <select id="c_st" aria-label="Holat">${opts([['off', `Arxivda (${fm(D.clients.filter(c => c.active === false).length)})`], ['all', 'Faol va arxivdagi'], ...(HAS.eq ? [['new', 'Tasdiqlanmagan (yangi)']] : [])], f.st === 'on' ? '' : f.st || '', 'Faol')}</select>` : ''}
      <select id="c_fl" aria-label="Joylashuv">${opts([['yes', 'Joylashuvi bor'], ['no', 'Joylashuvsiz']], f.loc, 'Joylashuv: hammasi')}</select>
      <button class="btn" data-a="cMap">${f.map ? "Ro'yxat" : 'Xaritada'}</button></div>
      ${boss && HAS.eq && f.st !== 'new' && newShops().length ? `<p class="note">Agentlar qo'shgan, hali tasdiqlanmagan do'konlar: <b>${newShops().length}</b> <button class="btn sm" data-a="cNewOnes">Ko'rish</button></p>` : ''}
      <p class="sumline"><span>Jami: <b>${list.length}</b></span><span>Joylashuvi bor: <b>${list.filter(hasLL).length}</b></span>${boss && list.length ? `<button class="btn sm" data-a="cBulk">Shu ${list.length} ta do'konni birdan o'zgartirish</button>` : ''}</p>
      ${ag && f.who === 'mine' && !list.length && !f.q ? `<p class="note">Sizga hali do'kon biriktirilmagan: ofisga ayting.</p>` : ''}
      ${f.map ? '<div id="c_map" class="lmap"></div>' : `<div class="cards">${list.slice(0, 300).map(c => cCard(c, vis, ord)).join('') || '<p class="empty">Mijoz topilmadi</p>'}</div>${list.length > 300 ? '<p class="mut">Birinchi 300 tasi ko\'rsatildi: qidiruv yoki filtrdan foydalaning.</p>' : ''}`}`;
  },
  after() {
    if (!S.f.c.map) return;
    const list = clientsF().filter(hasLL), m = lmap('c_map', list.map(c => [+c.lat, +c.lng])); if (!m) return;
    const r = L.canvas({ padding: .3 }); // a canvas keeps a map of thousands of shops smooth
    for (const c of list) L.circleMarker([+c.lat, +c.lng], { renderer: r, radius: 6, color: '#fff', weight: 1.5, fillColor: c.active === false ? '#8a8f98' : '#1d2bd8', fillOpacity: 1 })
      .bindPopup(`<b>${esc(c.name)}</b><br>${esc(cAddr(c))}${isBoss() && c.agent_id ? '<br>Agent: ' + esc(sName(c.agent_id)) : ''}`).addTo(m);
  },
};
/* ---------- the agent's map «Xarita» (stage 29: stage 3g of the map, item 4; the owner's word of 21.12.2026) ----------
   His own shops around him (the database gives him no other), the nearest first. A dot's colour is today: in today's
   plan, an order taken today, another day; a shop with a debt has the dot's right half red. Zoomed in, the names stand
   by the dots (how the shop is written). A tap opens the shop: photos, address and landmark, the seller's phone, the
   debt, the last order, and the buttons to write an order, say «Keldim», go there and see its whole history.
   «Yo'lim»: the shops he picks for today, in the order the program proposes (the shortest way from where he is), or in
   his own once he moves one. Kept on this phone only, for today: the office does not see it. */
const YQ_C = { plan: '#6a4fd6', ord: '#1f8a4c', oth: '#2f7fd8', debt: '#d8343a' };
const yqKm = m => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
// today's marks: the shops of today's plan, visited today, an order taken today (by him: dated today, or written today for a later day)
function yqMarks() {
  const me = S.me?.id, td = today(), day = isoDay();
  return { vis: new Set(D.visits.filter(v => v.date === td && v.staff_id === me).map(v => v.client_id)),
    ord: new Set(D.orders.filter(o => (o.date === td || tkDay(o.created_at) === td) && o.status !== 'cancelled' && o.agent_id === me).map(o => o.client_id)),
    plan: c => cDays(c, me).includes(day) };
}
const yqMine = () => D.clients.filter(c => isMine(c) && c.active !== false && !c.merged_into);
// the shops on screen: the filter (all his, today's plan, with a debt) and the search; the nearest first, then today's plan, then by name
function yqList() {
  const f = S.f.y, qq = f.q.trim().toLowerCase(), k = yqMarks(), pos = S.pos;
  const l = yqMine().filter(c => (f.who !== 'today' || k.plan(c)) && (f.who !== 'debt' || debtOf(c.id) > 0.5)
    && (!qq || [c.name, c.firm, c.contact, c.phone, c.phone2, c.address, c.landmark, c.district].join(' ').toLowerCase().includes(qq)));
  const far = c => pos && hasLL(c) ? distM(pos, c) : Infinity;
  return { k, l: l.map(c => ({ c, m: far(c), p: k.plan(c) })).sort((a, b) => a.m - b.m || b.p - a.p || a.c.name.localeCompare(b.c.name)) };
}
const yqCol = (c, k) => k.ord.has(c.id) ? YQ_C.ord : k.plan(c) ? YQ_C.plan : YQ_C.oth;
// a dot: its colour, the right half red with a debt, the number of the shop in today's way
const yqDot = (c, k, n = '') => { const b = yqCol(c, k); return `<span class="dp${n ? ' n' : ''}" style="background:${debtOf(c.id) > 0.5 ? `linear-gradient(90deg,${b} 50%,${YQ_C.debt} 50%)` : b}">${n}</span>`; };
const yqIcon = (c, k, n) => L.divIcon({ className: '', html: yqDot(c, k, n), iconSize: null, iconAnchor: n ? [13, 13] : [9, 9] });
const yqGpsTxt = () => S.pos ? (S.pos.acc <= 100 ? `GPS ±${Math.round(S.pos.acc)} m` : `GPS zaif: ±${Math.round(S.pos.acc)} m`) : 'GPS kutilmoqda…';
const yqLeg = () => `<p class="yleg"><span><span class="dp" style="background:${YQ_C.plan}"></span> bugungi reja</span><span><span class="dp" style="background:${YQ_C.ord}"></span> bugun buyurtma olindi</span><span><span class="dp" style="background:${YQ_C.oth}"></span> boshqa kun</span><span><span class="dp" style="background:linear-gradient(90deg,${YQ_C.oth} 50%,${YQ_C.debt} 50%)"></span> qizil yarmi — qarzi bor</span></p>`;
function yqRow(c, m, k, no) {
  const lo = D.lastOrd.get(c.id), dv = debtOf(c.id), n = no.get(c.id) || '';
  return `<div class="yr"><button class="yb" data-a="yqOpen" data-id="${esc(c.id)}">${yqDot(c, k, n)}<span class="yt"><b>${esc(c.name)}</b>${k.plan(c) ? ' <span class="tag">Bugun</span>' : ''}${k.ord.has(c.id) ? ' <span class="tag">Buyurtma ✓</span>' : k.vis.has(c.id) ? ' <span class="tag">Borildi</span>' : ''}
    <small>${esc(cAddr(c) || '—')}</small><small>${lo ? 'Oxirgi buyurtma ' + dFull(lo) : "Buyurtma hali yo'q"}${dv > 0.5 ? ` · <span class="red">qarz ${fm(dv)}</span>` : ''}</small></span>${m < Infinity ? `<small class="yd">${yqKm(m)}</small>` : ''}</button>
    <button class="btn sm" data-a="yolTog" data-id="${esc(c.id)}" aria-pressed="${!!n}">${n ? "✓ Yo'lda" : "+ Yo'lga"}</button></div>`;
}
const YQ_MAX = 30;
function yqRows() {
  const { l, k } = yqList(), no = new Map(yolGet().stops.map((id, i) => [id, i + 1])), ll = l.filter(x => hasLL(x.c)), nl = l.filter(x => !hasLL(x.c));
  if (!l.length) return `<p class="empty">${S.f.y.q ? "Topilmadi: boshqacha yozib ko'ring" : yqMine().length ? "Bu ro'yxatda do'kon yo'q" : "Sizga hali do'kon biriktirilmagan: ofisga ayting"}</p>`;
  return `${ll.length ? `<div class="ylist">${ll.slice(0, YQ_MAX).map(x => yqRow(x.c, x.m, k, no)).join('')}</div>` : ''}
    ${ll.length > YQ_MAX ? `<p class="mut">Yana ${ll.length - YQ_MAX} ta uzoqroqda: kerakligini qidiruvga yozing yoki xaritada bosing.</p>` : ''}
    ${nl.length ? `<details class="ynl"${ll.length ? '' : ' open'}><summary>Joylashuvsiz: ${nl.length} ta do'kon</summary><p class="mut" style="margin:6px 0">Xaritada yo'q. Do'kon ichida turib kartasini oching va «Hozirgi joyim»ni bosing.</p><div class="ylist">${nl.map(x => yqRow(x.c, Infinity, k, no)).join('')}</div></details>` : ''}`;
}
/* ---------- the weekly plan («Haftalik reja», 0030): the program spreads an agent's shops over the days of the week;
   the office (any agent) or his supervisor (his own agents) corrects it by hand and saves, at any time, also in the
   middle of the day: the agent's today's plan follows at once (his phone reads the shops again on the change) ---------- */
const WK_C = ['#2f7fd8', '#1f8a4c', '#d8343a', '#8a4fd6', '#e08a00', '#0f9da6', '#7a5c3a'];
const wkS = () => S.wk || (S.wk = { aid: '', days: [1, 2, 3, 4, 5, 6], keep: true, edit: new Map(), day: 0, q: '', res: null, saving: false });
const wkAgents = () => staffBy('agent').filter(a => isBoss() || (S.role === 'supervisor' && a.supervisor_id === S.me?.id));
const wkMay = aid => isBoss() || (S.role === 'supervisor' && M.staff.get(aid)?.supervisor_id === S.me?.id);
const wkSame = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const wkDays = l => [...new Set((l || []).map(Number))].filter(d => d >= 1 && d <= 7).sort((a, b) => a - b);
// an agent's shops: f 1 he is its agent (its visit_days), 2 its second agent (visit_days2)
const wkShops = aid => D.clients.filter(c => c.active !== false && !c.merged_into && (c.agent_id === aid || c.agent2_id === aid)).map(c => {
  const f = c.agent_id === aid ? 1 : 2; return { c, id: c.id, f, cur: wkDays(f === 1 ? c.visit_days : c.visit_days2), ll: hasLL(c) ? llOf(c) : null };
});
// m more visits spread so that the days come out as equal as they can: each to the day that has the fewest so far
const wkRooms = (loads, m) => { const r = loads.map(() => 0); for (let i = 0; i < m; i++) { let b = 0; for (let k = 1; k < loads.length; k++) if (loads[k] + r[k] < loads[b] + r[b]) b = k; r[b]++; } return r; };
// The split (only the shops and the days in, each shop's days out; the same shops give the same answer every time).
// keep: a shop visited on two days or more keeps its days, and the days it fills take fewer of the others. The rest is
// spread so that the days come out equal. Shops with a location are cut into areas of those sizes, each as tight as it
// can be: a sweep around their middle to start, then each shop to the nearest area that still has room (the hardest
// to place first), then swaps that bring both shops nearer to their areas. The areas go to the days so that the days
// come out equal (one shop more or less) and the most shops keep the day they have. Shops without a location go to the
// lightest days (their own if it is one).
function weekSplit(list, days, keep) {
  days = wkDays(days); const K = days.length, out = new Map(), load = new Map(days.map(d => [d, 0]));
  if (!K) return out;
  for (const s of keep ? list.filter(x => x.cur.length > 1) : []) { out.set(s.id, s.cur.slice()); for (const d of s.cur) if (load.has(d)) load.set(d, load.get(d) + 1); }
  const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0, free = list.filter(s => !out.has(s.id)), P = free.filter(s => s.ll).sort(byId), Q = free.filter(s => !s.ll).sort(byId), N = P.length;
  // each day's places; the shops without a location take theirs from the days with the most, the rest is the areas'
  const size = wkRooms(days.map(d => load.get(d)), N + Q.length);
  for (let i = 0; i < Q.length; i++) { let b = 0; for (let k = 1; k < K; k++) if (size[k] > size[b]) b = k; size[b]--; }
  if (N) {
    const lat0 = P.reduce((t, s) => t + s.ll[0], 0) / N, lng0 = P.reduce((t, s) => t + s.ll[1], 0) / N, cs = Math.cos(lat0 * Math.PI / 180);
    const xy = P.map(s => [(s.ll[1] - lng0) * cs * 111.32, (s.ll[0] - lat0) * 110.57]), d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
    // the start: around the middle, cut where the gap between two neighbouring shops is the widest
    const ang = xy.map((p, i) => [Math.atan2(p[1], p[0]), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let gi = 0, gm = -1; for (let i = 0; i < N; i++) { const g = i ? ang[i][0] - ang[i - 1][0] : ang[0][0] + 2 * Math.PI - ang[N - 1][0]; if (g > gm) { gm = g; gi = i; } }
    let area = new Array(N); { let k = 0, c = 0; for (const [, i] of ang.slice(gi).concat(ang.slice(0, gi))) { while (c >= size[k]) { k++; c = 0; } area[i] = k; c++; } }
    const mids = () => { const m = Array.from({ length: K }, () => [0, 0, 0]); xy.forEach((p, i) => { const a = m[area[i]]; a[0] += p[0]; a[1] += p[1]; a[2]++; }); return m.map(a => a[2] ? [a[0] / a[2], a[1] / a[2]] : [0, 0]); };
    for (let it = 0; it < 40; it++) {
      const C = mids(), room = size.slice(), Dm = xy.map(p => C.map(c => d2(p, c))), nx = new Array(N);
      const reg = Dm.map((r, i) => { const s = r.filter((_, k) => size[k] > 0).sort((a, b) => a - b); return [s.length > 1 ? s[1] - s[0] : 0, i]; }).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      for (const [, i] of reg) { let b = -1; for (let k = 0; k < K; k++) if (room[k] > 0 && (b < 0 || Dm[i][k] < Dm[i][b])) b = k; nx[i] = b; room[b]--; }
      const same = nx.every((a, i) => a === area[i]); area = nx; if (same) break;
    }
    for (let pass = 0, imp = true; imp && pass < 20; pass++) {
      imp = false; const C = mids();
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = area[i], b = area[j]; if (a !== b && d2(xy[i], C[b]) + d2(xy[j], C[a]) < d2(xy[i], C[a]) + d2(xy[j], C[b]) - 1e-9) { area[i] = b; area[j] = a; imp = true; }
      }
    }
    // which area on which day: every order is tried (7 days: 5040). The days must come out as equal as they can
    // (one shop more or less is let), and of those the order where the most shops keep the day they have wins
    const cnt = Array.from({ length: K }, () => new Map()); P.forEach((s, i) => { for (const d of s.cur) cnt[area[i]].set(d, (cnt[area[i]].get(d) || 0) + 1); });
    const base = days.map(d => load.get(d)), all = [], p = [], used = [];
    const spr = l => {   // the days' spread once the shops without a location are added to the lightest
      l = l.slice().sort((x, y) => x - y); let q = Q.length, i = 0;
      while (q > 0) { while (i + 1 < K && l[i + 1] === l[0]) i++; const nx = i + 1 < K ? l[i + 1] : Infinity, can = (nx - l[0]) * (i + 1);
        if (q >= can) { for (let k = 0; k <= i; k++) l[k] = nx; q -= can; } else { const up = Math.floor(q / (i + 1)), r = q % (i + 1); for (let k = 0; k <= i; k++) l[k] += up + (k < r ? 1 : 0); q = 0; } }
      return Math.max(...l) - Math.min(...l);
    };
    const go = () => {
      if (p.length === K) { let kept = 0; const l = base.slice(); p.forEach((di, a) => { kept += cnt[a].get(days[di]) || 0; l[di] += size[a]; }); all.push([spr(l), kept, p.slice()]); return; }
      for (let di = 0; di < K; di++) if (!used[di]) { used[di] = 1; p.push(di); go(); p.pop(); used[di] = 0; }
    };
    go();
    const lo = Math.min(...all.map(x => x[0])); let pick = null;
    for (const x of all) if (x[0] <= lo + 1 && (!pick || x[1] > pick[1] || (x[1] === pick[1] && x[0] < pick[0]))) pick = x;
    const best = pick[2]; P.forEach((s, i) => out.set(s.id, [days[best[area[i]]]])); best.forEach((di, a) => load.set(days[di], load.get(days[di]) + size[a]));
  }
  for (const s of Q) {
    const m = Math.min(...load.values()), light = days.filter(d => load.get(d) === m), d = light.find(x => s.cur.includes(x)) ?? light[0];
    out.set(s.id, [d]); load.set(d, m + 1);
  }
  return out;
}
// a day's way: from its shop farthest from the middle through all of them in the shortest order (an estimate: straight
// lines times the streets' factor); kept for the same shops, so moving one shop does not count every day again
function wkWay(lls) {
  if (lls.length < 2) return { path: lls.slice(), km: 0 };
  const key = lls.map(p => p.join(',')).sort().join(';'), C = S.wkC || (S.wkC = new Map()); if (C.has(key)) return C.get(key);
  const m = [lls.reduce((t, p) => t + p[0], 0) / lls.length, lls.reduce((t, p) => t + p[1], 0) / lls.length];
  let fi = 0; lls.forEach((p, i) => { if (km(p, m) > km(lls[fi], m)) fi = i; });
  const path = [lls[fi], ...tsp(lls[fi], lls.filter((_, i) => i !== fi).map(ll => ({ ll }))).map(x => x.ll)];
  let k = 0; for (let i = 1; i < path.length; i++) k += km(path[i - 1], path[i]);
  const r = { path, km: k * roadK() }; if (C.size > 60) C.clear(); C.set(key, r); return r;
}
const wkTxt = d => d.length ? d.map(x => DAYS[x - 1]).join(', ') : 'kunsiz';
// a change on screen keeps the days it was made over (base): if someone else saves this shop meanwhile, the shop is
// read again live and the change is not sent over theirs unseen (the server refuses it as well)
const wkNd = (w, s) => w.edit.get(s.id)?.d || s.cur;
const wkStale = (w, s) => { const e = w.edit.get(s.id); return !!e && !wkSame(e.base, s.cur); };
// the screen is not drawn again under the hands (a day being picked, the search being typed, saving): it waits
const wkHold = () => S.view === 'hafta' && (!!S.wk?.saving || $('#ask')?.hidden === false || !!document.activeElement?.matches?.('.wk_sel, #wk_q'));
VIEWS.hafta = {
  html() {
    const w = wkS(), ags = wkAgents();
    if (!ags.length) return `<div class="vh"><h1>Haftalik reja</h1></div><p class="empty">${S.role === 'supervisor' ? "Sizga biriktirilgan agent yo'q" : "Agentlar qo'shilmagan"}</p>`;
    if (!ags.some(a => a.id === w.aid)) { w.aid = ags[0].id; w.edit = new Map(); w.res = null; w.day = 0; }
    const may = wkMay(w.aid), sh = wkShops(w.aid), nd = s => wkNd(w, s), ch = sh.filter(s => w.edit.has(s.id) && !wkSame(nd(s), s.cur)), st = sh.filter(s => wkStale(w, s));
    const on = [1, 2, 3, 4, 5, 6, 7].filter(d => w.days.includes(d) || sh.some(s => nd(s).includes(d)));
    const per = d => sh.filter(s => nd(s).includes(d)), now = d => sh.filter(s => s.cur.includes(d)).length;
    const visits = w.days.reduce((t, d) => t + per(d).length, 0), avg = w.days.length ? visits / w.days.length : 0;
    const none = sh.filter(s => !nd(s).length), noLL = sh.filter(s => !s.ll);
    const card = d => {
      const l = per(d), n = l.length, way = wkWay(l.filter(s => s.ll).map(s => s.ll)), off = !w.days.includes(d);
      const warn = off && n ? 'dam olish kuni' : !off && avg >= 5 && n > avg * 1.3 && n - avg > 4 ? "ko'p" : !off && avg >= 5 && n < avg * .7 && avg - n > 4 ? 'kam' : '';
      return `<button class="kpi wkd${w.day === d ? ' on' : ''}" data-a="wkDay" data-id="${d}" aria-pressed="${w.day === d}"><span><i class="wdot" style="background:${WK_C[d - 1]}"></i>${DAYN[d - 1]}</span>
        <b>${n}</b><small>ta do'kon${way.km ? ` · ~${kmTxt(way.km)} km` : ''}${ch.length && n !== now(d) ? ` · hozir ${now(d)}` : ''}</small>${warn ? `<small class="${warn === 'kam' ? 'mut' : 'red'}">${warn}</small>` : ''}</button>`;
    };
    // the list: the chosen day's shops in the order of its way, or all of them by name
    const qq = w.q.trim().toLowerCase(), hit = s => !qq || [s.c.name, s.c.address, s.c.district, s.c.landmark, s.c.phone].some(x => String(x || '').toLowerCase().includes(qq));
    let list = sh.filter(s => (!w.day || nd(s).includes(w.day)) && hit(s));
    if (w.day) { const way = wkWay(list.filter(s => s.ll).map(s => s.ll)), at = new Map(way.path.map((p, i) => [p.join(','), i])); list.sort((a, b) => (a.ll ? at.get(a.ll.join(',')) ?? 1e6 : 1e6) - (b.ll ? at.get(b.ll.join(',')) ?? 1e6 : 1e6) || a.c.name.localeCompare(b.c.name)); }
    else list.sort((a, b) => a.c.name.localeCompare(b.c.name));
    const sel = s => { const d = nd(s), one = d.length === 1 ? d[0] : 0;
      return `<select class="wk_sel" data-id="${esc(s.id)}" aria-label="${esc(s.c.name)}: kuni"${may && !w.saving ? '' : ' disabled'}>${!d.length ? '<option value="" selected>— kunsiz —</option>' : ''}${DAYN.map((t, i) => `<option value="${i + 1}"${one === i + 1 ? ' selected' : ''}>${t}</option>`).join('')}${d.length > 1 ? `<option value="m" selected>${wkTxt(d)}</option>` : ''}<option value="x">Bir necha kun…</option></select>`; };
    const row = (s, i) => { const d = nd(s), moved = !wkSame(d, s.cur), stale = wkStale(w, s);
      return `<tr${moved ? ' class="wkm"' : ''}><td class="n">${w.day ? i + 1 : ''}</td><td><b>${esc(s.c.name)}</b>${s.f === 2 ? ' <span class="tag">2-agent</span>' : ''}${s.ll ? '' : ' <span class="tag">joyi yo\'q</span>'}${stale ? ' <span class="tag red">shu orada o\'zgardi</span>' : ''}<br><small class="mut">${esc(cAddr(s.c))}</small></td>
        <td>${moved ? `<s class="mut">${wkTxt(s.cur)}</s> → <b>${wkTxt(d)}</b>` : wkTxt(d)}</td><td>${sel(s)}</td></tr>`; };
    // the districts by day, as Sales Doctor shows its visits
    const dist = [...new Set(sh.map(s => s.c.district || ''))].sort((a, b) => !a - !b || a.localeCompare(b));
    const hist = (D.wk || []).filter(p => p.agent_id === w.aid).slice(0, 12), last = hist.find(p => !p.undone_at);
    return `<div class="vh"><h1>Haftalik reja</h1></div>
      <p class="note">Dastur agentning do'konlarini hafta kunlariga taqsimlaydi: har kuni bir-biriga yaqin do'konlar, kunlar teng. Siz qo'lda tuzatasiz va saqlaysiz — agentning bugungi rejasi saqlangan zahoti o'zgaradi (kun boshlangan bo'lsa ham). Agent o'zi kunlarni o'zgartira olmaydi.</p>
      <div class="tools"><label class="fld"><span>Agent</span><select id="wk_a"${w.saving ? ' disabled' : ''}>${opts(ags.map(a => [a.id, a.name]), w.aid)}</select></label>
        <label class="fld"><span>Qidirish</span><input type="search" id="wk_q" value="${esc(w.q)}" placeholder="Do'kon, manzil" autocomplete="off"></label></div>
      ${may ? `<div class="tools wkt"><div class="fld"><span>Ish kunlari</span><div class="days">${DAYS.map((t, i) => `<label class="chk"><input type="checkbox" class="wk_d" value="${i + 1}"${w.days.includes(i + 1) ? ' checked' : ''}> ${t}</label>`).join('')}</div></div>
        <label class="chk"><input type="checkbox" id="wk_keep"${w.keep ? ' checked' : ''}> Bir necha kun boriladigan do'konlar o'z kunlarida qolsin</label>
        <button class="btn pri" data-a="wkAuto"${w.saving ? ' disabled' : ''}>Dastur taqsimlasin</button></div>
        <p class="mut" style="margin:-8px 0 14px;font-size:14px">«Dastur taqsimlasin» har safar boshidan hisoblaydi: ilgari qo'lda tuzatilgan do'konlar ham boshqa kunga o'tishi mumkin — saqlashdan oldin ko'rib chiqing.</p>` : ''}
      <div class="sumline"><span>Do'konlar: <b>${sh.length}</b></span><span>Ish kuniga o'rtacha: <b>${Math.round(avg)}</b></span>${none.length ? `<span class="red">Kunsiz: <b>${none.length}</b></span>` : ''}${noLL.length ? `<span>Joylashuvi yo'q: <b>${noLL.length}</b> (xaritada yo'q, kunlar bo'yicha teng bo'linadi)</span>` : ''}</div>
      ${w.res ? `<p class="note"><b>Taklif:</b> ${w.res.n} ta do'konning kuni o'zgaradi, ${w.res.k} tasi o'z kunida qoladi. Ko'rib chiqing, kerak bo'lsa qo'lda tuzating (ro'yxatda yoki xaritadagi nuqtani bosib) va «Saqlash»ni bosing.</p>` : ''}
      ${st.length ? `<p class="note red"><b>${st.length} ta do'konning kunini shu orada boshqa kishi o'zgartirdi</b> (ro'yxatda «shu orada o'zgardi»). «Saqlash» ularni tashlab ketadi: kerak bo'lsa ularni qaytadan tanlang.</p>` : ''}
      <section class="kpis wkds">${on.map(card).join('')}</section>
      <div id="wk_map" class="lmap"></div>
      <p class="yleg">${on.map(d => `<span><i class="wdot" style="background:${WK_C[d - 1]}"></i>${DAYS[d - 1]}</span>`).join('')}<span>Kunni bossangiz — shu kunning yo'li va tartibi</span></p>
      <section class="sec" style="margin-top:18px"><h2>${w.day ? `${DAYN[w.day - 1]}: ${per(w.day).length} ta do'kon, yo'l tartibida` : "Hamma do'konlar"}</h2>
        ${list.length ? `<table class="stack wkl"><thead><tr><th class="n">№</th><th>Do'kon</th><th>Kunlari</th><th>O'zgartirish</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>` : `<p class="empty">Do'kon yo'q</p>`}</section>
      ${dist.length > 1 ? `<section class="sec"><h2>Hududlar bo'yicha</h2><table class="stack"><thead><tr><th>Hudud</th>${on.map(d => `<th class="n">${DAYS[d - 1]}</th>`).join('')}<th class="n">Jami</th></tr></thead><tbody>
        ${dist.map(t => { const l = sh.filter(s => (s.c.district || '') === t); return `<tr><td>${esc(t || 'Hududsiz')}</td>${on.map(d => `<td class="n">${l.filter(s => nd(s).includes(d)).length || ''}</td>`).join('')}<td class="n"><b>${l.length}</b></td></tr>`; }).join('')}</tbody></table></section>` : ''}
      ${hist.length ? `<section class="sec"><h2>Saqlangan taqsimotlar</h2><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th class="n">Do'konlar</th><th></th></tr></thead><tbody>
        ${hist.map(p => `<tr><td>${tm(p.at)}</td><td>${p.by_id ? esc(sName(p.by_id)) : 'Ofis'}</td><td class="n">${p.n}</td><td>${p.undone_at ? `<span class="mut">Qaytarilgan ${tm(p.undone_at)}${p.undone_by ? ' · ' + esc(sName(p.undone_by)) : ''}</span>` : p === last && may ? `<button class="btn sm" data-a="wkUndo" data-id="${esc(p.id)}"${w.saving ? ' disabled' : ''}>Qaytarish</button>` : ''}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${ch.length ? `<div class="wkbar"><span>${w.saving ? 'Saqlanmoqda…' : `<b>${ch.length}</b> ta do'konning kuni o'zgaradi`}</span><button class="btn" data-a="wkDrop"${w.saving ? ' disabled' : ''}>Bekor qilish</button><button class="btn pri" data-a="wkSave"${w.saving ? ' disabled' : ''}>Saqlash</button></div>` : ''}`;
  },
  after() {
    const w = wkS(); if (!w.aid) return;
    const may = wkMay(w.aid), sh = wkShops(w.aid).filter(s => s.ll), nd = s => wkNd(w, s);
    const v = S.wkView, keep = v && v.aid === w.aid && Date.now() - v.t < 120e3;
    const m = lmap('wk_map', keep ? [] : sh.map(s => s.ll)); if (!m) return;
    if (keep) m.setView(v.c, v.z, { animate: false });
    m.on('moveend', () => { S.wkView = { aid: w.aid, c: m.getCenter(), z: m.getZoom(), t: Date.now() }; });
    const day = w.day, inDay = s => !day || nd(s).includes(day);
    for (const s of [...sh].sort((a, b) => inDay(a) - inDay(b))) {
      const d = nd(s), hot = inDay(s), col = d.length ? WK_C[(day && d.includes(day) ? day : d[0]) - 1] : '#8a8a8a';
      const mk = L.circleMarker(s.ll, { radius: hot ? 7 : 4, color: '#fff', weight: 1.5, fillColor: col, fillOpacity: hot ? .95 : .3, opacity: hot ? 1 : .5 })
        .bindTooltip(`${esc(s.c.name)} · ${wkTxt(d)}`).addTo(m);
      if (may) mk.on('click', () => wkDaysSheet(s.id));
    }
    if (day) { const way = wkWay(sh.filter(s => nd(s).includes(day)).map(s => s.ll)); if (way.path.length > 1) L.polyline(way.path, { color: WK_C[day - 1], weight: 3, opacity: .75, interactive: false }).addTo(m); }
  },
};
// a shop's new days, made over the days now on screen
function wkSet(id, d) { const w = wkS(), s = wkShops(w.aid).find(x => x.id === id); if (!s || w.saving) return; d = wkDays(d); if (wkSame(d, s.cur)) w.edit.delete(id); else w.edit.set(id, { d, base: s.cur }); }
function wkDaysSheet(id) {
  const w = wkS(), s = wkShops(w.aid).find(x => x.id === id); if (!s || !wkMay(w.aid) || w.saving) return;
  const cur = wkNd(w, s);
  openSheet(`${shHead(s.c.name)}<div class="sh-b"><p class="mut" style="margin:0 0 8px">${esc(cAddr(s.c))}</p><p style="margin:0 0 6px">${esc(sName(w.aid))} bu do'konga qaysi kunlari boradi:</p>
    <div class="days">${DAYS.map((t, i) => `<label class="chk"><input type="checkbox" class="wk_md" value="${i + 1}"${cur.includes(i + 1) ? ' checked' : ''}> ${t}</label>`).join('')}</div>
    ${!wkSame(cur, s.cur) ? `<p class="mut" style="margin:8px 0 0">Hozir saqlangani: ${wkTxt(s.cur)}</p>` : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="wkDaysOk" data-id="${esc(id)}">Qo'llash</button></div>`);
}
async function wkAuto() {
  const w = wkS(); if (!wkMay(w.aid) || w.saving) return; if (!w.days.length) return toast('Kamida bitta ish kunini tanlang', 1);
  const sh = wkShops(w.aid); if (!sh.length) return toast("Bu agentda do'kon yo'q", 1);
  if (w.edit.size && !await ask(`Saqlanmagan ${w.edit.size} ta o'zgarish o'rniga dasturning yangi taklifi qo'yiladi. Davom etilsinmi?`)) return;
  const r = weekSplit(sh, w.days, w.keep); w.edit = new Map(); let n = 0;
  for (const s of sh) { const d = r.get(s.id); if (d && !wkSame(d, s.cur)) { w.edit.set(s.id, { d, base: s.cur }); n++; } }
  w.res = { n, k: sh.length - n }; w.day = 0; render();
}
async function wkSave() {
  const w = wkS(); if (w.saving) return;
  const sh = new Map(wkShops(w.aid).map(s => [s.id, s]));
  for (const id of [...w.edit.keys()]) if (!sh.has(id)) w.edit.delete(id);   // a shop given to another agent or archived meanwhile
  // someone saved some of these shops meanwhile: not sent over theirs; the rest waits for another «Saqlash»
  const stale = [...w.edit].filter(([id, e]) => !wkSame(e.base, sh.get(id).cur));
  if (stale.length) { for (const [id] of stale) w.edit.delete(id); render(); return toast(`${stale.length} ta do'konning kunini shu orada boshqa kishi o'zgartirdi: ular uchun o'zgarishingiz olib tashlandi. Ro'yxatni tekshirib, yana «Saqlash»ni bosing`, 1); }
  const items = [...w.edit].filter(([id, e]) => !wkSame(e.d, sh.get(id).cur)).map(([id, e]) => ({ id, was: e.base, days: e.d }));
  if (!items.length) { w.edit = new Map(); render(); return toast("O'zgarish yo'q"); }
  if (items.some(x => !x.days.length)) return toast("Har bir do'konga kamida bitta kun tanlang", 1);
  w.saving = true;   // a second tap while asking or saving does nothing
  if (!await ask(`${sName(w.aid)}: ${items.length} ta do'konning tashrif kunlari o'zgaradi. Agentning bugungi rejasi ham darhol yangilanadi. Saqlansinmi?`)) { w.saving = false; if (S.wkLate) render(); return; }
  render();
  let ok = false;
  try { const r = await q(sb.rpc('week_save', { aid: w.aid, items })); ok = true; w.edit = new Map(); w.res = null; toast(`Saqlandi: ${r?.n ?? items.length} ta do'kon. Agentning rejasi yangilandi`); }
  // refused (someone saved meanwhile, a shop left him): the changes stay on screen, the shops are read again
  catch (e) { toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, 'hafta'); }
  finally { w.saving = false; await (ok ? saved('clients', 'wk') : load('clients', 'wk').catch(() => { })); if (S.view === 'hafta' && sheet.hidden) render(); }
}
async function wkUndo(id) {
  const w = wkS(), p = (D.wk || []).find(x => x.id === id); if (!p || w.saving) return;
  w.saving = true;
  if (!await ask(`${tm(p.at)} dagi taqsimot qaytarilsinmi? ${p.n} ta do'konning kunlari avvalgidek bo'ladi (keyin qo'lda o'zgartirilganlari o'zgarmaydi).${w.edit.size ? ` Saqlanmagan ${w.edit.size} ta o'zgarish ham bekor qilinadi.` : ''}`)) { w.saving = false; if (S.wkLate) render(); return; }
  render();
  let ok = false;
  try { const r = await q(sb.rpc('week_undo', { pid: id })); ok = true; w.edit = new Map(); w.res = null; toast(`Qaytarildi: ${r?.n ?? 0} ta do'kon${r?.kept ? `; ${r.kept} tasi keyin o'zgartirilgani uchun o'zgarmadi` : ''}`); }
  catch (e) { toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, 'hafta'); }
  finally { w.saving = false; await (ok ? saved('clients', 'wk') : load('clients', 'wk').catch(() => { })); if (S.view === 'hafta' && sheet.hidden) render(); }
}
VIEWS.yaqin = {
  html() {
    const f = S.f.y, k = yqMarks(), mine = yqMine(), r = yolGet();
    const cnt = { mine: mine.length, today: mine.filter(k.plan).length, debt: mine.filter(c => debtOf(c.id) > 0.5).length };
    return `<div class="vh"><h1>Xarita</h1><span class="mut" id="y_gps">${yqGpsTxt()}</span></div>
      <div class="tools"><div class="seg" role="group" aria-label="Bo'lim">${[['near', "Yaqin do'konlar"], ['yol', `Yo'lim (${r.stops.length})`]].map(([x, t]) => `<button data-a="yqTab" data-id="${x}" class="${f.tab === x ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${f.tab === 'yol' ? yolHtml(r, k) : `<div class="tools"><div class="seg" role="group" aria-label="Qaysi do'konlar">${[['mine', 'Meniki', cnt.mine], ['today', 'Bugungi reja', cnt.today], ['debt', 'Qarzdorlar', cnt.debt]].map(([x, t, n]) => `<button data-a="yqWho" data-id="${x}" class="${f.who === x ? 'on' : ''}">${t} ${n}</button>`).join('')}</div>
        <input type="search" id="y_q" placeholder="Nomi, oriyentir, telefon" aria-label="Do'konni qidirish" value="${esc(f.q)}"></div>
        ${S.pos ? '' : `<p class="note" id="y_nogps">Yaqin do'konlar chiqishi uchun telefonda joylashuvni (GPS) yoqing. Hozircha hamma do'konlaringiz ko'rsatilgan.</p>`}
        <div id="y_map" class="lmap yq"></div>${yqLeg()}
        <div class="sec"><h2>Yaqin do'konlar</h2><div id="y_list">${yqRows()}</div></div>`}`;
  },
  after() { yqMap(); },
};
function yqMap() {
  const f = S.f.y, k = yqMarks(), r = yolGet(), no = new Map(r.stops.map((id, i) => [id, i + 1]));
  const shops = (f.tab === 'yol' ? r.stops.map(id => M.clients.get(id)) : yqList().l.map(x => x.c)).filter(hasLL);
  // drawn again soon after he moved or zoomed it (an update from the office, a tap in the list): the map stays where he left it
  const v = S.yqView, keep = v && v.tab === f.tab && v.q === f.q && v.who === f.who && Date.now() - v.t < 120e3, near = !keep && f.tab === 'near' && !f.q && S.pos;
  const m = lmap('y_map', keep || near ? [] : shops.map(llOf)); if (!m) { S.yq = null; return; }
  if (keep) m.setView(v.c, v.z, { animate: false }); else if (near) m.setView([S.pos.lat, S.pos.lng], 15, { animate: false });
  m.on('moveend', () => { S.yqView = { tab: f.tab, q: f.q, who: f.who, c: m.getCenter(), z: m.getZoom(), t: Date.now() }; });
  S.yq = { m, at: S.pos, mk: new Map(), me: null, acc: null, line: null };
  for (const c of shops) S.yq.mk.set(c.id, L.marker(llOf(c), { title: c.name, icon: yqIcon(c, k, no.get(c.id) || '') })
    .bindTooltip(esc(c.name), { permanent: true, direction: 'right', offset: [10, 0], className: 'ytip' }).on('click', () => yqOpen(c.id)).addTo(m));
  // the names by the dots once it is zoomed in enough to read them
  const el = m.getContainer(), names = () => el.classList.toggle('names', m.getZoom() >= 16); m.on('zoomend', names); names();
  if (f.tab === 'yol') yolLine();
  yqMe();
}
// where he is: a blue dot (under the shops' dots: a shop where he stands can still be tapped) and how exact the phone is (a light circle)
function yqMe() {
  const y = S.yq, p = S.pos; if (!y?.m || !p) return;
  const ll = [p.lat, p.lng];
  if (!y.me) { y.acc = L.circle(ll, { radius: p.acc, color: '#2f7fd8', weight: 1, fillOpacity: .1, interactive: false }).addTo(y.m); y.me = L.marker(ll, { icon: L.divIcon({ className: '', html: '<span class="dme"></span>', iconSize: null, iconAnchor: [9, 9] }), zIndexOffset: -1000, title: 'Siz shu yerdasiz', interactive: false }).addTo(y.m); }
  else { y.me.setLatLng(ll); y.acc.setLatLng(ll).setRadius(p.acc); }
}
// a new position from the phone: the dot moves; the list is sorted again after 25 m (not on every small step, so a tap is not lost)
function yqGps(p) {
  const y = S.yq; if (S.view !== 'yaqin' || !y?.m || !y.m.getContainer().isConnected) return;
  const g = $('#y_gps'); if (g) g.textContent = yqGpsTxt();
  const first = !y.at; yqMe(); if (first) $('#y_nogps')?.remove();
  if (first && S.f.y.tab === 'near' && !S.f.y.q && !S.yqView) y.m.setView([p.lat, p.lng], 15, { animate: false });
  if (first || km([y.at.lat, y.at.lng], [p.lat, p.lng]) * 1000 > 25) {
    y.at = p;
    if (S.f.y.tab === 'near') { const l = $('#y_list'); if (l) l.innerHTML = yqRows(); } else yolLine();
  }
}
// after a shop goes into or out of the way: the list, the numbers on the dots and the tab's count, without drawing the map again
function yqRefresh() {
  const y = S.yq, k = yqMarks(), r = yolGet(), no = new Map(r.stops.map((id, i) => [id, i + 1]));
  const l = $('#y_list'); if (l) l.innerHTML = yqRows();
  if (y?.mk) for (const [id, mk] of y.mk) { const c = M.clients.get(id); if (c) mk.setIcon(yqIcon(c, k, no.get(id) || '')); }
  const b = $('[data-a="yqTab"][data-id="yol"]'); if (b) b.textContent = `Yo'lim (${r.stops.length})`;
}
// a shop of his: the card on the map (the office's full card is behind «Kartasi»)
function yqOpen(id) {
  const c = M.clients.get(id); if (!c) return;
  closeSheet();
  const k = yqMarks(), inWay = yolGet().stops.includes(id), m = S.pos && hasLL(c) ? distM(S.pos, c) : null, dv = debtOf(id), lo = D.lastOrd.get(id), days = cDays(c, S.me.id), cat = M.cats.get(c.category_id)?.name, own = isMine(c) && c.active !== false;
  openSheet(`${shHead(c.name)}<div class="sh-b">
    <p class="ytags">${k.plan(c) ? '<span class="bdg plan">Bugungi reja</span>' : ''}${k.ord.has(id) ? '<span class="bdg ok">Bugun buyurtma olindi</span>' : k.vis.has(id) ? '<span class="bdg ok">Bugun borildi</span>' : ''}${cat ? `<span class="tag">${esc(cat)}</span>` : ''}${c.trade_kind ? `<span class="tag">${c.trade_kind === 'ulgurji' ? 'Ulgurji (optom)' : 'Oddiy nuqta'}</span>` : ''}${m != null ? `<span class="tag">${yqKm(m)}</span>` : ''}</p>
    <div id="c_ph" class="sph"></div>
    <dl class="yinfo"><dt>Manzil</dt><dd>${esc([c.district, c.address].filter(Boolean).join(', ') || '—')}</dd>
      ${c.landmark ? `<dt>Oriyentir</dt><dd>${esc(c.landmark)}</dd>` : ''}
      <dt>Sotuvchi</dt><dd>${esc(c.contact || '—')}${[c.phone, c.phone2].filter(Boolean).map(p => ' · ' + telA(p)).join('')}</dd>
      <dt>Qarz</dt><dd>${dv > 0.5 ? `<b class="red">${fm(dv)} so'm</b>` : dv < -0.5 ? `Avans: ${fm(-dv)} so'm` : "Yo'q"}</dd>
      <dt>Oxirgi buyurtma</dt><dd>${lo ? dFull(lo) : "Hali yo'q"}</dd>
      <dt>Tashrif kunlari</dt><dd>${days.length ? daysTxt(days) : '—'}</dd></dl>
    <div class="yacts">${own ? `<button class="btn pri big" data-a="yqOrd" data-id="${esc(id)}">Buyurtma yozish</button><button class="btn" data-a="yqCk" data-id="${esc(id)}">Keldim</button>` : ''}
      ${hasLL(c) ? `<a class="btn" href="${esc(`https://yandex.uz/maps/?rtext=~${c.lat},${c.lng}&rtt=auto`)}" target="_blank" rel="noopener">Yo'l: Yandex</a><a class="btn" href="${esc(`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`)}" target="_blank" rel="noopener">Yo'l: Google</a>` : ''}
      <button class="btn" data-a="cHist" data-id="${esc(id)}">Tarixi</button>${own ? `<button class="btn" data-a="yolTog" data-id="${esc(id)}">${inWay ? "Yo'ldan olish" : "Yo'lga qo'shish"}</button>` : ''}
      <button class="btn" data-a="yqCard" data-id="${esc(id)}">Kartasi</button></div>
    ${hasLL(c) ? '' : `<p class="note" style="margin:0">Joylashuvi yo'q: do'kon ichida turib «Kartasi» → «Hozirgi joyim»ni bosing.</p>`}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button></div>`);
  shpOpen(id, false, false);
}

/* «Yo'lim»: today's way, on this phone (localStorage), only today's key is kept. A shop he no longer has, or one put in
   the archive, falls out. manual: he moved a shop himself — then the program keeps his order and puts a new shop in
   where the way gets the least longer; «Eng qisqa tartib» gives the order back to the program. */
const yolKey = () => `dist.yol.${S.me?.id}.${today()}`;
function yolGet() {
  let v = null; try { v = JSON.parse(localStorage.getItem(yolKey()) || 'null'); } catch (e) { }
  const ok = id => { const c = M.clients.get(id); return !!c && isMine(c) && c.active !== false && !c.merged_into; };
  return { stops: Array.isArray(v?.stops) ? [...new Set(v.stops)].filter(ok) : [], manual: !!v?.manual };
}
function yolSave(r) {
  try {
    const pre = `dist.yol.${S.me.id}.`;
    for (let i = localStorage.length - 1; i >= 0; i--) { const x = localStorage.key(i); if (x?.startsWith(pre) && x !== yolKey()) localStorage.removeItem(x); }
    localStorage.setItem(yolKey(), JSON.stringify({ stops: r.stops, manual: !!r.manual }));
  } catch (e) { toast("Telefon xotirasiga yozib bo'lmadi", 1); }
}
const yolLL = id => { const c = M.clients.get(id); return hasLL(c) ? llOf(c) : null; };
const yolDone = (id, k) => k.vis.has(id) || k.ord.has(id);
// where the way starts: where he is, else the last shop he has been to today, else the warehouse
const yolFrom = (stops, k) => S.pos ? [S.pos.lat, S.pos.lng] : [...stops].reverse().filter(id => yolDone(id, k)).map(yolLL).find(Boolean) || depot();
// the program's order: the shops done today first (as they were), the rest the shortest way, the shops without a location last
function yolSort(stops, k) {
  const done = stops.filter(id => yolDone(id, k)), rest = stops.filter(id => !yolDone(id, k));
  return [...done, ...tsp(yolFrom(stops, k), rest.filter(yolLL).map(id => ({ id, ll: yolLL(id) }))).map(p => p.id), ...rest.filter(id => !yolLL(id))];
}
// his order kept: a new shop goes in where the way gets the least longer, after the shops done today; the shops without a
// location stay where he put them; the way starts where the program's order starts it (yolFrom)
function yolIns(stops, id, k) {
  const p = yolLL(id); if (!p) return [...stops, id];
  const from = yolFrom(stops, k), start = Math.max(0, ...stops.map((x, i) => yolDone(x, k) ? i + 1 : 0));
  let bi = stops.length, bc = Infinity;
  for (let i = start; i <= stops.length; i++) {
    const a = stops.slice(0, i).reverse().map(yolLL).find(Boolean) || from, b = stops.slice(i).map(yolLL).find(Boolean), c = km(a, p) + (b ? km(p, b) - km(a, b) : 0);
    if (c < bc - 1e-9) { bc = c; bi = i; }
  }
  return [...stops.slice(0, bi), id, ...stops.slice(bi)];
}
function yolTog(id) {
  const r = yolGet(), k = yqMarks(), i = r.stops.indexOf(id), c = M.clients.get(id);
  if (i >= 0) r.stops.splice(i, 1);
  else { if (!c || !isMine(c) || c.active === false) return; r.stops = r.manual ? yolIns(r.stops, id, k) : yolSort([...r.stops, id], k); }
  yolSave(r);
  if (!sheet.hidden) { closeSheet(); toast(i >= 0 ? "Yo'ldan olindi" : `Yo'lga qo'shildi: ${r.stops.indexOf(id) + 1}-o'rin`); }
  if (S.view === 'yaqin') { if (S.f.y.tab === 'yol') render(); else yqRefresh(); }
}
function yolMv(id, d) {
  const r = yolGet(), i = r.stops.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= r.stops.length) return;
  [r.stops[i], r.stops[j]] = [r.stops[j], r.stops[i]]; r.manual = true; yolSave(r); render();
}
// the shops of today's plan not in the way yet
const yolPlanLeft = (r, k) => yqMine().filter(c => k.plan(c) && !r.stops.includes(c.id));
function yolPlan() {
  const r = yolGet(), k = yqMarks(), add = yolPlanLeft(r, k).map(c => c.id); if (!add.length) return toast("Bugungi rejadagi hamma do'kon yo'lda bor");
  if (r.manual) for (const id of add) r.stops = yolIns(r.stops, id, k); else r.stops = yolSort([...r.stops, ...add], k);
  yolSave(r); toast(`${add.length} ta do'kon qo'shildi`); render();
}
function yolBest() { const r = yolGet(); if (!r.stops.length) return; r.stops = yolSort(r.stops, yqMarks()); r.manual = false; yolSave(r); toast("Eng qisqa tartibda"); render(); }
function yolClear() { if (!yolGet().stops.length || !confirm("Bugungi yo'lingizdagi hamma do'konni olib tashlaysizmi?")) return; yolSave({ stops: [], manual: false }); render(); }
// what is left to go: the shops not done today, with a location, from where he is
const yolLeft = (r, k) => r.stops.filter(id => !yolDone(id, k) && yolLL(id));
function yolKm(r, k) { let s = 0, prev = yolFrom(r.stops, k); for (const id of yolLeft(r, k)) { s += km(prev, yolLL(id)); prev = yolLL(id); } return Math.round(s * roadK() * 10) / 10; }
function yolLine() {
  const y = S.yq; if (!y?.m) return; const r = yolGet(), k = yqMarks(), pts = [yolFrom(r.stops, k), ...yolLeft(r, k).map(yolLL)];
  if (y.line) y.line.remove(); y.line = pts.length > 1 ? L.polyline(pts, { color: '#6a4fd6', weight: 3, opacity: .75, dashArray: '6 6', interactive: false }).addTo(y.m) : null;
}
function yolHtml(r, k) {
  const plan = yolPlanLeft(r, k), done = r.stops.filter(id => yolDone(id, k)).length, left = yolLeft(r, k), next = left[0] && M.clients.get(left[0]);
  const ch = []; for (let i = 0; i < left.length; i += 10) ch.push(left.slice(i, i + 10));
  const tools = `<button class="btn sm" data-a="yolPlan">+ Bugungi reja${plan.length ? ` (${plan.length})` : ''}</button>${r.stops.length > 1 ? `<button class="btn sm" data-a="yolBest">Eng qisqa tartib</button>` : ''}${r.stops.length ? `<button class="btn sm" data-a="yolClear">Tozalash</button>` : ''}`;
  if (!r.stops.length) return `<div class="rbar"><span>Bugungi yo'lingizda hali do'kon yo'q. Bugungi rejadagi do'konlarni qo'shing yoki «Yaqin do'konlar»da kerakligini «+ Yo'lga» bilan tanlang: tartibni dastur taklif qiladi, xohlasangiz o'zingiz o'zgartirasiz.</span>${tools}</div>`;
  return `<div class="rbar"><span><b>Bugungi yo'lim:</b> ${r.stops.length} ta do'kon · borildi ${done}${left.length ? ` · qolgan yo'l taxminan ${kmTxt(yolKm(r, k))} km` : ''} · ${r.manual ? "tartibni o'zingiz belgilagansiz" : 'eng qisqa tartib'}</span>${tools}</div>
    ${next ? `<div class="tools"><a class="btn pri" href="${esc(ynav([llOf(next)]))}" target="_blank" rel="noopener">Keyingisi: ${esc(next.name)} — yo'l</a></div>` : done === r.stops.length ? `<p class="note">Yo'ldagi hamma do'konga borildi.</p>` : ''}
    ${ch.length > 1 || left.length > 1 ? `<div class="links" style="margin-bottom:12px"><span>Hammasi navigatorda (Yandex):</span>${ch.map((c, i) => `<a href="${esc(ynav(c.map(yolLL), i ? yolLL(ch[i - 1].at(-1)) : null))}" target="_blank" rel="noopener">${i * 10 + 1}–${i * 10 + c.length}</a>`).join('')}</div>` : ''}
    <div id="y_map" class="lmap yq"></div>${yqLeg()}
    <div class="sec"><div class="ylist">${r.stops.map((id, i) => { const c = M.clients.get(id), dn = yolDone(id, k);
      return `<div class="yr${dn ? ' dn' : ''}"><button class="yb" data-a="yqOpen" data-id="${esc(id)}">${yqDot(c, k, i + 1)}<span class="yt"><b>${esc(c.name)}</b>${k.ord.has(id) ? ' <span class="tag">Buyurtma ✓</span>' : k.vis.has(id) ? ' <span class="tag">Borildi</span>' : ''}<small>${esc(cAddr(c) || '—')}</small>${yolLL(id) ? '' : '<small class="red">Joylashuvsiz: navigator ko\'rsatmaydi</small>'}</span></button>
        <span class="ymv"><button class="btn sm" data-a="yolUp" data-id="${esc(id)}" aria-label="Yuqoriga"${i ? '' : ' disabled'}>↑</button><button class="btn sm" data-a="yolDn" data-id="${esc(id)}" aria-label="Pastga"${i < r.stops.length - 1 ? '' : ' disabled'}>↓</button><button class="btn sm" data-a="yolTog" data-id="${esc(id)}" aria-label="Yo'ldan olish">×</button></span></div>`; }).join('')}</div>
    <p class="mut" style="font-size:13px">Yo'l faqat shu telefonda, bugun uchun saqlanadi. ↑ ↓ bilan tartibni o'zingiz o'zgartirasiz; «Eng qisqa tartib» uni dasturga qaytaradi.</p></div>`;
}

/* a shop's history (0028 shop_history), as Sales Doctor's client profile: its orders with their lines, what it takes,
   by month, payments and returns. For the office and the shop's own agent (the server refuses anyone else, and gives
   no purchase cost). S.hs = { cid, per (months), tab, data (null while loading), err, key } */
const HS_PER = [['3', '3 oy'], ['6', '6 oy'], ['12', '1 yil'], ['36', '3 yil']];
const HS_TAB = [['o', 'Buyurtmalar'], ['a', 'Assortiment'], ['m', 'Oylar'], ['p', "To'lovlar"]];
const hsPer = per => [shiftMonth(today().slice(0, 7), 1 - +per) + '-01', today()];
function histSheet(cid) {
  const c = M.clients.get(cid); if (!c) return;
  S.hs = { cid, per: S.hs?.cid === cid ? S.hs.per : '3', tab: 'o', data: null, err: '', key: '' };
  openSheet(`${shHead('Tarixi: ' + c.name)}<div class="sh-b">
    <div class="tools" style="margin:0"><label class="fld" style="margin:0"><span>Davr</span><select id="hs_per">${opts(HS_PER, S.hs.per)}</select></label><span class="mut" id="hs_d"></span></div>
    <div class="seg" role="group" aria-label="Bo'lim">${HS_TAB.map(([k, t]) => `<button data-a="hsTab" data-id="${k}" class="${k === 'o' ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div id="hs_b"></div></div>
    <div class="sh-f"><span class="tot"></span>${S.view === 'yaqin' ? `<button class="btn" data-a="yqOpen" data-id="${esc(cid)}">Do'konga qaytish</button>` : ''}<button class="btn" data-a="close">Yopish</button></div>`);
  hsLoad();
}
async function hsLoad() {
  const h = S.hs; if (!h) return;
  const [d1, d2] = hsPer(h.per), key = [S.me?.id, h.cid, d1, d2].join('|'); h.key = key; h.data = null; h.err = ''; hsDraw();
  try { const r = await q(sb.rpc('shop_history', { cid: h.cid, d1, d2 })); if (S.hs === h && h.key === key) h.data = r; }
  catch (e) { if (S.hs === h && h.key === key) h.err = /bazani yangilash|Could not find|schema cache|does not exist/i.test(e.message) ? "Bu bo'lim uchun bazani yangilash kerak: Supabase'da «28-tarix.sql» faylini ishga tushiring." : errText(e); }
  if (S.hs === h && h.key === key) hsDraw();
}
const hsP = id => M.products.get(id)?.name || '—';
const hsK = k => NPK.find(x => x[0] === k)?.[1] || k;   // NPK is made further down: read when drawn
const hsDel = d => d.orders.filter(o => o.st === 'delivered');
// the period's figures: the delivered orders (as «Solishtirma» counts them), the quantity with the bonus apart, the average order
// and how often it buys (the average days between the days it got an order)
function hsSum(d) {
  const del = hsDel(d), s = sum(del, o => o.t), ds = [...new Set(del.map(o => o.d))].sort();
  return { n: del.length, q: sum(del, o => sum(o.i, i => i.q)), b: sum(del, o => sum(o.i, i => i.b)), s, avg: del.length ? s / del.length : 0,
    gap: ds.length > 1 ? Math.round((Date.parse(ds.at(-1)) - Date.parse(ds[0])) / 864e5 / (ds.length - 1)) : null };
}
// what it takes: every product of the delivered orders, the most first; the last time and the last price
function hsAsrt(d) {
  const m = new Map();
  for (const o of hsDel(d)) for (const i of o.i) {
    const g = m.get(i.p) || { p: i.p, q: 0, b: 0, n: 0, s: 0, last: '', pr: 0 }; g.q += +i.q; g.b += +i.b; if (+i.q > 0) g.n++; g.s += +i.q * +i.pr;   // a bonus-only line is not an order of it
    if (o.d > g.last && +i.q > 0) { g.last = o.d; g.pr = +i.pr; } m.set(i.p, g);
  }
  return [...m.values()].sort((a, b) => b.q - a.q || hsP(a.p).localeCompare(hsP(b.p)));
}
// by month, the newest first: the delivered orders, their quantity and sum
function hsMonths(d) {
  const m = new Map();
  for (const o of hsDel(d)) { const k = o.d.slice(0, 7), g = m.get(k) || { m: k, n: 0, q: 0, s: 0 }; g.n++; g.q += sum(o.i, i => i.q); g.s += +o.t; m.set(k, g); }
  return [...m.values()].sort((a, b) => b.m.localeCompare(a.m));
}
const hsSt = st => `<span class="bdg ${st === 'delivered' ? 'ok' : st === 'cancelled' ? 'bad' : 'warn'}">${esc(ST[st] || st)}</span>`;
function hsOrder(o) {
  const q = sum(o.i, i => i.q), b = sum(o.i, i => i.b);
  return `<details class="ho${o.st === 'cancelled' ? ' stale' : ''}"><summary><span><b>${dFull(o.d)}</b> · ${esc(o.no)} ${hsSt(o.st)}</span><span>${fmq(q)}${b ? ` +${fmq(b)}` : ''} · <b>${fm(o.t)}</b> so'm</span></summary>
    <div><div class="scroll"><table class="hi"><thead><tr><th>Mahsulot</th><th class="n">Soni</th><th class="n">Narxi</th><th class="n">Summa</th></tr></thead><tbody>
    ${o.i.map(i => `<tr><td>${esc(hsP(i.p))}${i.k ? ` <span class="tag">${esc(hsK(i.k))}</span>` : ''}</td><td class="n">${fmq(i.q)}${+i.b ? ` <small class="mut">+${fmq(i.b)} bonus</small>` : ''}</td><td class="n">${fm(i.pr)}</td><td class="n">${fm(+i.q * +i.pr)}</td></tr>`).join('')}</tbody></table></div>
    <p class="mut" style="margin:6px 0 0;font-size:13px">${[o.ag && 'Agent: ' + esc(o.ag), o.dr && 'Dostavshik: ' + esc(o.dr), o.dl && 'Yetkazildi: ' + dFull(tkDay(o.dl)) + ' ' + hm(o.dl), o.n && 'Izoh: ' + esc(o.n), o.cr && 'Bekor sababi: ' + esc(o.cr)].filter(Boolean).join(' · ')}</p></div></details>`;
}
function hsDraw() {
  const h = S.hs, el = $('#hs_b'); if (!h || !el) return;
  const [d1, d2] = hsPer(h.per), dd = $('#hs_d'); if (dd) dd.textContent = `${dFull(d1)} – ${dFull(d2)}`;
  for (const b of $$('#sheet [data-a="hsTab"]')) b.classList.toggle('on', b.dataset.id === h.tab);
  if (h.err) { el.innerHTML = `<p class="note">${esc(h.err)}</p>`; return; }
  const d = h.data; if (!d) { el.innerHTML = '<p class="mut">Yuklanmoqda…</p>'; return; }
  const t = hsSum(d), dv = debtOf(h.cid);
  if (h.tab === 'o') {
    el.innerHTML = `<div class="hsum"><div><span>Yetkazilgan buyurtma</span><b>${t.n}</b></div><div><span>Miqdori</span><b>${fmq(t.q)}</b>${t.b ? `<small>+${fmq(t.b)} bonus</small>` : ''}</div><div><span>Summa</span><b>${fm(t.s)}</b><small>so'm</small></div><div><span>O'rtacha buyurtma</span><b>${fm(t.avg)}</b><small>so'm</small></div></div>
      <p class="mut" style="margin:0">${[d.first ? `Birinchi buyurtmasi: ${dFull(d.first)}` : 'Hali buyurtma bermagan', t.gap != null ? `bu davrda odatda har ${t.gap} kunda buyurtma beradi` : ''].filter(Boolean).join(' · ')}</p>
      ${d.orders.length ? d.orders.map(hsOrder).join('') : '<p class="empty">Bu davrda buyurtma yo\'q</p>'}`;
  } else if (h.tab === 'a') {
    const l = hsAsrt(d);
    el.innerHTML = l.length ? `<p class="mut" style="margin:0">Do'kon nimani qancha oladi (yetkazilgan buyurtmalar, ko'pidan boshlab).</p><div class="scroll"><table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Miqdori</th><th class="n">Buyurtmalar</th><th class="n">Bir buyurtmada</th><th>Oxirgi marta</th><th class="n">Oxirgi narx</th></tr></thead><tbody>
      ${l.map(g => `<tr><td>${esc(hsP(g.p))}</td><td class="n">${fmq(g.q)}${g.b ? ` <small class="mut">+${fmq(g.b)} bonus</small>` : ''}</td><td class="n">${g.n}</td><td class="n">${g.n ? fmq(Math.round(g.q / g.n * 10) / 10) : '—'}</td><td>${dFull(g.last) || '—'}</td><td class="n">${fm(g.pr)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty">Bu davrda yetkazilgan buyurtma yo\'q</p>';
  } else if (h.tab === 'm') {
    const l = hsMonths(d), top = Math.max(1, ...l.map(g => g.s));
    el.innerHTML = l.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Oy</th><th class="n">Buyurtmalar</th><th class="n">Miqdori</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${l.map(g => `<tr><td>${g.m.slice(5)}.${g.m.slice(0, 4)}</td><td class="n">${g.n}</td><td class="n">${fmq(g.q)}</td><td class="n">${fm(g.s)}</td><td style="width:35%"><div class="hbar" style="width:${Math.round(g.s / top * 100)}%"></div></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty">Bu davrda yetkazilgan buyurtma yo\'q</p>';
  } else {
    const pd = sum(d.pays, p => p.a), rd = sum(d.rets.filter(r => r.st === 'done'), r => r.t);
    el.innerHTML = `<p style="margin:0">Hozirgi qarz: ${dv > 0.5 ? `<b class="red">${fm(dv)} so'm</b>` : dv < -0.5 ? `<b>avans ${fm(-dv)} so'm</b>` : "<b>yo'q</b>"}</p>
      <div class="sec"><h2>To'lovlar</h2><p class="sub">${d.pays.length} ta · ${fm(pd)} so'm</p>${d.pays.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th class="n">Summa</th><th>Turi</th><th>Kim oldi</th></tr></thead><tbody>
        ${d.pays.map(p => `<tr><td>${dFull(p.d)}</td><td class="n">${fm(p.a)}</td><td>${PM[p.m] || esc(p.m)}</td><td>${p.by ? esc(p.by) : 'Ofis'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Bu davrda to\'lov yo\'q</p>'}</div>
      <div class="sec"><h2>Qaytarish va almashtirish</h2><p class="sub">${d.rets.length} ta${rd ? ` · olingan: ${fm(rd)} so'm` : ''}</p>${d.rets.length ? d.rets.map(r => `<details class="ho${r.st === 'cancelled' ? ' stale' : ''}"><summary><span><b>${dFull(r.d)}</b> · ${esc(r.no)} <span class="bdg ${r.st === 'done' ? 'ok' : r.st === 'cancelled' ? 'bad' : 'warn'}">${esc(RST[r.st] || r.st)}</span>${r.kind === 'exchange' ? ' <span class="tag">Almashtirish</span>' : ''}</span><span><b>${fm(r.t)}</b> so'm</span></summary>
        <div>${r.i.map(i => `<div>${esc(hsP(i.p))}: ${fmq(i.q)} × ${fm(i.pr)}</div>`).join('')}${r.r ? `<p class="mut" style="margin:6px 0 0;font-size:13px">Sababi: ${esc(r.r)}</p>` : ''}</div></details>`).join('') : '<p class="empty">Bu davrda qaytarish yo\'q</p>'}</div>`;
  }
}
// the driver's card of a shop: why he sees it, the address with its landmark, the phone, the way there and the debt
function drvCard(id) {
  const c = M.clients.get(id); if (!c) return;
  const dv = debtOf(c.id), why = c.kind === 'active' ? "Sizga shu do'konga yetkazish yoki qaytarish berilgan" : c.kind === 'fixed' ? "Doimiy do'koningiz" : c.until ? `${dFull(String(c.until).slice(0, 10))} gacha ko'rinadi (oxirgi borganingizdan 7 kun)` : '';
  openSheet(`${shHead(c.name)}<div class="sh-b">
    ${why ? `<p class="note">${esc(why)}</p>` : ''}
    <div class="chip"><div><b>${esc(c.name)}</b><small>${esc(cAddr(c) || '—')}</small>${c.phone || c.phone2 ? `<small>Tel: ${[c.phone, c.phone2].filter(Boolean).map(telA).join(', ')}${c.contact ? ' · ' + esc(c.contact) : ''}</small>` : c.contact ? `<small>${esc(c.contact)}</small>` : ''}${dv > 0.5 ? `<small class="red">Qarzi: ${fm(dv)} so'm</small>` : ''}</div></div>
    ${hasLL(c) ? `<div class="tools"><a class="btn" href="${esc(ymap(llOf(c)))}" target="_blank" rel="noopener">Xaritada</a><a class="btn pri" href="${esc(ynav([llOf(c)]))}" target="_blank" rel="noopener">Navigator</a></div>` : '<p class="mut">Joylashuvi belgilanmagan: ofisga ayting.</p>'}
    <div id="c_ph" class="sph"></div>
    </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button></div>`);
  shpOpen(id, false, false);
}
function clientSheet(id) {
  if (id && S.role === 'driver') return drvCard(id);
  // the office's card and a new shop are written from these lists: without them a type or a category would be lost
  if (isBoss() ? !ready(() => clientSheet(id), ['ref', 'chains', 'opt']) : !id && !ready(() => clientSheet(id), [], ['ref'])) return;
  const c = id ? M.clients.get(id) : { name: '', agent_id: S.role === 'agent' ? S.me.id : '', visit_days: [], visit_days2: [], req: {} }, boss = isBoss(), locked = !boss && id && (hasLL(c) || !myShop(c));
  const agents = D.staff.filter(s => s.role === 'agent' && (s.active || s.id === c.agent_id || s.id === c.agent2_id)), drivers = D.staff.filter(s => s.role === 'driver' && (s.active || s.id === c.driver_id));
  const rq = c.req || {}, rf = (k, t, v = rq[k]) => `<label class="fld"><span>${t}</span><input id="c_r_${k}" value="${esc(v || '')}"></label>`;
  const dayBox = (cls, sel) => `<div class="days">${DAYS.map((d, i) => `<label class="chk"><input type="checkbox" class="${cls}" value="${i + 1}"${(sel || []).map(Number).includes(i + 1) ? ' checked' : ''}> ${d}</label>`).join('')}</div>`;
  const myDays = id && !boss ? cDays(c, S.me.id) : [];
  S.cver = id ? c.updated_at ?? null : null; // the card's version this window shows (sent back when saved)
  const ro = !!id && !boss;   // once added, a shop is changed by the office only (the agent may put a missing location)
  const need = !id && S.role === 'agent', R = t => need ? `${t} <b class="red">*</b>` : t;   // an agent's new shop: what the office needs
  openSheet(`${shHead(id ? c.name : 'Yangi mijoz')}<div class="sh-b">
    ${need ? `<p class="note" style="margin:0"><b class="red">*</b> — majburiy. Rasmlarni do'kon oldida va ichida turib oling: dostavshik do'konni shu rasmlardan taniydi.</p>` : ''}
    ${ro ? `<p class="note" style="margin:0">Do'kon ma'lumotini faqat ofis o'zgartiradi: xato bo'lsa, ofisga ayting.${locked ? '' : " Joylashuvi yo'q: do'kon ichida turib «Hozirgi joyim»ni bosing va saqlang."}</p>` : ''}
    <label class="fld"><span>${R("Do'kon nomi")}</span><input id="c_name" value="${esc(c.name)}" required></label>
    <div class="row2"><label class="fld"><span>Firma (yuridik nomi)</span><input id="c_firm" value="${esc(c.firm || '')}"></label><label class="fld"><span>${R('Toifa')}</span><select id="c_cat2">${opts(D.cats.filter(x => x.active || x.id === c.category_id).map(x => [x.id, x.name]), c.category_id || '', '—')}</select></label></div>
    ${HAS.chain && boss ? `<div class="row2"><label class="fld"><span>Tarmoq (bir nechta filiali bo'lsa)</span><select id="c_chain">${chOpts(c.chain_id)}</select></label>
      <div class="fld"><span>Yangi tarmoq</span><div class="tools" style="margin:0"><input id="c_chn" maxlength="100" placeholder="Masalan: Buka fitness" aria-label="Yangi tarmoq nomi"><button class="btn" data-a="chNew">Qo'shish</button></div></div></div>
      <p class="mut" style="margin:0;font-size:13px">Tarmoq filialida mas'ul shaxs ismi va telefoni majburiy: har filialda o'z odami bor. Qarz va hisob har filialda alohida.</p>`
      : chName(c) ? `<p class="mut" style="margin:0">Tarmoq: <b>${esc(chName(c))}</b></p>` : ''}
    <div class="row2"><label class="fld"><span>${R("Sotuvchi (mas'ul shaxs)")}</span><input id="c_contact" value="${esc(c.contact || '')}"></label><label class="fld"><span>${R('Savdo turi')}</span><select id="c_tk">${opts([['ulgurji', 'Ulgurji (optom)'], ['nuqta', 'Oddiy nuqta']], c.trade_kind || '', '—')}</select></label></div>
    <div class="row2"><label class="fld"><span>${R('Telefon')}</span><input id="c_phone" type="tel" value="${esc(c.phone || '')}"></label><label class="fld"><span>Ikkinchi telefon</span><input id="c_phone2" type="tel" value="${esc(c.phone2 || '')}"></label></div>
    <div class="row2"><label class="fld"><span>${R('Hudud')}</span><select id="c_district">${opts(terrNames(c.district).map(d => [d, d]), c.district || '', '—')}</select></label><label class="fld"><span>${R('Manzil')}</span><input id="c_address" value="${esc(c.address || '')}"></label></div>
    <div class="row2"><label class="fld"><span>Oriyentir</span><input id="c_land" value="${esc(c.landmark || '')}"></label><label class="fld"><span>Sinfi (A, B, C)</span><input id="c_ctype" maxlength="8" value="${esc(c.ctype || '')}"></label></div>
    ${boss ? `<div class="row2"><label class="fld"><span>Agent</span><select id="c_agent">${opts(agents.map(s => [s.id, s.name]), c.agent_id || '', 'Biriktirilmagan')}</select></label><label class="fld"><span>Ikkinchi agent</span><select id="c_agent2">${opts(agents.map(s => [s.id, s.name]), c.agent2_id || '', "Yo'q")}</select></label></div>
      <div class="fld"><span>Agentning tashrif kunlari</span>${dayBox('c_d1', c.visit_days)}</div>
      <div class="fld"><span>Ikkinchi agentning tashrif kunlari</span>${dayBox('c_d2', c.visit_days2)}</div>
      <div class="row2"><label class="fld"><span>Doimiy dostavshik</span><select id="c_drv">${opts(drivers.map(s => [s.id, s.name]), c.driver_id || '', "Yo'q")}</select></label><label class="fld"><span>Narx turi</span><select id="c_pt">${opts(D.ptypes.filter(t => t.active || t.id === c.price_type_id).map(t => [t.id, t.name]), c.price_type_id || '', 'Asosiy narx')}</select></label></div>
      <div class="row2"><label class="fld"><span>Qarz limiti, so'm (bo'sh — limitsiz)</span><input id="c_lim" inputmode="numeric" value="${c.debt_limit != null ? fmi(c.debt_limit) : ''}"></label></div>`
      : `${myDays.length ? `<p class="mut" style="margin:0">Tashrif kunlarim: <b>${daysTxt(myDays)}</b></p>` : ''}${ptOf(c) ? `<p class="mut" style="margin:0">Narx turi: ${esc(ptOf(c).name)}</p>` : ''}${c.debt_limit != null ? `<p class="mut" style="margin:0">Qarz limiti: ${fm(c.debt_limit)} so'm</p>` : ''}`}
    ${HAS.opt && id ? coHtml(id, boss) : ''}
    <div class="fld"><span>${R('Joylashuv')}${locked ? " (o'zgartirish faqat ofisda)" : ''}</span>
      <div class="tools" style="margin:0"><input id="c_loc" value="${hasLL(c) ? `${(+c.lat).toFixed(6)}, ${(+c.lng).toFixed(6)}` : ''}" placeholder="${need ? "«Hozirgi joyim» — do'kon ichida" : '41.311, 69.279 yoki Yandex havolasi'}"${locked || need ? ' readonly' : ''}>${locked ? '' : '<button class="btn" data-a="cHere">Hozirgi joyim</button>'}</div>
      <small class="mut" id="c_loc_m">${hasLL(c) ? `<a href="${esc(ymap([+c.lat, +c.lng]))}" target="_blank" rel="noopener">Yandex xaritada ko'rish</a>` : "Do'kon ichida turib «Hozirgi joyim»ni bosing."}</small></div>
    <details class="req"><summary>Rekvizitlar: INN, bank${c.inn || Object.keys(rq).some(k => rq[k]) ? ' ✓' : ''}</summary>
      <div class="row2">${rf('inn', 'INN', c.inn)}${rf('pinfl', 'JShShIR (PINFL)')}</div><div class="row2">${rf('account', 'Hisob raqami')}${rf('bank', 'Bank')}</div>
      <div class="row2">${rf('mfo', 'MFO')}${rf('oked', 'OKED')}</div><div class="row2">${rf('contract', 'Shartnoma №')}${rf('vat', 'QQS to\'lovchi kodi')}</div></details>
    ${id || need ? '<div id="c_ph" class="sph"></div>' : ''}
    <label class="fld"><span>Izoh</span><input id="c_note" value="${esc(c.note || '')}"></label>
    ${c.ext_id ? `<p class="mut" style="margin:0;font-size:13px">Sales Doctor'dan: ID ${esc(c.ext_id)}${c.sd_agent ? ` · agenti ${esc(c.sd_agent)}` : ''}${c.sd_agent2 ? `, ${esc(c.sd_agent2)}` : ''}</p>` : ''}
    ${id && debtOf(id) > 0.5 ? `<p class="red" style="margin:0"><b>Qarzi: ${fm(debtOf(id))} so'm</b></p>` : ''}
    ${id && c.approved === false ? `<p class="note" style="margin:0">Agent qo'shgan yangi do'kon: ofis hali tasdiqlamagan.${boss ? ` Ma'lumotini tekshirib «Tasdiqlash»ni bosing; takror bo'lsa, asl kartasida «Birlashtirish» bilan qo'shing. <button class="btn sm" data-a="cApprove" data-id="${esc(id)}">Tasdiqlash</button>` : ''}</p>` : ''}
    ${id && c.active === false && !c.merged_into ? `<p class="note" style="margin:0"><b>Arxivda:</b> ${boss ? esc(archLine(id)) : "buyurtma olinmaydi; kerak bo'lsa, ofisga ayting"}</p>` : ''}
    ${id && c.merged_into ? `<p class="note" style="margin:0">Bu karta «${esc(cName(c.merged_into))}» bilan birlashtirilgan: hamma yozuvlari o'sha yerda.</p>` : ''}
    ${id && HAS.eq ? eqOfShop(id, boss && !c.merged_into) : ''}
    ${id && S.role === 'rahbar' && HAS.eq && !c.merged_into && c.active !== false ? `<p class="mut" style="margin:0;font-size:13px">Shu do'konning ikkinchi (takror) kartasi bormi? <button class="btn sm" data-a="cMerge" data-id="${esc(id)}">Birlashtirish</button></p>` : ''}</div>
    <div class="sh-f">${id && boss && !c.merged_into ? (c.active === false ? `<button class="btn" data-a="cBack" data-id="${esc(id)}">Arxivdan qaytarish</button>` : `<button class="btn danger" data-a="cArch" data-id="${esc(id)}">Arxivga olish</button>`) : ''}<span class="tot"></span>${id && boss ? `<button class="btn" data-a="kPay" data-id="${esc(id)}">To'lov qabul qilish</button>` : ''}${id && myShop(c) ? `${c.active !== false ? `<button class="btn" data-a="cOrder" data-id="${esc(id)}">Buyurtma yozish</button>` : ''}<button class="btn" data-a="cRet" data-id="${esc(id)}">Qaytarish</button><button class="btn" data-a="cAct" data-id="${esc(id)}">Solishtirma</button><button class="btn" data-a="cHist" data-id="${esc(id)}">Tarixi</button>` : ''}${id && boss && HAS.task ? `<button class="btn" data-a="tFor" data-id="${esc(id)}">Vazifa berish</button>` : ''}${id && HAS.shop && myShop(c) ? `<button class="btn" data-a="cTg" data-id="${esc(id)}">Telegram${D.shopTg.get(id)?.length ? ` (${D.shopTg.get(id).length})` : ''}</button>` : ''}${S.role === 'supervisor' || (ro && locked) ? '<button class="btn" data-a="close">Yopish</button>' : `<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cSave" data-id="${esc(id || '')}">Saqlash</button>`}</div>`);
  if (ro) $$('input, select', sbox).forEach(x => { if (x.id !== 'c_loc' || locked) x.disabled = true; });
  S.cwas = id && boss ? { c, row: cForm(c) } : null;   // the card as it was opened: only what is changed in it is sent
  // the photos: the office adds to a shop (not to a merged card), the agent to his own shop, the supervisor only looks
  if (id || need) shpOpen(id || null, need, boss ? !!id && !c.merged_into : S.role === 'agent' && (need || myShop(c)));
}
// what is in the card's window (c: the shop it was opened with); loc is undefined when it cannot be read
function cForm(c) {
  const v = s => $(s).value.trim() || null, loc = parseLoc($('#c_loc').value), req = { ...(c?.req || {}) };
  for (const k of ['pinfl', 'account', 'bank', 'mfo', 'oked', 'contract', 'vat']) { const x = v('#c_r_' + k); if (x) req[k] = x; else delete req[k]; }
  const row = { name: $('#c_name').value.trim(), firm: v('#c_firm'), category_id: $('#c_cat2').value || null, contact: v('#c_contact'), phone: v('#c_phone'), phone2: v('#c_phone2'), trade_kind: $('#c_tk').value || null,
    district: $('#c_district').value || null, address: v('#c_address'), landmark: v('#c_land'), ctype: v('#c_ctype'), inn: v('#c_r_inn'), req, note: v('#c_note'), lat: loc?.[0] ?? null, lng: loc?.[1] ?? null };
  if ($('#c_agent')) {
    const lim = $('#c_lim').value.trim(), days = cls => $$('.' + cls, sbox).filter(x => x.checked).map(x => +x.value);
    Object.assign(row, { agent_id: $('#c_agent').value || null, agent2_id: $('#c_agent2').value || null, driver_id: $('#c_drv').value || null, price_type_id: $('#c_pt').value || null,
      debt_limit: lim ? amt(lim) : null, visit_days: days('c_d1'), visit_days2: days('c_d2') });
  }
  if ($('#c_chain')) row.chain_id = $('#c_chain').value || null;
  return row;
}
// only the fields the person changed (a place goes whole)
function cDiff(was, row) {
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), d = {};
  for (const k in row) if (!same(was[k], row[k])) d[k] = row[k];
  if ('lat' in d || 'lng' in d) { d.lat = row.lat; d.lng = row.lng; }
  return d;
}
async function hereOnce() {
  // the test mode's GPS answers at once, before the watch is set up: everything the answer needs is made first
  return new Promise((res, rej) => {
    let best = null, h = null, over = false;
    const end = f => { if (over) return; over = true; geo.clear(h); clearTimeout(t); f(); };
    const done = () => end(() => best ? res(best) : rej(new Error("Joylashuvni aniqlab bo'lmadi"))), t = setTimeout(done, 15000);
    h = geo.watch(p => { if (over) return; if (!best || p.acc < best.acc) best = p; if (best.acc <= 20) done(); }, e => end(() => rej(new Error(geoErr(e)))));
    if (over) geo.clear(h);
  });
}

/* shops from Sales Doctor: its Excel list is read here in the browser, checked, and sent in parts; debts are never sent */
function impSheet() {
  S.imp = null;
  openSheet(`${shHead("Sales Doctor'dan do'konlarni yuklash")}<div class="sh-b">
    <ol class="steps"><li>Sales Doctor'da oching: <b>Клиенты → Экспорт → Версия 3</b>. Excel fayl kompyuteringizga tushadi.</li><li>O'sha faylni shu yerda tanlang. Avval nima yuklanishini ko'rsatamiz, keyin «Yuklash»ni bosasiz.</li></ol>
    <label class="fld"><span>Excel fayl (.xlsx)</span><input type="file" id="imp_f" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
    <p class="note" style="margin:0">Qarz va balanslar ko'chirilmaydi: har bir do'konning boshlang'ich qarzi 0. Faylni qayta yuklasangiz, do'konlar takrorlanmaydi: yangilari qo'shiladi, borlarida faqat bo'sh maydonlar to'ldiriladi (ilovada o'zgartirganlaringiz saqlanadi), Sales Doctor'da faol emaslari bu yerda ham o'chiriladi.</p>
    <div id="imp_r"></div></div>
    <div class="sh-f"><span class="tot" id="imp_t"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cImpGo" id="imp_go" disabled>Yuklash</button></div>`);
}
async function impRead(file) {
  const box = $('#imp_r'); S.imp = null; $('#imp_go').disabled = true; box.innerHTML = '<p class="mut">O\'qilmoqda…</p>';
  try {
    const [{ readXlsx }, sd] = await Promise.all([import('./xlsxread.js'), import('./sdimport.js')]);
    const r = sd.parseShops(await readXlsx(await file.arrayBuffer())), shops = r.shops;
    if (!shops.length) throw new Error("Faylda do'kon topilmadi");
    const cnt = f => { const m = new Map(); for (const s of shops) for (const k of [].concat(f(s))) if (k) m.set(k, (m.get(k) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const agents = staffBy('agent'), drivers = staffBy('driver'), names = terrNames(), have = new Set(D.clients.map(c => c.ext_id).filter(Boolean));
    S.imp = { shops, sd };
    const mapRow = (kind, [n, k], sel, list, none) => `<tr><td>${esc(n)}</td><td class="n">${k}</td><td><select class="imp_m" data-k="${kind}" data-n="${esc(n)}">${opts(list, sel, none)}</select></td></tr>`;
    const tbl = (h, rows) => rows.length ? `<h3 style="margin:16px 0 6px">${h}</h3><div class="scroll"><table class="imp"><thead><tr><th>Sales Doctor'da</th><th class="n">Do'kon</th><th>Bu yerda</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '';
    const ags = cnt(s => [s.sdAgent, s.sdAgent2]), drs = cnt(s => s.sdDriver), trs = cnt(s => s.terr), cats = cnt(s => s.category);
    box.innerHTML = `<p style="margin:10px 0 0"><b>${fm(shops.length)} ta do'kon</b> topildi: joylashuvi bor <b>${fm(shops.filter(s => s.lat != null).length)}</b>, telefoni bor <b>${fm(shops.filter(s => s.phone).length)}</b>, faol emas ${fm(shops.filter(s => s.active === false).length)}${r.dup ? `, takrorlangan qatorlar ${r.dup}` : ''}${r.skipped ? `, nomi yoki ID'si yo'q qatorlar ${r.skipped} (o'tkazib yuboriladi)` : ''}.
      ${shops.some(s => have.has(s.ext_id)) ? `<br>Bazada allaqachon bor: <b>${fm(shops.filter(s => have.has(s.ext_id)).length)}</b> (yangilanadi).` : ''}</p>
      ${tbl("Agentlar: Sales Doctor'dagi agent qaysi xodimingiz?", ags.map(x => mapRow('agent', x, S.imp.sd.matchPerson(x[0], agents), agents.map(s => [s.id, s.name]), 'Hozircha hech kimga')))}
      ${ags.length && !agents.length ? '<p class="mut" style="margin:4px 0">Hali agentlar qo\'shilmagan: do\'konlar agentsiz yuklanadi, Sales Doctor\'dagi agent nomi saqlanadi. Keyin agent qo\'shib, «Mijozlar»da shu nom bo\'yicha filtrlab, birdan biriktirasiz.</p>' : ''}
      ${tbl('Dostavshiklar (ekspeditorlar)', drs.map(x => mapRow('driver', x, S.imp.sd.matchPerson(x[0], drivers), drivers.map(s => [s.id, s.name]), "Yo'q")))}
      ${tbl('Hududlar', trs.map(x => { const m = S.imp.sd.matchTerritory(x[0], names); return mapRow('terr', x, m, [...new Set([...names, m])].map(n => [n, names.includes(n) ? n : n + ' (yangi)']), null); }))}
      ${cats.length ? `<p class="mut" style="margin:12px 0 0">Toifalar (o'zi qo'shiladi): ${cats.map(([n, k]) => `${esc(n)} ${k}`).join(' · ')}</p>` : ''}`;
    $('#imp_t').textContent = `${fm(shops.length)} ta do'kon`; $('#imp_go').disabled = false;
  } catch (e) { box.innerHTML = `<p class="red">${esc(errText(e))}</p>`; }
}
async function impGo(btn) {
  const I = S.imp; if (!I) return;
  const map = { agent: new Map(), driver: new Map(), terr: new Map() };
  for (const s of $$('.imp_m', sbox)) map[s.dataset.k].set(s.dataset.n, s.value);
  const rows = I.shops.map(s => I.sd.toRow(s, map)), res = { added: 0, updated: 0, skipped: 0 }, t = btn.textContent;
  await busy(btn, async () => {
    let ok = false;
    try {
      for (let i = 0; i < rows.length; i += 250) {
        btn.textContent = `${fm(Math.min(i + 250, rows.length))} / ${fm(rows.length)}`;
        const r = await q(sb.rpc('import_clients', { rows: rows.slice(i, i + 250) }));
        for (const k in res) res[k] += +r[k] || 0;
      }
      ok = true;
    } finally { btn.textContent = t; if (!ok) await load('clients', 'ref', 'debts').catch(() => { }); }   // a part went in: shown, and the error is said
    closeSheet(); toast(`Tayyor: ${fm(res.added)} ta yangi do'kon, ${fm(res.updated)} ta yangilandi${res.skipped ? `, ${res.skipped} ta o'tkazildi` : ''}`);
    await saved('clients', 'ref', 'debts'); render();
  });
}
// one change for every shop on screen
function bulkSheet() {
  if (!ready(bulkSheet, ['ref'])) return;
  const ids = clientsF().map(c => c.id), K = '__';
  const sel = (id, list, none) => `<select id="${id}">${opts([[K, "— o'zgartirilmasin —"], ...(none ? [['', none]] : []), ...list], K)}</select>`;
  S.bulk = ids;
  openSheet(`${shHead(`${fm(ids.length)} ta do'konni o'zgartirish`)}<div class="sh-b"><p class="mut" style="margin:0">Faqat tanlagan maydonlaringiz o'zgaradi; «o'zgartirilmasin»lar avvalgicha qoladi.</p>
    <div class="row2"><label class="fld"><span>Agent</span>${sel('b_ag', staffBy('agent').map(s => [s.id, s.name]), 'Agentsiz')}</label><label class="fld"><span>Ikkinchi agent</span>${sel('b_ag2', staffBy('agent').map(s => [s.id, s.name]), "Yo'q")}</label></div>
    <div class="row2"><label class="fld"><span>Doimiy dostavshik</span>${sel('b_dr', staffBy('driver').map(s => [s.id, s.name]), "Yo'q")}</label><label class="fld"><span>Hudud</span>${sel('b_ds', terrNames().map(n => [n, n]))}</label></div>
    <div class="row2"><label class="fld"><span>Toifa</span>${sel('b_cat', D.cats.filter(x => x.active).map(x => [x.id, x.name]), 'Toifasiz')}</label><label class="fld"><span>Narx turi</span>${sel('b_pt', D.ptypes.filter(x => x.active).map(x => [x.id, x.name]), 'Asosiy narx')}</label></div>
    <div class="row2"><div class="fld"><span><label class="chk" style="min-height:0"><input type="checkbox" id="b_limx"> Qarz limitini o'zgartirish</label></span><input id="b_lim" inputmode="numeric" placeholder="bo'sh — limitsiz"></div></div>
    <div class="fld"><span><label class="chk" style="min-height:0"><input type="checkbox" id="b_dx"> Agentning tashrif kunlarini o'zgartirish</label></span><div class="days">${DAYS.map((d, i) => `<label class="chk"><input type="checkbox" class="b_d" value="${i + 1}"> ${d}</label>`).join('')}</div></div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cBulkGo">Qo'llash</button></div>`);
}
async function bulkGo(btn) {
  const K = '__', p = {}, set = (k, id) => { const v = $('#' + id).value; if (v !== K) p[k] = v; };
  set('agent_id', 'b_ag'); set('agent2_id', 'b_ag2'); set('driver_id', 'b_dr'); set('district', 'b_ds'); set('category_id', 'b_cat'); set('price_type_id', 'b_pt');
  if ($('#b_limx').checked) { const s = $('#b_lim').value.trim(); p.debt_limit = s ? amt(s) : null; if (p.debt_limit != null && !(p.debt_limit >= 0)) return toast("Qarz limitini raqam bilan yozing, masalan 2 000 000", 1); }
  if ($('#b_dx').checked) p.visit_days = $$('.b_d', sbox).filter(x => x.checked).map(x => +x.value);
  if (!Object.keys(p).length) return toast("Hech narsa tanlanmadi", 1);
  if (!(await ask(`${fm(S.bulk.length)} ta do'kon o'zgartirilsinmi?`))) return;
  await busy(btn, async () => { const n = await q(sb.rpc('clients_bulk', { ids: S.bulk, patch: p })); closeSheet(); toast(`${fm(n)} ta do'kon o'zgartirildi`); await saved('clients', 'ref');
    if (S.f.c.ag.startsWith('sd')) S.f.c.ag = ''; // those shops now have an agent: back to all shops
    render(); });
}
// the shops on screen as an Excel list
async function clientsXls(btn) {
  await busy(btn, async () => {
    const l = clientsF(), rows = [['Nomi', 'Firma', 'Toifa', 'Sinfi', 'Hudud', 'Manzil', 'Oriyentir', 'Telefon', "Mas'ul shaxs", 'Agent', 'Ikkinchi agent', 'Tashrif kunlari', 'Dostavshik', 'Narx turi', "Qarz limiti", "Qarz, so'm", 'Kenglik', 'Uzunlik', 'INN', 'Holat', 'Sales Doctor ID', 'Ikkinchi telefon', 'Savdo turi', 'Arxiv sababi', 'Tarmoq'],
      ...l.map(c => [c.name, c.firm || '', M.cats.get(c.category_id)?.name || '', c.ctype || '', c.district || '', c.address || '', c.landmark || '', c.phone || '', c.contact || '',
        c.agent_id ? sName(c.agent_id) : c.sd_agent ? 'SD: ' + c.sd_agent : '', c.agent2_id ? sName(c.agent2_id) : '', daysTxt(cDays(c)), c.driver_id ? sName(c.driver_id) : '', ptOf(c)?.name || '',
        c.debt_limit != null ? Math.round(+c.debt_limit) : '', Math.round(debtOf(c.id)), hasLL(c) ? +c.lat : '', hasLL(c) ? +c.lng : '', c.inn || '', c.active === false ? 'Arxivda' : 'Faol', c.ext_id || '', c.phone2 || '', { ulgurji: 'Ulgurji', nuqta: 'Nuqta' }[c.trade_kind] || '', c.active === false ? (c.merged_into ? 'Birlashtirilgan' : archLine(c.id)) : '', chName(c)])];
    const { xlsx } = await import('./xlsx.js');
    fileSheet(await xlsx([{ name: 'Mijozlar', rows }]), `Mijozlar_${today()}.xlsx`);
  });
}

/* reference lists: territories, shop categories, price types and their prices, reasons (office) */
// key → table, its name in the app, its rows, the shops using a row (reasons are kept as text, so any can go)
const REF = {
  territories: { tbl: 'territories', t: 'Hudud', rows: () => D.terr, use: r => D.clients.filter(c => c.district === r.name).length },
  client_categories: { tbl: 'client_categories', t: 'Toifa', rows: () => D.cats, use: r => D.clients.filter(c => c.category_id === r.id).length },
  price_types: { tbl: 'price_types', t: 'Narx turi', rows: () => D.ptypes, use: r => D.clients.filter(c => c.price_type_id === r.id).length },
  r_visit: { tbl: 'reasons', kind: 'visit', t: 'Tashrif natijasi', rows: () => D.reasons.filter(x => x.kind === 'visit') },
  r_cancel: { tbl: 'reasons', kind: 'cancel', t: 'Bekor qilish sababi', rows: () => D.reasons.filter(x => x.kind === 'cancel') },
  r_return: { tbl: 'reasons', kind: 'return', t: 'Qaytarish sababi', rows: () => D.reasons.filter(x => x.kind === 'return') },
  r_writeoff: { tbl: 'reasons', kind: 'writeoff', t: 'Hisobdan chiqarish sababi', rows: () => D.reasons.filter(x => x.kind === 'writeoff') },
  r_cash: { tbl: 'reasons', kind: 'cash', t: 'Kassa farqi sababi', rows: () => D.reasons.filter(x => x.kind === 'cash') },
  exp_cats: { tbl: 'expense_categories', t: 'Xarajat turi', rows: () => D.ecats },
  boxes: { tbl: 'cashboxes', t: 'Kassa', rows: () => D.boxes },
  chains: { tbl: 'chains', t: 'Tarmoq', rows: () => D.chains, use: r => D.clients.filter(c => c.chain_id === r.id && !c.merged_into).length },
};
const refUse = (k, r) => REF[k].use ? REF[k].use(r) : null;
const refLoad = k => ({ reasons: ['reasons'], expense_categories: ['boxes', 'exps', 'pnl'], cashboxes: ['boxes', 'boxrep'], chains: ['chains'] })[REF[k].tbl] || ['ref', 'clients'];
function refList(k) {
  const R = REF[k], rows = R.rows(), shops = !!R.use;
  return `<table class="stack"><thead><tr><th>Nomi</th>${shops ? '<th class="n">Do\'konlar</th>' : ''}<th>Holat</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.active ? '' : 'stale'}"><td><b>${esc(r.name)}</b></td>${shops ? `<td class="n">${fm(refUse(k, r))}</td>` : ''}<td>${r.active ? '<span class="bdg ok">Faol</span>' : '<span class="bdg bad">O\'chirilgan</span>'}</td><td><button class="btn sm" data-a="refEdit" data-id="${k}|${esc(r.id)}">O'zgartirish</button></td></tr>`).join('') || `<tr><td colspan="${shops ? 4 : 3}" class="mut">Hali yo'q</td></tr>`}</tbody></table>
    <div class="tools" style="margin-top:10px"><input id="rn_${k}" placeholder="Yangi: nomi" aria-label="Yangi ${R.t.toLowerCase()}"><button class="btn" data-a="refAdd" data-id="${k}">Qo'shish</button></div>`;
}
function priceGrid() {
  const pts = D.ptypes.filter(t => t.active), ps = D.products.filter(p => p.active), op = HAS.opt;
  if ((!pts.length && !op) || !ps.length) return '<p class="mut">Narx turi va sotuvdagi mahsulot bo\'lsa, shu yerda narxlar jadvali chiqadi.</p>';
  return `<div class="scroll" style="margin-top:14px"><table class="pgrid"><thead><tr><th>Mahsulot</th><th class="n">Asosiy narx</th>${op ? '<th class="n">Optom narx</th><th class="n">Optom: kamida</th>' : ''}${pts.map(t => `<th class="n">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>
    ${ps.map(p => `<tr><td><b>${esc(p.name)}</b> <small class="mut">${esc(p.unit || '')}</small></td><td class="n">${fm(p.price)}</td>${op ? `<td class="n"><input class="opi" data-p="${esc(p.id)}" inputmode="numeric" value="${p.opt_price != null ? fmi(p.opt_price) : ''}" placeholder="yo'q" aria-label="${esc(p.name + ' · optom narx')}"></td><td class="n"><input class="omi" data-p="${esc(p.id)}" inputmode="numeric" value="${fmi(p.opt_min ?? 50)}" aria-label="${esc(p.name + ' · optom: kamida')}"></td>` : ''}${pts.map(t => { const v = D.pp.get(t.id + '|' + p.id); return `<td class="n"><input class="ppi" data-t="${esc(t.id)}" data-p="${esc(p.id)}" inputmode="numeric" value="${v != null ? fmi(v) : ''}" placeholder="${fmi(p.price)}" aria-label="${esc(p.name + ' · ' + t.name)}"></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="mut" style="font-size:13px">Bo'sh katak: shu narx turidagi do'kon mahsulotni asosiy narxda oladi. Asosiy narx «Ombor» bo'limida o'zgaradi. Yangi narx keyingi buyurtmalarga qo'llanadi.</p>
    ${op ? `<p class="mut" style="font-size:13px">Optom narx: buyurtmada shu mahsulotdan «kamida» va undan ko'p bo'lsa, agent optom narxni tanlay oladi (oddiy narxda sotishi ham mumkin). Yetkazishda kam berilsa, narx oddiyga qaytadi. Bo'sh — bu mahsulotga optom yo'q. Bitta do'konga alohida chegara — do'kon kartasida.</p>
    <div class="tools" style="margin:0 0 10px"><input id="om_all" inputmode="numeric" placeholder="50" aria-label="Hamma mahsulotga optom chegarasi" style="max-width:110px"><button class="btn" type="button" data-a="omAll">«Kamida» — hamma mahsulotga</button></div>` : ''}
    <button class="btn pri" data-a="ppSave">Narxlarni saqlash</button>`;
}
VIEWS.malumot = {
  html() {
    return `<div class="vh"><h1>Ma'lumotnomalar</h1></div>
      <div class="grid2"><section class="sec"><h2>Hududlar</h2><p class="sub">Do'konlar shu ro'yxatdan tanlanadi. Nomini o'zgartirsangiz, do'konlarda ham o'zgaradi.</p>${refList('territories')}</section>
      <section class="sec"><h2>Mijoz toifalari</h2><p class="sub">Chakana, supermarket, HoReCa va hokazo: hisobotlarda shu bo'yicha ajratiladi.</p>${refList('client_categories')}</section></div>
      <section class="sec"><h2>Narx turlari</h2><p class="sub">Har xil do'konlarga har xil narx: do'kon kartasida narx turini tanlaysiz (yoki «Mijozlar»da birdan ko'p do'konga). Narx turi yo'q do'kon asosiy narxni to'laydi.</p>${refList('price_types')}${priceGrid()}</section>
      ${HAS.chain ? `<section class="sec"><h2>Tarmoqlar</h2><p class="sub">Bir nechta filiali bor do'konlar (masalan, «Buka fitness»): do'kon kartasida tarmog'ini tanlaysiz. Har filialning qarzi, hisobi, mas'ul shaxsi va telefoni alohida; «Hisobotlar → Tarmoqlar»da — tarmoq bo'yicha jami va har filial.</p>${refList('chains')}</section>` : ''}
      <section class="sec"><h2>Sabablar</h2><p class="sub">Agent va dostavshik ro'yxatdan tanlaydi. Avval yozilganlar o'zgarmaydi: nomni o'zgartirsangiz, yangisi keyingi yozuvlarga qo'llanadi.</p>
      <div class="grid2"><div><h3>Tashrif natijasi («Keldim»)</h3>${refList('r_visit')}</div><div><h3>Buyurtmani bekor qilish</h3>${refList('r_cancel')}</div><div><h3>Qaytarish sababi</h3>${refList('r_return')}</div>${HAS.sup ? `<div><h3>Hisobdan chiqarish sababi</h3>${refList('r_writeoff')}</div>` : ''}${HAS.iss ? `<div><h3>Kassa farqi sababi</h3>${refList('r_cash')}</div>` : ''}</div></section>
      ${D.boxes.length ? `<section class="sec"><h2>Pul</h2><p class="sub">Kassalar: pul turadigan joylar (naqd kassa, bank hisobi, Click, seyf). Xarajat turlari foyda hisobotida alohida qator bo'ladi; nomini o'zgartirsangiz, ochiq oylardagi xarajatlarda ham o'zgaradi.</p>
      <div class="grid2"><div><h3>Kassalar</h3>${refList('boxes')}</div><div><h3>Xarajat turlari</h3>${refList('exp_cats')}</div></div></section>` : ''}`;
  },
};
function refSheet(key) {
  const [k, id] = key.split('|'); if (!ready(() => refSheet(key), [refLoad(k)[0]])) return;
  const R = REF[k], r = R?.rows().find(x => x.id === id); if (!r) return;
  const used = refUse(k, r) || 0, fixed = R.tbl === 'cashboxes' && !!r.def_for; // the three default boxes stay
  openSheet(`${shHead(R.t + ': ' + r.name)}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="rf_n" value="${esc(r.name)}"></label>
    <label class="fld"><span>Ro'yxatdagi o'rni</span><input id="rf_s" inputmode="numeric" value="${esc(r.sort ?? 99)}"></label>
    ${fixed ? `<input type="checkbox" id="rf_a" checked hidden><p class="mut" style="margin:0">Asosiy kassa: ${esc(PM[r.def_for])} to'lovlari, kassa tanlanmasa, shu yerga tushadi. Uni o'chirib bo'lmaydi, nomini o'zgartirish mumkin.</p>`
      : `<label class="chk"><input type="checkbox" id="rf_a"${r.active ? ' checked' : ''}> Faol (ro'yxatlarda ko'rinadi)</label>`}
    ${R.use ? `<p class="mut" style="margin:0">${fm(used)} ta do'konda ishlatilgan.${used ? " O'chirib bo'lmaydi: kerak bo'lmasa, «Faol»ni olib tashlang." : ''}</p>` : ''}</div>
    <div class="sh-f">${used || fixed ? '' : `<button class="btn danger" data-a="refDel" data-id="${esc(key)}">O'chirish</button>`}<span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="refSave" data-id="${esc(key)}">Saqlash</button></div>`);
}
// a shop's own wholesale thresholds: the office sets them in its card (empty: the product's own); the others see them
const optPs = () => D.products.filter(p => p.active && p.opt_price != null);
function coHtml(cid, boss) {
  const ps = optPs(), own = ps.filter(p => D.copt.has(cid + '|' + p.id));
  if (!boss) return own.length ? `<p class="mut" style="margin:0">Optom (shu do'konga alohida): ${own.map(p => `${esc(p.name)} — ${fm(D.copt.get(cid + '|' + p.id))} ${esc(p.unit || 'dona')}dan`).join(', ')}</p>` : '';
  if (!ps.length) return '';
  return `<details class="req"${own.length ? ' open' : ''}><summary>Optom: shu do'konga alohida chegara${own.length ? ' ✓' : ''}</summary>
    <p class="mut" style="margin:0 0 6px;font-size:13px">Bo'sh — hammaga umumiy chegara (Ma'lumotnomalar → Narx turlari). Kim va qachon o'zgartirgani jurnalga yoziladi.</p>
    <div class="row2">${ps.map(p => { const v = D.copt.get(cid + '|' + p.id); return `<label class="fld"><span>${esc(p.name)} · optom ${fm(p.opt_price)} so'm</span><input class="coi" data-p="${esc(p.id)}" inputmode="numeric" value="${v != null ? fmi(v) : ''}" placeholder="${fmi(p.opt_min ?? 50)} ${esc(p.unit || 'dona')}"></label>`; }).join('')}</div>
    <button class="btn" type="button" data-a="coSave" data-id="${esc(cid)}">Optom chegaralarini saqlash</button></details>`;
}
async function coSave(btn) {
  const cid = btn.dataset.id, up = [], del = [];
  for (const i of $$('.coi', sbox)) { if (i.value.trim() === i.defaultValue.trim()) continue;   // only what was changed here
    const pid = i.dataset.p, was = D.copt.get(cid + '|' + pid), s = i.value.trim(), v = amt(s);
    if (!s) { if (was != null) del.push(pid); } else if (!(v > 0) || v % 1) { i.focus(); return toast(`Chegarani butun son bilan yozing: «${s}» noto'g'ri`, 1); } else if (was == null || Math.abs(was - v) > 0.001) up.push({ client_id: cid, product_id: pid, min_qty: v }); }
  if (!up.length && !del.length) return toast("O'zgarish yo'q");
  const cells = $$('.coi', sbox).map(i => [i, i.value]), done = f => { for (const [i, v] of cells) if (f(i.dataset.p)) i.defaultValue = v; };   // as in ppSave
  await busy(btn, async written => {
    if (up.length) { await q(sb.from('client_opt').upsert(up, { onConflict: 'client_id,product_id' })); for (const x of up) D.copt.set(cid + '|' + x.product_id, x.min_qty); done(p => up.some(x => x.product_id === p)); }
    if (del.length) { await q(sb.from('client_opt').delete().eq('client_id', cid).in('product_id', del)); for (const x of del) D.copt.delete(cid + '|' + x); }
    done(() => true);
    toast(`Optom chegaralari saqlandi (${up.length + del.length} ta o'zgarish)`); written(); await saved('opt');   // written: the window may be closed while the list is read
  });
}
async function ppSave(btn) {
  const up = [], del = [], pu = [];
  // the wholesale price and threshold of each product (an empty price: no wholesale for it)
  // only what was changed on this page: a price another person has changed meanwhile is not written back
  const ch = i => !!i && i.value.trim() !== i.defaultValue.trim();
  for (const i of $$('.opi')) { const p = M.products.get(i.dataset.p), m = $(`.omi[data-p="${i.dataset.p}"]`), s = i.value.trim(), v = s ? amt(s) : null, mn = amt(m?.value.trim() || '');
    if (!ch(i) && !ch(m)) continue;
    if (s && (!(v > 0) || v % 1)) { i.focus(); return toast(`Optom narxni butun son bilan yozing: «${s}» noto'g'ri`, 1); }
    if (!(mn > 0) || mn % 1) { m?.focus(); return toast(`«${p?.name || ''}»: optom chegarasini butun son bilan yozing`, 1); }
    const vch = p && ch(i) && ((v == null) !== (p.opt_price == null) || (v != null && Math.abs(v - p.opt_price) > 0.001));
    // a wholesale price being written must be below the usual one (one written before stays as it is: it is simply not offered)
    if (vch && v != null && v >= +p.price) { i.focus(); return toast(`«${p.name}»: optom narx oddiy narxdan (${fm(p.price)} so'm) past bo'lsin`, 1); }
    const mch = p && ch(m) && Math.abs(mn - (+p.opt_min || 50)) > 0.001;
    if (vch || mch) pu.push([p.id, { ...(vch ? { opt_price: v } : {}), ...(mch ? { opt_min: mn } : {}) }]); }
  for (const i of $$('.ppi').filter(ch)) { const k = i.dataset.t + '|' + i.dataset.p, was = D.pp.get(k), s = i.value.trim(), v = amt(s);
    if (!s) { if (was != null) del.push([i.dataset.t, i.dataset.p]); } else if (!(v >= 0)) { i.focus(); return toast(`Narxni raqam bilan yozing: «${s}» noto'g'ri`, 1); } else if (was == null || Math.abs(was - v) > 0.001) up.push({ price_type_id: i.dataset.t, product_id: i.dataset.p, price: v }); }
  if (!up.length && !del.length && !pu.length) { for (const i of $$('.ppi, .opi, .omi').filter(ch)) i.value = i.defaultValue; return toast("O'zgarish yo'q"); }
  // a cell counts as written with what it held when the button was pressed: typed over meanwhile, it is a change again
  const cells = $$('.ppi, .opi, .omi').filter(ch).map(i => [i, i.value]), done = f => { for (const [i, v] of cells) if (f(i)) i.defaultValue = v; };
  const ofType = l => i => i.matches('.ppi') && l.some(([t, p]) => t === i.dataset.t && p === i.dataset.p);
  await busy(btn, async () => {
    // each written price is at once the known one: put back to the old one before the lists come, it is a change again
    if (up.length) { await q(sb.from('product_prices').upsert(up, { onConflict: 'price_type_id,product_id' })); for (const x of up) D.pp.set(x.price_type_id + '|' + x.product_id, x.price); done(ofType(up.map(x => [x.price_type_id, x.product_id]))); }
    for (const [t, p] of del) { await q(sb.from('product_prices').delete().eq('price_type_id', t).eq('product_id', p)); D.pp.delete(t + '|' + p); done(ofType([[t, p]])); }
    for (const [id, row] of pu) { await q(sb.from('products').update(row).eq('id', id)); Object.assign(M.products.get(id) || {}, row); done(i => !i.matches('.ppi') && i.dataset.p === id); }
    done(() => true);
    toast(`Narxlar saqlandi (${up.length + del.length + pu.length} ta o'zgarish)`);
    // drawn again with the prices as written, whether the lists came or not — but not over a price being typed meanwhile
    await saved('ref', 'products'); netDraw();
  });
}

/* staff */
VIEWS.xodim = {
  html() {
    const last = new Map(); for (const l of D.locs) last.set(l.staff_id, l);
    return `<div class="vh"><h1>Xodimlar</h1><button class="btn pri" data-a="sNew">+ Xodim qo'shish</button></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Ism</th><th>Lavozim</th><th>Login</th><th>Telefon</th><th>Holat</th></tr></thead><tbody>
      ${D.staff.filter(s => s.active).map(s => `<tr class="click" data-a="sEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${RL[s.role]}</td><td>${esc(s.login || (s.role === 'rahbar' ? '(email)' : '—'))}</td><td>${esc(s.phone || '')}</td><td><span class="bdg ok">Faol</span></td></tr>`).join('')}</tbody></table></div>
      ${D.staff.some(s => !s.active) ? `<section class="sec"><h2>Arxiv (${D.staff.filter(s => !s.active).length})</h2><p class="sub">Tizimga kira olmaydi; hisobotlarda ismi qoladi. Bosing — kartasi ochiladi, u yerda «Arxivdan qaytarish».</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Ism</th><th>Lavozim</th><th>Login</th><th>Arxivga olingan</th></tr></thead><tbody>
      ${D.staff.filter(s => !s.active).map(s => `<tr class="click stale" data-a="sEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${RL[s.role]}</td><td>${esc(s.login || '—')}</td><td>${esc(archLine(s.id))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <p class="note" style="margin-top:16px">Har bir xodimga login va parol berasiz. Xodim telefonida shu sayt manzilini ochib, login-parol bilan kiradi va «Bosh ekranga qo'shish» orqali ilova sifatida o'rnatadi.</p>`;
  },
};
function staffSheet(id) {
  if (id && !ready(() => staffSheet(id), ['staff'])) return;
  const s = id ? M.staff.get(id) : null, roles = S.role === 'rahbar' ? ['operator', 'supervisor', 'agent', 'driver'] : ['supervisor', 'agent', 'driver'];
  const svs = D.staff.filter(x => x.role === 'supervisor' && (x.active || x.id === s?.supervisor_id));
  const canEdit = !s ? true : S.role === 'rahbar' ? (s.role !== 'rahbar' || s.id === S.me.id) : roles.includes(s.role);
  openSheet(`${shHead(s ? s.name : 'Yangi xodim')}<div class="sh-b">
    <label class="fld"><span>Ism familiya</span><input id="s_name" value="${esc(s?.name || '')}"${canEdit ? '' : ' readonly'}></label>
    <div class="row2">${s?.role === 'rahbar' ? '' : `<label class="fld"><span>Lavozim</span><select id="s_role"${canEdit ? '' : ' disabled'}>${opts(roles.map(r => [r, RL[r]]), s?.role || 'agent')}</select></label>`}
    <label class="fld"><span>Telefon</span><input id="s_phone" type="tel" value="${esc(s?.phone || '')}"${canEdit ? '' : ' readonly'}></label></div>
    ${svs.length && s?.role !== 'rahbar' ? `<label class="fld" id="s_svf"${(s?.role || 'agent') === 'agent' ? '' : ' hidden'}><span>Supervayzeri (agent uchun)</span><select id="s_sv"${canEdit ? '' : ' disabled'}>${opts(svs.map(x => [x.id, x.name]), s?.supervisor_id || '', "Yo'q")}</select></label>` : ''}
    ${s?.role === 'supervisor' ? `<p class="mut" style="margin:0">Agentlari: ${esc(D.staff.filter(x => x.supervisor_id === s.id).map(x => x.name).join(', ') || "hali yo'q (agent kartasida supervayzerni tanlang)")}</p>` : ''}
    ${s ? `<p class="mut">Login: <b>${esc(s.login || '—')}</b></p>` : `<div class="row2"><label class="fld"><span>Login (lotin harflari, raqam)</span><input id="s_login" autocapitalize="none" spellcheck="false" placeholder="masalan: aziz"></label>
      <label class="fld"><span>Parol (kamida 8 belgi)</span><input id="s_pass" type="text" autocomplete="new-password"></label></div>`}
    ${s && canEdit && s.role !== 'rahbar' ? `<div class="row2"><label class="fld"><span>Yangi parol</span><input id="s_np" type="text" autocomplete="new-password" placeholder="kamida 8 belgi"></label><div class="fld"><span>&nbsp;</span><button class="btn" data-a="sPass" data-id="${esc(s.id)}">Parolni almashtirish</button></div></div>` : ''}
    ${s && !s.active ? `<p class="note" style="margin:0"><b>Arxivda:</b> ${esc(archLine(s.id))}</p>` : ''}
    </div><div class="sh-f">${s && canEdit && s.role !== 'rahbar' && s.id !== S.me.id ? (s.active ? `<button class="btn danger" data-a="sArch" data-id="${esc(s.id)}">Arxivga olish</button>` : `<button class="btn" data-a="sBack" data-id="${esc(s.id)}">Arxivdan qaytarish</button>`) : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button>${canEdit ? `<button class="btn pri" data-a="sSave" data-id="${esc(id || '')}">Saqlash</button>` : ''}</div>`);
}

/* ---------- the archive: a shop or a staff member is taken off only with a reason, and can be brought back (office) ---------- */
// the last line of its history: when, why, who (a shop switched off before stage 19 has none)
const archLine = id => { const r = M.alog?.get(id);
  return r && r.action === 'archive' ? `${dFull(tkDay(r.at))} · ${r.reason}${r.note ? ` (${r.note})` : ''}${r.actor ? ` · ${sName(r.actor)}` : ''}` : "sababi yozilmagan (oldin o'chirilgan)"; };
function archSheet(kind, id) {
  const st = kind === 'staff', x = st ? M.staff.get(id) : M.clients.get(id); if (!x) return;
  const w = [], shops = st ? D.clients.filter(c => c.active !== false && !c.merged_into && (c.agent_id === id || c.agent2_id === id || c.driver_id === id)).length : 0;
  if (!st && debtOf(id) > 0.5) w.push(`<p class="note" style="margin:0">Qarzi bor: <b>${fm(debtOf(id))}</b> so'm. Qarz o'chmaydi — «Qarzdor do'konlar»da qoladi, to'lovni olish mumkin.</p>`);
  if (st && onHand(id) > 0.5) w.push(`<p class="red" style="margin:0">Qo'lida <b>${fm(onHand(id))}</b> so'm naqd bor: avval Kassa → «Qabul qildim». Shundan keyin arxivga olinadi.</p>`);
  const open = st ? D.orders.filter(o => o.driver_id === id && ['new', 'confirmed', 'onway'].includes(o.status)).length : 0;
  if (open) w.push(`<p class="red" style="margin:0"><b>${fm(open)}</b> ta yetkazilmagan buyurtmasi bor: avval ularni boshqa dostavshikka bering (Buyurtmalar). Shundan keyin arxivga olinadi.</p>`);
  const rOpen = st ? (D.rets || []).filter(r => r.driver_id === id && r.status === 'new').length : 0;
  if (rOpen) w.push(`<p class="red" style="margin:0"><b>${fm(rOpen)}</b> ta olinmagan qaytarishi bor: avval ularni boshqa dostavshikka bering (Qaytarish). Shundan keyin arxivga olinadi.</p>`);
  if (shops) w.push(`<p class="note" style="margin:0">${fm(shops)} ta do'koni bor: boshqa ${x.role === 'driver' ? 'dostavshik' : 'agent'}ga o'tkazing (Mijozlar → ${x.role === 'driver' ? '' : 'agent filtri → '}«birdan o'zgartirish»).</p>`);
  openSheet(`${shHead(`${x.name} — arxivga olish`)}<div class="sh-b">
    <label class="fld"><span>Sababi <b class="red">*</b></span><select id="ar_r">${opts(rsn(st ? 'arch_staff' : 'arch_client').map(r => [r, r]), '', '—')}</select></label>
    <label class="fld"><span>Izoh</span><input id="ar_n" maxlength="500" autocomplete="off" placeholder="${st ? 'masalan: 20-dekabrdan ishlamaydi' : 'masalan: ijara tugadi'}"></label>
    ${w.join('')}
    <p class="mut" style="margin:0">${st ? 'Arxivdagi xodim tizimga kira olmaydi; hisobotlarda ismi qoladi.' : "Agent, dostavshik va buyurtmada do'kon tanlashda ko'rinmaydi, yangi buyurtma olinmaydi. Buyurtma, to'lov va hisobotlar o'z holicha qoladi."} Kerak bo'lsa, «Arxivdan qaytarish» bilan qaytariladi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn danger" data-a="arGo" data-id="${esc(kind + ':' + id)}">Arxivga olish</button></div>`);
}
async function archGo(kid, btn) {
  const [kind, id] = kid.split(':'), st = kind === 'staff', r = $('#ar_r').value, n = $('#ar_n').value.trim();
  if (!r) return toast('Sababini tanlang', 1);
  if (r === 'Boshqa' && n.length < 3) return toast("«Boshqa» bo'lsa, izohda nega ekanini yozing", 1);
  await busy(btn, async () => {
    await q(sb.rpc(st ? 'staff_archive' : 'client_archive', { [st ? 'sid' : 'cid']: id, arch: true, reason: r, note: n || null }));
    // the sign-in is locked too, as «O'chirish» did (one with no sign-in has none); if that fails, the archived account
    // still can do nothing in the app, and the office is told
    let lockErr = '';
    if (st && M.staff.get(id)?.user_id) await fn('staff-admin', { action: 'active', staff_id: id, active: false }).catch(e => { lockErr = errText(e); });
    closeSheet(); toast(lockErr ? `Arxivga olindi (ilovada hech narsa ko'rmaydi), lekin kirish yopilmadi: ${lockErr}` : 'Arxivga olindi', !!lockErr);
    await saved(st ? 'staff' : 'clients', 'alog'); render();
  });
}
async function archBack(kind, id, btn) {
  const st = kind === 'staff', x = st ? M.staff.get(id) : M.clients.get(id); if (!x) return;
  if (!(await ask(`${x.name} arxivdan qaytarilsinmi?${st ? ' U yana tizimga kira oladi.' : " Do'kon yana ro'yxatlarda ko'rinadi va buyurtma olinadi."}`))) return;
  await busy(btn, async () => {
    // a staff member with a sign-in comes back with it opened (staff-admin: the card first, then the sign-in);
    // a shop, or a staff member with no sign-in (test staff, one added in the SQL Editor), by the archive button
    if (st && x.user_id) await fn('staff-admin', { action: 'active', staff_id: id, active: true });
    else await q(sb.rpc(st ? 'staff_archive' : 'client_archive', { [st ? 'sid' : 'cid']: id, arch: false }));
    closeSheet(); toast('Arxivdan qaytarildi'); await saved(st ? 'staff' : 'clients', 'alog'); render();
  });
}

/* ---------- money ---------- */
const onHand = id => { const c = D.cash.get(id); return c ? c.got - c.gave : 0; };
const delBtn = (a, id) => `<button class="btn sm danger" data-a="${a}" data-id="${esc(id)}">O'chirish</button>`;
VIEWS.kassa = {
  html() {
    const m = S.month, by = k => sum(D.pays.filter(p => p.method === k), p => p.amount), inc = by('cash') + by('transfer') + by('click'), xs = sum(D.exps, e => e.amount);
    const hold = D.staff.filter(s => s.role !== 'rahbar' && D.cash.get(s.id) && (D.cash.get(s.id).got || D.cash.get(s.id).gave)).sort((a, b) => onHand(b.id) - onHand(a.id));
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id));
    return `<div class="vh"><h1>Kassa</h1>${HAS.iss ? `<a class="btn" href="#farq">Kassa farqlari${issWait().length ? ` <span class="cnt bad">${issWait().length}</span>` : ''}</a>` : ''}<button class="btn" data-a="kHand">Naqd topshirildi</button><button class="btn" data-a="kExp">+ Xarajat</button><button class="btn pri" data-a="kPay">+ To'lov</button></div>
      <div class="tools">${monthSel()}</div>${closedNote(m)}${issAlert()}
      <section class="kpis"><div class="kpi"><span>Naqd</span><b>${fm(by('cash'))}</b></div><div class="kpi"><span>O'tkazma</span><b>${fm(by('transfer'))}</b></div><div class="kpi"><span>Click / Payme</span><b>${fm(by('click'))}</b></div>
      <div class="kpi"><span>Tushum − xarajat</span><b class="acc">${fm(inc - xs)}</b><small>Tushum ${fm(inc)} · xarajat ${fm(xs)}${S.role === 'operator' && HAS.task ? ' (ish haqisiz)' : ''}</small></div></section>
      ${boxesHtml()}
      <section class="sec"><h2>Xodimlar qo'lidagi naqd pul</h2><p class="sub">Yig'ilgan naqd minus kassaga topshirilgan, butun davr uchun</p>
      ${hold.length ? `<table class="stack"><thead><tr><th>Xodim</th><th class="n">Yig'gan naqd</th><th class="n">Topshirgan</th><th class="n">Qo'lida</th><th></th></tr></thead><tbody>${hold.map(s => { const c = D.cash.get(s.id), h = c.got - c.gave;
        return `<tr><td><b>${esc(s.name)}</b> <small>${RL[s.role]}</small></td><td class="n">${fm(c.got)}</td><td class="n">${fm(c.gave)}</td><td class="n"><b class="${h > 0.5 ? 'red' : ''}">${fm(h)}</b></td><td>${h > 0.5 ? `<button class="btn sm" data-a="kHand" data-id="${esc(s.id)}">Qabul qildim</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Hali hech kim naqd yig\'magan</p>'}</section>
      <section class="sec"><h2>Qarzdor do'konlar</h2><p class="sub">Jami qarz: <b>${fm(sum(debtors, c => debtOf(c.id)))}</b> so'm · ${debtors.length} ta do'kon</p>${HAS.col && debtors.length ? `<div class="acts" style="margin:0 0 10px"><button class="btn pri" data-a="colNew">Inkassatsiya topshirish</button></div>` : ''}
      ${debtors.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Agent</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th><th></th></tr></thead><tbody>${debtors.slice(0, 50).map(c => `<tr><td><b>${esc(c.name)}</b><br><small>${esc([c.district, c.phone].filter(Boolean).join(' · '))}</small>${colBadge(c.id)}</td><td>${c.agent_id ? esc(sName(c.agent_id)) : '—'}</td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n"><b class="red">${fm(debtOf(c.id))}</b></td><td><button class="btn sm" data-a="kPay" data-id="${esc(c.id)}">To'lov</button></td></tr>`).join('')}</tbody></table>${debtors.length > 50 ? '<p class="mut">Eng katta 50 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Qarzdor do\'kon yo\'q</p>'}</section>
      ${HAS.col ? colOfficeHtml() : ''}
      <section class="sec"><h2>To'lovlar · ${monthName(m)}</h2>${D.pays.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mijoz</th><th>Usul</th><th>Kim oldi / qayerga</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.pays.slice(0, 300).map(p => `<tr><td>${dFull(p.date)}</td><td>${esc(cName(p.client_id))}${p.note ? `<br><small>${esc(p.note)}</small>` : ''}</td><td>${esc(PM[p.method] || p.method)}</td><td>${p.staff_id && p.method === 'cash' ? esc(sName(p.staff_id)) : D.boxes.length ? esc(boxOf(p.cashbox_id, p.method)) : p.staff_id ? esc(sName(p.staff_id)) : 'Ofis'}</td><td class="n">${fm(p.amount)}</td><td>${delBtn('kPayDel', p.id)}</td></tr>`).join('')}</tbody></table>${D.pays.length > 300 ? '<p class="mut">Oxirgi 300 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Bu oyda to\'lov yo\'q</p>'}</section>
      <section class="sec"><h2>Xarajatlar · ${monthName(m)}</h2>${D.exps.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Turi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.exps.map(e => `<tr><td>${dFull(e.date)}</td><td>${esc(e.category)}${e.staff_id ? `<br><small class="mut">${esc(sName(e.staff_id))}${e.salary_month && e.salary_month !== e.date.slice(0, 7) ? ` · ${monthName(e.salary_month)} uchun` : ''}</small>` : ''}${e.driver_id ? `<br><small class="mut">Mashina: ${esc(sName(e.driver_id))}${e.liters ? ` · ${String(+e.liters).replace('.', ',')} l` : ''}</small>` : ''}</td><td>${esc(e.note || '')}${D.boxes.length ? `<br><small class="mut">${esc(boxOf(e.cashbox_id, 'cash'))}</small>` : ''}</td><td class="n">${fm(e.amount)}</td><td>${e.staff_id && S.role !== 'rahbar' ? '' : `<div class="tools" style="flex-wrap:nowrap">${e.staff_id ? '' : `<button class="btn sm" data-a="kExpEdit" data-id="${esc(e.id)}">O'zgartirish</button>`}${delBtn('kExpDel', e.id)}</div>`}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jami</td><td></td><td></td><td class="n">${fm(xs)}</td><td></td></tr></tfoot></table>` : '<p class="empty">Bu oyda xarajat kiritilmagan</p>'}</section>
      ${D.hands.length ? `<section class="sec"><h2>Kassaga topshirilgan naqd · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Sana</th><th>Kim topshirdi</th><th>Kim qabul qildi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${esc(sName(h.staff_id))}</td><td>${h.created_by ? esc(sName(h.created_by)) : '—'}${D.boxes.length ? `<br><small class="mut">${esc(boxOf(h.cashbox_id, 'cash'))}</small>` : ''}</td><td>${esc(h.note || '')}</td><td class="n">${fm(h.amount)}</td><td>${delBtn('kHandDel', h.id)}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${movesHtml()}`;
  },
};
/* cashboxes: where the office's money is. A payment, handover or expense with no box chosen goes to the default box
   of its kind (cash, bank transfer, Click). Cash a driver or agent holds is in no box until handed over. */
const boxName = id => D.boxes.find(b => b.id === id)?.name || '—';
const defBox = k => D.boxes.find(b => b.def_for === k);
const boxOf = (id, method) => boxName(id || defBox(method)?.id);
const boxOpts = (sel = '', none = '') => opts(D.boxes.filter(b => b.active || b.id === sel).map(b => [b.id, b.name]), sel, none);
function boxesHtml() {
  if (!D.boxes.length) return '';
  const cur = S.month === today().slice(0, 7), z = { b0: 0, inc: 0, out: 0, b1: 0 };
  const rows = D.boxes.filter(b => b.active || Math.abs((D.boxrep.get(b.id) || z).b1) > 0.5), T = k => sum(rows, b => (D.boxrep.get(b.id) || z)[k]);
  const kn = MO.boxrep === S.month, f = v => kn ? fm(v) : '—';   // the balances of this month have not come: not nought
  return `<section class="sec"><h2>Kassalar · ${monthName(S.month)}</h2><p class="sub">Kassa, bank hisobi va Click'dagi pul. Xodimlar qo'lidagi naqd bu yerga kirmaydi: «Naqd topshirildi» bilan kassaga tushadi.</p>
    <table class="stack"><thead><tr><th>Kassa</th><th class="n">Oy boshida</th><th class="n">Kirim</th><th class="n">Chiqim</th><th class="n">${cur ? 'Qoldiq' : 'Oy oxirida'}</th><th></th></tr></thead><tbody>
    ${rows.map(b => { const r = D.boxrep.get(b.id) || z; return `<tr><td><b>${esc(b.name)}</b>${b.def_for ? `<br><small class="mut">${esc(PM[b.def_for])} to'lovlari shu yerga</small>` : ''}</td><td class="n">${f(r.b0)}</td><td class="n">${f(r.inc)}</td><td class="n">${f(r.out)}</td><td class="n"><b class="${r.b1 < -0.5 ? 'red' : ''}">${f(r.b1)}</b></td><td>${cur ? `<button class="btn sm" data-a="mvFix" data-id="${esc(b.id)}">Sanoq</button>` : ''}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td>Jami</td><td class="n">${f(T('b0'))}</td><td class="n">${f(T('inc'))}</td><td class="n">${f(T('out'))}</td><td class="n">${f(T('b1'))}</td><td></td></tr></tfoot></table>
    ${kn ? '' : '<p class="note">Kassa qoldig\'i yuklanmadi: internet qaytganda o\'zi chiqadi.</p>'}
    <div class="tools" style="margin-top:10px"><button class="btn" data-a="mvNew" data-id="move">Kassadan kassaga</button><button class="btn" data-a="mvNew" data-id="in">Pul kiritildi</button><button class="btn" data-a="mvNew" data-id="out">Pul olindi</button></div>
    ${cur ? '<p class="mut" style="font-size:13px">«Sanoq»: «Sanadim» — kassadagi jami pulni yozing, ilova ortiqcha yoki kamomadni o\'zi topadi; yoki «Ortiqcha chiqdi» / «Kamomad chiqdi» — farq summasini o\'zingiz yozing. Birinchi marta shu bilan boshlang\'ich qoldiqni kiritasiz. Yozilganini pastdagi ro\'yxatda «O\'zgartirish» bilan tuzatish mumkin.</p>' : ''}</section>`;
}
function movesHtml() {
  if (!D.moves.length) return '';
  return `<section class="sec"><h2>Kassalar o'rtasida va boshqa pul harakatlari · ${monthName(S.month)}</h2><table class="stack"><thead><tr><th>Sana</th><th>Qayerdan</th><th>Qayerga</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
    ${D.moves.map(x => `<tr><td>${dFull(x.date)}</td><td>${x.from_id ? esc(boxName(x.from_id)) : '<span class="mut">tashqaridan</span>'}</td><td>${x.to_id ? esc(boxName(x.to_id)) : '<span class="mut">tashqariga</span>'}</td><td>${esc(x.note || '')}${x.created_by ? `<br><small class="mut">${esc(sName(x.created_by))}</small>` : ''}</td><td class="n">${fm(x.amount)}</td><td>${issOf(x.id)
      ? `<a class="bdg ${IST[issOf(x.id).status][0]}" href="#farq" title="Kassa farqlari bo'limida o'zgartiriladi">Kassa farqi</a>`
      : `<div class="tools" style="flex-wrap:nowrap"><button class="btn sm" data-a="mvEdit" data-id="${esc(x.id)}">O'zgartirish</button>${delBtn('mvDel', x.id)}</div>`}</td></tr>`).join('')}</tbody></table></section>`;
}
const MV = { move: "Kassadan kassaga o'tkazish", in: 'Kassaga pul kiritildi', out: 'Kassadan pul olindi', fix: 'Sanoq: kassadagi haqiqiy pul' };
// a count, three ways: the money counted (the app works out the surplus or the shortage), or the surplus or the
// shortage itself; the first count of an unused box is its opening sum
const MVM = {
  cnt: { l: "Kassada haqiqatda bor, so'm", n: "Sanoq bo'yicha tuzatish", h: 'Kassadagi pulni sanab, jami summani yozing.' },
  plus: { l: "Ortiqcha summa, so'm", n: 'Sanoqda ortiqcha chiqdi', h: "Hisobdan qancha ko'p chiqqanini yozing: kassaga kirim bo'lib yoziladi." },
  minus: { l: "Kamomad summa, so'm", n: 'Sanoqda kamomad chiqdi', h: "Hisobdan qancha kam chiqqanini yozing: kassadan chiqim bo'lib yoziladi." },
};
function mvDiff() {
  const i = $('#mv_real'), el = $('#mv_d'); if (!i || !el) return;
  const mode = $('#mv_mode')?.dataset.mode || 'cnt', v = i.value.trim(), a = amt(v), d = Math.round((a - +i.dataset.bal) * 100) / 100, bal = +i.dataset.bal;
  if (v === '' || !(a >= 0)) { el.className = 'note'; el.textContent = MVM[mode].h; return; }
  if (mode === 'plus') { el.className = 'note grn'; el.textContent = `Ortiqcha: +${fm(a)} so'm. Kassada bo'ladi: ${fm(bal + a)} so'm.`; return; }
  if (mode === 'minus') { el.className = 'note red'; el.textContent = `Kamomad: −${fm(a)} so'm. Kassada bo'ladi: ${fm(bal - a)} so'm.`; return; }
  if (i.dataset.first === '1') { el.className = 'note grn'; el.textContent = `Boshlang'ich qoldiq: ${fm(a)} so'm. Shundan keyin ilova o'zi hisoblaydi.`; return; }
  el.className = 'note ' + (d > 0.005 ? 'grn' : d < -0.005 ? 'red' : '');
  el.textContent = d > 0.005 ? `Ortiqcha (hisobdan ko'p): +${fm(d)} so'm — kassaga kirim bo'lib yoziladi.`
    : d < -0.005 ? `Kamomad (hisobdan kam): −${fm(-d)} so'm — kassadan chiqim bo'lib yoziladi.` : "Farq yo'q: hisob to'g'ri.";
}
function mvMode(mode, btn) {
  const seg = btn.closest('.seg'), old = MVM[seg.dataset.mode || 'cnt'], m = MVM[mode], note = $('#mv_note');
  // with the database update, a surplus or a shortage is a case of its own: how much there should have been, how much there was
  if (mode !== 'cnt' && HAS.iss) return issueSheet(null, { box: seg.dataset.box, kind: mode === 'minus' ? 'short' : 'over' });
  seg.dataset.mode = mode; [...seg.children].forEach(b => b.classList.toggle('on', b === btn));
  const def = mode === 'cnt' && $('#mv_real').dataset.first === '1' ? "Boshlang'ich qoldiq" : m.n;
  $('#mv_lbl').textContent = m.l; if (!note.value.trim() || note.value === old.n || note.value === "Boshlang'ich qoldiq") note.value = def;
  mvDiff(); $('#mv_real').focus();
}
async function moveSheet(kind, bid = '', x = null) {
  // a count needs the month's figures of the box (is it its opening sum?); the others only the list of boxes
  if (!ready(() => { const y = x && D.moves.find(m => m.id === x.id); if (!x || y) moveSheet(kind, bid, y || null); }, [...(kind === 'fix' ? ['boxes', 'boxrep'] : []), ...(x ? ['moves'] : [])], ['boxes'])) return;
  const kn = MO.boxrep === S.month, bal = id => (D.boxrep.get(id) || { b1: 0 }).b1, lo = D.boxes.filter(b => b.active || b.id === x?.from_id || b.id === x?.to_id).map(b => [b.id, `${b.name} · ${kn ? fm(bal(b.id)) : '—'}`]);
  // a count is checked against the box's balance today, worked out on the server; a box with no money and nothing
  // in or out this month or before gets its opening sum
  let now = 0, first = false;
  if (kind === 'fix') {
    try { now = +(await q(sb.rpc('cashbox_balance', { box: bid }))); } catch (e) { return toast(e.message, 1); }
    const r = D.boxrep.get(bid); first = Math.abs(now) < 0.005 && !(r && (Math.abs(r.b0) > 0.005 || r.inc > 0.005 || r.out > 0.005));
  }
  openSheet(`${shHead(x ? "O'zgartirish: " + MV[kind] : MV[kind])}<div class="sh-b">
    ${kind === 'fix' ? `<p class="note" style="margin:0"><b>${esc(boxName(bid))}</b>: hisob bo'yicha bugun <b>${fm(now)}</b> so'm.${first ? " Bu kassada hali pul yozilmagan: «Sanadim» bilan hozir undagi pulni yozsangiz, boshlang'ich qoldiq bo'ladi." : ''}</p>
      <div class="seg" id="mv_mode" data-mode="cnt" data-box="${esc(bid)}" role="group" aria-label="Sanoq"><button data-a="mvMode" data-id="cnt" class="on">Sanadim</button><button data-a="mvMode" data-id="plus">Ortiqcha chiqdi</button><button data-a="mvMode" data-id="minus">Kamomad chiqdi</button></div>
      <label class="fld"><span id="mv_lbl">${MVM.cnt.l}</span><input id="mv_real" inputmode="numeric" data-bal="${now}" data-first="${first ? 1 : 0}"></label>
      <p class="note" id="mv_d" style="margin:0">${MVM.cnt.h}</p>`
    : `${kind !== 'in' ? `<label class="fld"><span>Qayerdan</span><select id="mv_from">${opts(lo, x ? x.from_id || '' : bid || defBox('cash')?.id || '', 'Tanlang')}</select></label>` : ''}
      ${kind !== 'out' ? `<label class="fld"><span>Qayerga</span><select id="mv_to">${opts(lo, x ? x.to_id || '' : kind === 'in' ? bid || defBox('cash')?.id || '' : '', 'Tanlang')}</select></label>` : ''}
      <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="mv_amt" inputmode="numeric" value="${x ? esc(String(+x.amount)) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="mv_date" value="${esc(x?.date || today())}"></label></div>`}
    <label class="fld"><span>Izoh${kind === 'in' || kind === 'out' ? ': kim, nima uchun' : ''}</span><input id="mv_note" value="${esc(x ? x.note || '' : kind === 'fix' ? (first ? "Boshlang'ich qoldiq" : "Sanoq bo'yicha tuzatish") : '')}"></label>
    ${kind === 'out' ? '<p class="mut" style="margin:0;font-size:13px">Xarajat bo\'lsa, «+ Xarajat» bilan yozing: u foyda hisobiga kiradi. Bu yerda: rahbar olgan pul, qarzni qaytarish va shu kabilar.</p>' : ''}
    ${kind === 'in' ? '<p class="mut" style="margin:0;font-size:13px">Do\'kon to\'lovi bo\'lsa, «+ To\'lov» bilan yozing: u do\'kon qarzini kamaytiradi. Bu yerda: rahbar kiritgan pul, olingan qarz va shu kabilar.</p>' : ''}
    </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="mvSave" data-id="${kind}|${esc(bid)}|${esc(x?.id || '')}">Saqlash</button></div>`);
}
// a money move's kind follows its boxes: both — between boxes, only "to" — money put in, only "from" — taken out
const mvKind = x => x.from_id && x.to_id ? 'move' : x.to_id ? 'in' : 'out';
async function mvSave(key, btn) {
  const [kind, bid, eid] = key.split('|'); let row;
  if (kind === 'fix' && ($('#mv_mode')?.dataset.mode || 'cnt') !== 'cnt') { // the surplus or the shortage itself
    const plus = $('#mv_mode').dataset.mode === 'plus', a = amt($('#mv_real').value), note = $('#mv_note').value.trim() || MVM[plus ? 'plus' : 'minus'].n;
    if (!(a > 0)) return toast('Summani kiriting', 1);
    if (!(await ask(`${boxName(bid)}: ${plus ? 'ortiqcha' : 'kamomad'} ${fm(a)} so'm. Yozilsinmi?`))) return;
    return busy(btn, async () => { await addRow('cash_moves', { amount: a, date: today(), note, ...(plus ? { to_id: bid } : { from_id: bid }) }); closeSheet(); toast('Saqlandi'); await saved('moves', 'boxrep'); render(); });
  }
  if (kind === 'fix') {
    const real = amt($('#mv_real').value); if (!(real >= 0)) return toast("Summani to'g'ri yozing", 1);
    const diff = Math.round((real - +$('#mv_real').dataset.bal) * 100) / 100, note = $('#mv_note').value.trim(), first = $('#mv_real').dataset.first === '1';
    if (diff === 0) { closeSheet(); return toast("Farq yo'q: hisob to'g'ri"); }
    // a difference found by counting becomes a case: there should have been the balance, there was what was counted
    if (!first && HAS.iss) { const bal = +$('#mv_real').dataset.bal; return issueSheet(null, { box: bid, kind: diff < 0 ? 'short' : 'over', expected: bal, actual: real, count: true }); }
    if (!(await ask(first ? `${boxName(bid)}: boshlang'ich qoldiq ${fm(real)} so'm. Saqlansinmi?`
      : `${boxName(bid)}: ${diff > 0 ? `ortiqcha (hisobdan ko'p) ${fm(diff)} so'm` : `kamomad (hisobdan kam) ${fm(-diff)} so'm`}. Yozilsinmi?`))) return;
    // the server checks the balance again and writes the difference (refused if the balance changed meanwhile)
    return busy(btn, async () => { await q(sb.rpc('cash_count', { box: bid, counted: real, seen: diff, note: note || null })); closeSheet(); toast('Saqlandi'); await saved('moves', 'boxrep'); render(); });
  } else {
    const a = amt($('#mv_amt').value); if (!(a > 0)) return toast('Summani kiriting', 1);
    row = { amount: a, date: $('#mv_date').value || today(), note: $('#mv_note').value.trim() || null, from_id: $('#mv_from')?.value || null, to_id: $('#mv_to')?.value || null };
    if (kind !== 'in' && !row.from_id) return toast('Qayerdan: kassani tanlang', 1);
    if (kind !== 'out' && !row.to_id) return toast('Qayerga: kassani tanlang', 1);
    if (row.from_id && row.from_id === row.to_id) return toast("Kassaning o'ziga o'tkazib bo'lmaydi", 1);
    if (kind !== 'move' && !row.note) return toast('Izohga kim va nima uchun ekanini yozing', 1);
  }
  await busy(btn, async () => { await (eid ? q(sb.from('cash_moves').update(row).eq('id', eid)) : addRow('cash_moves', row)); closeSheet(); toast(eid ? "O'zgartirildi" : 'Saqlandi'); await saved('moves', 'boxrep'); render(); });
}

/* ---------- cash differences ---------- */
// red: no reason yet (the operator or the owner picks it); yellow: waits for the owner's check; green: settled.
// A fine is the owner's own step, with a comment, at any time.
const IST = { new: ['bad', 'Qizil', 'Sababi yozilmagan'], explained: ['warn', 'Sariq', 'Rahbar tekshiruvini kutmoqda'], resolved: ['ok', 'Yashil', 'Hal qilingan'] };
const issDiff = x => Math.round((+x.actual - +x.expected) * 100) / 100;
const issOf = moveId => D.iss.find(x => x.move_id === moveId);
const issFine = x => x.fine ? +x.fine : 0;
const issRk = x => x.reason_kind || (x.status !== 'new' && x.reason ? 'Boshqa' : '');
const ddm = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
// what waits for this person: the owner — red and yellow cases, the operator — red ones
const issWait = () => D.iss.filter(x => x.status === 'new' || (x.status === 'explained' && S.role === 'rahbar'));
// a staff list for a choice: those working in these roles, and the one already chosen
const stOpts = (roles, cur) => D.staff.filter(s => (s.active && (!roles || roles.includes(s.role))) || s.id === cur).map(s => [s.id, s.name + (roles ? '' : ` (${RL[s.role] || s.role})`)]);
// the office's list of reasons, and the case's own if it was taken off the list since
const issRsn = cur => [...new Set([...rsn('cash'), ...(cur ? [cur] : [])])].map(r => [r, r]);
function issueSheet(x = null, o = {}) {
  if (!ready(() => { const y = x && D.iss.find(i => i.id === x.id); if (!x || y) issueSheet(y || null, o); }, x ? ['iss'] : [], ['iss', 'boxes', 'reasons'])) return;
  const kind = x ? (issDiff(x) < 0 ? 'short' : 'over') : o.kind || 'short', cnt = !x && !!o.count, fix = cnt || !!x?.counted;
  const box = x?.cashbox_id || o.box || defBox('cash')?.id || '';
  const ex = x ? +x.expected : o.expected ?? '', ac = x ? +x.actual : o.actual ?? '';
  S.iss = { id: x?.id || '', count: cnt, rk: x?.reason_kind || '', rs: x?.reason || '' };
  openSheet(`${shHead(x ? "Kassa farqini o'zgartirish" : 'Kassa farqi')}<div class="sh-b">
    <div class="seg" id="is_kind" data-kind="${kind}" role="group" aria-label="Farq turi"><button data-a="isKind" data-id="short" class="${kind === 'short' ? 'on' : ''}"${fix ? ' disabled' : ''}>Kam chiqdi (kamomad)</button><button data-a="isKind" data-id="over" class="${kind === 'over' ? 'on' : ''}"${fix ? ' disabled' : ''}>Ko'p chiqdi (ortiqcha)</button></div>
    ${cnt ? `<p class="note" style="margin:0">Kassa sanaldi: hisob bo'yicha <b>${fm(ex)}</b> so'm bo'lishi kerak edi, sanaganda <b>${fm(ac)}</b> so'm chiqdi.</p>`
      : fix ? `<p class="note" style="margin:0">Bu farq kassani sanab yozilgan: kassa, sana va summalar o'zgarmaydi. Xato bo'lsa, rahbar uni o'chirib, kassani qayta sanaydi.</p>` : ''}
    <div class="row2"><label class="fld"><span>Kassa</span><select id="is_box"${fix ? ' disabled' : ''}>${boxOpts(box)}</select></label><label class="fld"><span>Sana</span><input type="date" id="is_date" value="${esc(x?.date || today())}" max="${today()}"${fix ? ' disabled' : ''}></label></div>
    <div class="row2"><label class="fld"><span>Qancha bo'lishi kerak edi, so'm</span><input id="is_ex" inputmode="numeric" value="${esc(String(ex))}"${fix ? ' readonly' : ''}></label><label class="fld"><span>Haqiqatda qancha chiqdi, so'm</span><input id="is_ac" inputmode="numeric" value="${esc(String(ac))}"${fix ? ' readonly' : ''}></label></div>
    <p class="note" id="is_res" style="margin:0"></p>
    <h3 style="margin:6px 0 0">Kim bilan bog'liq</h3>
    <div class="row2"><label class="fld"><span>Dostavshik</span><select id="is_dr">${opts(stOpts(['driver'], x?.driver_id), x?.driver_id || '', "Yo'q")}</select></label><label class="fld"><span>Agent</span><select id="is_ag">${opts(stOpts(['agent'], x?.agent_id), x?.agent_id || '', "Yo'q")}</select></label></div>
    <label class="fld"><span>Kassani kim qabul qildi</span><select id="is_tk">${opts(stOpts(null, x?.taker_id), x ? x.taker_id || '' : S.me.id, "Ko'rsatilmagan")}</select></label>
    <label class="fld"><span>Nima bo'ldi (izoh)</span><input id="is_note" value="${esc(x?.note || '')}"></label>
    <label class="fld"><span>Sabab — tanlansa, farq qizildan sariqqa o'tadi</span><select id="is_rk">${opts(issRsn(x?.reason_kind), x?.reason_kind || '', 'Hali tanlanmagan (qizil)')}</select></label>
    <label class="fld"><span>Sabab haqida batafsil (shart emas)</span><textarea id="is_rs" rows="2">${esc(x?.reason || '')}</textarea></label>
    </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isSave">Saqlash</button></div>`);
  isRes();
}
// the two sums as they are typed: how much less or more, and whether it matches the chosen kind
function isVals() {
  const e = $('#is_ex').value.trim().replace('−', '-'), a = $('#is_ac').value.trim(), kind = $('#is_kind').dataset.kind;
  const neg = $('#is_ex').readOnly && e.startsWith('-'), ex = neg ? -amt(e.slice(1)) : amt(e), ac = amt(a);
  const ok = Number.isFinite(ex) && ac >= 0;
  return { ok, ex, ac, kind, d: ok ? Math.round((ac - ex) * 100) / 100 : 0 };
}
function isRes() {
  const el = $('#is_res'); if (!el) return; const { ok, ex, ac, kind, d } = isVals();
  if (!ok) { el.className = 'note'; el.textContent = "Ikkala summani yozing: qancha bo'lishi kerak edi va haqiqatda qancha chiqdi."; return; }
  if (!d) { el.className = 'note'; el.textContent = "Farq yo'q: summalar bir xil."; return; }
  if ((d < 0) !== (kind === 'short')) { el.className = 'note warn'; el.textContent = d < 0 ? 'Haqiqatda kam chiqdi — bu kamomad: yuqorida «Kam chiqdi»ni tanlang.' : "Haqiqatda ko'p chiqdi — bu ortiqcha: yuqorida «Ko'p chiqdi»ni tanlang."; return; }
  el.className = 'note ' + (d < 0 ? 'bad' : 'ok');
  el.innerHTML = `Kerak edi <b>${fm(ex)}</b> so'm, haqiqatda <b>${fm(ac)}</b> so'm — <b>${fm(Math.abs(d))} so'm ${d < 0 ? 'kam chiqdi (kamomad)' : "ko'p chiqdi (ortiqcha)"}</b>.`;
}
async function isSave(btn) {
  const { ok, ex, ac, kind, d } = isVals();
  if (!ok) return toast('Ikkala summani yozing', 1);
  if (!d) return toast("Farq yo'q: summalar bir xil", 1);
  if ((d < 0) !== (kind === 'short')) return toast(d < 0 ? 'Bu kamomad: «Kam chiqdi»ni tanlang' : "Bu ortiqcha: «Ko'p chiqdi»ni tanlang", 1);
  const p = { id: S.iss.id || null, box: $('#is_box').value, date: $('#is_date').value || today(), expected: ex, actual: ac, count: S.iss.count,
    agent_id: $('#is_ag').value || null, driver_id: $('#is_dr').value || null, taker_id: $('#is_tk').value || null,
    note: $('#is_note').value.trim(), reason_kind: $('#is_rk').value, reason: $('#is_rs').value.trim() };
  if (p.reason && !p.reason_kind) return toast("Sababni ro'yxatdan tanlang", 1);
  // an unchanged reason is not sent: a reason written meanwhile by someone else stays
  if (p.id && p.reason_kind === S.iss.rk && p.reason === S.iss.rs) { delete p.reason_kind; delete p.reason; }
  if (!p.box) return toast('Kassani tanlang', 1);
  const yellow = 'reason_kind' in p ? !!p.reason_kind : !!S.iss.rk;
  if (!(await ask(`Kerak edi ${fm(ex)} so'm, haqiqatda ${fm(ac)} so'm. ${d < 0 ? 'Kamomad' : 'Ortiqcha'}: ${fm(Math.abs(d))} so'm. «${boxName(p.box)}» shunga tuzatiladi, farq «Kassa farqlari»da ${yellow ? 'sariq' : 'qizil'} bo'lib turadi.${S.role !== 'rahbar' && !p.id ? " Saqlangandan keyin uni faqat rahbar o'zgartira oladi" + (yellow ? '.' : ' (sababini siz bir marta tanlashingiz mumkin).') : ''} Saqlansinmi?`))) return;
  await busy(btn, async () => { await (p.id ? q(sb.rpc('cash_issue_save', { p })) : rpcOnce('cash_issue_save', p)); closeSheet(); toast(p.id ? "O'zgartirildi" : 'Kassa farqi yozildi'); await saved('iss', 'moves', 'boxrep'); render(); });
}
const issHead = x => `<p class="note" style="margin:0">${dFull(x.date)} · ${esc(boxName(x.cashbox_id))}: ${issDiff(x) < 0 ? 'kamomad' : 'ortiqcha'} <b>${fm(Math.abs(issDiff(x)))}</b> so'm${x.driver_id ? ` · dostavshik ${esc(sName(x.driver_id))}` : ''}${x.taker_id ? ` · qabul qildi ${esc(sName(x.taker_id))}` : ''}</p>`;
function isReasonSheet(id) {
  const x = D.iss.find(y => y.id === id); if (!x) return;
  openSheet(`${shHead('Sabab')}<div class="sh-b">${issHead(x)}
    <label class="fld"><span>Sabab</span><select id="is_rk1">${opts(issRsn(x.reason_kind), x.reason_kind || '', 'Tanlang')}</select></label>
    <label class="fld"><span>Batafsil (shart emas)</span><textarea id="is_rs1" rows="3">${esc(x.reason || '')}</textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Sabab tanlangach farq sariq bo'ladi. Yashil qilish — faqat rahbar. Sabablar ro'yxati «Ma'lumotnomalar»da.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isReasonSave" data-id="${esc(id)}">Saqlash</button></div>`);
}
// the owner's fine: on whom, how much, and a comment
function isFineSheet(id) {
  const x = D.iss.find(y => y.id === id); if (!x) return; const d = issDiff(x), w = x.driver_id || x.agent_id || x.taker_id;
  openSheet(`${shHead('Jarima')}<div class="sh-b">${issHead(x)}
    ${issRk(x) ? `<p style="margin:0">Sabab: <b>${esc(issRk(x))}</b>${x.reason ? ' — ' + esc(x.reason) : ''}</p>` : '<p class="red" style="margin:0">Sabab hali yozilmagan</p>'}
    <div class="row2"><label class="fld"><span>Jarima, so'm</span><input id="is_fine" inputmode="numeric" value="${x.fine ? esc(String(+x.fine)) : ''}"></label>
    <label class="fld"><span>Kim to'laydi</span><select id="is_fw">${opts(stOpts(null, x.fine_staff), x.fine_staff || '', 'Tanlang')}</select></label></div>
    ${d < 0 ? `<div class="tools" style="margin:0"><button class="btn sm" data-a="isFineAll" data-id="${esc(id)}">Jarima = kamomad (${fm(-d)} so'm)${w ? ' — ' + esc(sName(w)) : ''}</button></div>` : ''}
    <label class="fld"><span>Jarima uchun izoh</span><textarea id="is_fn" rows="2">${esc(x.fine_note || '')}</textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Jarima shu yerda, statistikada va hisobotlarda ko'rinadi; ish haqidan ushlab qolish uchun uni «Ish haqi»da yozing.</p></div>
    <div class="sh-f"><span class="tot"></span>${x.fine ? `<button class="btn danger" data-a="isFineDel" data-id="${esc(id)}">Jarimani olib tashlash</button>` : ''}<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isFineSave" data-id="${esc(id)}">Saqlash</button></div>`);
}
async function isFineSave(id, btn) {
  const fs = $('#is_fine').value.trim(), fine = amt(fs), who = $('#is_fw').value || null, note = $('#is_fn').value.trim();
  if (/^\d{1,3}[.,]\d{3}$/.test(fs.replace(/\s/g, ''))) return toast('Summani nuqtasiz yozing: 100 000', 1);
  if (!(fine > 0)) return toast('Jarima summasini yozing', 1);
  if (!who) return toast("Jarimani kim to'lashini tanlang", 1);
  await busy(btn, async () => { await q(sb.rpc('cash_issue_fine', { iid: id, fine_sum: fine, fine_who: who, note: note || null })); closeSheet(); toast('Jarima yozildi'); await saved('iss'); render(); });
}
function issCard(x) {
  const d = issDiff(x), [cls, col, st] = IST[x.status], owner = S.role === 'rahbar', shut = isClosed(x.date.slice(0, 7));
  const who = [['Dostavshik', x.driver_id && sName(x.driver_id)], ['Agent', x.agent_id && sName(x.agent_id)], ['Kassani qabul qildi', x.taker_id && sName(x.taker_id)]].filter(r => r[1]);
  const b = [];
  if (x.status === 'new' || (owner && x.status === 'explained')) b.push(`<button class="btn sm${x.status === 'new' ? ' pri' : ''}" data-a="isReason" data-id="${esc(x.id)}">${x.reason_kind ? "Sababni o'zgartirish" : 'Sabab yozish'}</button>`);
  if (owner && x.status === 'explained') b.push(`<button class="btn sm pri" data-a="isOk" data-id="${esc(x.id)}">Hal qilindi (yashil)</button>`);
  if (owner) b.push(`<button class="btn sm" data-a="isFine" data-id="${esc(x.id)}">${x.fine ? "Jarimani o'zgartirish" : 'Jarima belgilash'}</button>`);
  if (owner && x.status === 'resolved') b.push(`<button class="btn sm" data-a="isReopen" data-id="${esc(x.id)}">Qayta ochish</button>`);
  if (owner && !shut && x.status !== 'resolved') b.push(`<button class="btn sm" data-a="isEdit" data-id="${esc(x.id)}">O'zgartirish</button>`);
  if (owner && !shut) b.push(delBtn('isDel', x.id));
  return `<div class="iss iss-${x.status}">
    <div class="iss-h"><b>${dFull(x.date)} · ${esc(boxName(x.cashbox_id))}${x.counted ? ' <small class="mut">· sanoq bilan</small>' : ''}</b><span class="bdg ${cls}">${col}: ${st}</span></div>
    <div class="iss-m">Kerak edi <b>${fm(x.expected)}</b> → chiqdi <b>${fm(x.actual)}</b> · <b class="${d < 0 ? 'red' : 'grn'}">${d < 0 ? 'Kamomad −' : 'Ortiqcha +'}${fm(Math.abs(d))} so'm</b></div>
    ${x.first_expected != null && (+x.first_expected !== +x.expected || +x.first_actual !== +x.actual) ? `<div class="warn">Dastlab yozilgan: kerak edi ${fm(x.first_expected)} → chiqdi ${fm(x.first_actual)} (farq ${fm(+x.first_actual - +x.first_expected)})</div>` : ''}
    ${who.length ? `<div class="iss-w">${who.map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
    ${x.note ? `<div>Izoh: ${esc(x.note)}</div>` : ''}
    <div>${issRk(x) ? `Sabab: <b>${esc(issRk(x))}</b>${x.reason ? ' — ' + esc(x.reason) : ''} <small class="mut">— ${esc(sName(x.reason_by))}, ${tm(x.reason_at)}</small>` : '<b class="red">Sabab yozilmagan</b>'}</div>
    ${x.fine ? `<div>Jarima: <b class="red">${fm(x.fine)} so'm</b> — <b>${esc(sName(x.fine_staff))}</b>${x.fine_note ? ` · ${esc(x.fine_note)}` : ''}${x.fine_by ? ` <small class="mut">— ${esc(sName(x.fine_by))}, ${tm(x.fine_at)}</small>` : ''}</div>` : ''}
    ${x.status === 'resolved' && x.resolved_by ? `<small class="mut">Hal qildi: ${esc(sName(x.resolved_by))}, ${tm(x.resolved_at)}</small>` : ''}
    <small class="mut">Yozdi: ${esc(sName(x.created_by))}, ${tm(x.created_at)}${x.edited_by ? ` · o'zgartirdi: ${esc(sName(x.edited_by))}, ${tm(x.edited_at)}` : ''}${shut ? ' · oy yopilgan' : ''}</small>
    ${b.length ? `<div class="tools" style="margin:6px 0 0">${b.join('')}</div>` : ''}</div>`;
}
// one case on its own, opened from a report row
function issOpen(id) { const x = D.iss.find(y => y.id === id); if (x) openSheet(`${shHead('Kassa farqi')}<div class="sh-b">${issCard(x)}</div>`); }
// per person, over the chosen cases: how often they are in one (as the driver, the agent, or who took the money), on which days,
// how much less and more, their fines and their most frequent reason; staff with no case work clean
function issPeople(l) {
  const P = new Map(), z = () => ({ n: 0, tk: 0, dr: 0, ag: 0, sh: 0, ov: 0, open: 0, fine: 0, days: [], rs: new Map() });
  for (const s of D.staff) if (s.active && ['driver', 'agent', 'operator'].includes(s.role)) P.set(s.id, z());
  for (const x of l) {
    const d = issDiff(x);
    for (const id of new Set([x.agent_id, x.driver_id, x.taker_id].filter(Boolean))) {
      const r = P.get(id) || z(); r.n++; if (x.taker_id === id) r.tk++; if (x.driver_id === id) r.dr++; if (x.agent_id === id) r.ag++;
      if (d < 0) r.sh -= d; else r.ov += d; if (x.status !== 'resolved') r.open++; r.days.push(x.date);
      const k = issRk(x) || 'Sababi yozilmagan'; r.rs.set(k, (r.rs.get(k) || 0) + 1); P.set(id, r);
    }
    if (x.fine && x.fine_staff) { const r = P.get(x.fine_staff) || z(); r.fine += +x.fine; P.set(x.fine_staff, r); }
  }
  return [...P].map(([id, r]) => ({ id, ...r, top: [...r.rs].sort((a, b) => b[1] - a[1])[0], days: [...new Set(r.days)].sort() }))
    .sort((a, b) => b.n - a.n || b.sh - a.sh || b.fine - a.fine || sName(a.id).localeCompare(sName(b.id)));
}
function issStats(base, mb, year) {
  const PP = issPeople(mb), dd = d => year ? `${ddm(d)}.${d.slice(2, 4)}` : ddm(d), sh = base.filter(x => issDiff(x) < 0), ov = base.filter(x => issDiff(x) > 0);
  const RS = new Map(); for (const x of base) { const k = issRk(x); const r = RS.get(k) || { n: 0, sh: 0, ov: 0 }; r.n++; if (issDiff(x) < 0) r.sh -= issDiff(x); else r.ov += issDiff(x); RS.set(k, r); }
  const DY = new Map(); for (const x of base) { const r = DY.get(x.date) || []; r.push(x); DY.set(x.date, r); }
  const names = x => [x.driver_id, x.agent_id, x.taker_id].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(sName).join(', ');
  return `<section class="kpis"><div class="kpi"><span>Holatlar</span><b class="${base.length ? 'red' : 'grn'}">${base.length}</b><small>${sh.length} kamomad · ${ov.length} ortiqcha</small></div>
      <div class="kpi"><span>Kamomad</span><b class="${sh.length ? 'red' : ''}">${fm(sum(sh, x => -issDiff(x)))}</b><small>so'm</small></div>
      <div class="kpi"><span>Ortiqcha</span><b>${fm(sum(ov, x => issDiff(x)))}</b><small>so'm</small></div>
      <div class="kpi"><span>Jarimalar</span><b>${fm(sum(base, issFine))}</b><small>${base.filter(issFine).length} ta</small></div></section>
    <section class="sec"><h2>Kim toza ishlaydi</h2><p class="sub">Har bir xodim nechta farqda bo'lgan: dostavshik, agent yoki kassani qabul qilgan bo'lib — tanlangan oyda, hamma kassalar bo'yicha. Xodimni bossangiz — uning holatlari.</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Holatlar</th><th class="n">Qabul qilganda</th><th class="n">Dostavshik</th><th class="n">Agent</th><th class="n">Kamomad</th><th class="n">Ortiqcha</th><th class="n">Jarima</th><th>Sanalar</th><th>Ko'p uchragan sabab</th></tr></thead><tbody>
      ${PP.map(r => `<tr class="click${S.f.is.who === r.id ? ' on' : ''}" data-a="isWho" data-id="${esc(r.id)}"><td><b>${esc(sName(r.id))}</b> <small class="mut">${esc(RL[M.staff.get(r.id)?.role] || '')}</small>${r.n ? (r.open ? ` <span class="bdg bad">${r.open} ochiq</span>` : '') : r.fine ? '' : ' <span class="bdg ok">Toza</span>'}</td>
        <td class="n ${r.n >= 3 ? 'red' : ''}"><b>${r.n}</b></td><td class="n">${r.tk || ''}</td><td class="n">${r.dr || ''}</td><td class="n">${r.ag || ''}</td>
        <td class="n ${r.sh ? 'red' : ''}">${r.sh ? fm(r.sh) : ''}</td><td class="n">${r.ov ? fm(r.ov) : ''}</td><td class="n">${r.fine ? fm(r.fine) : ''}</td>
        <td>${r.days.map(dd).join(', ')}</td><td>${r.top ? `${esc(r.top[0])} (${r.top[1]})` : ''}</td></tr>`).join('')}</tbody></table></div></section>
    ${RS.size ? `<section class="sec"><h2>Sabablar</h2><div class="scroll"><table class="stack"><thead><tr><th>Sabab</th><th class="n">Holatlar</th><th class="n">Ulush</th><th class="n">Kamomad</th><th class="n">Ortiqcha</th></tr></thead><tbody>
      ${[...RS].sort((a, b) => b[1].n - a[1].n).map(([k, r]) => `<tr><td>${k ? `<b>${esc(k)}</b>` : '<b class="red">Sababi yozilmagan</b>'}</td><td class="n">${r.n}</td><td class="n">${Math.round(r.n / base.length * 100)}%</td><td class="n ${r.sh ? 'red' : ''}">${r.sh ? fm(r.sh) : ''}</td><td class="n">${r.ov ? fm(r.ov) : ''}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
    ${DY.size ? `<section class="sec"><h2>Kunlar bo'yicha</h2><div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th class="n">Holatlar</th><th class="n">Kamomad</th><th class="n">Ortiqcha</th><th>Kimlar</th></tr></thead><tbody>
      ${[...DY].sort((a, b) => b[0].localeCompare(a[0])).map(([dt, l]) => `<tr><td><b>${dFull(dt)}</b></td><td class="n">${l.length}</td><td class="n ${l.some(x => issDiff(x) < 0) ? 'red' : ''}">${l.some(x => issDiff(x) < 0) ? fm(sum(l.filter(x => issDiff(x) < 0), x => -issDiff(x))) : ''}</td><td class="n">${l.some(x => issDiff(x) > 0) ? fm(sum(l.filter(x => issDiff(x) > 0), x => issDiff(x))) : ''}</td><td>${esc(l.map(names).filter(Boolean).join('; '))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
}
S.f.is = { tab: 'list', st: 'wait', m: '', who: '', box: '' };
VIEWS.farq = {
  html() {
    const f = S.f.is, owner = S.role === 'rahbar', stat = owner && f.tab === 'stat';
    const months = [...new Set([today().slice(0, 7), ...D.iss.map(x => x.date.slice(0, 7))])].sort().reverse();
    const base = D.iss.filter(x => (!f.m || x.date.startsWith(f.m)) && (!f.box || x.cashbox_id === f.box) && (!f.who || [x.agent_id, x.driver_id, x.taker_id, x.fine_staff].includes(f.who)));
    const l = base.filter(x => f.st === 'all' || (f.st === 'wait' ? x.status !== 'resolved' : x.status === f.st));
    const n = s => base.filter(x => x.status === s).length;
    return `<div class="vh"><h1>Kassa farqlari</h1><button class="btn pri" data-a="isNew">+ Farq yozish</button></div>
      <p class="mut" style="margin-top:-6px">Kassada pul kam yoki ko'p chiqqan holatlar. <b class="red">Qizil</b> — sababi yozilmagan (operator yoki rahbar tanlaydi), <b style="color:var(--warn)">sariq</b> — rahbar tekshiruvini kutmoqda, <b class="grn">yashil</b> — rahbar hal qilgan. Jarimani rahbar istalgan vaqtda izoh bilan belgilaydi.</p>
      <div class="tools">${owner ? `<div class="seg" role="group" aria-label="Bo'lim"><button data-a="isTab" data-id="list" class="${!stat ? 'on' : ''}">Holatlar</button><button data-a="isTab" data-id="stat" class="${stat ? 'on' : ''}">Statistika</button></div>` : ''}
        <label class="fld"><span>Oy</span><select id="is_fm">${opts(months.map(m => [m, monthName(m)]), f.m, 'Hamma oylar')}</select></label>
        <label class="fld"><span>Kassa</span><select id="is_fb">${opts(D.boxes.map(b => [b.id, b.name]), f.box, 'Hammasi')}</select></label>
        <label class="fld"><span>Xodim</span><select id="is_fw2">${opts(stOpts(null, f.who), f.who, 'Hammasi')}</select></label></div>
      ${stat ? issStats(base, D.iss.filter(x => !f.m || x.date.startsWith(f.m)), !f.m) : `
      <div class="tools"><div class="seg" role="group" aria-label="Holat">${[['wait', `Hal qilinmagan (${n('new') + n('explained')})`], ['new', `Qizil (${n('new')})`], ['explained', `Sariq (${n('explained')})`], ['resolved', `Yashil (${n('resolved')})`], ['all', `Hammasi (${base.length})`]].map(([k, t]) => `<button data-a="isSt" data-id="${k}" class="${f.st === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${l.length ? l.map(issCard).join('') : `<p class="empty">${f.st === 'wait' ? "Hal qilinmagan farq yo'q" : "Bu tanlovda farq yo'q"}</p>`}`}
      ${owner ? '' : `<p class="mut" style="font-size:13px">Siz farqni yozasiz va sababini tanlaysiz (qizil farqda, bir marta). Yozilgan farqni o'zgartirish, o'chirish, yashil qilish, jarima va statistika — faqat rahbar.</p>`}`;
  },
};
// the owner's first screen: what waits for the owner (red and yellow), for the operator the red ones
// the office is told of new shops an agent added (they wait for approval)
const newAlert = () => isBoss() && HAS.eq && newShops().length ? `<a class="iss-al iss-explained" href="#mijoz" data-a="cNewOnes"><b>Yangi do'konlar: ${newShops().length} ta</b> · agentlar qo'shgan, ofis tasdiqlashini kutmoqda</a>` : '';
function issAlert() {
  if (!HAS.iss) return ''; const w = issWait(); if (!w.length) return '';
  const r = w.filter(x => x.status === 'new'), y = w.filter(x => x.status === 'explained'), s = sum(w.filter(x => issDiff(x) < 0), x => -issDiff(x));
  return `<a class="iss-al iss-${r.length ? 'new' : 'explained'}" href="#farq"><b>Kassa farqlari: ${r.length ? `${r.length} ta qizil (sababi yozilmagan)` : ''}${r.length && y.length ? ', ' : ''}${y.length ? `${y.length} ta sariq (tekshiruvingizni kutmoqda)` : ''}</b>${s ? ` · kamomad ${fm(s)} so'm` : ''} — ko'rish</a>`;
}

/* a shop's reconciliation act: its debt at the start, what it took, paid and gave back, its debt at the end */
const ACT_K = { order: 'Yetkazildi', return: 'Qaytarildi', payment: "To'lov", receipt: 'Mol olindi (kirim)', spay: "To'lov" };
// the act's columns and closing words: a shop owes us, we owe a supplier
const actCols = a => a.sup ? ["Mol olindi (qarzimiz +)", "To'landi (qarzimiz −)"] : ['Berildi (qarz +)', "To'landi, qaytdi (qarz −)"];
const actDoc = r => `${ACT_K[r.kind] || r.kind}${r.no ? ' ' + r.no : ''}${r.kind === 'payment' ? ` (${PM[r.note] || r.note || ''})` : r.note ? ` (${r.note})` : ''}`;
// the running balance after each line
const actLines = a => { let b = +a.opening; return a.rows.map(r => ({ ...r, bal: (b += +r.debit - +r.credit) })); };
function actSheet(cid, sup = false, p1 = '', p2 = '') {
  const c = sup ? D.sups.find(x => x.id === cid) : M.clients.get(cid); if (!c) return; S.act = null; S.actSup = sup;
  openSheet(`${shHead('Solishtirma dalolatnoma')}<div class="sh-b"><p style="margin:0"><b>${esc(c.name)}</b>${c.firm ? ` · ${esc(c.firm)}` : ''}</p>
    <div class="row2"><label class="fld"><span>Davr boshi</span><input type="date" id="act_1" value="${p1 || shiftMonth(today().slice(0, 7), -2) + '-01'}"></label><label class="fld"><span>Davr oxiri</span><input type="date" id="act_2" value="${p2 || today()}"></label></div>
    <div><button class="btn" data-a="actShow" data-id="${esc(cid)}">Ko'rsatish</button></div>${sup ? '<p class="mut" style="margin:0;font-size:13px">Yetkazib beruvchi bilan: olingan mol (kirimlar summasi) va unga to\'lovlar.</p>' : ''}
    <div id="act_box"></div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button><button class="btn" data-a="actPrint" disabled>Chop etish</button><button class="btn pri" data-a="actXls" disabled>Excel</button></div>`);
  actShow(cid);
}
async function actShow(cid, btn) {
  const d1 = $('#act_1').value, d2 = $('#act_2').value; if (!d1 || !d2) return toast('Davrni tanlang', 1);
  await busy(btn, async () => {
    // a reply for another shop or period (an earlier request) is not shown
    const key = [cid, d1, d2].join('|'); S.actKey = key;
    const a = S.actSup ? { ...(await q(sb.rpc('supplier_act', { sid: cid, d1, d2 }))), sup: true } : await q(sb.rpc('client_act', { cid, d1, d2 })); if (!$('#act_box') || S.actKey !== key) return; S.act = a;
    const [cd, cc] = actCols(a);
    $('#act_box').innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">${cd}</th><th class="n">${cc}</th><th class="n">Qoldiq</th></tr></thead><tbody>
      <tr><td>${dFull(a.d1)}</td><td><b>Davr boshidagi qarz</b></td><td></td><td></td><td class="n"><b>${fm(a.opening)}</b></td></tr>
      ${actLines(a).map(r => `<tr><td>${dFull(r.date)}</td><td>${esc(actDoc(r))}</td><td class="n">${+r.debit ? fm(r.debit) : ''}</td><td class="n">${+r.credit ? fm(r.credit) : ''}</td><td class="n">${fm(r.bal)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>Davr oxiridagi qarz</td><td class="n">${fm(a.debit)}</td><td class="n">${fm(a.credit)}</td><td class="n"><b class="${+a.closing > 0.5 ? 'red' : ''}">${fm(a.closing)}</b></td></tr></tfoot></table></div>
      ${+a.closing < -0.5 ? `<p class="mut">Manfiy qoldiq: ${a.sup ? 'yetkazib beruvchiga oldindan to\'langan' : "do'kon oldindan to'lagan"}, ${fm(-a.closing)} so'm.</p>` : ''}${a.rows.length ? '' : '<p class="mut">Bu davrda yozuv yo\'q.</p>'}`;
    for (const b of $$('#sheet [data-a="actPrint"], #sheet [data-a="actXls"]')) b.disabled = false;
  });
}
// printed on its own page (the browser's print window: paper or PDF), with places to sign for both sides
function actPrint() {
  const a = S.act; if (!a) return;
  const co = D.settings.company || 'Yetkazib beruvchi', who = a.name + (a.firm ? ` (${a.firm})` : '');
  const end = a.sup ? (+a.closing > 0.5 ? `${esc(co)}ning ${esc(who)} oldidagi qarzi: <b>${fm(a.closing)} so'm</b>` : +a.closing < -0.5 ? `${esc(who)}ga oldindan to'langan: <b>${fm(-a.closing)} so'm</b>` : "o'zaro qarz yo'q")
    : +a.closing > 0.5 ? `${esc(who)} qarzi: <b>${fm(a.closing)} so'm</b>` : +a.closing < -0.5 ? `${esc(who)} oldindan to'lagan: <b>${fm(-a.closing)} so'm</b>` : "o'zaro qarz yo'q";
  const [cd, cc] = actCols(a);
  const html = `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>Solishtirma: ${esc(a.name)}</title><style>
    body{font:13px/1.45 Arial,sans-serif;margin:28px;color:#000}h1{font-size:17px;margin:0 0 6px}table{border-collapse:collapse;width:100%;margin:14px 0}
    th,td{border:1px solid #888;padding:4px 7px;text-align:left;vertical-align:top}th{background:#eee}.n{text-align:right;white-space:nowrap}tfoot td,.b{font-weight:bold}
    .sig{display:flex;justify-content:space-between;gap:40px;margin-top:44px}.sig div{flex:1}.ln{border-bottom:1px solid #000;height:34px}</style></head><body>
    <h1>Hisob-kitoblarni solishtirish dalolatnomasi</h1>
    <div>Davr: ${dFull(a.d1)} – ${dFull(a.d2)}</div><div>${esc(co)} va ${esc(who)}${a.inn ? `, INN ${esc(a.inn)}` : ''}</div>
    <table><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">${cd}, so'm</th><th class="n">${cc}, so'm</th><th class="n">Qoldiq, so'm</th></tr></thead><tbody>
    <tr class="b"><td>${dFull(a.d1)}</td><td>Davr boshidagi qarz</td><td></td><td></td><td class="n">${fm(a.opening)}</td></tr>
    ${actLines(a).map(r => `<tr><td>${dFull(r.date)}</td><td>${esc(actDoc(r))}</td><td class="n">${+r.debit ? fm(r.debit) : ''}</td><td class="n">${+r.credit ? fm(r.credit) : ''}</td><td class="n">${fm(r.bal)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>${dFull(a.d2)}</td><td>Davr oxiridagi qarz</td><td class="n">${fm(a.debit)}</td><td class="n">${fm(a.credit)}</td><td class="n">${fm(a.closing)}</td></tr></tfoot></table>
    <p>${dFull(a.d2)} holatiga ${end}.</p>
    <div class="sig"><div>${esc(co)}<div class="ln"></div><small>imzo, sana</small></div><div>${esc(who)}<div class="ln"></div><small>imzo, sana</small></div></div></body></html>`;
  const w = window.open('', '_blank'); if (!w) return toast("Brauzer yangi oynani ochishga ruxsat bermadi. Ruxsat bering yoki «Excel»dan foydalaning.", 1);
  w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
async function actXls(btn) {
  const a = S.act; if (!a) return;
  await busy(btn, async () => {
    const r2 = v => Math.round(+v * 100) / 100;
    const [cd, cc] = actCols(a);
    const rows = [['Sana', 'Hujjat', `${cd}, so'm`, `${cc}, so'm`, "Qoldiq, so'm"], [dFull(a.d1), 'Davr boshidagi qarz', '', '', r2(a.opening)],
      ...actLines(a).map(r => [dFull(r.date), actDoc(r), +r.debit ? r2(r.debit) : '', +r.credit ? r2(r.credit) : '', r2(r.bal)]),
      [dFull(a.d2), 'Davr oxiridagi qarz', r2(a.debit), r2(a.credit), r2(a.closing)]];
    const { xlsx } = await import('./xlsx.js');
    fileSheet(await xlsx([{ name: 'Solishtirma', rows }]), `Solishtirma_${a.name.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40)}_${a.d2}.xlsx`);
  });
}

/* profit and loss for the owner: the month on screen against the month before */
// what the business has today: money, goods and shops' debts, less what it owes (as Sales Doctor's "business balance")
function bizBalance() {
  if (S.month !== today().slice(0, 7)) return `<section class="sec"><h2>Biznes balansi</h2><p class="mut">Bugungi holat: joriy oyni tanlang.</p></section>`;
  // not loaded is «—», and so is a total that needs it: never nought
  const nb = MO.boxrep !== S.month, ns = HAS.sup === undefined && NET.bad.has('sup'), boxes = sum([...D.boxrep.values()], b => b.b1), hands = sum([...D.cash.values()], c => c.got - c.gave);
  const goods = sum(D.products, p => { const s = D.stock.get(p.id); return s ? Math.max(0, s.in - s.out) * (D.costs.get(p.id) || 0) : 0; });
  const debts = [...D.debt.values()], owed = sum(debts.filter(v => v > 0), v => v), pre = sum(debts.filter(v => v < 0), v => -v);
  const sup = HAS.sup ? sum([...D.sdebt.values()].filter(d => d.d > 0), d => d.d) : 0, supPre = HAS.sup ? sum([...D.sdebt.values()].filter(d => d.d < 0), d => -d.d) : 0;
  const has = boxes + hands + goods + owed + supPre, owe = pre + sup, tr = (t, v, o = {}) => `<tr${o.b ? ' class="b"' : ''}><td>${o.sub ? '<span class="mut">— </span>' : ''}${t}</td><td class="n">${v == null ? '—' : (o.neg && v > 0.5 ? '−' : '') + fm(v)}</td></tr>`;
  return `<section class="sec"><h2>Biznes balansi</h2><p class="sub">Bugungi holat: biznesda nima bor va kimga qancha qarzmiz.</p>
    <div class="scroll"><table class="stack pnl"><thead><tr><th>Nima</th><th class="n">So'm</th></tr></thead><tbody>
    ${tr('Kassalardagi pul', nb ? null : boxes, { sub: 1 })}${tr("Xodimlar qo'lidagi naqd pul", hands, { sub: 1 })}${tr('Ombordagi mol (tannarxda)', goods, { sub: 1 })}${tr("Do'konlarning qarzi", owed, { sub: 1 })}
    ${supPre ? tr("Yetkazib beruvchilarga oldindan to'langan", supPre, { sub: 1 }) : ''}${tr('Aktivlar jami', nb || ns ? null : has, { b: 1 })}
    ${tr("Do'konlar oldindan to'lagan", pre, { sub: 1, neg: 1 })}${HAS.sup || ns ? tr('Yetkazib beruvchilarga qarzimiz', ns ? null : sup, { sub: 1, neg: 1 }) : ''}
    ${tr('Biznesning sof qiymati', nb || ns ? null : has - owe, { b: 1 })}</tbody></table></div>
    <p class="mut" style="font-size:13px">Kassalar — «Kassa» bo'limidagi qoldiqlar. Ombordagi mol — «Ombor»dagi qoldiq tannarxda. Do'konlar qarzi — hamma do'konlarning qarzi (Sales Doctor'dan ko'chirilmagan eski qarzlarsiz).</p></section>`;
}
/* ---------- equipment given to shops (stage 9) ---------- */
const EQS = { ok: ['ok', 'Soz'], broken: ['bad', 'Buzilgan'], lost: ['bad', "Yo'qolgan"], off: ['', 'Hisobdan chiqarilgan'] };
const eqWhere = e => e.client_id ? cName(e.client_id) : 'Omborda';
S.f.eq = { q: '', where: '', st: '' };
VIEWS.jihoz = {
  html() {
    const f = S.f.eq, ql = f.q.trim().toLowerCase(), live = D.equip.filter(e => e.state !== 'off');
    const l = D.equip.filter(e => (!f.where || (f.where === 'wh' ? !e.client_id : !!e.client_id)) && (f.st ? e.state === f.st : e.state !== 'off')
      && (!ql || [e.name, e.serial, eqWhere(e)].some(v => (v || '').toLowerCase().includes(ql))));
    const bad = live.filter(e => e.state === 'broken' || e.state === 'lost').length;
    return `<div class="vh"><h1>Jihozlar</h1><button class="btn" data-a="eqXls">Excel'ga</button><button class="btn pri" data-a="eqNew">+ Jihoz</button></div>
      <section class="kpis"><div class="kpi"><span>Do'konlarda</span><b class="acc">${live.filter(e => e.client_id).length}</b><small>${new Set(live.filter(e => e.client_id).map(e => e.client_id)).size} ta do'konda</small></div>
      <div class="kpi"><span>Omborda</span><b>${live.filter(e => !e.client_id).length}</b></div><div class="kpi"><span>Buzilgan yoki yo'qolgan</span><b class="${bad ? 'red' : ''}">${bad}</b></div></section>
      <div class="tools"><input type="search" id="eq_q" value="${esc(f.q)}" placeholder="Nomi, seriya raqami yoki do'kon" aria-label="Qidirish">
        <select id="eq_w" aria-label="Qayerda">${opts([['shop', "Do'konlarda"], ['wh', 'Omborda']], f.where, 'Hamma joyda')}</select>
        <select id="eq_st" aria-label="Holat">${opts(Object.entries(EQS).map(([k, v]) => [k, v[1]]), f.st, "Hisobdagilar (hammasi)")}</select></div>
      ${l.length ? `<table class="stack"><thead><tr><th>Jihoz</th><th>Seriya raqami</th><th>Qayerda</th><th>Qachondan</th><th>Holat</th></tr></thead><tbody>
      ${l.map(e => `<tr class="click" data-a="eqOpen" data-id="${esc(e.id)}"><td><b>${esc(e.name)}</b>${e.note ? `<br><small class="mut">${esc(e.note)}</small>` : ''}</td><td>${esc(e.serial || '—')}</td><td>${esc(eqWhere(e))}</td><td>${e.since ? dFull(e.since) : '—'}</td><td><span class="bdg ${EQS[e.state][0]}">${EQS[e.state][1]}</span></td></tr>`).join('')}</tbody></table>`
      : `<p class="empty">${D.equip.length ? 'Topilmadi' : "Hali jihoz yozilmagan: «+ Jihoz» bilan qo'shing yoki do'kon kartasida «Jihoz berish»ni bosing"}</p>`}
      <p class="mut" style="font-size:13px">Do'konlarga berilgan muzlatkich, kuler, stellaj va boshqa jihozlar: qaysi biri qayerda, qachondan va holati. Har bir ko'chirish tarixda qoladi. Agent va dostavshik do'kon kartasida shu do'kondagi jihozlarni ko'radi.</p>`;
  },
};
// one sheet for a new piece of equipment (cid: given straight to that shop) and for an existing one: its data, a move, its history
function eqSheet(id, cid = '') {
  if (id && isBoss() && !ready(() => eqSheet(id, cid), ['eq'])) return;
  const e = id ? D.equip.find(x => x.id === id) : { name: '', serial: '', state: 'ok', note: '', client_id: cid || null }; if (!e) return;
  const where = e.client_id ? [[e.client_id, cName(e.client_id)]] : [];
  openSheet(`${shHead(id ? e.name : 'Yangi jihoz')}<div class="sh-b">
    <div class="row2"><label class="fld"><span>Nomi</span><input id="eq_n" value="${esc(e.name)}" placeholder="masalan: Muzlatkich Ake 300 L"></label><label class="fld"><span>Seriya raqami</span><input id="eq_s" value="${esc(e.serial || '')}"></label></div>
    <div class="row2"><label class="fld"><span>Holati</span><select id="eq_state">${opts(Object.entries(EQS).map(([k, v]) => [k, v[1]]), e.state)}</select></label><label class="fld"><span>Izoh</span><input id="eq_note" value="${esc(e.note || '')}"></label></div>
    ${id ? `<p style="margin:0">Hozir: <b>${esc(eqWhere(e))}</b>${e.since ? `, ${dFull(e.since)} dan` : ''}</p>
      <div class="fld"><span>Ko'chirish</span><input id="eq_cq" placeholder="Do'kon nomi, manzil yoki telefon bo'yicha qidirish"${e.client_id ? '' : ''}>
        <select id="eq_c">${opts(e.client_id ? [['-', 'Omborga qaytarish']] : [], '', e.client_id ? 'Qayerga — tanlang' : "Do'konni qidiring")}</select></div>
      <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="eq_d" value="${today()}" max="${today()}"></label><label class="fld"><span>Ko'chirish izohi</span><input id="eq_mn" placeholder="masalan: do'kon yopildi"></label></div>
      <div><button class="btn" data-a="eqMove" data-id="${esc(id)}">Ko'chirish</button></div>
      <div class="fld"><span>Tarix</span><div id="eq_hist" class="mut">Yuklanmoqda…</div></div>`
    : `<div class="fld"><span>Qayerda</span><input id="eq_cq" placeholder="Do'kon nomi bo'yicha qidirish (bo'sh — omborda)"><select id="eq_c">${opts(where, e.client_id || '', 'Omborda')}</select></div>
      <label class="fld"><span>Qachondan</span><input type="date" id="eq_d" value="${today()}" max="${today()}"></label>`}</div>
    <div class="sh-f">${id && S.role === 'rahbar' ? `<button class="btn danger" data-a="eqDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="eqSave" data-id="${esc(id || '')}">Saqlash</button></div>`);
  if (id) eqHist(id);
}
async function eqHist(id) {
  try {
    const l = await q(sb.from('equipment_moves').select('*').eq('equipment_id', id).order('date', { ascending: false }).order('created_at', { ascending: false }));
    const box = $('#eq_hist'); if (!box) return;
    const st = k => EQS[k]?.[1] || k || '';
    box.innerHTML = l.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Qayerdan</th><th>Qayerga</th><th>Holat</th><th>Izoh</th><th>Kim</th></tr></thead><tbody>${l.map(m => `<tr><td>${dFull(m.date)}</td><td>${m.from_client ? esc(cName(m.from_client)) : 'Ombor'}</td><td>${m.to_client ? esc(cName(m.to_client)) : 'Ombor'}</td><td>${esc(st(m.state))}</td><td>${esc(m.note || '')}</td><td>${m.created_by ? esc(sName(m.created_by)) : '—'}</td></tr>`).join('')}</tbody></table>` : "Yozuv yo'q";
  } catch (e) { const box = $('#eq_hist'); if (box) box.textContent = errText(e); }
}
async function eqXls(btn) {
  await busy(btn, async () => {
    const { xlsx } = await import('./xlsx.js');
    const rows = [['Jihoz', 'Seriya raqami', 'Qayerda', 'Agent', 'Qachondan', 'Holat', 'Izoh'], ...D.equip.map(e => { const c = e.client_id ? M.clients.get(e.client_id) : null; return [e.name, e.serial || '', eqWhere(e), c?.agent_id ? sName(c.agent_id) : '', e.since ? dFull(e.since) : '', EQS[e.state][1], e.note || '']; })];
    fileSheet(await xlsx([{ name: 'Jihozlar', rows }]), `Jihozlar_${today()}.xlsx`);
  });
}
VIEWS.foyda = {
  html() {
    const m = S.month, F = D.rep, pm = shiftMonth(m, -1), kn = MO.pnl === pm, P = (kn && D.pnl?.rep) || NOREP;   // kn: the month before has come; if not, «—», not nought
    const net = R => R.sales - (+R.ret || 0), gross = R => +R.gross || 0, exp = R => +R.exp || 0, cogs = R => net(R) - gross(R);
    // stock losses: written-off goods and what a count found missing (a count that found more lowers it)
    const woff = R => +R.woff || 0, qbl = R => +R.qb || 0, cnt = R => +R.cnt || 0, loss = R => woff(R) + cnt(R), profit = R => gross(R) - exp(R) - loss(R);
    const byCat = l => { const o = {}; for (const e of l) o[e.category] = (o[e.category] || 0) + +e.amount; return o; };
    const ec = byCat(D.exps), pc = byCat((kn && D.pnl?.exps) || []), cats = [...new Set([...Object.keys(ec), ...Object.keys(pc)])].sort((a, b) => (ec[b] || 0) - (ec[a] || 0) || a.localeCompare(b));
    const pct = (v, R) => net(R) ? `${(v / net(R) * 100).toFixed(1)}%` : '';
    const chg = (a, b, good = 1) => { const d = a - b; return Math.abs(d) < 0.5 ? '' : `<span class="${d * good > 0 ? 'grn' : 'red'}">${d > 0 ? '+' : '−'}${fm(Math.abs(d))}</span>`; };
    const line = (t, a, b, o = {}) => `<tr${o.b ? ' class="b"' : ''}><td>${o.sub ? '<span class="mut">— </span>' : ''}${t}</td><td class="n">${fm(o.neg ? -a : a)}</td><td class="n mut">${o.pc ? pct(a, F) : ''}</td><td class="n mut">${kn ? fm(o.neg ? -b : b) : '—'}</td><td class="n">${kn ? chg(a, b, o.neg ? -1 : 1) : '—'}</td></tr>`;
    const nocost = D.products.filter(p => p.active && !(D.costs.get(p.id) > 0));
    const np = profit(F);
    return `<div class="vh"><h1>Foyda va zarar</h1>${monthSel()}</div>${closedNote(m)}
      <section class="kpis"><div class="kpi"><span>Sof savdo</span><b>${fm(net(F))}</b><small>Savdo ${fm(F.sales)} · qaytarish ${fm(+F.ret || 0)}</small></div>
      <div class="kpi"><span>Yalpi foyda</span><b>${fm(gross(F))}</b><small>${pct(gross(F), F) || '—'} sof savdodan</small></div>
      <div class="kpi"><span>Xarajatlar</span><b>${fm(exp(F))}</b><small>${cats.filter(c => ec[c]).length} turdagi</small></div>
      <div class="kpi"><span>Sof foyda</span><b class="${np < -0.5 ? 'red' : 'acc'}">${fm(np)}</b><small>${pct(np, F) || '—'} sof savdodan</small></div></section>
      <section class="sec"><h2>${monthName(m)}</h2><div class="scroll"><table class="stack pnl"><thead><tr><th>Ko'rsatkich</th><th class="n">${monthName(m)}</th><th class="n">%</th><th class="n">${monthName(pm)}</th><th class="n">O'zgarish</th></tr></thead><tbody>
      ${line('Savdo (yetkazilgan buyurtmalar)', F.sales, P.sales)}
      ${line('Qaytarishlar', +F.ret || 0, +P.ret || 0, { neg: 1, sub: 1 })}
      ${line('Sof savdo', net(F), net(P), { b: 1, pc: 1 })}
      ${line('Sotilgan mollar tannarxi', cogs(F), cogs(P), { neg: 1, sub: 1, pc: 1 })}
      ${line('Yalpi foyda', gross(F), gross(P), { b: 1, pc: 1 })}
      ${cats.map(c => line(esc(c), ec[c] || 0, pc[c] || 0, { neg: 1, sub: 1, pc: 1 })).join('')}
      ${line('Xarajatlar jami', exp(F), exp(P), { neg: 1, pc: 1 })}
      ${HAS.sup || loss(F) || loss(P) ? `${line('Hisobdan chiqarilgan mollar', woff(F) - qbl(F), woff(P) - qbl(P), { neg: 1, sub: 1, pc: 1 })}${HAS.qb || qbl(F) || qbl(P) ? line('Qaytgan mollar qabulida brak va kam (yaroqli chiqsa, minus)', qbl(F), qbl(P), { neg: 1, sub: 1, pc: 1 }) : ''}
      ${line('Sanoqdagi kamomad (ortiqcha chiqsa, minus)', cnt(F), cnt(P), { neg: 1, sub: 1, pc: 1 })}` : ''}
      ${line('Sof foyda', np, profit(P), { b: 1, pc: 1 })}</tbody></table></div>
      <p class="mut" style="font-size:13px">Sof savdo: yetkazilgan buyurtmalar minus qabul qilingan qaytarishlar. Tannarx: «Ombor»dagi kirim narxi bo'yicha. Pul tushumi (to'lovlar) bu yerga kirmaydi: u «Kassa»da.</p>
      ${nocost.length ? `<p class="note">Tannarxi kiritilmagan mahsulotlar: <b>${nocost.map(p => esc(p.name)).join(', ')}</b>. Ular sotilganda foyda to'liq narxda hisoblanadi: «Ombor» bo'limida tannarxini kiriting.</p>` : ''}</section>
      ${bizBalance()}`;
  },
};
VIEWS.hisob = {
  html() {
    const me = S.me.id, c = D.cash.get(me) || { got: 0, gave: 0 }, t0 = new Date(dayRange(today())[0]);
    const dl = D.orders.filter(o => o.driver_id === me && o.status === 'delivered' && new Date(o.delivered_at) >= t0);
    const by = k => sum(D.pays.filter(p => p.method === k), p => p.amount), sale = sum(dl, o => o.total), got = sum(D.pays, p => p.amount);
    const owe = sum(dl, o => Math.max(0, +o.total - sum(D.pays.filter(p => p.order_id === o.id), p => +p.amount))), old = got - sum(dl, o => Math.min(+o.total, sum(D.pays.filter(p => p.order_id === o.id), p => +p.amount)));
    return `<div class="vh"><h1>Kassam</h1></div><section class="kpis">
      <div class="kpi"><span>Qo'limdagi naqd</span><b class="acc">${fm(c.got - c.gave)}</b><small>so'm · kassaga topshirganingizda ofis belgilaydi</small></div>
      <div class="kpi"><span>Bugun yetkazildi</span><b>${dl.length}</b><small>${fm(sale)} so'm</small></div>
      <div class="kpi"><span>Bugun olingan pul</span><b>${fm(got)}</b><small>Naqd ${fm(by('cash'))} · O'tkazma ${fm(by('transfer'))} · Click ${fm(by('click'))}</small></div>
      <div class="kpi"><span>Bugun qarzga berildi</span><b class="${owe > 0.5 ? 'red' : ''}">${fm(owe)}</b><small>bugungi yetkazishlarning to'lanmagan qismi${old > 0.5 ? ` · eski qarzlardan olindi ${fm(old)}` : ''}</small></div></section>
      ${HAS.col ? colDrvHtml(me) : ''}<section class="sec"><h2>Bugungi to'lovlar</h2>${D.pays.length ? `<table class="stack"><thead><tr><th>Mijoz</th><th>Usul</th><th class="n">Summa</th></tr></thead><tbody>${D.pays.map(p => `<tr><td>${esc(cName(p.client_id))}${p.note ? `<br><small>${esc(p.note)}</small>` : ''}</td><td>${esc(PM[p.method])}</td><td class="n">${fm(p.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Bugun to\'lov olinmagan</p>'}</section>
      <section class="sec"><h2>Kassaga topshirganlarim</h2>${D.hands.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Kim qabul qildi</th><th class="n">Summa</th></tr></thead><tbody>${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${h.created_by ? esc(sName(h.created_by)) : 'Ofis'}</td><td class="n">${fm(h.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Hali topshirilmagan</p>'}</section>`;
  },
};
// the debt is put in as the sum: an old one would be paid twice. nd: the debts do not come — the window opens without them
function paySheet(cid = '', nd = false) {
  if (!ready(() => paySheet(cid, nd), nd ? [] : ['debts'], ['boxes'], () => paySheet(cid, true))) return;
  S.od = { id: '', client_id: cid, pick: '', ro: false, pay: true, nd };
  const takers = D.staff.filter(s => s.active && (s.role === 'driver' || s.role === 'agent'));
  openSheet(`${shHead("To'lov qabul qilish")}<div class="sh-b">${nd ? '<p class="note" style="margin:0"><b class="red">Qarzlar yuklanmadi</b>, shuning uchun summa qo\'yilmadi. Bu to\'lov allaqachon yozilmaganini tekshirib, summani o\'zingiz yozing.</p>' : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="p_amt" inputmode="numeric" value="${!nd && cid && debtOf(cid) > 0.5 ? fmi(debtOf(cid)) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="p_date" value="${today()}"></label></div>
    <div class="row2"><label class="fld"><span>Usul</span><select id="p_m">${opts(Object.entries(PM), 'cash')}</select></label>
    <label class="fld"><span>Pulni kim oldi</span><select id="p_st">${opts(takers.map(s => [s.id, `${s.name} (${RL[s.role]})`]), '', 'Ofis (kassaga tushdi)')}</select></label></div>
    <p class="mut" style="margin:0;font-size:13px">Naqd pulni dostavshik yoki agent olgan bo'lsa, uni tanlang: pul uning qo'lida hisoblanadi, kassaga topshirgach «Naqd topshirildi» bilan belgilaysiz.</p>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassaga tushdi</span><select id="p_box">${boxOpts('', "To'lov usuli bo'yicha (asosiy)")}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="p_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kPaySave">Saqlash</button></div>`);
}
async function paySave(btn) {
  const cid = S.od?.client_id, sumv = amt($('#p_amt').value);
  if (!cid) return toast('Mijozni tanlang', 1);
  if (!(sumv > 0)) return toast('Summani kiriting', 1);
  await busy(btn, async () => {
    const pid = await addRow('payments', { client_id: cid, amount: sumv, date: $('#p_date').value || today(), method: $('#p_m').value, staff_id: $('#p_st').value || null, note: $('#p_note').value.trim() || null,
      ...(D.boxes.length ? { cashbox_id: $('#p_box').value || null } : {}) });
    notifyShop('payment', pid, cid);
    closeSheet(); toast(`To'lov saqlandi: ${cName(cid)}, ${fm(sumv)} so'm`); await saved('pays', 'debts', 'cash', 'boxrep'); render();
  });
}
function expSheet(e = null) {
  if (!ready(() => { const y = e && D.exps.find(x => x.id === e.id); if (!e || y) expSheet(y || null); }, e ? ['exps'] : [], ['boxes'])) return;
  // the office's list of expense types (Ma'lumotnomalar); the built-in list until the database update is run
  const cats = D.ecats.length ? D.ecats.filter(c => c.active).map(c => c.name) : EXP;
  if (e && !cats.includes(e.category)) cats.unshift(e.category); // an expense of a type switched off keeps its type
  openSheet(`${shHead(e ? "Xarajatni o'zgartirish" : "Xarajat qo'shish")}<div class="sh-b"><div class="row2"><label class="fld"><span>Turi</span><select id="e_cat">${opts(cats.map(x => [x, x]), e ? e.category : cats[0])}</select></label><label class="fld"><span>Sana</span><input type="date" id="e_date" value="${esc(e?.date || today())}"></label></div>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="e_amt" inputmode="numeric" value="${e ? esc(String(+e.amount)) : ''}"></label>${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="e_box">${boxOpts(e?.cashbox_id || '', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}</div>
    ${HAS.road ? `<div class="row2"><label class="fld"><span>Mashina (dostavshik)</span><select id="e_drv">${opts(D.staff.filter(s => s.role === 'driver' && (s.active || s.id === e?.driver_id)).map(s => [s.id, s.name]), e?.driver_id || '', '—')}</select></label>
      <label class="fld"><span>Yoqilg'i, litr</span><input id="e_lit" inputmode="decimal" placeholder="ixtiyoriy" value="${e?.liters ? esc(String(+e.liters).replace('.', ',')) : ''}"></label></div>
      <p class="mut" style="margin:-6px 0 0;font-size:13px">Yoqilg'i yoki ta'mirni dostavshik bilan yozsangiz, «Hisobotlar → Yo'l va yoqilg'i»da 1 km narxi va 100 km ga litr chiqadi.</p>` : ''}
    <label class="fld"><span>Izoh</span><input id="e_note" value="${esc(e?.note || '')}"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kExpSave" data-id="${esc(e?.id || '')}">Saqlash</button></div>`);
}
async function expSave(btn, id = '') {
  const sumv = amt($('#e_amt').value); if (!(sumv > 0)) return toast('Summani kiriting', 1);
  if (!$('#e_cat').value) return toast('Xarajat turini tanlang', 1);
  const lit = HAS.road ? num($('#e_lit')?.value) : 0; if (lit < 0) return toast("Litr manfiy bo'lmasin", 1);
  const row = { category: $('#e_cat').value, date: $('#e_date').value || today(), amount: sumv, note: $('#e_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#e_box').value || null } : {}),
    ...(HAS.road ? { driver_id: $('#e_drv')?.value || null, liters: lit > 0 ? lit : null } : {}) };
  await busy(btn, async () => { await (id ? q(sb.from('expenses').update(row).eq('id', id)) : addRow('expenses', row));
    closeSheet(); toast(id ? "Xarajat o'zgartirildi" : 'Xarajat saqlandi'); RD.at = 0; await saved('exps', 'boxrep', 'rep', 'pnl'); render(); });
}
function handSheet(sid = '') {
  if (!ready(() => handSheet(sid), ['cash'], ['boxes'])) return;   // what is on hand is put in as the sum: an old one would be handed in twice
  const l = D.staff.filter(s => (s.active && (s.role === 'driver' || s.role === 'agent')) || (s.id === sid && onHand(s.id) > 0.5)).sort((a, b) => onHand(b.id) - onHand(a.id));
  openSheet(`${shHead('Naqd pul topshirildi')}<div class="sh-b"><p class="note" style="margin:0">Dostavshik yoki agent yig'gan naqd pulni kassaga topshirganini yozing. Uning qo'lidagi qoldiq shuncha kamayadi.</p>
    <label class="fld"><span>Kim topshirdi</span><select id="h_st">${opts(l.map(s => [s.id, `${s.name} · qo'lida ${fm(onHand(s.id))}`]), sid, 'Tanlang')}</select></label>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="h_amt" inputmode="numeric" value="${sid && onHand(sid) > 0.5 ? fmi(onHand(sid)) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="h_date" value="${today()}"></label></div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassaga</span><select id="h_box">${boxOpts('', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="h_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kHandSave">Saqlash</button></div>`);
}
async function handSave(btn) {
  const sid = $('#h_st').value, sumv = amt($('#h_amt').value);
  if (!sid) return toast('Kim topshirganini tanlang', 1); if (!(sumv > 0)) return toast('Summani kiriting', 1);
  if (sumv > onHand(sid) + 0.5 && !(await ask(`${sName(sid)} qo'lida ${fm(onHand(sid))} so'm hisoblangan, siz ${fm(sumv)} so'm yozyapsiz. Shunday saqlansinmi?`))) return;
  await busy(btn, async () => { await addRow('handovers', { staff_id: sid, amount: sumv, date: $('#h_date').value || today(), note: $('#h_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#h_box').value || null } : {}) });
    closeSheet(); toast(`Qabul qilindi: ${sName(sid)}, ${fm(sumv)} so'm`); await saved('hands', 'cash', 'boxrep'); render(); });
}

/* ---------- stock ---------- */
function lowStock() {
  if (![...D.stock.values()].some(s => s.in)) return '';
  const low = D.products.filter(p => p.active).map(p => { const s = D.stock.get(p.id) || { in: 0, out: 0, res: 0 }; return [p, s.in - s.out - s.res]; }).filter(x => x[1] <= 0);
  return low.length ? `<p class="note"><b class="red">Omborda tugagan yoki yetmaydi:</b> ${low.map(([p, f]) => `${esc(p.name)} (${fm(f)})`).join(', ')} · <a href="#ombor">Ombor</a></p>` : '';
}
// the last 30 days' sales of each product, for "how many days the stock lasts" (refreshed every 30 minutes)
async function s30Load() {
  if (!isBoss() || S.s30busy || (D.s30 && Date.now() - D.s30.at < 30 * 60e3)) return;
  S.s30busy = true;
  try { const r = await q(sb.rpc('sales_report', { d1: addDays(today(), -30), d2: addDays(today(), -1) })); D.s30 = { at: Date.now(), m: new Map(r.prod.map(x => [x.id, (+x.q + (+x.b || 0)) / 30])) }; }
  catch (e) { D.s30 = { at: Date.now(), m: new Map() }; }
  finally { S.s30busy = false; }
  if (S.view === 'ombor' && sheet.hidden) render();
}
VIEWS.ombor = {
  html() {
    const rows = D.products.map(p => { const s = D.stock.get(p.id) || { in: 0, out: 0, res: 0 }; return { p, s, q: s.in - s.out, f: s.in - s.out - s.res }; });
    const started = rows.some(r => r.s.in); s30Load();
    const perDay = id => D.s30?.m.get(id) || 0, lasts = r => { const d = perDay(r.p.id); return d > 0 ? Math.max(0, r.f) / d : null; };
    const lastsTd = r => { const n = lasts(r); return n == null ? '<span class="mut">—</span>' : `<b class="${n < 3 ? 'red' : n < 7 ? 'warn' : ''}">${n >= 99 ? '99+' : Math.floor(n)} kun</b>`; };
    const items = l => esc(l.map(i => `${pShort(i.product_id)} × ${fm(i.qty)}`).join(', '));
    const head = `<div class="vh"><h1>Ombor</h1>${HAS.qb ? qbBtn() : ''}<button class="btn" data-a="pNew">+ Mahsulot</button>${HAS.sup ? '<button class="btn" data-a="woNew">Hisobdan chiqarish</button><button class="btn" data-a="cntNew">Sanoq</button>' : ''}<button class="btn pri" data-a="rNew">+ Kirim</button></div>${HAS.qb ? omTabs() : ''}`;
    if (HAS.qb && S.f.w.tab === 'brak') return head + brakHtml();
    if (HAS.qb && S.f.w.tab === 'car') return head + carsHtml();
    return `${head}
      ${started ? '' : `<p class="note">Hali kirim kiritilmagan. Ombordagi joriy qoldiqni ${HAS.sup ? "«Sanoq» bilan kiriting («Boshlang'ich qoldiq» belgisi bilan)" : "«+ Kirim» orqali bir marta kiriting (izohga «Boshlang'ich qoldiq» deb yozing)"}. Keyin har bir yetkazish qoldiqni o'zi kamaytiradi.</p>`}
      <table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Kirim</th><th class="n">Chiqim</th><th class="n">Qoldiq</th><th class="n">Buyurtmalarda band</th><th class="n">Bo'sh qoldiq</th><th class="n">Kunlik sotuv</th><th class="n">Yetadi</th></tr></thead><tbody>
      ${rows.filter(r => r.p.active || r.q).map(r => `<tr><td><b>${esc(r.p.name)}</b> <small>${esc(r.p.unit || '')}</small></td><td class="n">${fm(r.s.in)}</td><td class="n">${fm(r.s.out)}</td><td class="n"><b>${fm(r.q)}</b></td><td class="n">${fm(r.s.res)}</td><td class="n"><b class="${started && r.f <= 0 ? 'red' : ''}">${fm(r.f)}</b></td><td class="n">${perDay(r.p.id) ? (perDay(r.p.id) >= 10 ? fm(perDay(r.p.id)) : String(Math.round(perDay(r.p.id) * 10) / 10).replace('.', ',')) : '—'}</td><td class="n">${lastsTd(r)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Qoldiq qiymati (tannarxda)</td><td></td><td></td><td class="n">${fm(sum(rows, r => Math.max(0, r.q) * (D.costs.get(r.p.id) || 0)))} so'm</td><td></td><td></td><td></td><td></td></tr></tfoot></table>
      <p class="mut" style="font-size:13px">Kirim: kirimlar, omborga qaytgan mollar${HAS.qb ? " (qabulda «sotuvga» deb sanalgani)" : ''}${HAS.sup ? " va sanoqda ortiqcha chiqqani" : ''}. Chiqim: yetkazilgan va yo'ldagi buyurtmalar, almashtirishda berilgan mollar${HAS.sup ? ", hisobdan chiqarilgan mollar va sanoqdagi kamomad" : ''}. Band: yangi va tasdiqlangan, hali ombordan chiqmagan buyurtmalar.
        Kunlik sotuv: oxirgi 30 kunda yetkazilganining o'rtachasi. Yetadi: bo'sh qoldiq shu sur'atda necha kunga yetadi (3 kundan kam — qizil, 7 kundan kam — sariq).</p>
      ${HAS.sup ? supHtml() : ''}
      <section class="sec" style="margin-top:30px"><h2>Mahsulotlar va narxlar</h2><p class="sub">Yangi narx keyingi buyurtmalarga qo'llanadi; yozilgan buyurtmalar o'z narxida qoladi. Tannarxni faqat ofis ko'radi.</p>
      <table class="stack"><thead><tr><th>Mahsulot</th><th>Birlik</th><th class="n">Sotish narxi</th><th class="n">Tannarx</th><th class="n">Ustama</th><th>Holat</th></tr></thead><tbody>
      ${D.products.map(p => { const c = D.costs.get(p.id) || 0, mg = +p.price - c; return `<tr class="click${p.active ? '' : ' stale'}" data-a="pEdit" data-id="${esc(p.id)}"><td><b>${esc(p.name)}</b>${p.short ? ` <small>${esc(p.short)}</small>` : ''}</td><td>${esc(p.unit)}</td><td class="n">${fm(p.price)}</td><td class="n">${c ? fm(c) : '—'}</td><td class="n${c && mg <= 0 ? ' red' : ''}">${c ? `${fm(mg)} <small>${Math.round(mg / +p.price * 100)}%</small>` : '—'}</td><td>${p.active ? '<span class="bdg ok">Sotuvda</span>' : '<span class="bdg bad">To\'xtatilgan</span>'}</td></tr>`; }).join('')}</tbody></table></section>
      <section class="sec"><h2>Kirimlar tarixi</h2>${D.receipts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mahsulotlar</th>${HAS.sup ? '<th>Kimdan</th><th class="n">Summa</th>' : ''}<th>Izoh</th><th>Kim kiritdi</th><th></th></tr></thead><tbody>
      ${D.receipts.map(r => `<tr><td>${dFull(r.date)}</td><td>${items(r.receipt_items || [])}</td>${HAS.sup ? `<td>${r.supplier_id ? esc(supName(r.supplier_id)) : '—'}</td><td class="n">${+r.total ? fm(r.total) : '—'}</td>` : ''}<td>${esc(r.note || '')}</td><td>${r.created_by ? esc(sName(r.created_by)) : '—'}</td><td>${delBtn('rDel', r.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Kirimlar yo\'q</p>'}</section>
      ${HAS.sup ? `<section class="sec"><h2>Hisobdan chiqarilgan mollar</h2>${D.woffs.some(w => !w.brak) ? `<table class="stack"><thead><tr><th>Sana</th><th>Sabab</th><th>Mahsulotlar</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
      ${D.woffs.filter(w => !w.brak).map(w => `<tr><td>${dFull(w.date)}</td><td>${esc(w.reason)}${w.note ? `<br><small class="mut">${esc(w.note)}</small>` : ''}</td><td>${items(w.write_off_items || [])}</td><td class="n">${fm(w.total)}</td><td>${w.created_by ? esc(sName(w.created_by)) : '—'}</td><td>${delBtn('woDel', w.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Hisobdan chiqarilgan mol yo\'q</p>'}</section>
      <section class="sec"><h2>Sanoqlar</h2>${D.counts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Farq (hisob → haqiqat)</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
      ${D.counts.map((c, i) => { const ds = (c.stock_count_items || []).filter(x => Math.abs(x.actual - x.expected) > 0.001);
        return `<tr><td>${dFull(c.date)}${c.opening ? `<br><span class="bdg">Boshlang'ich qoldiq</span>` : ''}</td><td>${ds.length ? esc(ds.map(x => `${pShort(x.product_id)}: ${fm(x.expected)} → ${fm(x.actual)}`).join(', ')) : '<span class="mut">farq yo\'q</span>'}${c.note ? `<br><small class="mut">${esc(c.note)}</small>` : ''}</td>
        <td class="n"><b class="${+c.diff < -0.5 && !c.opening ? 'red' : ''}">${fm(c.diff)}</b></td><td>${c.created_by ? esc(sName(c.created_by)) : '—'}</td><td>${i === 0 ? delBtn('cntDel', c.id) : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="mut" style="font-size:13px">Faqat oxirgi sanoqni o'chirish mumkin: keyingi sanoq undan keyingi qoldiqdan olingan.</p>` : '<p class="empty">Sanoq qilinmagan</p>'}</section>` : ''}`;
  },
};
// the stock for sale, the brak (goods back from shops found unfit: never sold, only written off) and the goods still in the
// drivers' vans (0021)
S.f.w = { tab: 'sale' };
const omTabs = () => { const b = sum([...D.rstock.values()], x => x.b), c = sum(D.rpend, x => x.qty);
  return `<div class="tools"><div class="seg" role="group" aria-label="Ombor">${[['sale', 'Sotuv ombori'], ['brak', `Brak ombori${b > 1e-9 ? ` (${fmq(b)})` : ''}`], ['car', `Mashinalarda${c > 1e-9 ? ` (${fmq(c)})` : ''}`]]
    .map(([k, x]) => `<button data-a="omTab" data-id="${k}" class="${S.f.w.tab === k ? 'on' : ''}">${x}</button>`).join('')}</div></div>`; };
const qbBtn = () => { const n = new Set(D.rpend.map(x => x.return_id)).size; return `<button class="btn${n ? ' pri' : ''}" data-a="qbNew">Qaytgan mollarni qabul qilish${n ? ` (${n})` : ''}</button>`; };
const qbLs = a => sum(a.ret_accept_items || [], i => +i.lost * +i.cost);
const qbShopTbl = l => `<table class="stack"><thead><tr><th>Do'kon</th><th>Qaytarish</th><th>Mollar</th></tr></thead><tbody>${[...qbBy(l, x => x.client_id)].map(([c, xs]) =>
  `<tr><td><b>${esc(cName(c))}</b></td><td>${esc([...new Set(xs.map(x => x.no))].join(', '))}</td><td>${esc(qbTxt(qbTot(xs)))}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jami</td><td></td><td>${esc(qbTxt(qbTot(l)))}</td></tr></tfoot></table>`;
// the evenings taken in: what went for sale, into the brak and what was missing (at purchase cost)
const accTable = l => `<table class="stack"><thead><tr><th>Qabul</th><th>Kimdan</th><th class="n">Sotuvga</th><th class="n">Brak</th><th class="n">Kam</th><th class="n">Kam, so'm</th><th>Izoh</th><th>Kim qabul qildi</th></tr></thead><tbody>
  ${l.map(a => `<tr class="click${a.cancelled_at ? ' stale' : ''}" data-a="qbOpen" data-id="${esc(a.id)}" title="Ochish"><td><b>${esc(a.no)}</b><br><small class="mut">${dFull(a.date)} ${hm(a.created_at)}</small>${a.cancelled_at ? '<br><span class="bdg bad">Bekor qilingan</span>' : ''}</td><td>${a.driver_id ? esc(sName(a.driver_id)) : 'Ofis'}</td>
    <td class="n">${fmq(a.good)}</td><td class="n">${fmq(a.brak)}</td><td class="n"><b class="${+a.lost ? 'red' : ''}">${fmq(a.lost)}</b></td><td class="n">${+a.lost ? fm(qbLs(a)) : '—'}</td><td>${esc(a.note || '')}</td><td>${a.created_by ? esc(sName(a.created_by)) : '—'}</td></tr>`).join('')}</tbody></table>`;
function brakHtml() {
  const rows = D.products.map(p => ({ p, b: D.rstock.get(p.id)?.b || 0 })).filter(r => Math.abs(r.b) > 1e-9), bw = D.woffs.filter(w => w.brak), cs = r => r.b * (D.costs.get(r.p.id) || 0);
  return `<p class="mut" style="font-size:13px">Do'konlardan qaytgan, qabulda sotishga yaroqsiz deb topilgan mollar. Ular sotilmaydi va sotuv omboriga kirmaydi; faqat sababi bilan hisobdan chiqariladi (zarari qabulda hisoblangan, qayta yozilmaydi).</p>
    <div class="tools"><button class="btn pri" data-a="woBrak">Brakni hisobdan chiqarish</button></div>
    ${rows.length ? `<table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Brakda</th><th class="n">Tannarxda</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.p.name)}</b> <small>${esc(r.p.unit || '')}</small></td><td class="n"><b>${fmq(r.b)}</b></td><td class="n">${fm(cs(r))}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${fmq(sum(rows, r => r.b))}</td><td class="n">${fm(sum(rows, cs))} so'm</td></tr></tfoot></table>` : '<p class="empty">Brak omborida mol yo\'q</p>'}
    <section class="sec"><h2>Qabul hujjatlari</h2><p class="sub">Har kechki qabul: nechtasi sotuvga, brakka, nechtasi kam chiqdi. Qatorni bosing — tafsiloti${isRahbar() ? ' va bekor qilish' : ''}.</p>${D.racc.length ? accTable(D.racc) : '<p class="empty">Hali qabul qilinmagan</p>'}</section>
    <section class="sec"><h2>Brakdan hisobdan chiqarilganlar</h2>${bw.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Sabab</th><th>Mahsulotlar</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
      ${bw.map(w => `<tr><td>${dFull(w.date)}</td><td>${esc(w.reason)}${w.note ? `<br><small class="mut">${esc(w.note)}</small>` : ''}</td><td>${esc((w.write_off_items || []).map(i => `${pShort(i.product_id)} × ${fmq(i.qty)}`).join(', '))}</td><td class="n">${fm(w.total)}</td><td>${w.created_by ? esc(sName(w.created_by)) : '—'}</td><td>${delBtn('woDel', w.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Brakdan hisobdan chiqarilmagan</p>'}</section>`;
}
function carsHtml() {
  const by = qbBy(D.rpend, x => x.driver_id || '-'), acc = D.racc.filter(a => a.date === today() && !a.cancelled_at);
  return `<p class="mut" style="font-size:13px">Dostavshiklar do'konlardan olgan, omborga hali qabul qilinmagan mollar. Do'kon qarzi mollar olinganda kamaygan; ombor qabulda o'zgaradi: sotishga yaroqlisi — sotuv omboriga, yaroqsizi — Brak omboriga.</p>
    ${by.size ? `<p class="sumline"><span>Jami mashinalarda: <b>${esc(qbTxt(qbTot(D.rpend)))}</b></span></p>${[...by].map(([d, l]) => `<section class="sec"><h2>${d === '-' ? 'Ofis (dostavshiksiz)' : esc(sName(d))}</h2>${qbShopTbl(l)}
      <div class="tools" style="margin-top:8px"><button class="btn pri" data-a="qbNew" data-id="${esc(d)}">Qabul qilish</button></div></section>`).join('')}` : '<p class="empty">Mashinalarda qaytgan mol yo\'q: hammasi qabul qilingan</p>'}
    ${acc.length ? `<section class="sec"><h2>Bugun qabul qilinganlar</h2>${accTable(acc)}</section>` : ''}`;
}
// taking in a van in the evening: every line counted — fit for sale (into the stock at once), brak, the rest missing
function qbSheet(sel) {
  if (!ready(() => qbSheet(sel), ['rpend'])) return;
  const dids = [...new Set(D.rpend.map(x => x.driver_id || '-'))];
  if (!dids.length) return toast("Qabul qilinadigan mol yo'q: dostavshiklar olgan mollarning hammasi qabul qilingan", 1);
  const did = dids.includes(sel) ? sel : dids[0], l = D.rpend.filter(x => (x.driver_id || '-') === did);
  S.qb = { did };
  const v = n => String(+n).replace('.', ',');
  openSheet(`${shHead('Qaytgan mollarni qabul qilish')}<div class="sh-b">
    <label class="fld"><span>Kimdan</span><select id="qb_dr">${opts(dids.map(d => [d, d === '-' ? 'Ofis (dostavshiksiz)' : sName(d)]), did)}</select></label>
    <p class="mut" style="margin:0;font-size:13px">Har mahsulotni sanang. Sotishga yaroqlisi — «Sotuvga»: darhol sotuv omboriga kiradi. Yaroqsizi — «Brak»: Brak omboriga. Yetmagani «Kam» bo'ladi: sababini izohga yozing, rahbar ko'radi.</p>
    <div class="items">${[...qbBy(l, x => x.client_id)].map(([cid, xs]) => `<div class="acs"><b>${esc(cName(cid))}</b>${xs.map(x => `<div class="acr" data-r="${esc(x.return_id)}" data-p="${esc(x.product_id)}" data-q="${+x.qty}">
      <div class="it-n"><b>${esc(pShort(x.product_id))}</b><small>${esc(x.no)}${x.kind === 'exchange' ? ' · almashtirish' : ''} · olindi: <strong>${fmq(x.qty)}</strong></small></div>
      <label><span>Sotuvga</span><input class="ag" inputmode="decimal" value="${x.restock ? v(x.qty) : '0'}" aria-label="Sotuvga"></label>
      <label><span>Brak</span><input class="ab" inputmode="decimal" value="${x.restock ? '0' : v(x.qty)}" aria-label="Brak"></label><span class="al"></span></div>`).join('')}</div>`).join('')}</div>
    <label class="fld"><span>Izoh (kam chiqsa — sababi)</span><input id="qb_note" maxlength="300"></label>
    <p class="sumline" id="qb_sum" style="margin:0"></p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" id="qb_go" data-a="qbSave">Qabul qildim</button></div>`);
  qbCalc();
}
function qbCalc() {
  let g = 0, b = 0, k = 0;
  for (const r of $$('.acr', sbox)) {
    const gv = Math.round(num($('.ag', r).value) * 100) / 100, bv = Math.round(num($('.ab', r).value) * 100) / 100, lv = +r.dataset.q - gv - bv, el = $('.al', r);
    g += gv; b += bv;
    if (gv < 0 || bv < 0 || lv < -1e-9) { el.className = 'al red'; el.textContent = gv < 0 || bv < 0 ? 'Manfiy!' : "Ko'p!"; }
    else if (lv > 1e-9) { k += lv; el.className = 'al red'; el.textContent = `Kam: ${fmq(lv)}`; }
    else { el.className = 'al grn'; el.textContent = '✓'; }
  }
  $('#qb_sum').innerHTML = `<span>Sotuvga: <b>${fmq(g)}</b></span><span>Brak: <b>${fmq(b)}</b></span><span>Kam: <b class="${k > 1e-9 ? 'red' : ''}">${fmq(k)}</b></span>`;
  $('#qb_go').textContent = `Qabul qildim — sotuvga ${fmq(g)}`;
}
async function qbSave(btn) {
  const did = S.qb?.did, note = $('#qb_note').value.trim(), items = []; let lost = 0;
  if (!did) return;
  for (const r of $$('.acr', sbox)) {
    // rounded to 2 places as the database keeps them, so the check here is the same as there
    const q0 = +r.dataset.q, g = Math.round(num($('.ag', r).value) * 100) / 100, b = Math.round(num($('.ab', r).value) * 100) / 100;
    if (g < 0 || b < 0) return toast("Miqdor manfiy bo'lmasin", 1);
    if (g + b > q0 + 1e-9) return toast(`«${pShort(r.dataset.p)}»: olingani ${fmq(q0)}, sotuvga va brak birga undan ko'p bo'lmasin`, 1);
    lost += q0 - g - b; items.push({ return_id: r.dataset.r, product_id: r.dataset.p, good: g, brak: b });
  }
  if (!items.length) return;
  if (lost > 1e-9 && !note) { $('#qb_note').focus(); return toast('Kam chiqqan mollar bor: sababini izohga yozing', 1); }
  if (lost > 1e-9 && !(await ask(`Kam chiqdi: ${fmq(lost)}. U rahbarga ko'rinadi. Qabul qilinsinmi?`))) return;
  await busy(btn, async () => { await rpcOnce('accept_returns', { driver_id: did === '-' ? '' : did, note, items }); closeSheet(); toast('Qabul qilindi'); await saved('rpend', 'racc', 'rstock', 'stock', 'rep', 'pnl'); render(); });
}
function qbOpen(id) {
  const a = D.racc.find(x => x.id === id); if (!a) return;
  const rt = rid => D.rets.find(r => r.id === rid);
  openSheet(`${shHead(`Qabul ${a.no}`)}<div class="sh-b">
    <p style="margin:0">${dFull(a.date)} ${hm(a.created_at)} · ${a.driver_id ? esc(sName(a.driver_id)) : 'Ofis'} · qabul qildi: ${a.created_by ? esc(sName(a.created_by)) : '—'}</p>
    ${a.cancelled_at ? `<p class="note red" style="margin:0">Bekor qilingan: ${tm(a.cancelled_at)}${a.cancelled_by ? ' · ' + esc(sName(a.cancelled_by)) : ''}${a.cancel_reason ? ' · ' + esc(a.cancel_reason) : ''}</p>` : ''}
    <table class="stack"><thead><tr><th>Do'kon</th><th>Mahsulot</th><th class="n">Olindi</th><th class="n">Sotuvga</th><th class="n">Brak</th><th class="n">Kam</th></tr></thead><tbody>
    ${(a.ret_accept_items || []).map(i => { const r = rt(i.return_id); return `<tr><td>${r ? esc(cName(r.client_id)) : '—'}${r ? `<br><small class="mut">${esc(r.no)}</small>` : ''}</td><td>${esc(pShort(i.product_id))}</td><td class="n">${fmq(+i.good + +i.brak + +i.lost)}</td><td class="n">${fmq(i.good)}</td><td class="n">${fmq(i.brak)}</td>
      <td class="n"><b class="${+i.lost ? 'red' : ''}">${fmq(i.lost)}</b>${+i.lost ? `<br><small class="mut">${fm(+i.lost * +i.cost)} so'm</small>` : ''}</td></tr>`; }).join('')}</tbody></table>
    ${a.note ? `<p style="margin:0">Izoh: ${esc(a.note)}</p>` : ''}</div>
    <div class="sh-f"><span class="tot"></span>${isRahbar() && !a.cancelled_at ? `<button class="btn danger" data-a="qbCancel" data-id="${esc(a.id)}">Qabulni bekor qilish</button>` : ''}<button class="btn" data-a="close">Yopish</button></div>`);
}
const supName = id => D.sups.find(s => s.id === id)?.name || '—';
const samt = v => { const s = String(v ?? '').trim(); return /^[-−]/.test(s) ? -amt(s.slice(1)) : amt(s); }; // a sum that may be below zero
// suppliers: what is owed to each, and what was paid to them lately
function supHtml() {
  const z = { b: 0, p: 0, d: 0 }, list = [...D.sups].sort((a, b) => b.active - a.active); // switched-off ones last, greyed, so they can be switched on again
  return `<section class="sec" style="margin-top:30px"><h2>Yetkazib beruvchilar</h2><p class="sub">Kirimda yetkazib beruvchini tanlasangiz, mollar summasi unga qarzimiz bo'lib yoziladi; to'lov qaysi kassadan bo'lsa, o'shandan chiqadi.</p>
    ${list.length ? `<table class="stack"><thead><tr><th>Nomi</th><th class="n">Olingan mollar</th><th class="n">To'langan</th><th class="n">Qarzimiz</th><th></th></tr></thead><tbody>
    ${list.map(s => { const d = D.sdebt.get(s.id) || z; return `<tr class="click${s.active ? '' : ' stale'}" data-a="supEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="bdg bad">Faol emas</span>'}${s.phone ? `<br><small class="mut">${esc(s.phone)}</small>` : ''}</td><td class="n">${fm(d.b)}</td><td class="n">${fm(d.p)}</td><td class="n"><b class="${d.d > 0.5 ? 'red' : ''}">${fm(d.d)}</b></td><td><button class="btn sm" data-a="spNew" data-id="${esc(s.id)}">To'lov</button></td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td>Jami</td><td></td><td></td><td class="n">${fm(sum(list, s => (D.sdebt.get(s.id) || z).d))}</td><td></td></tr></tfoot></table>` : '<p class="empty">Yetkazib beruvchi qo\'shilmagan</p>'}
    <div class="tools" style="margin-top:10px"><button class="btn" data-a="supNew">+ Yetkazib beruvchi</button></div>
    ${D.spays.length ? `<h3 style="margin-top:18px">So'nggi to'lovlar</h3><table class="stack"><thead><tr><th>Sana</th><th>Kimga</th><th>Qaysi kassadan</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
    ${D.spays.slice(0, 20).map(p => `<tr><td>${dFull(p.date)}</td><td>${esc(supName(p.supplier_id))}</td><td>${esc(boxOf(p.cashbox_id, 'cash'))}</td><td>${esc(p.note || '')}${p.created_by ? `<br><small class="mut">${esc(sName(p.created_by))}</small>` : ''}</td><td class="n">${fm(p.amount)}</td><td>${delBtn('spDel', p.id)}</td></tr>`).join('')}</tbody></table>` : ''}</section>`;
}
function supSheet(id) {
  if (id && !ready(() => supSheet(id), ['sup'])) return;
  const s = id ? D.sups.find(x => x.id === id) : { name: '', phone: '', inn: '', note: '', open_debt: 0, active: true }; if (!s) return;
  const d = id && D.sdebt.get(id), used = d && (d.b || d.p);
  const hist = id ? [...D.receipts.filter(r => r.supplier_id === id).map(r => ({ date: r.date, t: `Kirim${r.note ? ': ' + r.note : ''}`, v: +r.total, at: r.created_at })),
    ...D.spays.filter(p => p.supplier_id === id).map(p => ({ date: p.date, t: `To'lov${p.note ? ': ' + p.note : ''}`, v: -p.amount, at: p.created_at }))].sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at)).slice(0, 20) : [];
  openSheet(`${shHead(id ? s.name : 'Yangi yetkazib beruvchi')}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="su_n" value="${esc(s.name)}" placeholder="Masalan: zavod nomi"></label>
    <div class="row2"><label class="fld"><span>Telefon</span><input id="su_ph" value="${esc(s.phone || '')}"></label><label class="fld"><span>INN</span><input id="su_inn" value="${esc(s.inn || '')}"></label></div>
    <label class="fld"><span>Ilovadan oldingi qarzimiz, so'm (ular bizga qarz bo'lsa, minus bilan)</span><input id="su_od" inputmode="numeric" value="${+s.open_debt ? fmi(s.open_debt) : ''}"></label>
    <label class="fld"><span>Izoh</span><input id="su_note" value="${esc(s.note || '')}"></label>
    ${id ? `<label class="chk"><input type="checkbox" id="su_a"${s.active ? ' checked' : ''}> Faol (kirimda tanlash mumkin)</label>` : ''}
    ${d ? `<p class="note" style="margin:0">Olingan mollar <b>${fm(d.b)}</b> · to'langan <b>${fm(d.p)}</b> · qarzimiz <b class="${d.d > 0.5 ? 'red' : ''}">${fm(d.d)}</b> so'm</p>` : ''}
    ${hist.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">Qarzga</th></tr></thead><tbody>${hist.map(h => `<tr><td>${dFull(h.date)}</td><td>${esc(h.t)}</td><td class="n">${h.v > 0 ? '+' : ''}${fm(h.v)}</td></tr>`).join('')}</tbody></table>` : ''}</div>
    <div class="sh-f">${id && !used ? `<button class="btn danger" data-a="supDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button>${id && HAS.eq ? `<button class="btn" data-a="supAct" data-id="${esc(id)}">Solishtirma</button>` : ''}${id ? `<button class="btn" data-a="spNew" data-id="${esc(id)}">To'lov</button>` : ''}<button class="btn pri" data-a="supSave" data-id="${esc(id)}">Saqlash</button></div>`);
}
async function supSave(id, btn) {
  const name = $('#su_n').value.trim(); if (!name) return toast('Nomini yozing', 1);
  if (D.sups.some(s => s.id !== id && s.name.toLowerCase() === name.toLowerCase())) return toast(`«${name}» ro'yxatda bor`, 1);
  const od = $('#su_od').value.trim() ? samt($('#su_od').value) : 0; if (!Number.isFinite(od)) return toast("Qarzni raqam bilan yozing", 1);
  const v = s => $(s).value.trim() || null, row = { name, phone: v('#su_ph'), inn: v('#su_inn'), note: v('#su_note'), open_debt: od, ...(id ? { active: $('#su_a').checked } : {}) };
  await busy(btn, async () => { if (id) await q(sb.from('suppliers').update(row).eq('id', id)); else await q(sb.from('suppliers').insert(row)); closeSheet(); toast('Saqlandi'); await saved('sup'); render(); });
}
function spSheet(sid) {
  if (!ready(() => spSheet(sid), ['sup'], ['boxes'])) return;
  const s = D.sups.find(x => x.id === sid), d = D.sdebt.get(sid); if (!s) return;
  openSheet(`${shHead(`To'lov: ${s.name}`)}<div class="sh-b">
    ${d ? `<p class="note" style="margin:0">Qarzimiz: <b class="${d.d > 0.5 ? 'red' : ''}">${fm(d.d)}</b> so'm</p>` : ''}
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="sp_amt" inputmode="numeric" value="${d && d.d > 0.5 ? fmi(d.d) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="sp_date" value="${today()}"></label></div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="sp_box">${boxOpts('', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="sp_note" placeholder="To'lov hujjati raqami"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="spSave" data-id="${esc(sid)}">Saqlash</button></div>`);
}
async function spSave(sid, btn) {
  const a = amt($('#sp_amt').value); if (!(a > 0)) return toast('Summani kiriting', 1);
  await busy(btn, async () => { await addRow('supplier_payments', { supplier_id: sid, amount: a, date: $('#sp_date').value || today(), note: $('#sp_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#sp_box').value || null } : {}) });
    closeSheet(); toast(`To'lov saqlandi: ${supName(sid)}, ${fm(a)} so'm`); await saved('sup', 'spays', 'boxrep'); render(); });
}
function recSheet() {
  if (!ready(recSheet, [], ['sup'])) return;
  const sups = D.sups.filter(s => s.active);
  openSheet(`${shHead('Kirim')}<div class="sh-b">
    <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="r_date" value="${today()}"></label><label class="fld"><span>Hujjat yoki izoh</span><input id="r_note" placeholder="Nakladnoy raqami"></label></div>
    ${HAS.sup ? `<label class="fld"><span>Kimdan</span><select id="r_sup">${opts(sups.map(s => [s.id, s.name]), sups.length === 1 ? sups[0].id : '', "Ko'rsatilmagan (qarz yozilmaydi)")}</select></label>` : ''}
    <div class="fld"><span>Kelgan miqdor${HAS.sup ? ' va bittasining xarid narxi' : ''} (xatoni tuzatish uchun minus bilan kiriting)</span>${itemsHtml([], { stock: true, cost: !!HAS.sup })}</div>
    ${HAS.sup ? `<label class="chk"><input type="checkbox" id="r_setc" checked> Shu narxlar mahsulotlarning tannarxi bo'lsin (foyda shu bo'yicha hisoblanadi)</label>` : ''}</div>
    <div class="sh-f"><span class="tot">${HAS.sup ? `Jami: <b id="o_tot">0</b> so'm` : ''}</span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rSave">Saqlash</button></div>`);
}
async function recSave(btn) {
  const items = $$('.it', sbox).map(r => { const c = $('.pr', r)?.value.trim(); return { product_id: r.dataset.p, qty: num($('.q', r).value), ...(c ? { cost: amt(c) } : {}) }; }).filter(i => i.qty !== 0);
  if (!items.length) return toast('Kamida bitta mahsulot miqdorini kiriting', 1);
  if (items.some(i => 'cost' in i && !(i.cost >= 0))) return toast("Narxni raqam bilan yozing, masalan 18 000", 1);
  const p = { date: $('#r_date').value || today(), note: $('#r_note').value.trim(), items, ...(HAS.sup ? { supplier_id: $('#r_sup').value || null, set_cost: $('#r_setc').checked } : {}) };
  await busy(btn, async () => { await rpcOnce('save_receipt', p); closeSheet(); toast('Kirim saqlandi'); await saved('receipts', 'stock', 'costs', 'sup', 'rep', 'pnl'); render(); });
}
// goods written off: spoiled, damaged, lost; out of stock, and a loss at purchase cost
function woSheet(brak = false) {
  if (!ready(() => woSheet(brak), brak ? ['rstock'] : [], ['reasons', 'sup'])) return;
  const rs = D.reasons.filter(r => r.kind === 'writeoff' && r.active);
  const bl = brak ? D.products.filter(p => (D.rstock.get(p.id)?.b || 0) > 1e-9) : [];
  if (brak && !bl.length) return toast("Brak omborida mol yo'q", 1);
  openSheet(`${shHead(brak ? 'Brakni hisobdan chiqarish' : 'Hisobdan chiqarish')}<div class="sh-b">
    <p class="mut" style="margin:0;font-size:13px">${brak ? "Brak omboridagi mollar hisobdan chiqadi; sotuv omboriga tegmaydi. Zarari qabulda hisoblangan: foydadan qayta ayirilmaydi."
      : `Buzilgan, muddati o'tgan yoki yo'qolgan mollar: sotuv omboridan chiqadi, tannarxi zarar bo'lib foydadan ayriladi. ${HAS.qb ? "Do'kondan qaytgan yaroqsiz mollarni bu yerda yozmang: ular «Brak ombori»dan hisobdan chiqariladi." : "Do'kondan qaytarilib, sotuvga qaytarilmagan mollarni bu yerda yozmang: ular omborga kirmagan va zarari qaytarishda hisoblangan."}`}</p>
    <div class="row2"><label class="fld"><span>Sabab</span><select id="w_r">${opts(rs.map(r => [r.name, r.name]), '', 'Tanlang')}</select></label><label class="fld"><span>Sana</span><input type="date" id="w_date" value="${today()}"></label></div>
    <label class="fld"><span>Izoh</span><input id="w_note"></label>
    <div class="fld"><span>Miqdor</span>${brak ? itemsHtml(bl.map(p => ({ product_id: p.id, qty: 0 })), { stock: true, only: true, brak: true }) : itemsHtml([], { stock: true })}</div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="woSave"${brak ? ' data-id="brak"' : ''}>Saqlash</button></div>`);
}
async function woSave(btn, brak = false) {
  const reason = $('#w_r').value; if (!reason) return toast('Sababini tanlang', 1);
  const items = readItems().map(i => ({ product_id: i.product_id, qty: i.qty })); if (!items.length) return toast('Kamida bitta mahsulot miqdorini kiriting', 1);
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lmasin", 1);
  if (brak) { const o = items.find(i => i.qty > (D.rstock.get(i.product_id)?.b || 0) + 1e-9); if (o) return toast(`«${pShort(o.product_id)}»: brakda ${fmq(D.rstock.get(o.product_id)?.b || 0)}, undan ko'p chiqarib bo'lmaydi`, 1); }
  const over = brak ? [] : items.filter(i => { const s = D.stock.get(i.product_id); return i.qty > (s ? s.in - s.out : 0); });
  if (over.length && !(await ask(`${over.map(i => pShort(i.product_id)).join(', ')}: hisobdagi qoldiqdan ko'p. Baribir yozilsinmi?`))) return;
  await busy(btn, async () => { await rpcOnce('save_write_off', { date: $('#w_date').value || today(), reason, note: $('#w_note').value.trim(), items, ...(brak ? { brak: true } : {}) }); closeSheet(); toast(brak ? 'Brak hisobdan chiqarildi' : 'Hisobdan chiqarildi'); await saved('woffs', 'stock', 'rep', 'pnl', ...(brak ? ['rstock'] : [])); render(); });
}
// a stock count: what is really in the warehouse; the difference corrects the stock
function cntSheet() {
  if (!ready(cntSheet, [], ['counts', 'rpend'])) return;
  const none = !D.counts.length, first = none && ![...D.stock.values()].some(s => s.in);
  // orders given to drivers: their goods may be in the van already or still on the shelf; the count asks (finding 6)
  const dro = D.orders.filter(o => !o.archive && (o.status === 'onway' || (o.status === 'confirmed' && o.driver_id)));
  const exo = (D.rets || []).filter(r => r.status === 'new' && r.kind === 'exchange' && r.driver_id);
  const car = HAS.qb ? D.rpend || [] : [];
  openSheet(`${shHead('Sanoq (inventarizatsiya)')}<div class="sh-b">
    <p class="mut" style="margin:0;font-size:13px">Ombordagi mollarni sanab, haqiqatda bor sonini yozing; sanalmagan mahsulotni bo'sh qoldiring. Farqi ombor qoldig'ini tuzatadi, kamomad tannarxda zarar bo'lib foydadan ayriladi. Yo'ldagi (dostavshikdagi) mollar hisobga kirmaydi${HAS.qb ? ", mashinalardagi qaytgan mollar ham: ular qabulda omborga kiradi" : ''}.</p>
    <div class="items">${D.products.filter(p => p.active || (D.stock.get(p.id) && D.stock.get(p.id).in - D.stock.get(p.id).out)).map(p => { const s = D.stock.get(p.id), h = s ? s.in - s.out : 0;
      return `<div class="it np" data-p="${esc(p.id)}"><div class="it-n"><b>${esc(p.name)}</b><small>Hisobda: <span class="hh">${fm(h)}</span> ${esc(p.unit || 'dona')} <span class="cd"></span></small></div><input class="cq" inputmode="numeric" aria-label="Haqiqatda" placeholder="—" data-h="${h}" data-h0="${h}" style="width:96px;text-align:right"></div>`; }).join('')}</div>
    ${car.length ? `<p class="note" style="margin:0">Hali qabul qilinmagan qaytgan mollar bor: ${esc(qbTxt(qbTot(car)))}. Omborga tushirilgan bo'lsa ham ularni sanamang (yoki avval «Qaytgan mollarni qabul qilish»da qabul qiling): aks holda qabulda ikkinchi marta qo'shiladi.</p>` : ''}
    ${HAS.qb ? `<p class="mut" style="margin:0;font-size:13px">Brak omboridagi mollarni sanamang: ular sotuv omboriga kirmaydi.</p>` : ''}
    ${exo.length ? `<p class="note" style="margin:0">Almashtirish uchun berilgan ${exo.length} ta hujjat bor (${exo.map(r => esc(r.no)).join(', ')}). Ularning mollari mashinaga yuklangan bo'lsa ham, omborda deb qo'shib sanang: almashtirish yakunlanganda ombordan chiqadi.</p>` : ''}
    ${dro.length ? `<div class="fld"><span>Dostavshiklarga berilgan buyurtmalar: mollari qayerda?</span><div class="items">${dro.map(o => `<div class="it np"><div class="it-n"><b>${esc(o.no)} · ${esc(cName(o.client_id))}</b><small>${esc(sName(o.driver_id))} · ${itemsOf(o).filter(i => +i.qty + +(i.bonus || 0) > 0).map(i => `${esc(pShort(i.product_id))} ${fm(+i.qty + +(i.bonus || 0))}`).join(', ')}</small></div><select class="cnt_o" data-o="${esc(o.id)}" data-st="${esc(o.status)}" aria-label="Qayerda">${opts([['', '— tanlang —'], ['shelf', 'Omborda'], ['van', 'Mashinada']], '')}</select></div>`).join('')}</div></div>` : ''}
    ${none ? `<label class="chk"><input type="checkbox" id="c_open"${first ? ' checked' : ''}> Boshlang'ich qoldiq: ombor ilovada birinchi marta kiritilmoqda (zarar ham, foyda ham hisoblanmaydi)</label>` : ''}
    <label class="fld"><span>Izoh</span><input id="c_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cntSave">Saqlash</button></div>`);
}
// «in stock» follows where the drivers' orders are: one loaded but still «confirmed» is out, one «on its way» but on the shelf is in
function cntWhere() {
  const adj = new Map();
  for (const sel of $$('.cnt_o', sbox)) {
    const o = D.orders.find(x => x.id === sel.dataset.o), st = sel.dataset.st, k = !o ? 0 : sel.value === 'van' && st === 'confirmed' ? -1 : sel.value === 'shelf' && st === 'onway' ? 1 : 0;
    if (k) for (const i of itemsOf(o)) adj.set(i.product_id, (adj.get(i.product_id) || 0) + k * (+i.qty + +(i.bonus || 0)));
  }
  for (const inp of $$('.cq', sbox)) {
    const r = inp.closest('.it'), h = +inp.dataset.h0 + (adj.get(r.dataset.p) || 0);
    inp.dataset.h = h; $('.hh', r).textContent = fm(h); inp.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
async function cntSave(btn) {
  const items = $$('.cq', sbox).filter(i => i.value.trim() !== '').map(i => ({ product_id: i.closest('.it').dataset.p, actual: qn(i.value), h: +i.dataset.h }));
  const where = {}, wseen = {}; for (const sel of $$('.cnt_o', sbox)) { where[sel.dataset.o] = sel.value; wseen[sel.dataset.o] = sel.dataset.st; }
  const un = $$('.cnt_o', sbox).find(x => !x.value); if (un) { un.focus(); return toast("Har bir buyurtma uchun mollari qayerdaligini tanlang: omborda yoki mashinada", 1); }
  if (!items.length) return toast('Kamida bitta mahsulotni sanab yozing', 1);
  if (items.some(i => !(i.actual >= 0))) return toast("Miqdorni raqam bilan yozing", 1);
  const opening = !!$('#c_open')?.checked, ds = items.filter(i => Math.abs(i.actual - i.h) > 0.001);
  if (!(await ask(ds.length ? `Farq: ${ds.map(i => `${pShort(i.product_id)} ${i.actual > i.h ? '+' : '−'}${fm(Math.abs(i.actual - i.h))}`).join(', ')}. Ombor qoldig'i ${opening ? "boshlang'ich qoldiq sifatida " : ''}shunga tuzatilsinmi?` : "Farq yo'q: hammasi hisobdagidek. Sanoq yozilsinmi?"))) return;
  await busy(btn, async () => { await rpcOnce('save_stock_count', { note: $('#c_note').value.trim(), opening, where, wseen, items: items.map(i => ({ product_id: i.product_id, actual: i.actual, seen: i.h })) }); closeSheet(); toast('Sanoq saqlandi'); await saved('counts', 'stock', 'rep', 'pnl'); render(); });
}
function prodSheet(id) {
  if (id && !ready(() => prodSheet(id), ['products', 'costs'])) return;   // its price and cost are written back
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
  const name = $('#pr_name').value.trim(), price = amt($('#pr_price').value), cost = amt0($('#pr_cost').value);
  if (!name) return toast('Mahsulot nomini kiriting', 1);
  if (!(price > 0)) return toast('Sotish narxini kiriting', 1);
  if (!(cost >= 0)) return toast("Tannarxni to'g'ri yozing: masalan 25000 yoki 25 000", 1);
  if (cost && cost >= price && !(await ask(`Sotish narxi (${fm(price)}) tannarxdan (${fm(cost)}) past yoki teng. Shunday saqlansinmi?`))) return;
  const row = { name, short: $('#pr_short').value.trim() || null, unit: $('#pr_unit').value, price, sort: parseInt($('#pr_sort').value, 10) || 99, active: $('#pr_act').checked };
  await busy(btn, async () => {
    const pid = id ? (await q(sb.from('products').update(row).eq('id', id).select('id').single())).id : (await q(sb.from('products').insert(row).select('id').single())).id;
    await q(sb.from('product_costs').upsert({ product_id: pid, cost }, { onConflict: 'product_id' }));
    closeSheet(); toast(id ? 'Mahsulot saqlandi' : `Mahsulot qo'shildi: ${name}`); await saved('products', 'costs', 'stock'); render();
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

// the month in a few words: the plan, who is behind, the shops' debts, shops that stopped buying
function panIns(F, m, ps, inc, ags, dsum) {
  const L = [], cur = m === today().slice(0, 7), days = dim(m), el = elapsed(m);
  if (ps && el) {
    const need = cur ? el / days : 1, done = F.sales / ps, [rc] = rate(done, m); // the same rule as the plan bar
    L.push([rc, cur
      ? `Reja ${pc1(done)} bajarildi, oyning ${pc1(need)} qismi o'tdi: ${rc === 'ok' ? "reja bo'yicha ketyapmiz" : `orqadamiz — rejaga yetish uchun qolgan kunlarda kuniga ${fm((ps - F.sales) / Math.max(1, days - el + 1))} so'm sotish kerak`}.`
      : `Reja ${pc1(done)} bajarildi.`]);
    const back = ags.filter(r => r.pl > 0 && rate(r.s / r.pl, m)[0] !== 'ok').sort((a, b) => a.s / a.pl - b.s / b.pl);
    if (back.length) L.push(['warn', `Rejadan orqada: ${nmList(back.map(r => `${r.a.name} (${pctTxt(r.s, r.pl)})`))}.`]);
  }
  if (F.sales > 0.5) { const d = F.sales - (+F.ret || 0) - inc; L.push(d > F.sales * 0.1 ? ['warn', `Bu oy sof savdo (qaytarishlar ayirilgan) pul tushumidan ${fm(d)} so'm ko'p: do'konlar qarzi o'smoqda.`] : d < -0.5 ? ['ok', `Pul tushumi sof savdodan ${fm(-d)} so'm ko'p: eski qarzlar yig'ilmoqda.`] : ['', 'Sof savdo va pul tushumi deyarli teng.']); }
  if (D.aging.size) { const o = sum([...D.aging.values()], r => +r.older); if (o > 0.5) L.push(['bad', `60 kundan eski qarz: ${fm(o)} so'm (jami qarz ${fm(dsum)}) — «Hisobotlar → Qarzlar yoshi».`]); }
  // as «Uxlab qolgan do'konlar» counts them: those that stopped ordering, and apart those that never ordered in the app
  const lim = addDays(today(), -30), act = D.clients.filter(c => c.active !== false && !c.merged_into), sl = act.filter(c => D.lastOrd.get(c.id) && D.lastOrd.get(c.id) < lim).length, nv = act.filter(c => !D.lastOrd.get(c.id)).length;
  if (sl) L.push(['warn', `${sl} ta do'kon ilgari buyurtma bergan, lekin 30 kundan beri bermagan — «Hisobotlar → Uxlab qolgan do'konlar».`]);
  if (nv) L.push(['', `${nv} ta do'kon ilovada hali birorta ham buyurtma bermagan.`]);
  return L;
}
VIEWS.panel = {
  html() {
    const m = S.month, F = D.rep, cur = m === today().slice(0, 7), days = dim(m), el = elapsed(m), owner = S.role === 'rahbar';
    const pl = D.plan, ps = planSum(pl), pct = ps ? F.sales / ps : 0, fc = cur && el ? F.sales / el * days : 0;
    const inc = F.pay.cash + F.pay.transfer + F.pay.click, gr = +F.gross || 0, exp = +F.exp || 0, bep = bepOf(), loss = (+F.woff || 0) + (+F.cnt || 0);
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id)), dsum = sum(debtors, c => debtOf(c.id));
    const pend = D.orders.filter(o => ACTIVE.includes(o.status)), t0 = new Date(dayRange(today())[0]);
    const { w, k } = weekSums(F);
    // an agent's sales count net of the returns from its shops (what was taken back is not sold)
    // an agent switched off this month who still sold is listed too, so the rows add up to the month's sales
    const ags = [...staffBy('agent'), ...D.staff.filter(s => !(s.role === 'agent' && s.active) && (F.ag[s.id] || +F.ret_ag?.[s.id]))].map(a => { const g = F.ag[a.id] || { n: 0, s: 0, akb: 0 }, rt = +F.ret_ag?.[a.id] || 0; return { a, ...g, rt, s: g.s - rt, pl: +pl?.agents?.[a.id] || 0 }; }).sort((x, y) => y.s - x.s), na = F.ag['-'];
    return `<div class="vh"><h1>Panel</h1>${monthSel(true)}<button class="btn" data-a="xlsx">Excel'ga yuklab olish</button></div>${closedNote(m)}${watchAlert()}${newAlert()}${issAlert()}${lowStock()}
      <section class="kpis">
      <div class="kpi"><span>Savdo · ${monthName(m)}</span><b class="acc">${fm(F.sales)}</b><small>${ps ? `Reja ${fm(ps)} · <b>${pctTxt(F.sales, ps)}</b>` : 'Reja kiritilmagan'}${fc ? ` · prognoz ${fm(fc)}` : ''}${+F.ret ? `<br><a href="#qaytarish">Qaytarildi ${fm(F.ret)} (${F.retn} ta)</a> · sof savdo ${fm(F.sales - F.ret)}` : ''}</small>${ps ? bar(pct, rate(pct, m)[0], m) : ''}</div>
      <div class="kpi"><span>Pul tushumi</span><b>${fm(inc)}</b><small>Naqd ${fm(F.pay.cash)} · O'tkazma ${fm(F.pay.transfer)} · Click ${fm(F.pay.click)}</small></div>
      <div class="kpi"><span>Mijozlar qarzi (jami)</span><b class="${dsum > 0.5 ? 'red' : ''}">${fm(dsum)}</b><small>${debtors.length} ta qarzdor do'kon</small></div>
      ${owner ? `<div class="kpi"><span>Yalpi foyda</span><b>${fm(gr)}</b><small>${gr >= bep ? `<span class="grn">BEP yutildi, ortiqcha ${fm(gr - bep)}</span>` : `BEP ${fm(bep)} uchun yana ${fm(bep - gr)}`}${exp || loss ? ` · xarajat ${fm(exp)}${loss ? ` · mol yo'qotish ${fm(loss)}` : ''} · sof foyda ${fm(gr - exp - loss)}` : ''}</small>${bar(bep ? gr / bep : 0, gr >= bep ? 'ok' : 'warn')}</div>`
        : `<div class="kpi"><span>Jarayondagi buyurtmalar</span><b>${pend.length}</b><small>${fm(sum(pend, o => o.total))} so'm</small></div>`}
      </section>${xulBox(panIns(F, m, ps, inc, ags, dsum))}
      <div class="grid2"><section class="sec"><h2>Kunlik savdo</h2>${dailyBars(F, m, ps / days)}</section>
      <section class="sec"><h2>Haftalar kesimida</h2><p class="sub">1-hafta: 1–7, 2: 8–14, 3: 15–21, 4: 22–${days}</p>
      <table class="stack"><thead><tr><th>Hafta</th><th class="n">Reja</th><th class="n">Savdo</th><th class="n">Tushum</th><th class="n">Savdo − tushum</th></tr></thead><tbody>
      ${WW.map((x, i) => `<tr><td>${i + 1}-hafta</td><td class="n">${fm(ps * x)}</td><td class="n">${fm(w[i])}</td><td class="n">${fm(k[i])}</td><td class="n ${w[i] - k[i] > 0.5 ? 'red' : 'grn'}">${fm(w[i] - k[i])}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${fm(ps)}</td><td class="n">${fm(F.sales)}</td><td class="n">${fm(inc)}</td><td class="n">${fm(F.sales - inc)}</td></tr></tfoot></table></section></div>
      <section class="sec"><h2>Mahsulotlar: reja va fakt</h2><p class="sub">${cur ? `Oyning ${Math.round(el / days * 100)}% qismi o'tdi, chiziq shu joyni ko'rsatadi` : el ? "Oy yakuni bo'yicha" : 'Oy hali boshlanmagan'}</p>
      ${D.products.map(p => { const q = F.prod[p.id]?.q || 0, pq = +pl?.items?.[p.id] || 0; if (!q && !pq) return ''; const r = pq ? q / pq : 0, [c, t] = pq ? rate(r, m) : ['warn', 'Rejasiz'];
        return `<div class="prow"><div class="nm">${esc(p.name)}<small>${fm(q)} / ${fm(pq)} ${esc(p.unit || '')}</small></div>${bar(r, c, pq ? m : '')}<div><b>${pq ? pctTxt(q, pq) : ''}</b> <span class="bdg ${c}">${t}</span></div></div>`; }).join('') || '<p class="empty">Ma\'lumot yo\'q</p>'}</section>
      <div class="grid2"><section class="sec"><h2>Agentlar</h2><p class="sub">AKB: shu oyda xarid qilgan do'konlar soni</p>
      ${ags.length ? `<table class="stack"><thead><tr><th>Agent</th><th class="n">Buyurtma</th><th class="n">AKB</th><th class="n">Sof savdo</th><th class="n">Reja</th></tr></thead><tbody>
      ${ags.map(r => `<tr><td>${esc(r.a.name)}</td><td class="n">${r.n}</td><td class="n">${r.akb}</td><td class="n">${fm(r.s)}${r.rt ? `<br><small class="mut">qaytarildi ${fm(r.rt)}</small>` : ''}</td><td class="n">${r.pl ? `${pctTxt(r.s, r.pl)} <small>${fm(r.pl)}</small>` : '—'}</td></tr>`).join('')}
      ${na?.n ? `<tr><td class="mut">Agentsiz (ofis)</td><td class="n">${na.n}</td><td class="n">${na.akb}</td><td class="n">${fm(na.s - (+F.ret_ag?.['-'] || 0))}</td><td class="n">—</td></tr>` : ''}</tbody></table>` : '<p class="empty">Agentlar qo\'shilmagan</p>'}</section>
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
    const me = S.me.id, m = S.month, F = D.rep, g0 = F.ag[me] || { n: 0, s: 0, akb: 0 }, pl = D.target;
    const g = { ...g0, s: g0.s - (+F.ret_ag?.[me] || 0) }; // sales net of returns, as the plan counts them
    const myc = D.clients.filter(c => c.agent_id === me && c.active !== false), nw = D.kpi?.find(r => r.staff_id === me)?.new_shops ?? D.clients.filter(c => c.created_by === me && !c.merged_into && c.created_at && ymd(new Date(c.created_at)).startsWith(m)).length; // as the KPI counts them
    const debtors = D.clients.filter(c => c.agent_id === me && debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id)); // a shop switched off still owes
    return `<div class="vh"><h1>Natijam</h1>${monthSel()}</div>
      <section class="kpis"><div class="kpi"><span>Savdom · ${monthName(m)}</span><b class="acc">${fm(g.s)}</b><small>${pl ? `Reja ${fm(pl)} · <b>${pctTxt(g.s, pl)}</b>` : 'Reja belgilanmagan'}</small>${pl ? bar(g.s / pl, rate(g.s / pl, m)[0], m) : ''}</div>
      <div class="kpi"><span>Yetkazilgan buyurtmalar</span><b>${g.n}</b><small>O'rtacha ${fm(g.n ? g0.s / g.n : 0)} so'm${+F.ret ? ` · qaytarildi ${fm(F.ret)}, savdomdan ayirildi` : ''}</small></div>
      <div class="kpi"><span>AKB (xarid qilgan do'konlar)</span><b>${g.akb} / ${myc.length}</b><small>Shu oyda siz qo'shgan do'konlar: ${nw}</small></div>
      <div class="kpi"><span>Do'konlarim qarzi</span><b class="${debtors.length ? 'red' : ''}">${fm(sum(debtors, c => debtOf(c.id)))}</b><small>${debtors.length} ta qarzdor</small></div></section>
      <section class="sec"><h2>Kunlik savdom</h2>${dailyBars(F, m, pl / dim(m))}</section>
      <section class="sec"><h2>Mahsulotlar bo'yicha</h2>${D.products.map(p => { const q = F.ap[me]?.[p.id] || 0; return q ? `<div class="prow" style="grid-template-columns:1fr auto"><div class="nm">${esc(p.name)}</div><b>${fm(q)} ${esc(p.unit || '')}</b></div>` : ''; }).join('') || '<p class="empty">Bu oyda yetkazilgan savdo yo\'q</p>'}</section>
      ${debtors.length ? `<section class="sec"><h2>Qarzdor do'konlarim</h2><table class="stack"><thead><tr><th>Do'kon</th><th>Oxirgi buyurtma</th>${D.aging.size ? '<th>Eng eski qarz</th>' : ''}<th class="n">Qarz</th></tr></thead><tbody>
      ${debtors.map(c => { const g = D.aging.get(c.id), days = g?.oldest ? Math.round((new Date(today()) - new Date(g.oldest)) / 864e5) : null;
        return `<tr class="click" data-a="cEdit" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b><br><small>${esc(c.phone || '')}</small></td><td>${dFull(D.lastOrd.get(c.id) || '')}</td>${D.aging.size ? `<td class="${days > 30 || (g && !g.oldest) ? 'red' : ''}">${g ? (g.oldest ? `${days} kun oldin` : 'ilovadan oldingi') : ''}</td>` : ''}<td class="n red">${fm(debtOf(c.id))}</td></tr>`; }).join('')}</tbody></table></section>` : ''}`;
  },
};

/* ---------- tasks ---------- */
const TST = { open: 'Bajarilmagan', done: 'Bajarildi', cancelled: 'Bekor qilingan' };
const taskShop = t => t.client_id ? (M.clients.get(t.client_id) || D.tshops.get(t.id) || null) : null;
const overdue = t => t.status === 'open' && t.due && t.due < today();
VIEWS.vazifa = {
  html() {
    if (!isBoss()) return myTasksHtml();
    const f = S.f.t, l = D.tasks.filter(t => (!f.st || t.status === f.st) && (!f.who || t.staff_id === f.who));
    const ppl = D.staff.filter(s => s.active && s.role !== 'rahbar');
    return `<div class="vh"><h1>Vazifalar</h1><button class="btn pri" data-a="tNew">+ Vazifa</button></div>
      <div class="tools"><label class="fld"><span>Kimga</span><select id="t_fwho">${opts(ppl.map(s => [s.id, s.name]), f.who, 'Hammasi')}</select></label>
      <label class="fld"><span>Holat</span><select id="t_fst">${opts(Object.entries(TST), f.st, 'Hammasi')}</select></label></div>
      ${l.length ? `<table class="stack"><thead><tr><th>Muddat</th><th>Kimga</th><th>Vazifa</th><th>Holat</th></tr></thead><tbody>
      ${l.map(t => { const c = taskShop(t); return `<tr class="click" data-a="tEdit" data-id="${esc(t.id)}"><td class="${overdue(t) ? 'red' : ''}">${t.due ? dFull(t.due) : '—'}</td><td>${esc(sName(t.staff_id))}</td>
        <td><b>${esc(t.title)}</b>${c ? `<br><small>${esc(c.name)}</small>` : ''}${t.note ? `<br><small class="mut">${esc(t.note)}</small>` : ''}</td>
        <td><span class="bdg ${t.status === 'done' ? 'ok' : t.status === 'cancelled' ? 'bad' : ''}">${TST[t.status]}</span>${t.done_at ? `<br><small class="mut">${dFull(ymd(new Date(t.done_at)))}${t.done_note ? ': ' + esc(t.done_note) : ''}</small>` : ''}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="empty">Vazifa yo\'q</p>'}
      <p class="mut" style="font-size:13px">Vazifa xodimning telefonida «Vazifalarim» bo'limida chiqadi; u bajargach izoh bilan belgilaydi. Bajarilgan va bekor qilinganlar 60 kun ko'rinadi.</p>`;
  },
};
// an agent's or a driver's own tasks, with their month in short
function myTasksHtml() {
  const open = D.tasks.filter(t => t.status === 'open'), done = D.tasks.filter(t => t.status === 'done').slice(0, 10);
  const k = D.kpi.find(r => r.staff_id === S.me.id), s = D.sal.find(r => r.staff_id === S.me.id);
  return `<div class="vh"><h1>Vazifalarim</h1></div>
    ${k || s ? `<section class="kpis">${k ? `<div class="kpi"><span>${S.role === 'driver' ? 'Yetkazganlarim' : 'Savdom'} · ${monthName(S.month)}</span><b>${fm(S.role === 'driver' ? +k.sales : +k.sales - +k.ret)}</b><small>${k.n} ta buyurtma · ${k.days} ish kuni${S.role !== 'driver' && +k.ret ? ` · qaytarish ${fm(k.ret)} ayirildi` : ''}</small></div>` : ''}
      ${s && +s.total ? `<div class="kpi"><span>Ish haqim (taxminiy)</span><b class="acc">${fm(s.total)}</b><small>To'langan ${fm(s.paid)}</small></div>` : ''}</section>` : ''}
    ${open.length ? open.map(t => { const c = taskShop(t), ll = c && c.lat != null ? [c.lat, c.lng] : null; return `<section class="sec task${overdue(t) ? ' late' : ''}"><h2 style="margin:0 0 4px">${esc(t.title)}</h2>
      ${t.due ? `<p class="${overdue(t) ? 'red' : 'mut'}" style="margin:0">Muddat: ${dFull(t.due)}${overdue(t) ? ' (o\'tib ketdi)' : ''}</p>` : ''}
      ${c ? `<p style="margin:6px 0 0"><b>${esc(c.name)}</b>${(c.id ? cAddr(c) : c.address) ? `<br><small>${esc(c.id ? cAddr(c) : c.address)}</small>` : ''}${c.phone ? `<br><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ''}</p>` : ''}
      ${t.note ? `<p class="mut" style="margin:6px 0 0">${esc(t.note)}</p>` : ''}
      <div class="tools" style="margin-top:10px"><button class="btn pri" data-a="tDone" data-id="${esc(t.id)}">Bajarildi</button>${ll ? `<a class="btn" href="${esc(ymap(ll))}" target="_blank" rel="noopener">Xaritada</a>` : ''}</div></section>`; }).join('')
      : '<p class="empty">Bajarilmagan vazifa yo\'q</p>'}
    ${done.length ? `<section class="sec"><h2>Bajarilganlar</h2>${done.map(t => `<p style="margin:0 0 8px"><b>${esc(t.title)}</b> <small class="mut">${t.done_at ? dFull(ymd(new Date(t.done_at))) : ''}${t.done_note ? ' · ' + esc(t.done_note) : ''}</small> <button class="btn sm" data-a="tUndo" data-id="${esc(t.id)}">Qaytarish</button></p>`).join('')}</section>` : ''}`;
}
function taskSheet(id, preset = {}) {
  if (id && S.role !== 'agent' && S.role !== 'driver' && !ready(() => taskSheet(id, preset), ['tasks'])) return;
  const t = id ? D.tasks.find(x => x.id === id) : { title: '', note: '', staff_id: preset.staff_id || '', client_id: preset.client_id || '', due: '', status: 'open' }; if (!t) return;
  const ppl = D.staff.filter(s => (s.active && (s.role === 'agent' || s.role === 'driver')) || s.id === t.staff_id), c = t.client_id ? M.clients.get(t.client_id) : null;
  openSheet(`${shHead(id ? 'Vazifa' : 'Yangi vazifa')}<div class="sh-b">
    <label class="fld"><span>Vazifa</span><input id="t_title" value="${esc(t.title)}" placeholder="Masalan: qarzni undirish, yangi mahsulotni taklif qilish"></label>
    <div class="row2"><label class="fld"><span>Kimga</span><select id="t_who">${opts(ppl.map(s => [s.id, `${s.name} · ${RL[s.role]}`]), t.staff_id, 'Tanlang')}</select></label>
    <label class="fld"><span>Muddat</span><input type="date" id="t_due" value="${esc(t.due || '')}"></label></div>
    <div class="fld"><span>Do'kon (ixtiyoriy)</span><input id="t_cq" placeholder="Do'kon nomi bo'yicha qidirish" value=""><select id="t_c">${opts(c ? [[c.id, c.name]] : [], t.client_id || '', 'Do\'konsiz')}</select></div>
    <label class="fld"><span>Izoh</span><input id="t_note" value="${esc(t.note || '')}"></label>
    ${id ? `<p class="mut" style="margin:0">Holat: <b>${TST[t.status]}</b>${t.done_note ? ` · ${esc(t.done_note)}` : ''} · Bergan: ${t.created_by ? esc(sName(t.created_by)) : '—'}</p>` : ''}</div>
    <div class="sh-f">${id ? `<button class="btn danger" data-a="tDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span>
    ${id && t.status === 'open' ? `<button class="btn" data-a="tCancel" data-id="${esc(id)}">Bekor qilish</button>` : ''}${id && t.status !== 'open' ? `<button class="btn" data-a="tReopen" data-id="${esc(id)}">Qayta ochish</button>` : ''}
    <button class="btn" data-a="close">Yopish</button><button class="btn pri" data-a="tSave" data-id="${esc(id)}">Saqlash</button></div>`);
}
async function taskSave(id, btn) {
  const title = $('#t_title').value.trim(), who = $('#t_who').value; if (!title) return toast('Vazifani yozing', 1); if (!who) return toast('Kimga ekanini tanlang', 1);
  const row = { title, staff_id: who, client_id: $('#t_c').value || null, due: $('#t_due').value || null, note: $('#t_note').value.trim() || null };
  await busy(btn, async () => { if (id) await q(sb.from('tasks').update(row).eq('id', id)); else await q(sb.from('tasks').insert(row)); closeSheet(); toast(id ? 'Saqlandi' : `Vazifa berildi: ${sName(who)}`); await saved('tasks', 'kpi'); render(); });
}
function taskDoneSheet(id) {
  const t = D.tasks.find(x => x.id === id); if (!t) return;
  openSheet(`${shHead(t.title)}<div class="sh-b"><label class="fld"><span>Natija (ixtiyoriy)</span><input id="td_note" placeholder="Masalan: 500 000 so'm undirildi"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="tDoneSave" data-id="${esc(id)}">Bajarildi</button></div>`);
}

/* ---------- staff results (KPI) ---------- */
VIEWS.kpi = {
  html() {
    const m = S.month, K = new Map(D.kpi.map(r => [r.staff_id, r]));
    const sv = S.role === 'supervisor', ags = D.staff.filter(s => s.role === 'agent' && (!sv || s.supervisor_id === S.me.id) && (s.active || +K.get(s.id)?.n)), drs = D.staff.filter(s => s.role === 'driver' && (s.active || +K.get(s.id)?.n));
    const z = { n: 0, sales: 0, ret: 0, akb: 0, target: 0, visits: 0, visits_ok: 0, days: 0, new_shops: 0, collected: 0, tasks_open: 0, tasks_done: 0 }, k = id => K.get(id) || z;
    const shops = id => D.clients.filter(c => c.agent_id === id && c.active !== false).length;
    return `<div class="vh"><h1>Xodimlar natijasi (KPI)</h1>${monthSel()}</div>
      <section class="sec"><h2>Agentlar · ${monthName(m)}</h2><div class="scroll"><table class="stack"><thead><tr><th>Agent</th><th class="n">Reja</th><th class="n">Sof savdo</th><th class="n">Bajarildi</th><th class="n">AKB</th><th class="n">Buyurtma</th><th class="n">O'rtacha</th><th class="n">Tashrif (joyida)</th><th class="n">Ish kuni</th><th class="n">Yangi do'kon</th><th class="n">Qaytarish</th><th class="n">Undirilgan pul</th><th class="n">Vazifa</th></tr></thead><tbody>
      ${ags.map(a => { const r = k(a.id), net = +r.sales - +r.ret, p = +r.target ? net / +r.target : null; return `<tr><td><b>${esc(a.name)}</b></td><td class="n">${+r.target ? fm(r.target) : '—'}</td><td class="n"><b>${fm(net)}</b></td>
        <td class="n ${p == null ? '' : p >= 1 ? 'grn' : rate(p, m)[0] === 'bad' ? 'red' : ''}">${p == null ? '—' : Math.round(p * 100) + '%'}</td><td class="n">${r.akb} / ${shops(a.id)}</td><td class="n">${r.n}</td><td class="n">${fm(r.n ? +r.sales / r.n : 0)}</td>
        <td class="n">${r.visits} <small class="mut">(${r.visits_ok})</small></td><td class="n">${r.days}</td><td class="n">${r.new_shops}</td><td class="n">${+r.sales ? (+r.ret / +r.sales * 100).toFixed(1) + '%' : '—'}</td><td class="n">${fm(r.collected)}</td>
        <td class="n">${r.tasks_done}${r.tasks_open ? ` <small class="red">+${r.tasks_open} ochiq</small>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="13" class="mut">Agent yo\'q</td></tr>'}</tbody></table></div>
      <p class="mut" style="font-size:13px">Sof savdo: yetkazilgan buyurtmalar minus qabul qilingan qaytarishlar. AKB: shu oyda mol olgan do'konlar / agentning faol do'konlari. Tashrif: «Keldim» belgilari, qavsda joyida tasdiqlanganlari. Undirilgan pul: agent o'zi olgan to'lovlar.</p></section>
      ${sv ? '' : `<section class="sec"><h2>Dostavshiklar · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Yetkazildi</th><th class="n">Summa</th><th class="n">Do'konlar</th><th class="n">Ish kuni (tashrif yoki yetkazish)</th><th class="n">Yig'ilgan pul (hamma usulda)</th><th class="n">Vazifa</th></tr></thead><tbody>
      ${drs.map(d => { const r = k(d.id); return `<tr><td><b>${esc(d.name)}</b></td><td class="n">${r.n}</td><td class="n">${fm(r.sales)}</td><td class="n">${r.akb}</td><td class="n">${r.days}</td><td class="n">${fm(r.collected)}</td><td class="n">${r.tasks_done}${r.tasks_open ? ` <small class="red">+${r.tasks_open} ochiq</small>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="mut">Dostavshik yo\'q</td></tr>'}</tbody></table></section>`}`;
  },
};

/* ---------- salary (the owner) ---------- */
const ruleOf = (sid, m = S.month) => D.srules.find(r => r.staff_id === sid && r.month <= m) || null; // D.srules is newest first
VIEWS.ishhaqi = {
  html() {
    // the salary of this month has not come: «—», not nought
    const m = S.month, kn = MO.sal === m, f = x => kn ? fm(x) : '—', R = new Map(D.sal.map(r => [r.staff_id, r])), z = { base: 0, by_pct: 0, by_orders: 0, bonus: 0, adj: 0, total: 0, paid: 0, sales: 0, n: 0, pct: 0, per_order: 0 };
    const ppl = D.staff.filter(s => s.role !== 'rahbar' && (s.active || +(R.get(s.id) || z).total || +(R.get(s.id) || z).paid)), T = k => sum(ppl, s => (R.get(s.id) || z)[k]);
    return `<div class="vh"><h1>Ish haqi</h1>${monthSel()}</div>${closedNote(m)}
      <section class="kpis"><div class="kpi"><span>Hisoblandi · ${monthName(m)}</span><b>${f(T('total'))}</b></div><div class="kpi"><span>To'landi</span><b>${f(T('paid'))}</b></div><div class="kpi"><span>Qoldiq (to'lanadi)</span><b class="${T('total') - T('paid') > 0.5 ? 'red' : ''}">${f(T('total') - T('paid'))}</b></div></section>
      <div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Oklad</th><th class="n">Savdodan %</th><th class="n">Buyurtmalardan</th><th class="n">Reja bonusi</th><th class="n">Bonus / jarima</th><th class="n">Hisoblandi</th><th class="n">To'landi</th><th class="n">Qoldiq</th></tr></thead><tbody>
      ${ppl.map(s => { const r = R.get(s.id) || z, rest = +r.total - +r.paid; return `<tr><td><b>${esc(s.name)}</b><br><small class="mut">${esc(RL[s.role])}${!ruleOf(s.id) ? ' · qoida yo\'q' : ruleOf(s.id).basis && ruleOf(s.id).basis !== s.role ? ` · <span class="red">qoida «${esc(RL[ruleOf(s.id).basis] || 'boshqa')}» uchun yozilgan: yangi qoida kiriting</span>` : ''}</small>
          <div class="tools" style="margin-top:6px;flex-wrap:nowrap">${isClosed(m) ? '' : `<button class="btn sm" data-a="salRule" data-id="${esc(s.id)}">Qoida</button><button class="btn sm" data-a="salAdj" data-id="${esc(s.id)}" title="Bonus yoki jarima">±</button>`}<button class="btn sm pri" data-a="salPay" data-id="${esc(s.id)}">To'lash</button></div></td><td class="n">${f(r.base)}</td>
        <td class="n">${f(r.by_pct)}${+r.pct ? `<br><small class="mut">${+r.pct}% × ${f(r.sales)}</small>` : ''}</td><td class="n">${f(r.by_orders)}${+r.per_order ? `<br><small class="mut">${r.n} × ${f(r.per_order)}</small>` : ''}</td><td class="n">${f(r.bonus)}</td><td class="n ${+r.adj < 0 ? 'red' : ''}">${f(r.adj)}</td>
        <td class="n"><b>${f(r.total)}</b></td><td class="n">${f(r.paid)}</td><td class="n"><b class="${rest > 0.5 ? 'red' : ''}">${f(rest)}</b></td>
        </tr>`; }).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${f(T('base'))}</td><td class="n">${f(T('by_pct'))}</td><td class="n">${f(T('by_orders'))}</td><td class="n">${f(T('bonus'))}</td><td class="n">${f(T('adj'))}</td><td class="n">${f(T('total'))}</td><td class="n">${f(T('paid'))}</td><td class="n">${f(T('total') - T('paid'))}</td></tr></tfoot></table></div>
      <p class="mut" style="font-size:13px">Savdodan %: agentga o'z sof savdosidan (qaytarishlar ayirilgan), dostavshikka o'zi yetkazgan buyurtmalar summasidan. Reja bonusi: agent oylik rejasini bajarsa. Qoida o'zgarsa, shu oydan boshlab qo'llanadi; oldingi oylar o'z qoidasi bilan qoladi. «To'lash» xarajat bo'lib kassadan chiqadi va «Foyda»da «Ish haqi» qatoriga tushadi.</p>
      ${D.sadj.length ? `<section class="sec"><h2>Bonus va jarimalar · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Xodim</th><th>Sabab</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.sadj.map(a => `<tr><td>${esc(sName(a.staff_id))}</td><td>${esc(a.note)}</td><td class="n ${+a.amount < 0 ? 'red' : 'grn'}">${+a.amount > 0 ? '+' : ''}${f(a.amount)}</td><td>${isClosed(m) ? '' : delBtn('salAdjDel', a.id)}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  },
};
function salRuleSheet(sid) {
  if (!ready(() => salRuleSheet(sid), ['sal'])) return;   // without the rules the fixed salary would be shown (and written) as nought
  const s = M.staff.get(sid), r = ruleOf(sid) || { base: 0, pct: 0, per_order: 0, plan_bonus: 0 }, v = x => +x ? fmi(x) : '';
  openSheet(`${shHead(`Ish haqi qoidasi: ${s.name}`)}<div class="sh-b">
    <p class="mut" style="margin:0">${monthName(S.month)}dan boshlab qo'llanadi${ruleOf(sid) && ruleOf(sid).month !== S.month ? ` (hozirgi qoida ${monthName(ruleOf(sid).month)}dan)` : ''}. Kerak bo'lmagan qatorni bo'sh qoldiring.</p>
    <label class="fld"><span>Oklad (har oy), so'm</span><input id="sr_b" inputmode="numeric" value="${v(r.base)}"></label>
    <div class="row2"><label class="fld"><span>${s.role === 'driver' ? 'Yetkazgan summasidan' : s.role === 'agent' ? 'Sof savdosidan' : 'Savdodan'}, %</span><input id="sr_p" inputmode="decimal" value="${+r.pct ? +r.pct : ''}" placeholder="masalan 1.5"></label>
    <label class="fld"><span>Har yetkazilgan buyurtma uchun, so'm</span><input id="sr_o" inputmode="numeric" value="${v(r.per_order)}"></label></div>
    ${s.role === 'agent' ? `<label class="fld"><span>Oylik reja bajarilsa bonus, so'm</span><input id="sr_bn" inputmode="numeric" value="${v(r.plan_bonus)}"></label>` : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salRuleSave" data-id="${esc(sid)}">Saqlash</button></div>`);
}
async function salRuleSave(sid, btn) {
  const g = (id, f = amt) => { const v = $(id)?.value.trim(); return v ? f(v) : 0; };
  const row = { staff_id: sid, month: S.month, base: g('#sr_b'), pct: g('#sr_p'), per_order: g('#sr_o'), plan_bonus: g('#sr_bn'), updated_at: new Date().toISOString() };
  if (![row.base, row.pct, row.per_order, row.plan_bonus].every(x => x >= 0)) return toast("Raqamlarni to'g'ri yozing", 1);
  if (row.pct > 100) return toast('Foiz 100 dan oshmasin', 1);
  await busy(btn, async () => { await q(sb.from('salary_rules').upsert(row, { onConflict: 'staff_id,month' })); closeSheet(); toast('Saqlandi'); await saved('sal'); render(); });
}
function salAdjSheet(sid) {
  if (!ready(() => salAdjSheet(sid), ['sal'])) return;
  openSheet(`${shHead(`Bonus yoki jarima: ${sName(sid)}`)}<div class="sh-b"><p class="mut" style="margin:0">${monthName(S.month)} ish haqiga qo'shiladi (jarima ayiriladi).</p>
    <div class="row2"><label class="fld"><span>Turi</span><select id="sa_k">${opts([['1', 'Bonus (+)'], ['-1', 'Jarima (−)']], '1')}</select></label>
    <label class="fld"><span>Summa, so'm</span><input id="sa_a" inputmode="numeric"></label></div><label class="fld"><span>Sabab</span><input id="sa_n"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salAdjSave" data-id="${esc(sid)}">Saqlash</button></div>`);
}
async function salAdjSave(sid, btn) {
  const v = amt($('#sa_a').value), a = v * +$('#sa_k').value, note = $('#sa_n').value.trim(); if (!(v > 0)) return toast('Summani yozing', 1); if (!note) return toast('Sababini yozing', 1);
  await busy(btn, async () => { await addRow('salary_adj', { staff_id: sid, month: S.month, amount: a, note }); closeSheet(); toast('Saqlandi'); await saved('sal'); render(); });
}
function salPaySheet(sid) {
  if (!ready(() => salPaySheet(sid), ['sal'], ['boxes'])) return;
  const r = D.sal.find(x => x.staff_id === sid), rest = r ? +r.total - +r.paid : 0;
  openSheet(`${shHead(`Ish haqi to'lash: ${sName(sid)}`)}<div class="sh-b"><p class="mut" style="margin:0">${monthName(S.month)} uchun · hisoblangan ${fm(r?.total || 0)}, to'langan ${fm(r?.paid || 0)} so'm</p>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="spy_a" inputmode="numeric" value="${rest > 0.5 ? fmi(rest) : ''}"></label><label class="fld"><span>Sana</span><input type="date" id="spy_d" value="${today()}"></label></div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="spy_box">${boxOpts('', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="spy_n" placeholder="Masalan: avans"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salPaySave" data-id="${esc(sid)}">To'lash</button></div>`);
}
async function salPaySave(sid, btn) {
  const a = amt($('#spy_a').value); if (!(a > 0)) return toast('Summani kiriting', 1);
  const cat = D.ecats.find(c => /ish haqi/i.test(c.name))?.name || 'Ish haqi';
  await busy(btn, async () => { await addRow('expenses', { category: cat, amount: a, date: $('#spy_d').value || today(), staff_id: sid, salary_month: S.month, note: $('#spy_n').value.trim() || `${sName(sid)}: ${monthName(S.month)} ish haqi`, ...(D.boxes.length ? { cashbox_id: $('#spy_box').value || null } : {}) });
    closeSheet(); toast(`To'landi: ${sName(sid)}, ${fm(a)} so'm`); await saved('sal', 'exps', 'boxrep', 'rep'); render(); });
}

/* ---------- shops in Telegram ---------- */
// a note to the shop's Telegram (delivered, money taken, its message turned into an order); only if someone of the shop is linked
// the server knows who is linked right now (a shop may link after this page was opened), so every event is passed on
const notifyShop = (kind, id) => { if (HAS.shop && id && D.settings.tg_bot) fn('telegram', { action: 'notify', kind, id }).catch(e => console.warn('notify', e)); };
const myShop = c => !!c && (isBoss() || (S.role === 'agent' && (c.agent_id === S.me.id || c.agent2_id === S.me.id)));
// what shops wrote to the bot and is not yet taken care of (the office: all; an agent: their shops)
function reqsHtml() {
  const l = HAS.shop ? D.reqs.filter(r => r.status === 'new') : [];
  if (!l.length) return '';
  return `<section class="sec"><h2>Telegram'dan do'kon xabarlari (${l.length})</h2>
    ${l.map(r => { const c = M.clients.get(r.client_id); return `<div class="prow" style="grid-template-columns:1fr auto;align-items:start">
      <div><b>${esc(c?.name || "Do'kon")}</b> <small class="mut">${tm(r.created_at)}${r.who ? ' · ' + esc(r.who) : ''}${isBoss() && c?.agent_id ? ' · agent ' + esc(sName(c.agent_id)) : ''}</small><br>${esc(r.text)}</div>
      <div class="tools" style="flex-wrap:nowrap"><button class="btn sm pri" data-a="rqOrder" data-id="${esc(r.id)}">Buyurtma yozish</button><button class="btn sm" data-a="rqClose" data-id="${esc(r.id)}">Yopish</button></div></div>`; }).join('')}
    <p class="mut" style="font-size:13px">«Buyurtma yozish»: buyurtma saqlangach, do'konga Telegram'da «Buyurtmangiz yozildi» xabari boradi. «Yopish»: buyurtmasiz yopiladi.</p></section>`;
}
function tgShopSheet(cid) {
  const c = M.clients.get(cid), l = D.shopTg.get(cid) || [], bot = D.settings.tg_bot; if (!c) return;
  openSheet(`${shHead('Telegram: ' + c.name)}<div class="sh-b">
    <p class="mut" style="margin:0">Do'kon egasi yoki sotuvchisi botga ulansa: qarzini, so'nggi buyurtmalarini, oy bo'yicha solishtirmani va narxlarni o'zi ko'radi; mol yetkazilganda va to'lov qabul qilinganda xabar oladi; buyurtmani botga yozib yuboradi (u sizga «Buyurtmalar»da chiqadi).</p>
    ${bot ? '' : `<p class="note">Avval rahbar Sozlamalarda Telegram botni ulashi kerak.</p>`}
    <div id="tg_code"></div>
    <h3 style="margin:14px 0 6px">Ulanganlar</h3>${l.length ? l.map(r => `<div class="prow" style="grid-template-columns:1fr auto"><div><b>${esc(r.name || 'Ismsiz')}</b><br><small class="mut">Ulangan: ${tm(r.linked_at)}</small></div><button class="btn sm danger" data-a="tgsDel" data-id="${esc(String(r.tg_user_id))}">Uzish</button></div>`).join('') : '<p class="empty" style="margin:0">Hali hech kim ulanmagan</p>'}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button>${bot ? `<button class="btn pri" data-a="tgsCode" data-id="${esc(cid)}">Ulash kodini olish</button>` : ''}</div>`);
  S.tgs = { cid, text: '' };
}

/* ---------- promotions, free goods, permissions (stage 10) ---------- */
const ZERO = '00000000-0000-0000-0000-000000000000';
const pctS = v => String(+(+v || 0).toFixed(2));
const promoLive = (pm, d = today()) => !!pm.active && (!pm.d1 || d >= pm.d1) && (!pm.d2 || d <= pm.d2);
// the promotions an order is worked out from (as the server's promo_snap): a saved order keeps those of the day it was taken,
// plus any given later outside their conditions; a new order takes today's
function promoPool(o, forced = []) {
  if (!o) return D.promos.filter(p => promoLive(p));
  const snap = o.promo_snap || [], has = new Set(snap.map(p => p.id));
  return [...snap, ...D.promos.filter(p => forced.includes(p.id) && !has.has(p.id))];
}
// a promotion is for this shop (forced: given by a permission, its price type and shop category do not matter)
function promoOk(pm, c, f) {
  if (f) return true;
  const pt = ptOf(c)?.id || ZERO, pts = pm.price_types || [], cats = pm.categories || [];
  return (!pts.length || pts.includes(pt)) && (!cats.length || (!!c?.category_id && cats.includes(c.category_id)));
}
// the same rule as the server's order_promo_apply: a line's price (the best percent or the permitted one, never both)
// and its free goods; lines: [{pid, qty, base, bonus}]
function promoCalc(cid, pool, lines, { disc = 0, forced = [], bm = false } = {}) {
  // the price after a percent, rounded half up to tiyins as Postgres does (base × (100 − p) is exact in decimals)
  const c = M.clients.get(cid), out = new Map(), got = [], disc2 = (b, p) => Math.round(+(b * (100 - p)).toFixed(6)) / 100;
  for (const l of lines) {
    let best = 0, bp = null;
    for (const pm of pool) if (pm.kind === 'pct' && (!(pm.products || []).length || pm.products.includes(l.pid))) {
      const f = forced.includes(pm.id);
      if (promoOk(pm, c, f) && +pm.pct > best && (f || ((pm.min_price == null || l.base >= +pm.min_price) && (pm.min_qty == null || l.qty >= +pm.min_qty)))) { best = +pm.pct; bp = pm; }
    }
    const price = disc2(l.base, Math.max(best, disc));
    out.set(l.pid, { price, bonus: bm ? l.bonus || 0 : 0 });
    if (best > 0 && best >= disc && l.qty > 0) got.push({ pm: bp, pid: l.pid, q: 0, a: l.qty * (l.base - price) });
  }
  if (bm) return { out, got };
  const add = (pm, pid, g) => { if (!out.has(pid)) out.set(pid, { price: priceOf(pid, cid), bonus: 0 }); out.get(pid).bonus += g; got.push({ pm, pid, q: g, a: 0 }); };
  for (const pm of [...pool].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || (a.id < b.id ? -1 : 1))) {
    if (pm.kind === 'pct') continue;
    const f = forced.includes(pm.id); if (!promoOk(pm, c, f)) continue;
    const cap = g => pm.max_gift != null ? Math.min(g, +pm.max_gift) : g, okP = l => f || pm.min_price == null || l.base >= +pm.min_price;
    if (pm.kind === 'each') { // the limit is per order: counted over its lines, in the server's order (by product id)
      let gt = 0;
      for (const l of [...lines].sort((a, b) => a.pid < b.pid ? -1 : 1)) if ((pm.products || []).includes(l.pid) && l.qty > 0 && okP(l)) {
        const g0 = Math.floor(l.qty / +pm.step) * +pm.gift_qty, g = pm.max_gift != null ? Math.min(g0, +pm.max_gift - gt) : g0;
        if (g > 0) { gt += g; add(pm, l.pid, g); }
      }
    }
    else if (pm.gift_product) {
      const qv = pm.kind === 'set' ? sum(lines.filter(l => (pm.products || []).includes(l.pid) && okP(l)), l => l.qty)
        : sum(lines.filter(l => !(pm.products || []).length || pm.products.includes(l.pid)), l => l.qty * (out.get(l.pid)?.price ?? l.base));
      const g = cap(Math.floor(qv / +pm.step) * +pm.gift_qty); if (g > 0) add(pm, pm.gift_product, g);
    }
  }
  return { out, got };
}
// what the free goods and discounts on screen are worked out from: the order being delivered, or the order editor's choices
function promoCtx() {
  if (!HAS.promo) return null;
  if (S.dl && $('#ph_cam')) {
    const o = S.dl.o; if (!o || !itemsOf(o).some(i => i.base_price != null)) return null; // an order from before promotions stays as it was
    return { cid: o.client_id, pool: o.promo_snap || [], disc: +o.disc_pct || 0, forced: o.promos_forced || [], bm: !!o.bonus_manual, dl: true,
      base: new Map(itemsOf(o).map(i => [i.product_id, +(i.base_price ?? i.price)])), bon: new Map(itemsOf(o).map(i => [i.product_id, +i.bonus || 0])),
      rev: new Map(itemsOf(o).filter(i => i.price_kind === 'optom' && i.reg_price != null && i.opt_min != null).map(i => [i.product_id, [+i.opt_min, +i.reg_price]])) };
  }
  if (!S.od || S.od.ret || S.od.ro || !$('#o_promo')) return null;
  const forced = $$('.o_pf', sbox).filter(x => x.checked).map(x => x.value);
  return { cid: S.od.client_id || S.od.pcid, pool: promoPool(S.od.o, forced), disc: num($('#o_disc')?.value), forced, bm: !!$('#o_bm')?.checked };
}
const gotText = got => { const m = new Map(); for (const g of got) { const k = (g.pm?.id || '') + '|' + g.pid, x = m.get(k) || { ...g, q: 0, a: 0 }; x.q += g.q; x.a += g.a; m.set(k, x); }
  return [...m.values()].map(g => `${esc(g.pm?.name || 'Bonus')}: ${g.q ? `+${fm(g.q)} × ${esc(pShort(g.pid))}` : `−${fm(g.a)} so'm`}`).join(' · '); };
function promoShow(pc) {
  const pv = r => { const pi = $('.pr', r); return amt0(pi?.dataset.v ?? pi?.value) || 0; }; // data-v: the exact price behind a rounded one
  // delivering: a wholesale line below the threshold it reached goes back to the price it had without it (as the server does)
  const lines = $$('.it', sbox).map(r => { const pid = r.dataset.p, qty = num($('.q', r).value), rv = pc.dl ? pc.rev?.get(pid) : null, back = !!rv && qty < rv[0];
    return { pid, r, qty, rv, back, base: pc.dl ? (back ? rv[1] : pc.base.get(pid) ?? pv(r)) : pv(r), bonus: pc.dl ? pc.bon.get(pid) || 0 : num($('.bq', r)?.value) }; });
  const res = promoCalc(pc.cid, pc.pool, lines, pc); let t = 0;
  for (const l of lines) {
    const x = res.out.get(l.pid), b = x.bonus, pr = x.price;
    l.r.classList.toggle('has', l.qty !== 0 || b > 0);
    const bn = $('.bn', l.r); if (bn) bn.innerHTML = [b > 0 ? `<b>+${fm(b)} bonus</b>` : '', l.qty > 0 && pr < l.base - 0.004 ? `${pctS((1 - pr / l.base) * 100)}% chegirma: ${fm(pr)} so'm` : '',
      l.back ? `<span class="red">${fm(l.rv[0])} ${esc(M.products.get(l.pid)?.unit || 'dona')}dan kam: optom emas, ${fm(l.rv[1])} so'm</span>` : l.rv ? 'Optom narx' : ''].filter(Boolean).join(' · ');
    if (pc.dl) { const pi = $('.pr', l.r); if (pi) { pi.value = fmi(pr); if (pr % 1) pi.dataset.v = pr; else pi.removeAttribute('data-v'); } }
    t += l.qty * pr;
  }
  const hs = pc.dl || pc.bm ? [] : promoHints(pc.cid, pc.pool, lines, pc.forced, res);
  const box = $('#o_promo'); if (box) box.innerHTML = (pc.bm ? "<b>Bonus qo'lda yozilgan:</b> aksiyalar hisoblanmaydi" : res.got.length ? `<b>Aksiya:</b> ${gotText(res.got)}` : '')
    + (hs.length ? `<div class="phint">Maslahat: ${hs.map(esc).join(' · ')}</div>` : '');
  return t;
}
// a little more for the next free goods (or discount): what the agent can offer the shop
function promoHints(cid, pool, lines, forced, res) {
  const c = M.clients.get(cid), out = [], near = (have, step) => { if (!(have > 0) || !(step > 0)) return null; const r = step - have % step; return r > 0 && r < step && r <= Math.max(2, step * 0.3) ? r : null; };
  for (const pm of pool) {
    const f = forced.includes(pm.id); if (!promoOk(pm, c, f)) continue;
    const okP = l => f || pm.min_price == null || l.base >= +pm.min_price, mine = l => !(pm.products || []).length || pm.products.includes(l.pid);
    const room = pm.max_gift != null ? +pm.max_gift - sum(res.got.filter(g => g.pm?.id === pm.id), g => g.q) : Infinity, gq = Math.min(+pm.gift_qty || 0, room);
    if (pm.kind !== 'pct' && !(gq > 0)) continue;
    if (pm.kind === 'each') { for (const l of lines) if ((pm.products || []).includes(l.pid) && okP(l)) { const r = near(l.qty, +pm.step); if (r) out.push(`yana ${fm(r)} ta ${pShort(l.pid)} — +${fm(gq)} bonus`); } }
    else if (pm.kind === 'set') { const ls = lines.filter(l => (pm.products || []).includes(l.pid) && okP(l) && l.qty > 0), r = near(sum(ls, l => l.qty), +pm.step); if (r) out.push(`yana ${fm(r)} ta (${ls.map(l => pShort(l.pid)).join(', ')}) — +${fm(gq)} × ${pShort(pm.gift_product)}`); }
    else if (pm.kind === 'sum') { const r = near(sum(lines.filter(mine), l => l.qty * (res.out.get(l.pid)?.price ?? l.base)), +pm.step); if (r) out.push(`yana ${fm(Math.ceil(r))} so'mlik mol — +${fm(gq)} × ${pShort(pm.gift_product)}`); }
    else if (pm.min_qty != null && !f) for (const l of lines) if (mine(l) && okP(l) && l.qty > 0 && l.qty < +pm.min_qty && l.qty >= +pm.min_qty * 0.7
      && (1 - (res.out.get(l.pid)?.price ?? l.base) / (l.base || 1)) * 100 < +pm.pct - 0.001) out.push(`yana ${fm(+pm.min_qty - l.qty)} ta ${pShort(l.pid)} — ${pctS(pm.pct)}% chegirma`);
  }
  return [...new Set(out)].slice(0, 3);
}
// a saved order: what each line got
const savedNotes = o => new Map(itemsOf(o).map(i => [i.product_id, [+i.bonus ? `<b>+${fm(i.bonus)} bonus</b>` : '',
  i.base_price != null && +i.qty && +i.price < +i.base_price - 0.004 ? `${pctS((1 - i.price / i.base_price) * 100)}% chegirma (${fm(i.base_price)} o'rniga)` : '',
  i.price_kind === 'optom' ? 'Optom narx' : i.opt_min != null && i.price_kind ? `Optom emas: ${fm(i.opt_min)} ${esc(M.products.get(i.product_id)?.unit || 'dona')}dan kam olindi` : ''].filter(Boolean).join(' · ')]));
function savedPromo(o) {
  if (!o?.manual) return '';
  const g = D.grants.find(x => x.id === o.grant_id), what = [+o.disc_pct ? `${pctS(o.disc_pct)}% chegirma` : '', ...(o.promos_forced || []).map(id => `«${D.promos.find(p => p.id === id)?.name || 'aksiya'}» shartsiz`), o.bonus_manual ? "bonus qo'lda" : ''].filter(Boolean).join(', ');
  return `<b>Ruxsat bilan:</b> ${esc(what)}${o.manual_note ? ` · Sababi: ${esc(o.manual_note)}` : ''}${g ? ` · Ruxsat bergan: ${esc(sName(g.created_by))}` : ''}`;
}
// the order editor's choices beyond the promotions: the office's own, or an agent's permissions
function promoCtl(o) {
  const boss = isBoss(), td = today();
  const mine = S.role === 'agent' ? D.grants.filter(g => g.staff_id === S.me.id && g.active && g.d1 <= td && g.d2 >= td) : [];
  const maxP = Math.max(0, ...mine.filter(g => g.kind === 'pct').map(g => +g.max_pct)), gpr = mine.filter(g => g.kind === 'promo');
  const live = D.promos.filter(p => promoLive(p, td) || (o?.promos_forced || []).includes(p.id));
  const canF = boss ? live : live.filter(p => gpr.some(g => !g.promo_id || g.promo_id === p.id));
  if (!boss && !maxP && !canF.length) return '';
  const forced = o?.promos_forced || [];
  return `<details class="pctl"${o?.manual ? ' open' : ''}><summary>${boss ? 'Chegirma va bonus (aksiyadan tashqari)' : 'Ruxsat bilan chegirma yoki aksiya'}</summary>
    ${boss || maxP ? `<label class="fld"><span>Chegirma, %${boss ? '' : ` (ruxsatingiz: ${pctS(maxP)}% gacha)`}</span><input id="o_disc" inputmode="decimal" value="${+o?.disc_pct ? pctS(o.disc_pct) : ''}" placeholder="0"></label>` : ''}
    ${canF.length ? `<div class="fld"><span>Shartlari to'g'ri kelmasa ham berish</span>${canF.map(p => `<label class="chk"><input type="checkbox" class="o_pf" value="${esc(p.id)}"${forced.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` : ''}
    ${boss ? `<label class="chk"><input type="checkbox" id="o_bm"${o?.bonus_manual ? ' checked' : ''}> Bonusni qo'lda yozish (aksiyalar hisoblanmaydi)</label>
      <label class="fld"><span>Sababi (chegirma yoki bonus berilsa majburiy)</span><textarea id="o_mn" rows="2" placeholder="Nega berildi">${esc(o?.manual_note || '')}</textarea></label>`
      : `<p class="mut" style="margin:0;font-size:13px">Ruxsat: ${esc(mine.map(g => `${g.kind === 'pct' ? pctS(g.max_pct) + '% gacha' : g.promo_id ? '«' + (D.promos.find(p => p.id === g.promo_id)?.name || 'aksiya') + '»' : 'istalgan aksiya'}, ${dFull(g.d2)} gacha${g.clients ? `, ${g.clients.length} ta do'konga` : ''} — ${g.note}`).join('; '))}. Bunday buyurtma «Ruxsat bilan» deb belgilanadi va ofis ko'radi.</p>`}</details>`;
}
function promoForm() {
  if (!HAS.promo || !S.od || S.od.ro || !$('#o_promo')) return null;
  return { disc_pct: num($('#o_disc')?.value), promos: $$('.o_pf', sbox).filter(x => x.checked).map(x => x.value), bonus_manual: !!$('#o_bm')?.checked, manual_note: $('#o_mn')?.value.trim() || '' };
}
// an order that is not loaded (an older one from a report) is read first
async function ordOpen(id) {
  if (!D.orders.some(o => o.id === id)) { const o = await q(sb.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle()); if (!o) return toast('Buyurtma topilmadi', 1); D.orders.push(o); }
  orderSheet(id);
}

const PMK = [['each', "Har N taga M bonus (o'sha mahsulotdan)"], ['set', 'N ta shu mahsulotlarga M ta boshqa mahsulot'], ['sum', "Buyurtma summasiga bonus mahsulot"], ['pct', 'Foiz chegirma']];
const pmDesc = p => p.kind === 'each' ? `har ${fm(p.step)} taga ${fm(p.gift_qty)} bonus` : p.kind === 'set' ? `${fm(p.step)} taga ${fm(p.gift_qty)} × ${pShort(p.gift_product)}`
  : p.kind === 'sum' ? `har ${fm(p.step)} so'mga ${fm(p.gift_qty)} × ${pShort(p.gift_product)}` : `${pctS(p.pct)}% chegirma${p.min_qty != null ? `, ${fm(p.min_qty)} tadan` : ''}`;
const ptName = id => id === ZERO ? 'asosiy narx' : D.ptypes.find(t => t.id === id)?.name || '?';
const pmCond = p => [p.min_price != null && `narxi ${fm(p.min_price)} so'mdan`, (p.price_types || []).length && 'narx turi: ' + p.price_types.map(ptName).join(', '),
  (p.categories || []).length && 'toifa: ' + p.categories.map(id => D.cats.find(c => c.id === id)?.name || '?').join(', '), p.max_gift != null && `ko'pi bilan ${fm(p.max_gift)} bonus`].filter(Boolean).join('; ') || 'shartsiz';
const pmState = p => !p.active ? ['bad', "To'xtatilgan"] : p.d2 && p.d2 < today() ? ['bad', "Muddati o'tgan"] : p.d1 && p.d1 > today() ? ['warn', 'Boshlanmagan'] : ['ok', 'Faol'];
const grLive = g => {
  if (!g || !g.active || g.d1 > today() || g.d2 < today()) return false;
  if (!g.parent_id) return true;
  const p = D.grants.find(x => x.id === g.parent_id), sv = p && M.staff.get(p.staff_id), a = M.staff.get(g.staff_id);
  if (!p) return true; // not ours to see: the server decides
  return grLive(p) && !!sv?.active && sv.role === 'supervisor' && a?.supervisor_id === p.staff_id && p.kind === g.kind
    && (g.kind !== 'pct' || +g.max_pct <= +p.max_pct) && (g.kind !== 'promo' || !p.promo_id || p.promo_id === g.promo_id)
    && (!p.clients || (!!g.clients && g.clients.every(c => p.clients.includes(c))));
};
const grState = g => !g.active ? ['bad', "To'xtatilgan"] : g.d2 < today() ? ['bad', 'Muddati tugagan'] : grLive(g) ? ['ok', 'Amalda'] : ['warn', 'Supervayzer ruxsati tugagan'];
const grWhat = g => g.kind === 'pct' ? `${pctS(g.max_pct)}% gacha chegirma` : g.promo_id ? `«${D.promos.find(p => p.id === g.promo_id)?.name || 'aksiya'}» shartsiz` : 'istalgan aksiya shartsiz';
S.f.pr = { tab: 'promo', d1: today().slice(0, 8) + '01', d2: today() };
// what the promotions and permissions gave this month (the office's), read now and then
function prmLoad() {
  if (!isBoss() || !HAS.promo) return null;
  const k = today().slice(0, 8) + '01|' + today();
  if (!S.prm || S.prm.k !== k || Date.now() - S.prm.at > 5 * 60e3) {
    const st = S.prm = { k, at: Date.now(), data: S.prm?.k === k ? S.prm.data : null }, [d1, d2] = k.split('|');
    q(sb.rpc('promo_report', { d1, d2 })).then(d => { st.data = d; if (S.prm === st && S.view === 'aksiya' && sheet.hidden) render(); }, () => {});
  }
  return S.prm.data;
}
// what to look out for on a promotion that is on now
function pmWarn(p) {
  const w = []; if (!promoLive(p)) return w;
  if (p.d2) { const n = Math.round((new Date(p.d2) - new Date(today())) / 864e5); if (n <= 3) w.push(n ? `${n} kundan keyin tugaydi` : 'bugun tugaydi'); }
  if (p.kind !== 'sum' && p.min_price == null && !(p.price_types || []).length) w.push("optom narxdagi do'konlarga ham beriladi");
  if (p.kind !== 'pct' && (p.products || []).length) { const o = D.promos.filter(x => x.id !== p.id && x.kind !== 'pct' && promoLive(x) && (x.products || []).some(y => p.products.includes(y)));
    if (o.length) w.push(`bir mahsulotda «${o.map(x => x.name).join('», «')}» bilan birga beriladi`); }
  return w;
}
const pmUse = x => x ? `${fm(x.n)} buyurtma${+x.q ? ` · ${fm(x.q)} dona bonus` : ''} · ${fm(+x.c + +x.a)} so'm` : '—';
const daysTo = d => Math.round((new Date(d) - new Date(today())) / 864e5);
VIEWS.aksiya = {
  html() {
    const f = S.f.pr, boss = isBoss(), sv = S.role === 'supervisor', tabs = [['promo', 'Aksiyalar'], ['grant', boss || sv ? 'Ruxsatlar' : 'Ruxsatlarim'], ...(boss ? [['manual', 'Ruxsat bilan buyurtmalar']] : [])];
    if (!tabs.some(([k]) => k === f.tab)) f.tab = sv ? 'grant' : 'promo';
    let body = '';
    if (f.tab === 'promo') {
      const u = boss ? prmLoad() : null, um = new Map((u?.promo || []).map(x => [x.id, x])), live = D.promos.filter(p => promoLive(p)), dsc = u ? Math.max(+u.disc || 0, sum(u.promo, x => +x.a)) : 0, cost = sum(u?.promo || [], x => +x.c) + dsc;
      let ord = [...D.promos].sort((a, b) => promoLive(b) - promoLive(a) || String(b.created_at).localeCompare(String(a.created_at)));
      // the agent: the promotions on now and those coming, not the stopped or ended ones
      if (!boss && !sv) ord = ord.filter(p => p.active && (!p.d2 || p.d2 >= today()));
      body = `${boss ? '<p class="mut" style="margin-top:0;font-size:14px">Aksiyalar buyurtmada o\'zi hisoblanadi: agent va ofis bonusni ko\'rib turadi, dostavshik kam topshirsa qayta hisoblanadi. Arzon (optom) narxdagi do\'konlarni chiqarish uchun «narxi kamida» yoki narx turini belgilang.</p>'
        : '<p class="mut" style="margin-top:0;font-size:14px">Aksiya buyurtmada o\'zi hisoblanadi: shartiga mos kelsa, bonus buyurtma oynasida ko\'rinadi. Batafsil — aksiyani bosing.</p>'}
      ${boss ? `<p class="sumline"><span>Hozir amalda: <b>${live.length}</b> ta</span>${u ? `<span>Shu oy bonus: <b>${fm(sum(u.promo, x => +x.q))}</b> dona</span><span>Chegirma: <b>${fm(dsc)}</b></span><span>Aksiya xarajati: <b>${fm(cost)}</b>${S.month === today().slice(0, 7) && +D.rep?.sales ? ` (savdoning ${pc1(cost / D.rep.sales)})` : ''}</span>` : ''}</p>` : ''}
      ${ord.length ? `<table class="stack"><thead><tr><th>Aksiya</th><th>Nima beriladi</th><th>Mahsulotlar</th><th>Shartlar</th><th>Muddati</th><th>Holat</th>${boss ? '<th>Shu oy</th>' : ''}</tr></thead><tbody>
      ${ord.map(p => { const st = pmState(p), w = boss ? pmWarn(p) : pmWarn(p).filter(x => /tugaydi/.test(x)); return `<tr class="click${p.active ? '' : ' stale'}" data-a="pmOpen" data-id="${esc(p.id)}"><td><b>${esc(p.name)}</b>${w.length ? `<br><small class="pmw">Diqqat: ${esc(w.join('; '))}</small>` : ''}</td><td>${esc(pmDesc(p))}</td><td>${esc((p.products || []).map(pShort).join(', ') || 'butun buyurtma')}</td><td>${esc(pmCond(p))}</td><td>${!p.d1 && !p.d2 ? 'Muddatsiz' : `${p.d1 ? dFull(p.d1) : '…'} – ${p.d2 ? dFull(p.d2) : '…'}`}</td><td><span class="bdg ${st[0]}">${st[1]}</span></td>${boss ? `<td>${u ? esc(pmUse(um.get(p.id))) : '…'}</td>` : ''}</tr>`; }).join('')}</tbody></table>`
      : '<p class="empty">Aksiya yo\'q</p>'}
      ${boss ? '<p class="mut" style="font-size:13px">Aksiya savdoni oshirdimi va qarzga qanday ta\'sir qildi — «Hisobotlar → Aksiya samarasi».</p>' : ''}`;
    }
    else if (f.tab === 'grant') {
      const u = boss ? prmLoad() : null, used = new Map(); for (const m of u?.manual || []) if (m.g && m.st !== 'cancelled') used.set(m.g, (used.get(m.g) || 0) + 1);
      const row = g => { const st = grState(g), w = M.staff.get(g.staff_id), dl = daysTo(g.d2); return `<tr class="click${st[0] === 'ok' ? '' : ' stale'}" data-a="grOpen" data-id="${esc(g.id)}"><td><b>${esc(w?.name || '—')}</b> <span class="tag">${esc(RL[w?.role] || '')}</span></td><td>${esc(grWhat(g))}</td><td>${g.clients ? `${g.clients.length} ta do'kon` : 'hammasi'}</td><td>${dFull(g.d1)} – ${dFull(g.d2)}${st[0] === 'ok' && dl <= 3 ? `<br><small class="pmw">${dl ? `${dl} kun qoldi` : 'bugun tugaydi'}</small>` : ''}</td><td>${esc(g.note)}</td><td>${esc(sName(g.created_by))}</td><td><span class="bdg ${st[0]}">${st[1]}</span></td>${boss ? `<td class="n">${u ? fm(used.get(g.id) || 0) : '…'}</td>` : ''}</tr>`; };
      const tbl = l => l.length ? `<table class="stack"><thead><tr><th>Kimga</th><th>Nima</th><th>Do'konlar</th><th>Muddati</th><th>Sababi</th><th>Bergan</th><th>Holat</th>${boss ? '<th class="n">Shu oy ishlatildi</th>' : ''}</tr></thead><tbody>${[...l].sort((a, b) => (grState(b)[0] === 'ok') - (grState(a)[0] === 'ok') || b.d2.localeCompare(a.d2)).map(row).join('')}</tbody></table>` : '<p class="mut">Yo\'q</p>';
      const on = D.grants.filter(g => grState(g)[0] === 'ok'), soon = on.filter(g => daysTo(g.d2) <= 3).length;
      body = !boss && !sv ? `<p class="mut" style="margin-top:0;font-size:14px">Ofis yoki supervayzer sizga bergan ruxsatlar, muddati bilan.</p>${tbl(D.grants)}`
        : `<p class="mut" style="margin-top:0;font-size:14px">Ruxsat oldindan, muddat bilan beriladi: ${boss ? 'ofis supervayzer yoki agentga, supervayzer o\'z agentlariga (o\'z ruxsatidan oshirmay)' : 'siz o\'z agentlaringizga, ofis bergan ruxsatdan oshirmay'}. Sababi majburiy. Berilgan ruxsatni faqat rahbar o'zgartiradi yoki o'chiradi.</p>
        <p class="sumline"><span>Amalda: <b>${on.length}</b> ta</span>${soon ? `<span>3 kun ichida tugaydi: <b class="red">${soon}</b></span>` : ''}${u ? `<span>Shu oy ruxsat bilan buyurtmalar: <b>${fm((u.manual || []).filter(m => m.st !== 'cancelled').length)}</b></span>` : ''}</p>
        ${sv ? `<section class="sec"><h2>Ofis bergan ruxsatlarim</h2>${tbl(D.grants.filter(g => g.staff_id === S.me.id))}</section><section class="sec"><h2>Agentlarimga berilgan</h2>${tbl(D.grants.filter(g => g.staff_id !== S.me.id))}</section>` : tbl(D.grants)}`;
    } else body = prManual();
    return `<div class="vh"><h1>${sv ? 'Ruxsatlar' : boss ? 'Aksiyalar va ruxsatlar' : 'Aksiyalar'}</h1>${boss && f.tab === 'promo' ? '<button class="btn pri" data-a="pmNew">+ Yangi aksiya</button>' : ''}${(boss || sv) && f.tab === 'grant' ? '<button class="btn pri" data-a="grNew">+ Ruxsat berish</button>' : ''}</div>
      <div class="tools"><div class="seg" role="group" aria-label="Bo'lim">${tabs.map(([k, t]) => `<button data-a="prTab" data-id="${k}" class="${f.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>${body}`;
  },
};
// promotions over a period: what each gave, and every order with something given by permission or by the office
function prTables(R) {
  const P = R.promo.map(x => ({ ...x, n: +x.n, q: +x.q, v: +x.v, c: +x.c, a: +x.a, f: +x.f })).sort((a, b) => b.v + b.a - a.v - a.a);
  const pm = id => id ? D.promos.find(p => p.id === id)?.name || "(o'chirilgan aksiya)" : "Qo'lda yozilgan bonus";
  const mn = R.manual.filter(m => m.st !== 'cancelled');
  // a discount given by permission and no percent promotion: the part of all discounts the promotions do not cover
  const dA = sum(P, x => x.a), dG = Math.max(0, (+R.disc || 0) - dA), nG = mn.filter(m => +m.pct > 0 && m.st === 'delivered').length;
  const T1 = ['Aksiya va bonuslar', ['Aksiya', 'Buyurtmalar', 'Bonus soni', "Bonus qiymati (narxda), so'm", "Bonus tannarxi, so'm", "Chegirma, so'm", 'Ruxsat bilan'],
      [...P.map(x => [pm(x.id), x.n, x.q, x.v, x.c, x.a, x.f]), ...(dG > 0.5 ? [['Ruxsat bilan chegirma (aksiyadan tashqari)', nG, 0, 0, 0, dG, nG]] : [])]];
  const cost = sum(P, x => x.c + x.a) + dG, tb = hiOf(P, x => x.c + x.a);
  T1.x = !P.length && dG < 0.5 ? [['', "Bu davrda aksiya yoki bonus berilmagan."]] : [['', `Aksiya xarajati: ${fm(cost)} so'm — bonus tannarxi ${fm(sum(P, x => x.c))}, chegirma ${fm(dA + dG)}${dG > 0.5 ? ` (shundan ruxsat bilan ${fm(dG)})` : ''}; ${fm(sum(P, x => x.q))} dona bepul.`],
    ...(tb && P.length > 1 ? [['', `Eng ko'p xarajat: ${pm(tb.id)} — ${fm(tb.c + tb.a)} so'm (${pc1((tb.c + tb.a) / (cost || 1))}).`]] : []),
    ...(mn.length ? [['warn', `Ruxsat bilan (shartsiz yoki qo'lda) berilgan buyurtmalar: ${mn.length} ta — sababi «Ruxsat bilan berilganlar»da.`]] : []),
    ['', "Aksiya savdo va qarzga qanday ta'sir qilgani — «Aksiya samarasi» bo'limida."]];
  const ag = cntBy(mn, m => m.ag ? sName(m.ag) : 'Ofis');
  const T2x = !mn.length ? [['ok', "Bu davrda ruxsat bilan berilgan buyurtma yo'q."]] : [['', `${mn.length} ta buyurtma, jami ${fm(sum(mn, m => +m.s))} so'm.`], ...(ag[0] ? [['', `Eng ko'p: ${ag[0][0]} — ${ag[0][1]} ta.`]] : [])];
  return [T1,
    Object.assign(['Ruxsat bilan berilganlar', ['Sana', '№', "Do'kon", 'Agent', 'Nima berildi', "Summa, so'm", 'Sababi', 'Ruxsat bergan', 'Holat'],
      R.manual.map(m => Object.assign([dFull(m.d), m.no, cName(m.c), m.ag ? sName(m.ag) : 'Ofis', [+m.pct ? pctS(m.pct) + '% chegirma' : '', ...(m.pf || []).map(id => `«${pm(id)}» shartsiz`), m.bm ? "bonus qo'lda" : ''].filter(Boolean).join(', '),
        +m.s, m.note || '', m.by ? sName(m.by) : '', ST[m.st] || m.st], { id: m.id, a: 'ordOpen' }))], { x: T2x })];
}
function prManual() {
  const f = S.f.pr, k = f.d1 + '|' + f.d2;
  if (!S.prv || S.prv.k !== k) { S.prv = { k, data: null, err: '' }; q(sb.rpc('promo_report', { d1: f.d1, d2: f.d2 })).then(d => { if (S.prv?.k === k) { S.prv.data = d; if (S.view === 'aksiya' && sheet.hidden) render(); } }, e => { if (S.prv?.k === k) { S.prv.err = e.message; if (S.view === 'aksiya') render(); } }); }
  const tools = `<div class="tools"><label class="fld"><span>Dan</span><input type="date" id="pr_d1" value="${esc(f.d1)}"></label><label class="fld"><span>Gacha</span><input type="date" id="pr_d2" value="${esc(f.d2)}"></label></div>`;
  if (S.prv.err) return tools + `<p class="note red">${esc(S.prv.err)}</p>`;
  if (!S.prv.data) return tools + '<p class="mut">Yuklanmoqda…</p>';
  const [, T] = prTables(S.prv.data);
  return tools + `<p class="mut" style="margin-top:0;font-size:14px">Chegirma, shartsiz aksiya yoki qo'lda bonus berilgan buyurtmalar (bekor qilinganlari ham, holati bilan), sababi bilan. Ularni faqat rahbar o'zgartiradi.</p>` + xulBox(T.x)
    + (T[2].length ? `<table class="stack"><thead><tr>${T[1].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${T[2].map(r => `<tr class="click" data-a="ordOpen" data-id="${esc(r.id)}">${r.map((v, i) => `<td${i === 5 ? ' class="n"' : ''}>${i === 5 ? fm(v) : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="empty">Bu davrda yo\'q</p>');
}

function promoSheet(id, copy) {
  const p = id ? D.promos.find(x => x.id === id) : null, ed = isBoss(), dis = ed ? '' : ' disabled', sid = copy ? '' : id, u = p && !copy ? prmLoad() : null;
  if (id && !p) return;
  if (ed && !ready(() => promoSheet(id, copy), ['promo'], ['ref'])) return;
  const kind = p?.kind || 'each', has = (l, v) => (l || []).includes(v);
  const k = (ks, html) => `<div class="pmk" data-k="${ks}">${html}</div>`;
  openSheet(`${shHead(copy ? 'Yangi aksiya (nusxa)' : p ? p.name : 'Yangi aksiya')}<div class="sh-b">
    ${p && !copy && u ? `<p class="sumline" style="margin:0"><span>Shu oy: <b>${esc(pmUse((u.promo || []).find(x => x.id === p.id)))}</b></span></p>` : ''}
    <label class="fld"><span>Nomi</span><input id="pm_name" value="${esc(copy ? `${p.name} (nusxa)` : p?.name || '')}" placeholder="masalan: 10+1 Ake water 0.5L"${dis}></label>
    <div class="row2"><label class="fld"><span>Turi</span><select id="pm_kind"${dis}>${opts(PMK, kind)}</select></label>
      <label class="chk" style="align-self:end"><input type="checkbox" id="pm_act"${p && !copy ? (p.active ? ' checked' : '') : ' checked'}${dis}> Faol</label></div>
    <div class="fld"><span id="pm_pl">Mahsulotlar</span><div class="chks">${D.products.filter(x => x.active || has(p?.products, x.id)).map(x => `<label class="chk"><input type="checkbox" class="pm_p" value="${esc(x.id)}"${has(p?.products, x.id) ? ' checked' : ''}${dis}> ${esc(x.name)}</label>`).join('')}</div></div>
    ${k('each set sum', `<div class="row2"><label class="fld"><span id="pm_sl">Nechta uchun (N)</span><input id="pm_step" inputmode="decimal" value="${p?.step != null ? +p.step : ''}"${dis}></label>
      <label class="fld"><span>Nechta bonus (M)</span><input id="pm_gq" inputmode="decimal" value="${p?.gift_qty != null ? +p.gift_qty : ''}"${dis}></label></div>`)}
    ${k('set sum', `<label class="fld"><span>Bonus mahsulot</span><select id="pm_gp"${dis}>${opts(D.products.filter(x => x.active || x.id === p?.gift_product).map(x => [x.id, x.name]), p?.gift_product || '', 'Tanlang')}</select></label>`)}
    ${k('each set sum', `<label class="fld"><span>Bir buyurtmaga ko'pi bilan bonus (bo'sh — cheksiz)</span><input id="pm_mg" inputmode="decimal" value="${p?.max_gift != null ? +p.max_gift : ''}"${dis}></label>`)}
    ${k('pct', `<div class="row2"><label class="fld"><span>Chegirma, %</span><input id="pm_pct" inputmode="decimal" value="${p?.pct != null ? pctS(p.pct) : ''}"${dis}></label>
      <label class="fld"><span>Qatorda kamida, dona (bo'sh — har qanday)</span><input id="pm_mq" inputmode="decimal" value="${p?.min_qty != null ? +p.min_qty : ''}"${dis}></label></div>`)}
    ${k('each set pct', `<label class="fld"><span>Narxi kamida, so'm (arzonroq — masalan optom — narxda olganlarga berilmaydi)</span><input id="pm_mp" inputmode="numeric" value="${p?.min_price != null ? fmi(p.min_price) : ''}"${dis}></label>`)}
    <div class="fld"><span>Faqat shu narx turlari (hech biri belgilanmasa — hammasi)</span><div class="chks">${[[ZERO, 'Asosiy narx (narx turisiz)'], ...D.ptypes.filter(t => t.active || has(p?.price_types, t.id)).map(t => [t.id, t.name])].map(([v, t]) => `<label class="chk"><input type="checkbox" class="pm_pt" value="${esc(v)}"${has(p?.price_types, v) ? ' checked' : ''}${dis}> ${esc(t)}</label>`).join('')}</div></div>
    ${D.cats.length ? `<div class="fld"><span>Faqat shu do'kon toifalari (hech biri — hammasi)</span><div class="chks">${D.cats.map(c => `<label class="chk"><input type="checkbox" class="pm_cat" value="${esc(c.id)}"${has(p?.categories, c.id) ? ' checked' : ''}${dis}> ${esc(c.name)}</label>`).join('')}</div></div>` : ''}
    <div class="row2"><label class="fld"><span>Boshlanishi (bo'sh — hozirdan)</span><input type="date" id="pm_d1" value="${esc(copy ? '' : p?.d1 || '')}"${dis}></label><label class="fld"><span>Tugashi (bo'sh — muddatsiz)</span><input type="date" id="pm_d2" value="${esc(copy ? '' : p?.d2 || '')}"${dis}></label></div>
    <div class="note" id="pm_ex" aria-live="polite"></div>
    <label class="fld"><span>Izoh</span><textarea id="pm_note" rows="2"${dis}>${esc(p?.note || '')}</textarea></label>
    ${p && !copy ? `<p class="mut" style="font-size:13px;margin:0">Yozildi: ${tm(p.created_at)}${p.created_by ? ' · ' + esc(sName(p.created_by)) : ''}${p.updated_at ? `<br>O'zgartirildi: ${tm(p.updated_at)}${p.updated_by ? ' · ' + esc(sName(p.updated_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot"></span>${p && !copy && S.role === 'rahbar' ? `<button class="btn danger" data-a="pmDel" data-id="${esc(p.id)}">O'chirish</button>` : ''}${p && !copy && ed ? `<button class="btn" data-a="pmCopy" data-id="${esc(p.id)}" title="Shu aksiyadan yangisini yasash">Nusxa olish</button>` : ''}<button class="btn" data-a="close">${ed ? 'Bekor' : 'Yopish'}</button>${ed ? `<button class="btn pri" data-a="pmSave" data-id="${esc(sid || '')}">Saqlash</button>` : ''}</div>`);
  pmKind();
}
function pmKind() {
  const k = $('#pm_kind')?.value; if (!k) return;
  for (const el of $$('.pmk', sbox)) el.hidden = !el.dataset.k.split(' ').includes(k);
  $('#pm_sl').textContent = k === 'sum' ? "Har qancha so'mga (S)" : 'Nechta uchun (N)';
  $('#pm_pl').textContent = k === 'each' ? 'Qaysi mahsulotlarga (har biriga o\'zidan bonus)' : k === 'set' ? 'Qaysi mahsulotlar sanaladi' : k === 'sum' ? "Qaysi mahsulotlar summasi (hech biri — butun buyurtma)" : 'Qaysi mahsulotlarga (hech biri — hammasi)';
  pmEx();
}
// the promotion as it is filled in, in an example, and who it leaves out
function pmEx() {
  const box = $('#pm_ex'); if (!box) return;
  const k = $('#pm_kind').value, n = id => { const v = ($(id)?.value || '').trim(); return v === '' ? null : num(v); };
  const st = n('#pm_step'), gq = n('#pm_gq'), mg = n('#pm_mg'), pct = n('#pm_pct'), mq = n('#pm_mq'), mp = n('#pm_mp'), gp = $('#pm_gp')?.value;
  const pr = $$('.pm_p', sbox).filter(x => x.checked).map(x => pShort(x.value)), pts = $$('.pm_pt', sbox).filter(x => x.checked).length, cap = g => mg != null ? Math.min(g, mg) : g, L = [];
  if (k === 'pct') { if (pct > 0 && pct < 100) L.push(`Masalan: narxi 10 000 so'm bo'lsa — ${fm(10000 * (100 - pct) / 100)} so'm${mq ? `, agar qatorda kamida ${fm(mq)} ta bo'lsa` : ''}.`); else L.push('Chegirma foizini yozing — misol shu yerda chiqadi.'); }
  else if (!(st > 0 && gq > 0)) L.push(`${k === 'sum' ? 'Summani (S)' : 'Nechta uchun (N)'} va bonus sonini (M) yozing — misol shu yerda chiqadi.`);
  else if (k === 'each') { const q1 = st * 2 + Math.max(1, Math.round(st / 5)); L.push(`Masalan: ${fm(q1)} ta ${pr[0] || 'mahsulot'} olsa — ${fm(cap(Math.floor(q1 / st) * gq))} ta bonus (har ${fm(st)} taga ${fm(gq)} ta)${pr.length > 1 ? '; har mahsulotga alohida' : ''}.`); }
  else if (k === 'set') L.push(`Masalan: ${pr.length ? pr.join(', ') : 'tanlangan mahsulotlar'} — jami ${fm(st * 2)} ta olsa, ${fm(cap(gq * 2))} × ${gp ? pShort(gp) : 'bonus mahsulot'} bepul.`);
  else L.push(`Masalan: ${pr.length ? pr.join(', ') + ' — ' : ''}${fm(st * 2)} so'mlik olsa, ${fm(cap(gq * 2))} × ${gp ? pShort(gp) : 'bonus mahsulot'} bepul.`);
  if (mg != null && k !== 'pct') L.push(`Bir buyurtmaga ko'pi bilan ${fm(mg)} ta bonus.`);
  if (k !== 'sum') L.push(mp != null ? `Narxi ${fm(mp)} so'mdan arzon (masalan optom) bo'lsa — berilmaydi.` : pts ? 'Faqat belgilangan narx turidagi do\'konlarga.' : '<b class="red">Narxi kamida ham, narx turi ham belgilanmagan: optom narxdagi do\'konlar ham oladi.</b>');
  box.innerHTML = L.map(x => x.startsWith('<b') ? x : esc(x)).join('<br>');
}
async function pmSave(id, btn) {
  const k = $('#pm_kind').value, vals = c => $$(c, sbox).filter(x => x.checked).map(x => x.value), n = v => v.trim() === '' ? null : num(v);
  const p = { id: id || null, name: $('#pm_name').value.trim(), kind: k, active: $('#pm_act').checked, products: vals('.pm_p'), price_types: vals('.pm_pt'), categories: vals('.pm_cat'),
    step: n($('#pm_step').value), gift_qty: n($('#pm_gq').value), gift_product: $('#pm_gp').value || null, max_gift: n($('#pm_mg').value), pct: n($('#pm_pct').value), min_qty: n($('#pm_mq').value),
    min_price: n($('#pm_mp').value), d1: $('#pm_d1').value || null, d2: $('#pm_d2').value || null, note: $('#pm_note').value.trim() };
  if (!p.name) return toast('Aksiya nomini yozing', 1);
  if (k !== 'pct') { p.pct = null; p.min_qty = null; } else { p.step = p.gift_qty = p.max_gift = null; p.gift_product = null; }
  if (k === 'sum') p.min_price = null;
  await busy(btn, async () => { await q(sb.rpc('promo_save', { p })); closeSheet(); toast('Aksiya saqlandi'); await saved('promo'); render(); });
}
async function pmDel(id, btn) {
  const p = D.promos.find(x => x.id === id); if (!p || !(await ask(`«${p.name}» aksiyasi o'chirilsinmi? Buyurtmalarda berilgan bo'lsa, o'chirib bo'lmaydi: uni to'xtating (Faol belgisini oling).`))) return;
  await busy(btn, async () => { await q(sb.rpc('promo_delete', { pid: id })); closeSheet(); toast("Aksiya o'chirildi"); await saved('promo'); render(); });
}

// permissions: given ahead, until a date, with a reason; once given only the owner changes or deletes one
function grantSheet(id) {
  const g = id ? D.grants.find(x => x.id === id) : null; if (id && !g) return;
  if (!ready(() => grantSheet(id), ['promo'], ['ref'])) return;
  const own = S.role === 'rahbar', td = today();
  if (g) {
    const st = grState(g), w = M.staff.get(g.staff_id), dis = own ? '' : ' disabled';
    openSheet(`${shHead('Ruxsat')}<div class="sh-b">
      <p style="margin:0"><b>${esc(w?.name || '—')}</b> <span class="tag">${esc(RL[w?.role] || '')}</span> · <span class="bdg ${st[0]}">${st[1]}</span></p>
      <p style="margin:0">${esc(grWhat(g))} · do'konlar: ${g.clients ? esc(g.clients.map(cName).join(', ')) : 'hammasi'}</p>
      ${g.kind === 'pct' ? `<label class="fld"><span>Chegirma, ko'pi bilan %</span><input id="gr_pct" inputmode="decimal" value="${pctS(g.max_pct)}"${dis}></label>` : ''}
      <div class="row2"><label class="fld"><span>Berilgan</span><input type="date" value="${esc(g.d1)}" disabled></label><label class="fld"><span>Qaysi sanagacha</span><input type="date" id="gr_d2" value="${esc(g.d2)}"${dis}></label></div>
      <label class="fld"><span>Sababi</span><textarea id="gr_note" rows="2"${dis}>${esc(g.note)}</textarea></label>
      ${own ? `<label class="chk"><input type="checkbox" id="gr_act"${g.active ? ' checked' : ''}> Amalda (belgini olsangiz — to'xtatiladi)</label>` : ''}
      <p class="mut" style="font-size:13px;margin:0">Bergan: ${esc(sName(g.created_by))} · ${tm(g.created_at)}${g.updated_at ? `<br>O'zgartirdi: ${esc(sName(g.updated_by))} · ${tm(g.updated_at)}` : ''}${g.parent_id ? '<br>Supervayzerga berilgan ruxsat asosida' : ''}</p>
      ${own ? '' : '<p class="note" style="margin:0">Berilgan ruxsatni faqat rahbar o\'zgartiradi yoki o\'chiradi.</p>'}
    </div><div class="sh-f"><span class="tot"></span>${own ? `<button class="btn danger" data-a="grDel" data-id="${esc(g.id)}">O'chirish</button>` : ''}<button class="btn" data-a="close">${own ? 'Bekor' : 'Yopish'}</button>${own ? `<button class="btn pri" data-a="grSave" data-id="${esc(g.id)}">Saqlash</button>` : ''}</div>`);
    return;
  }
  const sv = S.role === 'supervisor', who = D.staff.filter(s => s.active && (sv ? s.role === 'agent' && s.supervisor_id === S.me.id : s.role === 'supervisor' || s.role === 'agent'));
  if (!who.length) return toast(sv ? "Sizga hali agent biriktirilmagan" : "Supervayzer yoki agent yo'q", 1);
  const mine = sv ? D.grants.filter(x => x.staff_id === S.me.id && grLive(x)) : [];
  if (sv && !mine.length) return toast("Ofisdan amaldagi ruxsatingiz yo'q: avval operator yoki rahbar sizga ruxsat bersin", 1);
  S.gs = { sel: new Set(), all: true };
  openSheet(`${shHead('Ruxsat berish')}<div class="sh-b">
    ${sv ? `<p class="mut" style="margin:0;font-size:14px">Ofis bergan ruxsatingiz: ${esc(mine.map(x => `${grWhat(x)}, ${dFull(x.d2)} gacha${x.clients ? `, ${x.clients.length} ta do'konga` : ''}`).join('; '))}. Agentga bundan oshirib bera olmaysiz.</p>` : ''}
    <label class="fld"><span>Kimga</span><select id="gr_st">${opts(who.map(s => [s.id, `${s.name} (${RL[s.role]})`]), who[0].id)}</select></label>
    <div class="row2"><label class="fld"><span>Nima</span><select id="gr_kind">${opts([['pct', 'Foiz chegirma berish'], ['promo', 'Aksiyani shartlari to\'g\'ri kelmasa ham berish']], 'pct')}</select></label>
      <label class="fld" id="gr_pctf"><span>Chegirma, ko'pi bilan %</span><input id="gr_pct" inputmode="decimal" placeholder="masalan: 5"></label>
      <label class="fld" id="gr_pmf" hidden><span>Qaysi aksiya</span><select id="gr_pm">${opts(D.promos.filter(p => p.active).map(p => [p.id, p.name]), '', 'Istalgan aksiya')}</select></label></div>
    <label class="fld"><span>Qaysi sanagacha</span><input type="date" id="gr_d2" value="${esc(addDays(td, 30) > (mine[0]?.d2 || '9999') ? mine[0].d2 : addDays(td, 30))}" min="${esc(td)}"></label>
    <div class="fld"><span>Do'konlar</span><label class="chk"><input type="checkbox" id="gr_all" checked> Barcha do'konlariga</label><div id="gr_sh" hidden><input type="search" id="gr_cq" placeholder="Do'konni qidiring" aria-label="Do'konni qidirish"><div id="gr_cl" class="chks"></div></div></div>
    <label class="fld"><span>Sababi (majburiy: nega beriladi)</span><textarea id="gr_note" rows="2"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Agent ruxsat bilan yozgan buyurtma «Ruxsat bilan» deb belgilanadi; operator va rahbar ularni sababi bilan ko'radi. Ruxsatni berilgandan keyin faqat rahbar o'zgartiradi yoki o'chiradi.</p>
  </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="grSave">Ruxsat berish</button></div>`);
  grForm();
}
function grForm() {
  const k = $('#gr_kind')?.value; if (!k) return;
  $('#gr_pctf').hidden = k !== 'pct'; $('#gr_pmf').hidden = k !== 'promo';
  S.gs.sel.clear(); grShops();
}
// the chosen worker's shops (a supervisor: their agents' shops), to pick some
function grShops() {
  const box = $('#gr_cl'); if (!box) return;
  $('#gr_sh').hidden = S.gs.all;
  const w = M.staff.get($('#gr_st').value), team = w?.role === 'supervisor' ? new Set(D.staff.filter(s => s.supervisor_id === w.id).map(s => s.id)) : new Set([w?.id]);
  const qq = ($('#gr_cq')?.value || '').trim().toLowerCase();
  const l = D.clients.filter(c => !c.merged_into && c.active !== false && (team.has(c.agent_id) || team.has(c.agent2_id)));
  const sel = l.filter(c => S.gs.sel.has(c.id)), rest = l.filter(c => !S.gs.sel.has(c.id) && (!qq || `${c.name} ${c.address || ''} ${c.district || ''}`.toLowerCase().includes(qq))).slice(0, 40);
  box.innerHTML = [...sel, ...rest].map(c => `<label class="chk"><input type="checkbox" class="gr_c" value="${esc(c.id)}"${S.gs.sel.has(c.id) ? ' checked' : ''}> ${esc(c.name)} <small class="mut">${esc(c.district || '')}</small></label>`).join('') || `<p class="mut" style="margin:6px 0">${l.length ? 'Topilmadi' : "Bu xodimda do'kon yo'q"}</p>`;
}
async function grSave(id, btn) {
  const p = id ? { id, d2: $('#gr_d2').value, note: $('#gr_note').value.trim(), active: $('#gr_act').checked, ...($('#gr_pct') ? { max_pct: num($('#gr_pct').value) } : {}) }
    : { staff_id: $('#gr_st').value, kind: $('#gr_kind').value, max_pct: num($('#gr_pct').value) || null, promo_id: $('#gr_pm').value || null, d2: $('#gr_d2').value, note: $('#gr_note').value.trim(), clients: S.gs.all ? [] : [...S.gs.sel] };
  if (!p.note) { $('#gr_note').focus(); return toast('Ruxsat nega berilganini yozing', 1); }
  if (!p.d2) return toast('Ruxsat qaysi sanagacha ekanini yozing', 1);
  if (!id && p.kind === 'pct' && !(p.max_pct > 0 && p.max_pct < 100)) return toast('Chegirma foizini yozing (0 dan 100 gacha)', 1);
  if (!id && !S.gs.all && !S.gs.sel.size) return toast("Do'konlarni tanlang yoki «Barcha do'konlariga»ni belgilang", 1);
  await busy(btn, async () => { await q(sb.rpc('grant_save', { p })); closeSheet(); toast(id ? 'Ruxsat saqlandi' : 'Ruxsat berildi'); await saved('promo'); render(); });
}
async function grDel(id, btn) {
  if (!(await ask("Ruxsat o'chirilsinmi? U bilan buyurtma yozilgan bo'lsa, o'chirib bo'lmaydi: uni to'xtating («Amalda» belgisini oling)."))) return;
  await busy(btn, async () => { await q(sb.rpc('grant_delete', { gid: id })); closeSheet(); toast("Ruxsat o'chirildi"); await saved('promo'); render(); });
}

/* ---------- reports (the office) ---------- */
S.f.h = { r: 'month', from: today().slice(0, 7) + '-01', to: today(), tab: 'prod', sleep: 30, ag: '', ek: 'sum', rk: 'dr', rs: '', qv: 'prod' };
const H = { key: '', at: 0, data: null, err: '' };
const H_PER = [['week', '7 kun'], ['month', 'Shu oy'], ['prev', "O'tgan oy"], ['year', 'Shu yil']];
const hPer = k => { const t = today(), m = t.slice(0, 7); return k === 'week' ? [addDays(t, -6), t] : k === 'month' ? [m + '-01', t] : k === 'prev' ? [shiftMonth(m, -1) + '-01', addDays(m + '-01', -1)] : [t.slice(0, 4) + '-01-01', t]; };
async function hLoad() {
  const f = S.f.h; if (f.r) [f.from, f.to] = hPer(f.r); // a ready period follows the calendar (the app may stay open overnight)
  const k = f.from + '|' + f.to; if (H.key === k && Date.now() - H.at < (H.err ? 30e3 : 10 * 60e3)) return;
  H.key = k; H.at = Date.now(); if (!H.data || H.data.k !== k) H.data = null; H.err = '';
  try {
    const [p1, p2] = hPrevP(f);
    const [d, pv, x, pr] = await Promise.all([q(sb.rpc('sales_report', { d1: f.from, d2: f.to })), q(sb.rpc('sales_report', { d1: p1, d2: p2 })).catch(() => null),
      HAS.eq ? q(sb.rpc('extra_report', { d1: f.from, d2: f.to })).catch(e => ({ err: e.message })) : null,
      HAS.promo ? q(sb.rpc('promo_report', { d1: f.from, d2: f.to })).catch(e => ({ err: e.message })) : null]);
    if (H.key === k) H.data = { ...d, k, prev: pv && { ...pv, d1: p1, d2: p2 }, x, pr };
  }
  catch (e) { if (H.key === k) H.err = e.message; }
  if (H.key === k && S.view === 'hisobot' && sheet.hidden) render();
}
// ABC: sorted by the measure; A until 80% of the total is reached, B until 95%, C the rest
const abc = (l, k = 's') => { const t = sum(l, x => x[k]) || 1; let c = 0; return [...l].sort((a, b) => b[k] - a[k]).map(x => { const before = c; c += +x[k]; return { ...x, sh: +x[k] / t, cls: before / t < 0.8 ? 'A' : before / t < 0.95 ? 'B' : 'C' }; }); };
const pc1 = v => (v * 100).toFixed(1) + '%';
const H_TABS0 = [['prod', 'Mahsulotlar'], ['agent', 'Agentlar'], ['client', "Do'konlar (ABC)"], ['area', 'Hududlar'], ['day', 'Kunlar'], ['cmp', 'Solishtirish'], ['rfm', "RFM (do'kon segmentlari)"],
  ['turn', "Do'konlar aylanmasi"], ['chain', 'Tarmoqlar'], ['debt', 'Qarzlar yoshi'], ['sleep', "Uxlab qolgan do'konlar"], ['ret', 'Qaytarishlar'], ['rq', 'Qaytgan mollar'], ['refuse', 'Buyurtmasiz tashriflar'], ['driver', 'Dostavshiklar'], ['ink', 'Inkassatsiya'], ['road', "Yo'l va yoqilg'i"],
  ['move', 'Ombor harakati'], ['sup', 'Yetkazib beruvchilar'], ['equip', 'Jihozlar'], ['eff', 'Aksiya samarasi'], ['bonus', 'Aksiya va bonuslar'], ['perm', 'Ruxsat bilan berilganlar'], ['farq', 'Kassa farqlari']];
// tabs that need a database update show once it is run: cash differences (0008), the rest (0009)
const H_NEED = { chain: 'chain', farq: 'iss', turn: 'eq', refuse: 'eq', driver: 'eq', move: 'eq', sup: 'eq', equip: 'eq', bonus: 'promo', perm: 'promo', eff: 'promo', road: 'road', rq: 'qb', ink: 'col' };
const hTabSet = id => { const f = S.f.h; if ((f.tab === 'refuse') !== (id === 'refuse')) f.ag = ''; f.tab = id; };
const hTabs = () => H_TABS0.filter(([k]) => (!H_NEED[k] || HAS[H_NEED[k]]) && (k !== 'sup' || HAS.sup));
// the period to compare with: for a ready period the same days a month (a year) before, else the days just before
function hPrevP(f) {
  const n = Math.round((new Date(f.to) - new Date(f.from)) / 864e5) + 1, fix = d => d.endsWith('-02-29') ? d.slice(0, 8) + '28' : d;
  if (f.r === 'month' || f.r === 'prev') { const m = shiftMonth(f.from.slice(0, 7), -1), last = addDays(shiftMonth(m, 1) + '-01', -1), to = m + f.to.slice(7); return [m + '-01', f.r === 'prev' || to > last ? last : to]; }
  if (f.r === 'year') return [fix(+f.from.slice(0, 4) - 1 + f.from.slice(4)), fix(+f.to.slice(0, 4) - 1 + f.to.slice(4))];
  const r = [addDays(f.from, -n), addDays(f.from, -1)], t = today();
  // a period running past today: its days to come are still empty, so the earlier one is cut to as many days
  if (f.to > t && f.from <= t) r[1] = addDays(r[0], Math.round((new Date(t) - new Date(f.from)) / 864e5));
  return r;
}
// a cash difference as a row of a table, for the reports and the month's Excel file
const ISS_H = ['Sana', 'Holat', 'Kassa', "Kerak edi, so'm", "Chiqdi, so'm", "Farq, so'm", 'Dostavshik', 'Agent', 'Kassani qabul qildi', 'Sabab', 'Sabab haqida', "Jarima, so'm", 'Jarima kimga', 'Jarima izohi'];
const issRow = x => [dFull(x.date), IST[x.status][1], boxName(x.cashbox_id), +x.expected, +x.actual, issDiff(x), x.driver_id ? sName(x.driver_id) : '', x.agent_id ? sName(x.agent_id) : '',
  x.taker_id ? sName(x.taker_id) : '', issRk(x) || 'yozilmagan', x.reason || '', issFine(x) || '', x.fine && x.fine_staff ? sName(x.fine_staff) : '', x.fine ? x.fine_note || '' : ''];
/* ---------- short conclusions over each report: what to look at first ---------- */
// growth as "+12.3%" ("yangi" when there was nothing before)
const grw = (a, b) => b ? (a >= b ? '+' : '−') + (Math.abs(a - b) / Math.abs(b) * 100).toFixed(1) + '%' : a ? 'yangi' : '—';
const hiOf = (l, f) => l.reduce((m, x) => m == null || f(x) > f(m) ? x : m, null);
const nmList = (l, n = 3) => l.slice(0, n).join(', ') + (l.length > n ? ` va yana ${l.length - n} ta` : '');
const cntBy = (l, f) => { const m = new Map(); for (const x of l) { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
// [tone, text]: '' plain, ok green, warn amber, bad red
// «Tarmoqlar»: every chain that has branches, its line first (the branches added up; its debt counts the branches in debt
// only, an advance of one branch does not pay another's debt), then each branch on its own line
function chainTable(turn) {
  const tm = new Map(turn.map(t => [t.id, t])), G = [];
  for (const ch of D.chains) {
    const br = D.clients.filter(c => c.chain_id === ch.id && !c.merged_into).map(c => { const t = tm.get(c.id) || { op: 0, s: 0, r: 0, p: 0 };
      return { c, s: +t.s, r: +t.r, p: +t.p, d: +t.op + +t.s - +t.r - +t.p, lo: D.lastOrd.get(c.id) || '' }; }).sort((a, b) => b.s - a.s || b.d - a.d || a.c.name.localeCompare(b.c.name));
    if (!br.length) continue;
    const lo = br.reduce((m, x) => x.lo > m ? x.lo : m, '');
    G.push([Object.assign([`${ch.name} · ${br.length} filial${ch.active ? '' : ' (nofaol)'}`, '', '', sum(br, x => x.s), sum(br, x => x.r), sum(br, x => x.p), sum(br, x => Math.max(0, x.d)), lo ? dFull(lo) : '—'], { id: ch.id, a: 'chOpen', cls: 'grp' }),
      ...br.map(x => Object.assign([`— ${x.c.name}${x.c.active === false ? ' (arxivda)' : ''}`, x.c.contact || '—', x.c.phone || '—', x.s, x.r, x.p, x.d, x.lo ? dFull(x.lo) : '—'], { id: x.c.id, a: 'hAct' }))]);
  }
  G.sort((a, b) => b[0][3] - a[0][3] || b[0][6] - a[0][6]);
  const T = ['Tarmoqlar', ['Tarmoq / filial', "Mas'ul shaxs", 'Telefon', 'Sotuv (yetkazilgan)', 'Qaytarish', "To'lov", 'Davr oxiridagi qarz', 'Oxirgi buyurtma'], G.flat()];
  const br = G.flatMap(g => g.slice(1)), miss = br.filter(r => r[1] === '—' || r[2] === '—').length, top = [...br].sort((a, b) => b[6] - a[6])[0];
  T.x = !G.length ? [['', "Hali tarmoq yo'q: «Ma'lumotnomalar → Tarmoqlar»da qo'shing va do'kon kartasida tanlang."]]
    : [['', `${G.length} ta tarmoq, ${br.length} ta filial.`], ...(top && top[6] > 0.5 ? [['warn', `Eng ko'p qarz: ${top[0].slice(2)} — ${fm(top[6])} so'm.`]] : []),
       ...(miss ? [['bad', `${miss} ta filialda mas'ul shaxs yoki telefon yozilmagan.`]] : [])];
  return T;
}
const xulBox = l => l?.length ? `<div class="xul"><b>Xulosa</b><ul>${l.map(([c, t]) => `<li${c ? ` class="x-${c}"` : ''}>${esc(t)}</li>`).join('')}</ul></div>` : '';
// a growth or change cell is green when it goes the good way: dir 1 — up is good, −1 — down is good (a row may turn it: .neg)
const sgnOf = v => typeof v === 'number' ? Math.sign(Math.round(v)) : /^\+\d/.test(v) ? 1 : /^[−-]\d/.test(v) ? -1 : 0;
const hDir = h => /^O'sish|O'zgarish$|o'sishi$|o'sish \(miqdor\)$|^Farq$/.test(h) ? 1 : /^Qarz o'zgarishi/.test(h) ? -1 : 0;
function insProd(P, P0) {
  const L = [], nm = id => M.products.get(id)?.name || '—', S0 = P.filter(x => x.s > 0);
  if (!S0.length) return L;
  const A = S0.filter(x => x.cls === 'A');
  L.push(['', `Savdoning 80% ini ${A.length} ta mahsulot beradi: ${nmList(A.map(x => nm(x.id)))}.`]);
  const mg = S0.map(x => ({ ...x, m: x.g / x.s })), hi = hiOf(mg, x => x.m), lo = hiOf(mg, x => -x.m);
  if (mg.length > 1) L.push(['ok', `Eng yuqori ustama: ${nm(hi.id)} — ${pc1(hi.m)}.`]);
  if (lo && lo !== hi) L.push(lo.m < 0 ? ['bad', `${nm(lo.id)} tannarxidan arzon sotilmoqda (ustama ${pc1(lo.m)}): narxni tekshiring.`]
    : lo.m < 0.08 ? ['warn', `Eng past ustama: ${nm(lo.id)} — ${pc1(lo.m)}; narx yoki tannarxni tekshiring.`] : ['', `Eng past ustama: ${nm(lo.id)} — ${pc1(lo.m)}.`]);
  if (P0) {
    const pm = new Map(P0.prod.map(x => [x.id, +x.s])), ch = S0.map(x => ({ id: x.id, a: x.s, b: pm.get(x.id) || 0 }));
    for (const x of P0.prod) if (+x.s > 0 && !S0.some(y => y.id === x.id)) ch.push({ id: x.id, a: 0, b: +x.s });
    const up = hiOf(ch, x => x.a - x.b), dn = hiOf(ch, x => x.b - x.a);
    if (up && up.a > up.b) L.push(['ok', `Eng ko'p o'sgan: ${nm(up.id)} — ${grw(up.a, up.b)} (+${fm(up.a - up.b)} so'm).`]);
    if (dn && dn.b > dn.a) L.push(['warn', `Eng ko'p tushgan: ${nm(dn.id)} — ${grw(dn.a, dn.b)} (−${fm(dn.b - dn.a)} so'm).`]);
  }
  const tb = sum(P, x => +x.b || 0), tq = sum(P, x => x.q);
  if (tb > 0) L.push(['', `Bepul (bonus) berildi: ${fm(tb)} dona — berilgan jami molning ${pc1(tb / ((tq + tb) || 1))}.`]);
  return L;
}
function insAgent(A, P0) {
  const L = [], nm = id => id === '-' ? 'Ofis (agentsiz)' : sName(id), ts = sum(A, x => x.s), real = A.filter(x => x.id !== '-' && x.s > 0);
  if (!ts) return L;
  if (real.length) L.push(['', `Eng ko'p sotgan: ${nm(real[0].id)} — savdoning ${pc1(real[0].s / ts)}${real.length > 1 ? `; eng kam: ${nm(real.at(-1).id)} — ${pc1(real.at(-1).s / ts)}` : ''}.`]);
  const off = A.find(x => x.id === '-'); if (off && off.s / ts >= 0.2) L.push(['', `Ofis (agentsiz) buyurtmalari — savdoning ${pc1(off.s / ts)}.`]);
  if (P0) {
    const pm = new Map(P0.agent.map(x => [x.id, +x.s])), ch = real.filter(x => pm.get(x.id) > 0).map(x => ({ ...x, b: pm.get(x.id), g: x.s / pm.get(x.id) - 1 }));
    const up = hiOf(ch, x => x.g), dn = hiOf(ch, x => -x.g);
    if (up && up.g > 0) L.push(['ok', `Eng ko'p o'sgan: ${nm(up.id)} — ${grw(up.s, up.b)}.`]);
    if (dn && dn.g < 0 && dn !== up) L.push(['warn', `Savdosi tushgan: ${nm(dn.id)} — ${grw(dn.s, dn.b)}.`]);
  }
  const rr = hiOf(real.filter(x => x.ret > 0), x => x.ret / x.s); if (rr && rr.ret / rr.s >= 0.05) L.push(['warn', `Qaytarish eng ko'p: ${nm(rr.id)} — savdosining ${pc1(rr.ret / rr.s)}.`]);
  const ak = hiOf(real, x => +x.akb); if (ak && real.length > 1) L.push(['', `Eng ko'p do'konga mol bergan: ${nm(ak.id)} — ${ak.akb} ta do'kon.`]);
  return L;
}
function insClient(C, P0) {
  const L = [], ts = sum(C, x => x.s); if (!ts) return L;
  L.push(['', `A do'konlar: ${C.filter(x => x.cls === 'A').length} ta (${C.length} tadan) — savdoning 80% ini beradi. Ularga e'tibor birinchi.`]);
  if (C.length > 3 && C[0].s / ts > 0.15) L.push(['warn', `Eng katta do'kon (${cName(C[0].id)}) savdoning ${pc1(C[0].s / ts)} ini beradi: bitta do'konga bog'liqlik katta.`]);
  const bought = new Set(C.map(x => x.id)), act = D.clients.filter(c => c.active !== false && !c.merged_into), none = act.filter(c => !bought.has(c.id)).length;
  if (none) L.push(['', `${act.length} ta faol do'kondan ${none} tasi shu davrda mol olmadi.`]);
  if (P0) {
    const was = new Set(P0.client.map(x => x.id)), nw = C.filter(x => !was.has(x.id)).length, lost = P0.client.filter(x => !bought.has(x.id) && M.clients.get(x.id)?.active !== false).length;
    if (nw || lost) L.push([lost > nw ? 'warn' : 'ok', `Oldingi davrga nisbatan: ${nw} ta do'kon bu davrda qo'shildi, oldin olgan ${lost} ta do'kon bu davrda olmadi.`]);
  }
  return L;
}
function insArea(AR, all_, pv) {
  const L = [], ts = sum(AR, x => x.s); if (!ts) return L;
  const named = AR.filter(x => x.k !== 'Hudud kiritilmagan');
  if (named[0]) L.push(['', `Eng ko'p savdo: ${named[0].k} — ${pc1(named[0].s / ts)}.`]);
  const cov = named.filter(x => (all_.get(x.k) || 0) >= 5).map(x => ({ ...x, c: x.akb / all_.get(x.k) })), lo = hiOf(cov, x => -x.c);
  if (lo && cov.length > 1) L.push([lo.c < 0.3 ? 'warn' : '', `Qamrov eng past: ${lo.k} — ${all_.get(lo.k)} ta faol do'kondan ${lo.akb} tasi mol oldi (${pc1(lo.c)}).`]);
  const zero = [...all_.keys()].filter(k => k !== 'Hudud kiritilmagan' && !AR.some(x => x.k === k));
  if (zero.length) L.push(['warn', `Shu davrda mol olmagan hududlar: ${nmList(zero)}.`]);
  if (pv) { const dn = hiOf(named.filter(x => pv.get(x.k) > 0), x => pv.get(x.k) - x.s); if (dn && pv.get(dn.k) > dn.s) L.push(['warn', `Savdosi eng ko'p tushgan hudud: ${dn.k} — ${grw(dn.s, pv.get(dn.k))}.`]); }
  const un = AR.find(x => x.k === 'Hudud kiritilmagan'); if (un && un.s / ts >= 0.1) L.push(['', `${un.akb} ta do'konda hudud kiritilmagan (savdoning ${pc1(un.s / ts)}): kartasiga yozilsa, hisobot aniqroq bo'ladi.`]);
  return L;
}
function insDay(Dd) {
  const L = [], l = Dd.map(x => ({ d: x.d, s: +x.s })).filter(x => x.s > 0); if (!l.length) return L;
  const best = hiOf(l, x => x.s), worst = hiOf(l, x => -x.s);
  L.push(['', `O'rtacha kunlik savdo (savdo bo'lgan ${l.length} kunda): ${fm(sum(l, x => x.s) / l.length)} so'm.`]);
  L.push(['ok', `Eng yaxshi kun: ${dFull(best.d)} — ${fm(best.s)} so'm.`]);
  if (l.length > 2) L.push(['', `Eng sust kun: ${dFull(worst.d)} — ${fm(worst.s)} so'm.`]);
  if (l.length >= 14) {
    const WD = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'], wd = new Map();
    for (const x of l) { const k = new Date(x.d + 'T12:00').getDay(), a = wd.get(k) || { s: 0, c: 0 }; a.s += x.s; a.c++; wd.set(k, a); }
    const [bk, ba] = hiOf([...wd], ([, a]) => a.s / a.c); L.push(['', `Hafta kunlaridan eng kuchlisi — ${WD[bk]} (o'rtacha ${fm(ba.s / ba.c)} so'm).`]);
  }
  return L;
}
function insRet(RT, R) {
  if (!+R.ret) return [['ok', "Shu davrda qaytarish yo'q."]];
  const L = [], t = sum(RT, x => x.s) || 1;
  L.push([+R.s && R.ret / R.s > 0.03 ? 'warn' : '', `Qaytarish — ${fm(R.ret)} so'm, savdoning ${+R.s ? pc1(R.ret / R.s) : '—'}.`]);
  if (RT[0]) L.push(['', `Asosiy sabab: ${RT[0].r} — ${pc1(RT[0].s / t)}.`]);
  if (R.prev) L.push([+R.ret > +R.prev.ret ? 'warn' : 'ok', `Oldingi davrda: ${fm(R.prev.ret)} so'm (${grw(+R.ret, +R.prev.ret)}).`]);
  return L;
}
function insCmp(R, P0) {
  const L = [];
  if (!(+R.s) && !(+P0.s)) return [['', "Bu davrda ham, oldingi davrda ham yetkazilgan savdo yo'q."]];
  if (!(+P0.s)) L.push(['', `Oldingi davrda savdo yo'q edi, shuning uchun foiz bilan solishtirib bo'lmaydi. Bu davrda: ${fm(+R.s)} so'm, ${fm(+R.n)} ta buyurtma.`]);
  else if (!(+R.s)) L.push(['bad', `Bu davrda savdo yo'q (oldingi davrda ${fm(+P0.s)} so'm edi).`]);
  else { const parts = [['Savdo', +R.s, +P0.s], ['buyurtmalar', +R.n, +P0.n], ['AKB', +R.akb, +P0.akb], ["o'rtacha buyurtma", R.n ? R.s / R.n : 0, P0.n ? P0.s / P0.n : 0]].filter(([, a, b]) => a && b);
    L.push([+R.s >= +P0.s ? 'ok' : 'warn', parts.map(([n, a, b]) => `${n} ${grw(a, b)}`).join(', ') + '.']); }
  // sales = shops × orders per shop × average order: which of the three moved most
  const f3 = [["mol olgan do'konlar soni (AKB)", +R.akb, +P0.akb], ["har do'konning buyurtmalar soni", R.akb ? R.n / R.akb : 0, P0.akb ? P0.n / P0.akb : 0],
    ["o'rtacha buyurtma summasi", R.n ? R.s / R.n : 0, P0.n ? P0.s / P0.n : 0]].filter(([, a, b]) => a > 0 && b > 0), mx = hiOf(f3, ([, a, b]) => Math.abs(Math.log(a / b)));
  if (mx && Math.abs(Math.log(mx[1] / mx[2])) > 0.02) L.push(['', `Savdo o'zgarishining asosiy sababi: ${mx[0]} ${mx[1] > mx[2] ? 'oshgani' : 'kamaygani'} (${grw(mx[1], mx[2])}).`]);
  const mv = (a, b, nm) => { const pm = new Map(b.map(x => [x.id, +x.s])), l = a.map(x => [nm(x.id), +x.s - (pm.get(x.id) || 0)]);
    for (const x of b) if (!a.some(y => y.id === x.id)) l.push([nm(x.id), -x.s]); return [hiOf(l, x => x[1]), hiOf(l, x => -x[1])]; };
  for (const [a, b, nm, w] of [[R.prod, P0.prod, id => M.products.get(id)?.name || '—', 'Mahsulotlardan'], [R.agent, P0.agent, id => id === '-' ? 'Ofis' : sName(id), 'Agentlardan']]) {
    const [up, dn] = mv(a, b, nm), t = [up && up[1] > 0.5 ? `eng ko'p qo'shgan — ${up[0]} (+${fm(up[1])})` : '', dn && dn[1] < -0.5 ? `eng ko'p kamaygan — ${dn[0]} (−${fm(-dn[1])})` : ''].filter(Boolean);
    if (t.length) L.push(['', `${w}: ${t.join(', ')}.`]);
  }
  return L;
}
function insRfm(rows) {
  const L = [], by = sg => rows.filter(r => r[7] === sg), risk = by("Yo'qotish xavfi"), best = by('Eng yaxshi'), sl = by('Uxlab qolayotgan');
  if (risk.length) L.push(['bad', `Yo'qotish xavfida: ${risk.length} ta do'kon (oldin ko'p olgan, endi kelmayapti; davrda ${fm(sum(risk, r => r[5]))} so'm olgan): ${nmList(risk.map(r => r[0]))}. Agentlar birinchi shularga borsin.`]);
  const ag = cntBy(risk, r => r[1]); if (ag[0] && risk.length > 2) L.push(['warn', `Bunday do'konlar eng ko'p: ${ag[0][0]} — ${ag[0][1]} ta.`]);
  if (best.length) L.push(['ok', `Eng yaxshi do'konlar: ${best.length} ta — ularni yo'qotmang.`]);
  if (sl.length) L.push(['', `Uxlab qolayotganlar: ${sl.length} ta.`]);
  return L;
}
function insTurn(rows) {
  const L = [], op = sum(rows, r => Math.max(0, r[2])), end = sum(rows, r => Math.max(0, r[6])), took = sum(rows, r => r[3]), ret = sum(rows, r => r[4]), paid = sum(rows, r => r[5]);
  if (!rows.length) return L;
  L.push([end > op + 0.5 ? 'warn' : 'ok', `Do'konlar qarzi davr boshida ${fm(op)}, oxirida ${fm(end)} so'm (${end >= op ? '+' : '−'}${fm(Math.abs(end - op))}).`]);
  if (took - ret > 0) L.push([paid / (took - ret) < 0.9 ? 'warn' : 'ok', `Olingan molning (qaytarilgani ayirilgan) ${pc1(paid / (took - ret))} qismiga pul to'landi.`]);
  const gr = rows.map(r => ({ n: r[0], d: Math.max(0, r[6]) - Math.max(0, r[2]) })).filter(x => x.d > 0.5).sort((a, b) => b.d - a.d);
  if (gr.length) L.push(['warn', `Qarzi eng ko'p o'sgan: ${nmList(gr.map(x => `${x.n} (+${fm(x.d)})`))}.`]);
  return L;
}
function insDebt(rows) {
  if (!HAS.aging) return [];
  const t = sum(rows, r => r[2]); if (t < 0.5) return [['ok', "Qarzdor do'kon yo'q."]];
  const L = [], o = sum(rows, r => r[6]), m = sum(rows, r => r[5]);
  L.push(['', `Jami qarz: ${fm(t)} so'm, ${rows.filter(r => r[2] > 0.5).length} ta do'konda.`]);
  L.push(o > 0.5 ? ['bad', `Xavfli qarz (60 kundan eski): ${fm(o)} so'm — jami qarzning ${pc1(o / t)}, ${rows.filter(r => r[6] > 0.5).length} ta do'konda.`] : ['ok', "60 kundan eski qarz yo'q."]);
  if (m > 0.5) L.push(['warn', `31–60 kunlik qarz: ${fm(m)} so'm — yig'ilmasa, tez orada xavfli bo'ladi.`]);
  const ag = new Map(); for (const r of rows) if (r[6] > 0.5) ag.set(r[1] || 'Agentsiz', (ag.get(r[1] || 'Agentsiz') || 0) + r[6]);
  const wa = hiOf([...ag], x => x[1]); if (wa) L.push(['', `Xavfli qarz eng ko'p: ${wa[0]} do'konlarida — ${fm(wa[1])} so'm.`]);
  return L;
}
function insSleep(rows, days) {
  if (!rows.length) return [['ok', `${days} kundan beri buyurtma bermagan faol do'kon yo'q.`]];
  const L = [], dbt = rows.filter(r => r[5] > 0.5), nv0 = rows.filter(r => r[4] === 'hech qachon').length;
  if (rows.length > nv0) L.push(['warn', `${rows.length - nv0} ta faol do'kon ilgari buyurtma bergan, lekin ${days} kundan beri bermagan — agent borsin.`]);
  if (nv0) L.push(['', `${nv0} ta faol do'kon ilovada hali birorta ham buyurtma bermagan (yangi yoki boshqa dasturdan ko'chirilgan do'konlar).`]);
  if (dbt.length) L.push(['bad', `Ulardan ${dbt.length} tasida qarz bor — ${fm(sum(dbt, r => r[5]))} so'm: mol olmay qo'ygan do'kondan pul undirish qiyinlashadi.`]);
  const ag = cntBy(rows, r => r[2] || 'Agentsiz'); if (ag[0] && rows.length > 2) L.push(['', `Eng ko'p: ${ag[0][0]} — ${ag[0][1]} ta do'kon.`]);
  return L;
}
function insDriver(rows) {
  const L = []; if (!sum(rows, r => r[1])) return L;
  const top = hiOf(rows, r => r[1]); L.push(['', `Eng ko'p yetkazgan: ${top[0]} — ${fm(top[1])} ta buyurtma (${fm(top[2])} so'm).`]);
  const pd = rows.filter(r => r[4] > 0).map(r => ({ n: r[0], v: r[1] / r[4] })), hi = hiOf(pd, x => x.v);
  if (hi && pd.length > 1) L.push(['', `Kuniga eng ko'p: ${hi.n} — o'rtacha ${hi.v.toFixed(1)} ta buyurtma.`]);
  const rr = hiOf(rows.filter(r => r[2] > 0 && r[6] > 0), r => r[6] / r[2]); if (rr && rr[6] / rr[2] >= 0.05) L.push(['warn', `Qaytarib olish eng ko'p: ${rr[0]} — yetkazganining ${pc1(rr[6] / rr[2])}.`]);
  return L;
}
function insRefuse(rows, vt, vo) {
  const L = [];
  if (vt) L.push([vo / vt < 0.5 ? 'warn' : 'ok', `Tashriflarning ${pc1(vo / vt)} qismida buyurtma yozildi (${fm(vo)} / ${fm(vt)}).`]);
  const rs = cntBy(rows, r => r[3] !== '—' && r[3]); if (rs[0]) L.push(['', `Buyurtmasiz qolishning asosiy sababi: ${rs[0][0]} — ${rs[0][1]} marta.`]);
  const st = cntBy(rows, r => r[2] !== '—' && r[2]); if (st[0] && rows.length > 2) L.push(['', `Buyurtmasiz tashrif eng ko'p: ${st[0][0]} — ${st[0][1]} ta.`]);
  return L;
}
function insMove(rows) {
  const L = [], neg = rows.filter(r => r[9] < -0.001), short = rows.filter(r => r[8] > 0), wo = rows.filter(r => r[7] > 0), tp = hiOf(rows, r => r[5]);
  if (neg.length) L.push(['bad', `Qoldig'i minusga tushgan: ${nmList(neg.map(r => r[0]))} — kirim yozilmagan bo'lishi mumkin.`]);
  if (short.length) L.push(['warn', `Sanoqda kam chiqqan: ${nmList(short.map(r => `${r[0]} (${fm(r[8])})`))}.`]);
  if (wo.length) L.push(['', `Hisobdan chiqarilgan: ${nmList(wo.map(r => `${r[0]} (${fm(r[7])})`))}.`]);
  if (tp && tp[5] > 0) L.push(['', `Eng ko'p chiqqan: ${tp[0]} — ${fm(tp[5])}.`]);
  return L;
}
function insSup(rows) {
  const t = sum(rows, r => Math.max(0, r[4])); if (!rows.length) return [];
  const b = hiOf(rows, r => r[4]);
  return [[t > 0.5 ? 'warn' : 'ok', t > 0.5 ? `Yetkazib beruvchilarga qarzimiz: ${fm(t)} so'm${b && b[4] > 0.5 ? `; eng katta — ${b[0]} (${fm(b[4])})` : ''}.` : "Yetkazib beruvchilarga qarzimiz yo'q."]];
}
function insEquip(rows) {
  if (!rows.length) return [];
  const st = cntBy(rows, r => r[5]), br = rows.filter(r => /buzil|ta'mir/i.test(r[5])).length;
  return [['', `Jihozlar: ${rows.length} ta — ${st.map(([k, n]) => `${k.toLowerCase()} ${n}`).join(', ')}.`], ...(br ? [['warn', `${br} ta jihoz buzilgan yoki ta'mirda.`]] : [])];
}

// every table of the reports as [title, header, rows], for the screen and for Excel
function hTables() {
  const R = H.data, f = S.f.h, out = {};
  const byAg = c => !f.ag || c?.agent_id === f.ag || (f.ag === '-' && !c?.agent_id);
  if (R) {
    const P = abc(R.prod.map(x => ({ ...x, s: +x.s, q: +x.q, c: +x.c, g: +x.s - +x.c })));
    const P0 = R.prev, pS = l => new Map((l || []).map(x => [x.id, +x.s])), pmP = pS(P0?.prod);
    out.prod = ['Mahsulotlar', ['Mahsulot', 'Miqdor', 'Bonus (bepul)', "Summa, so'm", 'Ulush', "Tannarx (bonus bilan), so'm", "Yalpi foyda, so'm", 'Ustama', 'ABC', "O'sish (oldingi davrga)"],
      P.map(x => [M.products.get(x.id)?.name || '—', x.q, +x.b || 0, x.s, pc1(x.sh), x.c, x.g, x.s ? pc1(x.g / x.s) : '—', x.cls, P0 ? grw(x.s, pmP.get(x.id) || 0) : '—'])];
    out.prod.x = insProd(P, P0);
    if (R.pr && !R.pr.err) [out.bonus, out.perm] = prTables(R.pr);
    const A = R.agent.map(x => ({ ...x, s: +x.s, ret: +x.ret })).sort((a, b) => b.s - a.s), at = sum(A, x => x.s) || 1;
    const pmA = pS(P0?.agent);
    out.agent = ['Agentlar', ['Agent', 'Buyurtmalar', "Savdo, so'm", 'Ulush', 'AKB', "O'rtacha buyurtma", "Qaytarish, so'm", 'Sof savdo', "O'sish (oldingi davrga)"],
      A.map(x => [x.id === '-' ? 'Ofis (agentsiz)' : sName(x.id), x.n, x.s, pc1(x.s / at), x.akb, x.n ? Math.round(x.s / x.n) : 0, x.ret, x.s - x.ret, P0 ? grw(x.s, pmA.get(x.id) || 0) : '—'])];
    out.agent.x = insAgent(A, P0);
    const C = abc(R.client.map(x => ({ ...x, s: +x.s })));
    const pmC = pS(P0?.client);
    out.client = ["Do'konlar", ["Do'kon", 'Hudud', 'Agent', 'Buyurtmalar', "Summa, so'm", 'Ulush', 'ABC', 'Oxirgi buyurtma', "O'sish (oldingi davrga)"],
      C.map(x => { const c = M.clients.get(x.id); return [c?.name || '—', c?.district || '', c?.agent_id ? sName(c.agent_id) : '', x.n, x.s, pc1(x.sh), x.cls, dFull(x.last), P0 ? grw(x.s, pmC.get(x.id) || 0) : '—']; })];
    out.client.x = insClient(C, P0);
    const ar = new Map(); for (const x of R.client) { const k = M.clients.get(x.id)?.district || 'Hudud kiritilmagan', a = ar.get(k) || { n: 0, s: 0, akb: 0 }; a.n += +x.n; a.s += +x.s; a.akb++; ar.set(k, a); }
    const all_ = new Map(); for (const c of D.clients) if (c.active !== false) { const k = c.district || 'Hudud kiritilmagan'; all_.set(k, (all_.get(k) || 0) + 1); }
    const AR = [...ar].map(([k, a]) => ({ k, ...a })).sort((a, b) => b.s - a.s), art = sum(AR, x => x.s) || 1;
    let pvA = null; if (P0) { pvA = new Map(); for (const x of P0.client) { const k = M.clients.get(x.id)?.district || 'Hudud kiritilmagan'; pvA.set(k, (pvA.get(k) || 0) + +x.s); } }
    out.area = ['Hududlar', ['Hudud', "Mol olgan do'konlar", "Faol do'konlar", 'Qamrov', 'Buyurtmalar', "Summa, so'm", 'Ulush', "O'sish (oldingi davrga)"],
      AR.map(x => [x.k, x.akb, all_.get(x.k) || 0, all_.get(x.k) ? pc1(x.akb / all_.get(x.k)) : '—', x.n, x.s, pc1(x.s / art), pvA ? grw(x.s, pvA.get(x.k) || 0) : '—'])];
    out.area.x = insArea(AR, all_, pvA);
    out.day = ['Kunlar', ['Sana', 'Buyurtmalar', "Summa, so'm"], R.day.map(x => [dFull(x.d), x.n, +x.s])];
    out.day.x = insDay(R.day);
    const RT = R.reason.map(x => ({ ...x, s: +x.s })).sort((a, b) => b.s - a.s), rtt = sum(RT, x => x.s) || 1;
    out.ret = ['Qaytarishlar', ['Sabab', 'Soni', "Summa, so'm", 'Ulush'], RT.map(x => [x.r, x.n, x.s, pc1(x.s / rtt)])];
    out.ret.x = insRet(RT, R);
    // this period against the one before
    if (R.prev) {
      const P0 = R.prev, d = (a, b) => [a, b, a - b, b ? (a >= b ? '+' : '') + pc1((a - b) / b) : a ? 'yangi' : '—'], rowsC = [
        ['Savdo', ...d(+R.s, +P0.s)], ['Buyurtmalar', ...d(+R.n, +P0.n)], ["AKB (mol olgan do'konlar)", ...d(+R.akb, +P0.akb)],
        ["O'rtacha buyurtma", ...d(R.n ? Math.round(R.s / R.n) : 0, P0.n ? Math.round(P0.s / P0.n) : 0)], Object.assign(['Qaytarishlar', ...d(+R.ret, +P0.ret)], { neg: true })];
      const both = (a, b, name, pre) => { const pm = new Map(b.map(x => [x.id, +x.s])), seen = new Set();
        for (const x of [...a].sort((u, v) => v.s - u.s)) { seen.add(x.id); rowsC.push([pre + name(x.id), ...d(+x.s, pm.get(x.id) || 0)]); }
        for (const x of b) if (!seen.has(x.id)) rowsC.push([pre + name(x.id), ...d(0, +x.s)]); };
      both(R.prod, P0.prod, id => M.products.get(id)?.name || '—', 'Mahsulot: ');
      both(R.agent, P0.agent, id => id === '-' ? 'Ofis (agentsiz)' : sName(id), 'Agent: ');
      out.cmp = ['Solishtirish', ["Ko'rsatkich", `Shu davr, ${dFull(f.from)}–${dFull(f.to)}`, `Oldingi, ${dFull(P0.d1)}–${dFull(P0.d2)}`, 'Farq', "O'zgarish"], rowsC];
      out.cmp.x = insCmp(R, P0);
    }
    // RFM: how recently, how often and how much each shop bought in the period; each scored 1–3 against the others
    const RC = R.client.filter(x => M.clients.has(x.id)).map(x => ({ ...x, s: +x.s, n: +x.n, days: Math.max(0, Math.round((new Date(today()) - new Date(x.last)) / 864e5)) }));
    const tert = (l, v, low) => { const z = l.map(v).sort((a, b) => a - b), q1 = z[Math.floor(z.length / 3)], q2 = z[Math.floor(z.length * 2 / 3)]; return x => { const sc = v(x) <= q1 ? 1 : v(x) <= q2 ? 2 : 3; return low ? 4 - sc : sc; }; };
    const sR = tert(RC, x => x.days, true), sF = tert(RC, x => x.n), sM = tert(RC, x => x.s);
    const SEG = ['Eng yaxshi', 'Sodiq', 'Yangi yoki kam oladigan', "O'rtacha", "Yo'qotish xavfi", 'Uxlab qolayotgan'];
    const seg = (r, fq, m) => r === 3 && fq >= 2 && m >= 2 ? SEG[0] : r >= 2 && fq >= 2 ? SEG[1] : r === 3 ? SEG[2] : r === 1 && (fq >= 2 || m >= 2) ? SEG[4] : r === 1 ? SEG[5] : SEG[3];
    out.rfm = ["RFM", ["Do'kon", 'Agent', 'Oxirgi buyurtma', 'Necha kun oldin', 'Buyurtmalar', "Summa, so'm", 'R-F-M', 'Segment'],
      RC.map(x => { const r = sR(x), fq = sF(x), m = sM(x), c = M.clients.get(x.id); return Object.assign([c.name, c.agent_id ? sName(c.agent_id) : '', dFull(x.last), x.days, x.n, x.s, `${r}-${fq}-${m}`, seg(r, fq, m)], { id: x.id, a: 'cEdit', o: SEG.indexOf(seg(r, fq, m)) }); })
        .sort((a, b) => a.o - b.o || b[5] - a[5])];
    out.rfm.x = insRfm(out.rfm[2]);
    const X = R.x && !R.x.err ? R.x : null;
    if (X) {
      // shops: debt at the start, took, gave back, paid, debt at the end (a row opens the shop's act)
      out.turn = ["Do'konlar aylanmasi", ["Do'kon", 'Agent', "Davr boshidagi qarz", "Olgan (yetkazilgan)", 'Qaytargan', "To'lagan", "Davr oxiridagi qarz"],
        X.turn.filter(t => byAg(M.clients.get(t.id))).map(t => { const c = M.clients.get(t.id), e = +t.op + +t.s - +t.r - +t.p; return Object.assign([c?.name || '—', c?.agent_id ? sName(c.agent_id) : '', +t.op, +t.s, +t.r, +t.p, e], { id: t.id, a: 'hAct' }); })
          .sort((a, b) => b[6] - a[6])];
      out.turn.x = insTurn(out.turn[2]);
      // chains: the same per-shop figures as the turnover; a branch's line opens its act, the chain's line its branches
      if (HAS.chain) out.chain = chainTable(X.turn);
      out.driver = ['Dostavshiklar', ['Dostavshik', 'Yetkazilgan buyurtmalar', "Summa, so'm", "Do'konlar", 'Yetkazgan kunlari', 'Qaytarib olgan', "Qaytarish summasi, so'm", "Yig'gan naqd pul, so'm"],
        X.driver.map(x => [sName(x.id), +x.n, +x.s, +x.akb, +x.days, +x.rn, +x.rs, +x.cash]).sort((a, b) => b[2] - a[2])];
      out.driver.x = insDriver(out.driver[2]);
      out.refuse = ['Buyurtmasiz tashriflar', ['Sana', "Do'kon", 'Xodim', 'Natija', 'Izoh'],
        X.refuse.filter(v => !f.ag || v.st === f.ag).map(v => Object.assign([dFull(v.d), cName(v.c), v.st ? sName(v.st) : '—', v.r || '—', v.n || ''], { id: v.c, a: 'cEdit' }))];
      { const vis = (X.visits || []).filter(v => !f.ag || v.st === f.ag); out.refuse.x = insRefuse(out.refuse[2], sum(vis, v => v.n), sum(vis, v => v.ord)); }
      out.move = ['Ombor harakati', ['Mahsulot', 'Davr boshida', 'Kirim', 'Qaytib kelgan', 'Sanoqda ortiqcha', "Sotilgan (yetkazilgan va yo'lda, bonus bilan)", 'Almashtirishga berilgan', 'Hisobdan chiqarilgan', 'Sanoqda kam', 'Davr oxirida'],
        X.move.map(m => [M.products.get(m.id)?.name || '—', +m.op, +m.rin, +m.rret, +m.rcnt, +m.oord, +m.oex, +m.owo, +m.ocnt, +m.op + +m.rin + +m.rret + +m.rcnt - +m.oord - +m.oex - +m.owo - +m.ocnt])];
      out.move.x = insMove(out.move[2]);
      if (HAS.sup) out.sup = ['Yetkazib beruvchilar', ['Yetkazib beruvchi', 'Davr boshidagi qarzimiz', 'Olingan mol', "To'langan", 'Davr oxiridagi qarzimiz'],
        X.sup.filter(x => +x.op || +x.b || +x.p).map(x => Object.assign([supName(x.id), +x.op, +x.b, +x.p, +x.op + +x.b - +x.p], { id: x.id, a: 'hSupAct' })).sort((a, b) => b[4] - a[4])];
      if (out.sup) out.sup.x = insSup(out.sup[2]);
    }
  }
  const G = [...D.aging.values()].filter(r => byAg(M.clients.get(r.client_id))).sort((a, b) => (+b.older + +b.d60) - (+a.older + +a.d60) || b.debt - a.debt);
  out.debt = ['Qarzlar yoshi', ["Do'kon", 'Agent', "Qarz, so'm", '0–7 kun', '8–30 kun', '31–60 kun', '60 kundan ko\'p', 'Eng eski yetkazish'],
    G.map(r => { const c = M.clients.get(r.client_id); return [c?.name || '—', c?.agent_id ? sName(c.agent_id) : '', +r.debt, +r.d7, +r.d30, +r.d60, +r.older, r.oldest ? dFull(r.oldest) : 'ilovadan oldin']; })];
  out.debt.x = insDebt(out.debt[2]);
  const lim = addDays(today(), -f.sleep);
  const SL = D.clients.filter(c => c.active !== false && !c.merged_into && byAg(c) && (!D.lastOrd.get(c.id) || D.lastOrd.get(c.id) < lim))
    .sort((a, b) => (D.lastOrd.get(b.id) || '').localeCompare(D.lastOrd.get(a.id) || ''));
  out.sleep = ["Uxlab qolgan do'konlar", ["Do'kon", 'Hudud', 'Agent', 'Telefon', 'Oxirgi buyurtma', "Qarz, so'm"],
    SL.map(c => [c.name, c.district || '', c.agent_id ? sName(c.agent_id) : '', c.phone || '', D.lastOrd.get(c.id) ? dFull(D.lastOrd.get(c.id)) : 'hech qachon', Math.round(debtOf(c.id))])];
  out.sleep.x = insSleep(out.sleep[2], f.sleep);
  if (HAS.eq) out.equip = ['Jihozlar', ['Jihoz', 'Seriya raqami', 'Qayerda', 'Agent', 'Qachondan', 'Holat', 'Izoh'],
    D.equip.filter(e => e.state !== 'off').map(e => { const c = e.client_id ? M.clients.get(e.client_id) : null; return Object.assign([e.name, e.serial || '', eqWhere(e), c?.agent_id ? sName(c.agent_id) : '', e.since ? dFull(e.since) : '', EQS[e.state][1], e.note || ''], { id: e.id, a: 'eqOpen' }); })];
  if (out.equip) out.equip.x = insEquip(out.equip[2]);
  // cash differences of the period, coloured like on their own screen (a row keeps its colour as .cls)
  if (HAS.promo && EF.data && EF.k === efKey()) { const E = efTables(); for (const [k] of EFV) out['eff_' + k] = E[k]; out.eff = E[f.ek] || E.sum; }
  if (HAS.road && RD.data && RD.k === rdKey()) { const E = rdTables(); for (const [k] of RDV) out['road_' + k] = E[k]; out.road = E[f.rk] || E.dr; }
  if (HAS.qb && QR.data && QR.k === rdKey()) { const E = qrTables(); for (const [k] of QRV) out['rq_' + k] = E[k]; out.rq = E[f.qv] || E.prod; }
  if (HAS.col && IC.data && IC.k === rdKey()) out.ink = icTable();
  if (HAS.iss) out.farq = ['Kassa farqlari', ISS_H, D.iss.filter(x => x.date >= f.from && x.date <= f.to).map(x => Object.assign(issRow(x), { cls: 'iss-' + x.status, id: x.id }))];
  if (out.farq) { const l = out.farq[2], sh = sum(l.filter(r => r[5] < 0), r => -r[5]), open = l.filter(r => r.cls !== 'iss-resolved').length;
    out.farq.x = !l.length ? [['ok', "Shu davrda kassa farqi yo'q."]] : [[sh > 0.5 ? 'warn' : '', `${l.length} ta farq, kamomad jami ${fm(sh)} so'm.`], [open ? 'bad' : 'ok', open ? `${open} tasi hali hal qilinmagan.` : 'Hammasi hal qilingan.']]; }
  return out;
}

/* ---------- the road: each driver's km by GPS and by the route, fuel, goods, and whether GPS saw the shops ---------- */
const RD = { k: '', at: 0, data: null, err: '', busy: null };
const rdKey = () => `${S.f.h.from}|${S.f.h.to}`;
function rdLoad() {
  const f = S.f.h, k = rdKey(), fresh = Date.now() - RD.at < (RD.err ? 30e3 : 10 * 60e3);
  if (RD.k === k && (RD.busy || fresh)) return RD.busy || Promise.resolve();
  if (RD.k !== k) RD.data = null;
  Object.assign(RD, { k, at: Date.now(), err: '' });
  if ((new Date(f.to) - new Date(f.from)) / 864e5 > 92) { RD.err = "Yo'l hisoboti 3 oygacha bo'lgan davr uchun: davrni qisqartiring."; return Promise.resolve(); }
  return RD.busy = q(sb.rpc('drive_report', { d1: f.from, d2: f.to }))
    .then(d => { if (RD.k === k) RD.data = d; },
      e => { if (RD.k === k) RD.data = null, RD.err = /Could not find|schema cache|does not exist/i.test(e.message) ? "Bu hisobot uchun bazani yangilash kerak: Supabase'da «10-yol-va-sinov.sql» faylini ishga tushiring." : e.message; })
    .finally(() => { if (RD.k === k) RD.busy = null; if (S.view === 'hisobot' && S.f.h.tab === 'road' && sheet.hidden) render(); });
}
const RDV = [['dr', 'Dostavshiklar'], ['day', 'Kunlar'], ['wk', 'Haftalar']];
const durTxt = m => m >= 60 ? `${Math.floor(m / 60)} soat${Math.round(m % 60) ? ' ' + Math.round(m % 60) + ' daq' : ''}` : `${Math.round(m)} daq`;
// what is wrong with a driver's day: red — a delivery whose shop the GPS track never came near; amber — GPS off,
// far more km than the route, or delivered while away from the shop
function rdFlags(x) {
  const L = [], r = +x.km > 0 && +x.rkm > 0 ? x.km / x.rkm : null;
  if (x.far > 0) L.push(['bad', `${x.far} ta do'konga GPS bo'yicha bormagan`]);
  if (x.n > 0 && x.pts < 10) L.push(['warn', "GPS yo'q"]);
  else if (x.gap >= 45) L.push(['warn', `GPS ${durTxt(x.gap)} uzilgan`]);
  if (r != null && r > 1.3 && x.km - x.rkm >= 5) L.push(['warn', `marshrutdan ${Math.round((r - 1) * 100)}% ko'p yurgan (+${kmTxt(x.km - x.rkm)} km)`]);
  if (x.nv > 0) L.push(['warn', `${x.nv} ta yetkazish do'kondan uzoqda belgilangan`]);
  return { L, bad: L.some(y => y[0] === 'bad'), warn: L.length > 0 };
}
// days added up; GPS against the route only over the days that have both (a day without GPS would pull it down)
function rdSum(l) {
  const a = { days: 0, n: 0, akb: 0, q: 0, s: 0, rn: 0, rq: 0, rs: 0, xn: 0, xq: 0, xs: 0, km: 0, rkm: 0, kmb: 0, rkmb: 0, ok: 0, nv: 0, far: 0, ng: 0, fuel: 0, lit: 0, car: 0, gapd: 0, longd: 0, bad: 0 };
  for (const x of l) {
    if (x.n > 0 || +x.km >= 1) a.days++;
    for (const k of ['n', 'akb', 'q', 's', 'rn', 'rq', 'rs', 'xn', 'xq', 'xs', 'km', 'rkm', 'ok', 'nv', 'far', 'ng', 'fuel', 'lit', 'car']) a[k] += +x[k] || 0;
    if (+x.km > 0 && +x.rkm > 0) { a.kmb += +x.km; a.rkmb += +x.rkm; if (x.km / x.rkm > 1.3 && x.km - x.rkm >= 5) a.longd++; }
    if (x.n > 0 && (x.pts < 10 || x.gap >= 45)) a.gapd++;
    if (x.far > 0) a.bad++;
  }
  return a;
}
const rdPct = (a, b) => b > 0 ? (a >= b ? '+' : '−') + Math.abs(Math.round((a / b - 1) * 100)) + '%' : '—';
function rdTables() {
  const R = RD.data, f = S.f.h, out = {}; if (!R) return out;
  const days = (R.days || []).filter(x => x.st), by = new Map();
  for (const x of days) { if (!by.has(x.st)) by.set(x.st, []); by.get(x.st).push(x); }
  const perKm = (v, a) => a.km >= 1 && v ? Math.round(v / a.km) : '—', l100 = a => a.km >= 1 && a.lit ? Math.round(a.lit / a.km * 1000) / 10 : '—';
  const D1 = [...by].map(([st, l]) => ({ st, a: rdSum(l) })).sort((x, y) => y.a.s - x.a.s || y.a.km - x.a.km);
  out.dr = ["Yo'l va yoqilg'i", ['Dostavshik', 'Ish kuni', 'Yetkazish', "Do'konga borgan", 'Mahsulot, dona', "Summa, so'm", 'Qaytarib olgan, dona', "Qaytarish, so'm", 'Almashtirgan, dona', "Almashtirish, so'm",
    "GPS bo'yicha, km", "Marshrut bo'yicha, km", 'GPS / marshrut', "Yoqilg'i, so'm", 'Litr', "1 km, so'm", 'L / 100 km', "Yoqilg'i / savdo", "Ta'mir va b., so'm",
    'Joyida tasdiqlangan', 'Uzoqda belgilangan', "GPS bo'yicha bormagan", "GPS o'chiq paytda yetkazgan", 'GPS uzilgan kun', "Ko'p yurgan kun"],
    D1.map(({ st, a }) => Object.assign([sName(st), a.days, a.n, a.akb, a.q, a.s, a.rq, a.rs, a.xq, a.xs, Math.round(a.km), Math.round(a.rkm), a.rkmb ? rdPct(a.kmb, a.rkmb) : '—',
      a.fuel, Math.round(a.lit * 10) / 10, perKm(a.fuel, a), l100(a), a.s && a.fuel ? pc1(a.fuel / a.s) : '—', a.car, a.ok, a.nv, a.far, a.ng, a.gapd, a.longd],
      { id: st, a: 'rdSt', cls: a.far ? 'iss-new' : a.gapd || a.longd || a.nv ? 'iss-explained' : '' }))];
  out.dr.x = insRoad(D1, R);
  const rs = by.has(f.rs) ? f.rs : '', fl = days.filter(x => !rs || x.st === rs);
  out.day = ["Yo'l - kunlar", ['Sana', 'Dostavshik', 'Yetkazish', "Do'konga borgan", 'Mahsulot, dona', "Summa, so'm", 'Ish vaqti', "GPS bo'yicha, km", "Marshrut bo'yicha, km", 'GPS / marshrut',
    "Yoqilg'i, so'm", 'Qaytarib olgan, dona', 'Almashtirgan, dona', 'Joyida tasdiqlangan', 'Holat'],
    fl.slice().sort((a, b) => b.d.localeCompare(a.d) || sName(a.st).localeCompare(sName(b.st))).map(x => { const F = rdFlags(x); return Object.assign([dFull(x.d), sName(x.st), x.n, x.akb, +x.q, +x.s,
      x.t1 ? `${hm(x.t1)}–${hm(x.t2)}` : '—', Math.round(x.km * 10) / 10, Math.round(x.rkm * 10) / 10, +x.km > 0 && +x.rkm > 0 ? rdPct(+x.km, +x.rkm) : '—', +x.fuel, +x.rq, +x.xq,
      x.n ? `${x.ok} / ${x.n}` : '—', F.L.map(y => y[1]).join('; ') || (x.n ? 'joyida' : '')], { id: x.st + '|' + x.d, a: 'rdDay', cls: F.bad ? 'iss-new' : F.warn ? 'iss-explained' : '' }); })];
  out.day.x = rs ? insRoad(D1.filter(x => x.st === rs), R) : out.dr.x;
  const mon = d => addDays(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)), W = new Map();
  for (const x of fl) { const k = mon(x.d) + '|' + x.st; if (!W.has(k)) W.set(k, []); W.get(k).push(x); }
  out.wk = ["Yo'l - haftalar", ['Hafta', 'Dostavshik', 'Ish kuni', 'Yetkazish', "Summa, so'm", "GPS bo'yicha, km", "Marshrut bo'yicha, km", 'GPS / marshrut', "Yoqilg'i, so'm", 'Litr', "1 km, so'm", 'L / 100 km',
    'Kuniga km', "GPS bo'yicha bormagan", 'GPS uzilgan kun', "Ko'p yurgan kun"],
    [...W].sort((a, b) => b[0].localeCompare(a[0])).map(([k, l]) => { const [w, st] = k.split('|'), a = rdSum(l), e = addDays(w, 6);
      return Object.assign([`${dFull(w < f.from ? f.from : w).slice(0, 5)}–${dFull(e > f.to ? f.to : e).slice(0, 5)}`, sName(st), a.days, a.n, a.s, Math.round(a.km), Math.round(a.rkm), a.rkmb ? rdPct(a.kmb, a.rkmb) : '—',
        a.fuel, Math.round(a.lit * 10) / 10, perKm(a.fuel, a), l100(a), a.days ? Math.round(a.km / a.days) : 0, a.far, a.gapd, a.longd], { id: st, a: 'rdSt', cls: a.far ? 'iss-new' : a.gapd || a.longd ? 'iss-explained' : '' }); })];
  out.wk.x = out.day.x;
  return out;
}
function insRoad(D1, R) {
  const A = D1.filter(x => x.a.n > 0 || x.a.km >= 1), L = [];
  if (!A.length) return [['', "Shu davrda dostavshiklarning yetkazishi ham, GPS yo'li ham yo'q."]];
  const T = A.reduce((t, x) => { for (const k in x.a) t[k] = (t[k] || 0) + x.a[k]; return t; }, {});
  L.push(['', `Jami ${fm(T.n)} ta yetkazish, GPS bo'yicha ${kmTxt(T.km)} km${T.fuel ? `, yoqilg'i ${fm(T.fuel)} so'm (1 km — ${T.km >= 1 ? fm(T.fuel / T.km) : '—'} so'm, savdoning ${T.s ? pc1(T.fuel / T.s) : '—'})` : ''}.`]);
  const top = hiOf(A, x => x.a.km); if (A.length > 1 && top.a.km >= 1) L.push(['', `Eng ko'p yurgan: ${sName(top.st)} — ${kmTxt(top.a.km)} km, kuniga o'rtacha ${kmTxt(top.a.km / Math.max(top.a.days, 1))} km.`]);
  // fuel per km against the other drivers
  const F = A.filter(x => x.a.km >= 30 && x.a.fuel > 0);
  if (F.length > 1) for (const x of F) {
    const o = F.filter(y => y !== x), ok = sum(o, y => y.a.fuel) / sum(o, y => y.a.km), my = x.a.fuel / x.a.km;
    if (my > ok * 1.2) L.push(['warn', `${sName(x.st)}: 1 km ga ${fm(my)} so'm, boshqalarda o'rtacha ${fm(ok)} — ${rdPct(my, ok)}${x.a.lit ? ` (${String(Math.round(x.a.lit / x.a.km * 1000) / 10).replace('.', ',')} l / 100 km)` : ''}. Yoqilg'i chekini va mashinani tekshiring.`]);
  }
  for (const x of A) {
    const nm = sName(x.st), a = x.a;
    if (a.far) L.push(['bad', `${nm}: ${a.far} ta yetkazishda GPS yo'li do'kon yoniga bormagan (${a.bad} kun) — o'sha kunlarni xaritada tekshiring.`]);
    if (a.rkmb && a.kmb / a.rkmb > 1.2) L.push(['warn', `${nm}: GPS bo'yicha marshrutdan ${rdPct(a.kmb, a.rkmb)} ko'p yurgan${a.longd ? `, ${a.longd} kun 30% dan ortiq` : ''} — yo'ldan tashqari qatnovlar bo'lishi mumkin.`]);
    else if (a.longd) L.push(['warn', `${nm}: ${a.longd} kun marshrutdan 30% dan ko'p yurgan — yo'ldan tashqari qatnovlar bo'lishi mumkin.`]);
    if (a.nv) L.push(['warn', `${nm}: ${a.nv} ta yetkazish do'kondan uzoqda turib belgilangan.`]);
    if (a.gapd) L.push(['warn', `${nm}: ${a.gapd} kun yetkazish paytida GPS uzilgan yoki yo'q${a.ng ? ` (${a.ng} ta yetkazish GPS o'chiq paytda)` : ''} — telefon o'chirilgan yoki ilova yopilgan.`]);
  }
  if (!T.far && !T.gapd && !T.longd && !T.nv && T.n) L.push(['ok', "GPS bo'yicha hamma yetkazishlar do'kon yonida, uzilishlar va ortiqcha qatnovlar yo'q."]);
  if (!T.fuel) L.push(['', "Yoqilg'i xarajatini dostavshik bilan yozing (Kassa → Xarajat → «Mashina»): shunda 1 km narxi va 100 km ga litr chiqadi."]);
  if (!R.depot) L.push(['warn', "Ombor joylashuvi Sozlamalarda belgilanmagan: marshrut bo'yicha km ombordan birinchi do'kongacha va qaytish yo'lini hisobga olmaydi."]);
  return L;
}
// above the table: which cut, which driver, and the totals
function rdHead() {
  const f = S.f.h, ids = [...new Set((RD.data?.days || []).map(x => x.st))], rs = ids.includes(f.rs) ? f.rs : '';
  const sel = `<div class="tools"><div class="seg" role="group" aria-label="Kesim">${RDV.map(([k, t]) => `<button data-a="hRk" data-id="${k}" class="${f.rk === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${f.rk !== 'dr' ? `<label class="fld"><span>Dostavshik</span><select id="h_rs">${opts(ids.map(id => [id, sName(id)]), rs, 'Hammasi')}</select></label>` : ''}</div>`;
  if (RD.err) return sel + `<p class="note red">${esc(RD.err)}</p>`;
  if (!RD.data) return sel + '<p class="mut">Hisoblanmoqda…</p>';
  const T = rdSum((RD.data.days || []).filter(x => f.rk === 'dr' || !rs || x.st === rs));
  return sel + `<p class="sumline"><span>Yetkazish: <b>${fm(T.n)}</b></span><span>GPS bo'yicha: <b>${kmTxt(T.km)} km</b></span><span>Marshrut bo'yicha: <b>${kmTxt(T.rkm)} km</b></span>
    <span>Yoqilg'i: <b>${fm(T.fuel)}</b>${T.km >= 1 && T.fuel ? ` (1 km — ${fm(T.fuel / T.km)})` : ''}</span><span>Qaytarib olgan: <b>${fm(T.rq)}</b> dona</span><span>Almashtirgan: <b>${fm(T.xq)}</b> dona</span>
    <span>GPS bo'yicha bormagan: <b class="${T.far ? 'red' : ''}">${fm(T.far)}</b></span><span>GPS uzilgan kun: <b>${fm(T.gapd)}</b></span></p>`;
}

/* ---------- the goods taken back from shops and their taking in at the warehouse (0021) ---------- */
const QR = { k: '', at: 0, data: null, err: '', busy: null };
const QRV = [['prod', 'Mahsulotlar'], ['shop', "Do'konlar"], ['dr', 'Dostavshiklar'], ['short', 'Kam chiqqanlar']];
function qrLoad() {
  const f = S.f.h, k = rdKey(), fresh = Date.now() - QR.at < (QR.err ? 30e3 : 10 * 60e3);
  if (QR.k === k && (QR.busy || fresh)) return QR.busy || Promise.resolve();
  if (QR.k !== k) QR.data = null;
  Object.assign(QR, { k, at: Date.now(), err: '' });
  if ((new Date(f.to) - new Date(f.from)) / 864e5 > 1100) { QR.err = "Bu hisobot 3 yilgacha bo'lgan davr uchun: davrni qisqartiring."; return Promise.resolve(); }
  return QR.busy = q(sb.rpc('ret_report', { d1: f.from, d2: f.to }))
    .then(d => { if (QR.k === k) QR.data = d; },
      e => { if (QR.k === k) QR.data = null, QR.err = /Could not find|schema cache|does not exist/i.test(e.message) ? "Bu hisobot uchun bazani yangilash kerak: Supabase'da «21-qabul.sql» faylini ishga tushiring." : e.message; })
    .finally(() => { if (QR.k === k) QR.busy = null; if (S.view === 'hisobot' && S.f.h.tab === 'rq' && sheet.hidden) render(); });
}
function qrTables() {
  const R = QR.data, out = {}; if (!R) return out;
  const F = ['q', 'g', 'b', 'l', 'ls', 'w'], L = (R.lines || []).map(x => ({ ...x, ...Object.fromEntries(F.map(f => [f, +x[f] || 0])) }));
  const agg = key => [...qbBy(L, key).values()].map(l => ({ x: l[0], ...Object.fromEntries(F.map(f => [f, sum(l, y => y[f])])) }));
  const H = ['Olindi', 'Sotuvga', 'Brak', 'Kam', "Kam, so'm", 'Mashinada'], V = a => [a.q, a.g, a.b, a.l, Math.round(a.ls), a.w];
  const pn = id => M.products.get(id)?.name || '—', ps = (a, b) => (M.products.get(a.x.p)?.sort ?? 0) - (M.products.get(b.x.p)?.sort ?? 0);
  out.prod = ['Qaytgan mollar', ['Mahsulot', ...H], agg(x => x.p).sort(ps).map(a => [pn(a.x.p), ...V(a)])];
  out.shop = ["Qaytgan mollar - do'konlar", ["Do'kon", 'Mahsulot', ...H], agg(x => x.c + '|' + x.p).sort((a, b) => cName(a.x.c).localeCompare(cName(b.x.c)) || ps(a, b)).map(a => Object.assign([cName(a.x.c), pShort(a.x.p), ...V(a)], { id: a.x.c, a: 'cEdit' }))];
  out.dr = ['Qaytgan mollar - dostavshiklar', ['Dostavshik', 'Mahsulot', ...H], agg(x => (x.dr || '-') + '|' + x.p).sort((a, b) => (a.x.dr ? sName(a.x.dr) : '').localeCompare(b.x.dr ? sName(b.x.dr) : '') || ps(a, b)).map(a => [a.x.dr ? sName(a.x.dr) : 'Ofis', pShort(a.x.p), ...V(a)])];
  out.short = ['Kam chiqqanlar', ['Qabul sanasi', 'Qabul', 'Dostavshik', "Do'kon", 'Qaytarish', 'Mahsulot', 'Kam', "Kam, so'm", 'Sababi', 'Kim qabul qildi'],
    (R.short || []).map(s => Object.assign([dFull(s.d), s.no, s.dr ? sName(s.dr) : 'Ofis', cName(s.c), s.rno, pShort(s.p), +s.l, Math.round(+s.ls), s.n || '', s.by ? sName(s.by) : ''], { cls: 'iss-new' }))];
  const T = k => sum(L, x => x[k]), x = [];
  if (T('l') > 1e-9) x.push(['bad', `Kam chiqqan: ${fmq(T('l'))} (${fm(T('ls'))} so'm tannarxda) — kim, qaysi do'kondan va nega: «Kam chiqqanlar».`]);
  if (T('b') > 1e-9) x.push(['warn', `Brak: ${fmq(T('b'))} — olinganining ${pc1(T('b') / (T('q') || 1))}. Brak ombori «Ombor»da.`]);
  if (T('w') > 1e-9) x.push(['warn', `Mashinalarda hali ${fmq(T('w'))}: omborga qabul qilinmagan.`]);
  if (T('q') > 1e-9 && T('l') < 1e-9 && T('w') < 1e-9) x.push(['ok', "Olingan hamma mollar omborga qabul qilingan, kam chiqmagan."]);
  out.prod.x = x;
  return out;
}
function qrHead() {
  const f = S.f.h, sel = `<div class="tools"><div class="seg" role="group" aria-label="Kesim">${QRV.map(([k, t]) => `<button data-a="hQv" data-id="${k}" class="${f.qv === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  if (QR.err) return sel + `<p class="note red">${esc(QR.err)}</p>`;
  if (!QR.data) return sel + '<p class="mut">Hisoblanmoqda…</p>';
  const L = QR.data.lines || [], s = k => sum(L, x => x[k]);
  return sel + `<p class="sumline"><span>Olindi: <b>${fmq(s('q'))}</b></span><span>Sotuvga: <b>${fmq(s('g'))}</b></span><span>Brak: <b>${fmq(s('b'))}</b></span><span>Kam: <b class="${s('l') > 1e-9 ? 'red' : ''}">${fmq(s('l'))}</b> (${fm(s('ls'))} so'm)</span><span>Mashinada: <b>${fmq(s('w'))}</b></span></p>`;
}


/* ---------- cash collection report (0022): the period's assignments, by the day they were for ---------- */
const IC = { k: '', at: 0, data: null, err: '', busy: null };
function icLoad() {
  const f = S.f.h, k = rdKey(), fresh = Date.now() - IC.at < (IC.err ? 30e3 : 5 * 60e3);
  if (IC.k === k && (IC.busy || fresh)) return IC.busy || Promise.resolve();
  if (IC.k !== k) IC.data = null;
  Object.assign(IC, { k, at: Date.now(), err: '' });
  return IC.busy = all(() => sb.from('collections').select('*').gte('date', f.from).lte('date', f.to).order('date').order('created_at').order('id'))
    .then(d => { if (IC.k === k) IC.data = d; },
      e => { if (IC.k === k) IC.data = null, IC.err = /bazani yangilash/i.test(e.message) ? "Bu hisobot uchun bazani yangilash kerak: Supabase'da «22-inkassa.sql» faylini ishga tushiring." : e.message; })
    .finally(() => { if (IC.k === k) IC.busy = null; if (S.view === 'hisobot' && S.f.h.tab === 'ink' && sheet.hidden) render(); });
}
// money taken counts while its payment stands (a payment deleted since is not money taken)
const icGot = x => x.status === 'done' && x.payment_id ? +x.got : 0;
const icRows = () => (IC.data || []).filter(x => !S.f.h.icd || x.driver_id === S.f.h.icd);
function icTable() {
  const L = icRows(), act = L.filter(x => x.status !== 'cancelled'), asked = sum(act, x => +x.amount), got = sum(L, icGot);
  const t = ['Inkassatsiya', ['Kun', 'Dostavshik', "Do'kon", 'Natija', "Topshirilgan, so'm", "Olindi, so'm", 'Joy', 'Sabab / izoh'],
    L.map(x => Object.assign([dFull(x.date), sName(x.driver_id), cName(x.client_id), colStT(x), Math.round(+x.amount), Math.round(icGot(x)), colPlaceT(x), x.reason || x.note || ''],
      { cls: x.far || colNoGps(x) || x.status === 'failed' || (x.status === 'done' && !x.payment_id) ? 'iss-new' : x.status === 'done' && +x.got < +x.amount - 0.5 ? 'iss-explained' : '' }))];
  const fail = L.filter(x => x.status === 'failed'), far = L.filter(x => x.far), gone = L.filter(x => x.status === 'done' && !x.payment_id), open = L.filter(x => x.status === 'open'), x = [];
  if (!act.length) x.push(['ok', 'Shu davrda inkassatsiya topshirilmagan.']);
  else x.push([got >= asked - 0.5 ? 'ok' : 'warn', `Topshirilgan ${fm(asked)} so'mdan ${fm(got)} so'm olindi (${asked ? pc1(got / asked) : '—'}).`]);
  if (fail.length) x.push(['warn', `${fail.length} ta do'kondan olinmadi: ${[...new Set(fail.map(y => String(y.reason || '').split(' — ')[0]))].join(', ')}.`]);
  if (far.length) x.push(['bad', `${far.length} tasi do'kondan uzoqda turib yozilgan — tekshiring.`]);
  { const ng = L.filter(colNoGps).length; if (ng) x.push(['bad', `${ng} tasi joylashuvsiz yozilgan (telefonda GPS o'chiq yoki ruxsat berilmagan) — tekshiring.`]); }
  if (gone.length) x.push(['warn', `${gone.length} tasining to'lovi keyin o'chirilgan.`]);
  if (open.length) x.push(['', `${open.length} tasi hali ochiq.`]);
  t.x = x;
  return t;
}
function icHead() {
  const f = S.f.h, sel = `<div class="tools"><label class="fld"><span>Dostavshik</span><select id="h_icd">${opts(staffBy('driver').map(s => [s.id, s.name]), f.icd || '', 'Hammasi')}</select></label></div>`;
  if (IC.err) return sel + `<p class="note red">${esc(IC.err)}</p>`;
  if (!IC.data) return sel + '<p class="mut">Hisoblanmoqda…</p>';
  const L = icRows(), act = L.filter(x => x.status !== 'cancelled'), done = L.filter(x => icGot(x) > 0), part = done.filter(x => +x.got < +x.amount - 0.5), fail = L.filter(x => x.status === 'failed'), far = L.filter(x => x.far);
  return sel + `<p class="sumline"><span>Topshirildi: <b>${act.length}</b> ta · ${fm(sum(act, x => x.amount))} so'm</span><span>Olindi: <b>${done.length}</b> ta · ${fm(sum(done, icGot))} so'm</span><span>Qisman: <b>${part.length}</b></span><span>Ololmadi: <b class="${fail.length ? 'red' : ''}">${fail.length}</b></span><span>Uzoqda yozilgan: <b class="${far.length ? 'red' : ''}">${far.length}</b></span>${L.some(colNoGps) ? `<span>Joylashuvsiz: <b class="red">${L.filter(colNoGps).length}</b></span>` : ''}<span>Ochiq: <b>${L.filter(x => x.status === 'open').length}</b></span></p>`;
}
/* ---------- what the promotions did: sales against the period before, debts, how fast shops pay ---------- */
const EF = { k: '', at: 0, data: null, err: '', busy: null };
// read when its tab is opened (or for Excel); the period to compare with is the one «Solishtirish» uses
function efKey() { const f = S.f.h; if (f.r) [f.from, f.to] = hPer(f.r); return [f.from, f.to, ...hPrevP(f)].join('|'); }
function efLoad() {
  const f = S.f.h, k = efKey(), fresh = Date.now() - EF.at < (EF.err ? 30e3 : 10 * 60e3);
  if (EF.k === k && (EF.busy || fresh)) return EF.busy || Promise.resolve();
  const [, , p1, p2] = k.split('|');
  if (EF.k !== k) EF.data = null;
  Object.assign(EF, { k, at: Date.now(), err: '' });
  return EF.busy = q(sb.rpc('promo_effect', { d1: f.from, d2: f.to, p1, p2 }))
    .then(d => { if (EF.k === k) EF.data = { ...d, p1, p2 }; },
      e => { if (EF.k === k) EF.data = null, EF.err = /Could not find|schema cache|does not exist/i.test(e.message) ? "Bu hisobot uchun bazani yangilash kerak: Supabase'da «9-aksiya-samarasi.sql» faylini ishga tushiring." : e.message; })
    .finally(() => { if (EF.k === k) EF.busy = null; if (S.view === 'hisobot' && S.f.h.tab === 'eff' && sheet.hidden) render(); });
}
const EFK = ['sc', 'sp', 'pc', 'pp', 'n', 'np', 'm', 'mp', 'bq', 'bv', 'bc', 'dc', 'bqp', 'bcp', 'dcp', 'b0', 'bp', 'b1', 'b2', 'av', 'avp', 'a0', 'a1', 'paid',
  'pa', 'pk', 'pf', 'pw', 'na', 'nk', 'nf', 'nw', 'pap', 'pkp', 'pfp', 'pwp', 'nap', 'nkp', 'nfp', 'nwp'];
const efPct = v => v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '') + pc1(v);
const efSh = (a, b) => b ? pc1(a / b) : '—';
const efDays = v => v == null || !isFinite(v) ? '—' : `${Math.round(v * 10) / 10} kun`;
// shop rows added up; the comparison groups are the shops that bought in both periods, with and without a promotion now
function efCalc(rows, L) {
  const a = Object.fromEntries(EFK.map(k => [k, 0])); Object.assign(a, { shops: 0, cG: 0, cN: 0, gsc: 0, gsp: 0, nsc: 0, nsp: 0, gcost: 0 });
  for (const r of rows) {
    a.shops++; for (const k of EFK) a[k] += +r[k] || 0;
    if (+r.sc > 0 && +r.sp > 0) { if (+r.m > 0) { a.cG++; a.gsc += +r.sc; a.gsp += +r.sp; a.gcost += (+r.bc || 0) + (+r.dc || 0); } else { a.cN++; a.nsc += +r.sc; a.nsp += +r.sp; } }
  }
  const g = (x, y) => y ? x / y - 1 : null, gG = g(a.gsc, a.gsp), gN = g(a.nsc, a.nsp), cost = a.bc + a.dc;
  return { ...a, gr: g(a.sc, a.sp), grp: g(a.pc, a.pp), cost, costp: a.bcp + a.dcp, gG, gN, extra: gG != null && gN != null ? a.gsp * (gG - gN) : null,
    dso: a.sc ? a.a1 / (a.sc / L.c) : null, dsop: a.sp ? a.a0 / (a.sp / L.p) : null,
    payP: a.pa ? a.pk / a.pa : null, dayP: a.pf ? a.pw / a.pf : null, payN: a.na ? a.nk / a.na : null, dayN: a.nf ? a.nw / a.nf : null,
    payPp: a.pap ? a.pkp / a.pap : null, dayPp: a.pfp ? a.pwp / a.pfp : null, payNp: a.nap ? a.nkp / a.nap : null, dayNp: a.nfp ? a.nwp / a.nfp : null };
}
const EFH = ["Savdo, so'm", "Oldingi davr, so'm", "O'sish", 'Aksiyali savdo ulushi', "Aksiya xarajati, so'm", 'Xarajat / savdo', "Aksiya olgan do'konlar o'sishi",
  "Olmaganlar o'sishi", "Taxminiy qo'shimcha savdo, so'm", "Qarz davr boshida, so'm", "Qarz davr oxirida, so'm", "Qarz o'zgarishi, so'm", 'Undirish muddati',
  'Oldingi davrda', "Aksiyali buyurtmalar to'langan", "Boshqalari to'langan", "Aksiyali: o'rtacha to'lash", "Boshqalari: o'rtacha to'lash"];
const efRow = (name, x) => [name, x.sc, x.sp, efPct(x.gr), efSh(x.pc, x.sc), x.cost, efSh(x.cost, x.sc), efPct(x.gG), efPct(x.gN), x.extra == null ? '—' : Math.round(x.extra),
  x.b1, x.b2, x.b2 - x.b1, efDays(x.dso), efDays(x.dsop), x.payP == null ? '—' : pc1(x.payP), x.payN == null ? '—' : pc1(x.payN), efDays(x.dayP), efDays(x.dayN)];
// every table of «Aksiya samarasi»: the summary, by agent, supervisor, district and product
function efTables() {
  const E = EF.data, L = E.len, T = efCalc(E.shop, L), ch = (a, b) => a == null || b == null ? '' : efPct(b ? a / b - 1 : null);
  const dd = (a, b) => a == null || b == null ? '' : `${a - b >= 0 ? '+' : '−'}${Math.abs(Math.round((a - b) * 10) / 10)} kun`;
  const sumT = ['Aksiya samarasi', ["Ko'rsatkich", `Shu davr, ${dFull(S.f.h.from)}–${dFull(L.ce)}`, `Oldingi, ${dFull(E.p1)}–${dFull(L.pe || E.p2)}`, "O'zgarish"], [
    ['Savdo (yetkazilgan buyurtmalar)', T.sc, T.sp, efPct(T.gr)],
    ['Aksiyali buyurtmalardagi savdo (bonus yoki chegirma bilan)', T.pc, T.pp, efPct(T.grp)],
    ['Aksiyali savdo ulushi', efSh(T.pc, T.sc), efSh(T.pp, T.sp), ''],
    ['Buyurtmalar: aksiyali / hammasi', `${fm(T.m)} / ${fm(T.n)}`, `${fm(T.mp)} / ${fm(T.np)}`, ''],
    ['Bonus (bepul), dona', T.bq, T.bqp, ch(T.bq, T.bqp)],
    ["Bonus tannarxi, so'm", T.bc, T.bcp, ch(T.bc, T.bcp)],
    ["Chegirma, so'm", T.dc, T.dcp, ch(T.dc, T.dcp)],
    ["Aksiya xarajati jami (bonus tannarxi + chegirma), so'm", T.cost, T.costp, ch(T.cost, T.costp)],
    ['Xarajat / savdo', efSh(T.cost, T.sc), efSh(T.costp, T.sp), ''],
    [`Aksiya olgan do'konlar (${T.cG} ta, ikkala davrda ham olgan): savdo`, T.gsc, T.gsp, efPct(T.gG)],
    [`Aksiya olmagan do'konlar (${T.cN} ta, ikkala davrda ham olgan): savdo`, T.nsc, T.nsp, efPct(T.gN)],
    ["Taxminiy qo'shimcha savdo (aksiya tufayli), so'm", T.extra == null ? '—' : Math.round(T.extra), '', ''],
    ["Ular olgan har 1 so'm aksiyaga qo'shimcha savdo, so'm", T.extra == null || !T.gcost ? '—' : String(Math.round(T.extra / T.gcost * 10) / 10), '', ''],
    ["Do'konlar qarzi davr boshida, so'm", T.b1, T.b0, ch(T.b1, T.b0)],
    ["Do'konlar qarzi davr oxirida, so'm", T.b2, T.bp, ch(T.b2, T.bp)],
    ["Qarz o'zgarishi, so'm", T.b2 - T.b1, T.bp - T.b0, ''],
    ["Oldindan to'langan (avans) davr oxirida, so'm", T.av, T.avp, ''],
    ["O'rtacha qarz, so'm", T.a1, T.a0, ch(T.a1, T.a0)],
    ["Undirilgan pul (to'lov va qaytarish), so'm", T.paid, '', ''],
    ["Undirish muddati (o'rtacha qarz ÷ kunlik savdo)", efDays(T.dso), efDays(T.dsop), dd(T.dso, T.dsop)],
    ["Aksiyali buyurtmalar: to'langan qismi", T.payP == null ? '—' : pc1(T.payP), T.payPp == null ? '—' : pc1(T.payPp), ''],
    ["Aksiyali buyurtmalar: o'rtacha to'lash muddati", efDays(T.dayP), efDays(T.dayPp), dd(T.dayP, T.dayPp)],
    ["Boshqa buyurtmalar: to'langan qismi", T.payN == null ? '—' : pc1(T.payN), T.payNp == null ? '—' : pc1(T.payNp), ''],
    ["Boshqa buyurtmalar: o'rtacha to'lash muddati", efDays(T.dayN), efDays(T.dayNp), dd(T.dayN, T.dayNp)]]];
  for (const r of sumT[2]) if (/xarajat|Chegirma|Bonus|qarz|Qarz|muddat/.test(r[0])) r.neg = true; // up is the bad way
  sumT.x = efIns(T);
  const grp = (title, first, keyOf, nameOf, w) => {
    const m = new Map(); for (const r of E.shop) { const k = keyOf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    const l = [...m].map(([k, rs]) => ({ k, x: efCalc(rs, L) })).filter(({ x }) => EFK.some(k => Math.abs(x[k]) > 0.5)).sort((a, b) => b.x.sc - a.x.sc);
    return Object.assign([title, [first, ...EFH], [...l.map(({ k, x }) => efRow(nameOf(k), x)), Object.assign(efRow('Jami', T), { cls: 'tot' })]], { x: efG(l, w, nameOf) });
  };
  const agOf = r => M.clients.get(r.id)?.agent_id || '-';
  const PR = E.prod.map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'id' ? v : +v || 0]))).sort((a, b) => b.s - a.s);
  const g = (x, y) => y ? x / y - 1 : null;
  return { sum: sumT,
    ag: grp('Aksiya samarasi – agentlar', 'Agent', agOf, k => k === '-' ? 'Agentsiz (ofis)' : sName(k), 'agent'),
    sv: grp('Aksiya samarasi – supervayzerlar', 'Supervayzer', r => M.staff.get(agOf(r))?.supervisor_id || '-', k => k === '-' ? 'Supervayzersiz' : sName(k), 'supervayzer'),
    ar: grp('Aksiya samarasi – hududlar', 'Hudud', r => M.clients.get(r.id)?.district || '-', k => k === '-' ? 'Hudud kiritilmagan' : k, 'hudud'),
    pr: Object.assign(['Aksiya samarasi – mahsulotlar', ['Mahsulot', 'Miqdor', 'Oldingi davrda', "O'sish", 'Bonus (bepul)', 'Bonus ulushi', 'Oldingi davrda bonus', "Bonus tannarxi, so'm", "Chegirma, so'm",
      "Savdo, so'm", "Oldingi savdo, so'm", "Aksiya olgan do'konlarda o'sish (miqdor)", "Olmaganlarida o'sish (miqdor)"],
      PR.map(x => [M.products.get(x.id)?.name || '—', x.q, x.qp, efPct(g(x.q, x.qp)), x.b, x.q + x.b ? pc1(x.b / (x.q + x.b)) : '—', x.bp, x.bc, x.dc, x.s, x.sp, efPct(g(x.qg, x.qpg)), efPct(g(x.qn, x.qpn))])], { x: efP(PR) }),
    T };
}
// the answer in words: did the promotions bring sales, and what did they do to the shops' debts
function efIns(T) {
  const L = [];
  if (!T.sc && !T.sp) return [['', "Bu davrlarda yetkazilgan savdo yo'q."]];
  if (!T.m) L.push(['', efPct(T.gr) === '—' ? "Shu davrda aksiyali buyurtma bo'lmagan." : `Shu davrda aksiyali buyurtma bo'lmagan: savdo ${efPct(T.gr)} o'zgardi — bu aksiyaga bog'liq emas.`]);
  else {
    L.push(['', `Savdo ${efPct(T.gr)} o'zgardi. Aksiyali buyurtmalar — savdoning ${efSh(T.pc, T.sc)}; aksiya xarajati ${fm(T.cost)} so'm (savdoning ${efSh(T.cost, T.sc)}).`]);
    if (T.cG < 3 || T.cN < 3) L.push(['warn', `Aksiya samarasini baholashga ma'lumot kam: ikkala davrda ham mol olgan do'konlardan aksiya olgani ${T.cG} ta, olmagani ${T.cN} ta. Uzunroq davrni tanlang.`]);
    else if (T.extra > 0.5) L.push(['ok', `Aksiya olgan do'konlar ${efPct(T.gG)}, olmaganlar ${efPct(T.gN)} o'sdi: aksiya taxminan ${fm(T.extra)} so'm qo'shimcha savdo bergan${T.gcost ? ` — har 1 so'm xarajatga ${(T.extra / T.gcost).toFixed(1)} so'm` : ''}.`]);
    else L.push(['bad', `Aksiya olgan do'konlar (${efPct(T.gG)}) olmaganlardan (${efPct(T.gN)}) yaxshiroq o'smadi: aksiya savdoni oshirmagan ko'rinadi.`]);
  }
  const dq = T.b2 - T.b1, dqp = T.bp - T.b0;
  if (Math.abs(dq) > 0.5) L.push([dq > 0 && T.sc && dq / T.sc > 0.1 ? 'bad' : dq > 0 ? 'warn' : 'ok', `Do'konlar qarzi davr ichida ${dq > 0 ? '+' : '−'}${fm(Math.abs(dq))} so'mga ${dq > 0 ? 'oshdi' : 'kamaydi'} (oldingi davrda ${dqp >= 0 ? '+' : '−'}${fm(Math.abs(dqp))}).`]);
  if (T.dso != null && T.dsop != null) { const d = T.dso - T.dsop; L.push([d > 0.5 ? 'bad' : d < -0.5 ? 'ok' : '', `Undirish muddati: ${efDays(T.dso)}, oldin ${efDays(T.dsop)}${d > 0.5 ? ' — pul sekinroq qaytmoqda' : d < -0.5 ? ' — pul tezroq qaytmoqda' : ''}.`]); }
  if (T.payP != null && T.payN != null && T.pa > 0 && T.na > 0) { const d = T.payP - T.payN;
    L.push([d < -0.1 ? 'warn' : '', `To'langan qismi: aksiyali buyurtmalarda ${pc1(T.payP)}, boshqalarida ${pc1(T.payN)}${d < -0.1 ? " — aksiya olganlar sekinroq to'lamoqda" : d > 0.1 ? " — aksiya olganlar tezroq to'lamoqda" : ''}.`]); }
  return L;
}
// for a cut (agents, supervisors, districts): who stands out
function efG(l, w, nm) {
  const L = [], cand = l.filter(e => e.x.extra != null && e.x.cG >= 2 && e.x.cN >= 2), b = hiOf(cand, e => e.x.extra), wo = hiOf(cand, e => -e.x.extra);
  if (b && b.x.extra > 0.5) L.push(['ok', `Aksiya eng ko'p yordam bergan ${w}: ${nm(b.k)} — taxminan +${fm(b.x.extra)} so'm.`]);
  if (wo && wo !== b && wo.x.extra < -0.5) L.push(['warn', `Aksiya yordam bermagan ${w}: ${nm(wo.k)} — aksiya olgan do'konlari boshqalaridan sekin o'sdi.`]);
  const dq = hiOf(l, e => e.x.b2 - e.x.b1); if (dq && dq.x.b2 - dq.x.b1 > 0.5) L.push(['warn', `Qarzi eng ko'p o'sgan ${w}: ${nm(dq.k)} — +${fm(dq.x.b2 - dq.x.b1)} so'm.`]);
  const ds = hiOf(l.filter(e => e.x.dso != null && e.x.dsop != null), e => e.x.dso - e.x.dsop);
  if (ds && ds.x.dso - ds.x.dsop > 0.5) L.push(['bad', `Undirish muddati eng ko'p uzaygan ${w}: ${nm(ds.k)} — ${efDays(ds.x.dsop)} → ${efDays(ds.x.dso)}.`]);
  const sl = hiOf(l.filter(e => e.x.payP != null && e.x.payN != null && e.x.pa > 0 && e.x.na > 0), e => e.x.payN - e.x.payP);
  if (sl && sl.x.payN - sl.x.payP > 0.15) L.push(['warn', `Aksiyali buyurtmalari eng sekin to'lanayotgan ${w}: ${nm(sl.k)} — ${pc1(sl.x.payP)} (boshqalari ${pc1(sl.x.payN)}).`]);
  return L.length ? L : [['', "Bu kesimda ko'zga tashlanadigan farq yo'q."]];
}
function efP(PR) {
  const L = [], nm = id => M.products.get(id)?.name || '—', c = PR.filter(x => x.qpg > 0 && x.qpn > 0).map(x => ({ ...x, d: x.qg / x.qpg - x.qn / x.qpn }));
  const b = hiOf(c, x => x.d); if (b && b.d > 0.02) L.push(['ok', `Aksiya eng ko'p ta'sir qilgan mahsulot: ${nm(b.id)} — aksiya olgan do'konlarda ${efPct(b.qg / b.qpg - 1)}, olmaganlarida ${efPct(b.qn / b.qpn - 1)}.`]);
  const bz = hiOf(PR.filter(x => x.b > 0), x => x.b / (x.q + x.b)); if (bz) L.push(['', `Bonus ulushi eng katta: ${nm(bz.id)} — ${pc1(bz.b / (bz.q + bz.b))} (${fm(bz.b)} dona bepul).`]);
  const dn = hiOf(PR.filter(x => x.qp > 0), x => x.qp - x.q); if (dn && dn.qp > dn.q) L.push(['warn', `Miqdori eng ko'p tushgan: ${nm(dn.id)} — ${efPct(dn.q / dn.qp - 1)}.`]);
  return L.length ? L : [['', "Mahsulotlar bo'yicha solishtirishga ma'lumot kam."]];
}
const EFV = [['sum', 'Umumiy'], ['ag', 'Agentlar'], ['sv', 'Supervayzerlar'], ['ar', 'Hududlar'], ['pr', 'Mahsulotlar']];
// above the table: which cut, and the short answer
function efHead() {
  const f = S.f.h, sel = `<div class="tools"><div class="seg" role="group" aria-label="Kesim">${EFV.map(([k, t]) => `<button data-a="hEk" data-id="${k}" class="${f.ek === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  if (EF.err) return sel + `<p class="note red">${esc(EF.err)}</p>`;
  if (!EF.data) return sel + '<p class="mut">Hisoblanmoqda…</p>';
  const T = efTables().T, dq = T.b2 - T.b1;
  return sel + `<p class="sumline"><span>Savdo: <b>${esc(efPct(T.gr))}</b></span><span>Aksiya xarajati: <b>${fm(T.cost)}</b> (${esc(efSh(T.cost, T.sc))})</span>
    <span>Taxminiy qo'shimcha savdo: <b>${T.extra == null ? '—' : fm(T.extra)}</b></span><span>Qarz: <b class="${dq > 0.5 ? 'red' : 'grn'}">${dq >= 0 ? '+' : ''}${fm(dq)}</b></span>
    <span>Undirish muddati: <b class="${T.dso != null && T.dsop != null && T.dso > T.dsop ? 'red' : ''}">${esc(efDays(T.dso))}</b> (oldin ${esc(efDays(T.dsop))})</span>
    <span>To'lash: aksiyali <b>${esc(efDays(T.dayP))}</b>, boshqalari <b>${esc(efDays(T.dayN))}</b></span></p>`;
}

VIEWS.hisobot = {
  html() {
    const f = S.f.h, R = H.data; hLoad(); if (f.tab === 'eff') efLoad(); if (f.tab === 'road') rdLoad(); if (f.tab === 'rq') qrLoad(); if (f.tab === 'ink') icLoad();
    const T = hTables(), cur = T[f.tab], num_ = v => typeof v === 'number', dirs = cur ? cur[1].map(hDir) : [];
    const tdc = (v, i, r) => { const c = [i && (num_(v) || /%$| kun$|^—$|^yangi$/.test(v)) ? 'n' : '', i && dirs[i] && sgnOf(v) ? (sgnOf(v) * dirs[i] * (r.neg ? -1 : 1) > 0 ? 'grn' : 'red') : ''].filter(Boolean).join(' '); return c ? ` class="${c}"` : ''; };
    const period = !['debt', 'sleep', 'equip'].includes(f.tab), needX = ['turn', 'chain', 'driver', 'refuse', 'move', 'sup'].includes(f.tab), needP = ['bonus', 'perm'].includes(f.tab);
    const P0 = R?.prev, vs = (a, b, up = 1) => { if (!P0) return ''; const g = grw(a, b), c = sgnOf(g) * up; return `<br>oldingi davrda ${fm(b)} · <span class="${c > 0 ? 'grn' : c < 0 ? 'red' : ''}">${g}</span>`; };
    const kp = R ? `<section class="kpis"><div class="kpi"><span>Savdo</span><b class="acc">${fm(R.s)}</b><small>${R.n} ta buyurtma · o'rtacha ${fm(R.n ? R.s / R.n : 0)}${vs(+R.s, +P0?.s)}</small></div>
      <div class="kpi"><span>AKB (mol olgan do'konlar)</span><b>${R.akb}</b><small>faol do'konlar: ${D.clients.filter(c => c.active !== false && !c.merged_into).length}${vs(+R.akb, +P0?.akb)}</small></div>
      <div class="kpi"><span>Qaytarishlar</span><b class="${+R.ret ? 'red' : ''}">${fm(R.ret)}</b><small>${R.retn} ta · ${+R.s ? pc1(R.ret / R.s) : '—'} savdodan${vs(+R.ret, +P0?.ret, -1)}</small></div>
      <div class="kpi"><span>Yalpi foyda</span><b>${fm(sum(R.prod, x => +x.s - +x.c))}</b><small>savdo − tannarx (bonus bilan); qaytarishlar ayirilmagan, to'liq hisob — «Foyda»da${P0 ? vs(sum(R.prod, x => +x.s - +x.c), sum(P0.prod, x => +x.s - +x.c)) : ''}</small></div></section>` : '';
    const ag = ['debt', 'sleep', 'turn', 'refuse'].includes(f.tab);
    const sl = l => `<p class="sumline">${l.map(([t, v, c]) => `<span>${esc(t)}: <b class="${c || ''}">${typeof v === 'number' ? fm(v) : esc(v)}</b></span>`).join('')}</p>`;
    const cnt = (l, i) => { const m = new Map(); for (const r of l) m.set(r[i], (m.get(r[i]) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const vis = R?.x?.visits || [], vt = sum(vis.filter(v => !f.ag || v.st === f.ag), v => v.n), vo = sum(vis.filter(v => !f.ag || v.st === f.ag), v => v.ord);
    const dsum = !cur ? '' : f.tab === 'debt' ? sl([['Jami', 2], ['0–7 kun', 3], ['8–30 kun', 4], ['31–60 kun', 5], ["60+ kun", 6]].map(([t, i]) => [t, sum(cur[2], r => r[i]), i === 6 ? 'red' : '']))
      : f.tab === 'sleep' ? sl([["Do'konlar", cur[2].length], ['Ulardagi qarz', sum(cur[2], r => r[5])]])
      : f.tab === 'turn' ? (() => { const dp = i => sum(cur[2], r => Math.max(0, r[i])), av = i => sum(cur[2], r => Math.max(0, -r[i]));
          return sl([["Qarz boshida", dp(2)], ...(av(2) > 0.5 ? [["Avans boshida", av(2)]] : []), ['Olgan', sum(cur[2], r => r[3])], ['Qaytargan', sum(cur[2], r => r[4])], ["To'lagan", sum(cur[2], r => r[5])],
            ["Qarz oxirida", dp(6), 'red'], ...(av(6) > 0.5 ? [["Avans oxirida", av(6)]] : [])]); })()
      : f.tab === 'refuse' ? sl([['Tashriflar', vt], ['Buyurtma bilan', `${fm(vo)}${vt ? ` (${pc1(vo / vt)})` : ''}`], ['Buyurtmasiz', cur[2].length], ...cnt(cur[2], 3).slice(0, 5)])
      : f.tab === 'rfm' ? sl(cnt(cur[2], 7))
      : f.tab === 'driver' ? sl([['Yetkazilgan', sum(cur[2], r => r[1])], ['Summa', sum(cur[2], r => r[2])], ['Qaytarishlar', sum(cur[2], r => r[6])], ["Yig'gan naqd", sum(cur[2], r => r[7])]])
      : f.tab === 'sup' ? sl([['Olingan mol', sum(cur[2], r => r[2])], ["To'langan", sum(cur[2], r => r[3])], ['Qarzimiz', sum(cur[2], r => r[4]), 'red']]) : '';
    const fwait = T.farq ? T.farq[2].filter(r => r.cls === 'iss-new' || (S.role === 'rahbar' && r.cls === 'iss-explained')).length : 0;
    const fq = f.tab === 'farq' && cur, ISB = { Qizil: 'bad', Sariq: 'warn', Yashil: 'ok' }, fn = c => fq ? cur[2].filter(r => r[1] === c).length : 0;
    const fsum = fq ? `<p class="sumline"><span>Kamomad: <b class="red">${fm(sum(cur[2].filter(r => r[5] < 0), r => -r[5]))}</b></span><span>Ortiqcha: <b>${fm(sum(cur[2].filter(r => r[5] > 0), r => r[5]))}</b></span>
      <span>Qizil: <b class="${fn('Qizil') ? 'red' : ''}">${fn('Qizil')}</b></span><span>Sariq: <b>${fn('Sariq')}</b></span><span>Yashil: <b>${fn('Yashil')}</b></span><span>Jarimalar: <b>${fm(sum(cur[2], r => r[11]))}</b></span></p>` : '';
    return `<div class="vh"><h1>Hisobotlar</h1><button class="btn" data-a="hRe" title="Serverdan qayta olish">Yangilash</button><button class="btn" data-a="hXls">Excel</button></div>
      ${period ? `<div class="tools"><div class="seg" role="group" aria-label="Davr">${H_PER.map(([k, t]) => `<button data-a="hPer" data-id="${k}" class="${f.r === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="fld"><span>Dan</span><input type="date" id="h_from" value="${esc(f.from)}"></label><label class="fld"><span>Gacha</span><input type="date" id="h_to" value="${esc(f.to)}"></label></div>` : ''}
      ${period && f.tab !== 'farq' ? (H.err ? `<p class="note red">${esc(H.err)}</p>` : R ? kp : '<p class="mut">Yuklanmoqda…</p>') : ''}
      <div class="tools"><div class="seg" role="group" aria-label="Hisobot">${hTabs().map(([k, t]) => `<button data-a="hTab" data-id="${k}" class="${f.tab === k ? 'on' : ''}">${t}${k === 'farq' && T.farq && fwait ? ` <b class="red">(${fwait})</b>` : ''}</button>`).join('')}</div></div>${fsum}
      ${needX && R && (!R.x || R.x.err) ? `<p class="note red">${esc(R.x?.err || 'Yuklanmoqda…')}</p>` : ''}${needP && R && (!R.pr || R.pr.err) ? `<p class="note red">${esc(R.pr?.err || 'Yuklanmoqda…')}</p>` : ''}${f.tab === 'eff' ? efHead() : ''}${f.tab === 'road' ? rdHead() : ''}${f.tab === 'rq' ? qrHead() : ''}${f.tab === 'ink' ? icHead() : ''}
      ${ag ? `<div class="tools"><label class="fld"><span>${f.tab === 'refuse' ? 'Xodim' : 'Agent'}</span><select id="h_ag">${opts(f.tab === 'refuse' ? D.staff.filter(s => s.role === 'agent' || s.role === 'driver').map(s => [s.id, s.name]) : [['-', 'Agentsiz'], ...staffBy('agent').map(s => [s.id, s.name])], f.ag, 'Hammasi')}</select></label>
        ${f.tab === 'sleep' ? `<label class="fld"><span>Buyurtma bermaganiga</span><select id="h_sleep">${opts([['14', '14 kundan ko\'p'], ['30', '30 kundan ko\'p'], ['60', '60 kundan ko\'p'], ['90', '90 kundan ko\'p']], String(f.sleep))}</select></label>` : ''}</div>` : ''}${dsum}
      ${xulBox(cur?.x)}${cur ? (cur[2].length ? `<div class="scroll"><table class="stack"><thead><tr>${cur[1].map((h, i) => `<th${i && (num_(cur[2][0]?.[i]) || /%|Ulush|Ustama|O'zgarish|sish|muddat|to'la|Oldingi|Qamrov/.test(h)) ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>
        ${cur[2].slice(0, 500).map(r => `<tr${r.cls || r.id ? ` class="${r.cls || ''}${r.id ? ' click' : ''}"` : ''}${r.id ? ` data-a="${r.a || 'isOpen'}" data-id="${esc(r.id)}" title="${r.a === 'hAct' || r.a === 'hSupAct' ? 'Solishtirma dalolatnoma' : r.a ? 'Ochish' : "Ko'rish va o'zgartirish"}"` : ''}>${r.map((v, i) => `<td${tdc(v, i, r)}>${i === 0 ? '<b>' : ''}${num_(v) ? fm(v) : v === 'A' || v === 'B' || v === 'C' ? `<span class="bdg ${v === 'A' ? 'ok' : v === 'C' ? 'bad' : ''}">${v}</span>` : fq && i === 1 && ISB[v] ? `<span class="bdg ${ISB[v]}">${v}</span>` : esc(v)}${i === 0 ? '</b>' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${cur[2].length > 500 ? `<p class="mut">Birinchi 500 qatori ko'rsatildi; hammasi Excel faylida.</p>` : ''}` : '<p class="empty">Ma\'lumot yo\'q</p>') : ''}
      <p class="mut" style="font-size:13px">${{ prod: "ABC: mahsulotlar savdo bo'yicha tartiblangan; A — savdoning 80% ini beradiganlar, B — keyingi 15%, C — qolgani.", client: "ABC: A do'konlar savdoning 80% ini beradi — ularga e'tibor birinchi. Faqat shu davrda mol olgan do'konlar.", debt: "Qarz eng so'nggi yetkazishlardan qolgan deb hisoblanadi (eski yetkazishlar birinchi to'langan). 60 kundan ko'p — xavfli qarz. Davrga bog'liq emas: bugungi holat.", sleep: "Uzoq vaqt buyurtma bermagan faol do'konlar: agent borib sababini bilsin.", agent: "AKB — agent orqali mol olgan do'konlar soni. Sof savdo — qaytarishlar ayirilgan.", area: "Hudud do'kon kartasidagi «Hudud» bo'yicha.", day: "Faqat yetkazilgan buyurtmalar.", ret: "Shu davrda qabul qilingan qaytarishlar, sabab bo'yicha.", cmp: "Shu davr oldingi davr bilan: «Shu oy» — o'tgan oyning xuddi shu kunlari bilan, «Shu yil» — o'tgan yilning shu kunlari bilan, boshqasi — oldingi xuddi shuncha kun bilan.",
      rfm: "R — oxirgi buyurtmadan beri necha kun (kam — yaxshi), F — davrdagi buyurtmalar soni, M — summa. Har biri boshqa do'konlarga nisbatan 1–3 ball. «Yo'qotish xavfi» — avval ko'p olgan, endi kelmay qo'ygan: agent birinchi shularga borsin. Qatorni bosing — do'kon kartasi.",
      chain: "Tarmoq — bir nechta filiali bor do'kon (masalan, «Buka fitness»); do'kon kartasida tanlanadi. Har filialning qarzi va hisobi alohida, tarmoq qatori — filiallarning yig'indisi (qarz — faqat qarzdor filiallar bo'yicha: bir filialning avansi boshqasining qarzini yopmaydi). Filial qatorini bossangiz — uning shu davrdagi tarixi (solishtirma dalolatnoma), tarmoq qatorini bossangiz — filiallari, mas'ul shaxsi va telefoni. Excel'da ustunni jamlaganda tarmoq qatorlarini qo'shmang (ular filiallarning yig'indisi).",
      turn: "Davr boshidagi qarz + olgan − qaytargan − to'lagan = davr oxiridagi qarz (minus — do'kon oldindan to'lagan, avans). Yuqorida qarz va avans alohida: qarz Panel va «Qarzlar yoshi»dagidek faqat qarzdor do'konlar bo'yicha. Qatorni bosing — do'konning solishtirma dalolatnomasi.",
      refuse: "Agent borgan, lekin buyurtma yozilmagan tashriflar va natijasi (sababi). Sabablar ro'yxati «Ma'lumotnomalar → Tashrif natijasi»da.",
      driver: "Yetkazilgan buyurtmalar dostavshik bo'yicha; qaytarib olgani va do'konlardan yig'gan naqd puli.",
      ink: "Dostavshiklarga topshirilgan inkassatsiya, topshirilgan kuni bo'yicha: qancha so'raldi va qancha olindi, qisman olinganlari, olinmaganlari sababi bilan. Joy — dostavshik «Oldim» yoki «Ololmadim»ni bosgan joy: do'kondan uzoqda bo'lsa, qator qizil. Olingan pul — oddiy naqd to'lov: dostavshik qo'lida, kassaga topshirgach «Qabul qildim».",
      road: `GPS bo'yicha km — telefon yuborgan nuqtalar bo'yicha (40 m dan kichik siljishlar va GPS sakrashlari hisobga olinmaydi; ilova yopiq bo'lsa, faqat Telegram jonli joylashuvi keladi). Marshrut bo'yicha km — ombordan do'konlarga, yetkazgan tartibida, va omborga qaytish: to'g'ri chiziq × ${String(roadK()).replace('.', ',')} (yo'llar egriligi), taxminiy. Kun — mol yetkazilgan kun. «GPS bo'yicha bormagan» — yetkazish paytida GPS yoniq bo'lgan, lekin o'sha kuni yo'li do'kondan 150 m ga ham yaqinlashmagan. Yoqilg'i — dostavshik tanlab yozilgan xarajatlar, quyilgan kuni yoziladi: 1 km narxi hafta va oy kesimida aniqroq. Qizil — GPS bo'yicha bormagan yetkazish bor; sariq — GPS uzilgan, marshrutdan 30% ko'p yurgan yoki do'kondan uzoqda belgilangan. Dostavshik qatorini bosing — uning kunlari; kun qatorini bosing — o'sha kun xaritada («Borilgan joylar»).`,
      rq: "Dostavshiklar do'konlardan qaytarib olgan mollar (qaytarish sanasi bo'yicha) va ularning omborda qabuli: sotuvga — sotuv omboriga qaytgan, brak — Brak omboriga, kam — yetmagani (tannarxda), mashinada — hali qabul qilinmagan. «Kam chiqqanlar» — qabul sanasi bo'yicha, sababi bilan. Ilova yangilanishidan oldingi qaytarishlar «sotishga yaroqli» belgisi bo'yicha: belgisi bor — sotuvga, yo'q — brak.",
      move: "Davr boshidagi qoldiq + kirimlar − chiqimlar = davr oxiridagi qoldiq, har mahsulot bo'yicha (sotilgan — yetkazilgan va yo'ldagi buyurtmalar).",
      sup: "Har yetkazib beruvchi: davr boshidagi qarzimiz + olingan mol − to'langan. Qatorni bosing — solishtirma dalolatnoma.",
      eff: "Shu davr oldingi davr bilan (xuddi «Solishtirish»dagidek; bugundan keyingi kunlar hisobga kirmaydi, oldingi davr ham shuncha kunga qisqaradi). Aksiyali buyurtma — bonus yoki chegirma berilgani. Aksiya xarajati — bonus tannarxi + chegirma. «Aksiya olgan do'konlar o'sishi» — ikkala davrda ham mol olgan do'konlardan shu davrda aksiya olganlari savdosi qanchaga o'zgargani, «olmaganlar» — qolganlariniki. Farqi ularning oldingi savdosiga ko'paytirilsa — taxminiy qo'shimcha savdo (taxminiy: mavsum, yangi mahsulot va boshqa sabablar ham ta'sir qiladi). Qarz — do'konlar qarzi yig'indisi (oldindan to'laganlar qarzni kamaytirmaydi, avans alohida). Undirish muddati — o'rtacha qarz ÷ kunlik savdo: do'konlar necha kunlik savdoni qarz qilib turgani; oshsa — pul sekinroq qaytmoqda. To'lash — davr buyurtmalari summasining qancha qismi to'langan va to'liq to'langanlari o'rtacha necha kunda (to'lov va qaytarish eng eski qarzni yopadi). Shu davr bugungi holatda, oldingi davr esa o'zining boshidan shuncha kun o'tgandagi holatda olinadi — ikkala davr buyurtmalari bir xil «yoshda» solishtiriladi. Aksiyali va boshqa buyurtmalarni solishtiring. Agent, supervayzer va hudud — do'konning hozirgi agenti va hududi bo'yicha. «Jami» qatoridagi foiz va kunlar qatorlar yig'indisi emas, hammasi bo'yicha qayta hisoblanadi. Mahsulotlarda solishtirish — shu mahsulotni ikkala davrda ham olgan do'konlar ichida, shu mahsulot bor aksiyali buyurtma olganlari va qolganlari.",
      equip: "Do'konlardagi va ombordagi jihozlar, bugungi holat. Qatorni bosing — jihoz kartasi va tarixi.", farq: "Shu davrdagi kassa farqlari. Qatorni bosing — ko'rish va o'zgartirish (o'zgartirish va jarima — rahbar). Qizil — sababi yozilmagan, sariq — rahbar tekshiruvini kutmoqda, yashil — hal qilingan. Statistika: «Kassa farqlari» bo'limida." }[f.tab] || ''}</p>`;
  },
};
async function hXls(btn) {
  await busy(btn, async () => {
    if (HAS.promo) await efLoad();
    if (HAS.road) await rdLoad();
    if (HAS.qb) await qrLoad();
    if (HAS.col) await icLoad();
    const T = hTables(), f = S.f.h, { xlsx } = await import('./xlsx.js');
    const sheets = hTabs().flatMap(([k]) => k === 'eff' ? EFV.map(([e]) => 'eff_' + e) : k === 'road' ? RDV.map(([e]) => 'road_' + e) : k === 'rq' ? QRV.map(([e]) => 'rq_' + e) : [k]).filter(k => T[k]).map(k => ({ name: T[k][0].slice(0, 31), rows: [T[k][1], ...T[k][2]] }));
    const xr = hTabs().flatMap(([k]) => { const t = T[k === 'eff' ? 'eff_sum' : k === 'road' ? 'road_dr' : k === 'rq' ? 'rq_prod' : k]; return (t?.x || []).map(([, x], i) => [i ? '' : t[0], x]); });
    if (xr.length) sheets.unshift({ name: 'Xulosa', rows: [[`Hisobot ${dFull(f.from)}–${dFull(f.to)}`, 'Xulosa'], ...xr] });
    fileSheet(await xlsx(sheets), `Hisobot_${f.from}_${f.to}.xlsx`);
  });
}

/* ---------- «Narx siyosati» (stage 3g, item 3b): at what price each product sells — usual, wholesale, special or by
   hand — by district, supervisor, agent and the shop's trade kind, one period against the one before. The figures come
   from the server (price_policy), which gives a supervisor his own agents only and the revenue to the office only;
   the office may hide the revenue on the screen and in the Excel file («Tushum bilan»), to show the rest to others. ---------- */
S.f.np = { r: 'month', from: today().slice(0, 7) + '-01', to: today(), cut: 'pr', pid: '', rev: true };
const NP = { key: '', at: 0, data: null, err: '' };
const NPK = [['oddiy', 'Oddiy'], ['optom', 'Optom'], ['maxsus', 'Maxsus'], ['qolda', "Qo'lda"]];
const NPH = { pr: 'Mahsulot', ar: 'Hudud', sv: 'Supervayzer', ag: 'Agent', tk: "Do'kon turi" };
const npCuts = () => [['pr', 'Mahsulotlar'], ['ar', 'Hududlar'], ...(isBoss() ? [['sv', 'Supervayzerlar']] : []), ['ag', 'Agentlar'], ['tk', "Do'kon turi"]];
const NPC = { all: () => '', pr: x => x.p, ar: x => x.r || '', sv: x => x.v || '', ag: x => x.a || '', tk: x => x.t || '' };
const npName = (cut, k) => cut === 'pr' ? M.products.get(k)?.name || '—' : cut === 'ar' ? k || 'Hududsiz' : cut === 'tk' ? { ulgurji: 'Ulgurji (optom)', nuqta: 'Oddiy nuqta' }[k] || 'Belgilanmagan'
  : k ? sName(k) : cut === 'sv' ? 'Supervayzersiz' : 'Agentsiz';
async function npLoad(force) {
  const f = S.f.np; if (f.r) [f.from, f.to] = hPer(f.r); // a ready period follows the calendar
  const [p1, p2] = hPrevP(f), k = [S.me?.id, f.from, f.to, p1, p2].join('|');   // whose answer: another user never sees it
  if (!force && NP.key === k && Date.now() - NP.at < (NP.err ? 30e3 : 10 * 60e3)) return;
  NP.key = k; NP.at = Date.now(); if (NP.data?.k !== k) NP.data = null; NP.err = '';
  try { const d = await q(sb.rpc('price_policy', { d1: f.from, d2: f.to, p1, p2 })); if (NP.key === k) NP.data = { ...d, k, p1, p2 }; }
  catch (e) { if (NP.key === k) NP.err = /bazani yangilash|Could not find|schema cache|does not exist/i.test(e.message) ? "Bu yorliq uchun bazani yangilash kerak: Supabase'da «27-narx.sql» faylini ishga tushiring." : e.message; }
  if (NP.key === k && S.view === 'narx' && sheet.hidden) render();
}
// the server's rows added up by a cut (one product only, if chosen): this period (q, s, k by price) and the one before
function npAgg(cut, pid) {
  const G = new Map();
  for (const x of NP.data?.rows || []) {
    if (pid && x.p !== pid) continue;
    const key = NPC[cut](x); let g = G.get(key);
    if (!g) G.set(key, g = { key, name: npName(cut, key), q: 0, s: 0, nr: 0, ok: 0, k: {}, pq: 0, ps: 0, pk: {} });
    if (x.c) { g.q += +x.q; g.s += +x.s || 0; g.nr += +x.nr; g.ok += +x.ok; g.k[x.k] = (g.k[x.k] || 0) + +x.q; }
    else { g.pq += +x.q; g.ps += +x.s || 0; g.pk[x.k] = (g.pk[x.k] || 0) + +x.q; }
  }
  return G;
}
// the product chosen applies where its list is shown: under «Mahsulotlar» (no list) nothing is filtered, the summary and Excel too
const npPid = cut => cut === 'pr' || S.f.np.cut === 'pr' ? '' : S.f.np.pid;
const npRows = cut => [...npAgg(cut, npPid(cut)).values()].filter(r => r.q || r.pq).sort((a, b) => b.q - a.q || b.pq - a.pq || a.name.localeCompare(b.name));
const npTot = cut => ({ ...(npAgg('all', npPid(cut)).get('') || { key: '', q: 0, s: 0, nr: 0, ok: 0, k: {}, pq: 0, ps: 0, pk: {} }), name: 'Jami', tot: true });
// a price's share of the blocks whose price was written ('-': a line saved before the wholesale price, not written)
const npRec = m => sum(Object.entries(m).filter(([k]) => k !== '-'), e => e[1]);
const npShare = (m, k) => { const t = npRec(m); return t ? (m[k] || 0) / t : null; };
const npPp = (a, b) => a == null || b == null ? null : Math.round((a - b) * 100);   // a change of a share, in points
const pc0 = v => v == null ? '—' : Math.round(v * 100) + '%';
// the columns of a cut: [title, value, change against the period before, kind of value]
function npCols(cut) {
  const R = NP.data, f = S.f.np, pid = npPid(cut), rev = !!R.rev && f.rev, cmp = !!R.p1, avg = rev && (cut === 'pr' || !!pid);
  const un = (R.rows || []).some(x => x.c && x.k === '-' && (!pid || x.p === pid));
  return [[NPH[cut], r => r.name, null, 't'], ['Miqdor', r => r.q, cmp ? r => grw(r.q, r.pq) : null, 'n'],
    ...NPK.map(([k, t]) => [t + ', %', r => npShare(r.k, k), cmp ? r => npPp(npShare(r.k, k), npShare(r.pk, k)) : null, '%']),
    ...(un ? [['Yozilmagan', r => r.k['-'] || 0, null, 'n']] : []),
    ...(rev ? [['Tushum', r => r.s, cmp ? r => grw(r.s, r.ps) : null, 'n']] : []),
    // (the total of all products has no average price: blocks of different products do not add up to one price)
    ...(avg ? [["O'rtacha narx", r => r.q && !(r.tot && !pid) ? r.s / r.q : null, cmp ? r => r.q && r.pq && !(r.tot && !pid) ? grw(r.s / r.q, r.ps / r.pq) : '—' : null, 'n']] : []),
    ['Optomga ≤10 yetmadi', r => r.nr, null, 'n'], ['Optom mumkin edi', r => r.ok, null, 'n']];
}
function npCell([, v, d, kind], r) {
  const x = v(r), t = kind === '%' ? pc0(x) : kind === 'n' ? (x == null ? '—' : fm(x)) : esc(x), c = d ? d(r) : null;
  if (c == null || c === '—') return t;
  const n = typeof c === 'number' ? c : null, sg = n != null ? Math.sign(n) : /^[+−-]0\.0%$/.test(c) ? 0 : sgnOf(c);
  return `${t} <small class="${sg > 0 ? 'grn' : sg < 0 ? 'red' : 'mut'}">${n != null ? (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) : esc(c)}</small>`;
}
// the same columns for Excel: a change goes to a column of its own
const npXh = C => C.flatMap(([h, , d]) => d ? [h, h.replace(/, %$/, '') + (/%$/.test(h) ? " o'zgarishi, punkt" : " o'zgarishi")] : [h]);
const npXr = (C, r) => C.flatMap(([, v, d, kind]) => { const x = v(r), y = kind === '%' ? (x == null ? '' : Math.round(x * 1000) / 10) : kind === 'n' ? (x == null ? '' : Math.round(x * 100) / 100) : x;
  if (!d) return [y]; const c = d(r); return [y, c == null || c === '—' ? '' : c]; });
// the short answer over the table
function npXul() {
  const R = NP.data, f = S.f.np, pid = npPid(f.cut), T = npTot(f.cut), L = [], pn = pid ? ` (${M.products.get(pid)?.name || '—'})` : '';
  const so = npShare(T.k, 'optom'), sp = npShare(T.pk, 'optom');
  if (!T.q) return [['', "Bu davrda yetkazilgan sotuv yo'q."]];
  if (so != null) L.push(['', `Optom narxda: ${pc0(so)} miqdor${pn}${sp != null ? `, oldingi davrda ${pc0(sp)}` : ''}; maxsus narxda: ${pc0(npShare(T.k, 'maxsus'))}.`]);
  if (T.nr) { const w = npRows(f.cut === 'pr' ? 'ag' : f.cut).filter(r => r.nr).sort((a, b) => b.nr - a.nr)[0];
    L.push(['warn', `Optomga 10 tagacha yetmagan qatorlar: ${fm(T.nr)} ta${w ? ` — eng ko'p: ${w.name} (${fm(w.nr)})` : ''}. Agent bir oz qo'shib sotsa, do'kon optom oladi.`]); }
  if (T.ok) L.push(['', `Chegaraga yetgan, lekin oddiy yoki maxsus narxda sotilgan qatorlar: ${fm(T.ok)} ta (agent shunday tanlashi mumkin).`]);
  const tk = new Map(npRows('tk').map(r => [r.key, npShare(r.k, 'optom')]));
  if (tk.get('ulgurji') != null || tk.get('nuqta') != null) L.push(['', `Optom ulushi: ulgurji do'konlarda ${pc0(tk.get('ulgurji') ?? null)}, oddiy nuqtalarda ${pc0(tk.get('nuqta') ?? null)}.`]);
  if (R.rev && f.rev && pid) { const a = npRows('ar').filter(r => r.q > 0).map(r => ({ ...r, av: r.s / r.q })), lo = hiOf(a, r => -r.av), hi = hiOf(a, r => r.av);
    if (lo && hi && hi.av - lo.av > 0.5) L.push(['', `O'rtacha narx${pn}: eng arzon — ${lo.name} (${fm(lo.av)} so'm), eng qimmat — ${hi.name} (${fm(hi.av)} so'm).`]); }
  if (T.k['-']) L.push(['', `Yozilmagan: ${fm(T.k['-'])} — narx turi yozilishidan (21.12.2026) oldin saqlangan buyurtmalar; foizlar faqat yozilganlardan.`]);
  return L;
}
// the rules now: each product's prices and threshold; the shops with their own conditions
function npRules() {
  const ps = D.products.filter(p => p.active), pts = D.ptypes.filter(t => t.active);
  return [['Mahsulot', 'Oddiy narx', 'Optom narx', 'Optom: kamida', ...pts.map(t => t.name)],
    ...ps.map(p => [p.name, +p.price, p.opt_price != null ? +p.opt_price : '', p.opt_price != null ? +p.opt_min : '', ...pts.map(t => D.pp.get(t.id + '|' + p.id) ?? '')])];
}
function npShops() {
  const own = new Map();
  for (const [k, v] of D.copt || []) { const [c, p] = k.split('|'); if (!own.has(c)) own.set(c, []); own.get(c).push(`${M.products.get(p)?.name || '—'}: ${fm(v)} dan`); }
  return D.clients.filter(c => c.active !== false && !c.merged_into && (ptOf(c) || own.has(c.id))).sort((a, b) => a.name.localeCompare(b.name))
    .map(c => ({ c, row: [c.name, c.district || '—', c.agent_id ? sName(c.agent_id) : '—', ptOf(c)?.name || '—', (own.get(c.id) || []).join('; ') || '—'] }));
}
VIEWS.narx = {
  html() {
    npLoad();   // first: a new period or another user drops the answer kept before
    const f = S.f.np, R = NP.data, boss = isBoss(), cuts = npCuts();
    if (!cuts.some(([k]) => k === f.cut)) f.cut = 'pr';
    const head = `<div class="vh"><h1>Narx siyosati</h1><button class="btn" data-a="npRe" title="Serverdan qayta olish">Yangilash</button><button class="btn" data-a="npXls">Excel</button></div>
      <div class="tools"><div class="seg" role="group" aria-label="Davr">${H_PER.map(([k, t]) => `<button data-a="npPer" data-id="${k}" class="${f.r === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="fld"><span>Dan</span><input type="date" id="np_from" value="${esc(f.from)}"></label><label class="fld"><span>Gacha</span><input type="date" id="np_to" value="${esc(f.to)}"></label>
      ${boss ? `<label class="chk"><input type="checkbox" id="np_rev"${f.rev ? ' checked' : ''}> Tushum bilan</label>` : ''}</div>`;
    if (NP.err) return head + `<p class="note red">${esc(NP.err)}</p>`;
    if (!R) return head + '<p class="mut">Yuklanmoqda…</p>';
    const pid = npPid(f.cut), T = npTot(f.cut), rev = !!R.rev && f.rev, C = npCols(f.cut), rows = npRows(f.cut);
    const so = npShare(T.k, 'optom'), sm = npShare(T.k, 'maxsus'), d = (a, b) => { const n = npPp(a, b); return n == null ? '' : ` · <span class="${n > 0 ? 'grn' : n < 0 ? 'red' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} punkt</span>`; };
    const vs = (a, b) => R.p1 ? `<br>oldingi davrda ${fm(b)} · <span class="${sgnOf(grw(a, b)) > 0 ? 'grn' : sgnOf(grw(a, b)) < 0 ? 'red' : ''}">${grw(a, b)}</span>` : '';
    const prods = D.products.filter(p => p.active || (R.rows || []).some(x => x.p === p.id));
    const sh = npShops(), rl = npRules();
    return `${head}<p class="mut" style="margin:-4px 0 8px;font-size:13px">${dFull(f.from)} – ${dFull(f.to)}${R.p1 ? ` · taqqoslash: ${dFull(R.p1)} – ${dFull(R.p2)}` : ''} · yetkazilgan buyurtmalar${S.role === 'supervisor' ? " · faqat o'z agentlaringiz" : ''}</p>
      <section class="kpis"><div class="kpi"><span>Sotildi${pid ? ' · ' + esc(M.products.get(pid)?.name || '') : ''}</span><b class="acc">${fm(T.q)}</b><small>blok va dona${vs(T.q, T.pq)}</small></div>
      <div class="kpi"><span>Optom narxda</span><b>${pc0(so)}</b><small>${R.p1 ? `oldingi davrda ${pc0(npShare(T.pk, 'optom'))}${d(so, npShare(T.pk, 'optom'))}` : 'yozilgan miqdordan'}</small></div>
      <div class="kpi"><span>Maxsus narxda</span><b>${pc0(sm)}</b><small>${R.p1 ? `oldingi davrda ${pc0(npShare(T.pk, 'maxsus'))}${d(sm, npShare(T.pk, 'maxsus'))}` : 'narx turi bo\'yicha'}</small></div>
      ${rev ? `<div class="kpi"><span>Tushum</span><b>${fm(T.s)}</b><small>miqdor × narx${vs(T.s, T.ps)}</small></div>` : ''}</section>
      <div class="tools"><div class="seg" role="group" aria-label="Kesim">${cuts.map(([k, t]) => `<button data-a="npCut" data-id="${k}" class="${f.cut === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${f.cut !== 'pr' ? `<label class="fld"><span>Mahsulot</span><select id="np_p">${opts(prods.map(p => [p.id, p.name]), f.pid, 'Hammasi')}</select></label>` : ''}</div>
      ${xulBox(npXul())}
      <div class="scroll"><table class="stack"><thead><tr>${C.map(([h], i) => `<th${i ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr>${C.map((c, i) => `<td${i ? ' class="n"' : ''}>${npCell(c, r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${C.length}" class="mut">Bu davrda sotuv yo'q</td></tr>`}</tbody>
      ${rows.length > 1 ? `<tfoot><tr>${C.map((c, i) => `<td${i ? ' class="n"' : ''}>${i ? npCell(c, T) : 'Jami'}</td>`).join('')}</tr></tfoot>` : ''}</table></div>
      <p class="mut" style="font-size:13px">Foizlar — narx turi yozilgan miqdordan; yashil yoki qizil son — oldingi davrga nisbatan o'zgarish (foiz punktlarda). Miqdor — sotilgan blok va dona (aksiya bonusi kirmaydi, qaytarishlar ayirilmagan).${rev ? " O'rtacha narx — tushum ÷ miqdor (bitta mahsulot tanlanganda)." : ''}
        «Optomga ≤10 yetmadi» — optom chegarasiga 10 tagacha yetmay oddiy yoki maxsus narxda sotilgan qatorlar; «Optom mumkin edi» — chegaraga yetgan, lekin oddiy yoki maxsus narxda sotilganlar (ikkalasi ham hozirgi optom narx va chegara bo'yicha).</p>
      <section class="sec"><h2>Qoidalar</h2><p class="sub">Optom narx — mahsulotning buyurtmadagi miqdori chegaraga yetsa; agent oddiy narxni ham tanlashi mumkin. Do'konga alohida chegara — do'kon kartasida. Bir nechta narx to'g'ri kelsa, eng pasti olinadi.${boss ? " O'zgartirish: «Ma'lumotnomalar → Narx turlari»." : ''}</p>
      <div class="scroll"><table class="stack"><thead><tr>${rl[0].map((h, i) => `<th${i ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>
      ${rl.slice(1).map(r => `<tr>${r.map((v, i) => `<td${i ? ' class="n"' : ''}>${typeof v === 'number' ? fm(v) : esc(v || '—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <section class="sec"><h2>Maxsus shartli do'konlar · ${sh.length} ta</h2><p class="sub">Narx turi berilgan yoki o'z optom chegarasi bor do'konlar${S.role === 'supervisor' ? " (o'z agentlaringizniki)" : ''}.</p>
      ${sh.length ? `<details class="req"${sh.length <= 15 ? ' open' : ''}><summary>Ro'yxat</summary><div class="scroll"><table class="stack"><thead><tr><th>Do'kon</th><th>Hudud</th><th>Agent</th><th>Narx turi</th><th>O'z optom chegarasi</th></tr></thead><tbody>
      ${sh.map(({ c, row }) => `<tr><td><a href="#" data-a="cEdit" data-id="${esc(c.id)}">${esc(row[0])}</a></td>${row.slice(1).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : '<p class="mut">Hozircha yo\'q.</p>'}</section>`;
  },
};
async function npXls(btn) {
  await busy(btn, async () => {
    await npLoad(); const R = NP.data; if (!R) throw new Error(NP.err || "Ma'lumot hali yuklanmadi, birozdan keyin qayta bosing");
    const f = S.f.np, { xlsx } = await import('./xlsx.js'), pp = npPid('ag'), pn = pp ? M.products.get(pp)?.name || '' : '';
    const sheets = npCuts().map(([k, t]) => { const C = npCols(k), rows = npRows(k);
      return { name: t, rows: [npXh(C), ...rows.map(r => npXr(C, r)), ...(rows.length > 1 ? [{ bold: true, v: ['Jami', ...npXr(C, npTot(k)).slice(1)] }] : [])] }; });
    sheets.push({ name: 'Qoidalar', rows: npRules() }, { name: "Maxsus shartli do'konlar", rows: [["Do'kon", 'Hudud', 'Agent', 'Narx turi', "O'z optom chegarasi"], ...npShops().map(x => x.row)] });
    sheets.unshift({ name: 'Xulosa', rows: [[`Narx siyosati ${dFull(f.from)}–${dFull(f.to)}${R.p1 ? `, taqqoslash ${dFull(R.p1)}–${dFull(R.p2)}` : ''}`],
      ...(pn ? [[`Hududlar, supervayzerlar, agentlar va do'kon turi — faqat «${pn}»`]] : []), ...(R.rev && !f.rev ? [['Tushumsiz']] : []), ...npXul().map(([, t]) => [t])] });
    fileSheet(await xlsx(sheets), `Narx_siyosati_${f.from}_${f.to}.xlsx`);
  });
}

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
      ${ag.length ? `<section class="sec"><h2>Agentlar rejasi</h2><table class="stack"><thead><tr><th>Agent</th><th class="n">Reja</th><th class="n">Sof savdo</th><th class="n">%</th></tr></thead><tbody>
      ${ag.map(a => { const f = (F.ag[a.id]?.s || 0) - (+F.ret_ag?.[a.id] || 0), p = +pl.agents?.[a.id] || 0; return `<tr><td>${esc(a.name)}</td><td class="n">${p ? fm(p) : '—'}</td><td class="n">${fm(f)}</td><td class="n">${pctTxt(f, p)}</td></tr>`; }).join('')}</tbody></table></section>` : ''}</div>
      <p class="mut" style="font-size:13px">Fakt: shu oyda yetkazilgan buyurtmalar. Agentlarda — qaytarishlar ayirilgan sof savdo (Panel, KPI va ish haqidagidek).${pl.updated_by ? ` Reja oxirgi marta ${tm(pl.updated_at)} da o'zgartirildi: ${esc(sName(pl.updated_by))}.` : ''}</p>`;
  },
};
function planSheet() {
  if (!ready(planSheet, ['plan'])) return;   // the plan is saved whole: an old one would take back what was written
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
  await busy(btn, async () => { await q(sb.from('plans').upsert(row, { onConflict: 'month' })); closeSheet(); toast(`${monthName(S.month)} rejasi saqlandi`); await saved('plan'); render(); });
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

/* ---------- the owner's watch: the nightly copy, deleted documents, errors on the phones ---------- */
// on the Panel: red when the nightly copy is older than 36 hours; yellow for a big copy, errors of the day, documents deleted this week
function watchAlert() {
  const w = HAS.watch && D.watch; if (!w) return '';
  const out = [];
  if (w.backup_h == null || +w.backup_h > 36) out.push(['new', w.backup_h == null ? 'Zaxira nusxa haqida xabar yo\'q' : `Zaxira nusxa ${Math.floor(+w.backup_h)} soatdan beri olinmagan`]);
  else if (+w.backup_mb >= 70) out.push(['explained', `Zaxira fayli katta: ${String(w.backup_mb).replace('.', ',')} MB (GitHub 100 MB dan kattasini olmaydi)`]);
  out.push(...chkAlert(w));
  if (+w.errors) out.push(['explained', `Telefonlarda ${w.errors} ta xato (oxirgi 24 soat)`]);
  if (+w.deleted) out.push(['explained', `${w.deleted} ta hujjat o'chirilgan (oxirgi 7 kun)`]);
  return out.map(([c, t]) => `<a class="iss-al iss-${c}" href="#nazorat"><b>${esc(t)}</b></a>`).join('');
}
// the nightly check (0029): red when it found a red problem or has not run for 36 hours, yellow for a yellow one.
// A database before 28 has no "check": nothing is said.
function chkAlert(w) {
  const c = w.check; if (!c) return [];
  if (+c.h > 36) return [['new', c.note ? "Tungi tekshiruv hali bir marta ham o'tmagan" : `Tungi tekshiruv ${Math.floor(+c.h)} soatdan beri o'tmagan`]];
  if (c.note) return [];   // the update's start line, less than 36 hours old: the first night has not come yet
  const out = +c.red ? [['new', `Tungi tekshiruv: ${c.red} ta qizil muammo`]] : +c.yellow ? [['explained', `Tungi tekshiruv: ${c.yellow} ta ogohlantirish`]] : [];
  if (+c.tried > +c.sent) out.push(['explained', "Tungi tekshiruv xabari Telegram'ga yetmadi"]);   // linked owners Telegram refused
  return out;
}
async function watchTick() {
  if (document.hidden || !HAS.watch) return;
  const was = watchAlert(); await load('watch').catch(() => { });
  if (S.view === 'panel' && sheet.hidden && watchAlert() !== was) render();
}
const DOCN = { payments: "To'lov", expenses: 'Xarajat', handovers: 'Pul topshirish', cash_moves: "Kassalar o'rtasida o'tkazma", receipts: 'Kirim (ombor)',
  supplier_payments: "Ta'minotchiga to'lov", write_offs: 'Hisobdan chiqarish', stock_counts: "Ombor sanog'i", cash_issues: 'Kassa farqi' };
function docLine(r) {
  const d = r.doc || {}, bits = [];
  if (d.date) bits.push(dFull(d.date));
  if (d.client_id) bits.push(cName(d.client_id));
  if (d.staff_id) bits.push(sName(d.staff_id));
  if (d.supplier_id) bits.push(supName(d.supplier_id));
  if (d.category) bits.push(d.category);
  if (d.method) bits.push(PM[d.method] || d.method);
  if (r.tbl === 'cash_moves') bits.push(`${d.from_id ? boxName(d.from_id) : 'tashqaridan'} → ${d.to_id ? boxName(d.to_id) : 'tashqariga'}`);
  if (r.tbl === 'cash_issues') bits.push(`kutilgan ${fm(d.expected)}, sanalgan ${fm(d.actual)}`);
  if (r.tbl === 'write_offs' && d.reason) bits.push(d.reason);
  if (d.note) bits.push(d.note);
  const ls = r.lines || [], pn = id => M.products.get(id)?.name || '—';
  const lt = ls.slice(0, 6).map(l => `${pn(l.product_id)}: ${l.qty != null ? fm(l.qty) : `${fm(l.expected)} → ${fm(l.actual)}`}`).join(', ');
  return esc(bits.join(' · ')) + (lt ? `<br><small class="mut">${esc(lt)}${ls.length > 6 ? ` va yana ${ls.length - 6} ta` : ''}</small>` : '');
}
const uaShort = ua => ((ua || '').match(/Android [\d.]+|iPhone OS [\d_]+|iPad; CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_.]+/)?.[0] || '').replace(/_/g, '.');
function bkHtml() {
  const w = D.watch || {}, wait = w.backup_note === 'kuzatuv boshlandi', old = w.backup_h == null || +w.backup_h > 36, big = +w.backup_mb >= 70;
  const [c, t] = old ? ['bad', 'Eskirgan'] : wait ? ['warn', 'Kutilmoqda'] : big ? ['warn', 'Fayl katta'] : ['ok', 'Joyida'];
  return `<p>${!w.backup_at ? "Nusxa haqida xabar hali kelmagan" : wait ? `Kuzatuv boshlangan: <b>${dFull(tkDay(w.backup_at))} ${tkHm(w.backup_at)}</b>, nusxa hali xabar bermagan`
      : `Oxirgi nusxa: <b>${dFull(tkDay(w.backup_at))} ${tkHm(w.backup_at)}</b>${w.backup_mb != null ? ` · fayl ${String(w.backup_mb).replace('.', ',')} MB` : ''}`} <span class="bdg ${c}">${t}</span></p>`;
}
VIEWS.nazorat = {
  html() {
    return `<div class="vh"><h1>Nazorat</h1></div>
      <section class="sec"><h2>Tungi tekshiruv</h2><p class="sub">Har kecha zaxira nusxadan keyin dastur o'zini o'zi tekshiradi: bir raqam turli yo'l bilan sanalganda teng chiqadimi, o'tgan oylar o'z-o'zidan o'zgarmadimi, bo'lishi mumkin bo'lmagan narsa (minus kassa, ikki marta yozilgan to'lov) yo'qmi. Natija ertalab Telegram'ingizga keladi va shu yerda turadi. Qizil — hisobda xato bo'lishi mumkin: xabarni dasturchiga yuboring. Sariq — ishda e'tibor kerak.</p><div id="nz_chk"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Zaxira nusxa</h2><div id="nz_bk">${bkHtml()}</div>
        <p class="sub">Nusxa har kecha 02:00 da GitHub'da (Distributsiya_zahira) olinadi va shu yerga xabar beradi. 36 soatdan eski bo'lsa, Panelda qizil ogohlantirish chiqadi: GitHub → Actions → «Kunlik zaxira»da xatoni ko'ring yoki «Run workflow» tugmasini bosing.</p></section>
      <section class="sec"><h2>O'chirilgan yozuvlar</h2><p class="sub">To'lov, xarajat, pul topshirish, kassa va ombor hujjatlari o'chirilganda shu yerda butunligicha qoladi: kim, qachon, nimani, nega. Hech kim o'zgartira olmaydi.</p><div id="nz_del"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Arxiv tarixi</h2><p class="sub">Do'kon yoki xodim arxivga olinganda va qaytarilganda: kim, qachon, nega. Hech kim o'zgartira olmaydi.</p>${alogHtml()}</section>
      <section class="sec"><h2>Rasmsiz yetkazilganlar</h2><p class="sub">Ofis yetkazishni dostavshikning rasmisiz yopsa, sababi bilan shu yerda turadi (oxirgi 60 kun). Dostavshik rasm olishi majburiy: bu yerda ko'p bo'lsa, sababini so'rang.</p><div id="nz_np"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Telefonlardagi xatolar</h2><p class="sub">Ilova xodimning telefonida xato bersa, shu yerga yoziladi (60 kun saqlanadi). Bir xil xato bir soat ichida bir qatorda sanaladi.</p><div id="nz_err"><p class="mut">Yuklanmoqda…</p></div></section>`;
  },
  async after() {
    load('watch').then(() => { const k = $('#nz_bk'); if (k) k.innerHTML = bkHtml(); }, () => { });
    chkFill(); npFill();
    const [dl, er] = await Promise.all([q(sb.from('deleted_docs').select('*').order('at', { ascending: false }).limit(300)).catch(e => e),
      q(sb.from('app_errors').select('*').order('last_at', { ascending: false }).limit(200)).catch(e => e)]);
    const a = $('#nz_del'), b = $('#nz_err'); if (!a || !b) return;
    a.innerHTML = dl instanceof Error ? `<p class="red">${esc(errText(dl))}</p>` : !dl.length ? `<p class="empty">Hech narsa o'chirilmagan</p>`
      : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th>Nima</th><th class="n">Summa</th><th>Sababi</th></tr></thead><tbody>
        ${dl.map(r => `<tr><td>${dFull(tkDay(r.at))} ${tkHm(r.at)}</td><td>${r.actor ? esc(sName(r.actor)) : 'SQL Editor'}</td><td><b>${esc(DOCN[r.tbl] || r.tbl)}</b><br>${docLine(r)}</td><td class="n">${r.amount != null ? fm(r.amount) : '—'}</td><td>${esc(r.reason)}</td></tr>`).join('')}</tbody></table></div>`;
    b.innerHTML = er instanceof Error ? `<p class="red">${esc(errText(er))}</p>` : !er.length ? '<p class="empty">Xato yozilmagan</p>'
      : `<div class="scroll"><table class="stack"><thead><tr><th>Oxirgi marta</th><th>Xodim</th><th>Ilova</th><th>Xato</th><th class="n">Necha marta</th></tr></thead><tbody>
        ${er.map(r => `<tr><td>${dFull(tkDay(r.last_at))} ${tkHm(r.last_at)}</td><td>${r.staff_id ? esc(sName(r.staff_id)) : '—'}</td><td>${esc(r.ver || '')}${r.view ? ` · ${esc(r.view)}` : ''}<br><small class="mut">${esc(uaShort(r.ua))}</small></td>
          <td><span style="word-break:break-word">${esc(r.msg)}</span>${r.stack ? `<details><summary class="mut">batafsil</summary><pre style="white-space:pre-wrap;font-size:11px;margin:4px 0 0">${esc(r.stack)}</pre></details>` : ''}</td><td class="n">${r.n}</td></tr>`).join('')}</tbody></table></div>`;
  },
};

// the nightly check (0029): the last answer with what it found, the owner's Telegram, every rule, the history
async function chkFill() {
  let l, last, rs;
  try {
    [l, [last], rs] = await Promise.all([
      q(sb.from('tekshiruv_log').select('id, at, note, took_ms, total, red, yellow, sent, tried').order('id', { ascending: false }).limit(15)),
      q(sb.from('tekshiruv_log').select('id, at, took_ms, total, red, yellow, sent, tried, items').is('note', null).order('id', { ascending: false }).limit(1)),
      q(sb.rpc('tekshiruv_qoidalar')), load('tg').catch(() => { })]);
  } catch (e) { l = e; }
  const el = $('#nz_chk'); if (!el) return;
  if (l instanceof Error) { el.innerHTML = /bazani yangilash/i.test(l.message) ? '<p class="mut">Bazani yangilash kerak (29-tekshiruv.sql).</p>' : `<p class="red">${esc(l.message)}</p>`; return; }
  const at = t => `${dFull(tkDay(t))} ${tkHm(t)}`, sec = ms => `${String(((+ms || 0) / 1000).toFixed(1)).replace('.', ',')} soniya`;
  const R = new Map(rs.map(r => [r.k, r])), runs = l.filter(r => !r.note), start = l.find(r => r.note);
  const isRed = i => i.n < 0 || R.get(i.k)?.lvl === 'qizil';
  let h;
  if (!last) h = `<p>Hali bir marta ham o'tmagan${start ? ` (kuzatuv ${at(start.at)} da boshlangan)` : ''}. Birinchi tekshiruv kechasi, zaxira nusxadan keyin o'tadi.</p>`
    + (start && (Date.now() - new Date(start.at)) / 36e5 > 36 ? `<p class="red">36 soatdan beri bir marta ham o'tmagan: GitHub → Distributsiya_zahira → Actions → «Kunlik zaxira»da «Tungi tekshiruv» qadamini ko'ring.</p>` : '');
  else {
    const old = (Date.now() - new Date(last.at)) / 36e5 > 36;
    const [c, t] = old ? ['bad', 'Eskirgan'] : last.red ? ['bad', `Qizil: ${last.red}`] : last.yellow ? ['warn', `Sariq: ${last.yellow}`] : ['ok', 'Hammasi joyida'];
    const bad = (last.items || []).filter(i => i.n && R.has(i.k)).sort((a, b) => isRed(b) - isRed(a));
    h = `<p>Oxirgi tekshiruv: <b>${at(last.at)}</b> · ${last.total} ta qoida · ${sec(last.took_ms)} <span class="bdg ${c}">${t}</span></p>`
      + (old ? `<p class="red">Tekshiruv 36 soatdan beri o'tmagan: GitHub → Distributsiya_zahira → Actions → «Kunlik zaxira»da «Tungi tekshiruv» qadamini ko'ring.</p>` : '')
      + bad.map(i => {
        const r = R.get(i.k), ls = i.l || [];
        return `<div class="iss-al iss-${isRed(i) ? 'new' : 'explained'}"><b>${isRed(i) ? '🔴' : '🟡'} ${esc(r.m)}</b> — ${i.n < 0 ? 'tekshiruv ishlamadi' : `${i.n} ta`}
          <br><small class="mut">${esc(r.izoh)}</small>${ls.length ? `<ul style="margin:8px 0 0;padding-left:20px">${ls.map(x => `<li style="word-break:break-word">${esc(x)}</li>`).join('')}</ul>` : ''}
          ${i.n > ls.length ? `<p class="mut" style="margin:4px 0 0">… va yana ${i.n - ls.length} ta</p>` : ''}</div>`;
      }).join('')
      + `<p class="sub">Telegram: ${tgSent(last)}.</p>`;
  }
  const bot = D.settings.tg_bot, me = D.tg.get(S.me.id), on = !!(me?.linked || me?.tg_user_id);
  h += `<p>Sizning Telegram'ingiz: ${on ? '<span class="bdg ok">Ulangan</span> — natija har kecha shu yerga keladi.' : bot ? "<span class=\"bdg warn\">Ulanmagan</span> — natija Telegram'ga kelishi uchun bir marta ulang." : '<span class="bdg warn">Bot hali ulanmagan</span> (Sozlamalar → Telegram)'}</p>`
    + (!on && bot ? `<div id="tg_code"><button class="btn pri" data-a="tgLink">Telegram'ni ulash</button></div>` : '');
  const ln = new Map((last?.items || []).map(i => [i.k, i.n]));
  h += `<details class="pctl" style="margin-top:12px"><summary>Hamma qoidalar (${rs.length} ta)</summary><div class="scroll"><table class="stack"><thead><tr><th>Qoida</th><th>Nimani tekshiradi</th><th>Oxirgi natija</th></tr></thead><tbody>
    ${rs.map(r => { const n = ln.get(r.k); return `<tr><td><b>${esc(r.t)}</b> <span class="tag">${r.lvl}</span></td><td>${esc(r.izoh)}</td>
      <td>${n == null ? '—' : n < 0 ? '<span class="bdg bad">Ishlamadi</span>' : n ? `<span class="bdg ${r.lvl === 'qizil' ? 'bad' : 'warn'}">${n} ta</span>` : '<span class="bdg ok">Joyida</span>'}</td></tr>`; }).join('')}</tbody></table></div></details>`;
  if (runs.length) h += `<details class="pctl" style="margin-top:12px"><summary>Tarix (oxirgi ${runs.length} ta)</summary><div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th class="n">Qizil</th><th class="n">Sariq</th><th class="n">Vaqt</th><th>Telegram</th></tr></thead><tbody>
    ${runs.map(r => `<tr><td>${at(r.at)}</td><td class="n">${r.red ? `<b class="red">${r.red}</b>` : 0}</td><td class="n">${r.yellow}</td><td class="n">${sec(r.took_ms)}</td><td>${r.sent == null ? '—' : +r.tried > +r.sent ? `<span class="red">${r.tried} tadan ${r.sent} taga</span>` : `${r.sent} kishiga`}</td></tr>`).join('')}</tbody></table></div></details>`;
  el.innerHTML = h;
}
// what became of a run's message: not sent at all, nobody linked, Telegram refused it, or delivered
const tgSent = r => r.sent == null ? "bu tekshiruv haqida xabar yuborilmagan (GitHub'da TELEGRAM_BOT_TOKEN siri yo'q yoki tekshiruv qo'lda ishga tushirilgan)"
  : +r.tried > +r.sent ? `Telegram xabarni qabul qilmadi: ${r.tried} ta rahbardan ${r.sent} tasiga yetdi (GitHub'dagi TELEGRAM_BOT_TOKEN sirini tekshiring)`
  : +r.sent ? `xabar ${r.sent} kishiga yuborildi` : "xabar hech kimga yuborilmadi: rahbarning Telegram'i ulanmagan";

// deliveries the office closed without their photo (0025): when, who, which order, why
async function npFill() {
  let l; try { l = await q(sb.from('orders').select('id, no, client_id, total, status, delivered_at, delivered_by, nophoto_reason').neq('nophoto_reason', '')
    .gte('delivered_at', dayRange(addDays(today(), -60))[0]).order('delivered_at', { ascending: false }).limit(300)); } catch (e) { l = e; }
  const el = $('#nz_np'); if (!el) return;
  el.innerHTML = l instanceof Error ? `<p class="red">${esc(errText(l))}</p>` : !l.length ? '<p class="empty">Oxirgi 60 kunda ofis rasmsiz yetkazmagan</p>'
    : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim yopdi</th><th>Buyurtma</th><th class="n">Summa</th><th>Sababi</th></tr></thead><tbody>
      ${l.map(o => `<tr><td>${dFull(tkDay(o.delivered_at))} ${tkHm(o.delivered_at)}</td><td>${o.delivered_by ? esc(sName(o.delivered_by)) : '—'}</td><td><b>${esc(o.no)}</b> · ${esc(cName(o.client_id))}${o.status !== 'delivered' ? ' ' + badge(o.status) : ''}</td><td class="n">${fm(o.total)}</td><td>${esc(o.nophoto_reason)}</td></tr>`).join('')}</tbody></table></div>`;
}
const alogHtml = () => !HAS.alog ? '<p class="mut">Bazani yangilash kerak (18-arxiv.sql).</p>' : !D.alog.length ? "<p class=\"empty\">Hali hech narsa arxivga olinmagan</p>"
  : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th>Nima</th><th>Amal</th><th>Sababi</th></tr></thead><tbody>
    ${D.alog.slice(0, 300).map(r => `<tr><td>${dFull(tkDay(r.at))} ${tkHm(r.at)}</td><td>${r.actor ? esc(sName(r.actor)) : 'SQL Editor'}</td><td>${r.kind === 'staff' ? 'Xodim' : "Do'kon"}: <b>${esc(r.kind === 'staff' ? sName(r.obj_id) : cName(r.obj_id))}</b></td>
      <td>${r.action === 'archive' ? '<span class="bdg bad">Arxivga</span>' : '<span class="bdg ok">Qaytarildi</span>'}</td><td>${esc(r.reason || '—')}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>`;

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
  const has = n.staff || n.clients || n.orders, m0 = today().slice(0, 7), mp = shiftMonth(m0, -1);
  b.innerHTML = `<p class="sub">Hisobotlarni tekshirish uchun: o'tgan oyda (${monthName(mp)}) taxminan 300 mln, shu oyda (${monthName(m0)}, bugungacha) taxminan 400 mln so'mlik yetkazilgan buyurtmalar — agenti yo'q, joylashuvi belgilangan 400 tagacha haqiqiy do'koningizda (avval Sales Doctor agenti yozilmaganlari, omborga yaqinlari; ular kam bo'lsa — 150 ta sinov do'konida). Sinov xodimlari: 2 supervayzer, 6 agent, 4 dostavshik (GPS yo'li va yoqilg'isi bilan); tashriflar, to'lovlar, qaytarish va almashtirishlar, 2 aksiya va ruxsat bilan chegirma, kirim, xarajatlar va reja. Hammasi «sinov» belgisi bilan yoziladi va bitta tugma bilan o'chiriladi: do'konlar yana agentsiz qoladi. Sinov xodimlarining logini yo'q.</p>
    ${has ? `<p>Hozir bazada: <b>${fm(n.staff)}</b> ta sinov xodimi${n.clients ? `, <b>${fm(n.clients)}</b> ta sinov do'koni` : ''}${n.shops ? `, <b>${fm(n.shops)}</b> ta haqiqiy do'kon sinov agentlariga biriktirilgan` : ''}, <b>${fm(n.orders)}</b> ta buyurtma${n.s1 != null ? ` (${monthName(mp)}: ${fm(n.s1)}, ${monthName(m0)}: ${fm(n.s2)} so'm)` : ''}, <b>${fm(n.payments)}</b> ta to'lov.</p>
      <p class="mut" style="font-size:13px">Sinov ma'lumotlari turganda o'sha oylarni yopib, kassa va omborni sanab bo'lmaydi (ularning puli va mahsuloti qoldiqda): avval ularni o'chiring. Do'konlarga agentni ham o'chirgandan keyin biriktirgan ma'qul.</p><button class="btn danger" data-a="dmDrop">Sinov ma'lumotlarini o'chirish</button>`
      : `<button class="btn pri" data-a="dmMake">Sinov ma'lumotlarini yaratish</button>${D.products.some(p => p.active !== false && +p.price > 0) ? '' : '<p class="mut">Avval Ombor bo\'limida mahsulotlar va narxlarni kiriting.</p>'}`}`;
}
async function demoRun(btn, rpc, label) {
  await busy(btn, async () => {
    btn.textContent = label;
    const r = await q(sb.rpc(rpc)).catch(e => { throw /statement timeout|canceling statement/i.test(e.message) ? new Error(`Bazada vaqt yetmadi. Supabase → SQL Editor'da «${rpc === 'make_demo' ? '11-sinov-yaratish' : '12-sinov-ochirish'}.sql» faylini ishga tushiring.`) : e; });
    if (r?.photos?.length) for (let i = 0; i < r.photos.length; i += 100) await q(sb.storage.from('photos').remove(r.photos.slice(i, i + 100)));
    toast(rpc === 'make_demo' ? `Tayyor: ${fm(r.shops ?? r.clients)} ta do'kon, ${fm(r.orders)} ta buyurtma, ${fm(r.payments)} ta to'lov yaratildi` : `Sinov ma'lumotlari o'chirildi (${fm(r.rows)} ta yozuv)`);
    await saved(...ALL); render();
  });
}

/* ---------- closing months, freeing space ---------- */
const fmBytes = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
const isClosed = m => D.closed.has(m);
const closedNote = m => isClosed(m) ? `<p class="note"><b>${monthName(m)} yopilgan.</b> Bu oyning yozuvlarini o'zgartirib bo'lmaydi${S.role === 'rahbar' ? `; kerak bo'lsa, <a href="#sozlama">Sozlamalar</a>da qayta oching` : ''}.</p>` : '';
const LIMITS = { db: 500 * 1048576, photos: 1024 * 1048576 }; // Supabase free plan
async function archFill(again = false) {
  if (!$('#arch')) return;
  if (again || !D.arch) try { await load('arch'); } catch (e) { const t = errText(e), b = $('#arch'); if (b) b.innerHTML = /^Internet aloqasi/.test(t) ? '<p class="mut">Yuklanmadi: internet qaytganda o\'zi chiqadi.</p>' : `<p class="red">${esc(t)}</p>`; return; }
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
    ["Qaytarishlar (do'konlar qarzidan ayirildi), so'm", R(+F.ret || 0)], ['Qaytarishlar soni', F.retn || 0], ["Sof savdo (savdo − qaytarishlar), so'm", R(F.sales - (+F.ret || 0))],
    ["Tushum: naqd, so'm", R(F.pay.cash)], ["Tushum: o'tkazma, so'm", R(F.pay.transfer)], ["Tushum: Click / Payme, so'm", R(F.pay.click)], ["Tushum jami, so'm", R(inc)],
    ["Xarajatlar, so'm", R(+F.exp || 0)],
    ...(owner ? [["Yalpi foyda, so'm", R(+F.gross || 0)], [`Mol yo'qotish (hisobdan chiqarilgan, sanoqda kam${HAS.qb ? ', qaytgan mollar qabulida brak va kam' : ''}), so'm`, R((+F.woff || 0) + (+F.cnt || 0))], ["Sof foyda (yalpi foyda − xarajatlar − mol yo'qotish), so'm", R((+F.gross || 0) - (+F.exp || 0) - (+F.woff || 0) - (+F.cnt || 0))], ["Zararsizlik nuqtasi (yalpi foyda), so'm", plan?.bep != null ? R(+plan.bep) : '']] : []),
    ["Mijozlar qarzi (fayl olingan paytda), so'm", S1(debtors, c => debtOf(c.id))], ['Fayl olingan', `${tm(new Date())} · ${S.me.name}`]] });
  const days = Array.from({ length: dim(m) }, (x, i) => { const s = +F.days[i + 1] || 0, p = F.paydays[i + 1] || {}, c = +p.cash || 0, t = +p.transfer || 0, k = +p.click || 0; return [dFull(`${m}-${pad(i + 1)}`), R(s), R(c), R(t), R(k), R(c + t + k), R(s - c - t - k)]; });
  sheets.push({ name: 'Kunlik', rows: [['Sana', "Savdo, so'm", 'Naqd', "O'tkazma", 'Click / Payme', 'Tushum jami', 'Savdo − tushum'], ...days, total(7, [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6].map(j => sum(days, d => d[j])))] });
  sheets.push({ name: 'Mahsulotlar', rows: [['Mahsulot', 'Birlik', 'Reja', 'Fakt', "Fakt summa, so'm", 'Bajarilish, %'],
    ...P.map(p => { const r = +plan?.items?.[p.id] || 0, f = F.prod[p.id] || {}; return [p.name, p.unit || '', r || '', +f.q || 0, R(+f.s || 0), r ? R((+f.q || 0) / r * 100) : '']; }), total(6, [4], [S1(P, p => F.prod[p.id]?.s)])] });
  const agIds = [...new Set([...staffBy('agent').map(a => a.id), ...Object.keys(F.ag), ...Object.keys(F.ret_ag || {})])];
  sheets.push({ name: 'Agentlar', rows: [['Agent', "Reja, so'm", "Savdo, so'm", "Qaytarishlar, so'm", "Sof savdo, so'm", 'Bajarilish (sof savdo), %', 'Buyurtmalar', 'AKB (mijozlar)'],
    ...agIds.map(id => { const g = F.ag[id] || { n: 0, s: 0, akb: 0 }, t = +plan?.agents?.[id] || 0, rt = +F.ret_ag?.[id] || 0; return [id === '-' ? 'Ofis (agentsiz)' : sName(id), t || '', R(+g.s), R(rt), R(+g.s - rt), t ? R((+g.s - rt) / t * 100) : '', +g.n, +g.akb]; })] });
  const drIds = [...new Set([...staffBy('driver').map(d => d.id), ...done.map(o => o.driver_id).filter(Boolean)])];
  sheets.push({ name: 'Dostavshiklar', rows: [['Dostavshik', 'Yetkazgan buyurtmalar', "Summa, so'm", "Naqd olgan, so'm", "Topshirgan, so'm"],
    ...drIds.map(id => { const os = done.filter(o => o.driver_id === id); return [sName(id), os.length, S1(os, o => o.total), S1(pays.filter(p => p.staff_id === id && p.method === 'cash'), p => p.amount), S1(hands.filter(h => h.staff_id === id), h => h.amount)]; })] });
  const bq = o => sum(itemsOf(o), i => i.bonus || 0);
  sheets.push({ name: 'Buyurtmalar', rows: [['№', 'Sana', 'Mijoz', 'Tuman', 'Agent', 'Dostavshik', 'Holat', "Summa, so'm", ...P.map(p => p.short || p.name), 'Bonus (bepul)', 'Yetkazilgan', 'Izoh'],
    ...orders.map(o => [o.no, dFull(o.date), cl(o.client_id).name || '—', cl(o.client_id).district || '', o.agent_id ? sName(o.agent_id) : 'Ofis', o.driver_id ? sName(o.driver_id) : '', ST[o.status] || o.status, R(+o.total), ...P.map(p => pq(o, p.id) || ''), bq(o) || '', o.delivered_at ? tm(o.delivered_at) : '', [o.note, o.manual && `Ruxsat bilan${+o.disc_pct ? ': ' + pctS(o.disc_pct) + '% chegirma' : ''}${o.manual_note ? ' (' + o.manual_note + ')' : ''}`, o.cancel_reason && 'Bekor qilish sababi: ' + o.cancel_reason].filter(Boolean).join(' · ')]),
    { bold: true, v: ['Jami', `${live.length} ta`, '', '', '', '', 'bekor qilinganlarsiz', S1(live, o => o.total), ...P.map(p => sum(live, o => pq(o, p.id)) || ''), sum(live, bq) || '', '', ''] }] });
  sheets.push({ name: "To'lovlar", rows: [['Sana', 'Vaqt', 'Mijoz', 'Usul', 'Kim qabul qildi', "Summa, so'm", 'Izoh'],
    ...pays.map(p => [dFull(p.date), hm(p.created_at), cl(p.client_id).name || '—', PM[p.method] || p.method, p.staff_id ? sName(p.staff_id) : 'Ofis', R(+p.amount), p.note || '']), total(7, [5], [S1(pays, p => p.amount)])] });
  const mi = D.iss.filter(x => x.date >= d1 && x.date < d2);
  if (HAS.iss && mi.length) sheets.push({ name: 'Kassa farqlari', rows: [ISS_H, ...mi.map(x => issRow(x).map(v => typeof v === 'number' ? R(v) : v)),
    total(14, [5, 11], [R(sum(mi, issDiff)), R(sum(mi, issFine))])] });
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
  // cash collection (0022)
  colNew: id => colNewSheet(id || ''),
  colGive: (id, b) => colGive(b),
  colOpen: id => colSheet(id),
  colNo: id => colFailSheet(id),
  colGot: (id, b) => colGot(id, b),
  colFail: (id, b) => colFail(id, b),
  colCancel: (id, b) => busy(b, async () => { const x = D.cols.find(y => y.id === id); if (!x) return;
    const why = await ask(`${cName(x.client_id)}: ${sName(x.driver_id)}ga topshirilgan ${fm(x.amount)} so'm inkassatsiya bekor qilinsinmi?`, 1); if (!why) return;
    try { await q(sb.rpc('col_cancel', { cid: id, reason: why })); } catch (e) { await load('cols').catch(() => { }); render(); throw e; }
    toast('Bekor qilindi'); await saved('cols'); render(); }),
  prTab(id) { S.f.pr.tab = id; render(); },
  pmNew: () => promoSheet(''), pmOpen: id => promoSheet(id), pmCopy: id => promoSheet(id, true), pmSave: (id, b) => pmSave(id, b), pmDel: (id, b) => pmDel(id, b),
  grNew: () => grantSheet(''), grOpen: id => grantSheet(id), grSave: (id, b) => grSave(id, b), grDel: (id, b) => grDel(id, b),
  ordOpen: id => ordOpen(id),
  close: () => tryClose(),
  async logout() { track.stop(); await sb?.auth.signOut(); location.hash = ''; location.reload(); },
  ckOpen: () => ckOpen(),
  ckPick(id) { S.ck.cid = id; S.ck.path = null; S.ph.photo = null; S.ph.live = false; cam.close(); ckRender(); },
  ckSave: (id, b) => ckSave(b),
  phLive() { S.ph.live = true; phRender(); },
  // a shop's photos
  shpLive(s) { const st = S.shp; if (st && !st.live && !st.saving) { st.live = s; st.vid = null; shpRender(); } },
  shpStop() { cam.close(); if (S.shp) { S.shp.live = null; S.shp.vid = null; shpRender(); } },
  shpShot: (id, b) => busy(b, shpShot),
  shpDrop(k) { const [s, i] = k.split(':'), a = S.shp?.saving ? null : S.shp?.add[s]; if (a?.[+i]) { URL.revokeObjectURL(a[+i].url); a.splice(+i, 1); shpRender(); } },
  shpBig(pid) { if (S.shp) { S.shp.big = pid && S.shp.big !== pid ? pid : null; shpRender(); } },
  shpDel: (pid, b) => busy(b, async () => {
    const st = S.shp, x = st?.list?.find(r => r.id === pid); if (!x) return;
    if (!(await ask("Bu rasm o'chirilsinmi? Uni qaytarib bo'lmaydi."))) return;
    await q(sb.from('shop_photos').delete().eq('id', pid));
    await sb.storage.from('photos').remove([x.path]);   // if the file stays, only its space is lost
    toast("Rasm o'chirildi"); st.list = st.list.filter(y => y.id !== pid); await shpLoad(st.cid, true); }),
  phShot: () => phShot().catch(e => toast(errText(e), 1)),
  phRetake() { S.ph.photo = null; S.ph.live = true; if (S.ck) S.ck.path = null; if (S.dl) S.dl.path = null; phRender(); S.ph.onChange?.(); },
  // orders
  oNew: () => orderSheet(''),
  cOrder: id => orderSheet('', { client_id: id }),
  // the agent's «Xarita» (stage 29)
  // the weekly plan (0030)
  wkDay: id => { const w = wkS(); w.day = w.day === +id ? 0 : +id; render(); },
  wkAuto: () => wkAuto(),
  wkDrop: () => { const w = wkS(); if (w.saving) return; w.edit = new Map(); w.res = null; render(); },
  wkSave: () => wkSave(),
  wkUndo: id => wkUndo(id),
  wkDaysOk: id => { const d = $$('.wk_md', sbox).filter(x => x.checked).map(x => +x.value); if (!d.length) return toast('Kamida bitta kunni tanlang', 1); wkSet(id, d); closeSheet(); render(); },
  yqTab: id => { S.f.y.tab = id; S.yqView = null; render(); },
  yqWho: id => { S.f.y.who = id; S.yqView = null; render(); },
  yqOpen: id => yqOpen(id),
  yqOrd: id => { closeSheet(); orderSheet('', { client_id: id }); },
  yqCk: id => { closeSheet(); ckOpen(id); },
  yqCard: id => { closeSheet(); clientSheet(id); },
  yolTog: id => yolTog(id),
  yolUp: id => yolMv(id, -1),
  yolDn: id => yolMv(id, 1),
  yolPlan: () => yolPlan(),
  yolBest: () => yolBest(),
  yolClear: () => yolClear(),
  cHist: id => { closeSheet(); histSheet(id); },
  hsTab: id => { if (S.hs) { S.hs.tab = id; hsDraw(); } },
  oOpen: id => orderSheet(id),
  oPick(id) {
    // pcid: the shop whose prices are on screen (set when the sheet opens, kept while no shop is chosen)
    const old = S.od.pcid || ''; S.od.client_id = id; if (id) S.od.pcid = id;
    S.od.pick = ''; $('#o_pick').innerHTML = pickHtml(); if (!id) $('#o_cq')?.focus();
    const a = $('#p_amt'); if (a && id && !S.od.nd && !a.value && debtOf(id) > 0.5) a.value = fmi(debtOf(id));
    if (S.od.ret && !S.od.id && !S.od.order_id) rtOrders(id);
    if (!id) return;
    // the new shop's price list: prices still at the old shop's price change, prices typed by hand stay
    for (const r of $$('.it', sbox)) { const pid = r.dataset.p, pi = $('.pr', r), bp = $('.bp', r); if (!pi) continue;
      if (Math.abs((amt0(pi.value) || 0) - priceOf(pid, old)) < 0.5) { pi.value = fmi(priceOf(pid, id)); delete pi.dataset.v; } if (bp) bp.textContent = fm(priceOf(pid, id)); }
    const dr = $('#o_dr'), c = M.clients.get(id); if (dr && !dr.value && c?.driver_id && staffBy('driver').some(s => s.id === c.driver_id)) { dr.value = c.driver_id; const st = $('#o_st'); if (st?.value === 'new') { st.value = 'confirmed'; st.dataset.auto = '1'; } }
    if ($('#o_tot')) recalc(); },
  qm(id, b) { const i = $('.q', b.closest('.it')); i.value = Math.max(0, num(i.value) - 1) || ''; recalc(); },
  qp(id, b) { const i = $('.q', b.closest('.it')); i.value = num(i.value) + 1; recalc(); },
  oSave: (id, b) => oSave(b),
  async oRange(id) { setRange(id); S.sel.clear(); await load('orders'); render(); },
  oFold() { S.f.o.open = !S.f.o.open; render(); },
  reload() { location.reload(); },
  netGo: (id, b) => { b.disabled = true; netRetry(true).finally(() => { b.disabled = false; }); },
  oSel(id) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); render(); },
  oSelAll() { const ids = ordersF().slice(0, 400).filter(o => ACTIVE.includes(o.status)).map(o => o.id), all = ids.every(i => S.sel.has(i)); ids.forEach(i => all ? S.sel.delete(i) : S.sel.add(i)); render(); },
  oSelClear() { S.sel.clear(); render(); },
  oAssign: (id, b) => busy(b, async () => { const dr = $('#bk_dr').value; if (!dr) return toast('Dostavshikni tanlang', 1); const n = await q(sb.rpc('assign_driver', { ids: [...S.sel], drv: dr })); S.sel.clear(); toast(`${n} ta buyurtma ${sName(dr)}ga biriktirildi`); await saved('orders'); render(); }),
  oDel: (id, b) => busy(b, async () => { const o = D.orders.find(x => x.id === id); if (!(await ask(`${o.no} buyurtma butunlay o'chirilsinmi? Buni qaytarib bo'lmaydi.`))) return; await q(sb.from('orders').delete().eq('id', id)); closeSheet(); toast("O'chirildi"); await saved('orders', 'debts', 'stock'); render(); }),
  oCancel: id => cancelSheet(id),
  // returns
  rtNew: () => retSheet(''),
  rtOpen: id => retSheet(id),
  rtSt(id) { S.f.q.st = id; render(); },
  rtSave: (id, b) => rtSave(b, id === 'done'),
  rtFinish: (id, b) => rtFinish(id, b),
  rtCancel: id => rtCancelSheet(id),
  rtCancelSave: (id, b) => busy(b, async () => { const r = [$('#cr').value, $('#crn').value.trim()].filter(Boolean).join(': ');
    await q(sb.rpc('cancel_return', { rid: id, reason: r })); closeSheet(); toast('Qaytarish bekor qilindi'); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : [])); render(); }),
  cRet: id => retSheet('', { client_id: id }),
  oRet: id => retSheet('', { order_id: id }),
  oCancelSave: (id, b) => busy(b, async () => { const r = [$('#cr').value, $('#crn').value.trim()].filter(Boolean).join(': '); await q(sb.rpc('set_order_status', { oid: id, st: 'cancelled', reason: r })); tmpOrder({ ...D.orders.find(x => x.id === id), status: 'cancelled', cancel_reason: r }); closeSheet(); toast('Buyurtma bekor qilindi'); render(); await saved('orders', 'stock', 'debts'); render(); }),
  oOnway: (id, b) => busy(b, async () => { await q(sb.rpc('set_order_status', { oid: id, st: 'onway' })); tmpOrder({ ...D.orders.find(x => x.id === id), status: 'onway' }); render(); await saved('orders', 'stock'); render(); }),
  dTab(id) { S.f.d.tab = id; render(); },
  dOpen: id => deliverSheet(id),
  dAllCash() { $('#pc').value = fmi(recalc()); for (const k of ['#pt', '#pk']) if ($(k)) $(k).value = ''; recalc(); },
  dAllDebt() { for (const k of ['#pc', '#pt', '#pk']) if ($(k)) $(k).value = ''; recalc(); },
  dSave: (id, b) => dSave(b),
  // money
  kPay: id => paySheet(id),
  kPaySave: (id, b) => paySave(b),
  kExp: () => expSheet(),
  kExpEdit: id => { const e = D.exps.find(x => x.id === id); if (e) expSheet(e); },
  kExpSave: (id, b) => expSave(b, id),
  kHand: id => handSheet(id),
  kHandSave: (id, b) => handSave(b),
  kPayDel: (id, b) => busy(b, async () => { const p = D.pays.find(x => x.id === id), o = p.order_id && D.orders.find(x => x.id === p.order_id);
    const why = await ask(`${cName(p.client_id)}: ${fm(p.amount)} so'm (${PM[p.method]}${p.order_id ? `, ${o ? o.no + ' ' : ''}yetkazishda olingan` : ''}) to'lovi o'chirilsinmi? Do'konning qarzi shuncha oshadi.`, 1); if (!why) return;
    await delDoc('payments', id, why); toast("To'lov o'chirildi"); await saved('pays', 'debts', 'cash', 'boxrep'); render(); }),
  kExpDel: (id, b) => busy(b, async () => { const e = D.exps.find(x => x.id === id); const why = await ask(`«${e.category}» xarajati, ${fm(e.amount)} so'm, o'chirilsinmi?`, 1); if (!why) return; await delDoc('expenses', id, why); toast("Xarajat o'chirildi"); await saved('exps', 'boxrep', 'rep', 'pnl', 'sal'); render(); }),
  kHandDel: (id, b) => busy(b, async () => { const h = D.hands.find(x => x.id === id); const why = await ask(`${sName(h.staff_id)} topshirgan ${fm(h.amount)} so'm o'chirilsinmi? Pul yana uning qo'lida hisoblanadi.`, 1); if (!why) return; await delDoc('handovers', id, why); toast("O'chirildi"); await saved('hands', 'cash', 'boxrep'); render(); }),
  // cashboxes and money moves
  mvNew: id => moveSheet(id),
  mvFix: id => moveSheet('fix', id),
  mvEdit: id => { const x = D.moves.find(y => y.id === id); if (x) moveSheet(mvKind(x), '', x); },
  mvMode: (id, b) => mvMode(id, b),
  // cash differences
  isNew: () => issueSheet(null, {}),
  isEdit: id => { const x = D.iss.find(y => y.id === id); if (x) issueSheet(x); },
  isOpen: id => issOpen(id),
  isKind: (id, b) => { const seg = b.closest('.seg'); seg.dataset.kind = id; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); isRes(); },
  isSave: (id, b) => isSave(b),
  isReason: id => isReasonSheet(id),
  isReasonSave: (id, b) => { const k = $('#is_rk1').value, t = $('#is_rs1').value.trim(); if (!k) return toast("Sababni ro'yxatdan tanlang", 1);
    return busy(b, async () => { await q(sb.rpc('cash_issue_reason', { iid: id, kind: k, txt: t || null })); closeSheet(); toast('Sabab yozildi: farq sariq'); await saved('iss'); render(); }); },
  isOk: (id, b) => busy(b, async () => { const x = D.iss.find(y => y.id === id); if (!x) return;
    if (!(await ask(`${dFull(x.date)}, ${boxName(x.cashbox_id)}: ${issDiff(x) < 0 ? 'kamomad' : 'ortiqcha'} ${fm(Math.abs(issDiff(x)))} so'm. Sabab: ${issRk(x)}${x.reason ? ' — ' + x.reason : ''}.${x.fine ? ` Jarima: ${fm(x.fine)} so'm — ${sName(x.fine_staff)}.` : ' Jarima belgilanmagan.'} Hal qilindi (yashil) deb belgilansinmi?`))) return;
    await q(sb.rpc('cash_issue_resolve', { iid: id, ok: true })); closeSheet(); toast('Hal qilindi'); await saved('iss'); render(); }),
  isFine: id => isFineSheet(id),
  isFineSave: (id, b) => isFineSave(id, b),
  isFineAll: id => { const x = D.iss.find(y => y.id === id); if (!x) return; $('#is_fine').value = String(-issDiff(x)); const w = x.driver_id || x.agent_id || x.taker_id;
    if (w) { const sel = $('#is_fw'); if (![...sel.options].some(o => o.value === w)) sel.insertAdjacentHTML('beforeend', opts([[w, sName(w)]], w)); sel.value = w; } },
  isFineDel: (id, b) => busy(b, async () => { if (!(await ask("Jarima olib tashlansinmi?"))) return;
    await q(sb.rpc('cash_issue_fine', { iid: id, fine_sum: null, fine_who: null, note: null })); closeSheet(); toast('Jarima olib tashlandi'); await saved('iss'); render(); }),
  isReopen: (id, b) => busy(b, async () => { if (!(await ask("Farq qayta ochilsinmi? U sariq bo'ladi: sababini va summalarini yana o'zgartirish mumkin. Jarima o'z holicha qoladi."))) return;
    await q(sb.rpc('cash_issue_resolve', { iid: id, ok: false })); closeSheet(); toast('Qayta ochildi'); await saved('iss'); render(); }),
  isDel: (id, b) => busy(b, async () => { const x = D.iss.find(y => y.id === id); if (!x) return;
    const why = await ask(`${dFull(x.date)}, ${boxName(x.cashbox_id)}: ${issDiff(x) < 0 ? 'kamomad' : 'ortiqcha'} ${fm(Math.abs(issDiff(x)))} so'm o'chirilsinmi? Kassadagi tuzatish ham o'chadi. Faqat xato yozilgan bo'lsa o'chiring.`, 1); if (!why) return;
    await q(sb.rpc('cash_issue_delete', { iid: id, why })); if (HAS.watch) load('watch').catch(() => { }); closeSheet(); toast("O'chirildi"); await saved('iss', 'moves', 'boxrep'); render(); }),
  isSt: id => { S.f.is.st = id; render(); },
  isTab: id => { S.f.is.tab = S.role === 'rahbar' ? id : 'list'; render(); },
  // a person in the statistics: their cases, all of them
  isWho: id => { if (S.f.is.tab === 'stat' && S.role === 'rahbar') { S.f.is = { ...S.f.is, tab: 'list', st: 'all', who: id }; } else S.f.is.who = S.f.is.who === id ? '' : id; render(); },
  mvSave: (id, b) => mvSave(id, b),
  mvDel: (id, b) => busy(b, async () => { const x = D.moves.find(y => y.id === id); if (!x) return;
    const why = await ask(`${x.from_id ? boxName(x.from_id) : 'Tashqaridan'} → ${x.to_id ? boxName(x.to_id) : 'tashqariga'}, ${fm(x.amount)} so'm: yozuv o'chirilsinmi?`, 1); if (!why) return;
    await delDoc('cash_moves', id, why); toast("O'chirildi"); await saved('moves', 'boxrep'); render(); }),
  // a shop's reconciliation act
  cAct: id => actSheet(id),
  actShow: (id, b) => actShow(id, b),
  actPrint: () => actPrint(),
  actXls: (id, b) => actXls(b),
  // stock
  rNew: () => recSheet(),
  rSave: (id, b) => recSave(b),
  rDel: (id, b) => busy(b, async () => { const r = D.receipts.find(x => x.id === id); const why = await ask(`${dFull(r.date)} kirimi${r.note ? ` («${r.note}»)` : ''} o'chirilsinmi? Ombor qoldig'i shuncha kamayadi${r.supplier_id && +r.total ? `, ${supName(r.supplier_id)}ga qarzimiz ${fm(r.total)} so'mga kamayadi` : ''}.`, 1); if (!why) return; await delDoc('receipts', id, why); toast("Kirim o'chirildi"); await saved('receipts', 'stock', 'sup'); render(); }),
  // suppliers, write-offs, stock counts
  supNew: () => supSheet(''),
  supEdit: id => supSheet(id),
  supSave: (id, b) => supSave(id, b),
  supDel: (id, b) => busy(b, async () => { if (!(await ask(`«${supName(id)}» ro'yxatdan o'chirilsinmi?`))) return; await q(sb.from('suppliers').delete().eq('id', id)); closeSheet(); toast("O'chirildi"); await saved('sup'); render(); }),
  spNew: id => spSheet(id),
  spSave: (id, b) => spSave(id, b),
  spDel: (id, b) => busy(b, async () => { const p = D.spays.find(x => x.id === id); if (!p) return; const why = await ask(`${supName(p.supplier_id)}ga ${fm(p.amount)} so'm to'lov o'chirilsinmi? Qarzimiz shuncha oshadi, pul kassaga qaytadi.`, 1); if (!why) return;
    await delDoc('supplier_payments', id, why); toast("O'chirildi"); await saved('sup', 'spays', 'boxrep'); render(); }),
  woNew: () => woSheet(),
  woBrak: () => woSheet(true),
  woSave: (id, b) => woSave(b, id === 'brak'),
  omTab: id => { S.f.w.tab = id; render(); },
  qbNew: id => qbSheet(id),
  qbSave: (id, b) => qbSave(b),
  qbOpen: id => qbOpen(id),
  qbCancel: (id, b) => busy(b, async () => { const a = D.racc.find(x => x.id === id); if (!a) return;
    const minus = [...qbTot((a.ret_accept_items || []).filter(i => i.active).map(i => ({ product_id: i.product_id, qty: i.good })))]
      .filter(([p, g]) => { const s = D.stock.get(p); return g > 0 && (s ? s.in - s.out : 0) < g; }).map(([p]) => pShort(p));
    const why = await ask(`${a.no} qabuli bekor qilinsinmi? Uning mollari yana «mashinada» bo'ladi: sotuv omboridan va brakdan chiqadi, keyin qaytadan qabul qilinadi.${minus.length ? ` Diqqat: ${minus.join(', ')} omborda kamroq qolgan (sotilgan) — qoldiq minusga tushadi, to'g'ri qabul qilinganda tiklanadi.` : ''}`, 1); if (!why) return;
    await q(sb.rpc('cancel_accept', { aid: id, reason: why })); closeSheet(); toast('Qabul bekor qilindi'); await saved('rpend', 'racc', 'rstock', 'stock', 'rep', 'pnl'); render(); }),
  woDel: (id, b) => busy(b, async () => { const w = D.woffs.find(x => x.id === id); if (!w) return; const why = await ask(`${dFull(w.date)}, «${w.reason}»: hisobdan chiqarish bekor qilinsinmi? Mollar ${w.brak ? 'brak omboriga' : 'omborga'} qaytadi.`, 1); if (!why) return;
    await delDoc('write_offs', id, why); toast('Bekor qilindi'); await saved('woffs', 'stock', 'rep', 'pnl', ...(w.brak ? ['rstock'] : [])); render(); }),
  cntNew: () => cntSheet(),
  cntSave: (id, b) => cntSave(b),
  cntDel: (id, b) => busy(b, async () => { const c = D.counts.find(x => x.id === id); if (!c) return; const why = await ask(`${dFull(c.date)} sanog'i bekor qilinsinmi? Ombor qoldig'i sanoqdan oldingi holiga qaytadi.`, 1); if (!why) return;
    await delDoc('stock_counts', id, why); toast('Bekor qilindi'); await saved('counts', 'stock', 'rep', 'pnl'); render(); }),
  // Telegram
  async tgSetup(id, b) { await busy(b, async () => { const r = await fn('telegram', { action: 'setup' }); toast(`Bot ulandi: @${r.bot}`); await saved('settings'); render(); }); },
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
    await busy(b, async () => { await q(sb.rpc('tg_unlink', other ? { sid: id } : {})); toast('Uzildi'); await saved('tg'); render(); });
  },
  // sample data
  async dmMake(id, b) { if (await ask("Sinov ma'lumotlari yaratilsinmi? 12 ta sinov xodimi va o'tgan hamda shu oyning savdosi (taxminan 300 + 400 mln so'm, GPS yo'llari bilan) qo'shiladi. Agenti yo'q haqiqiy do'konlar (400 tagacha) vaqtincha sinov agentlariga biriktiriladi. Keyin bitta tugma bilan o'chirasiz.")) demoRun(b, 'make_demo', 'Yaratilmoqda…'); },
  async dmDrop(id, b) { if (await ask("Barcha sinov ma'lumotlari o'chirilsinmi? Sinov xodimlari va do'konlari, sinov buyurtma, to'lov, qaytarish, tashrif, GPS yo'llari, xarajat va kirimlari o'chadi; sinov do'konlariga siz kiritganlaringiz ham. Sinov agentlariga biriktirilgan haqiqiy do'konlar yana agentsiz qoladi: do'konning o'zi va siz kiritgan haqiqiy yozuvlar qoladi. Buni qaytarib bo'lmaydi.")) demoRun(b, 'drop_demo', "O'chirilmoqda…"); },
  // Excel, closing months, freeing space
  xlsx: (m, b) => exportMonth(m || S.month, b),
  async xShare() { try { await navigator.share({ files: [S.file.file], title: S.file.file.name }); } catch (e) { if (e.name !== 'AbortError') toast(errText(e), 1); } },
  arClose: (m, b) => busy(b, async () => {
    // cash differences of the month that are not settled yet: the owner should see them before closing
    const mi = D.iss.filter(x => x.date.startsWith(m)), w = mi.filter(x => x.status !== 'resolved'), r = w.filter(x => x.status === 'new').length;
    const sh = sum(mi.filter(x => issDiff(x) < 0), x => -issDiff(x)), ov = sum(mi.filter(x => issDiff(x) > 0), x => issDiff(x)), fines = sum(mi, issFine);
    const line = x => { const d = issDiff(x), who = [x.driver_id && sName(x.driver_id), x.agent_id && sName(x.agent_id), x.taker_id && 'qabul qildi ' + sName(x.taker_id)].filter(Boolean).join(', ');
      return `• ${dFull(x.date)}, ${boxName(x.cashbox_id)}: ${d < 0 ? 'kamomad' : 'ortiqcha'} ${fm(Math.abs(d))}${who ? ' — ' + who : ''} (${IST[x.status][1].toLowerCase()}${issFine(x) ? `, jarima ${fm(issFine(x))} — ${sName(x.fine_staff)}` : ''})`; };
    const top = [...mi].sort((a, b) => issDiff(a) - issDiff(b)).slice(0, 8);
    const iw = mi.length ? `\n\nKassa farqlari, ${monthName(m)}: kamomad ${fm(sh)} so'm, ortiqcha ${fm(ov)} so'm${fines ? `, jarimalar ${fm(fines)} so'm` : ''}.\n${top.map(line).join('\n')}${mi.length > top.length ? `\n… yana ${mi.length - top.length} ta — «Kassa farqlari»da` : ''}${w.length ? `\nDiqqat: ${w.length} ta farq hal qilinmagan (${r} qizil, ${w.length - r} sariq). Yopilgandan keyin ham sabab, jarima va «hal qilindi» yoziladi.` : ''}` : '';
    if (!(await ask(`${monthName(m)} yopilsinmi? Shundan keyin bu oyning buyurtma, to'lov, xarajat, kirim va tashriflarini hech kim o'zgartira olmaydi, orqa sana bilan yozuv ham qo'shib bo'lmaydi. Kerak bo'lsa, oyni qayta ochishingiz mumkin.${iw}`))) return;
    await q(sb.rpc('close_month', { m })); toast(`${monthName(m)} yopildi`); await saved('closed'); await archFill(true); }),
  arOpen: (m, b) => busy(b, async () => {
    if (!(await ask(`${monthName(m)} qayta ochilsinmi? Bu oyning yozuvlarini yana o'zgartirish mumkin bo'ladi.`))) return;
    await q(sb.rpc('reopen_month', { m })); toast(`${monthName(m)} qayta ochildi`); await saved('closed'); await archFill(true); }),
  arPhotos: (m, b) => busy(b, async () => {
    const x = D.arch?.months.find(r => r.month === m); if (!x?.photo_n) return;
    if (!(await ask(`${monthName(m)}ning ${fm(x.photo_n)} ta rasmi (${fmBytes(+x.photo_bytes)}) butunlay o'chirilsinmi? Tashrif va yetkazish yozuvlari qoladi, faqat rasmlar o'chadi. Buni qaytarib bo'lmaydi.`))) return;
    const paths = (await all(() => sb.from('visits').select('id, photo').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('id'))).map(v => v.photo).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) { await q(sb.storage.from('photos').remove(paths.slice(i, i + 100))); b.textContent = `${fm(Math.min(i + 100, paths.length))} / ${fm(paths.length)}`; }
    const n = await q(sb.rpc('photos_forgotten', { m })); toast(`${fm(n)} ta rasm o'chirildi`); await archFill(true); }),
  // routes
  rtMake: (id, b) => busy(b, async () => { if (await saveRoute(id)) { await saved('routes'); if (S.role === 'driver') S.f.d.map = true; render(); } }),
  rtAll: (id, b) => busy(b, async () => { const drs = staffBy('driver').filter(d => jobCids(d.id).length); if (!drs.length) return toast("Dostavshiklarda faol buyurtma yoki qaytarish yo'q");
    for (const d of drs) await saveRoute(d.id, true); toast(`${drs.length} ta dostavshik uchun marshrut tuzildi`); await saved('routes'); render(); }),
  rtShow(id) { S.f.r.dr = id; render(); $('#rt_map')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  rtUp: (id, b) => busy(b, () => rtMove(id, -1)),
  rtDown: (id, b) => busy(b, () => rtMove(id, 1)),
  rtPin: id => pinSheet(id),
  rtPinSave: (id, b) => busy(b, () => pinSave(id)),
  rtFresh: (id, b) => busy(b, async () => { if (await saveRoute(id, false, true)) { await saved('routes'); render(); } }),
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
  cWho(id) { S.f.c.who = id; render(); },
  cImp: () => impSheet(),
  cImpGo: (id, b) => impGo(b),
  cBulk: () => bulkSheet(),
  cBulkGo: (id, b) => bulkGo(b),
  cXls: (id, b) => clientsXls(b),
  // reference lists
  refAdd: (k, b) => busy(b, async () => {
    const R = REF[k], name = k === 'chains' ? chNorm($('#rn_' + k).value) : $('#rn_' + k).value.trim(); if (!name) return toast('Nomini yozing', 1);
    if (R.rows().some(r => (k === 'chains' ? chNorm(r.name) : r.name).toLowerCase() === name.toLowerCase())) return toast(`«${name}» ro'yxatda bor`, 1);
    await q(sb.from(R.tbl).insert({ name, sort: R.rows().length + 1, ...(R.kind ? { kind: R.kind } : {}) })); toast(`Qo'shildi: ${name}`); await saved(...refLoad(k)); render(); }),
  refEdit: key => refSheet(key),
  refSave: (key, b) => busy(b, async () => {
    const [k, id] = key.split('|'), R = REF[k], name = k === 'chains' ? chNorm($('#rf_n').value) : $('#rf_n').value.trim(); if (!name) return toast('Nomini yozing', 1);
    if (R.rows().some(r => r.id !== id && (k === 'chains' ? chNorm(r.name) : r.name).toLowerCase() === name.toLowerCase())) return toast(`«${name}» ro'yxatda bor`, 1);
    await q(sb.from(R.tbl).update({ name, sort: parseInt($('#rf_s').value, 10) || 99, active: $('#rf_a').checked }).eq('id', id));
    closeSheet(); toast('Saqlandi'); await saved(...refLoad(k)); render(); }),
  refDel: (key, b) => busy(b, async () => {
    const [k, id] = key.split('|'), R = REF[k], r = R.rows().find(x => x.id === id); if (!(await ask(`«${r.name}» ro'yxatdan o'chirilsinmi?`))) return;
    await q(sb.from(R.tbl).delete().eq('id', id)); closeSheet(); toast("O'chirildi"); await saved(...refLoad(k)); render(); }),
  ppSave: (id, b) => ppSave(b),
  coSave: (id, b) => coSave(b),
  omAll() { const v = $('#om_all')?.value.trim(); if (!(amt(v) > 0)) { $('#om_all')?.focus(); return toast('Chegarani musbat son bilan yozing', 1); } for (const i of $$('.omi')) i.value = fmi(amt(v)); toast("Qo'yildi: «Narxlarni saqlash»ni bosing"); },
  cNew: () => clientSheet(''),
  cEdit: id => clientSheet(id),
  cHere: (id, b) => busy(b, async () => { const p = await hereOnce(); $('#c_loc').value = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`; $('#c_loc_m').textContent = `Aniqlik ±${Math.round(p.acc)} m`; }),
  cSave: (id, b) => busy(b, async () => {
    if (!$('#c_name').value.trim()) return toast('Do\'kon nomini kiriting', 1);
    if (parseLoc($('#c_loc').value) === undefined) return toast("Joylashuvni o'qib bo'lmadi. Masalan: 41.311, 69.279", 1);
    const row = cForm(S.cwas?.c || (id ? M.clients.get(id) : {}));
    if (!id && S.role === 'agent') return shpNew(row);   // with its photos, all at once
    if ($('#c_agent')) {
      if (row.agent2_id && row.agent2_id === row.agent_id) return toast('Ikkinchi agent birinchisidan boshqa bo\'lsin', 1);
      if (row.debt_limit != null && !(row.debt_limit >= 0)) return toast("Qarz limitini raqam bilan yozing, masalan 2 000 000", 1);
    }
    // a branch of a chain has its own person in charge and phone
    if (row.chain_id && (!row.contact || !row.phone)) { $(row.contact ? '#c_phone' : '#c_contact').focus(); return toast("Tarmoq filiali: mas'ul shaxs ismi va telefonini yozing (har filialda o'z odami bor)", 1); }
    // once added, a shop is changed by the office only: the agent sends just the location of a shop that has none
    if (id && !isBoss() && !(row.lat != null && row.lng != null)) return toast("Do'kon ichida turib «Hozirgi joyim»ni bosing", 1);
    // the office sends only what it changed: a list that did not load, or a change made elsewhere, is never written over the rest
    const ch = !id ? row : !isBoss() ? { lat: row.lat, lng: row.lng } : S.cwas ? cDiff(S.cwas.row, row) : row;
    if (!Object.keys(ch).length) { closeSheet(); return toast("O'zgarish yo'q"); }
    if (id) await q(sb.from('clients').update({ ...ch, updated_at: S.cver }).eq('id', id)); else await addRow('clients', row);
    closeSheet(); toast(!id && !isBoss() && HAS.eq ? "Saqlandi. Ofis do'konni tekshirib tasdiqlaydi; buyurtma yozaverishingiz mumkin" : 'Saqlandi'); await saved('clients'); render();
  }),
  sNew: () => staffSheet(''),
  sEdit: id => staffSheet(id),
  sSave: (id, b) => busy(b, async () => {
    const name = $('#s_name').value.trim(), role = $('#s_role')?.value, phone = $('#s_phone').value.trim() || null;
    if (!name) return toast('Ismni kiriting', 1);
    const svEl = $('#s_sv'), sv = svEl && (role || M.staff.get(id)?.role) === 'agent' ? svEl.value || null : null;
    if (id) { const row = { name, phone }; if (role) row.role = role; if (svEl) row.supervisor_id = sv; await q(sb.from('staff').update(row).eq('id', id)); }
    else {
      const login = $('#s_login').value.trim().toLowerCase(), password = $('#s_pass').value;
      if (!/^[a-z0-9._-]{3,32}$/.test(login)) return toast('Login 3–32 ta lotin harfi yoki raqamdan iborat bo\'lsin', 1);
      if (password.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1);
      await fn('staff-admin', { action: 'create', login, password, name, role, phone });
      if (sv) await q(sb.from('staff').update({ supervisor_id: sv }).eq('login', login));
      toast(`Xodim qo'shildi. Login: ${login}`);
    }
    closeSheet(); await saved('staff'); render();
  }),
  sPass: (id, b) => busy(b, async () => { const p = $('#s_np').value; if (p.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1); await fn('staff-admin', { action: 'password', staff_id: id, password: p }); $('#s_np').value = ''; toast('Parol almashtirildi'); }),
  cArch: id => archSheet('client', id),
  sArch: id => archSheet('staff', id),
  arGo: (kid, b) => archGo(kid, b),
  cBack: (id, b) => archBack('client', id, b),
  sBack: (id, b) => archBack('staff', id, b),
  zSave: (id, b) => busy(b, async () => {
    const dep = parseLoc($('#z_dep').value); if (dep === undefined) return toast("Ombor joylashuvini o'qib bo'lmadi", 1);
    const r = Math.round(+$('#z_r').value); if (!(r >= 10 && r <= 500)) return toast('Masofa 10 dan 500 metrgacha bo\'lsin', 1);
    const row = { company: $('#z_co').value.trim() || null, checkin_radius: r, depot_lat: dep?.[0] ?? null, depot_lng: dep?.[1] ?? null, photo_deliver: $('#z_ph').checked, agent_price: $('#z_ap').checked, updated_at: new Date().toISOString() };
    await q(sb.from('settings').update(row).eq('id', 1)); D.settings = { ...D.settings, ...row };   // written: true on the screen too, even if it is not read again now
    toast('Saqlandi'); await saved('settings'); $('#cname').textContent = D.settings.company || 'Distributsiya'; render();
  }),
  // tasks
  tNew: () => taskSheet(''),
  tFor: id => taskSheet('', { client_id: id, staff_id: M.clients.get(id)?.agent_id || '' }),
  tEdit: id => taskSheet(id),
  tSave: (id, b) => taskSave(id, b),
  tDel: (id, b) => busy(b, async () => { if (!(await ask("Vazifa o'chirilsinmi?"))) return; await q(sb.from('tasks').delete().eq('id', id)); closeSheet(); toast("O'chirildi"); await saved('tasks', 'kpi'); render(); }),
  tCancel: (id, b) => busy(b, async () => { await q(sb.from('tasks').update({ status: 'cancelled', done_at: new Date().toISOString(), done_note: null }).eq('id', id)); closeSheet(); toast('Bekor qilindi'); await saved('tasks', 'kpi'); render(); }),
  tReopen: (id, b) => busy(b, async () => { await q(sb.from('tasks').update({ status: 'open', done_at: null, done_note: null }).eq('id', id)); closeSheet(); toast('Qayta ochildi'); await saved('tasks', 'kpi'); render(); }),
  tDone: id => taskDoneSheet(id),
  tDoneSave: (id, b) => busy(b, async () => { await q(sb.rpc('task_done', { tid: id, done: true, msg: $('#td_note').value.trim() || null })); closeSheet(); toast('Bajarildi deb belgilandi'); await saved('tasks', 'kpi'); render(); }),
  tUndo: (id, b) => busy(b, async () => { await q(sb.rpc('task_done', { tid: id, done: false })); toast('Bajarilmagan deb qaytarildi'); await saved('tasks', 'kpi'); render(); }),
  // salary
  salRule: id => salRuleSheet(id),
  salRuleSave: (id, b) => salRuleSave(id, b),
  salAdj: id => salAdjSheet(id),
  salAdjSave: (id, b) => salAdjSave(id, b),
  salAdjDel: (id, b) => busy(b, async () => { if (!(await ask("Bonus yoki jarima o'chirilsinmi?"))) return; await q(sb.from('salary_adj').delete().eq('id', id)); toast("O'chirildi"); await saved('sal'); render(); }),
  salPay: id => salPaySheet(id),
  salPaySave: (id, b) => salPaySave(id, b),
  // shops in Telegram
  rqOrder: (id, b) => busy(b, async () => { const r = D.reqs.find(x => x.id === id); if (!r) return;
    const { data: now } = await sb.from('shop_requests').select('status').eq('id', id).maybeSingle();
    if (now && now.status !== 'new') { toast("Bu xabar bo'yicha buyurtma allaqachon yozilgan", 1); await load('reqs'); return render(); }
    orderSheet('', { client_id: r.client_id, req: r.id, note: r.text }); }),
  rqClose: (id, b) => busy(b, async () => { await q(sb.rpc('shop_request_set', { rid: id, st: 'done' })); toast('Xabar yopildi'); await saved('reqs'); render(); }),
  cTg: (id, b) => busy(b, async () => { await load('shoptg'); tgShopSheet(id); }),
  tgsCode: (id, b) => busy(b, async () => {
    const code = await q(sb.rpc('shop_tg_code', { cid: id })), c = M.clients.get(id), link = `https://t.me/${D.settings.tg_bot}?start=${code}`;
    S.tgs = { cid: id, text: `«${c?.name || ''}» do'konini Telegram botga ulash: ${link}\nYoki botga shu kodni yuboring: ${code}\nKod bir kishi uchun, 3 kun amal qiladi.` };
    $('#tg_code').innerHTML = `<div class="note" style="margin:10px 0 0"><p style="margin:0">Ulash kodi (bir kishi uchun, 3 kun amal qiladi; ikkinchi kishiga yangi kod oling):</p><p style="font-size:28px;font-weight:700;letter-spacing:3px;margin:6px 0">${esc(code)}</p>
      <p style="margin:0;word-break:break-all"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>
      <p class="mut" style="margin:6px 0 0;font-size:13px">Havolani do'kon egasiga yuboring: u bossa, bot ochiladi va do'kon o'zi ulanadi. Yangi kod olinsa, eskisi ishlamaydi.</p>
      <div class="tools" style="margin-top:8px">${navigator.share ? '<button class="btn sm pri" data-a="tgsShare">Yuborish</button>' : ''}<button class="btn sm" data-a="tgsCopy">Nusxa olish</button></div></div>`;
  }),
  tgsShare: () => navigator.share?.({ text: S.tgs?.text || '' }).catch(() => { }),
  tgsCopy: () => navigator.clipboard?.writeText(S.tgs?.text || '').then(() => toast('Nusxa olindi'), () => toast("Nusxa olib bo'lmadi: matnni qo'lda belgilang", 1)),
  tgsDel: (id, b) => busy(b, async () => { const cid = S.tgs?.cid; if (!(await ask("Bu odam do'kon botidan uzilsinmi?"))) return; await q(sb.from('client_tg').delete().eq('tg_user_id', id)); toast('Uzildi'); await saved('shoptg'); if (cid) tgShopSheet(cid); }),
  // reports
  hPer: id => { const [a, b] = hPer(id); Object.assign(S.f.h, { r: id, from: a, to: b }); render(); },
  hTab: id => { hTabSet(id); render(); },
  hEk: id => { S.f.h.ek = id; render(); },
  npPer: id => { const [a, b] = hPer(id); Object.assign(S.f.np, { r: id, from: a, to: b }); render(); },
  npCut: id => { S.f.np.cut = id; render(); },
  npRe: () => { NP.at = 0; npLoad(true); render(); },
  npXls: (id, b) => npXls(b),
  hRk: id => { S.f.h.rk = id; render(); },
  hQv: id => { S.f.h.qv = id; render(); },
  rdSt: id => { Object.assign(S.f.h, { rk: 'day', rs: id }); render(); },
  rdDay: async id => { const [st, d] = id.split('|'); Object.assign(S.f.v, { date: d, st, q: '' }); S.view = 'tashrif'; history.replaceState(null, '', '#tashrif'); await load('visits', 'locs'); render(); },
  cApprove: (id, b) => busy(b, async () => { await q(sb.rpc('client_approve', { cid: id })); closeSheet(); toast("Do'kon tasdiqlandi"); await saved('clients'); render(); }),
  cNewOnes: () => { S.f.c.st = 'new'; if (S.view !== 'mijoz') location.hash = 'mijoz'; else render(); },
  cMerge: id => mergeSheet(id),
  mgSave: (id, b) => busy(b, async () => {
    const dup = $('#mg_c').value, k = M.clients.get(id), d = M.clients.get(dup); if (!dup || !d) return toast("Qo'shiladigan kartani tanlang", 1);
    if (!(await ask(`«${d.name}» kartasi «${k.name}» bilan birlashtirilsinmi?\n\n«${d.name}»ning barcha buyurtmalari, to'lovlari, qaytarishlari va qarzi${debtOf(dup) ? ` (${fm(debtOf(dup))} so'm)` : ''} «${k.name}»ga o'tadi, «${d.name}» kartasi faol emas bo'ladi. Buni ortga qaytarib bo'lmaydi.`))) return;
    const r = await q(sb.rpc('client_merge', { keep: id, dup }));
    closeSheet(); toast(`Birlashtirildi: ${r.orders} ta buyurtma, ${r.payments} ta to'lov, ${r.returns} ta qaytarish, ${r.visits} ta tashrif o'tdi`);
    await saved('clients', 'debts', 'orders', 'rets', 'pays', 'visits', 'routes', 'eq', ...(HAS.task ? ['tasks'] : []), ...(HAS.aging ? ['aging'] : []), ...(HAS.iss ? ['iss'] : []), ...(HAS.shop ? ['shoptg', 'reqs'] : []));
    render();
  }),
  eqNew: () => eqSheet(''),
  eqGive: id => eqSheet('', id),
  eqOpen: id => eqSheet(id),
  eqXls: (id, b) => eqXls(b),
  eqSave: (id, b) => busy(b, async () => {
    const name = $('#eq_n').value.trim(); if (!name) return toast('Jihoz nomini yozing', 1);
    const p = { id: id || null, name, serial: $('#eq_s').value.trim() || null, state: $('#eq_state').value, note: $('#eq_note').value.trim() || null };
    if (!id) { p.client_id = $('#eq_c').value || null; p.date = $('#eq_d').value || null; }
    await q(sb.rpc('equipment_save', { p })); closeSheet(); toast(id ? 'Saqlandi' : "Jihoz qo'shildi"); await saved('eq'); render();
  }),
  eqMove: (id, b) => busy(b, async () => {
    const v = $('#eq_c').value; if (!v) return toast(D.equip.find(e => e.id === id)?.client_id ? "Qayerga ko'chirishni tanlang" : "Do'konni qidirib tanlang", 1);
    await q(sb.rpc('equipment_move', { eid: id, cid: v === '-' ? null : v, d: $('#eq_d').value || null, note: $('#eq_mn').value.trim() || null }));
    closeSheet(); toast("Ko'chirildi"); await saved('eq'); render();
  }),
  eqDel: (id, b) => busy(b, async () => { const e = D.equip.find(x => x.id === id); if (!(await ask(`«${e?.name}» va uning tarixi o'chirilsinmi? Do'konda bo'lsa, «Ko'chirish» yoki holatini «Hisobdan chiqarilgan» qilish ma'qulroq.`))) return; await q(sb.rpc('equipment_delete', { eid: id })); closeSheet(); toast("O'chirildi"); await saved('eq'); render(); }),
  supAct: id => actSheet(id, true),
  hAct: id => actSheet(id, false, S.f.h.from, S.f.h.to),
  chOpen: id => chainSheet(id),
  chAct: id => actSheet(id),
  // a new chain from the shop's sheet: made, then picked, the rest of the sheet kept as typed
  chNew: (id, b) => busy(b, async () => {
    const name = chNorm($('#c_chn').value); if (!name) { $('#c_chn').focus(); return toast('Tarmoq nomini yozing', 1); }
    const same = x => chNorm(x.name).toLowerCase() === name.toLowerCase(), was = D.chains.find(same);
    if (was && !was.active) return toast(`«${was.name}» tarmog'i o'chirilgan: «Ma'lumotnomalar → Tarmoqlar»da «Faol»ni yoqing`, 1);
    if (!was) { await q(sb.from('chains').insert({ name, sort: D.chains.length + 1 })); await readIn(['chains']); }   // did not come: said in the next line
    const ch = was || D.chains.find(same); if (!ch) return toast("Tarmoq qo'shildi, lekin ro'yxat yangilanmadi: oynani yopib, qayta oching", 1);
    $('#c_chain').innerHTML = chOpts(ch.id); $('#c_chain').value = ch.id; $('#c_chn').value = '';
    toast(was ? `«${ch.name}» ro'yxatda bor edi: tanlandi` : `Tarmoq qo'shildi: ${ch.name}`); }),
  hSupAct: id => actSheet(id, true, S.f.h.from, S.f.h.to),
  oMap: () => { S.f.o.map = !S.f.o.map; render(); },
  mOpen: id => { S.menu = S.menu === id ? null : id; menuRender(); $(`[data-a="mOpen"][data-id="${id}"]`)?.focus(); },
  mClose: () => drawerClose(),
  mRep: id => { hTabSet(id); S.menu = null; drawerClose(); if (S.view !== 'hisobot') location.hash = 'hisobot'; else render(); },
  hRe: (id, b) => busy(b, async () => { H.key = ''; EF.k = ''; RD.k = ''; QR.k = ''; await Promise.all([hLoad(), load('debts', 'aging'), S.f.h.tab === 'eff' ? efLoad() : null, S.f.h.tab === 'road' ? rdLoad() : null, S.f.h.tab === 'rq' ? qrLoad() : null]); render(); }),
  hXls: (id, b) => hXls(b),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.id ?? '', b, e); } });
// under a money field: how much was understood («= 500 000 so'm»), so a slip is seen before it is saved
const MONEY = '#pc, #pt, #pk, #p_amt, #cl_amt, #e_amt, #h_amt, #pr_price, #pr_cost, #mv_amt, #sp_amt, #spy_a, #sa_a';
function sumHint(t) {
  const v = t.value.trim(), a = amt(v); let h = t.parentElement.querySelector('.sumh');
  if (!h) { h = document.createElement('small'); h.style.cssText = 'display:block;font-size:12px;margin-top:2px'; t.after(h); }
  h.className = 'sumh ' + (v !== '' && !Number.isFinite(a) ? 'red' : 'mut');
  h.textContent = v === '' ? '' : Number.isFinite(a) ? `= ${fm(a)} so'm` : "Summani to'g'ri yozing: 500000 yoki 500 000";
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches?.(MONEY)) sumHint(t);
  if (t.id === 'ck_q' && S.ck) { S.ck.q = t.value; ckList(); }
  else if (t.id === 'o_cq' && S.od) { S.od.pick = t.value; $('#o_clist').innerHTML = clistHtml(); }
  else if (t.matches('.acr input')) qbCalc();   // taking in a van: what is missing, as it is typed
  else if (t.classList.contains('cnt_o')) cntWhere();
  else if (t.classList.contains('cq')) { // a stock count: the difference as it is typed
    const el = $('.cd', t.closest('.it')), v = t.value.trim(), d = v === '' ? 0 : qn(v) - +t.dataset.h;
    el.className = 'cd ' + (d < 0 ? 'red' : d > 0 ? 'grn' : ''); el.textContent = v === '' || !Number.isFinite(d) ? '' : Math.abs(d) < 0.001 ? '· farq yo\'q' : `· ${d > 0 ? '+' : '−'}${fm(Math.abs(d))}`;
  }
  else if (t.id === 'mv_real') mvDiff();
  else if (t.id === 'is_ex' || t.id === 'is_ac') isRes();
  else if (t.matches('.it .q, .it .pr, .it .bq, #o_disc, #pc, #pt, #pk')) $('#pl_tot') ? planTot() : recalc();
  else if (t.id === 'gr_cq') grShops();
  else if (t.id === 'cn_q') cnList();
  else if (t.classList.contains('cn_a') && S.cn) { S.cn.amt.set(t.dataset.id, amt(t.value)); cnTot(); }   // a collection's sum, as it is typed
  else if (/^pm_(step|gq|mg|pct|mq|mp)$/.test(t.id)) pmEx();
  else if (t.id === 't_cq') { // a task's shop: pick from the shops whose name or address match
    const s = t.value.trim().toLowerCase(), sel = $('#t_c'), cur = sel.value;
    const l = s.length < 2 ? [] : D.clients.filter(c => c.active !== false && `${c.name} ${c.address || ''} ${c.phone || ''}`.toLowerCase().includes(s)).slice(0, 40);
    const keep = cur && !l.some(c => c.id === cur) && M.clients.get(cur) ? [M.clients.get(cur)] : [];
    sel.innerHTML = opts([...keep, ...l].map(c => [c.id, `${c.name}${cAddr(c) ? ' · ' + cAddr(c) : ''}`]), cur, l.length && !cur ? `Topildi: ${l.length} ta — tanlang` : "Do'konsiz");
  }
  else if (t.id === 'o_q') { S.f.o.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#o_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'mg_q') shopPick(t, $('#mg_c'), 'Avval qidiring');
  else if (t.id === 'eq_cq') { const e = D.equip.find(x => x.id === $('#sheet [data-a="eqSave"]')?.dataset.id); shopPick(t, $('#eq_c'), e ? 'Qayerga — tanlang' : 'Omborda', e?.client_id ? [['-', 'Omborga qaytarish']] : []); }
  else if (t.id === 'eq_q') { S.f.eq.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#eq_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'y_q') { S.f.y.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'yaqin') return; render(); const i = $('#y_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'wk_q') { wkS().q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'hafta') return; render(); const i = $('#wk_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'c_q') { S.f.c.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#c_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'v_date' && t.value) { S.f.v.date = t.value; await load('visits', 'locs'); render(); }
  else if (t.id === 'v_st') { S.f.v.st = t.value; render(); }
  else if (t.id === 'wk_a') { const w = wkS(); if (w.saving) { t.value = w.aid; return; } if (w.edit.size && !await ask("Saqlanmagan o'zgarishlar bekor qilinadi. Boshqa agentga o'tilsinmi?")) { t.value = w.aid; return; } Object.assign(w, { aid: t.value, edit: new Map(), res: null, day: 0 }); S.wkView = null; render(); }
  else if (t.classList.contains('wk_d')) { wkS().days = $$('.wk_d').filter(x => x.checked).map(x => +x.value); render(); }
  else if (t.id === 'wk_keep') wkS().keep = t.checked;
  else if (t.classList.contains('wk_sel')) { const id = t.dataset.id; if (wkS().saving) return render(); if (t.value === 'x') { render(); wkDaysSheet(id); } else if (/^[1-7]$/.test(t.value)) { wkSet(id, [+t.value]); render(); } }
  else if (t.id === 'hs_per' && S.hs) { S.hs.per = t.value; hsLoad(); }
  else if (t.id === 'eq_w' || t.id === 'eq_st') { S.f.eq[t.id === 'eq_w' ? 'where' : 'st'] = t.value; render(); }
  else if ((t.id === 'o_from' || t.id === 'o_to') && t.value) { S.f.o[t.id.slice(2)] = t.value; S.f.o.r = ''; await load('orders'); render(); }
  else if (t.id === 'o_fst' || t.id === 'o_fag' || t.id === 'o_fdr') { S.f.o[t.id.slice(3)] = t.value; render(); }
  else if (t.id === 't_fst' || t.id === 't_fwho') { S.f.t[t.id.slice(3)] = t.value; render(); }
  else if ((t.id === 'h_from' || t.id === 'h_to') && t.value) { S.f.h[t.id.slice(2)] = t.value; S.f.h.r = ''; render(); }
  else if (t.id === 'qb_dr') qbSheet(t.value);
  else if (t.id === 'h_ag') { S.f.h.ag = t.value; render(); }
  else if ((t.id === 'np_from' || t.id === 'np_to') && t.value) { S.f.np[t.id.slice(3)] = t.value; S.f.np.r = ''; render(); }
  else if (t.id === 'np_p') { S.f.np.pid = t.value; render(); }
  else if (t.id === 'np_rev') { S.f.np.rev = t.checked; render(); }
  else if (t.id === 'h_rs') { S.f.h.rs = t.value; render(); }
  else if (t.id === 'h_sleep') { S.f.h.sleep = +t.value || 30; render(); }
  else if (t.id === 'h_icd') { S.f.h.icd = t.value; render(); }
  else if (t.classList.contains('cn_c') && S.cn) { t.checked ? S.cn.sel.add(t.value) : S.cn.sel.delete(t.value); t.closest('.cnr')?.classList.toggle('on', t.checked); cnTot(); }
  else if (t.id === 'is_fm' || t.id === 'is_fb' || t.id === 'is_fw2') { S.f.is[{ is_fm: 'm', is_fb: 'box', is_fw2: 'who' }[t.id]] = t.value; render(); }
  else if (t.id === 'a_date' && t.value) { S.f.a.date = t.value; await load('orders'); render(); }
  else if (t.id === 'k_m') { S.month = t.value; await load('pays', 'exps', 'hands', 'rep', 'plan', 'boxrep', 'moves', 'pnl', 'kpi', 'sal'); render(); }
  else if (CF[t.id]) { S.f.c[CF[t.id]] = t.value; render(); }
  else if (t.id === 'q_m') { S.f.q.m = t.value; load('rets').then(render); }
  else if (t.id === 'r_oid' && t.value) retSheet('', { order_id: t.value });
  else if (t.id === 'd_np') { const x = $('#d_npo'); if (x) { x.hidden = t.value !== 'Boshqa'; if (!x.hidden) x.focus(); } }
  // a driver picked for a «Yangi» order confirms it; cleared again (before «Saqlash»), it is «Yangi» again
  else if (t.id === 'o_dr' && $('#o_st')) { const st = $('#o_st'); if (t.value && st.value === 'new') { st.value = 'confirmed'; st.dataset.auto = '1'; } else if (!t.value && st.dataset.auto && st.value === 'confirmed') { st.value = 'new'; delete st.dataset.auto; } }
  else if (t.classList.contains('oc')) { const r = t.closest('.it'); if (r) r.dataset.opt = t.checked ? '1' : '0'; recalc(); }
  else if (t.classList.contains('o_pf') || t.id === 'o_date') recalc();
  else if (t.id === 'o_bm') { $('.items', sbox)?.classList.toggle('bm', t.checked); recalc(); }
  else if (t.id === 's_role') { const f = $('#s_svf'); if (f) f.hidden = t.value !== 'agent'; }
  else if (t.id === 'pm_kind') pmKind();
  else if (t.id === 'pm_gp' || t.classList.contains('pm_p') || t.classList.contains('pm_pt')) pmEx();
  else if (t.id === 'gr_st' || t.id === 'gr_kind') grForm();
  else if (t.classList.contains('gr_c')) { t.checked ? S.gs.sel.add(t.value) : S.gs.sel.delete(t.value); grShops(); }
  else if (t.id === 'gr_all') { S.gs.all = t.checked; grShops(); }
  else if ((t.id === 'pr_d1' || t.id === 'pr_d2') && t.value) { S.f.pr[t.id.slice(3)] = t.value; S.prv = null; render(); }
  else if (t.id === 'r_kind') { $('#r_hint').textContent = rHint(t.value); const rs = $('#r_restock'); if (rs) rs.checked = t.value === 'return'; }
  else if (t.id === 'imp_f' && t.files[0]) impRead(t.files[0]);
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
if (DEV) window.__app = { S, D, M, A, load, get sb() { return sb; }, get H() { return H; }, get EF() { return EF; }, hTables, efTables, debtOf,
  async login(l, pw = '123456') { closeSheet(); track.stop(); $('#gps').hidden = true; const { data, error } = await sb.auth.signInWithPassword({ email: `${l}@${CFG.loginDomain}`, password: pw }); if (error) throw error; S.sel.clear(); await start(data.user); } };
