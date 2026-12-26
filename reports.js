import { esc, fm, sum, lastOf, pad, today, addDays, dFull, hm, tm, opts, PM, monthName, shiftMonth, dim, S, D, HAS, NOREP, M, VIEWS, buttons, loaders, changing } from './base.js';
import { sb, forFile, sheet, isBoss, sName, cName, ptOf, noTbl, q, all, busy, debtOf, staffBy, fmq, isClosed, fileSheet, NET, newer, load, render, drawerClose, noFile } from './core.js';
import { ST, pShort, itemsOf } from './orders.js';
import { kmTxt, roadK } from './routes.js';
import { colStT, colPlaceT, colNoGps, boxName, IST, TUR, issTur, isBox, issRaw, issDiff, issFine, issRk, pingPut, isMol, isGoods, isDoc, isCnt, noCost, kamOf, issIn, issCarry, issSince, whoOf } from './cash.js';
import { qbBy, supName, minT } from './stock.js';
import { EQS, eqWhere } from './equip.js';
import { pctS, prTables } from './promos.js';
import { planSum } from './plan.js';

/* ---------- reports (the office) ---------- */
S.f.h = { r: 'month', from: today().slice(0, 7) + '-01', to: today(), tab: 'prod', sleep: 30, ag: '', ek: 'sum', rk: 'dr', rs: '', qv: 'prod' };
const H = { key: '', at: 0, data: null, err: '', busy: null, n: 0, got: 0 };
const H_PER = [['week', '7 kun'], ['month', 'Shu oy'], ['prev', "O'tgan oy"], ['year', 'Shu yil']];
const hPer = k => { const t = today(), m = t.slice(0, 7); return k === 'week' ? [addDays(t, -6), t] : k === 'month' ? [m + '-01', t] : k === 'prev' ? [shiftMonth(m, -1) + '-01', addDays(m + '-01', -1)] : [t.slice(0, 4) + '-01-01', t]; };
function hLoad() {
  const f = S.f.h; if (f.r) [f.from, f.to] = hPer(f.r); // a ready period follows the calendar (the app may stay open overnight)
  const k = f.from + '|' + f.to; if (H.key === k && (H.busy || Date.now() - H.at < (H.err ? 30e3 : 10 * 60e3))) return H.busy || Promise.resolve();
  H.key = k; H.at = Date.now(); if (!H.data || H.data.k !== k) H.data = null; H.err = '';
  // (who asks meanwhile waits for the same answer. Something was written while it was on its way: drawn, it is asked for again)
  const my = H.busy = hRead(f, k).finally(() => { if (H.busy === my) H.busy = null; if (H.key === k && S.view === 'hisobot' && sheet.hidden) render(); });
  return my;
}
async function hRead(f, k) {
  const n = ++H.n, mine = () => H.key === k && n > H.got && !!(H.got = n);   // (the answer to an earlier question does not go over that to a later one)
  try {
    const [p1, p2] = hPrevP(f); let pe = '';   // pe: why there is no period before
    const [d, pv, x, pr] = await Promise.all([q(sb.rpc('sales_report', { d1: f.from, d2: f.to })), q(sb.rpc('sales_report', { d1: p1, d2: p2 })).catch(e => { pe = e.message || '?'; return null; }),
      HAS.eq ? q(sb.rpc('extra_report', { d1: f.from, d2: f.to })).catch(e => ({ err: e.message })) : null,
      HAS.promo ? q(sb.rpc('promo_report', { d1: f.from, d2: f.to })).catch(e => ({ err: e.message })) : null]);
    if (mine()) Object.assign(H, { data: { ...d, k, prev: pv && { ...pv, d1: p1, d2: p2 }, pe, x, pr }, err: '' });
  }
  catch (e) { if (mine()) H.err = e.message; }
}
// ABC: sorted by the measure; A until 80% of the total is reached, B until 95%, C the rest
const abc = (l, k = 's') => { const t = sum(l, x => x[k]) || 1; let c = 0; return [...l].sort((a, b) => b[k] - a[k]).map(x => { const before = c; c += +x[k]; return { ...x, sh: +x[k] / t, cls: before / t < 0.8 ? 'A' : before / t < 0.95 ? 'B' : 'C' }; }); };
const pc1 = v => (v * 100).toFixed(1) + '%';
const H_TABS0 = [['prod', 'Mahsulotlar'], ['agent', 'Agentlar'], ['client', "Do'konlar (ABC)"], ['area', 'Hududlar'], ['day', 'Kunlar'], ['cmp', 'Solishtirish'], ['rfm', "RFM (do'kon segmentlari)"],
  ['turn', "Do'konlar aylanmasi"], ['chain', 'Tarmoqlar'], ['debt', 'Qarzlar yoshi'], ['sleep', "Uxlab qolgan do'konlar"], ['ret', 'Qaytarishlar'], ['rq', 'Qaytgan mollar'], ['refuse', 'Buyurtmasiz tashriflar'], ['driver', 'Dostavshiklar'], ['ink', 'Inkassatsiya'], ['road', "Yo'l va yoqilg'i"],
  ['move', 'Ombor harakati'], ['sup', 'Yetkazib beruvchilar'], ['equip', 'Jihozlar'], ['eff', 'Aksiya samarasi'], ['bonus', 'Aksiya va bonuslar'], ['perm', 'Ruxsat bilan berilganlar'], ['farq', 'Farqlar']];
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
// a difference as a row of a table, for the reports and the month's Excel file. What is missing now of a handover's one is not what its first document says: columns of their own
const ISS_H = ['Sana', 'Holat', 'Turi', "Kassa, do'kon yoki hujjat", "Kerak edi, so'm", "Chiqdi, so'm", "Farq, so'm", "Hali yetishmaydi, so'm", "Yo'qolgan, so'm", 'Dostavshik', 'Agent', 'Kassani qabul qildi', 'Sabab', 'Sabab haqida', "Jarima (farq kuni bo'yicha), so'm", 'Jarima kimga', 'Jarima izohi'];
const issNo = x => isCnt(x) ? `Sanoq ${dFull(x.date)}` : D.racc.find(a => a.id === x.doc_id)?.no || `Qabul ${dFull(x.date)}`;
const issRow = x => [dFull(x.date), IST[x.status][1], TUR[issTur(x)] || 'Farq', isBox(x) ? boxName(x.cashbox_id) : isDoc(x) ? issNo(x) : x.client_id ? cName(x.client_id) : '', ...(noCost(x) ? ['', '', "tannarx yo'q"] : [+x.expected, +x.actual, issRaw(x)]), +x.left_sum || '', +x.lost_sum || '', x.driver_id ? sName(x.driver_id) : isMol(x) || isDoc(x) && !isCnt(x) ? whoOf(x) : '', x.agent_id ? sName(x.agent_id) : '',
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
      return { c, s: +t.s, r: +t.r, p: +t.p, d: +t.op + +t.s - +t.r - +t.p + +(t.fx || 0), lo: D.lastOrd.get(c.id) || '' }; }).sort((a, b) => b.s - a.s || b.d - a.d || a.c.name.localeCompare(b.c.name));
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
  if (real.length) L.push(['', `Eng ko'p sotgan: ${nm(real[0].id)} — savdoning ${pc1(real[0].s / ts)}${real.length > 1 ? `; eng kam: ${nm(lastOf(real).id)} — ${pc1(lastOf(real).s / ts)}` : ''}.`]);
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
  const L = [], op = sum(rows, r => Math.max(0, r[2])), end = sum(rows, r => Math.max(0, r[7])), took = sum(rows, r => r[3]), ret = sum(rows, r => r[4]), paid = sum(rows, r => r[5]);
  if (!rows.length) return L;
  L.push([end > op + 0.5 ? 'warn' : 'ok', `Do'konlar qarzi davr boshida ${fm(op)}, oxirida ${fm(end)} so'm (${end >= op ? '+' : '−'}${fm(Math.abs(end - op))}).`]);
  if (took - ret > 0) L.push([paid / (took - ret) < 0.9 ? 'warn' : 'ok', `Olingan molning (qaytarilgani ayirilgan) ${pc1(paid / (took - ret))} qismiga pul to'landi.`]);
  const gr = rows.map(r => ({ n: r[0], d: Math.max(0, r[7]) - Math.max(0, r[2]) })).filter(x => x.d > 0.5).sort((a, b) => b.d - a.d);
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
function insMove(rows, car) {
  const L = [], neg = rows.filter(r => lastOf(r) < -0.001), van = car ? rows.filter(r => r[9] > 0) : [], short = rows.filter(r => r[8] > 0), wo = rows.filter(r => r[7] > 0), tp = hiOf(rows, r => r[5]);
  if (neg.length) L.push(['bad', `Qoldig'i minusga tushgan: ${nmList(neg.map(r => r[0]))} — kirim yozilmagan bo'lishi mumkin.`]);
  if (short.length) L.push(['warn', `Sanoqda kam chiqqan: ${nmList(short.map(r => `${r[0]} (${fm(r[8])})`))}.`]);
  if (wo.length) L.push(['', `Hisobdan chiqarilgan: ${nmList(wo.map(r => `${r[0]} (${fm(r[7])})`))}.`]);
  if (van.length) L.push(['', `Do'konga topshirilmay, mashinada qolgan: ${nmList(van.map(r => `${r[0]} (${fm(r[9])})`))}.`]);
  if (tp && tp[5] > 0) L.push(['', `Eng ko'p chiqqan: ${tp[0]} — ${fm(tp[5])}.`]);
  return L;
}
function insSup(rows) {
  const t = sum(rows, r => Math.max(0, r[5])); if (!rows.length) return [];
  const b = hiOf(rows, r => r[5]);
  return [[t > 0.5 ? 'warn' : 'ok', t > 0.5 ? `Yetkazib beruvchilarga qarzimiz: ${fm(t)} so'm${b && b[5] > 0.5 ? `; eng katta — ${b[0]} (${fm(b[5])})` : ''}.` : "Yetkazib beruvchilarga qarzimiz yo'q."]];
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
      // shops: debt at the start, took, gave back, paid, corrected by the owner (0032), debt at the end (a row opens the shop's act)
      out.turn = ["Do'konlar aylanmasi", ["Do'kon", 'Agent', "Davr boshidagi qarz", "Olgan (yetkazilgan)", 'Qaytargan', "To'lagan", 'Tuzatildi', "Davr oxiridagi qarz"],
        X.turn.filter(t => byAg(M.clients.get(t.id))).map(t => { const c = M.clients.get(t.id), fx = +(t.fx || 0), e = +t.op + +t.s - +t.r - +t.p + fx; return Object.assign([c?.name || '—', c?.agent_id ? sName(c.agent_id) : '', +t.op, +t.s, +t.r, +t.p, fx, e], { id: t.id, a: 'hAct' }); })
          .sort((a, b) => b[7] - a[7])];
      out.turn.x = insTurn(out.turn[2]);
      // chains: the same per-shop figures as the turnover; a branch's line opens its act, the chain's line its branches
      if (HAS.chain) out.chain = chainTable(X.turn);
      out.driver = ['Dostavshiklar', ['Dostavshik', 'Yetkazilgan buyurtmalar', "Summa, so'm", "Do'konlar", 'Yetkazgan kunlari', 'Qaytarib olgan', "Qaytarish summasi, so'm", "Yig'gan naqd pul, so'm"],
        X.driver.map(x => [sName(x.id), +x.n, +x.s, +x.akb, +x.days, +x.rn, +x.rs, +x.cash]).sort((a, b) => b[2] - a[2])];
      out.driver.x = insDriver(out.driver[2]);
      out.refuse = ['Buyurtmasiz tashriflar', ['Sana', "Do'kon", 'Xodim', 'Natija', 'Izoh'],
        X.refuse.filter(v => !f.ag || v.st === f.ag).map(v => Object.assign([dFull(v.d), cName(v.c), v.st ? sName(v.st) : '—', v.r || '—', v.n || ''], { id: v.c, a: 'cEdit' }))];
      { const vis = (X.visits || []).filter(v => !f.ag || v.st === f.ag); out.refuse.x = insRefuse(out.refuse[2], sum(vis, v => v.n), sum(vis, v => v.ord)); }
      // what went out and never reached a shop (0037) is neither sold nor given back by a shop: a column of its own, less what was taken in or written off as lost
      const car = !!X.short, vq = new Map((X.short || []).map(x => [x.id, x]));
      out.move = ['Ombor harakati', ['Mahsulot', 'Davr boshida', 'Kirim', 'Qaytgan', "Sanoqda ko'p", 'Sotilgan', 'Almashtirildi', 'Chiqarildi', 'Sanoqda kam', ...(car ? ['Mashinada qolgan'] : []), 'Davr oxirida'],
        X.move.map(m => { const z = vq.get(m.id), nq = +(z?.q || 0), nd = +(z?.d || 0); return [M.products.get(m.id)?.name || '—', +m.op, +m.rin, +m.rret - nd, +m.rcnt, +m.oord - nq, +m.oex, +m.owo, +m.ocnt, ...(car ? [nq - nd] : []), +m.op + +m.rin + +m.rret + +m.rcnt - +m.oord - +m.oex - +m.owo - +m.ocnt]; })];
      out.move.x = insMove(out.move[2], car);
      if (HAS.sup) out.sup = ['Yetkazib beruvchilar', ['Yetkazib beruvchi', 'Davr boshidagi qarzimiz', 'Olingan mol', "To'langan", 'Tuzatildi', 'Davr oxiridagi qarzimiz'],
        X.sup.filter(x => +x.op || +x.b || +x.p || +x.fx).map(x => Object.assign([supName(x.id), +x.op, +x.b, +x.p, +(x.fx || 0), +x.op + +x.b - +x.p + +(x.fx || 0)], { id: x.id, a: 'hSupAct' })).sort((a, b) => b[5] - a[5])];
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
  // (those of the days before the period that were open when it began come last: marked, and in no sum of it)
  if (HAS.iss) {
    const own = issIn(f.from, f.to), old = issCarry(f.from), row = (x, more) => Object.assign(issRow(x), { cls: 'iss-' + x.status, id: x.id, d: issDiff(x), g: isGoods(x), f: issFine(x), ...more });
    out.farq = ['Farqlar', ISS_H, [...own.map(x => row(x)), ...old.map(x => { const r = row(x, { old: x }); r[0] += ` (${issSince(x)})`; return r; })]];
    const K = kamOf(own), O = kamOf(old), open = own.filter(x => x.status !== 'resolved').length, go = old.filter(x => x.status !== 'resolved').length;
    out.farq.x = [...(!own.length ? [['ok', "Shu davrda yangi farq yo'q."]] : [[K.pul + K.mol > 0.5 ? 'warn' : '', `${own.length} ta farq. Kamomad: pul ${fm(K.pul)} so'm, mol ${fm(K.mol)} so'm.`], [open ? 'bad' : 'ok', open ? `${open} tasi hali hal qilinmagan.` : 'Hammasi hal qilingan.']]),
      ...(old.length ? [[go ? 'bad' : '', `Oldingi oylardan ochiq kelgani: ${old.length} ta (pul ${fm(O.pul)} so'm, mol ${fm(O.mol)} so'm)${go ? `, ${go} tasi hozir ham ochiq` : ', hammasi shu davrdan beri hal qilingan'}. Ular o'z oyida hisoblangan, bu davr jamiga kirmaydi.`]] : [])];
  }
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
  need: 'aging debts chains eq sup hrep iss boxes promo short racc counts reasons',   // (short … reasons: the papers of «Farqlar», and which kinds of cases the base knows)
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
    const fxs = i => cur[2].some(r => r[i]) ? [['Tuzatildi', sum(cur[2], r => r[i])]] : [];
    const dsum = !cur ? '' : f.tab === 'debt' ? sl([['Jami', 2], ['0–7 kun', 3], ['8–30 kun', 4], ['31–60 kun', 5], ["60+ kun", 6]].map(([t, i]) => [t, sum(cur[2], r => r[i]), i === 6 ? 'red' : '']))
      : f.tab === 'sleep' ? sl([["Do'konlar", cur[2].length], ['Ulardagi qarz', sum(cur[2], r => r[5])]])
      : f.tab === 'turn' ? (() => { const dp = i => sum(cur[2], r => Math.max(0, r[i])), av = i => sum(cur[2], r => Math.max(0, -r[i]));
          return sl([["Qarz boshida", dp(2)], ...(av(2) > 0.5 ? [["Avans boshida", av(2)]] : []), ['Olgan', sum(cur[2], r => r[3])], ['Qaytargan', sum(cur[2], r => r[4])], ["To'lagan", sum(cur[2], r => r[5])], ...fxs(6),
            ["Qarz oxirida", dp(7), 'red'], ...(av(7) > 0.5 ? [["Avans oxirida", av(7)]] : [])]); })()
      : f.tab === 'refuse' ? sl([['Tashriflar', vt], ['Buyurtma bilan', `${fm(vo)}${vt ? ` (${pc1(vo / vt)})` : ''}`], ['Buyurtmasiz', cur[2].length], ...cnt(cur[2], 3).slice(0, 5)])
      : f.tab === 'rfm' ? sl(cnt(cur[2], 7))
      : f.tab === 'driver' ? sl([['Yetkazilgan', sum(cur[2], r => r[1])], ['Summa', sum(cur[2], r => r[2])], ['Qaytarishlar', sum(cur[2], r => r[6])], ["Yig'gan naqd", sum(cur[2], r => r[7])]])
      : f.tab === 'sup' ? sl([['Olingan mol', sum(cur[2], r => r[2])], ["To'langan", sum(cur[2], r => r[3])], ...fxs(4), ['Qarzimiz', sum(cur[2], r => r[5]), 'red']]) : '';
    const fwait = T.farq ? T.farq[2].filter(r => r.cls === 'iss-new' || (S.role === 'rahbar' && r.cls === 'iss-explained')).length : 0;
    const fq = f.tab === 'farq' && cur, ISB = { Qizil: 'bad', Sariq: 'warn', Yashil: 'ok' }, own = fq ? cur[2].filter(r => !r.old) : [], fn = c => own.filter(r => r[1] === c).length, fk = g => sum(own.filter(r => r.d < 0 && r.g === g), r => -r.d);
    const fsum = fq ? `<p class="sumline"><span>Kamomad: pul <b class="red">${fm(fk(false))}</b></span><span>Kamomad: mol <b class="red">${fm(fk(true))}</b></span><span>Ortiqcha: <b>${fm(sum(own.filter(r => r.d > 0), r => r.d))}</b></span>
      <span>Qizil: <b class="${fn('Qizil') ? 'red' : ''}">${fn('Qizil')}</b></span><span>Sariq: <b>${fn('Sariq')}</b></span><span>Yashil: <b>${fn('Yashil')}</b></span><span>Jarimalar: <b>${fm(sum(own, r => r.f))}</b></span></p>` : '';
    return `<div class="vh"><h1>Hisobotlar</h1><button class="btn" data-a="hRe" title="Serverdan qayta olish">Yangilash</button><button class="btn" data-a="hXls">Excel</button></div>
      ${period ? `<div class="tools"><div class="seg" role="group" aria-label="Davr">${H_PER.map(([k, t]) => `<button data-a="hPer" data-id="${k}" class="${f.r === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <label class="fld"><span>Dan</span><input type="date" id="h_from" value="${esc(f.from)}"></label><label class="fld"><span>Gacha</span><input type="date" id="h_to" value="${esc(f.to)}"></label></div>` : ''}
      ${period && f.tab !== 'farq' ? (H.err ? `<p class="note red">${esc(H.err)}</p>` : R ? kp : '<p class="mut">Yuklanmoqda…</p>') : ''}
      <div class="tools"><div class="seg" role="group" aria-label="Hisobot">${hTabs().map(([k, t]) => `<button data-a="hTab" data-id="${k}" class="${f.tab === k ? 'on' : ''}">${t}${k === 'farq' && T.farq && fwait ? ` <b class="red">(${fwait})</b>` : ''}</button>`).join('')}</div></div>${fsum}
      ${needX && R && (!R.x || R.x.err) ? `<p class="note red">${esc(R.x?.err || 'Yuklanmoqda…')}</p>` : ''}${needP && R && (!R.pr || R.pr.err) ? `<p class="note red">${esc(R.pr?.err || 'Yuklanmoqda…')}</p>` : ''}${f.tab === 'eff' ? efHead() : ''}${f.tab === 'road' ? rdHead() : ''}${f.tab === 'rq' ? qrHead() : ''}${f.tab === 'ink' ? icHead() : ''}
      ${ag ? `<div class="tools"><label class="fld"><span>${f.tab === 'refuse' ? 'Xodim' : 'Agent'}</span><select id="h_ag">${opts(f.tab === 'refuse' ? D.staff.filter(s => s.role === 'agent' || s.role === 'driver').map(s => [s.id, s.name]) : [['-', 'Agentsiz'], ...staffBy('agent').map(s => [s.id, s.name])], f.ag, 'Hammasi')}</select></label>
        ${f.tab === 'sleep' ? `<label class="fld"><span>Buyurtma bermaganiga</span><select id="h_sleep">${opts([['14', '14 kundan ko\'p'], ['30', '30 kundan ko\'p'], ['60', '60 kundan ko\'p'], ['90', '90 kundan ko\'p']], String(f.sleep))}</select></label>` : ''}</div>` : ''}${dsum}
      ${xulBox(cur?.x)}${cur ? (cur[2].length ? `<div class="scroll"><table class="stack"><thead><tr>${cur[1].map((h, i) => `<th${i && (num_(cur[2][0]?.[i]) || /%|Ulush|Ustama|O'zgarish|sish|muddat|to'la|Oldingi|Qamrov/.test(h)) ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>
        ${cur[2].slice(0, 500).map(r => `<tr${r.cls || r.id ? ` class="${r.cls || ''}${r.id ? ' click' : ''}"` : ''}${r.id ? ` data-a="${r.a || 'isOpen'}" data-id="${esc(r.id)}" title="${r.a === 'hAct' || r.a === 'hSupAct' ? 'Solishtirma dalolatnoma' : r.a ? 'Ochish' : "Ko'rish va o'zgartirish"}"` : ''}>${r.map((v, i) => `<td${tdc(v, i, r)}>${i === 0 ? '<b>' : ''}${num_(v) ? f.tab === 'move' ? fmq(v) : fm(v) : v === 'A' || v === 'B' || v === 'C' ? `<span class="bdg ${v === 'A' ? 'ok' : v === 'C' ? 'bad' : ''}">${v}</span>` : fq && i === 1 && ISB[v] ? `<span class="bdg ${ISB[v]}">${v}</span>` : esc(v)}${i === 0 ? '</b>' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${cur[2].length > 500 ? `<p class="mut">Birinchi 500 qatori ko'rsatildi; hammasi Excel faylida.</p>` : ''}` : '<p class="empty">Ma\'lumot yo\'q</p>') : ''}
      <p class="mut" style="font-size:13px">${{ prod: "ABC: mahsulotlar savdo bo'yicha tartiblangan; A — savdoning 80% ini beradiganlar, B — keyingi 15%, C — qolgani.", client: "ABC: A do'konlar savdoning 80% ini beradi — ularga e'tibor birinchi. Faqat shu davrda mol olgan do'konlar.", debt: "Qarz eng so'nggi yetkazishlardan qolgan deb hisoblanadi (eski yetkazishlar birinchi to'langan). 60 kundan ko'p — xavfli qarz. Davrga bog'liq emas: bugungi holat.", sleep: "Uzoq vaqt buyurtma bermagan faol do'konlar: agent borib sababini bilsin.", agent: "AKB — agent orqali mol olgan do'konlar soni. Sof savdo — qaytarishlar ayirilgan.", area: "Hudud do'kon kartasidagi «Hudud» bo'yicha.", day: "Faqat yetkazilgan buyurtmalar.", ret: "Shu davrda qabul qilingan qaytarishlar, sabab bo'yicha.", cmp: "Shu davr oldingi davr bilan: «Shu oy» — o'tgan oyning xuddi shu kunlari bilan, «Shu yil» — o'tgan yilning shu kunlari bilan, boshqasi — oldingi xuddi shuncha kun bilan.",
      rfm: "R — oxirgi buyurtmadan beri necha kun (kam — yaxshi), F — davrdagi buyurtmalar soni, M — summa. Har biri boshqa do'konlarga nisbatan 1–3 ball. «Yo'qotish xavfi» — avval ko'p olgan, endi kelmay qo'ygan: agent birinchi shularga borsin. Qatorni bosing — do'kon kartasi.",
      chain: "Tarmoq — bir nechta filiali bor do'kon (masalan, «Buka fitness»); do'kon kartasida tanlanadi. Har filialning qarzi va hisobi alohida, tarmoq qatori — filiallarning yig'indisi (qarz — faqat qarzdor filiallar bo'yicha: bir filialning avansi boshqasining qarzini yopmaydi). Filial qatorini bossangiz — uning shu davrdagi tarixi (solishtirma dalolatnoma), tarmoq qatorini bossangiz — filiallari, mas'ul shaxsi va telefoni. Excel'da ustunni jamlaganda tarmoq qatorlarini qo'shmang (ular filiallarning yig'indisi).",
      turn: "Davr boshidagi qarz + olgan − qaytargan − to'lagan ± tuzatildi (rahbar qarzni tuzatgan) = davr oxiridagi qarz (minus — do'kon oldindan to'lagan, avans). Yuqorida qarz va avans alohida: qarz Panel va «Qarzlar yoshi»dagidek faqat qarzdor do'konlar bo'yicha. Qatorni bosing — do'konning solishtirma dalolatnomasi.",
      refuse: "Agent borgan, lekin buyurtma yozilmagan tashriflar va natijasi (sababi). Sabablar ro'yxati «Ma'lumotnomalar → Tashrif natijasi»da.",
      driver: "Yetkazilgan buyurtmalar dostavshik bo'yicha; qaytarib olgani va do'konlardan yig'gan naqd puli.",
      ink: "Dostavshiklarga topshirilgan inkassatsiya, topshirilgan kuni bo'yicha: qancha so'raldi va qancha olindi, qisman olinganlari, olinmaganlari sababi bilan. Joy — dostavshik «Oldim» yoki «Ololmadim»ni bosgan joy: do'kondan uzoqda bo'lsa, qator qizil. Olingan pul — oddiy naqd to'lov: dostavshik qo'lida, kassaga topshirgach «Qabul qildim».",
      road: `GPS bo'yicha km — telefon yuborgan nuqtalar bo'yicha (40 m dan kichik siljishlar va GPS sakrashlari hisobga olinmaydi; ilova yopiq bo'lsa, faqat Telegram jonli joylashuvi keladi). Marshrut bo'yicha km — ombordan do'konlarga, yetkazgan tartibida, va omborga qaytish: to'g'ri chiziq × ${String(roadK()).replace('.', ',')} (yo'llar egriligi), taxminiy. Kun — mol yetkazilgan kun. «GPS bo'yicha bormagan» — yetkazish paytida GPS yoniq bo'lgan, lekin o'sha kuni yo'li do'kondan 150 m ga ham yaqinlashmagan. Yoqilg'i — dostavshik tanlab yozilgan xarajatlar, quyilgan kuni yoziladi: 1 km narxi hafta va oy kesimida aniqroq. Qizil — GPS bo'yicha bormagan yetkazish bor; sariq — GPS uzilgan, marshrutdan 30% ko'p yurgan yoki do'kondan uzoqda belgilangan. Dostavshik qatorini bosing — uning kunlari; kun qatorini bosing — o'sha kun xaritada («Borilgan joylar»).`,
      rq: "Dostavshiklar do'konlardan qaytarib olgan mollar (qaytarish sanasi bo'yicha) va ularning omborda qabuli: sotuvga — sotuv omboriga qaytgan, brak — Brak omboriga, kam — yetmagani (tannarxda), mashinada — hali qabul qilinmagan. «Kam chiqqanlar» — qabul sanasi bo'yicha, sababi bilan. Ilova yangilanishidan oldingi qaytarishlar «sotishga yaroqli» belgisi bo'yicha: belgisi bor — sotuvga, yo'q — brak.",
      move: "Davr boshidagi qoldiq + kirimlar − chiqimlar = davr oxiridagi qoldiq, har mahsulot bo'yicha. Sotilgan — yetkazilgan va yo'ldagi buyurtmalar, bonusi bilan; almashtirildi — do'konga yaroqsizi o'rniga berilgan; chiqarildi — hisobdan chiqarilgan (buzilgan, yo'qolgan)." + (R?.x?.short ? " Do'konga olib chiqilib, topshirilmagan mol «Sotilgan»ga kirmaydi. U «Mashinada qolgan»da turadi: omborga qaytsa yoki «yo'qolgan» deb yozilsa, shu ustundan ayriladi. Minus son — oldingi davrda qolgan mol shu davrda qaytgan." : ''),
      sup: "Har yetkazib beruvchi: davr boshidagi qarzimiz + olingan mol − to'langan ± tuzatildi (rahbar tuzatgan). Qatorni bosing — solishtirma dalolatnoma.",
      eff: "Shu davr oldingi davr bilan (xuddi «Solishtirish»dagidek; bugundan keyingi kunlar hisobga kirmaydi, oldingi davr ham shuncha kunga qisqaradi). Aksiyali buyurtma — bonus yoki chegirma berilgani. Aksiya xarajati — bonus tannarxi + chegirma. «Aksiya olgan do'konlar o'sishi» — ikkala davrda ham mol olgan do'konlardan shu davrda aksiya olganlari savdosi qanchaga o'zgargani, «olmaganlar» — qolganlariniki. Farqi ularning oldingi savdosiga ko'paytirilsa — taxminiy qo'shimcha savdo (taxminiy: mavsum, yangi mahsulot va boshqa sabablar ham ta'sir qiladi). Qarz — do'konlar qarzi yig'indisi (oldindan to'laganlar qarzni kamaytirmaydi, avans alohida). Undirish muddati — o'rtacha qarz ÷ kunlik savdo: do'konlar necha kunlik savdoni qarz qilib turgani; oshsa — pul sekinroq qaytmoqda. To'lash — davr buyurtmalari summasining qancha qismi to'langan va to'liq to'langanlari o'rtacha necha kunda (to'lov va qaytarish eng eski qarzni yopadi). Shu davr bugungi holatda, oldingi davr esa o'zining boshidan shuncha kun o'tgandagi holatda olinadi — ikkala davr buyurtmalari bir xil «yoshda» solishtiriladi. Aksiyali va boshqa buyurtmalarni solishtiring. Agent, supervayzer va hudud — do'konning hozirgi agenti va hududi bo'yicha. «Jami» qatoridagi foiz va kunlar qatorlar yig'indisi emas, hammasi bo'yicha qayta hisoblanadi. Mahsulotlarda solishtirish — shu mahsulotni ikkala davrda ham olgan do'konlar ichida, shu mahsulot bor aksiyali buyurtma olganlari va qolganlari.",
      equip: "Do'konlardagi va ombordagi jihozlar, bugungi holat. Qatorni bosing — jihoz kartasi va tarixi.", farq: "Shu davrdagi farqlar: kassani sanaganda" + (HAS.short ? ", pul topshirishda, mol yetkazishda" + (HAS.sq ? ", qaytgan mollar qabulida va ombor sanog'ida" : '') : " va pul topshirishda") + ". Pastda — oldingi oylardan ochiq kelganlari («ochiq, …dan»): ular bu davr jamiga kirmaydi. «Farq» — hujjatdagi farq, «Hali yetishmaydi» — shundan hozir ham olib kelinmagani, «Yo'qolgan» — rahbar foydadan ayirgani; yuqoridagi «Kamomad»ga keyin olib kelingan pul" + (HAS.short ? ' va mol' : '') + " kirmaydi. Qatorni bosing — ko'rish va o'zgartirish (o'zgartirish va jarima — rahbar). Qizil — sababi yozilmagan, sariq — rahbar tekshiruvini kutmoqda, yashil — hal qilingan. Statistika: «Farqlar» bo'limida." }[f.tab] || ''}</p>`;
  },
};
// Excel takes every tab, not only the one on screen: all that they show is read first, the figures of the server too. Of what has not come there is no file, and it is said what it is: a sheet
// left out in silence, «nobody owes», an old figure would be believed. (What the base cannot give at all, a period too long for it, is written in the file itself)
const H_LISTS = ['aging', 'debts', 'clients', 'products', 'staff', 'settings', 'chains', 'eq', 'sup', 'iss', 'boxes', 'promo', 'short', 'racc', 'counts', 'reasons'], H_OFF = /bazani yangilash|bo'lgan davr uchun/;
async function hXls(btn) {
  await busy(btn, async () => {
    const f = S.f.h, { xlsx } = await import('./xlsx.js'); await forFile('hrep', ...H_LISTS); await Promise.all([H, EF, RD, QR, IC].map(x => x.busy));
    // every sum is asked for anew: what is here, or was on its way, was counted before the button was pressed
    for (const x of [H, EF, RD, QR, IC]) x.at = 0;
    await hLoad(); if (HAS.promo) await efLoad(); if (HAS.road) await rdLoad(); if (HAS.qb) await qrLoad(); if (HAS.col) await icLoad();
    await forFile(...H_LISTS); const R = H.data, T = hTables(), why = k => ({ eff: EF, road: RD, rq: QR, ink: IC })[k]?.err || (/^(bonus|perm)$/.test(k) ? R?.pr : R?.x)?.err || '';
    const off = hTabs().filter(([k]) => !T[k]).map(([k, t]) => [t, why(k)]), lost = H.err || !R ? ['savdo hisoboti'] : [...(R.pe ? ["oldingi davr"] : []), ...off.filter(([, e]) => !H_OFF.test(e)).map(([t]) => t)];
    if (lost.length) throw noFile([...new Set(lost)].slice(0, 3).join(', ') + (lost.length > 3 ? ` va yana ${lost.length - 3} ta` : ''));
    const sheets = hTabs().flatMap(([k]) => k === 'eff' ? EFV.map(([e]) => 'eff_' + e) : k === 'road' ? RDV.map(([e]) => 'road_' + e) : k === 'rq' ? QRV.map(([e]) => 'rq_' + e) : [k]).filter(k => T[k]).map(k => ({ name: T[k][0].slice(0, 31), rows: [T[k][1], ...T[k][2]] }));
    const xr = hTabs().flatMap(([k]) => { const t = T[k === 'eff' ? 'eff_sum' : k === 'road' ? 'road_dr' : k === 'rq' ? 'rq_prod' : k]; return (t?.x || []).map(([, x], i) => [i ? '' : t[0], x]); });
    xr.push(...off);
    if (xr.length) sheets.unshift({ name: 'Xulosa', rows: [[`Hisobot ${dFull(f.from)}–${dFull(f.to)}`, 'Xulosa'], ...xr] });
    fileSheet(await xlsx(sheets), `Hisobot_${f.from}_${f.to}.xlsx`);
  });
}

/* ---------- «Narx siyosati» (stage 3g, item 3b): at what price each product sells — usual, wholesale, special or by
   hand — by district, supervisor, agent and the shop's trade kind, one period against the one before. The figures come
   from the server (price_policy), which gives a supervisor his own agents only and the revenue to the office only;
   the office may hide the revenue on the screen and in the Excel file («Tushum bilan»), to show the rest to others. ---------- */
S.f.np = { r: 'month', from: today().slice(0, 7) + '-01', to: today(), cut: 'pr', pid: '', rev: true };
const NP = { key: '', at: 0, data: null, err: '', busy: null, n: 0, got: 0 };
const NPK = [['oddiy', 'Oddiy'], ['optom', 'Optom'], ['maxsus', 'Maxsus'], ['qolda', "Qo'lda"]];
const NPH = { pr: 'Mahsulot', ar: 'Hudud', sv: 'Supervayzer', ag: 'Agent', tk: "Do'kon turi" };
const npCuts = () => [['pr', 'Mahsulotlar'], ['ar', 'Hududlar'], ...(isBoss() ? [['sv', 'Supervayzerlar']] : []), ['ag', 'Agentlar'], ['tk', "Do'kon turi"]];
const NPC = { all: () => '', pr: x => x.p, ar: x => x.r || '', sv: x => x.v || '', ag: x => x.a || '', tk: x => x.t || '' };
const npName = (cut, k) => cut === 'pr' ? M.products.get(k)?.name || '—' : cut === 'ar' ? k || 'Hududsiz' : cut === 'tk' ? { ulgurji: 'Ulgurji (optom)', nuqta: 'Oddiy nuqta' }[k] || 'Belgilanmagan'
  : k ? sName(k) : cut === 'sv' ? 'Supervayzersiz' : 'Agentsiz';
function npLoad(force) {
  const f = S.f.np; if (f.r) [f.from, f.to] = hPer(f.r); // a ready period follows the calendar
  const [p1, p2] = hPrevP(f), k = [S.me?.id, f.from, f.to, p1, p2].join('|');   // whose answer: another user never sees it
  if (!force && NP.key === k && (NP.busy || Date.now() - NP.at < (NP.err ? 30e3 : 10 * 60e3))) return NP.busy || Promise.resolve();
  NP.key = k; NP.at = Date.now(); if (NP.data?.k !== k) NP.data = null; NP.err = '';
  const my = NP.busy = npRead(f, k, p1, p2).finally(() => { if (NP.busy === my) NP.busy = null; if (NP.key === k && S.view === 'narx' && sheet.hidden) render(); });
  return my;
}
async function npRead(f, k, p1, p2) {
  const n = ++NP.n, mine = () => NP.key === k && n > NP.got && !!(NP.got = n);
  try { const d = await q(sb.rpc('price_policy', { d1: f.from, d2: f.to, p1, p2 })); if (mine()) Object.assign(NP, { data: { ...d, k, p1, p2 }, err: '' }); }
  catch (e) { if (mine()) NP.err = /bazani yangilash|Could not find|schema cache|does not exist/i.test(e.message) ? "Bu yorliq uchun bazani yangilash kerak: Supabase'da «27-narx.sql» faylini ishga tushiring." : e.message; }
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
// the lines sold below the shop's own price in this period (0033), whatever has become of their orders: they come in the same answer. A supervisor gets no sums
const npPast = R => [["Sana", '№', "Do'kon", 'Agent', 'Mahsulot', 'Miqdor', "Narx, so'm", "Do'kon narxi, so'm", ...(R.rev && S.f.np.rev ? ["Farq, so'm"] : []), 'Sababi', 'Kim yozdi', 'Holat'],
  ...(R.past || []).map(x => Object.assign([dFull(x.d), x.no, cName(x.c), x.a ? sName(x.a) : 'Ofis', M.products.get(x.p)?.name || '—', +x.q, +x.pr, +x.du, ...(R.rev && S.f.np.rev ? [+x.s] : []), x.note || '—', x.by ? sName(x.by) : '—', ST[x.st] || x.st], { id: x.id }))];
function npPastHtml(R) {
  if (!R.past) return '';   // an older base
  const [h, ...l] = npPast(R), n = i => typeof l[0]?.[i] === 'number', live = R.past.filter(x => x.st !== 'cancelled');
  return `<section class="sec" id="np_past"><h2>Narxdan past berilgan buyurtmalar · ${l.length} ta</h2><p class="sub">Ofis do'kon narxidan past yozgan qatorlar, sababi bilan (yetkazilmagan va bekor qilinganlari ham, holati bilan)${R.rev && S.f.np.rev && live.length ? `; bekor qilinmaganlarida farq jami <b style="white-space:nowrap">${fm(sum(live, x => +x.s))} so'm</b>` : ''}${S.role === 'supervisor' ? "; faqat o'z agentlaringiz" : ''}.</p>
    ${l.length ? `<div class="scroll"><table class="stack"><thead><tr>${h.map((x, i) => `<th${n(i) ? ' class="n"' : ''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>
    ${l.slice(0, 300).map(r => `<tr class="click" data-a="ordOpen" data-id="${esc(r.id)}">${r.map((v, i) => `<td${n(i) ? ' class="n"' : ''}>${n(i) ? fmq(v) : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${l.length > 300 ? `<p class="mut">Birinchi 300 tasi ko'rsatildi: davrni toraytiring yoki «Excel»ni bosing.</p>` : ''}` : '<p class="mut">Bu davrda yo\'q.</p>'}</section>`;
}
VIEWS.narx = {
  need: 'ref opt hrep',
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
      ${npPastHtml(R)}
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
    const { xlsx } = await import('./xlsx.js'), L = ['products', 'clients', 'staff', 'ref', 'opt']; await forFile(...L); await npLoad(true); await forFile(...L);
    const R = NP.data; if (NP.err || !R) throw H_OFF.test(NP.err) ? new Error(NP.err) : noFile('narx hisoboti');   // (the figures kept from the reading before would stand in the file as today's)
    const f = S.f.np, pp = npPid('ag'), pn = pp ? M.products.get(pp)?.name || '' : '';
    const sheets = npCuts().map(([k, t]) => { const C = npCols(k), rows = npRows(k);
      return { name: t, rows: [npXh(C), ...rows.map(r => npXr(C, r)), ...(rows.length > 1 ? [{ bold: true, v: ['Jami', ...npXr(C, npTot(k)).slice(1)] }] : [])] }; });
    sheets.push({ name: 'Qoidalar', rows: npRules() }, { name: "Maxsus shartli do'konlar", rows: [["Do'kon", 'Hudud', 'Agent', 'Narx turi', "O'z optom chegarasi"], ...npShops().map(x => x.row)] });
    if (R.past) sheets.push({ name: 'Narxdan past', rows: npPast(R).map(r => [...r]) });
    sheets.unshift({ name: 'Xulosa', rows: [[`Narx siyosati ${dFull(f.from)}–${dFull(f.to)}${R.p1 ? `, taqqoslash ${dFull(R.p1)}–${dFull(R.p2)}` : ''}`],
      ...(pn ? [[`Hududlar, supervayzerlar, agentlar va do'kon turi — faqat «${pn}»`]] : []), ...(R.rev && !f.rev ? [['Tushumsiz']] : []), ...npXul().map(([, t]) => [t])] });
    fileSheet(await xlsx(sheets), `Narx_siyosati_${f.from}_${f.to}.xlsx`);
  });
}
/* ---------- a month to Excel: every list the office needs to check or keep it ---------- */
async function monthBook(m) {
  const L = ['products', 'clients', 'staff', 'settings', 'closed', 'debts', 'iss', 'boxes', 'receipts', 'racc', 'counts']; await forFile(...L);
  const d1 = m + '-01', d2 = shiftMonth(m, 1) + '-01', owner = S.role === 'rahbar', R = Math.round, cl = id => M.clients.get(id) || {};
  const rangeOf = (t, sel = '*') => () => sb.from(t).select(sel).gte('date', d1).lt('date', d2).order('date').order('id');
  const [rep, plan, orders, pays, exps, hands, recs, visits] = await Promise.all([
    q(sb.rpc('month_report', { m })), q(sb.from('plans').select('*').eq('month', m).maybeSingle()),
    all(rangeOf('orders', '*, order_items(*)')), all(rangeOf('payments')), all(rangeOf('expenses')), all(rangeOf('handovers')), all(rangeOf('receipts', '*, receipt_items(*)')), all(rangeOf('visits'))]);
  const { xlsx } = await import('./xlsx.js'); await forFile(...L);   // (what has changed while the month was being read)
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
  const lost = hands.some(h => h.lost);   // written off by the owner: it is among what left his hands, though nobody took it
  sheets.push({ name: 'Dostavshiklar', rows: [['Dostavshik', 'Yetkazgan buyurtmalar', "Summa, so'm", "Naqd olgan, so'm", "Topshirgan, so'm", ...(lost ? ["Yo'qolgan (foydadan ayrilgan), so'm"] : [])],
    ...drIds.map(id => { const os = done.filter(o => o.driver_id === id); return [sName(id), os.length, S1(os, o => o.total), S1(pays.filter(p => p.staff_id === id && p.method === 'cash'), p => p.amount), S1(hands.filter(h => h.staff_id === id && !h.lost), h => h.amount), ...(lost ? [S1(hands.filter(h => h.staff_id === id && h.lost), h => h.amount) || ''] : [])]; })] });
  const bq = o => sum(itemsOf(o), i => i.bonus || 0);
  sheets.push({ name: 'Buyurtmalar', rows: [['№', 'Sana', 'Mijoz', 'Tuman', 'Agent', 'Dostavshik', 'Holat', "Summa, so'm", ...P.map(p => p.short || p.name), 'Bonus (bepul)', 'Yetkazilgan', 'Izoh'],
    ...orders.map(o => [o.no, dFull(o.date), cl(o.client_id).name || '—', cl(o.client_id).district || '', o.agent_id ? sName(o.agent_id) : 'Ofis', o.driver_id ? sName(o.driver_id) : '', ST[o.status] || o.status, R(+o.total), ...P.map(p => pq(o, p.id) || ''), bq(o) || '', o.delivered_at ? tm(o.delivered_at) : '', [o.note, o.manual && `Ruxsat bilan${+o.disc_pct ? ': ' + pctS(o.disc_pct) + '% chegirma' : ''}${o.manual_note ? ' (' + o.manual_note + ')' : ''}`, o.cancel_reason && 'Bekor qilish sababi: ' + o.cancel_reason].filter(Boolean).join(' · ')]),
    { bold: true, v: ['Jami', `${live.length} ta`, '', '', '', '', 'bekor qilinganlarsiz', S1(live, o => o.total), ...P.map(p => sum(live, o => pq(o, p.id)) || ''), sum(live, bq) || '', '', ''] }] });
  sheets.push({ name: "To'lovlar", rows: [['Sana', 'Vaqt', 'Mijoz', 'Usul', 'Kim qabul qildi', "Summa, so'm", 'Izoh'],
    ...pays.map(p => [dFull(p.date), hm(p.created_at), cl(p.client_id).name || '—', PM[p.method] || p.method, p.staff_id ? sName(p.staff_id) : 'Ofis', R(+p.amount), p.note || '']), total(7, [5], [S1(pays, p => p.amount)])] });
  // (what was open from the months before when this one began stands under its sum, with a sum of its own)
  const mi = D.iss.filter(x => x.date >= d1 && x.date < d2), mo = issCarry(d1), ir = x => issRow(x).map(v => typeof v === 'number' ? R(v) : v), it = (l, t) => { const r = total(17, [6, 7, 8, 14], [R(sum(l, issRaw)), R(sum(l, x => +x.left_sum || 0)), R(sum(l, x => +x.lost_sum || 0)), R(sum(l, issFine))]); if (t) r.v[0] = t; return r; };
  if (HAS.iss && mi.length + mo.length) sheets.push({ name: 'Farqlar', rows: [ISS_H, ...mi.map(ir), it(mi), ...(mo.length ? [...mo.map(x => { const r = ir(x); r[0] += ` (${issSince(x)})`; return r; }), it(mo, 'Oldingi oylardan (bu oy jamiga kirmaydi)')] : [])] });
  sheets.push({ name: 'Xarajatlar', rows: [['Sana', 'Turi', "Summa, so'm", 'Izoh', 'Kiritgan'],
    ...exps.map(e => [dFull(e.date), e.category, R(+e.amount), e.note || '', e.created_by ? sName(e.created_by) : '']), total(5, [2], [S1(exps, e => e.amount)])] });
  sheets.push({ name: 'Kassa topshirish', rows: [['Sana', 'Xodim', "Summa, so'm", 'Izoh', 'Qabul qilgan'],
    ...hands.map(h => [dFull(h.date), sName(h.staff_id), R(+h.amount), [h.why_kind && `Kam topshirdi: ${h.why_kind}${h.why ? ' — ' + h.why : ''}`, h.note].filter(Boolean).join('. '), h.created_by ? sName(h.created_by) : '']), total(5, [2], [S1(hands, h => h.amount)])] });
  const rq = (r, pid) => sum((r.receipt_items || []).filter(i => i.product_id === pid), i => i.qty);
  sheets.push({ name: 'Kirimlar', rows: [['Sana', 'Izoh', ...P.map(p => p.short || p.name), 'Kiritgan'],
    ...recs.map(r => [dFull(r.date), [minT(r, recs), r.note].filter(Boolean).join('. '), ...P.map(p => rq(r, p.id) || ''), r.created_by ? sName(r.created_by) : '']), { bold: true, v: ['Jami', '', ...P.map(p => sum(recs, r => rq(r, p.id)) || ''), ''] }] });
  sheets.push({ name: 'Tashriflar', rows: [['Sana', 'Vaqt', 'Xodim', 'Mijoz', 'Tuman', 'Turi', 'Natija', 'Masofa, m', 'GPS', 'Rasm', 'Izoh'],
    ...visits.map(v => [dFull(v.date), hm(v.at), sName(v.staff_id), cl(v.client_id).name || '—', cl(v.client_id).district || '', v.kind === 'delivery' ? 'Yetkazish' : 'Tashrif', v.result || '', v.distance_m ?? '', v.verified ? 'Tasdiqlangan' : 'Tasdiqlanmagan', v.photo ? 'Bor' : '', v.note || ''])] });
  sheets.push({ name: 'Qarzlar', rows: [['Mijoz', 'Telefon', 'Tuman', 'Agent', "Qarz, so'm", 'Oxirgi buyurtma'],
    ...debtors.map(c => [c.name, c.phone || '', c.district || '', c.agent_id ? sName(c.agent_id) : '', R(debtOf(c.id)), dFull(D.lastOrd.get(c.id) || '')]), total(6, [4], [S1(debtors, c => debtOf(c.id))])] });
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

/* ---------- the section's own buttons, loaders and fields (base.js) ---------- */
buttons({
  // Excel, closing months, freeing space
  xlsx: (m, b) => exportMonth(m || S.month, b),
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
  mRep: id => { hTabSet(id); S.menu = null; drawerClose(); if (S.view !== 'hisobot') location.hash = 'hisobot'; else render(); },
  hRe: (id, b) => busy(b, async () => { const t = S.f.h.tab; H.key = EF.k = RD.k = QR.k = IC.k = '';
    await Promise.all([hLoad(), load('debts', 'aging', ...({ farq: ['iss'], equip: ['eq'], chain: ['chains'] }[t] || [])), ({ eff: efLoad, road: rdLoad, rq: qrLoad, ink: icLoad })[t]?.()]); render(); }),
  hXls: (id, b) => hXls(b),
});
loaders({
  // the month's figures come from the server: an agent gets only their own, gross profit and expenses only the office
  rep: async () => { if (S.role === 'driver') return; const n = NET.n, l = await q(sb.rpc('month_report', { m: S.month })); if (newer('rep', n)) D.rep = { ...NOREP, ...l }; },
  // how old the shops' debts are (the reports; an agent's debtors list)
  aging: async () => { if (S.role === 'driver') return; const n = NET.n; try { const l = await all(() => sb.rpc('debt_aging').order('client_id')); HAS.rep6 = isBoss(); HAS.aging = true; if (newer('aging', n)) { D.aging = new Map(l.map(r => [r.client_id, r])); pingPut(); } } catch (e) { if (!noTbl(e)) throw e; D.aging = new Map(); HAS.rep6 = false; HAS.aging = false; } },
  // the server's sums (core.js, SUMS): asks nothing itself. What the page then draws asks for its own ones again, and keeps its figures until the new ones come
  hrep: async () => { for (const x of [H, EF, RD, QR, IC, NP, S.prm, S.prv]) if (x) x.at = 0; },
});
changing({
  '#h_from, #h_to': t => { if (t.value) { S.f.h[t.id.slice(2)] = t.value; S.f.h.r = ''; render(); } },
  '#h_ag': t => { S.f.h.ag = t.value; render(); },
  '#np_from, #np_to': t => { if (t.value) { S.f.np[t.id.slice(3)] = t.value; S.f.np.r = ''; render(); } },
  '#np_p': t => { S.f.np.pid = t.value; render(); },
  '#np_rev': t => { S.f.np.rev = t.checked; render(); },
  '#h_rs': t => { S.f.h.rs = t.value; render(); },
  '#h_sleep': t => { S.f.h.sleep = +t.value || 30; render(); },
  '#h_icd': t => { S.f.h.icd = t.value; render(); },
});

export { H, pc1, hTabs, hiOf, nmList, cntBy, xulBox, hTables, RD, EF, efTables, NPK };
