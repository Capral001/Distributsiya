import { $, $$, esc, fm, fmi, num, amt, amt0, qn, sum, today, addDays, dFull, hm, tm, dayRange, opts, S, D, HAS, M, VIEWS, buttons, writes, loaders, typing, changing, moneyFields } from './base.js';
import { sb, wOpen, sheet, sbox, isBoss, isRahbar, sName, cName, noTbl, q, write, wSum, wItems, wDay, noDup, sameN, toast, errText, ask, openSheet, closeSheet, shHead, busy, wHalf, okDrop, fmq, dayFld, dayOk, NET, newer, load, readIn, netDraw, saved, ready, render, freshen } from './core.js';
import { pShort, itemsOf, itemsHtml, readItems, segOf } from './orders.js';
import { delBtn, defBox, boxOf, boxOpts, sumW, boxW, dfSum, fixHtml, fixFill, fixWhy, docFix, fixW, boxAsk, lostExp } from './cash.js';
import { ACT_K } from './clients.js';
// the goods taken back (0021): a quantity may have a fraction; grouped by shop, and the totals by product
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
/* ---------- goods taken out for the shops and not given (0037, task № В2-1) ----------
   They are in the car of the order's driver: in neither the warehouse nor the order. The office takes them in here: all that one driver has brought back, of any number of orders, by one
   paper. What the window showed goes with it; if it has changed since, or the goods were counted since, the base says so: the window shows the new numbers (asks: before the count or
   after it), keeps what is typed and waits for one more press */
const shWho = x => x.staff_id || '-', shName = d => d === '-' ? 'Dostavshiksiz' : sName(d), shT = l => qbTxt(qbTot(l)), shOne = l => `${l[0].shop} · ${l[0].no}`;
const shBtn = () => { const n = new Set(D.short.map(x => x.order_id)).size; return n && isBoss() ? `<button class="btn pri" data-a="shNew" style="white-space:normal">Topshirilmagan mol omborga qaytdi (${n})</button>` : ''; };
const shTbl = l => `<table class="stack"><thead><tr><th>Do'kon</th><th>Buyurtma</th><th>Mollar</th></tr></thead><tbody>${[...qbBy(l, x => x.order_id)].map(([, xs]) => `<tr><td><b>${esc(xs[0].shop)}</b></td><td>${esc(xs[0].no)}<br><small class="mut">${dFull(xs[0].date)}</small></td><td>${esc(shT(xs))}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jami</td><td></td><td>${esc(shT(l))}</td></tr></tfoot></table>`;
// a driver: what of the orders is still on him, until the office has taken it in
const drvShort = did => { const l = D.short.filter(x => x.staff_id === did); return l.length ? `<section class="sec" style="margin-top:24px" id="drv_short"><h2>Mashinangizda qolgan mollar</h2><p class="sub">Do'konga olib chiqilgan, lekin topshirilmagan. Omborga topshiring: ofis sanab qabul qilgach, bu yerdan ketadi.</p>${shTbl(l)}</section>` : ''; };
const shCars = () => D.short.length ? `<section class="sec" id="car_short"><h2>Topshirilmagan mollar</h2><p class="sub">Buyurtma bilan chiqqan, lekin do'konga berilmagan: kam yetkazilgan yoki yo'lda bekor qilingan. Ular ombor qoldig'ida ham, do'kon qarzida ham yo'q. Omborga qaytganini sanab qabul qiling; qaytmasa — rahbar «Farqlar»da «Yo'qolgan» deb yozadi.</p>
  ${[...qbBy(D.short, shWho)].map(([d, l]) => `<h3>${esc(shName(d))}</h3>${shTbl(l)}<div class="tools" style="margin:8px 0 16px"><button class="btn pri" data-a="shNew" data-id="${esc(d)}">Omborga qaytdi</button></div>`).join('')}</section>` : '';
