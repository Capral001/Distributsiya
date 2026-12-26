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
const lastOf = l => l[l.length - 1];   // (an older browser has no Array.at: aloqa.html?3 names what may not be used)
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// «today» by Tashkent time (UTC+5, no summer time) and by the server's clock, not the phone's: a phone set to another
// time zone or a few minutes off would otherwise put a payment near midnight on the wrong day
let SKEW = 0; // the server's clock minus the phone's, in ms (set at sign-in by clockSync)
const setSkew = v => { SKEW = v; }; // a file cannot change another file's name: clockSync (core.js) sets it through this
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
  cash: ['Sanashda xato', "Qaytim noto'g'ri berilgan", "To'lov yozilmagan", 'Xarajat yozilmagan', "Pul yo'qolgan", 'Soxta pul', 'Boshqa'], hand: ['Boshqa'], cash_in: ['Boshqa'], cash_out: ['Boshqa'], short: ['Boshqa'], accept: ['Boshqa'], count_less: ['Boshqa'], count_more: ['Boshqa'],   // (the lists of 0035, 0037 and 0039: a name that is not in the base's list is refused there, «Boshqa» with words never)
  arch_client: ["Do'kon yopildi", "Ko'chib ketdi", 'Takror (ikkinchi karta)', 'Biz bilan ishlamaydi', 'Boshqa'], arch_staff: ['Ishdan ketdi', 'Vaqtincha ishlamaydi', 'Boshqa'] };
const SQB = 'sanoqdan oldin yoki keyin';   // what the base does not keep in a paper itself: its kinds of writing say so (core.js: blind)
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

const DEV = new URLSearchParams(location.search).has('dev');
const S = { uid: null, me: null, role: null, view: null, pos: null, month: today().slice(0, 7), urls: new Map(), maps: [], ck: null, ph: null, od: null, dl: null, sel: new Set(), selDr: new Map(), onClose: null, dev: { gps: 'near', cam: 'test' },
  f: { v: { date: today(), st: '', q: '' }, c: { q: '', dist: '', map: false, cat: '', ag: '', day: '', loc: '', who: 'mine' }, y: { tab: 'near', who: 'mine', q: '' }, o: { r: 'today', from: today(), to: today(), st: '', ag: '', dr: '', q: '' }, t: { st: 'open', who: '' }, a: { date: today() }, d: { tab: 'act', map: false }, r: { dr: '' }, q: { m: today().slice(0, 7), st: '' } } };
/* what the lists hold. list: which list of LOAD fills each of them. A person signs in: everything is empty again (what the one before had on this phone is not theirs).
   LOOK.on: the lists that are looked at while a page or a window is being drawn or a button is pressed — the guard of the map of pages and windows (core.js: guard); LOOK.out: what is
   looked at outside of it, in the tests only; LOOK.knew: the lists that the button pressed last has asked about or read itself */
const D0 = () => ({ staff: [], products: [], clients: [], settings: {}, visits: [], locs: [], orders: [], debt: new Map(), lastOrd: new Map(),
  pays: [], exps: [], hands: [], cash: new Map(), stock: new Map(), receipts: [], costs: new Map(), plan: null, prevPlan: null, target: 0, rep: null, routes: [], pins: [], closed: new Set(), arch: null, tg: new Map(),
  terr: [], cats: [], ptypes: [], pp: new Map(), rets: [], reasons: [], boxes: [], ecats: [], boxrep: new Map(), moves: [], pnl: null,
  sups: [], sdebt: new Map(), spays: [], woffs: [], counts: [], tasks: [], tshops: new Map(), kpi: [], sal: [], srules: [], sadj: [], sfine: [], skech: [], reqs: [], shopTg: new Map(), aging: new Map(), iss: [], fixes: new Map(), sfix: [], equip: [], s30: null,
  promos: [], grants: [], watch: null, chains: [], copt: new Map(), wk: [], alog: [], rpend: [], racc: [], rstock: new Map(), cols: [], rreq: [], room: new Map(), short: [], late: [] });
