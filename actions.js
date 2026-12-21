import { $, $$, esc, fm, fmi, num, amt, amt0, sum, today, dFull, tm, opts, PM, monthName, shiftMonth, S, D, HAS, M } from './base.js';
import { sb, sbox, isBoss, sName, cName, priceOf, parseLoc, ymap, errText, q, all, fn, addRow, toast, ask, delDoc, openSheet, closeSheet, tryClose, shHead, busy, track, cam, fillPhotos, load, readIn, saved, tmpOrder, netRetry, render, menuRender, drawerClose, phRender, phShot } from './core.js';
import { shpLoad, shpRender, shpShot, shpNew, mergeSheet, chOpts, chNorm, chainSheet, histSheet, hsDraw, clientSheet, cForm, cDiff, hereOnce, impSheet, impGo, bulkSheet, bulkGo, clientsXls, coSave, actSheet, actShow, actPrint, actXls } from './clients.js';
import { vBadge, ckOpen, ckRender, ckSave, ACTIVE, pShort, debtOf, staffBy, setRange, ordersF, pickHtml, recalc, orderSheet, oSave, deliverSheet, dSave, cancelSheet } from './orders.js';
import { retSheet, rtOrders, rtSave, rtFinish, rtCancelSheet } from './returns.js';
import { jobCids, saveRoute, rtMove, pinSheet, pinSave, splitSheet, splitSave, wkS, wkSet, wkAuto, wkSave, wkUndo, yqOpen, yolTog, yolMv, yolPlan, yolBest, yolClear } from './routes.js';
import { colSheet, colFailSheet, colGot, colFail, colNewSheet, colGive, boxName, mvMode, moveSheet, mvKind, mvSave, IST, issDiff, issFine, issRk, issueSheet, isRes, isSave, isReasonSheet, isFineSheet, isFineSave, issOpen, paySheet, paySave, expSheet, expSave, handSheet, handSave } from './cash.js';
import { qbTot, qbSheet, qbSave, qbOpen, supName, supSheet, supSave, spSheet, spSave, recSheet, recSave, woSheet, woSave, cntSheet, cntSave, prodSheet, prodSave } from './stock.js';
import { eqSheet, eqXls } from './equip.js';
import { staffSheet, archSheet, archGo, archBack, taskSheet, taskSave, taskDoneSheet, salRuleSheet, salRuleSave, salAdjSheet, salAdjSave, salPaySheet, salPaySave } from './staff.js';
import { ordOpen, promoSheet, pmSave, pmDel, grantSheet, grSave, grDel } from './promos.js';
import { planSheet, planTot, planCalc, planCopy, planSave } from './plan.js';
import { H, hPer, hLoad, hTabSet, RD, rdLoad, QR, qrLoad, EF, efLoad, hXls, NP, npLoad, npXls, exportMonth } from './reports.js';
import { REF, refLoad, refSheet, ppSave, tgShopSheet, demoRun, fmBytes, archFill } from './settings.js';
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
export { A };