function shSheet(sel, iss = '') {
  if (!ready(() => shSheet(sel, iss), ['short'])) return;
  if (iss) { const x = D.short.find(y => y.issue_id === iss); if (!x) return toast('Bu farqning moli mashinada qolmagan: qabul qilingan yoki «yo\'qolgan» deb yozilgan', 1); sel = shWho(x); }
  const dids = [...new Set(D.short.map(shWho))]; if (!dids.length) return toast("Topshirilmagan mol yo'q: hammasi qabul qilingan", 1);
  if (sel && !dids.includes(sel)) return toast(`${shName(sel)}: topshirilmagan mol qolmagan, hammasi qabul qilingan`, 0, 6e3);
  const did = sel || dids[0], more = iss && D.short.some(x => shWho(x) === did && x.issue_id !== iss); S.sh = { did, iss, day: null };
  openSheet(`${shHead('Omborga qaytdi')}<div class="sh-b">
    <label class="fld"><span>Kimdan</span><select id="sh_dr">${opts(dids.map(d => [d, shName(d)]), did)}</select></label>
    <p class="mut" style="margin:0;font-size:13px">Do'konga berilmagan mollar. Omborga qaytganini sanab yozing: ombor qoldig'i shuncha ko'payadi. Qaytmagani dostavshikda hisoblanib turadi; qatorni bo'sh qoldirsangiz, u qabul qilinmaydi.</p>
    ${more ? '<div class="tools" style="margin:0"><button class="btn sm" type="button" data-a="shAll">Hammasi qaytdi — to\'ldirish</button></div>' : ''}
    <div class="items" id="sh_l"></div><div class="fld" id="sh_sq" hidden></div>
    <p class="note" id="sh_sum" role="status" style="margin:0"></p><p class="red" id="sh_err" role="status" style="margin:0" hidden></p>
    <label class="fld"><span>Izoh</span><input id="sh_note" maxlength="300" autocomplete="off"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="shSave">Qabul qildim</button></div>`);
  shDraw(x => !iss || x.issue_id === iss ? String(+x.qty).replace('.', ',') : ''); S.sh.put = shIn();
}
// the lines, an order each; val: what stands in the field of a line. The goods of the case the window was opened from come first
function shDraw(val) {
  const f = S.sh, l = D.short.filter(x => shWho(x) === f.did).sort((a, b) => (b.issue_id === f.iss) - (a.issue_id === f.iss));
  $('#sh_l').innerHTML = [...qbBy(l, x => x.issue_id)].map(([i, xs]) => `<div class="acs"><b>${esc(shOne(xs))}</b><small class="mut">${dFull(xs[0].date)}</small>${xs.map(x => `<div class="it np sh" data-i="${esc(i)}" data-p="${esc(x.product_id)}" data-q="${+x.qty}"><div class="it-n"><b>${esc(pShort(x.product_id))}</b><small>Mashinada: <strong>${fmq(x.qty)}</strong> ${esc(M.products.get(x.product_id)?.unit || 'dona')}</small><small class="sh_e red" role="status"></small></div><input class="shq" inputmode="decimal" autocomplete="off" aria-label="Omborga qaytgani" placeholder="0" value="${esc(val(x))}" style="text-align:right"></div>`).join('')}</div>`).join('');
  shShow(); return l.length;
}
// what is typed: a line — how much came back of how much; bad — it is not such a number
const shRead = () => $$('.it.sh', sbox).map(r => { const t = $('.shq', r).value.trim(), n = t ? cent(qn(t)) : 0, h = +r.dataset.q; return { r, id: r.dataset.i, product_id: r.dataset.p, h, q: n, bad: !(n >= 0) ? 'Noldan katta son yozing' : n > h ? `Ko'pi bilan ${fmq(h)}` : '' }; });
function shShow() {
  const l = shRead(), ok = l.filter(x => !x.bad), t = f => qbTxt(qbTot(ok.map(x => ({ product_id: x.product_id, qty: f(x) }))));
  for (const x of l) $('.sh_e', x.r).textContent = x.bad;
  $('#sh_sum').innerHTML = `Omborga: <b>${esc(t(x => x.q))}</b>${ok.some(x => x.h - x.q > 1e-9) ? `<br>Mashinada qoladi: <b class="red">${esc(t(x => cent(x.h - x.q)))}</b>` : ''}`;
  // goods counted since they left the warehouse: only those that are taken in now are asked about
  const day = S.sh.day || {}, ps = [...new Set(ok.filter(x => x.q > 0 && day[x.product_id]).map(x => x.product_id))], el = $('#sh_sq'), was = shSq(); el.hidden = !ps.length;
  if (el.dataset.k !== ps.join()) { el.dataset.k = ps.join(); el.innerHTML = ps.map((p, n) => `<div class="fld" data-p="${esc(p)}"><span>«${esc(pShort(p))}» ${dFull(day[p])} kuni sanalgan. Omborga qachon qaytgan?</span>${segOf('sh_s' + n, [['oldin', 'Sanoqdan oldin'], ['keyin', 'Sanoqdan keyin']], was[p] || '')}</div>`).join('') + (ps.length ? '<small class="mut">Oldin — sanoq uni qo\'shib bo\'lgan, qoldiq o\'zgarmaydi. Keyin — qoldiq shuncha ko\'payadi.</small>' : ''); }
}
const shSq = () => Object.fromEntries($$('#sh_sq [data-p]', sbox).map(x => [x.dataset.p, $('.seg', x).dataset.kind]));
const shIn = () => JSON.stringify([$$('.shq', sbox).map(x => x.value.trim()), $('#sh_note').value.trim()]);   // what stands in the window: put — as it was opened
const shErr = t => { const e = $('#sh_err'); if (e) { e.textContent = t; e.hidden = !t; } };
async function shSave(btn) {
  const f = S.sh, l = shRead(), bad = l.find(x => x.bad), its = l.filter(x => x.q > 0); shErr('');
  if (bad) { $('.shq', bad.r).focus(); return toast(`«${pShort(bad.product_id)}»: ${bad.bad.toLowerCase()}`, 1); }
  if (!its.length) { $('.shq', sbox)?.focus(); return toast('Omborga qaytgan miqdorni yozing', 1); }
  const sq = shSq(), no = Object.keys(sq).find(p => !sq[p]); if (no) return toast(`«${pShort(no)}»: sanoqdan oldin yoki keyin qaytganini belgilang`, 1);
  const p = { note: $('#sh_note').value.trim(), items: its.map(x => ({ id: x.id, product_id: x.product_id, qty: x.q, seen: x.h, ...(sq[x.product_id] ? { sanoq: sq[x.product_id] } : {}) })) };
  await busy(btn, async () => {
    S.shNow = null;
    try { return await write('shback', { c: f.did === '-' ? '' : f.did, p }, async () => { closeSheet(); toast(`Omborga qabul qilindi: ${qbTxt(qbTot(p.items))}`); await saved(...SHL); render(); }); }
    catch (e) {
      const n = S.shNow; if (S.sh !== f || !$('#sh_l') || !n) throw e;
      if (n.sanoq) f.day = { ...f.day, ...n.sanoq };
      else {   // another one has taken some of it in, or the driver has gone out with it again: the new numbers, and what was typed
        const mine = new Map(shRead().map(x => [x.id + x.product_id, $('.shq', x.r).value])); await readIn(['short', 'iss', 'stock']); if (S.sh !== f || !$('#sh_l')) throw e;
        if (!shDraw(x => mine.get(x.issue_id + x.product_id) ?? '')) { closeSheet(); render(); throw new Error(`${shName(f.did)}: topshirilmagan mol qolmagan, boshqa xodim qabul qilib bo'lgan. Hech narsa saqlanmadi.`); }
      }
      shShow(); shErr(e.message); throw e;
    }
  });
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
  need: 'stock costs counts receipts rpend racc rstock sup spays woffs fixes boxes short iss',   // (iss: which of the goods written off are of a case)
  html() {
    const rows = D.products.map(p => { const s = D.stock.get(p.id) || { in: 0, out: 0, res: 0 }; return { p, s, q: s.in - s.out, f: s.in - s.out - s.res }; });
    const started = rows.some(r => r.s.in); s30Load();
    const perDay = id => D.s30?.m.get(id) || 0, lasts = r => { const d = perDay(r.p.id); return d > 0 ? Math.max(0, r.f) / d : null; };
    const lastsTd = r => { const n = lasts(r); return n == null ? '<span class="mut">—</span>' : `<b class="${n < 3 ? 'red' : n < 7 ? 'warn' : ''}">${n >= 99 ? '99+' : Math.floor(n)} kun</b>`; };
    const items = l => esc(l.map(i => `${pShort(i.product_id)} × ${fmq(i.qty)}`).join(', '));
    const head = `<div class="vh"><h1>Ombor</h1>${HAS.qb ? qbBtn() : ''}${shBtn()}<button class="btn" data-a="pNew">+ Mahsulot</button>${HAS.sup ? '<button class="btn" data-a="woNew">Hisobdan chiqarish</button><button class="btn" data-a="cntNew">Sanoq</button>' : ''}<button class="btn pri" data-a="rNew">+ Kirim</button></div>${HAS.qb ? omTabs() : ''}`;
    if (HAS.qb && S.f.w.tab === 'brak') return head + brakHtml();
    if (HAS.qb && S.f.w.tab === 'car') return head + carsHtml();
    return `${head}
      ${started ? '' : `<p class="note">Hali kirim kiritilmagan. Ombordagi joriy qoldiqni ${HAS.sup ? "«Sanoq» bilan kiriting («Boshlang'ich qoldiq» belgisi bilan)" : "«+ Kirim» orqali bir marta kiriting (izohga «Boshlang'ich qoldiq» deb yozing)"}. Keyin har bir yetkazish qoldiqni o'zi kamaytiradi.</p>`}
      <table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Kirim</th><th class="n">Chiqim</th><th class="n">Qoldiq</th><th class="n">Buyurtmalarda band</th><th class="n">Bo'sh qoldiq</th><th class="n">Kunlik sotuv</th><th class="n">Yetadi</th></tr></thead><tbody>
      ${rows.filter(r => r.p.active || r.q || r.s.van).map(r => `<tr><td><b>${esc(r.p.name)}</b> <small>${esc(r.p.unit || '')}</small></td><td class="n">${fm(r.s.in)}</td><td class="n">${fm(r.s.out)}</td><td class="n"><b>${fm(r.q)}</b>${r.s.van ? `<br><small class="mut">mashinada: ${fmq(r.s.van)}</small>` : ''}</td><td class="n">${fm(r.s.res)}</td><td class="n"><b class="${started && r.f <= 0 ? 'red' : ''}">${fm(r.f)}</b></td><td class="n">${perDay(r.p.id) ? (perDay(r.p.id) >= 10 ? fm(perDay(r.p.id)) : String(Math.round(perDay(r.p.id) * 10) / 10).replace('.', ',')) : '—'}</td><td class="n">${lastsTd(r)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Qoldiq qiymati (tannarxda)</td><td></td><td></td><td class="n">${fm(sum(rows, r => Math.max(0, r.q) * (D.costs.get(r.p.id) || 0)))} so'm</td><td></td><td></td><td></td><td></td></tr></tfoot></table>
      <p class="mut" style="font-size:13px">Kirim: kirimlar, omborga qaytgan mollar${HAS.qb ? " (qabulda «sotuvga» deb sanalgani)" : ''}${HAS.sup ? " va sanoqda ortiqcha chiqqani" : ''}. Chiqim: yetkazilgan va yo'ldagi buyurtmalar${HAS.short ? ", mashinada qolgan (do'konga topshirilmagan) mollar" : ''}, almashtirishda berilgan mollar${HAS.sup ? ", hisobdan chiqarilgan mollar va sanoqdagi kamomad" : ''}. Band: yangi va tasdiqlangan, hali ombordan chiqmagan buyurtmalar.
        Kunlik sotuv: oxirgi 30 kunda yetkazilganining o'rtachasi. Yetadi: bo'sh qoldiq shu sur'atda necha kunga yetadi (3 kundan kam — qizil, 7 kundan kam — sariq).</p>
      ${HAS.sup ? supHtml() : ''}
      <section class="sec" style="margin-top:30px"><h2>Mahsulotlar va narxlar</h2><p class="sub">Yangi narx keyingi buyurtmalarga qo'llanadi; yozilgan buyurtmalar o'z narxida qoladi. Tannarxni faqat ofis ko'radi.</p>
      <table class="stack"><thead><tr><th>Mahsulot</th><th>Birlik</th><th class="n">Sotish narxi</th><th class="n">Tannarx</th><th class="n">Ustama</th><th>Holat</th></tr></thead><tbody>
      ${D.products.map(p => { const c = D.costs.get(p.id) || 0, mg = +p.price - c; return `<tr class="click${p.active ? '' : ' stale'}" data-a="pEdit" data-id="${esc(p.id)}"><td><b>${esc(p.name)}</b>${p.short ? ` <small>${esc(p.short)}</small>` : ''}</td><td>${esc(p.unit)}</td><td class="n">${fm(p.price)}</td><td class="n">${c ? fm(c) : '—'}</td><td class="n${c && mg <= 0 ? ' red' : ''}">${c ? `${fm(mg)} <small>${Math.round(mg / +p.price * 100)}%</small>` : '—'}</td><td>${p.active ? '<span class="bdg ok">Sotuvda</span>' : '<span class="bdg bad">To\'xtatilgan</span>'}</td></tr>`; }).join('')}</tbody></table></section>
      <section class="sec"><h2>Kirimlar tarixi</h2>${D.receipts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mahsulotlar</th>${HAS.sup ? '<th>Kimdan</th><th class="n">Summa</th>' : ''}<th>Izoh</th><th>Kim kiritdi</th><th></th></tr></thead><tbody>
      ${D.receipts.map(r => `<tr><td>${dFull(r.date)}</td><td>${r.src_why ? `<span class="bdg warn" style="white-space:normal">${esc(minT(r))}</span><br>` : ''}${items(r.receipt_items || [])}${takenT(r)}</td>${HAS.sup ? `<td>${r.supplier_id ? esc(supName(r.supplier_id)) : '—'}</td><td class="n">${+r.total ? fm(r.total) : '—'}</td>` : ''}<td>${esc(r.note || '')}</td><td>${r.created_by ? esc(sName(r.created_by)) : '—'}</td><td><div class="tools">${minOk(r) ? `<button class="btn sm" data-a="mnNew" data-id="${esc(r.id)}">Qaytarish / tuzatish</button>` : ''}${delBtn('rDel', r.id)}</div></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Kirimlar yo\'q</p>'}</section>
      ${HAS.sup ? `<section class="sec"><h2>Hisobdan chiqarilgan mollar</h2>${D.woffs.some(w => !w.brak) ? `<table class="stack"><thead><tr><th>Sana</th><th>Sabab</th><th>Mahsulotlar</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
      ${D.woffs.filter(w => !w.brak).map(w => `<tr><td>${dFull(w.date)}</td><td>${esc(w.reason)}${w.note ? `<br><small class="mut">${esc(w.note)}</small>` : ''}</td><td>${items(w.write_off_items || [])}</td><td class="n">${fm(w.total)}</td><td>${w.created_by ? esc(sName(w.created_by)) : '—'}</td><td>${lostExp(w.id) ? '<small class="mut">«Farqlar»da</small>' : delBtn('woDel', w.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Hisobdan chiqarilgan mol yo\'q</p>'}</section>
      <section class="sec"><h2>Sanoqlar</h2>${D.counts.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Farq (hisob → haqiqat)</th><th class="n">Tannarxda</th><th>Kim</th><th></th></tr></thead><tbody>
      ${D.counts.map((c, i) => { const ds = (c.stock_count_items || []).filter(x => Math.abs(x.actual - x.expected) > 0.001);
        return `<tr><td>${dFull(c.date)}${c.opening ? `<br><span class="bdg">Boshlang'ich qoldiq</span>` : ''}</td><td>${ds.length ? esc(ds.map(x => `${pShort(x.product_id)}: ${fm(x.expected)} → ${fm(x.actual)}`).join(', ')) : '<span class="mut">farq yo\'q</span>'}${c.note ? `<br><small class="mut">${esc(c.note)}</small>` : ''}</td>
        <td class="n"><b class="${+c.diff < -0.5 && !c.opening ? 'red' : ''}">${fm(c.diff)}</b></td><td>${c.created_by ? esc(sName(c.created_by)) : '—'}</td><td>${i === 0 ? delBtn('cntDel', c.id) : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="mut" style="font-size:13px">Faqat oxirgi sanoqni o'chirish mumkin: keyingi sanoq undan keyingi qoldiqdan olingan.</p>` : '<p class="empty">Sanoq qilinmagan</p>'}</section>` : ''}`;
  },
  after: () => fixFill(),
};
// the stock for sale, the brak (goods back from shops found unfit: never sold, only written off) and the goods still in the
// drivers' vans (0021)
S.f.w = { tab: 'sale' };
const omTabs = () => { const b = sum([...D.rstock.values()], x => x.b), c = sum(D.rpend, x => x.qty) + sum(D.short, x => x.qty);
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
    ${shCars()}${acc.length ? `<section class="sec"><h2>Bugun qabul qilinganlar</h2>${accTable(acc)}</section>` : ''}`;
}
// taking in a van in the evening: every line counted — fit for sale (into the stock at once), brak, the rest missing
function qbSheet(sel) {
  if (!ready(() => qbSheet(sel), ['rpend'])) return;
  const dids = [...new Set(D.rpend.map(x => x.driver_id || '-'))];
  if (!dids.length) return toast("Qabul qilinadigan mol yo'q: dostavshiklar olgan mollarning hammasi qabul qilingan", 1);
  // the one that was chosen has nothing left (just taken in): said so; another driver's goods are not put in his place
  if (sel && !dids.includes(sel)) return toast(`${sel === '-' ? 'Ofis (dostavshiksiz)' : sName(sel)}: qabul qilinadigan mol qolmagan, hammasi qabul qilingan`, 0, 6e3);
  const did = sel || dids[0], l = D.rpend.filter(x => (x.driver_id || '-') === did);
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
  await busy(btn, () => write('accept', { c: did, p: { driver_id: did === '-' ? '' : did, note, items } }, async () => { closeSheet(); toast('Qabul qilindi'); await saved('rpend', 'racc', 'rstock', 'stock', 'rep', 'pnl'); render(); }));
}
function qbOpen(id) {
  if (!ready(() => qbOpen(id), [], [], null, ['racc', 'rets'])) return;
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
// what the debt holds besides what was taken and paid: that of before the program, and the corrections (0032); so the line adds up
const supX = (s, d) => [["ilovadan oldingi qarz", +s.open_debt || 0], ['qarz tuzatildi', Math.round((d.d - d.b + d.p - (+s.open_debt || 0)) * 100) / 100]].filter(x => x[1]);
const sgn = v => (v > 0 ? '+' : '') + dfSum(v);
// suppliers: what is owed to each, and what was paid to them lately
function supHtml() {
  const z = { b: 0, p: 0, d: 0 }, list = [...D.sups].sort((a, b) => b.active - a.active); // switched-off ones last, greyed, so they can be switched on again
  return `<section class="sec" style="margin-top:30px"><h2>Yetkazib beruvchilar</h2><p class="sub">Kirimda yetkazib beruvchini tanlasangiz, mollar summasi unga qarzimiz bo'lib yoziladi; to'lov qaysi kassadan bo'lsa, o'shandan chiqadi.</p>
    ${list.length ? `<table class="stack"><thead><tr><th>Nomi</th><th class="n">Olingan mollar</th><th class="n">To'langan</th><th class="n">Qarzimiz</th><th></th></tr></thead><tbody>
    ${list.map(s => { const d = D.sdebt.get(s.id) || z; return `<tr class="click${s.active ? '' : ' stale'}" data-a="supEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="bdg bad">Faol emas</span>'}${s.phone ? `<br><small class="mut">${esc(s.phone)}</small>` : ''}</td><td class="n">${dfSum(d.b)}</td><td class="n">${dfSum(d.p)}</td><td class="n"><b class="${d.d > 0.5 ? 'red' : ''}">${dfSum(d.d)}</b>${supX(s, d).map(x => `<br><small class="mut">${x[0]} ${sgn(x[1])}</small>`).join('')}</td><td><button class="btn sm" data-a="spNew" data-id="${esc(s.id)}">To'lov</button></td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td>Jami</td><td></td><td></td><td class="n">${dfSum(sum(list, s => (D.sdebt.get(s.id) || z).d))}</td><td></td></tr></tfoot></table>` : '<p class="empty">Yetkazib beruvchi qo\'shilmagan</p>'}
    <div class="tools" style="margin-top:10px"><button class="btn" data-a="supNew">+ Yetkazib beruvchi</button></div>
    ${D.spays.length ? `<h3 style="margin-top:18px">So'nggi to'lovlar</h3><table class="stack"><thead><tr><th>Sana</th><th>Kimga</th><th>Qaysi kassadan</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
    ${D.spays.slice(0, 20).map(p => `<tr><td>${dFull(p.date)}</td><td>${esc(supName(p.supplier_id))}</td><td>${esc(boxOf(p.cashbox_id, 'cash'))}</td><td>${esc(p.note || '')}${p.created_by ? `<br><small class="mut">${esc(sName(p.created_by))}</small>` : ''}${fixHtml(p.id)}</td><td class="n">${fm(p.amount)}</td><td><div class="tools" style="flex-wrap:nowrap"><button class="btn sm" data-a="spEdit" data-id="${esc(p.id)}">O'zgartirish</button>${delBtn('spDel', p.id)}</div></td></tr>`).join('')}</tbody></table>` : ''}</section>`;
}
function supSheet(id) {
  if (!ready(() => supSheet(id), id ? ['sup'] : [], ['sup'], null, id ? ['receipts', 'spays', 'fixes'] : [])) return;   // (a new one: its name is looked for among those there are)
  const s = id ? D.sups.find(x => x.id === id) : { name: '', phone: '', inn: '', note: '', active: true }; if (!s) return;
  const d = id && D.sdebt.get(id), used = d && (d.b || d.p || d.d);
  const hist = id ? [...D.receipts.filter(r => r.supplier_id === id).map(r => ({ date: r.date, t: `${minT(r) || 'Kirim'}${r.note ? ': ' + r.note : ''}`, v: +r.total, at: r.created_at })),
    ...D.spays.filter(p => p.supplier_id === id).map(p => ({ date: p.date, t: `To'lov${p.note ? ': ' + p.note : ''}`, v: -p.amount, at: p.created_at })),
    ...D.sfix.filter(x => x.supplier_id === id).map(x => ({ date: x.date, t: `Qarz tuzatildi: ${x.reason}`, v: +x.amount, at: x.created_at }))].sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at)).slice(0, 20) : [];
  openSheet(`${shHead(id ? s.name : 'Yangi yetkazib beruvchi')}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="su_n" value="${esc(s.name)}" placeholder="Masalan: zavod nomi"></label>
    <div class="row2"><label class="fld"><span>Telefon</span><input id="su_ph" value="${esc(s.phone || '')}"></label><label class="fld"><span>INN</span><input id="su_inn" value="${esc(s.inn || '')}"></label></div>
    <label class="fld"><span>Izoh</span><input id="su_note" value="${esc(s.note || '')}"></label>
    ${id ? `<label class="chk"><input type="checkbox" id="su_a"${s.active ? ' checked' : ''}> Faol (kirimda tanlash mumkin)</label>` : ''}
    ${d ? `<p class="note" style="margin:0">Olingan mollar <b>${dfSum(d.b)}</b> · to'langan <b>${dfSum(d.p)}</b>${supX(s, d).map(x => ` · ${x[0]} <b>${sgn(x[1])}</b>`).join('')} · qarzimiz <b class="${d.d > 0.5 ? 'red' : ''}">${dfSum(d.d)}</b> so'm</p>` : ''}
    ${id ? isRahbar() && HAS.fix !== false ? `<div class="tools" style="margin:0"><button class="btn sm" data-a="dfNew" data-id="s|${esc(id)}">Qarzni tuzatish</button></div>` : '' : `<p class="note" style="margin:0">Oldindan qarzimiz bo'lsa, saqlaganingizdan keyin uni rahbar kartochkadagi «Qarzni tuzatish» bilan yozadi.</p>`}
    ${hist.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">Qarzga</th></tr></thead><tbody>${hist.map(h => `<tr><td>${dFull(h.date)}</td><td>${esc(h.t)}</td><td class="n">${sgn(h.v)}</td></tr>`).join('')}</tbody></table>` : ''}</div>
    <div class="sh-f">${id && !used ? `<button class="btn danger" data-a="supDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button>${id && HAS.eq ? `<button class="btn" data-a="supAct" data-id="${esc(id)}">Solishtirma</button>` : ''}${id ? `<button class="btn" data-a="spNew" data-id="${esc(id)}">To'lov</button>` : ''}<button class="btn pri" data-a="supSave" data-id="${esc(id)}">Saqlash</button></div>`); S.was = id ? s : null;
}
async function supSave(id, btn) {
  const name = $('#su_n').value.trim(); if (!name) return toast('Nomini yozing', 1);
  if (D.sups.some(s => s.id !== id && s.id !== S.wr?.supnew?.id && s.name.toLowerCase() === name.toLowerCase()) && !(!id && wOpen('supnew'))) return toast(`«${name}» ro'yxatda bor`, 1);   // (his own, whose answer was lost: write() says that it is there)
  const v = s => $(s).value.trim() || null, row = { name, phone: v('#su_ph'), inn: v('#su_inn'), note: v('#su_note'), ...(id ? { active: $('#su_a').checked } : {}) };
  await busy(btn, () => write(id ? 'supfix' : 'supnew', { p: row, ...(id ? { id, old: S.was } : {}) }, async () => { closeSheet(); toast('Saqlandi'); await saved('sup'); render(); }));
}
// x: one that is there is being changed
function spSheet(sid, x = null) {
  if (!ready(() => { const y = x && D.spays.find(p => p.id === x.id); if (!x || y) spSheet(y ? y.supplier_id : sid, y || null); }, ['sup', ...(x ? ['spays'] : [])], ['boxes'], null, x ? ['fixes'] : [])) return;
  const s = D.sups.find(x => x.id === sid), d = D.sdebt.get(sid); if (!s) return;
  openSheet(`${shHead(x ? "To'lovni o'zgartirish" : `To'lov: ${s.name}`)}<div class="sh-b">
    ${x ? `<label class="fld"><span>Kimga</span><select id="sp_sup">${opts(D.sups.filter(y => y.active || y.id === sid).map(y => [y.id, y.name]), sid)}</select></label>` : ''}
    ${d && !x ? `<p class="note" style="margin:0">Qarzimiz: <b class="${d.d > 0.5 ? 'red' : ''}">${fm(d.d)}</b> so'm</p>` : ''}
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="sp_amt" inputmode="numeric" value="${x ? esc(String(+x.amount)) : d && d.d > 0.5 ? fmi(d.d) : ''}"></label>${dayFld('sp_date', x?.date)}</div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="sp_box">${boxOpts(x?.cashbox_id || '', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="sp_note" value="${esc(x?.note || '')}" placeholder="To'lov hujjati raqami"></label>${x ? fixWhy(x.id) : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="spSave" data-id="${esc(sid)}">Saqlash</button></div>`); S.was = x;
}
async function spSave(sid, btn) {
  const a = amt($('#sp_amt').value); if (!(a > 0)) return toast('Summani kiriting', 1);
  const date = dayOk('#sp_date'), old = S.was; if (!date) return;
  const p = { supplier_id: old ? $('#sp_sup').value : sid, amount: a, date, note: $('#sp_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#sp_box').value || null } : {}) };
  if (old) return docFix(btn, 'suppayfix', old.id, p, async () => { closeSheet(); toast("O'zgartirildi"); await saved('sup', 'spays', 'boxrep', 'fixes'); render(); });
  const name = supName(sid);
  await busy(btn, async () => { if (await boxAsk('suppay', 'supplier_payments', p)) await write('suppay', { c: sid, s: a, p }, async () => {
    closeSheet(); toast(`To'lov saqlandi: ${name}, ${fm(a)} so'm`); await saved('sup', 'spays', 'boxrep'); render(); }); });
}
function recSheet() {
  if (!ready(recSheet, [], ['sup'], null, ['costs', 'stock', 'ref'])) return;
  const sups = D.sups.filter(s => s.active);
  openSheet(`${shHead('Kirim')}<div class="sh-b">
    <div class="row2">${dayFld('r_date')}<label class="fld"><span>Hujjat yoki izoh</span><input id="r_note" placeholder="Nakladnoy raqami"></label></div>
    ${HAS.sup ? `<label class="fld"><span>Kimdan</span><select id="r_sup">${opts(sups.map(s => [s.id, s.name]), sups.length === 1 ? sups[0].id : '', "Ko'rsatilmagan (qarz yozilmaydi)")}</select></label>` : ''}
    <div class="fld"><span>Kelgan miqdor${HAS.sup ? ' va bittasining xarid narxi' : ''}</span>${itemsHtml([], { stock: true, cost: !!HAS.sup })}</div>
    ${HAS.sup ? `<label class="chk"><input type="checkbox" id="r_setc" checked> Shu narxlar mahsulotlarning tannarxi bo'lsin (foyda shu bo'yicha hisoblanadi)</label>` : ''}</div>
    <div class="sh-f"><span class="tot">${HAS.sup ? `Jami: <b id="o_tot">0</b> so'm` : ''}</span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rSave">Saqlash</button></div>`);
}
async function recSave(btn) {
  const items = $$('.it', sbox).map(r => { const c = $('.pr', r)?.value.trim(); return { product_id: r.dataset.p, qty: num($('.q', r).value), ...(c ? { cost: amt(c) } : {}) }; }).filter(i => i.qty !== 0);
  if (!items.length) return toast('Kamida bitta mahsulot miqdorini kiriting', 1);
  if (items.some(i => 'cost' in i && !(i.cost >= 0))) return toast("Narxni raqam bilan yozing, masalan 18 000", 1);
  const date = dayOk('#r_date'); if (!date) return;
  const p = { date, note: $('#r_note').value.trim(), items, ...(HAS.sup ? { supplier_id: $('#r_sup').value || null, set_cost: $('#r_setc').checked } : {}) };
  await busy(btn, () => write('receipt', { p }, async () => { closeSheet(); toast('Kirim saqlandi'); await saved('receipts', 'stock', 'costs', 'sup', 'rep', 'pnl'); render(); }));
}
/* ---------- goods taken off by their receipt (0034): a slip of the pen put right, or goods given back to the supplier ----------
   The base decides everything; the window shows what was, what was given back, what is left, and what the debt will be. seen — what it shows as given back: something
   else there is a refusal with the new numbers; the window shows them, keeps what is typed and waits for one more press */
const cent = v => Math.round(v * 100) / 100, minOf = id => D.receipts.filter(x => x.src_id === id);   // (the list goes by the days, the newest first: with a receipt has come all that was taken off by it)
const minQ = l => { const m = {}; for (const x of l) for (const i of x.receipt_items || []) m[i.product_id] = cent((m[i.product_id] || 0) - i.qty); return m; };
const posOf = r => (r.receipt_items || []).filter(i => +i.qty > 0);
// (a base before 0034 gives no src_id: then there is no button, and all the rest is as it was)
const minOk = r => { if (!('src_id' in r) || r.src_id || r.demo) return false; const g = minQ(minOf(r.id)); return posOf(r).some(i => +i.qty > (g[i.product_id] || 0)); };
const srcDay = (id, l = []) => { const s = l.find(x => x.id === id) || D.receipts.find(x => x.id === id); return s ? dFull(s.date) : ''; };
const minT = (r, l) => { if (!r.src_why) return ''; const back = r.src_why === 'qaytdi', d = srcDay(r.src_id, l); return ACT_K[back ? 'rback' : 'rfix'] + (d ? ` (${d} ${back ? 'kirimidan' : 'kirimi'})` : ''); };
const takenT = r => [['qaytdi', 'qaytarilgan'], ['xato', 'tuzatilgan']].map(([k, t]) => { const g = minQ(minOf(r.id).filter(m => m.src_why === k)), x = qbTxt(new Map(posOf(r).map(i => [i.product_id, g[i.product_id]]))); return x === '—' ? '' : `<br><small class="mut">${t}: ${esc(x)}</small>`; }).join('');
function minSheet(id) {
  const r = D.receipts.find(x => x.id === id); if (!r) return; if (!ready(() => minSheet(id), ['receipts', 'stock', ...(r.supplier_id ? ['sup'] : [])])) return;
  openSheet(`${shHead('Qaytarish / tuzatish')}<div class="sh-b">
    <p style="margin:0">Kirim: <b>${dFull(r.date)}</b>${r.supplier_id ? ` · ${esc(supName(r.supplier_id))}` : ''}${r.note ? ` · ${esc(r.note)}` : ''}</p>
    <div class="fld"><span>Sababi</span><div class="seg" id="mn_why" data-kind="" role="group" aria-label="Sababi"><button data-a="mnWhy" data-id="xato">Kiritishda xato</button><button data-a="mnWhy" data-id="qaytdi">Yetkazib beruvchiga qaytarildi</button></div></div>
    <div class="fld"><span>Qancha ayiriladi</span><div class="items">${posOf(r).map(i => `<div class="it np mn" data-p="${esc(i.product_id)}"><div class="it-n"><b>${esc(M.products.get(i.product_id)?.name || '—')}</b><small class="mn_l"></small><small class="mn_e red" role="status"></small></div><input class="mq" inputmode="decimal" autocomplete="off" aria-label="Qancha ayiriladi" placeholder="0"></div>`).join('')}</div></div>
    <div class="row2">${dayFld('mn_date')}<label class="fld"><span>Izoh</span><input id="mn_note" maxlength="300" autocomplete="off"></label></div>
    <div class="fld" id="mn_sq" hidden><span id="mn_sqt"></span><div class="seg" data-kind="" role="group" aria-label="Sanoqdan oldin yoki keyin"><button data-a="mnSq" data-id="oldin">Sanoqdan oldin</button><button data-a="mnSq" data-id="keyin">Sanoqdan keyin</button></div></div>
    <p class="note" id="mn_res" role="status" style="margin:0"></p><p class="red" id="mn_err" role="status" style="margin:0" hidden></p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="mnSave">Saqlash</button></div>`);
  const d = $('#mn_date'); if (d.min < r.date) d.min = r.date; d.onchange = () => { mnErr(''); mnNoSq(); mnShow(); };
  S.mn = { r, given: minQ(minOf(id)) }; mnShow();
}
const mnLeft = p => cent(+posOf(S.mn.r).find(i => i.product_id === p).qty - (S.mn.given[p] || 0));   // by what the window shows, not by what was read since
// what is typed: how much of each product; bad — a row that is not a number above nought, over — one with more than is left
const mnRead = () => { const l = $$('.mn', sbox).filter(x => $('.mq', x).value.trim()).map(x => ({ x, product_id: x.dataset.p, qty: cent(qn($('.mq', x).value)) })); return { bad: l.find(i => !(i.qty > 0))?.x, over: l.find(i => i.qty > mnLeft(i.product_id))?.x, items: l.map(({ product_id, qty }) => ({ product_id, qty })) }; };
// its sum by the prices of the receipt; when nothing is left of the receipt, all that is left of its sum — as the base counts it
function mnSum(items) {
  const { r, given } = S.mn, was = minOf(r.id), g = minQ(was), t = p => items.find(i => i.product_id === p)?.qty || 0, whole = r.receipt_items.every(i => cent(+i.qty - (given[i.product_id] || 0) - t(i.product_id)) === 0 && (g[i.product_id] || 0) === (given[i.product_id] || 0));
  return cent(whole ? +r.total + sum(was, x => +x.total) : sum(items, i => i.qty * r.receipt_items.find(x => x.product_id === i.product_id).cost));
}
function mnShow() {
  const { r, given, day } = S.mn, { items, bad, over } = mnRead(), no = bad || over, v = no ? 0 : mnSum(items), s = r.supplier_id && (D.sdebt.get(r.supplier_id)?.d || 0);
  for (const x of $$('.mn', sbox)) {
    const p = x.dataset.p, q0 = +posOf(r).find(i => i.product_id === p).qty, g = given[p] || 0, left = mnLeft(p), i = $('.mq', x), n = i.value.trim() ? cent(qn(i.value)) : 0;
    $('.mn_l', x).innerHTML = `Kirimda ${fmq(q0)} · qaytarilgan ${fmq(g)} · qoldi <strong>${fmq(left)}</strong> ${esc(M.products.get(p)?.unit || 'dona')}`;
    $('.mn_e', x).textContent = !i.value.trim() ? '' : !(n > 0) ? "Noldan katta son yozing" : n > left ? `Ko'pi bilan ${fmq(left)}` : '';
  }
  $('#mn_res').innerHTML = `${items.length && !no ? `Summasi: <b>${dfSum(v)}</b> so'm. ` : ''}${!r.supplier_id ? "Bu kirimda yetkazib beruvchi ko'rsatilmagan: <b>qarz o'zgarmaydi</b>."
    : !items.length || no ? `${esc(supName(r.supplier_id))}ga qarzimiz: <b>${dfSum(s)}</b> so'm. ${no ? "Miqdorni to'g'rilang" : 'Qancha ayirilishini yozing'}: yangi qarz shu yerda chiqadi.`
    : `${esc(supName(r.supplier_id))}ga qarzimiz: ${dfSum(s)} → <b>${dfSum(cent(s - v))}</b> so'm${cent(s - v) < 0 ? " (oldindan to'langan)" : ''}`}`;
  $('#mn_sq').hidden = !day; if (day) $('#mn_sqt').textContent = `Bu mol ${dFull(day)} kuni sanalgan. Ombordan qachon olib ketilgan?`;
}
// the debts to the suppliers have come while the window is open (a colleague's payment, his receipt): the line of the debt says the new number at once. What was
// given back stays as the person has seen it, and so does «seen»: if that has changed, the base refuses and says so
const mnFresh = () => setTimeout(() => { if (S.mn && $('#mn_res')) mnShow(); });
const mnErr = t => { const e = $('#mn_err'); if (e) { e.textContent = t; e.hidden = !t; } };
// asked anew: the answer is about that very day, and only about goods given back
const mnNoSq = () => { S.mn.day = null; const s = $('#mn_sq .seg'); s.dataset.kind = ''; [...s.children].forEach(x => x.classList.remove('on')); };
const mnPick = (b, id) => { const s = b.closest('.seg'); s.dataset.kind = id; [...s.children].forEach(x => x.classList.toggle('on', x === b)); mnErr(''); };
async function mnSave(btn) {
  const f = S.mn, r = f.r, why = $('#mn_why').dataset.kind, { items, bad, over: much } = mnRead(), sq = $('#mn_sq .seg').dataset.kind; mnErr('');
  if (!why) return toast('Sababini tanlang: kiritishda xato yoki yetkazib beruvchiga qaytarildi', 1);
  if (bad) { $('.mq', bad).focus(); return toast("Miqdorni to'g'ri yozing: noldan katta son", 1); }
  if (!items.length) { $('.mq', sbox).focus(); return toast('Qancha ayirilishini yozing', 1); }
  if (much) {   // told at once, nothing is asked and nothing is sent. The list read since the window was opened may say otherwise: then its numbers are shown, and one more press is waited for
    const g = minQ(minOf(r.id)); if (posOf(r).some(i => (g[i.product_id] || 0) !== (f.given[i.product_id] || 0))) { f.given = g; mnShow(); const t = "Bu kirimdan qaytarilgani shu orada o'zgardi: yangi sonlar ko'rsatildi. Qaytadan ko'rib, tasdiqlang. Hech narsa saqlanmadi."; mnErr(t); return toast(t, 1); }
    $('.mq', much).focus(); return toast(`«${pShort(much.dataset.p)}»: ko'pi bilan ${fmq(mnLeft(much.dataset.p))} ayirish mumkin`, 1);
  }
  const date = dayOk('#mn_date'); if (!date) return; if (date < r.date) return toast(`Sana kirim sanasidan (${dFull(r.date)}) oldin bo'lmasin`, 1);
  if (f.day && !sq) return toast('Mol sanoqdan oldin yoki keyin olib ketilganini belgilang', 1);
  const has = p => { const s = D.stock.get(p); return cent(s ? s.in - s.out : 0); }, over = items.filter(i => i.qty > has(i.product_id));
  if (over.length && !(await ask(`${over.map(i => `${pShort(i.product_id)}: omborda ${fmq(has(i.product_id))}, siz ${fmq(i.qty)} ayiryapsiz`).join('; ')}. Hisobdagi qoldiqdan ko'p, qoldiq minusga tushadi. Baribir yozilsinmi?`))) return;
  await busy(btn, async () => {
    S.mnNow = null;
    try {
      return await write('minus', { c: r.id, s: mnSum(items), p: { src: r.id, why, date, note: $('#mn_note').value.trim(), items, seen: Object.fromEntries(items.map(i => [i.product_id, f.given[i.product_id] || 0])), ...(f.day ? { sanoq: sq } : {}) } },
        async () => { closeSheet(); toast(`Saqlandi: ${ACT_K[why === 'qaytdi' ? 'rback' : 'rfix'].toLowerCase()}`); await saved('receipts', 'stock', 'sup'); render(); });
    } catch (e) {
      const d = S.mnNow; if (S.mn !== f || !$('#mn_res')) throw e;
      // somebody has given back more, or taken that away: the new numbers are the base's own; what is typed stays, and one more press is waited for
      if (d?.given) { f.given = Object.fromEntries(Object.entries(d.given).map(([k, v]) => [k, +v])); await readIn(['receipts', 'stock', ...(r.supplier_id ? ['sup'] : [])]); }
      if (S.mn === f && $('#mn_res')) { if (d?.sanoq) f.day = d.sanoq; mnShow(); mnErr(e.message); } throw e;
    }
  });
}
// goods written off: spoiled, damaged, lost; out of stock, and a loss at purchase cost
function woSheet(brak = false) {
  if (!ready(() => woSheet(brak), brak ? ['rstock'] : [], ['reasons', 'sup', 'stock'], null, ['costs', 'rstock', 'ref'])) return;
  const rs = D.reasons.filter(r => r.kind === 'writeoff' && r.active);
  const bl = brak ? D.products.filter(p => (D.rstock.get(p.id)?.b || 0) > 1e-9) : [];
  if (brak && !bl.length) return toast("Brak omborida mol yo'q", 1);
  openSheet(`${shHead(brak ? 'Brakni hisobdan chiqarish' : 'Hisobdan chiqarish')}<div class="sh-b">
    <p class="mut" style="margin:0;font-size:13px">${brak ? "Brak omboridagi mollar hisobdan chiqadi; sotuv omboriga tegmaydi. Zarari qabulda hisoblangan: foydadan qayta ayirilmaydi."
      : `Buzilgan, muddati o'tgan yoki yo'qolgan mollar: sotuv omboridan chiqadi, tannarxi zarar bo'lib foydadan ayriladi. ${HAS.qb ? "Do'kondan qaytgan yaroqsiz mollarni bu yerda yozmang: ular «Brak ombori»dan hisobdan chiqariladi." : "Do'kondan qaytarilib, sotuvga qaytarilmagan mollarni bu yerda yozmang: ular omborga kirmagan va zarari qaytarishda hisoblangan."}`}</p>
    <div class="row2"><label class="fld"><span>Sabab</span><select id="w_r">${opts(rs.map(r => [r.name, r.name]), '', 'Tanlang')}</select></label>${dayFld('w_date')}</div>
    <label class="fld"><span>Izoh</span><input id="w_note"></label>
    <div class="fld"><span>Miqdor</span>${brak ? itemsHtml(bl.map(p => ({ product_id: p.id, qty: 0 })), { stock: true, only: true, brak: true }) : itemsHtml([], { stock: true })}</div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="woSave"${brak ? ' data-id="brak"' : ''}>Saqlash</button></div>`);
}
async function woSave(btn, brak = false) {
  const reason = $('#w_r').value; if (!reason) return toast('Sababini tanlang', 1);
  const items = readItems().map(i => ({ product_id: i.product_id, qty: i.qty })); if (!items.length) return toast('Kamida bitta mahsulot miqdorini kiriting', 1);
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lmasin", 1);
  if (brak) { const o = items.find(i => i.qty > (D.rstock.get(i.product_id)?.b || 0) + 1e-9); if (o) return toast(`«${pShort(o.product_id)}»: brakda ${fmq(D.rstock.get(o.product_id)?.b || 0)}, undan ko'p chiqarib bo'lmaydi`, 1); }
  const date = dayOk('#w_date'); if (!date) return;
  const over = brak ? [] : items.filter(i => { const s = D.stock.get(i.product_id); return i.qty > (s ? s.in - s.out : 0); });
  if (over.length && !(await ask(`${over.map(i => pShort(i.product_id)).join(', ')}: hisobdagi qoldiqdan ko'p. Baribir yozilsinmi?`))) return;
  await busy(btn, () => write('woff', { p: { date, reason, note: $('#w_note').value.trim(), items, ...(brak ? { brak: true } : {}) } }, async () => { closeSheet(); toast(brak ? 'Brak hisobdan chiqarildi' : 'Hisobdan chiqarildi'); await saved('woffs', 'stock', 'rep', 'pnl', ...(brak ? ['rstock'] : [])); render(); }));
}
// a stock count: what is really in the warehouse; the difference corrects the stock
function cntSheet() {
  if (!ready(cntSheet, ['stock', 'orders', 'rets', 'rpend', 'counts', ...(HAS.short === false ? [] : ['short'])])) return;   // up to date only: what is in the vans is asked and told by these, and the difference corrects the stock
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
    ${D.short.length ? `<p class="note" id="cnt_short" style="margin:0">Buyurtmadan qolgan ${esc(shT(D.short))} hali mashinada hisoblanadi: sanoqqa qo'shmang. Omborga tushirilgan bo'lsa, avval «Omborga qaytdi» bilan qabul qiling, keyin sanang.</p>` : ''}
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
    // what of the order its driver had in the car already: on the shelf — it has come back, and the count takes it in; loaded — it is a part of the order again (unless it was counted since: it may
    // have been back). What another driver has of it stays in his car
    const back = sel.value === 'shelf', drv = o && M.staff.get(o.driver_id)?.role === 'driver' ? o.driver_id : null, car = !o || !(k || back) ? [] : D.short.filter(x => x.order_id === o.id && (x.staff_id || null) === drv && (back || !D.counts.some(c => c.created_at > x.since && (c.stock_count_items || []).some(i => i.product_id === x.product_id))));
    for (const [p, q] of qbTot(car)) adj.set(p, (adj.get(p) || 0) + (back ? q : Math.min(q, sum(itemsOf(o).filter(i => i.product_id === p), i => +i.qty + +(i.bonus || 0)))));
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
  await busy(btn, () => write('count', { p: { note: $('#c_note').value.trim(), opening, where, wseen, items: items.map(i => ({ product_id: i.product_id, actual: i.actual, seen: i.h })) } }, async () => { closeSheet(); toast('Sanoq saqlandi'); await saved('counts', 'stock', 'rep', 'pnl'); render(); }));
}
function prodSheet(id) {
  if (!ready(() => prodSheet(id), id ? ['products', 'costs'] : [], [], null, ['costs'])) return;   // its price and cost are written back
  const p = id ? M.products.get(id) : { name: '', short: '', unit: 'blok', price: 0, sort: D.products.length + 1, active: true };
  openSheet(`${shHead(id ? p.name : 'Yangi mahsulot')}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="pr_name" value="${esc(p.name)}"></label>
    <div class="row2"><label class="fld"><span>Qisqa nomi</span><input id="pr_short" value="${esc(p.short || '')}" placeholder="0.5L"></label><label class="fld"><span>O'lchov birligi</span><select id="pr_unit">${opts(['blok', 'dona', 'quti', 'litr'].map(x => [x, x]), p.unit)}</select></label></div>
    <div class="row2"><label class="fld"><span>Sotish narxi, so'm</span><input id="pr_price" inputmode="numeric" value="${p.price ? fmi(p.price) : ''}"></label><label class="fld"><span>Tannarx (zavod narxi), so'm</span><input id="pr_cost" inputmode="numeric" value="${D.costs.get(p.id) ? fmi(D.costs.get(p.id)) : ''}"></label></div>
    <label class="fld"><span>Ro'yxatdagi o'rni</span><input id="pr_sort" inputmode="numeric" value="${esc(p.sort ?? '')}"></label>
    <label class="chk"><input type="checkbox" id="pr_act"${p.active ? ' checked' : ''}> Sotuvda (agentlar buyurtmaga qo'sha oladi)</label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="pSave" data-id="${esc(id || '')}">Saqlash</button></div>`); S.was = id ? { ...p, cost: D.costs.get(id) ?? null } : null;
}
async function prodSave(id, btn) {
  const name = $('#pr_name').value.trim(), price = amt($('#pr_price').value), cost = amt0($('#pr_cost').value);
  if (!name) return toast('Mahsulot nomini kiriting', 1);
  if (!(price > 0)) return toast('Sotish narxini kiriting', 1);
  if (!(cost >= 0)) return toast("Tannarxni to'g'ri yozing: masalan 25000 yoki 25 000", 1);
  if (cost && cost >= price && !(await ask(`Sotish narxi (${fm(price)}) tannarxdan (${fm(cost)}) past yoki teng. Shunday saqlansinmi?`))) return;
  const row = { name, short: $('#pr_short').value.trim() || null, unit: $('#pr_unit').value, price, sort: parseInt($('#pr_sort').value, 10) || 99, active: $('#pr_act').checked };
  // its place in the list was put by the program, not typed: it does not make the same product another one (not sent: not a field of its own)
  if (!id && $('#pr_sort').value === $('#pr_sort').defaultValue) Object.defineProperty(row, 'auto', { value: true });
  // two steps: the product, then what it is bought for. S.made: which of them this window has done already, so that only the rest is sent again (rule 9)
  await busy(btn, async () => {
    const m = S.made = S.made || {}, old = S.was, pid = id || m.id, ch = pid && Object.keys(row).some(k => String(row[k] ?? '') !== String((m.row || old || {})[k] ?? ''));
    if (!pid) { if (!(await write('prodnew', { p: row, part: 1 }, nid => { m.id = nid; m.row = row; m.half = wHalf('prodnew', nid, row); }))) return; }
    else if (ch && !(await write('prodfix', { id: pid, p: row, old: m.row ? { ...old, ...m.row } : old }, () => { m.row = row; }))) return;
    // (the last step closes the window, also when it is found done after the connection has come back)
    const end = async () => { if (m.half) okDrop(m.id); closeSheet(); toast(id ? 'Mahsulot saqlandi' : `Mahsulot qo'shildi: ${name}`); await saved('products', 'costs', 'stock'); render(); };
    const step = `Mahsulot saqlangan${id ? '' : ` («${name}»)`}, tannarxi hali yo'q. `;
    try { if ((m.cost ?? old?.cost ?? null) !== cost) return void await write('cost', { id: m.id || pid, s: cost, p: { cost }, old: (m.cost ?? old?.cost) != null ? { cost: m.cost ?? old.cost } : null, part: m.id || m.row ? step : '' }, async () => { m.cost = cost; await end(); }); }
    catch (e) { if (m.id || m.row) { load('products').then(netDraw, () => { }); throw Object.assign(new Error(step + errText(e)), { keep: true }); } throw e; }
    await end();
  });
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const goStock = () => { if (S.view !== 'ombor') location.hash = 'ombor'; };
const SHL = ['short', 'stock', 'iss', 'woffs', 'rep', 'pnl'], shI = x => x.items || x.short_doc_items || [];
const accL = (x, k) => [JSON.stringify((x.items || x.ret_accept_items || []).map(i => [i.return_id, i.product_id, +i[k]]).sort()), (x.items || x.ret_accept_items || []).map(i => `${pShort(i.product_id)} × ${fmq(i[k])}`).join(', ')];
const cntL = x => { const l = x.items || x.stock_count_items || []; return [JSON.stringify(l.map(i => [i.product_id, +i.actual]).sort()), l.map(i => `${pShort(i.product_id)} — ${fmq(i.actual)}`).join(', ')]; };
const absL = l => (l || []).map(i => ({ ...i, qty: Math.abs(i.qty) }));
const recT = x => wItems(x.receipt_items)[1], spT = x => `${supName(x.supplier_id)}, ${wSum(x.amount)}`, woT = x => `${x.reason}: ${wItems(x.write_off_items)[1]}`, supT = x => x.name, prodT = x => x.name;
const seeS = x => ({ Nomi: x.name, Telefon: x.phone || '', INN: x.inn || '', Izoh: x.note || '', Faol: 'active' in x ? [!!x.active, x.active ? 'ha' : "yo'q"] : undefined });
const seeSp = x => ({ Kimga: [x.supplier_id, supName(x.supplier_id)], Summa: sumW(x.amount), Sana: wDay(x.date), Kassa: boxW(x.cashbox_id), Izoh: x.note || '' });
const openSp = id => { goStock(); const x = D.spays.find(y => y.id === id); if (x) spSheet(x.supplier_id, x); };
const seeP = x => ({ Nomi: x.name, 'Qisqa nomi': x.short || '', Birligi: x.unit, Narxi: sumW(x.price), "O'rni": x.auto ? undefined : +x.sort, Sotuvda: [!!x.active, x.active ? 'ha' : "yo'q"] });
writes({
  accept: { t: 'Qaytgan mollar qabuli', rpc: 'accept_returns', tbl: 'ret_accepts', sel: '*, ret_accept_items(*)', lists: ['rpend', 'racc', 'rstock', 'stock', 'rep', 'pnl'], txt: a => [a.no, a.driver_id && sName(a.driver_id)].filter(Boolean).join(', '),
    about: (a, w) => (a.ret_accept_items || []).some(i => i.active !== false && w.p.items.some(y => y.return_id === i.return_id && y.product_id === i.product_id)),
    see: a => ({ Sotuvga: accL(a, 'good'), Brak: accL(a, 'brak'), Izoh: a.note || '' }), open: id => qbOpen(id) },
  // goods back from a car (0037). «Oldin» or «keyin» is kept only as its count: compared with what was sent before, and by the function itself
  shback: { t: 'Omborga qaytgan mol qabuli', rpc: 'short_back', sure: 1, tbl: 'short_docs', sel: '*, short_doc_items(*)', lists: SHL, txt: x => [x.staff_id && sName(x.staff_id), qbTxt(qbTot(shI(x)))].filter(Boolean).join(', '),
    see: x => ({ Mollar: [JSON.stringify(shI(x).map(i => [i.issue_id || i.id, i.product_id, +i.qty]).sort()), qbTxt(qbTot(shI(x)))], Izoh: x.note || '' }), blind: ['sanoqdan oldin yoki keyin', p => p.items.map(i => i.sanoq || '')],
    says: e => { if (/hozirgina o'zgardi|mashinadagilar ichida yo'q/.test(e.message)) { S.shNow = {}; return `${e.message.replace(/[.:] [Oo]ynani yopib, qayta oching$/, '')}. Yangi sonlar ko'rsatildi: tekshirib, yana bosing. Hech narsa saqlanmadi.`; } try { S.shNow = JSON.parse(e.details); } catch (x) { } return ''; },
    fix: "Xato bo'lsa, rahbar «Farqlar»da farqning tarixidan qabulni bekor qiladi." },
  suppay: { t: "Yetkazib beruvchiga to'lov", tbl: 'supplier_payments', lists: ['sup', 'spays', 'boxrep'], txt: spT, see: seeSp, open: openSp },
  suppayfix: { ...fixW('supplier_payments', seeSp), t: "Yetkazib beruvchiga to'lovni o'zgartirish", lists: ['sup', 'spays', 'boxrep', 'fixes'], txt: spT, of: [() => D.spays, spT], open: openSp },
  receipt: { t: 'Kirim', rpc: 'save_receipt', tbl: 'receipts', sel: '*, receipt_items(*)', lists: ['receipts', 'stock', 'costs', 'sup', 'rep', 'pnl'], txt: recT,
    see: x => { const l = x.items || x.receipt_items || []; return { Mahsulotlar: wItems(l), Narxlar: [JSON.stringify(l.map(i => [i.product_id, i.cost == null ? null : +i.cost]).sort()), l.map(i => i.cost == null ? 'narxsiz' : fm(i.cost)).join(', ')], Sana: wDay(x.date), Izoh: x.note || '', Kimdan: 'supplier_id' in x ? [x.supplier_id || '', x.supplier_id ? supName(x.supplier_id) : "ko'rsatilmagan"] : undefined }; },
    blind: ['«Tannarx bo\'lsin» belgisi', p => !!p.set_cost], open: goStock, fix: "Kirimlar ro'yxatida uni o'chirib, to'g'risini yozing." },
  // (the base itself refuses a second one: by its number, and by what the window showed as given back)
  minus: { t: 'Kirimdan ayirish', rpc: 'receipt_minus', tbl: 'receipts', sel: '*, receipt_items(*)', lists: ['receipts', 'stock', 'sup'], txt: x => wItems(absL(x.receipt_items))[1],
    see: x => ({ Kirim: [x.src || x.src_id, srcDay(x.src || x.src_id)], Sababi: [x.why || x.src_why, (x.why || x.src_why) === 'qaytdi' ? 'yetkazib beruvchiga qaytarildi' : 'kiritishda xato'], Mahsulotlar: wItems(absL(x.items || x.receipt_items)), Sana: wDay(x.date), Izoh: x.note || '' }),
    says: e => { try { S.mnNow = JSON.parse(e.details); } catch (x) { } return ''; }, open: goStock, fix: "Kirimlar ro'yxatida uni o'chirib, to'g'risini yozing." },
  woff: { t: 'Hisobdan chiqarish', rpc: 'save_write_off', tbl: 'write_offs', sel: '*, write_off_items(*)', lists: ['woffs', 'stock', 'rep', 'pnl', 'rstock'], txt: woT,
    see: x => ({ Mahsulotlar: wItems(x.items || x.write_off_items), Sabab: x.reason, Sana: wDay(x.date), Izoh: x.note || '', Ombor: x.brak ? 'brak' : 'sotuv' }), open: goStock, fix: "Ro'yxatda uni bekor qilib, to'g'risini yozing." },
  count: { t: 'Sanoq', rpc: 'save_stock_count', tbl: 'stock_counts', sel: '*, stock_count_items(*)', lists: ['counts', 'stock', 'rep', 'pnl'], txt: x => cntL(x)[1],
    see: x => ({ Sanaldi: cntL(x), "Boshlang'ich": x.opening ? 'ha' : "yo'q", Izoh: x.note || '' }), blind: ['buyurtmalarning mollari qayerda', p => p.where], open: goStock, fix: "Sanoqlar ro'yxatida uni bekor qilib, qaytadan sanang." },
  supnew: { t: 'Yetkazib beruvchi', tbl: 'suppliers', lists: ['sup'], txt: supT, see: seeS, says: e => noDup(e), about: (x, w) => sameN(x, w), open: id => supSheet(id) },
  supfix: { step: 1, t: "Yetkazib beruvchini o'zgartirish", tbl: 'suppliers', lists: ['sup'], txt: supT, of: [() => D.sups, supT], see: seeS, says: e => noDup(e), open: id => supSheet(id) },
  supdel: { step: 1, gone: 1, t: "Yetkazib beruvchini o'chirish", tbl: 'suppliers', lists: ['sup'], txt: supT, of: [() => D.sups, supT] },
  // a product is written in two steps (prodSave): itself, and what it is bought for
  prodnew: { t: 'Mahsulot', tbl: 'products', lists: ['products', 'costs', 'stock'], txt: prodT, see: seeP, part: 'Bu — mahsulotning o\'zi; tannarxi hali yozilmagan. ', next: "Mahsulot saqlangan, tannarxi hali yo'q: «Saqlash»ni yana bosing.", open: id => prodSheet(id) },
  prodfix: { step: 1, t: "Mahsulotni o'zgartirish", tbl: 'products', lists: ['products', 'costs', 'stock'], txt: prodT, of: [() => D.products, prodT], see: seeP, part: 1, next: "Mahsulot saqlangan. Tannarxini ham o'zgartirgan bo'lsangiz, «Saqlash»ni yana bosing.", open: id => prodSheet(id) },
  cost: { step: 1, make: 1, t: 'Tannarx', tbl: 'product_costs', key: 'product_id', on: 'product_id', row: w => ({ product_id: w.id, cost: w.p.cost }), lists: ['products', 'costs', 'stock'], of: id => M.products.get(id)?.name || '', see: x => ({ Tannarx: sumW(x.cost) }), open: id => prodSheet(id) },
  receiptdel: { step: 1, gone: 1, doc: 1, t: "Kirimni o'chirish", tbl: 'receipts', lists: ['receipts', 'stock', 'sup'], of: [() => D.receipts, recT] },
  suppaydel: { step: 1, gone: 1, doc: 1, t: "Yetkazib beruvchiga to'lovni o'chirish", tbl: 'supplier_payments', lists: ['sup', 'spays', 'boxrep'], of: [() => D.spays, spT] },
  woffdel: { step: 1, gone: 1, doc: 1, t: 'Hisobdan chiqarishni bekor qilish', tbl: 'write_offs', lists: ['woffs', 'stock', 'rep', 'pnl', 'rstock'], of: [() => D.woffs, woT] },
  countdel: { step: 1, gone: 1, doc: 1, t: 'Sanoqni bekor qilish', tbl: 'stock_counts', lists: ['counts', 'stock', 'rep', 'pnl'], of: [() => D.counts, x => dFull(x.date)] },
  acccancel: { step: 1, t: 'Qabulni bekor qilish', tbl: 'ret_accepts', rpc: 'cancel_accept', arg: w => ({ aid: w.id, reason: w.p.reason }), lists: ['rpend', 'racc', 'rstock', 'stock', 'rep', 'pnl'], act: a => !!a.cancelled_at, at: a => a.cancelled_at, who: a => a.cancelled_by, txt: a => [a.no, a.driver_id && sName(a.driver_id)].filter(Boolean).join(', '), of: [() => D.racc, a => a.no] },
});
buttons({
  // stock
  rNew: () => recSheet(),
  rSave: (id, b) => recSave(b),
  // (a minus: the goods come back into the stock, and the debt is what it was)
  rDel: (id, b) => busy(b, async () => { const r = D.receipts.find(x => x.id === id), m = !!r.src_id; const why = await ask(`${m ? `${dFull(r.date)}, ${minT(r)}: ${recT({ receipt_items: absL(r.receipt_items) })}. Bu yozuv` : `${dFull(r.date)} kirimi`}${r.note ? ` («${r.note}»)` : ''} o'chirilsinmi? Ombor qoldig'i shuncha ${m ? "ko'payadi" : 'kamayadi'}${r.supplier_id && +r.total ? `, ${supName(r.supplier_id)}ga qarzimiz ${m ? dfSum(-r.total) : fm(r.total)} so'mga ${m ? 'oshadi' : 'kamayadi'}` : ''}.`, 1); if (!why) return; await write('receiptdel', { id, c: r.supplier_id, s: r.total, p: { why }, ok: m ? "Yozuv o'chirildi" : "Kirim o'chirildi" }); }),
  mnNew: id => minSheet(id),
  mnWhy: (id, b) => { mnPick(b, id); mnNoSq(); mnShow(); },
  mnSq: (id, b) => mnPick(b, id),
  mnSave: (id, b) => mnSave(b),
  // suppliers, write-offs, stock counts
  supNew: () => supSheet(''),
  supEdit: id => supSheet(id),
  supSave: (id, b) => supSave(id, b),
  supDel: (id, b) => busy(b, async () => { if (!(await ask(`«${supName(id)}» ro'yxatdan o'chirilsinmi?`))) return; await write('supdel', { id, ok: "O'chirildi" }); }),
  spNew: id => spSheet(id),
  spEdit: id => { const x = D.spays.find(y => y.id === id); if (x) spSheet(x.supplier_id, x); },
  spSave: (id, b) => spSave(id, b),
  spDel: (id, b) => busy(b, async () => { const p = D.spays.find(x => x.id === id); if (!p) return; const why = await ask(`${supName(p.supplier_id)}ga ${fm(p.amount)} so'm to'lov o'chirilsinmi? Qarzimiz shuncha oshadi, pul kassaga qaytadi.`, 1); if (!why) return;
    await write('suppaydel', { id, c: p.supplier_id, s: p.amount, p: { why }, ok: "O'chirildi" }); }),
  woNew: () => woSheet(),
  woBrak: () => woSheet(true),
  woSave: (id, b) => woSave(b, id === 'brak'),
  omTab: id => { S.f.w.tab = id; render(); },
  qbNew: id => qbSheet(id),
  shNew: id => shSheet(id),
  shIss: id => shSheet('', id),
  shAll: () => { for (const x of shRead()) $('.shq', x.r).value = String(x.h).replace('.', ','); shErr(''); shShow(); },
  shSave: (id, b) => shSave(b),
  qbSave: (id, b) => qbSave(b),
  qbOpen: id => qbOpen(id),
  qbCancel: (id, b) => busy(b, async () => { const a = D.racc.find(x => x.id === id); if (!a) return;
    // (is it sold already? The window does not show the stock: what is not fresh is read first)
    if ((await freshen('stock')).length) throw new Error("Ombor qoldig'i yuklanmadi, qabul bekor qilinmadi: birozdan keyin yana bosing.");
    const minus = [...qbTot((a.ret_accept_items || []).filter(i => i.active).map(i => ({ product_id: i.product_id, qty: i.good })))]
      .filter(([p, g]) => { const s = D.stock.get(p); return g > 0 && (s ? s.in - s.out : 0) < g; }).map(([p]) => pShort(p));
    const why = await ask(`${a.no} qabuli bekor qilinsinmi? Uning mollari yana «mashinada» bo'ladi: sotuv omboridan va brakdan chiqadi, keyin qaytadan qabul qilinadi.${minus.length ? ` Diqqat: ${minus.join(', ')} omborda kamroq qolgan (sotilgan) — qoldiq minusga tushadi, to'g'ri qabul qilinganda tiklanadi.` : ''}`, 1); if (!why) return;
    await write('acccancel', { id, c: a.driver_id, p: { reason: why }, ok: 'Qabul bekor qilindi' }); }),
  woDel: (id, b) => busy(b, async () => { const w = D.woffs.find(x => x.id === id); if (!w) return; const why = await ask(`${dFull(w.date)}, «${w.reason}»: hisobdan chiqarish bekor qilinsinmi? Mollar ${w.brak ? 'brak omboriga' : 'omborga'} qaytadi.`, 1); if (!why) return;
    await write('woffdel', { id, p: { why }, ok: 'Bekor qilindi' }); }),
  cntNew: () => cntSheet(),
  cntSave: (id, b) => cntSave(b),
  cntDel: (id, b) => busy(b, async () => { const c = D.counts.find(x => x.id === id); if (!c) return; const why = await ask(`${dFull(c.date)} sanog'i bekor qilinsinmi? Ombor qoldig'i sanoqdan oldingi holiga qaytadi.`, 1); if (!why) return;
    await write('countdel', { id, p: { why }, ok: 'Bekor qilindi' }); }),
  pNew: () => prodSheet(''),
  pEdit: id => prodSheet(id),
  pSave: (id, b) => prodSave(id, b),
});
loaders({
  products: async () => { D.products = await q(sb.from('products').select('*').order('sort')); M.products = new Map(D.products.map(p => [p.id, p])); },
  // stock and purchase costs: office only
  stock: async () => { if (!isBoss()) return; const n = NET.n, l = await q(sb.rpc('stock_levels')); if (newer('stock', n)) D.stock = new Map(l.map(r => [r.product_id, { in: +r.qty_in, out: +r.qty_out, res: +r.reserved, van: +r.van || 0 }])); },
  // goods of the orders that did not reach the shop and are in the cars (0037): the office — all of them, a driver — his own. A base before the update has none
  short: async () => {
    if (!isBoss() && S.role !== 'driver') return; const n = NET.n;
    try { const l = await q(sb.rpc('short_pending')); HAS.short = true; if (newer('short', n)) D.short = l || []; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('short', e); D.short = []; HAS.short = false; }
  },
  receipts: async () => { if (!isBoss()) return; D.receipts = await q(sb.from('receipts').select('*, receipt_items(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(100)); },
  costs: async () => { if (!isBoss()) return; D.costs = new Map((await q(sb.from('product_costs').select('*'))).map(r => [r.product_id, +r.cost])); },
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
  // suppliers and what is owed to them, their payments, written-off goods and stock counts: office only
  // (until the database update is run they do not exist: the stock screen then works as before)
  sup: async () => {
    if (!isBoss()) return; const n = NET.n;
    try {
      const [s, d] = await Promise.all([q(sb.from('suppliers').select('*').order('name')), q(sb.rpc('supplier_debts'))]);
      HAS.sup = true; if (!newer('sup', n)) return;   // (one that began earlier and comes later does not bring the old debt back)
      D.sups = s; D.sdebt = new Map(d.map(r => [r.supplier_id, { b: +r.bought, p: +r.paid, d: +r.debt }])); mnFresh();
    } catch (e) { if (!noTbl(e)) throw e; console.warn('sup', e); D.sups = []; D.sdebt = new Map(); HAS.sup = false; }
  },
  spays: async () => { if (!isBoss()) return; try { D.spays = await q(sb.from('supplier_payments').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(100)); } catch (e) { if (!noTbl(e)) throw e; D.spays = []; } },
  woffs: async () => { if (!isBoss()) return; try { D.woffs = await q(sb.from('write_offs').select('*, write_off_items(*)').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(50)); } catch (e) { if (!noTbl(e)) throw e; D.woffs = []; } },
  counts: async () => { if (!isBoss()) return; try { D.counts = await q(sb.from('stock_counts').select('*, stock_count_items(*)').order('seq', { ascending: false }).limit(20)); } catch (e) { if (!noTbl(e)) throw e; D.counts = []; } },
});
typing({
  '.acr input': () => qbCalc(),   // taking in a van: what is missing, as it is typed
  '.mq': () => { mnErr(''); mnShow(); },
  '.shq': () => { shErr(''); shShow(); },
  '.cnt_o': () => cntWhere(),
  '.cq': t => { // a stock count: the difference as it is typed
    const el = $('.cd', t.closest('.it')), v = t.value.trim(), d = v === '' ? 0 : qn(v) - +t.dataset.h;
    el.className = 'cd ' + (d < 0 ? 'red' : d > 0 ? 'grn' : ''); el.textContent = v === '' || !Number.isFinite(d) ? '' : Math.abs(d) < 0.001 ? '· farq yo\'q' : `· ${d > 0 ? '+' : '−'}${fm(Math.abs(d))}`;
  },
});
changing({
  '#qb_dr': t => qbSheet(t.value),
  // each driver has a paper of his own: what is typed for this one does not go with the next one unasked
  '#sh_dr': async t => { const f = S.sh, to = t.value; if (shIn() !== f.put && !(await ask(`${shName(f.did)}: yozilgan sonlar saqlanmagan, ular o'chadi. Boshqasiga o'tilsinmi?`, 0, ["Ha, o'tish", "Yo'q, qolish"]))) { if (S.sh === f && $('#sh_dr')) $('#sh_dr').value = f.did; return; } if (S.sh === f) shSheet(to); },
});
moneyFields('#pr_price, #pr_cost, #sp_amt');

export { qbBy, qbTot, qbTxt, drvCar, drvShort, shBtn, lowStock, supName, minT, cent };
