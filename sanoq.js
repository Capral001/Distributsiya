import { $, $$, esc, fm, num, qn, sum, lastOf, dFull, tkHm, tm, opts, S, D, M, HAS, SQB, rsn, buttons, writes, loaders, typing, changing } from './base.js';
import { sb, sbox, isBoss, isRahbar, sName, cName, noTbl, q, write, toast, ask, openSheet, closeSheet, shHead, busy, qtyOk, fmq, readIn, freshen, saved, ready, render } from './core.js';
import { pShort, itemsOf } from './orders.js';
import { delBtn, rsnOk, issRk, issDoc, issRaw, IST } from './cash.js';
import { qbBy, qbTot, qbTxt, cent } from './stock.js';

/* ---------- the stock counts (0039, task № В2-2) ----------
   Goods that were counted, and a paper of them written after it: were they in the warehouse at the count or not? The base refuses such a paper and says which goods and which counts
   (detail: { sanoqlar: { goods: [{ id, kun, vaqt }] } }); the window it was sent from asks, keeps what is typed, and sends it again under the same number with the answer
   (sanoq: { goods: 'oldin' — before all of the counts | 'keyin' — after all of them | the id of the first count that had the goods there already }).
   One block for every window: sqHtml(kind) in it, sqSays among its writes, sqTake when it is refused, sqRead before it is sent, sqDraw as it is typed */
const SQ = {
  kel: { q: 'Omborga qachon kelgan?', v: 'kelgan', one: ['Sanoqdan oldin', 'Sanoqdan keyin'], how: "Oldin — sanalganda u omborda edi: qoldiq o'zgarmaydi, sanoqdagi farq tuzatiladi. Keyin — qoldiq shuncha ko'payadi." },
  ket: { q: 'Ombordan qachon chiqqan?', v: 'chiqqan', one: ['Sanoqdan oldin', 'Sanoqdan keyin'], how: "Oldin — sanalganda u omborda yo'q edi: qoldiq o'zgarmaydi, sanoqdagi farq tuzatiladi. Keyin — qoldiq shuncha kamayadi." },
  qayt: { q: 'Omborga qachon qaytgan?', v: 'qaytgan', one: ['Sanoqdan oldin', 'Sanoqdan keyin'], how: "Oldin — sanalganda u omborda edi: qoldiq o'zgarmaydi, sanoqdagi farq tuzatiladi. Keyin — qoldiq shuncha ko'payadi." },
  // (from a car: the count is not put right, what it has added already is written off)
  mash: { q: 'Omborga qachon qaytgan?', v: 'qaytgan', one: ['Sanoqdan oldin', 'Sanoqdan keyin'], how: "Oldin — sanoq uni qo'shib bo'lgan: qoldiq o'zgarmaydi. Keyin — qoldiq shuncha ko'payadi." },
  late: { q: 'Mol sanoqdan oldin ketganmi yoki keyin?', v: 'ketgan', one: ['Sanoqdan oldin', 'Sanoqdan keyin'], how: "Oldin — sanalganda u omborda yo'q edi (mashinaga yuklangan): sanoqdagi farq tuzatiladi. Keyin — sanalganda omborda edi: sanoq to'g'ri, hech narsa o'zgarmaydi." },
  shelf: { q: "Avvalgi sanoqda ham omborda edimi?", v: 'qaytgan', one: ['Ha, omborda edi', "Yo'q, keyin qaytgan"], how: "Ha — o'sha sanoq uni qo'shib bo'lgan: «Hisobda» o'zgarmaydi. Yo'q — «Hisobda» shuncha ko'payadi." },
};
const sqT = o => [dFull(o.kun), o.vaqt].filter(Boolean).join(' '), sqS = (o, l) => new Set(l.map(x => x.kun.slice(0, 4))).size > 1 ? sqT(o) : [dFull(o.kun).slice(0, 5), o.vaqt].filter(Boolean).join(' ');   // several of them, all of one year: without the year
// the answers there may be: of one count — before it or after it; of several — a line of time, the first one on top
const sqOpts = (l, k) => l.length === 1 ? [['oldin', SQ[k].one[0]], ['keyin', SQ[k].one[1]]]
  : [['oldin', `${sqS(l[0], l)} dan oldin ${k === 'shelf' ? 'ham omborda edi' : SQ[k].v}`], ...l.slice(1).map((o, i) => [o.id, `${sqS(l[i], l)} va ${sqS(o, l)} orasida ${SQ[k].v}`]), ['keyin', `${sqS(lastOf(l), l)} dan keyin ${SQ[k].v}`]];
// the goods of a paper mostly came or went together: those of the same counts are asked about by one question, until each is wanted by itself
const sqGroups = (askL, ps, split) => [...qbBy(ps.filter(p => askL[p]?.length), p => split ? p : askL[p].map(o => o.id).join())].map(([, l]) => l);
const sqHtml = k => `<div class="over" id="sq" data-sq="${k}" hidden></div>`;
const sqOf = () => { const el = $('#sq', sbox); return el && (el.f = el.f || { k: el.dataset.sq, ask: {}, ans: {}, far: [], split: false, day: null }); };
// the goods that are in the paper now: only they are asked about (ps: the window itself names them)…
const sqOwn = f => f.ps || (f.k === 'shelf' ? cntBack() : $('#r_kind')?.value === 'return' ? [] : [...new Set($$('.it[data-p], .acr', sbox).filter(r => num($('.q, .mq, .ag, .shq', r)?.value) > 0).map(r => r.dataset.p))]);
// …and those the base has asked about though this window did not know that they are in it (far): what it asks is shown, always — without an answer nothing would ever be saved
const sqGoods = f => { const l = sqOwn(f); f.far = f.far.filter(p => !l.includes(p)); return [...l, ...f.far]; };
const sqList = f => f.day ? sqGoods(f).length ? [['*']] : [] : sqGroups(f.ask, sqGoods(f), f.split);
const sqAns = (f, l) => l.every(p => f.ans[p] && f.ans[p] === f.ans[l[0]]) ? f.ans[l[0]] : '';
function sqDraw() {
  const el = $('#sq', sbox), f = sqOf(); if (!f) return; const g = sqList(f), key = JSON.stringify([g, f.ans, f.day]);
  el.hidden = !g.length; if (el.key === key) return; el.key = key; const at = l => f.day ? [{ id: '', kun: f.day, vaqt: '' }] : f.ask[l[0]];
  el.innerHTML = `<b>Bu mol sanalgan: qoldiq ikki marta o'zgarmasligi uchun bitta savol</b>${g.map((l, n) => { const c = at(l), o = sqOpts(c, f.k), on = sqAns(f, l), t = f.day ? 'Bu mol' : l.map(p => `«${pShort(p)}»`).join(', ');
    return `<div class="fld"><span>${esc(t)} — ${c.length > 1 ? `${c.length} marta` : esc(sqT(c[0]))} sanalgan. <b>${SQ[f.k].q}</b></span>
      <div class="seg${c.length > 1 ? ' v' : ''}" data-kind="${esc(on)}" role="group" aria-label="${esc(`${t}: ${SQ[f.k].q}`)}">${o.map(([v, x]) => `<button type="button" data-a="sqPick" data-id="${n}|${esc(v)}" class="${v === on ? 'on' : ''}">${esc(x)}</button>`).join('')}</div></div>`; }).join('')}
    ${!f.split && g.some(l => l.length > 1) ? '<div class="tools" style="margin:0"><button class="btn sm" type="button" data-a="sqSplit">Har mahsulotga alohida</button></div>' : ''}<small class="mut">${SQ[f.k].how}</small>`;
}
// the paper is of another day now: the counts after it are others, and it is asked anew. A window puts it on its own field of the date (onchange), not in changing(): there a field has one handler, and
// that of a date is its hint (.daf)
const sqNew = () => { const f = sqOf(); if (f) { Object.assign(f, { ask: {}, ans: {}, far: [], split: false, day: null }); sqDraw(); } };
// what the base has said with its refusal (any window of this file, and those of the receipts, write-offs and exchanges)
const sqSays = e => { let d = null; try { d = JSON.parse(e.details); } catch (x) { } S.sqNow = d && typeof d === 'object' ? d : null;
  if (S.sqNow?.sanoq && typeof S.sqNow.sanoq === 'object' && !S.sqNow.sanoqlar) S.sqNow.sanoqlar = Object.fromEntries(Object.entries(S.sqNow.sanoq).map(([p, kun]) => [p, [{ id: '', kun, vaqt: '' }]]));   // (goods back from a car, a base before 0039: the last of its counts, by its day)
  return S.sqNow?.sanoqlar || S.sqNow?.sanoq ? 'Bu mol sanalgan: oynadagi savolga javob bering va yana bosing. Hech narsa saqlanmadi.' : ''; };
