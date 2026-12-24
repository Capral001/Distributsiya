import { $, esc, fm, sum, ymd, today, addDays, dFull, tm, opts, RST, RK, monthName, shiftMonth, monthOpts, S, D, HAS, rsn, M, VIEWS, tkDay, buttons, writes, loaders, changing } from './base.js';
import { sb, isBoss, sName, cName, cAddr, noTbl, q, all, write, wSum, wItems, wWho, wDay, toast, ask, openSheet, closeSheet, shHead, busy, staffBy, MO, load, saved, ready, render } from './core.js';
import { pShort, itemsOf, telA, navLinks, pickHtml, itemsHtml, readItems, recalc } from './orders.js';
import { pinLine } from './routes.js';
const drvRetCard = (x, n) => { const c = M.clients.get(x.client_id); return `<div class="card" style="cursor:default"><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : 'Marshrutga kirmagan'}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span><span class="bdg warn">${x.kind === 'exchange' ? 'Almashtirish' : 'Qaytarish'}</span></div>
  <div class="m">${esc(cAddr(c))} · ${esc(x.no)}</div>${c?.phone ? `<div class="m">Tel: ${telA(c.phone)}${c.contact ? ' · ' + esc(c.contact) : ''}</div>` : ''}
  <div class="m">${esc(rItems(x))}${x.reason ? ' · ' + esc(x.reason) : ''}</div>${x.note ? `<div class="m">Izoh: ${esc(x.note)}</div>` : ''}<div class="links" style="margin-top:6px">${navLinks(c)}</div>
  ${pinLine(x.client_id)}<div class="acts"><button class="btn pri" data-a="rtOpen" data-id="${esc(x.id)}">Mollarni olish</button></div></div>`; };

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
  S.od = { id: r?.id || '', seen: r ? r.updated_at || r.created_at : '', client_id: r?.client_id || od?.client_id || preset.client_id || '', pick: '', ro: !edit || !!oid, order_id: oid, ret: true };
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
  await busy(btn, () => write(d.id ? 'retfix' : 'ret', { c: d.client_id, s: recalc(), p, ...(d.id ? { id: d.id, seen: d.seen } : {}) },
    async () => { closeSheet(); toast(done ? 'Olindi' : d.id ? 'Saqlandi' : 'Qaytarish yozildi'); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : [])); render(); }));
}
async function rtFinish(id, btn) {
  const items = readItems(true), r = D.rets.find(x => x.id === id), was = new Map((r?.return_items || []).map(i => [i.product_id, +i.qty]));
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.some(i => i.qty > 0)) return toast("Miqdor kiritilmagan. Qaytarish bo'lmasa, «Bekor qilish»ni bosing", 1);
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lishi mumkin emas", 1);
  const over = items.find(i => i.qty > (was.get(i.product_id) || 0) + 1e-9);
  if (over) return toast(`«${pShort(over.product_id)}»: so'ralgani ${fm(was.get(over.product_id) || 0)}, undan ko'p qabul qilib bo'lmaydi. Ko'proq bo'lsa, ofisga ayting.`, 1);
  await busy(btn, () => write('retfin', { id, seen: S.od?.seen, c: r?.client_id, s: recalc(), p: { id, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), note: $('#r_note').value.trim() } },
    async () => { closeSheet(); toast('Mollar qabul qilindi'); await saved('rets', 'debts', 'stock', ...(HAS.qb ? ['rpend'] : [])); render(); }));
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
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="rtCancelSave" data-id="${esc(r.id)}">Bekor qilish</button></div>`); S.was = r;
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
// what is typed in a return's window, the same from what was sent and from the return; the price only where the office writes it
const seeR = x => { const row = 'created_at' in x, l = x.items || x.return_items || [];
  return { Mijoz: [x.client_id, cName(x.client_id)], Turi: [x.kind, RK[x.kind]], Mahsulotlar: wItems(l), Narxlar: row || isBoss() && !x.order_id ? [JSON.stringify(l.filter(i => +i.qty).map(i => [i.product_id, +i.price]).sort()), l.filter(i => +i.qty).map(i => fm(i.price)).join(', ')] : undefined,
    Sabab: x.reason || '', Izoh: x.note || '', Buyurtma: [x.order_id || '', x.order_id ? "buyurtma bo'yicha" : 'buyurtmasiz'], Dostavshik: 'driver_id' in x ? wWho(x.driver_id) : undefined, Sana: 'date' in x ? wDay(x.date) : undefined,
    Yaroqli: 'restock' in x ? [!!x.restock, x.restock ? 'ha' : "yo'q"] : undefined, Holat: row || 'done' in x ? (row ? x.status === 'done' : x.done) ? 'olindi' : 'kutilmoqda' : undefined }; };
const retTxt = r => [cName(r.client_id), r.no, +r.total ? wSum(r.total) : ''].filter(Boolean).join(', '), bagR = x => JSON.stringify(wItems(x)[0]);
const retW = { rpc: 'save_return', tbl: 'returns', sel: '*, return_items(*)', lists: ['rets', 'debts', 'stock', 'rep', 'rpend', 'rstock'], see: seeR, txt: retTxt, open: id => retSheet(id) };
writes({
  ret: { ...retW, t: 'Qaytarish', twin: w => D.rets.find(r => r.client_id === w.p.client_id && r.kind === w.p.kind && r.status !== 'cancelled' && tkDay(r.created_at) === today() && bagR(r.return_items) === bagR(w.p.items)) },
  // a waiting return changed or taken back: with the version this window showed (the base refuses an older one); mine is what holds what this
  // window sent, whoever's name is on it
  retfix: { ...retW, t: 'Qaytarish', arg: w => ({ p: { ...w.p, seen: w.seen } }), at: r => r.done_at || r.updated_at || r.created_at, act: () => true },
  retfin: { ...retW, t: 'Qaytgan mollarni olish', rpc: 'finish_return', arg: w => ({ p: { ...w.p, seen: w.seen } }), at: r => r.done_at, act: r => r.status === 'done', open: null, fix: "Xato bo'lsa, ofisga ayting.",
    see: x => ({ Mahsulotlar: wItems(x.items || x.return_items), Izoh: x.note || undefined }) },
  rcancel: { step: 1, t: 'Qaytarishni bekor qilish', tbl: 'returns', rpc: 'cancel_return_was', arg: (w, old) => ({ rid: w.id, reason: w.p.reason, was: old?.status ?? null }), lists: ['rets', 'debts', 'stock', 'rep'], act: r => r.status === 'cancelled',
    says: (e, x, w) => x && w.old && x.status !== w.old.status ? `Qaytarish holati shu orada o'zgargan. Bazada — ${RST[x.status] || x.status}. Bekor qilinmadi: oynani yopib, qayta oching.` : '', txt: retTxt, see: x => ({ Sababi: (x.status ? x.cancel_reason : x.reason) || '' }) },
});
buttons({
  // returns
  rtNew: () => retSheet(''),
  rtOpen: id => retSheet(id),
  rtSt(id) { S.f.q.st = id; render(); },
  rtSave: (id, b) => rtSave(b, id === 'done'),
  rtFinish: (id, b) => rtFinish(id, b),
  rtCancel: id => rtCancelSheet(id),
  rtCancelSave: (id, b) => busy(b, async () => { const r = [$('#cr').value, $('#crn').value.trim()].filter(Boolean).join(': ');
    const x = D.rets.find(y => y.id === id);
    await write('rcancel', { id, c: x?.client_id, s: x?.total, p: { reason: r }, old: S.was, ok: 'Qaytarish bekor qilindi' }, async () => { closeSheet(); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : [])); render(); }); }),
  cRet: id => retSheet('', { client_id: id }),
  oRet: id => retSheet('', { order_id: id }),
});
loaders({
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
});
changing({
  '#q_m': t => { S.f.q.m = t.value; load('rets').then(render); },
  '#r_oid': t => { if (t.value) retSheet('', { order_id: t.value }); },
  '#r_kind': t => { $('#r_hint').textContent = rHint(t.value); const rs = $('#r_restock'); if (rs) rs.checked = t.value === 'return'; },
});

export { drvRetCard, rtOrders };