const LIST = { debt: 'debts', room: 'debts', lastOrd: 'debts', prevPlan: 'plan', target: 'plan', terr: 'ref', cats: 'ref', ptypes: 'ref', pp: 'ref', ecats: 'boxes', sups: 'sup', sdebt: 'sup', tshops: 'tasks', srules: 'sal', sadj: 'sal', sfine: 'sal', skech: 'sal', shopTg: 'shoptg', sfix: 'fixes', equip: 'eq', promos: 'promo', grants: 'promo', copt: 'opt', s30: '' };
const LOOK = { on: null, knew: new Set() };
const looked = (o, v) => { for (const k in v) { const l = LIST[k] ?? k; Object.defineProperty(o, k, { get: l ? () => { if (LOOK.on) LOOK.on.add(l); else LOOK.out?.(l); return v[k]; } : () => v[k], set: x => { v[k] = x; }, enumerable: true, configurable: true }); } return o; };
const DV = D0(), D = looked({}, DV);   // DV: the same without being looked at
// which database updates have been run (their tables loaded): set by the loaders
const HAS = {};
// the app's version, the same as CACHE in sw.js: it goes with every error the phone sends, and stands at the bottom of the menu
const VER = 'dist-v48';
const NOREP = { sales: 0, n: 0, gross: null, exp: null, days: {}, prod: {}, ag: {}, ap: {}, pay: { cash: 0, transfer: 0, click: 0 }, paydays: {}, ret: 0, retn: 0, ret_ag: {} };
const rsn = k => { const l = D.reasons.filter(r => r.kind === k && r.active).map(r => r.name); return l.length ? l : RSN0[k]; };
D.rep = NOREP;
const M0 = () => ({ staff: new Map(), clients: new Map(), products: new Map(), cats: new Map(), chains: new Map(), alog: new Map() }), M = looked({}, M0());
const clean = () => { Object.assign(D, D0(), { rep: NOREP }); Object.assign(M, M0()); for (const k in HAS) delete HAS[k]; };

const VIEWS = {};
/* ---------- what each section adds itself, at the end of its own file ----------
   A: its buttons (data-a on the screen); LOAD: its loaders (what load() reads); TYPED and CHANGED: its fields, by their selector, while
   something is typed in them and once they are changed; MONEY: its money fields, with «= 500 000 so'm» under them.
   Two equal names stop the program at the start, so that the tests find it: nothing is replaced silently. */
const A = {}, LOAD = {}, TYPED = {}, CHANGED = {}, MONEY = {}, WRITE = {};   // WRITE: what a section writes, for core.js: write()
const adder = (to, what) => { const names = new Set(); return more => { for (const k in more) { for (const n of k.split(', ')) { if (names.has(n)) throw new Error(`two ${what} have one name: ${n}`); names.add(n); } to[k] = more[k]; } }; };
const buttons = adder(A, 'buttons'), loaders = adder(LOAD, 'loaders'), typing = adder(TYPED, 'fields (typing)'), changing = adder(CHANGED, 'fields (changing)'), addMoney = adder(MONEY, 'money fields'), writes = adder(WRITE, 'kinds of writing'), moneyFields = l => addMoney({ [l]: true });

/* ---------- what may be asked of the database, and what may write to it (task № 2а of the CTO; the lock is in core.js) ----------
   READS: the functions of the database that only read: each is «stable» or «immutable» there, so the base itself does not let it write
   (checked by the tests). One is not: server_time is «volatile», since a clock gives another time at every asking; it writes nothing.
   A new writing goes only through write() in core.js: its section describes its kind in writes({ … }), and that is all it does.
   LATER: the places not moved there yet — none is left. STAY: the three that the core writes by itself, not on a person's press —
   «file: function» → why, then exactly what it may write. The core takes the access by that name (byName) and can do nothing else with
   it; a section has no name to take. These lists only get shorter. */
const READS = Object.freeze(['archive_info', 'cash_on_hand', 'cashbox_balance', 'cashbox_report', 'client_act', 'count_late', 'client_debts', 'debt_aging', 'demo_info', 'drive_report', 'driver_shops', 'extra_report', 'has_owner', 'kpi_report',
  'month_report', 'my_rec', 'my_target', 'price_policy', 'promo_effect', 'promo_report', 'ret_left', 'ret_pending', 'ret_report', 'ret_stock', 'salary_report', 'sales_report', 'server_time', 'shop_history', 'short_pending', 'stock_levels',
  'supplier_act', 'supplier_debts', 'task_shops', 'tekshiruv_qoidalar', 'tg_status', 'watch_info']);
const frozen = l => Object.freeze(Object.assign(Object.create(null), Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Object.freeze(v)]))));
const LATER = frozen({});   // moved, every one of them (part 2 of the task)
const STAY = frozen({
  'core.js: logErr': ['the log of errors writes itself', 'log_error'], 'core.js: track': ['the GPS points write themselves', 'insert locations'], 'core.js: claimView': ['the first owner: the base takes one', 'claim_owner'],
});

export { $, $$, esc, fm, fmi, num, amt, amt0, qn, sum, lastOf, pad, ymd, setSkew, tkNow, today, tkHm, tkDay, addDays, dFull, hm, tm, ago, fmDist, dayRange, opts, RL, NPR, npOf, RST, RK, DIST, DAYS, DAYN, isoDay, daysTxt, DEPOT, PM, EXP, monthName, shiftMonth, monthOpts, monthSel, dim, weekIx, WW, rate, DEV, S, D, DV, LOOK, clean, HAS, VER, NOREP, rsn, M, VIEWS, A, LOAD, TYPED, CHANGED, MONEY, WRITE, READS, LATER, STAY, buttons, writes, loaders, typing, changing, moneyFields, SQB };