// refused: the question stands in the window now. false — it was refused for something else. (sanoq: a base before 0039 asks of the whole receipt by one word)
function sqTake() {
  const f = sqOf(), n = S.sqNow; if (!f || !n?.sanoqlar && !n?.sanoq) return false;
  const own = sqOwn(f); f.far = n.sanoqlar ? Object.keys(n.sanoqlar).filter(p => !own.includes(p)) : own.length ? [] : ['*'];
  if (n.sanoqlar) for (const [p, l] of Object.entries(n.sanoqlar)) { if (JSON.stringify(f.ask[p]) !== JSON.stringify(l)) { f.ask[p] = l; delete f.ans[p]; } }
  else if (f.day !== n.sanoq) { f.day = n.sanoq; delete f.ans['*']; }
  sqDraw(); $('#sq', sbox).scrollIntoView({ block: 'center' }); return true;
}
// what goes with the paper: {} — nothing is asked, null — not everything is answered yet (said)
function sqRead() {
  const f = sqOf(); if (!f) return {}; sqDraw(); const g = sqList(f), n = g.findIndex(l => l.some(p => !f.ans[p]));
  if (n >= 0) { const s = $$('#sq .seg', sbox)[n]; s.scrollIntoView({ block: 'center' }); s.firstElementChild.focus(); toast(`${f.day ? 'Bu mol' : g[n].map(p => `«${pShort(p)}»`).join(', ')}: ${SQ[f.k].q.toLowerCase().replace('?', '')} — belgilang`, 1); return null; }
  return !g.length ? {} : { sanoq: f.day ? f.ans['*'] : Object.fromEntries(g.flat().map(p => [p, f.ans[p]])) };
}

/* goods that go out by a paper: «more than there is in the stock», asked once and only of what the stock will really lose. What was gone before a count leaves the stock as it is: not a word of it. What was counted
   (at: the counts this paper is asked about, as the base looks) and has no answer yet the base asks about first, and saves nothing: this question waits for the answer. sure — it is known that the stock goes below nought:
   the list of the counts (the last 20) goes back to the day (since), or the answer is «after». stay: goods that leave the stock as it is without an answer. say(goods, in the stock, sure) — its words */
async function sqLess(items, sq, { at, since, stay = () => false, say }) {
  const ans = p => typeof sq.sanoq === 'object' ? sq.sanoq[p] : sq.sanoq, cnt = p => D.counts.some(c => at(c, p) && (c.stock_count_items || []).some(i => i.product_id === p));
  if (HAS.sq && items.some(i => !ans(i.product_id) && cnt(i.product_id))) return true;
  const has = p => { const s = D.stock.get(p); return cent(s ? s.in - s.out : 0); }, f = sqOf(), key = i => [i.product_id, i.qty, has(i.product_id)].join(), full = D.counts.length < 20 || D.counts.some(c => c.date < since);
  const l = items.filter(i => i.qty > has(i.product_id) && [undefined, 'keyin'].includes(ans(i.product_id)) && !stay(i.product_id)); if (l.every(i => f.less?.has(key(i)))) return true;
  if (!(await ask(say(l, has, l.every(i => ans(i.product_id) || full && !cnt(i.product_id)))))) return false; f.less = new Set(l.map(key)); return true;
}

/* ---------- a count: what is really in the warehouse; the difference corrects the stock ---------- */
const qOf = i => +i.qty + +(i.bonus || 0), lateFor = (counts, p, t) => counts.filter(c => new Date(c.created_at) > new Date(t) && (c.stock_count_items || []).some(i => i.product_id === p));
// the parts of a paper that were said to have been before a count (q: + came, − went), each with the count it has put right. A base before 0039 has none
async function cntFixed(tbl, id) {
  let fx; try { fx = await q(sb.from('count_fixes').select('*').eq('tbl', tbl).eq('doc_id', id)); } catch (e) { if (!noTbl(e)) throw e; return []; }
  const ids = [...new Set(fx.map(x => x.count_id))], cs = ids.length ? await q(sb.from('stock_counts').select(CS1).in('id', ids)) : [];
  return fx.map(x => ({ p: x.product_id, q: +x.qty, c: cs.find(c => c.id === x.count_id) })).filter(x => x.q && x.c);
}
const CS1 = 'id, seq, date, created_at, stock_count_items(*)', cntAt = c => `${dFull(c.date)} ${tkHm(c.created_at)} da sanalgan`, cntPT = l => qbTxt(qbTot(l.map(x => ({ product_id: x.p, qty: Math.abs(x.q) }))));
/* what deleting a paper does to the counts, in words, the way the base will do it (count_untie); '' — nothing, all of it goes back the way it came. its: its goods, + came, − went; rest(t): how it
   is said of the others (t: which). «Before a count»: the stock stays, that count is as if the paper had never been, and so is its case — if anything was missing there, or will be */
async function cntUndo(tbl, id, its, rest) {
  let fx; try { fx = HAS.sq === false ? [] : await cntFixed(tbl, id); } catch (e) { throw new Error("Bu yozuvning sanoqlarga ta'siri o'qilmadi, hech narsa o'chirilmadi: aloqani tekshirib, yana bosing."); }
  if (!fx.length) return ''; const left = [...qbTot(its)].map(([p, n]) => ({ p, q: cent(n - sum(fx.filter(x => x.p === p), x => x.q)) })).filter(x => x.q);
  const less = (l, c) => l.some(({ p }) => { const i = (c.stock_count_items || []).find(y => y.product_id === p), was = +i?.expected; return i?.known && +i.actual < Math.max(was, cent(was - sum(l.filter(x => x.p === p), x => x.q))); });
  return [...left.length ? [rest(cntPT(left))] : [], ...[...qbBy(fx, x => x.c.id).values()].map(l => `${cntPT(l)} — ${cntAt(l[0].c)}: ombor qoldig'i o'zgarmaydi, o'sha sanoqdagi farq${less(l, l[0].c) ? ' va uning «Farqlar»dagi yozuvi' : ''} tuzatiladi.`)].join(' ');
}
/* what calling an acceptance (a) off does to its goods, the way the base will do it (0039); good: [goods, how many]. c — the count that is put right, and the stock stays: the one they were said
   to be in when they were taken in, or the first one made while the acceptance stood; without c they go out of the stock. The counts are read anew: the list keeps the last ones only */
async function cntOff(a, good) {
  if (!HAS.sq || !good.length) return good.map(([p, n]) => ({ p, q: n }));
  const fx = (await cntFixed('ret_accepts', a.id)).filter(x => x.q > 0), cs = await q(sb.from('stock_counts').select(CS1).gt('created_at', a.created_at).order('seq'));
  return good.flatMap(([p, n]) => { const own = fx.filter(x => x.p === p), rest = cent(n - sum(own, x => x.q));
    return rest > 0 ? [...own, { p, q: rest, c: cs.find(c => (c.stock_count_items || []).some(i => i.product_id === p)) }] : own; });
}
// the orders given to drivers: their goods are in the car already, or still on the shelf; the count asks (finding 6). t: when they left; car: what of the order its own driver had in
// the car before (0037), since when it is missing there, and when it had left the warehouse. What another driver has of it stays in his car.
// An exchange that waits (st: 'new') moves the stock only when it is over: given to a driver, its goods may be in the car by now, though they are «in the stock»
const cntPlaces = () => [...D.orders.filter(o => !o.archive && (o.status === 'onway' || (o.status === 'confirmed' && o.driver_id))).map(o => { const drv = M.staff.get(o.driver_id)?.role === 'driver' ? o.driver_id : null;
  return { id: o.id, st: o.status, no: o.no, shop: o.client_id, who: o.driver_id, t: o.out_at || o.created_at, its: itemsOf(o).map(i => [i.product_id, qOf(i)]).filter(x => x[1] > 0), car: D.short.filter(x => x.order_id === o.id && (x.staff_id || null) === drv).map(x => [x.product_id, +x.qty, x.since, x.out_at || x.since]) }; }),
  ...(HAS.sq ? D.rets.filter(r => r.status === 'new' && r.kind === 'exchange' && r.driver_id).map(r => ({ id: r.id, st: 'new', no: r.no, shop: r.client_id, who: r.driver_id, t: r.created_at, its: (r.return_items || []).map(i => [i.product_id, +i.qty]).filter(x => x[1] > 0), car: [] })) : [])];
/* how the stock differs from what the lists say, by where the goods are (v: { order: 'van' | 'shelf' }): one loaded but still «confirmed» is out (an exchange too), one «on its way» but on the shelf
   is in — unless a count since then has found it there already (ans). What was in the car before: on the shelf it has come back; loaded, it is a part of the order again, and it did
   not leave the warehouse for that (unless it was counted since: it may have been back).
   Two different times, as in the base: on the shelf, a count may have found it since it left (short_in: out_at); loaded, only since it was called off (short_take: since) */
function cntAdj(places, v, ans, counts) {
  const adj = new Map(), add = (p, n) => { if (n) adj.set(p, cent((adj.get(p) || 0) + n)); }, had = p => ans[p] && ans[p] !== 'keyin', seq = id => +(counts.find(c => c.id === id)?.seq ?? Infinity);
  for (const o of places) {
    if (v[o.id] === 'van' && o.st !== 'onway') {
      for (const [p, n] of o.its) add(p, -n);
      for (const [p, n] of qbTot(o.car.filter(([p, , t]) => !lateFor(counts, p, t).length).map(([p, n]) => ({ product_id: p, qty: n })))) add(p, Math.min(n, sum(o.its.filter(i => i[0] === p), i => i[1])));
    } else if (v[o.id] === 'shelf') {
      if (o.st === 'onway') for (const [p, n] of o.its) if (!(had(p) && lateFor(counts, p, o.t).some(c => ans[p] === 'oldin' || +c.seq >= seq(ans[p])))) add(p, n);
      for (const [p, n, , t] of o.car) if (!(had(p) && lateFor(counts, p, t).length)) add(p, n);
    }
  }
  return adj;
}
// the goods that have come back to the shelf by the answers of the window: the question about an earlier count is about them only
const cntBack = () => { const v = cntV(); return [...new Set(S.cn.pl.filter(o => v[o.id] === 'shelf').flatMap(o => [...(o.st === 'onway' ? o.its : []), ...o.car].map(x => x[0])))]; };
const cntV = () => Object.fromEntries(cntAsked().map(x => [x.dataset.o, x.value]));
// what the window shows is kept as it was read when it was opened: seen goes with the count, and the base refuses one that is old
const cntSeen = () => ({ pl: cntPlaces(), cs: D.counts, h0: new Map([...D.stock.keys()].map(p => [p, cntH0(p)])) });
const cntH0 = p => { const s = D.stock.get(p); return cent(s ? s.in - s.out : 0); };
const cntWhereHtml = v => S.cn.pl.length ? `<span id="c_plT"></span><div class="items">${S.cn.pl.map(o => `<div class="it np"><div class="it-n"><b>${o.st === 'new' ? 'Almashtirish ' : ''}${esc(o.no)} · ${esc(cName(o.shop))}</b><small>${esc(sName(o.who))} · ${esc(o.its.map(([p, n]) => `${pShort(p)} ${fmq(n)}`).join(', '))}</small></div><select class="cnt_o" data-o="${esc(o.id)}" data-st="${esc(o.st)}" aria-label="Qayerda">${opts([['', '— tanlang —'], ['shelf', 'Omborda'], ['van', 'Mashinada']], v[o.id] || '')}</select></div>`).join('')}</div>` : '';
// an exchange is asked about once some of its goods are counted: of the others its answer would mean nothing
function cntWhereShow() {
  const l = $$('.cnt_o', sbox), p = new Set(cntRead().map(i => i.product_id)), its = new Map(S.cn.pl.map(o => [o.id, o.its]));
  for (const x of l) if (x.dataset.st === 'new') x.closest('.it').hidden = !its.get(x.dataset.o)?.some(i => p.has(i[0]));
  const on = cntAsked(), of = n => on.some(x => (x.dataset.st === 'new') === n); $('#c_pl').hidden = !on.length; const t = $('#c_plT'); if (t) t.textContent = `Dostavshiklarga berilgan ${[of(false) && 'buyurtmalar', of(true) && 'almashtirishlar'].filter(Boolean).join(' va ')}: mollari qayerda?`;
}
const cntAsked = () => $$('.cnt_o', sbox).filter(x => !x.closest('.it').hidden);
// why there is less, or more: each has its own list. One paper has one reason of each
const cntWhy = (k, t, l) => `<div class="over" id="c_${k}" hidden><b class="${k === 'less' ? 'red' : ''}" id="c_${k}T" role="status"></b>
    <label class="fld"><span>${t}</span><select id="c_${k}K">${opts(rsn(l).map(x => [x, x]), '', 'Sababni tanlang')}</select></label>
    <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><input id="c_${k}W" maxlength="300" autocomplete="off"></label></div>`;
const CNTL = ['counts', 'rpend', 'rets', 'orders', 'stock'];
function cntSheet() {
  // up to date only: how many there should be, what is in the cars and what has to have a reason are told by these, and the difference corrects the stock
  if (!ready(cntSheet, [...CNTL, ...(HAS.short === false ? [] : ['short'])], ['reasons'], null, ['costs'])) return;
  const none = !D.counts.length, first = none && ![...D.stock.values()].some(s => s.in), car = HAS.qb ? D.rpend || [] : [];
  const exo = HAS.sq ? [] : (D.rets || []).filter(r => r.status === 'new' && r.kind === 'exchange' && r.driver_id);   // (0039 asks where they are)
  S.cn = { ...cntSeen(), far: null };
  openSheet(`${shHead('Sanoq (inventarizatsiya)')}<div class="sh-b">
    <p class="mut" style="margin:0;font-size:13px">Ombordagi mollarni sanab, haqiqatda bor sonini yozing; sanalmagan mahsulotni bo'sh qoldiring. Farqi ombor qoldig'ini tuzatadi, kamomad tannarxda zarar bo'lib foydadan ayriladi. Yo'ldagi (dostavshikdagi) mollar hisobga kirmaydi${HAS.qb ? ", mashinalardagi qaytgan mollar ham: ular qabulda omborga kiradi" : ''}.</p>
    <div class="items">${D.products.filter(p => p.active || cntH0(p.id)).map(p => { const h = cntH0(p.id);
      return `<div class="it np" data-p="${esc(p.id)}"><div class="it-n"><b>${esc(p.name)}</b><small>Hisobda: <span class="hh">${fmq(h)}</span> ${esc(p.unit || 'dona')} <span class="cd"></span></small><small class="cw warn" role="status"></small></div><input class="cq" inputmode="decimal" autocomplete="off" aria-label="Haqiqatda" placeholder="—" data-h="${h}" style="width:96px;text-align:right;justify-self:end"></div>`; }).join('')}</div>
    ${car.length ? `<p class="note" style="margin:0">Hali qabul qilinmagan qaytgan mollar bor: ${esc(qbTxt(qbTot(car)))}. Omborga tushirilgan bo'lsa ham ularni sanamang (yoki avval «Qaytgan mollarni qabul qilish»da qabul qiling): aks holda qabulda ikkinchi marta qo'shiladi.</p>` : ''}
    ${D.short.length ? `<p class="note" id="cnt_short" style="margin:0">Buyurtmadan qolgan ${esc(qbTxt(qbTot(D.short)))} hali mashinada hisoblanadi: sanoqqa qo'shmang. Omborga tushirilgan bo'lsa, avval «Omborga qaytdi» bilan qabul qiling, keyin sanang.</p>` : ''}
    ${HAS.qb ? `<p class="mut" style="margin:0;font-size:13px">Brak omboridagi mollarni sanamang: ular sotuv omboriga kirmaydi.</p>` : ''}
    ${exo.length ? `<p class="note" style="margin:0">Almashtirish uchun berilgan ${exo.length} ta hujjat bor (${exo.map(r => esc(r.no)).join(', ')}). Ularning mollari mashinaga yuklangan bo'lsa ham, omborda deb qo'shib sanang: almashtirish yakunlanganda ombordan chiqadi.</p>` : ''}
    <div class="fld" id="c_pl">${cntWhereHtml({})}</div>${sqHtml('shelf')}
    ${none ? `<label class="chk"><input type="checkbox" id="c_open"${first ? ' checked' : ''}> Boshlang'ich qoldiq: ombor ilovada birinchi marta kiritilmoqda (zarar ham, foyda ham hisoblanmaydi)</label>` : ''}
    ${HAS.sq ? cntWhy('less', 'Nega kam (majburiy)', 'count_less') + cntWhy('more', "Nega ko'p (majburiy)", 'count_more') : ''}
    <label class="fld"><span>Izoh</span><input id="c_note" maxlength="300"></label><p class="red" id="c_err" role="status" style="margin:0" hidden></p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cntSave">Saqlash</button></div>`);
  cntShow();
}
const cntErr = t => { const e = $('#c_err'); if (e) { e.textContent = t; e.hidden = !t; } };
// what is counted so far: the goods, how many there are, how many there should be
const cntRead = () => $$('.cq', sbox).filter(i => i.value.trim()).map(i => ({ i, product_id: i.closest('.it').dataset.p, actual: qn(i.value), h: +i.dataset.h })), cntDif = i => cent(i.actual - i.h);
// goods that were received or counted before have to have a reason. (The base decides: goods it asks about that this window did not know of — S.cn.far)
const cntKnown = p => D.stock.get(p)?.in > 0 || D.counts.some(c => (c.stock_count_items || []).some(i => i.product_id === p)) || !!S.cn.far?.includes(p);
const cntFar = () => { const l = $('#c_open')?.checked ? [] : cntRead().filter(i => i.actual >= 0 && cntKnown(i.product_id)); return { less: l.filter(i => cntDif(i) < 0), more: l.filter(i => cntDif(i) > 0) }; };
const cntT = l => l.map(i => `${pShort(i.product_id)} ${cntDif(i) > 0 ? '+' : '−'}${fmq(Math.abs(cntDif(i)))}`).join(', ');
// the whole window after any change of it: how many there should be, the difference of each, and why
function cntShow() {
  cntWhereShow(); const f = S.cn, adj = cntAdj(f.pl, cntV(), sqOf()?.ans || {}, f.cs);
  for (const i of $$('.cq', sbox)) {
    const r = i.closest('.it'), h = cent((f.h0.get(r.dataset.p) || 0) + (adj.get(r.dataset.p) || 0)), el = $('.cd', r), v = i.value.trim(), d = v ? cent(qn(v) - h) : 0;
    i.dataset.h = h; $('.hh', r).textContent = fmq(h); el.className = 'cd ' + (d < 0 ? 'red' : d > 0 ? 'grn' : '');
    el.textContent = !v || !Number.isFinite(d) ? '' : !d ? "· farq yo'q" : `· ${d > 0 ? '+' : '−'}${fmq(Math.abs(d))}`;
  }
  sqDraw(); if (!HAS.sq) return; const { less, more } = cntFar(), v = sum(less, i => -cntDif(i) * (D.costs.get(i.product_id) || 0));
  $('#c_less').hidden = !less.length; $('#c_more').hidden = !more.length;
  $('#c_lessT').textContent = less.length ? `Kam chiqdi: ${cntT(less)}. «Farqlar»ga yoziladi (${v ? `tannarxda ${fm(v)} so'm` : "tannarx yo'q"}), hech kim nomiga emas: rahbar hal qiladi.` : '';
  $('#c_moreT').textContent = more.length ? `Ko'p chiqdi: ${cntT(more)}.` : '';
}
// something has changed while it was counted: the lists are read anew, what is typed and said stays, and the goods whose number is another now are named. false — they have not come
async function cntAgain(f) {
  const was = new Map($$('.cq', sbox).map(i => [i.closest('.it').dataset.p, +i.dataset.h])), no = await readIn([...CNTL, ...(HAS.short === false ? [] : ['short'])]);
  if (S.cn !== f || !$('#c_pl')) return true; if (no.length) return false; const v = Object.fromEntries($$('.cnt_o', sbox).map(x => [x.dataset.o, x.value])), st = new Map(f.pl.map(o => [o.id, o.st])); Object.assign(f, cntSeen());
  $('#c_pl').innerHTML = cntWhereHtml(Object.fromEntries(f.pl.filter(o => st.get(o.id) === o.st).map(o => [o.id, v[o.id]]))); cntShow();
  for (const i of $$('.cq', sbox)) { const r = i.closest('.it'), a = was.get(r.dataset.p), h = +i.dataset.h; $('.cw', r).textContent = i.value.trim() && a !== h ? `Hisobda o'zgardi: ${fmq(a)} → ${fmq(h)}. Qayta sanang` : ''; }
  return true;
}
const CNTOLD = /Sanoq paytida qoldiq o'zgardi|Buyurtma holati o'zgargan|Dostavshiklarga berilgan buyurtmalar bor|Almashtirish holati o'zgargan|Dostavshiklarga berilgan almashtirishlar bor/, cntOldT = (t, e) => /lmashtirish/.test(e) ? t.replace('qoldiq yoki buyurtmalar', 'dostavshiklarga berilgan almashtirishlar') : t;
async function cntSave(btn) {
  const f = S.cn, where = {}, wseen = {}; cntErr('');
  for (const x of cntAsked()) { where[x.dataset.o] = x.value; wseen[x.dataset.o] = x.dataset.st; }
  if (!qtyOk('.cq')) return; const items = cntRead(), neg = items.find(i => !(i.actual >= 0)); if (neg) { neg.i.focus(); return toast(`«${pShort(neg.product_id)}»: miqdor manfiy bo'lmasin`, 1); }
  const un = cntAsked().find(x => !x.value); if (un) { un.focus(); return toast(`Har bir ${un.dataset.st === 'new' ? 'almashtirish' : 'buyurtma'} uchun mollari qayerdaligini tanlang: omborda yoki mashinada`, 1); }
  if (!items.length) return toast('Kamida bitta mahsulotni sanab yozing', 1);
  const sq = sqRead(); if (!sq) return; const opening = !!$('#c_open')?.checked, ds = items.filter(cntDif), { less, more } = HAS.sq ? cntFar() : { less: [], more: [] }, why = {};
  for (const [k, l, t] of [['less', less, 'Kam'], ['more', more, "Ko'p"]]) if (l.length) {
    const s = $(`#c_${k}K`), w = $(`#c_${k}W`), x = w.value.trim(); if (!s.value) { s.focus(); return toast(`${t} chiqqan mollar bor: sababini ro'yxatdan tanlang`, 1); }
    if (!rsnOk(s.value, x, w)) return; why[k + '_kind'] = s.value; why[k + '_why'] = x || null;
  }
  if (!(await ask(ds.length ? `Farq: ${cntT(ds)}. Ombor qoldig'i ${opening ? "boshlang'ich qoldiq sifatida " : ''}shunga tuzatilsinmi?${less.length ? " Kami «Farqlar»ga yoziladi." : ''}` : "Farq yo'q: hammasi hisobdagidek. Sanoq yozilsinmi?"))) return;
  await busy(btn, async () => {
    S.sqNow = null;
    try {
      return await write('count', { p: { note: $('#c_note').value.trim(), opening, where, wseen, items: items.map(i => ({ product_id: i.product_id, actual: i.actual, seen: i.h })), ...why, ...sq } },
        async () => { closeSheet(); toast(`Sanoq saqlandi${less.length ? ". Kam chiqqani «Farqlar»ga yozildi" : ''}`); await saved(...CNTW); render(); });
    } catch (e) {
      const n = S.sqNow; let t = e.message; if (S.cn !== f || !$('#c_pl')) throw e;
      if (n?.farq) { f.far = [...(f.far || []), ...(n.farq.kam || []), ...(n.farq.kop || [])]; cntShow(); $('#c_less:not([hidden]) select, #c_more:not([hidden]) select', sbox)?.focus(); }
      // (it asks of goods that are in no order here: an order was changed meanwhile. The question stands already, and the lists are read anew)
      else { const asked = sqTake(); if ((asked ? sqOf().far.length : n?.old) && !(await cntAgain(f)) && !asked) t = "Siz sanagan paytda qoldiq yoki buyurtmalar o'zgardi, yangi sonlarni esa o'qib bo'lmadi: aloqa qaytgach yana bosing. Hech narsa saqlanmadi."; }
      if (S.cn === f && $('#c_pl')) cntErr(t); throw t === e.message ? e : new Error(t);
    }
  });
}
// the refusals of a count in the words of its window: nothing has to be closed, what is typed stays
const cntSays = e => { const t = sqSays(e); if (t) return t; if (S.sqNow?.farq) return "Sanoqda farq bor: sababini ro'yxatdan tanlang va yana bosing. Hech narsa saqlanmadi.";
  if (CNTOLD.test(e.message || '')) { S.sqNow = { old: 1 }; return cntOldT("Siz sanagan paytda qoldiq yoki buyurtmalar o'zgardi: yangi sonlar ko'rsatildi. Farqni tekshirib, yana bosing. Hech narsa saqlanmadi.", e.message); } return ''; };

/* ---------- an exchange finished by a driver after a count ----------
   He was not at the count, so he is not asked: the office is, on the page of the stock, until it answers or the goods are counted once more */
const lateT = r => `${r.no}, ${cName(r.client_id)}`, lateGoods = r => qbTxt(qbTot(r.its));
const lateDays = r => [...new Map(Object.values(r.ask).flat().map(c => [c.id, sqT(c)])).values()].join(', ');
const lateWhat = r => `${r.driver_id ? sName(r.driver_id) : 'Dostavshik'} do'konga berdi: ${lateGoods(r)} (${tm(r.done_at)}). Undan oldin ombor sanalgan (${lateDays(r)}), mol o'shanda qayerda ekani so'ralmagan.`;
const lateHtml = () => D.late.length ? `<section class="over" id="late" style="margin:0 0 16px"><b>Javob kutilmoqda: ${D.late.length} ta almashtirish. Mol sanoqdan oldin ketganmi yoki keyin?</b><div class="items">${D.late.map(r => `<div class="it np"><div class="it-n"><b>${esc(r.no)} · ${esc(cName(r.client_id))}</b><small>${esc(lateWhat(r))}</small></div><button class="btn sm pri" data-a="lateAsk" data-id="${esc(r.id)}">Javob berish</button></div>`).join('')}</div>
  <small class="mut">Javob berilmasa, o'sha sanoqdagi farq noto'g'ri bo'lib qoladi. Shu mollar qayta sanalsa, savol o'zi yo'qoladi.</small></section>` : '';
function lateSheet(id) {
  if (!ready(() => lateSheet(id), ['late'])) return; const r = D.late.find(x => x.id === id); if (!r) { render(); return toast("Bu savolga javob berilgan yoki mollar qayta sanalgan: boshqa hech narsa kerak emas"); }
  S.lt = r; openSheet(`${shHead(`Almashtirish ${r.no}`)}<div class="sh-b"><p style="margin:0"><b>${esc(cName(r.client_id))}</b></p><p style="margin:0">${esc(lateWhat(r))}</p>${sqHtml('late')}<p class="red" id="lt_err" role="status" style="margin:0" hidden></p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="lateSave" data-id="${esc(id)}">Saqlash</button></div>`);
  Object.assign(sqOf(), { ps: r.its.map(x => x.product_id), ask: { ...r.ask } }); sqDraw();
}
async function lateSave(id, btn) {
  const f = S.lt, err = t => { const e = $('#lt_err'); if (e) { e.textContent = t; e.hidden = !t; } }; err(''); const sq = sqRead(); if (!sq) return;
  await busy(btn, async () => {
    S.sqNow = null;
    const { ask } = sqOf(), first = Object.fromEntries(Object.keys(sq.sanoq).map(p => [p, ask[p][0].id]));   // (as it was asked in the end)
    try { return await write('latesay', { id, c: f.client_id, p: { ...sq, first, ask: { ...ask } }, ok: Object.values(sq.sanoq).every(v => v === 'keyin') ? "Javob yozildi: sanoq to'g'ri, qoldiq o'zgarmadi" : "Javob yozildi: sanoqdagi farq tuzatildi" }); }
    catch (e) {
      if (S.lt !== f || !$('#lt_err') || sqTake()) { err(e.message); throw e; }
      if (!(await readIn(['late'])).length && !D.late.some(x => x.id === id) && S.lt === f && $('#lt_err')) { closeSheet(); render(); throw new Error("Bu savolga boshqa xodim javob bergan yoki mollar qayta sanalgan: boshqa hech narsa kerak emas."); }
      err(e.message); throw e;
    }
  });
}

/* ---------- a count that is written: as it was counted, what of it was put right by papers written later, and why ---------- */
const CSEL = '*, stock_count_items(*), count_fixes(*), count_waits(*)', FIXT = { ret_accepts: ['Qaytgan mollar qabuli', 'Qabul bekor qilindi'], receipts: ['Kirim', 'Kirim qaytarildi / tuzatildi'], write_offs: ['Hisobdan chiqarish', 'Hisobdan chiqarish'], returns: ['Almashtirish', 'Almashtirish'], orders: ['Buyurtma omborda qolgan', 'Buyurtma'] };
const cntF = i => +(i.first_expected ?? i.expected), cntIss = id => issDoc('sanoq', id);
const fixNo = x => x.tbl === 'orders' ? D.orders.find(o => o.id === x.doc_id)?.no : x.tbl === 'returns' ? D.rets.find(r => r.id === x.doc_id)?.no : x.tbl === 'ret_accepts' ? D.racc.find(a => a.id === x.doc_id)?.no : '';
// the row of the list, in words: what was missing or too much, and why. The stock the program began with (opening) is no difference, whatever papers have put it right since:
// only how much was counted
const cntHow = c => (c.stock_count_items || []).map(x => `<span style="white-space:nowrap">${esc(`${pShort(x.product_id)}: ${fmq(x.actual)}`)}</span>`).join(', ');
const cntLine = c => { if (c.opening) return cntHow(c) + (c.note ? `<br><small class="mut">${esc(c.note)}</small>` : ''); const l = (c.stock_count_items || []).filter(x => cent(x.actual - x.expected)), i = cntIss(c.id), up = c.up_kind ? `Ko'p: ${c.up_kind}${c.up_why ? ' — ' + c.up_why : ''}` : '', dn = i && issRk(i) ? `Kam: ${issRk(i)}${i.reason ? ' — ' + i.reason : ''}` : '';
  return `${l.length ? l.map(x => `<span style="white-space:nowrap">${esc(`${pShort(x.product_id)}: ${fmq(x.expected)} → ${fmq(x.actual)}`)}</span>`).join(', ') : '<span class="mut">farq yo\'q</span>'}${[dn, up, c.note, c.count_fixes?.length ? `Keyin yozilgan hujjatlar tuzatgan: ${c.count_fixes.length} ta` : ''].filter(Boolean).map(t => `<br><small class="mut">${esc(t)}</small>`).join('')}`; };
const cntList = () => `<section class="sec"><h2>Sanoqlar</h2>${D.counts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Farq (hisob → haqiqat)</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
  ${D.counts.map((c, i) => `<tr class="click" data-a="cntOpen" data-id="${esc(c.id)}" title="Ochish"><td>${dFull(c.date)}${c.opening ? `<br><span class="bdg">Boshlang'ich qoldiq</span>` : ''}</td><td>${cntLine(c)}</td>
    <td class="n">${c.opening ? '—' : `<b class="${+c.diff < -0.5 ? 'red' : ''}">${fm(c.diff)}</b>`}</td><td>${c.created_by ? esc(sName(c.created_by)) : '—'}</td><td>${i ? '' : cntIss(c.id) && !isRahbar() ? '<small class="mut">«Farqlar»da</small>' : delBtn('cntDel', c.id)}</td></tr>`).join('')}</tbody></table>
  <p class="mut" style="font-size:13px">Qatorni bosing — tafsiloti. Faqat oxirgi sanoqni o'chirish mumkin: keyingi sanoq undan keyingi qoldiqdan olingan.</p>` : '<p class="empty">Sanoq qilinmagan</p>'}</section>`;
async function cntOpen(id) {
  if (!ready(() => cntOpen(id), [], [], null, ['counts', 'iss', 'orders', 'rets', 'racc', 'reasons'])) return; const need = S.next;
  // an old one is not in the list of the phone: it is read by itself
  const c = D.counts.find(x => x.id === id) || await q(sb.from('stock_counts').select(HAS.sq ? CSEL : '*, stock_count_items(*)').eq('id', id).maybeSingle()); if (!c) return toast("Sanoq topilmadi: o'chirilgan", 1);
  const s = [...(c.stock_count_items || [])].sort((a, b) => D.products.findIndex(p => p.id === a.product_id) - D.products.findIndex(p => p.id === b.product_id)), fx = [...(c.count_fixes || [])].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const dif = x => cent(x.actual - x.expected), dif0 = x => cent(x.actual - cntF(x)), l = c.opening ? [] : s.filter(x => dif(x) || dif0(x) || fx.some(y => y.product_id === x.product_id)), rest = s.filter(x => !l.includes(x)), ch = s.some(x => cntF(x) !== +x.expected), i = cntIss(id), van = (c.count_waits || []).filter(x => x.van && !x.late);
  const sg = n => n ? `<b class="${n < 0 ? 'red' : 'grn'}">${n > 0 ? '+' : '−'}${fmq(Math.abs(n))}</b>` : '—', d0 = +(c.first_diff ?? c.diff);
  S.next = need; openSheet(`${shHead(`Sanoq ${dFull(c.date)}`)}<div class="sh-b"><p style="margin:0">${tm(c.created_at)} · sanadi: ${c.created_by ? esc(sName(c.created_by)) : '—'}${c.opening ? ` · <span class="bdg">Boshlang'ich qoldiq</span>` : ''}</p>
    ${c.opening ? `<table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Sanaldi</th></tr></thead><tbody>${s.map(x => `<tr><td><b>${esc(M.products.get(x.product_id)?.name || '—')}</b></td><td class="n">${fmq(x.actual)}</td></tr>`).join('')}</tbody></table>` : l.length ? `<table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Hisobda edi</th><th class="n">Sanaldi</th><th class="n">Farq</th>${ch ? '<th class="n">Tuzatilgan hisob</th><th class="n">Hozirgi farq</th>' : ''}</tr></thead><tbody>
      ${l.map(x => `<tr><td><b>${esc(M.products.get(x.product_id)?.name || '—')}</b></td><td class="n">${fmq(cntF(x))}</td><td class="n">${fmq(x.actual)}</td><td class="n">${sg(dif0(x))}</td>${ch ? `<td class="n">${cntF(x) === +x.expected ? '—' : fmq(x.expected)}</td><td class="n">${sg(dif(x))}</td>` : ''}</tr>`).join('')}</tbody></table>` : '<p class="grn" style="margin:0"><b>Farq yo\'q: hammasi hisobdagidek</b></p>'}
    ${van.length && !c.opening ? `<p class="mut" style="margin:0;font-size:13px">Almashtirish uchun mashinaga yuklangan mollar hisobdan ayirib sanalgan: ${esc(qbTxt(qbTot(van)))}</p>` : ''}
    ${rest.length && !c.opening ? `<p class="mut" style="margin:0;font-size:13px">Farqsiz: ${esc(rest.map(x => `${pShort(x.product_id)} — ${fmq(x.actual)}`).join(', '))}</p>` : ''}
    ${l.length ? `<p class="sumline" style="margin:0"><span>Farq tannarxda: <b class="${d0 < 0 ? 'red' : ''}">${fm(d0)}</b> so'm</span>${ch ? `<span>Hozir: <b class="${+c.diff < 0 ? 'red' : ''}">${fm(c.diff)}</b> so'm</span>` : ''}</p>` : ''}
    ${i ? `<p class="note" style="margin:0">Nega kam: <b>${esc(issRk(i) || 'sababi yozilmagan')}</b>${i.reason ? ' — ' + esc(i.reason) : ''}</p><div class="tools" style="margin:0"><button class="btn sm" data-a="isOpen" data-id="${esc(i.id)}">Farqni ochish (${esc(IST[i.status][1])})</button></div>` : ''}
    ${c.up_kind ? `<p class="note" style="margin:0">Nega ko'p: <b>${esc(c.up_kind)}</b>${c.up_why ? ' — ' + esc(c.up_why) : ''}</p>` : ''}${c.note ? `<p style="margin:0">Izoh: ${esc(c.note)}</p>` : ''}
    ${fx.length ? `<h3 style="margin:6px 0 0">Keyin yozilgan hujjatlar</h3><p class="mut" style="margin:0;font-size:13px">Sanoqdan oldingi mol, hujjati esa sanoqdan keyin yozilgan: hisob shularga qarab tuzatilgan, ombor qoldig'i o'zgarmagan.</p>
      <table class="stack"><thead><tr><th>Hujjat</th><th>Mahsulot</th><th class="n">Hisobga</th><th>Kim, qachon</th></tr></thead><tbody>${fx.map(x => `<tr><td>${FIXT[x.tbl]?.[+x.qty < 0 ? 1 : 0] || 'Hujjat'}${fixNo(x) ? ' ' + esc(fixNo(x)) : ''}${x.doc_date ? `<br><small class="mut">${dFull(x.doc_date)}</small>` : ''}</td><td>${esc(pShort(x.product_id))}</td><td class="n"><b>${+x.qty > 0 ? '+' : '−'}${fmq(Math.abs(x.qty))}</b></td><td>${x.created_by ? esc(sName(x.created_by)) : '—'}<br><small class="mut">${tm(x.created_at)}</small></td></tr>`).join('')}</tbody></table>` : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button></div>`);
}

/* ---------- its own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const CNTW = ['counts', 'stock', 'iss', 'rep', 'pnl', 'late'];
const cntL = x => { const l = x.items || x.stock_count_items || []; return [JSON.stringify(l.map(i => [i.product_id, +i.actual]).sort()), l.map(i => `${pShort(i.product_id)} — ${fmq(i.actual)}`).join(', ')]; };
// the reasons are kept by the base: the surplus's in the row, the shortage's in its case. (loose: typed anew after it had been written, the same count has no difference any more
// and asks for no reason — it is the same one all the same)
const cntWhyS = (k, t) => k ? [JSON.stringify([k, t || null]), k + (t ? ' — ' + t : '')] : undefined;
const cntLook = async id => { const r = await sb.from('stock_counts').select('*, stock_count_items(*)').eq('id', id).maybeSingle(); if (r.error || !r.data) return r;
  const i = await sb.from('cash_issues').select('reason_kind, reason').eq('tur', 'sanoq').eq('doc_id', id).maybeSingle(); return i.error ? i : { data: { ...r.data, less_kind: i.data?.reason_kind, less_why: i.data?.reason }, error: null }; };
// what a driver has given to a shop for its spoiled goods after a count that nobody had asked about them: the office says where they were then. The base keeps which count its answer has
// put right (none: they went after all of them), and that is what is compared: «between two counts» and «after them all» are not the same. (first: the count it is about, ask: the counts it is
// asked of; w, fx: what the base has. Of a paper with several goods only those that were asked about now: another may have been answered before, or counted once more)
const lateIs = (x, p) => x.w.filter(i => i.van != null && (!p?.first || p.first[i.product_id] === i.count_id));
const lateSaid = (x, p) => {
  const l = (x.w ? lateIs(x, p).map(i => [i.product_id, x.fx.find(f => f.product_id === i.product_id)?.count_id || 'keyin']) : Object.entries(x.sanoq).map(([k, a]) => [k, a === 'oldin' ? x.first[k] : a])).sort();
  return [JSON.stringify(l), l.map(([k, a]) => { const o = p?.ask?.[k] || [], t = o.length && sqOpts(o, 'late').find(y => y[0] === (a === o[0].id ? 'oldin' : a))?.[1];
    return `${pShort(k)} — ${t ? t[0].toLowerCase() + t.slice(1) : a === 'keyin' ? 'sanoqdan keyin' : 'sanoqdan oldin'}`; }).join(', ')];
};
writes({
  count: { t: 'Sanoq', rpc: 'save_stock_count', tbl: 'stock_counts', look: cntLook, lists: CNTW, txt: x => cntL(x)[1], loose: ['Nega kam', "Nega ko'p"],
    see: x => ({ Sanaldi: cntL(x), "Boshlang'ich": x.opening ? 'ha' : "yo'q", Izoh: x.note || '', 'Nega kam': cntWhyS(x.less_kind, x.less_why), "Nega ko'p": cntWhyS(x.more_kind || x.up_kind, x.more_why || x.up_why) }),
    blind: [`buyurtmalarning mollari qayerda, ${SQB}`, p => p.sanoq ? [p.where, p.sanoq] : p.where], says: cntSays, open: id => cntOpen(id), fix: "Sanoqlar ro'yxatida uni bekor qilib, qaytadan sanang." },
  latesay: { step: 1, t: 'Almashtirish savoliga javob', rpc: 'count_say', arg: w => ({ p: { id: w.id, sanoq: w.p.sanoq } }), lists: [...CNTW, 'late'], of: [() => D.late, lateT], says: e => sqSays(e), see: (x, p) => ({ Javob: lateSaid(x, p) }),
    look: async id => { const [w, f] = await Promise.all([sb.from('count_waits').select('*').eq('return_id', id).eq('late', true), sb.from('count_fixes').select('*').eq('tbl', 'returns').eq('doc_id', id)]);
      return w.error ? w : f.error ? f : { data: w.data.length ? { id, w: w.data, fx: f.data } : null, error: null }; },
    act: (x, p) => p?.first ? Object.keys(p.sanoq).every(k => lateIs(x, p).some(i => i.product_id === k)) : lateIs(x).length > 0,
    at: x => lastOf(lateIs(x).map(i => i.created_at).sort()), who: x => lastOf(lateIs(x).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))))?.created_by },
  countdel: { step: 1, gone: 1, doc: 1, t: 'Sanoqni bekor qilish', tbl: 'stock_counts', lists: CNTW, of: [() => D.counts, x => dFull(x.date)] },
});
buttons({
  sqPick: id => { const f = sqOf(), [n, v] = id.split('|'); for (const e of $$('.sh-b > .red[role="status"]', sbox)) { e.textContent = ''; e.hidden = true; }   // (what was refused was another answer)
    for (const p of sqList(f)[+n] || []) f.ans[p] = v; if (f.k === 'shelf') cntShow(); else sqDraw(); },
  sqSplit: () => { sqOf().split = true; sqDraw(); },
  cntNew: () => cntSheet(),
  lateAsk: id => lateSheet(id),
  lateSave: (id, b) => lateSave(id, b),
  cntSave: (id, b) => cntSave(b),
  cntOpen: id => cntOpen(id),
  cntDel: (id, b) => busy(b, async () => { if ((await freshen('counts', 'iss')).length) throw new Error("Sanoqlar yuklanmadi, hech narsa bekor qilinmadi: birozdan keyin yana bosing.");
    const c = D.counts.find(x => x.id === id); if (!c) { render(); return toast("Bu sanoq endi yo'q: allaqachon bekor qilingan"); } const i = cntIss(id), v = i ? Math.abs(issRaw(i)) : 0;
    // what the count was told of an exchange that is over by now goes with it: an earlier count may have missed its goods, then the office is asked again (count_late)
    const ws = [...new Set((c.count_waits || []).map(x => x.return_id))], old = ws.length ? await q(sb.from('returns').select('id, no').in('id', ws).eq('status', 'done').order('no')) : [];
    const why = await ask(`${dFull(c.date)} sanog'i bekor qilinsinmi? Ombor qoldig'idan sanoqdagi tuzatish olib tashlanadi.${i ? ` Uning «Farqlar»dagi yozuvi${v ? ` (kam chiqqani, tannarxda ${fm(v)} so'm)` : ''} ham o'chadi.` : ''}${old.length ? ` Shu sanoqda ${old.length > 1 ? `${old.length} ta almashtirishning` : 'almashtirishning'} (${old.slice(0, 5).map(r => r.no).join(', ')}${old.length > 5 ? '…' : ''}) moli qayerda bo'lgani ham aytilgan: sanoq bekor bo'lsa, dastur bu haqda yana so'rashi mumkin.` : ''}`, 1); if (!why) return;
    await write('countdel', { id, p: { why }, ok: 'Bekor qilindi' }); }),
});
loaders({
  // (a base before 0039 has no corrections of counts)
  counts: async () => {
    if (!isBoss()) return; const get = s => q(sb.from('stock_counts').select(s).order('seq', { ascending: false }).limit(20));
    try { try { D.counts = await get(CSEL); } catch (e) { if (!noTbl(e)) throw e; D.counts = await get('*, stock_count_items(*)'); } } catch (e) { if (!noTbl(e)) throw e; D.counts = []; }
  },
  // exchanges a driver has finished after a count that was told nothing of them: where were their goods at the count? (0039; nearly always there are none)
  late: async () => {
    if (!isBoss()) return; let l = []; try { l = (await q(sb.rpc('count_late'))) || []; } catch (e) { if (!noTbl(e)) throw e; } if (!l.length) { D.late = []; return; }
    const [rs, cs] = await Promise.all([q(sb.from('returns').select('id, no, client_id, driver_id, done_at').in('id', [...new Set(l.map(x => x.return_id))]).order('done_at')),
      q(sb.from('stock_counts').select('id, seq, date, created_at, stock_count_items(*)').gte('seq', Math.min(...l.map(x => +x.seq))).order('seq'))]);
    D.late = rs.map(r => { const its = l.filter(x => x.return_id === r.id);
      return { ...r, its, first: Object.fromEntries(its.map(x => [x.product_id, x.count_id])), ask: Object.fromEntries(its.map(x => [x.product_id, cs.filter(c => +c.seq >= +x.seq && (c.stock_count_items || []).some(i => i.product_id === x.product_id)).map(c => ({ id: c.id, kun: c.date, vaqt: tkHm(c.created_at) }))])) }; });
  },
});
typing({
  '.cq': t => { $('.cw', t.closest('.it')).textContent = ''; cntErr(''); cntShow(); },
  '.cnt_o': () => cntShow(),
});
changing({
  '#c_open': () => cntShow(),
});

export { sqOpts, sqGroups, sqHtml, sqDraw, sqNew, sqSays, sqTake, sqRead, sqLess, cntAdj, cntOff, cntUndo, cntAt, cntList, cntOpen, lateHtml };
