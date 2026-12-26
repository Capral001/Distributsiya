import { $, esc, fm, fmi, num, amt, sum, today, addDays, dFull, tkHm, tm, fmDist, dayRange, opts, RL, PM, EXP, monthName, shiftMonth, monthSel, DEV, S, D, HAS, NOREP, rsn, M, VIEWS, tkDay, buttons, writes, loaders, typing, changing, moneyFields } from './base.js';
import { sb, sbox, isBoss, sName, cName, cAddr, noTbl, q, all, newId, write, wPick, wSum, wWho, wDay, errText, toast, ask, openSheet, closeSheet, redraw, afresh, shHead, busy, wMine, simPos, debtOf, staffBy, fmq, isClosed, closedNote, dayBad, dayFld, dayOk, NET, newer, MO, load, readIn, freshen, saved, ready, netDraw, render } from './core.js';
import { hereOnce } from './clients.js';
import { telA, navLinks, pickHtml, limFresh, itemsOf, pShort } from './orders.js';
import { pendingOf, colsOf, pinLine } from './routes.js';
import { RD } from './reports.js';
import { notifyShop } from './settings.js';
import { supName, cent, qbTot, qbTxt, shBtn } from './stock.js';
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
  if (!ready(() => colSheet(id), [], [], null, ['cols', 'debts', 'clients'])) return;
  const x = D.cols.find(y => y.id === id); if (!x || x.status !== 'open') { closeSheet(); render(); return toast('Bu topshiriq yopilgan yoki bekor qilingan', 1); }
  const c = M.clients.get(x.client_id), d = debtOf(x.client_id), v = Math.max(0, Math.min(+x.amount, d));
  openSheet(`${shHead("Qarz yig'ish · " + (c?.name || ''))}<div class="sh-b">
    <section class="kpis"><div class="kpi"><span>Topshirilgan</span><b>${fm(x.amount)}</b><small>so'm</small></div><div class="kpi"><span>Hozirgi qarzi</span><b class="red">${fm(d)}</b><small>so'm</small></div></section>
    ${c?.contact || c?.phone ? `<p style="margin:0">Mas'ul: <b>${esc(c.contact || '—')}</b>${c.phone ? ' · ' + telA(c.phone) : ''}</p>` : ''}${x.note ? `<p class="note" style="margin:0">Ofis: ${esc(x.note)}</p>` : ''}
    <label class="fld"><span>Olingan naqd pul, so'm</span><input id="cl_amt" data-d="${cent(d)}" inputmode="numeric" autocomplete="off" value="${v > 0.5 ? fmi(v) : ''}"></label>
    <p class="mut" style="margin:0;font-size:13px">Faqat naqd pul. Do'kon topshirilgandan ko'p bersa — qarzigacha olsa bo'ladi; kam bersa — borini yozing, qolgani qarz bo'lib qoladi. Pul qo'lingizda hisoblanadi: kechqurun kassaga topshirasiz.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="colNo" data-id="${esc(id)}">Ololmadim</button><button class="btn pri" data-a="colGot" data-id="${esc(id)}">Oldim</button></div>`);
}
function colFailSheet(id) {
  if (!ready(() => colFailSheet(id), [], [], null, ['cols', 'clients'])) return;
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
// the office cancelled it, or the shop's card changed, meanwhile: the sheet closes and the list comes again. The debt is another one now: the sheet shows it
async function colSend(kind, w, done) {
  try { return await write(kind, w, done); }
  catch (e) {
    if (/undan ko'p olib bo'lmaydi|qarzi qolmagan/.test(e?.message || '')) { const r = await afresh(['cols', 'debts'], +$('#cl_amt')?.dataset.d, () => cent(debtOf(w.c)), () => colSheet(w.p.id)); if (r) e.message = `Do'konning qarzi shu orada o'zgardi: ${dfSum(r.was)} edi, endi ${dfSum(r.now)} so'm. Hech narsa yozilmadi: ${r.now > 0.5 ? 'summani tekshirib, yana bosing' : 'pulni olmang, ofisga ayting'}.`; }
    if (!e?.keep && /yopilgan|berilmagan|kartasi o'zgargan/.test(e?.message || '')) { closeSheet(); await load('cols', 'debts').catch(() => { }); render(); } throw e;
  }
}
async function colGot(id, btn) {
  const x = D.cols.find(y => y.id === id); if (!x) return;
  const d = debtOf(x.client_id), v = amt($('#cl_amt')?.value);
  if (Number.isNaN(v)) return toast("Summani to'g'ri yozing, masalan: 1 500 000", 1);
  const a = capDebt(Math.round(v * 100) / 100, d);
  if (!(a > 0)) return toast('Olingan summani kiriting', 1);
  if (a > d + 0.005) { redraw(() => colSheet(id)); return toast(`Do'konning qarzi ${fm(d)} so'm: undan ko'p olib bo'lmaydi`, 1); }   // (the debt may have come since the sheet was opened)
  await busy(btn, async () => {
    if (a < +x.amount - 0.5 && !(await ask(`Topshirilgan ${fm(x.amount)} so'm, olindi ${fm(a)} so'm. Qolgan ${fm(d - a)} so'm qarz bo'lib qoladi. Shunday yozilsinmi?`))) return;
    const p = await colPos(x.client_id);
    await colSend('col', { c: x.client_id, s: a, p: { id, amount: a, ...colLL(p) } }, async () => {
      closeSheet(); toast(`${fm(a)} so'm yozildi: pul qo'lingizda (Kassam)`); await saved('cols', 'debts', 'pays', 'cash', 'clients'); render(); });
  });
}
async function colFail(id, btn) {
  const why = $('#cl_why')?.value, note = ($('#cl_note')?.value || '').trim(); if (!why) return;
  if (why === 'Boshqa sabab' && !note) return toast('Sababini izohga yozing', 1);
  const cid = D.cols.find(y => y.id === id)?.client_id;
  await busy(btn, async () => { const p = await colPos(cid); await colSend('colno', { c: cid, p: { id, reason: why, note, ...colLL(p) } }, async () => { closeSheet(); toast("Yozildi: ofis ko'radi"); await saved('cols', 'clients'); render(); }); });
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
  if (!ready(() => colNewSheet(cid), [], ['debts', 'cols'])) return;   // without the errands a shop that has one already looks free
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
  await busy(btn, () => write('colgive', { c: did, s: sum(items, i => i.amount), p: { driver_id: did, date: d, items } }, async () => { closeSheet(); toast(`${sName(did)}: ${items.length} ta do'kon topshirildi${d > today() ? ` (${dFull(d)})` : ''}`); await saved('cols'); render(); }));
}

/* ---------- money ---------- */
const onHand = id => { const c = D.cash.get(id); return c ? c.got - c.gave : 0; };
const delBtn = (a, id) => `<button class="btn sm danger" data-a="${a}" data-id="${esc(id)}">O'chirish</button>`;
VIEWS.kassa = {
  need: 'boxes boxrep cash cols debts exps hands moves pays fixes iss',
  // read again whenever the section is opened: a salary paid by the owner is not told to the operator's phone, and the page went on showing the old sum
  anew: 'boxes boxrep cash iss',
  html() {
    const m = S.month, by = k => sum(D.pays.filter(p => p.method === k), p => p.amount), inc = by('cash') + by('transfer') + by('click'), xs = sum(D.exps, e => e.amount);
    const hold = D.staff.filter(s => s.role !== 'rahbar' && D.cash.get(s.id) && (D.cash.get(s.id).got || D.cash.get(s.id).gave)).sort((a, b) => onHand(b.id) - onHand(a.id));
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id));
    return `<div class="vh"><h1>Kassa</h1>${HAS.iss ? `<a class="btn" href="#farq">Farqlar${issWait().length ? ` <span class="cnt bad">${issWait().length}</span>` : ''}</a>` : ''}<button class="btn" data-a="kHand">Naqd topshirildi</button><button class="btn" data-a="kExp">+ Xarajat</button><button class="btn pri" data-a="kPay">+ To'lov</button></div>
      <div class="tools">${monthSel()}</div>${closedNote(m)}${issAlert()}
      <section class="kpis"><div class="kpi"><span>Naqd</span><b>${fm(by('cash'))}</b></div><div class="kpi"><span>O'tkazma</span><b>${fm(by('transfer'))}</b></div><div class="kpi"><span>Click / Payme</span><b>${fm(by('click'))}</b></div>
      <div class="kpi"><span>Tushum − xarajat</span><b class="acc">${fm(inc - xs)}</b><small>Tushum ${fm(inc)} · xarajat ${fm(xs)}${S.role === 'operator' && HAS.task ? ' (ish haqisiz)' : ''}</small></div></section>
      ${boxesHtml()}
      <section class="sec"><h2>Xodimlar qo'lidagi naqd pul</h2><p class="sub">Yig'ilgan naqd minus kassaga topshirilgan, butun davr uchun</p>
      ${hold.length ? `<table class="stack"><thead><tr><th>Xodim</th><th class="n">Yig'gan naqd</th><th class="n">Topshirgan</th><th class="n">Qo'lida</th><th></th></tr></thead><tbody>${hold.map(s => { const c = D.cash.get(s.id), h = c.got - c.gave;
        return `<tr><td><b>${esc(s.name)}</b> <small>${RL[s.role]}</small></td><td class="n">${fm(c.got)}</td><td class="n">${fm(c.gave)}${lostOf(s.id) ? `<br><small class="mut">shundan yo'qolgan: ${dfSum(lostOf(s.id))}</small>` : ''}</td><td class="n"><b class="${h > 0.5 ? 'red' : ''}">${fm(h)}</b>${openLeft(s.id) ? `<br><a class="red" href="#farq"><small class="red">ochiq farq: ${dfSum(openLeft(s.id))}</small></a>` : ''}</td><td>${h > 0.5 ? `<button class="btn sm" data-a="kHand" data-id="${esc(s.id)}">Qabul qildim</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Hali hech kim naqd yig\'magan</p>'}</section>
      <section class="sec"><h2>Qarzdor do'konlar</h2><p class="sub">Jami qarz: <b>${fm(sum(debtors, c => debtOf(c.id)))}</b> so'm · ${debtors.length} ta do'kon</p>${HAS.col && debtors.length ? `<div class="acts" style="margin:0 0 10px"><button class="btn pri" data-a="colNew">Inkassatsiya topshirish</button></div>` : ''}
      ${debtors.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Agent</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th><th></th></tr></thead><tbody>${debtors.slice(0, 50).map(c => `<tr><td><b>${esc(c.name)}</b><br><small>${esc([c.district, c.phone].filter(Boolean).join(' · '))}</small>${colBadge(c.id)}</td><td>${c.agent_id ? esc(sName(c.agent_id)) : '—'}</td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n"><b class="red">${fm(debtOf(c.id))}</b></td><td><button class="btn sm" data-a="kPay" data-id="${esc(c.id)}">To'lov</button></td></tr>`).join('')}</tbody></table>${debtors.length > 50 ? '<p class="mut">Eng katta 50 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Qarzdor do\'kon yo\'q</p>'}</section>
      ${HAS.col ? colOfficeHtml() : ''}
      <section class="sec"><h2>To'lovlar · ${monthName(m)}</h2>${D.pays.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Mijoz</th><th>Usul</th><th>Kim oldi / qayerga</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.pays.slice(0, 300).map(p => `<tr><td>${dFull(p.date)}</td><td>${esc(cName(p.client_id))}${p.note ? `<br><small>${esc(p.note)}</small>` : ''}</td><td>${esc(PM[p.method] || p.method)}</td><td>${p.staff_id && p.method === 'cash' ? esc(sName(p.staff_id)) : D.boxes.length ? esc(boxOf(p.cashbox_id, p.method)) : p.staff_id ? esc(sName(p.staff_id)) : 'Ofis'}</td><td class="n">${fm(p.amount)}</td><td>${delBtn('kPayDel', p.id)}</td></tr>`).join('')}</tbody></table>${D.pays.length > 300 ? '<p class="mut">Oxirgi 300 tasi ko\'rsatildi.</p>' : ''}` : '<p class="empty">Bu oyda to\'lov yo\'q</p>'}</section>
      <section class="sec"><h2>Xarajatlar · ${monthName(m)}</h2>${D.exps.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Turi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.exps.map(e => `<tr><td>${dFull(e.date)}</td><td>${esc(e.category)}${e.staff_id ? `<br><small class="mut">${esc(sName(e.staff_id))}${e.salary_month && e.salary_month !== e.date.slice(0, 7) ? ` · ${monthName(e.salary_month)} uchun` : ''}</small>` : ''}${e.driver_id ? `<br><small class="mut">Mashina: ${esc(sName(e.driver_id))}${e.liters ? ` · ${String(+e.liters).replace('.', ',')} l` : ''}</small>` : ''}</td><td>${esc(e.note || '')}${D.boxes.length ? `<br><small class="mut">${esc(boxOf(e.cashbox_id, 'cash'))}</small>` : ''}${fixHtml(e.id)}</td><td class="n">${fm(e.amount)}</td><td>${lostExp(e.id) ? LOSTB : e.staff_id && S.role !== 'rahbar' ? '' : `<div class="tools" style="flex-wrap:nowrap">${e.staff_id ? '' : `<button class="btn sm" data-a="kExpEdit" data-id="${esc(e.id)}">O'zgartirish</button>`}${delBtn('kExpDel', e.id)}</div>`}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jami</td><td></td><td></td><td class="n">${fm(xs)}</td><td></td></tr></tfoot></table>` : '<p class="empty">Bu oyda xarajat kiritilmagan</p>'}</section>
      ${D.hands.length ? `<section class="sec"><h2>Kassaga topshirilgan naqd · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Sana</th><th>Kim topshirdi</th><th>Kim qabul qildi</th><th>Izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${esc(sName(h.staff_id))}</td><td>${h.created_by ? esc(sName(h.created_by)) : '—'}${D.boxes.length ? `<br><small class="mut">${esc(boxOf(h.cashbox_id, 'cash'))}</small>` : ''}</td><td>${(esc(h.note || '') + handWhy(h) + fixHtml(h.id)).replace(/^<br>/, '')}</td><td class="n">${fm(h.amount)}</td><td>${h.lost ? LOSTB : `<div class="tools" style="flex-wrap:nowrap"><button class="btn sm" data-a="kHandEdit" data-id="${esc(h.id)}">O'zgartirish</button>${delBtn('kHandDel', h.id)}</div>`}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${movesHtml()}`;
  },
  after: () => fixFill(),
};
// a handover of less than was due: why; money written off by the owner: no money came
const LOSTB = `<a class="bdg warn" href="#farq" title="«Farqlar» bo'limida o'zgartiriladi">Yo'qolgan</a>`;
const handWhy = h => h.why_kind ? `<br><small>Kam topshirdi${h.had != null ? ` (kerak edi ${dfSum(h.had)})` : ''}: <b>${esc(h.why_kind)}</b>${h.why ? ' — ' + esc(h.why) : ''}</small>` : '';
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
    ${cur ? `<p class="mut" style="font-size:13px">«Sanoq»: kassadagi jami pulni sanab yozing, ortiqcha yoki kamomadni ilova o'zi topadi${HAS.iss ? ' va «Farqlar»ga yozadi' : ''}. Birinchi marta shu bilan boshlang'ich qoldiqni kiritasiz.</p>` : ''}</section>`;
}
function movesHtml() {
  if (!D.moves.length) return '';
  return `<section class="sec"><h2>Kassalar o'rtasida va boshqa pul harakatlari · ${monthName(S.month)}</h2><table class="stack"><thead><tr><th>Sana</th><th>Qayerdan</th><th>Qayerga</th><th>Sabab, izoh</th><th class="n">Summa</th><th></th></tr></thead><tbody>
    ${D.moves.map(x => `<tr><td>${dFull(x.date)}</td><td>${x.from_id ? esc(boxName(x.from_id)) : '<span class="mut">tashqaridan</span>'}</td><td>${x.to_id ? esc(boxName(x.to_id)) : '<span class="mut">tashqariga</span>'}</td><td>${moveWhy(x)}${x.created_by ? `<br><small class="mut">${esc(sName(x.created_by))}</small>` : ''}${fixHtml(x.id)}</td><td class="n">${fm(x.amount)}</td><td>${issOf(x.id)
      ? `<a class="bdg ${IST[issOf(x.id).status][0]}" href="#farq" title="«Farqlar» bo'limida o'zgartiriladi">Kassa farqi</a>`
      : `<div class="tools" style="flex-wrap:nowrap"><button class="btn sm" data-a="mvEdit" data-id="${esc(x.id)}">O'zgartirish</button>${delBtn('mvDel', x.id)}</div>`}</td></tr>`).join('')}</tbody></table></section>`;
}
const moveWhy = x => [x.reason_kind && `<b>${esc(x.reason_kind)}</b>`, x.note && esc(x.note)].filter(Boolean).join(' — ');
const MV = { move: "Kassadan kassaga o'tkazish", in: 'Kassaga pul kiritildi', out: 'Kassadan pul olindi', fix: 'Sanoq: kassadagi haqiqiy pul' };
// why money was taken out or put in: a list of its own for each (0035). «Boshqa» — with words
const MVR = { in: ['cash_in', 'Pul nega kiritildi'], out: ['cash_out', 'Pul nega olindi'] };
// how the difference of a count is written: the first one of an unused box is its opening sum, every other one is a case («Farqlar»)
function mvDiff() {
  const i = $('#mv_real'), el = $('#mv_d'); if (!i || !el) return;
  const v = i.value.trim(), a = amt(v), d = cent(a - +i.dataset.bal);
  el.className = 'note' + (d > 0 ? ' grn' : d < 0 ? ' red' : '');
  el.textContent = v === '' || !(a >= 0) ? 'Kassadagi pulni sanab, jami summani yozing.' : i.dataset.first === '1' ? `Boshlang'ich qoldiq: ${dfSum(a)} so'm. Shundan keyin ilova o'zi hisoblaydi.` : !d ? "Farq yo'q: hisob to'g'ri."
    : `${d > 0 ? `Ortiqcha (hisobdan ko'p): +${dfSum(d)}` : `Kamomad (hisobdan kam): −${dfSum(-d)}`} so'm — ${HAS.iss ? "«Farqlar»ga qizil bo'lib yoziladi, sababini keyingi oynada tanlaysiz." : d > 0 ? "kassaga kirim bo'lib yoziladi." : "kassadan chiqim bo'lib yoziladi."}`;
}
/* after this paper a box holds less than nothing: asked, with the balance the server gives now. It is not forbidden: what came to the bank is written later, as a rule.
   now, was — what the paper takes from each box, and what it took before it was changed: [box (none — the main one for cash), sum]; what it brings goes with a minus */
const takes = (tbl, x) => !x ? [] : tbl === 'cash_moves' ? [[x.from_id, +x.amount], [x.to_id, -x.amount]].filter(l => l[0]) : tbl === 'payments' ? x.method === 'cash' && x.staff_id ? [] : [[x.cashbox_id || defBox(x.method)?.id, -x.amount]] : [[x.cashbox_id, tbl === 'handovers' ? -x.amount : +x.amount]];
async function boxMinus(now, was = []) {
  const m = new Map(), l = []; for (const [list, k] of [[now, 1], [was, -1]]) for (const [b, v] of list) { const id = b || defBox('cash')?.id; if (id) m.set(id, (m.get(id) || 0) + k * v); }
  for (const [id, v] of m) if (v > 0.004) { const b = await Promise.race([q(sb.rpc('cashbox_balance', { box: id })).then(Number, () => NaN), new Promise(r => setTimeout(r, 8e3, NaN))]); if (cent(b - v) < 0) l.push(`${boxName(id)}da ${dfSum(b - v)} so'm qoladi.`); }
  return l.join(' ');   // (the balance does not come: the writing itself says what is wrong)
}
const delMinus = async (tbl, x) => { const t = await boxMinus([], takes(tbl, x)); return t && ' ' + t; };   // a paper that brought money is deleted
// (sent already and not answered: it may be in the balance; the base is asked about it first)
async function boxAsk(kind, tbl, now, was) { if (S.wr?.[kind]?.sent) return true; const t = await boxMinus(takes(tbl, now), takes(tbl, was)); return !t || ask(`${t} Yozilsinmi?`); }
async function moveSheet(kind, bid = '', x = null) {
  // a count needs the month's figures of the box (is it its opening sum?); the others only the list of boxes
  if (!ready(() => { const y = x && D.moves.find(m => m.id === x.id); if (!x || y) moveSheet(kind, bid, y || null); }, [...(kind === 'fix' ? ['boxes', 'boxrep'] : []), ...(x ? ['moves'] : [])], ['boxes', 'reasons', ...(kind === 'fix' ? ['iss'] : [])], null, ['boxrep', ...(x ? ['fixes'] : [])])) return;   // (a count: whether its difference is a case)
  const kn = MO.boxrep === S.month, bal = id => (D.boxrep.get(id) || { b1: 0 }).b1, lo = D.boxes.filter(b => b.active || b.id === x?.from_id || b.id === x?.to_id).map(b => [b.id, `${b.name} · ${kn ? fm(bal(b.id)) : '—'}`]);
  // a count is checked against the box's balance today, worked out on the server; a box with no money and nothing
  // in or out this month or before gets its opening sum
  let now = 0, first = false;
  if (kind === 'fix') {
    try { now = +(await q(sb.rpc('cashbox_balance', { box: bid }))); } catch (e) { return toast(e.message, 1); }
    const r = D.boxrep.get(bid); first = Math.abs(now) < 0.005 && !(r && (Math.abs(r.b0) > 0.005 || r.inc > 0.005 || r.out > 0.005));
  }
  openSheet(`${shHead(x ? "O'zgartirish: " + MV[kind] : MV[kind])}<div class="sh-b">
    ${kind === 'fix' ? `<p class="note" style="margin:0"><b>${esc(boxName(bid))}</b>: hisob bo'yicha bugun <b>${dfSum(now)}</b> so'm.${first ? " Bu kassada hali pul yozilmagan: hozir undagi pulni yozsangiz, boshlang'ich qoldiq bo'ladi." : ''}</p>
      <label class="fld"><span>Kassada haqiqatda bor, so'm</span><input id="mv_real" inputmode="numeric" data-bal="${now}" data-first="${first ? 1 : 0}"></label>
      <p class="note" id="mv_d" role="status" style="margin:0"></p>`
    : `${kind !== 'in' ? `<label class="fld"><span>Qayerdan</span><select id="mv_from">${opts(lo, x ? x.from_id || '' : bid || defBox('cash')?.id || '', 'Tanlang')}</select></label>` : ''}
      ${kind !== 'out' ? `<label class="fld"><span>Qayerga</span><select id="mv_to">${opts(lo, x ? x.to_id || '' : kind === 'in' ? bid || defBox('cash')?.id || '' : '', 'Tanlang')}</select></label>` : ''}
      <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="mv_amt" inputmode="numeric" value="${x ? esc(String(+x.amount)) : ''}"></label>${dayFld('mv_date', x?.date)}</div>`}
    ${!HAS.far || !MVR[kind] ? '' : x ? `<p style="margin:0">${MVR[kind][1]}: <b>${esc(x.reason_kind || "yozilmagan (yangilanishdan oldingi yozuv)")}</b>. <small class="mut">Sababi o'zgarmaydi: xato bo'lsa, yozuvni o'chirib, qaytadan yozing.</small></p>`
      : `<label class="fld"><span>${MVR[kind][1]}</span><select id="mv_rk">${opts(rsn(MVR[kind][0]).map(r => [r, r]), '', 'Tanlang')}</select></label>`}
    ${kind === 'fix' && HAS.iss && !first ? '' : `<label class="fld"><span>Izoh${MVR[kind] ? ': kim, nima uchun' : ''}</span><input id="mv_note" value="${esc(x ? x.note || '' : kind === 'fix' ? (first ? "Boshlang'ich qoldiq" : "Sanoq bo'yicha tuzatish") : '')}"></label>`}
    ${kind === 'out' ? '<p class="mut" style="margin:0;font-size:13px">Xarajat bo\'lsa, «+ Xarajat» bilan yozing: u foyda hisobiga kiradi. Bu yerda: rahbar olgan pul, qarzni qaytarish va shu kabilar.</p>' : ''}
    ${kind === 'in' ? '<p class="mut" style="margin:0;font-size:13px">Do\'kon to\'lovi bo\'lsa, «+ To\'lov» bilan yozing: u do\'kon qarzini kamaytiradi. Bu yerda: rahbar kiritgan pul, olingan qarz va shu kabilar.</p>' : ''}
    ${x ? fixWhy(x.id) : ''}</div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="mvSave" data-id="${kind}|${esc(bid)}|${esc(x?.id || '')}">Saqlash</button></div>`); S.was = x; mvDiff();
}
// a money move's kind follows its boxes: both — between boxes, only "to" — money put in, only "from" — taken out
const mvKind = x => x.from_id && x.to_id ? 'move' : x.to_id ? 'in' : 'out';
async function mvSave(key, btn) {
  const [kind, bid, eid] = key.split('|'); let row;
  if (kind === 'fix') {
    const real = amt($('#mv_real').value); if (!(real >= 0)) return toast("Summani to'g'ri yozing", 1);
    const bal = +$('#mv_real').dataset.bal, diff = cent(real - bal), note = $('#mv_note')?.value.trim(), first = $('#mv_real').dataset.first === '1';
    if (diff === 0) { closeSheet(); return toast("Farq yo'q: hisob to'g'ri"); }
    if (!first && HAS.iss) return busy(btn, () => countSave(bid, bal, real));
    if (!(await ask(first ? `${boxName(bid)}: boshlang'ich qoldiq ${fm(real)} so'm. Saqlansinmi?`
      : `${boxName(bid)}: ${diff > 0 ? `ortiqcha (hisobdan ko'p) ${fm(diff)} so'm` : `kamomad (hisobdan kam) ${fm(-diff)} so'm`}. Yozilsinmi?`))) return;
    // the server checks the balance again and writes the difference (refused if the balance changed meanwhile)
    return busy(btn, async () => { try { return await write('cashcount', { id: bid, s: real, p: { counted: real, seen: diff, note: note || null }, ok: 'Saqlandi' }); }
      catch (e) { if (!first || !/«Farqlar»ga/.test(e.message)) throw e; return countSave(bid, bal, real); } });   // (it had papers before this month, though it is empty now: no opening sum any more)
  } else {
    const a = amt($('#mv_amt').value); if (!(a > 0)) return toast('Summani kiriting', 1);
    const date = dayOk('#mv_date'); if (!date) return;
    row = { amount: a, date, note: $('#mv_note').value.trim() || null, from_id: $('#mv_from')?.value || null, to_id: $('#mv_to')?.value || null }; const rk = $('#mv_rk');
    if (kind !== 'in' && !row.from_id) return toast('Qayerdan: kassani tanlang', 1);
    if (kind !== 'out' && !row.to_id) return toast('Qayerga: kassani tanlang', 1);
    if (row.from_id && row.from_id === row.to_id) return toast("Kassaning o'ziga o'tkazib bo'lmaydi", 1);
    if (rk && !rk.value) return toast(`${MVR[kind][1]} — sababini tanlang`, 1); if (rk) row.reason_kind = rk.value;
    if ((row.reason_kind || S.was?.reason_kind) === 'Boshqa' && (row.note || '').length < 3) { $('#mv_note').focus(); return toast("«Boshqa» bo'lsa, izohga sababini yozing", 1); }
    if (kind !== 'move' && !rk && !S.was?.reason_kind && !row.note) return toast('Izohga kim va nima uchun ekanini yozing', 1);
  }
  const end = async () => { closeSheet(); toast(eid ? "O'zgartirildi" : 'Saqlandi'); await saved('moves', 'boxrep', ...(eid ? ['fixes'] : [])); render(); };
  if (eid) return docFix(btn, 'movefix', eid, row, end);
  await busy(btn, async () => { if (await boxAsk('move', 'cash_moves', row)) await write('move', { s: row.amount, p: row }, end); });
}
// a box counted with a difference: the case is written at once, red — closing the next window does not make it go away; there only the reason and the people are added
async function countSave(bid, bal, real) {
  const d = cent(real - bal), t = `${boxName(bid)}: hisob bo'yicha ${dfSum(bal)}, sanaganda ${dfSum(real)} so'm — ${d < 0 ? 'kamomad' : 'ortiqcha'} ${dfSum(Math.abs(d))} so'm.`;
  if (!S.wr?.issue?.sent && !(await ask(`${t} Kassa shunga tuzatiladi, farq «Farqlar»ga qizil bo'lib yoziladi${S.role === 'rahbar' ? '' : ": uni faqat rahbar o'chira oladi"}. Yozilsinmi?`))) return;
  return write('issue', { s: d, p: { id: null, box: bid, date: today(), expected: bal, actual: real, count: true } }, async id => { closeSheet(); toast('Farq yozildi. Endi sababini tanlang.'); await saved('iss', 'moves', 'boxrep'); render(); noteSheet(id); });
}

/* ---------- the differences: of a box, and of a person who handed in less than he had (0035) ---------- */
// red: no reason yet (the operator or the owner picks it); yellow: waits for the owner's check; green: settled.
// A fine is the owner's own step, with a comment, at any time.
// tur: the box's one is its sum at once, whatever is decided. The other one the base works out from the person's documents: left_sum — what is still missing (it lies on his
// hands), lost_sum — what the owner has written off by two documents, lost_id and lost_exp. Brought in full, it is settled by itself
// goods (0037): an order the shop did not get in full, or not at all. Its sums are by the prices of the order, and only of the goods that are missing; it closes by itself when all of them
// are back in the warehouse, or gone out with the order again
// goods too (0039), each with its paper (doc_id): what a driver has not brought in the evening (ret_accepts) — on him, by the price the shop was paid back; what a count did not find
// (stock_counts) — on nobody, by what it cost. Their sums are of the paper; the base opens and closes the one of a count by itself
const TUR = { kassa: 'Kassa', topshirish: 'Pul topshirish', yetkazish: 'Mol yetkazish', qaytarish: 'Qabulda kam', sanoq: 'Sanoqda kam' };
const turOn = k => k === 'yetkazish' ? HAS.short : k === 'qaytarish' || k === 'sanoq' ? HAS.sq : true;
const issTur = x => x.tur || 'kassa', isBox = x => issTur(x) === 'kassa', isMol = x => issTur(x) === 'yetkazish', isAcc = x => issTur(x) === 'qaytarish', isCnt = x => issTur(x) === 'sanoq', isDoc = x => isAcc(x) || isCnt(x), isGoods = x => isMol(x) || isDoc(x), issWhere = x => isBox(x) ? boxName(x.cashbox_id) : TUR[issTur(x)] || 'Farq';
const IST = { new: ['bad', 'Qizil', 'Sababi yozilmagan'], explained: ['warn', 'Sariq', 'Rahbar tekshiruvini kutmoqda'], resolved: ['ok', 'Yashil', 'Hal qilingan'] };
// what stands of it now: less than nothing — it is missing. issRaw: as its document says
const issRaw = x => cent(+x.actual - +x.expected), issDiff = x => isBox(x) || isDoc(x) ? issRaw(x) : -(+x.lost_sum || +x.left_sum || 0) || 0;
const ISSN = ['iss', 'boxes', 'short', 'racc', 'counts'];   // the lists a card of a case is told by
const issDoc = (tur, id) => D.iss.find(x => x.tur === tur && x.doc_id === id);
// a shortage of goods that were bought for nothing, by the base: no sum of it, and it is not «nought» — settled or not. Nought it is when papers written later have explained all of it: its
// count's lines say so; of an old count, that is not in the list, the case itself — the base has closed it (nobody's name is on it), or it had a sum when it was opened
const cntGone = x => { const c = D.counts.find(y => y.id === x.doc_id), done = x.status === 'resolved';
  return c ? !(c.stock_count_items || []).some(i => i.known && +i.actual < +i.expected) : done && !x.resolved_by || +x.first_expected !== +x.first_actual && (done || !!x.fine); };
const noCost = x => isCnt(x) && !issRaw(x) && !cntGone(x), issV = x => noCost(x) ? "tannarx yo'q" : `${dfSum(Math.abs(issDiff(x)))} so'm`;
// money and goods are never one sum: { pul, mol } — what is missing
const kamOf = l => { const k = f => sum(l.filter(x => issDiff(x) < 0 && f(x)), x => -issDiff(x)); return { pul: k(x => !isGoods(x)), mol: k(isGoods) }; }, kamTxt = k => [k.pul && `pul ${dfSum(k.pul)} so'm`, k.mol && `mol ${dfSum(k.mol)} so'm`].filter(Boolean).join(', ');
// a period: the cases of its own days, and those of the days before it that were open when it began. These are shown and marked (issSince), and are in no sum of it: they are in the sums of their own month
const issIn = (from, to) => D.iss.filter(x => x.date >= from && x.date <= to), issCarry = from => D.iss.filter(x => x.date < from && (x.status !== 'resolved' || x.resolved_at && tkDay(x.resolved_at) >= from));
const issSince = x => { const m = monthName(x.date.slice(0, 7)).toLowerCase().replace(' ' + today().slice(0, 4), ''); return x.status === 'resolved' ? `${m}dan ochiq edi, hal qilindi ${dFull(tkDay(x.resolved_at))}` : `ochiq, ${m}dan`; };
// of one person: what of the cash on his hands is an open case, and what was written off. The paper of a write-off is changed only with its case
// a box: what a count did not find may be written off too (0040). One line takes the button away, should the owner say no
const BOX_LOST = true, isLoss = x => !!(x.lost_id || x.lost_move), boxLoss = x => BOX_LOST && !!HAS.oy && isBox(x) && issDiff(x) < 0 && !x.lost_move, lossOf = x => isBox(x) ? cent(+x.expected - +x.actual) : cent(x.left_sum);
const openLeft = sid => +D.iss.find(x => x.tur === 'topshirish' && x.staff_id === sid && x.status !== 'resolved')?.left_sum || 0;
const lostOf = sid => sum(D.iss.filter(x => x.tur === 'topshirish' && x.staff_id === sid && x.lost_id), x => +x.lost_sum), lostExp = id => D.iss.some(x => x.lost_exp === id);
// the goods of a case that are still in the car, and whether anything of it is still missing
const molOf = x => D.short.filter(y => y.issue_id === x.id), issLeft = x => isDoc(x) ? false : isMol(x) ? molOf(x).length > 0 || +x.left_sum > 0 : +x.left_sum >= 1;
const issOf = moveId => D.iss.find(x => x.move_id === moveId || x.lost_move === moveId);
const issFine = x => x.fine ? +x.fine : 0;
/* a fine (0040): it is taken by itself from the salary of the month it was put in; put before that update — from none; of a month that is closed since — it stays as it is.
   fineOn: whom it may be put on — not the owner, who has no salary. fineIdle: it stands though nothing is missing any more, and is taken all the same */
const fineLock = x => !!(HAS.oy && x.fine && x.fine_month && isClosed(x.fine_month)), fineOn = x => [x.driver_id, x.agent_id, x.taker_id].find(i => i && M.staff.get(i)?.role !== 'rahbar') || '';
const fineIdle = x => !!(HAS.oy && x.fine && x.fine_month && !isClosed(x.fine_month)) && (isCnt(x) ? !issRaw(x) && cntGone(x) : x.status !== 'resolved' && (isBox(x) ? issRaw(x) > 0 : isAcc(x) ? false : !issLeft(x)));
const fineAt = x => !HAS.oy || !x.fine ? '' : x.fine_month ? `${monthName(x.fine_month)} ish haqidan` : "yangilanishgacha yozilgan, ish haqidan o'zi ushlanmaydi";
function fineWay(x, who) {
  const s = M.staff.get(who), cur = today().slice(0, 7), m = x.fine ? x.fine_month : cur, n = m && monthName(m); if (!HAS.oy) return "Ish haqidan ushlab qolish uchun uni «Ish haqi»da ham yozing.";
  if (fineLock(x)) return `Bu jarima ${n} ish haqida hisoblangan, u oy yopilgan: summasi va kim to'lashi endi o'zgarmaydi. Farqini «Ish haqi»da ochiq oyga bonus yoki ushlanma qilib yozing.`;
  if (s?.role === 'rahbar') return "Rahbarning ish haqi yo'q: bu jarima hech qayerdan ushlanmaydi."; if (!m) return "Bu jarima yangilanishgacha yozilgan: ish haqidan o'zi ushlanmaydi. O'zi ushlansin desangiz, avval olib tashlang, keyin qaytadan yozing.";
  return `${n} ish haqidan o'zi ushlanadi: «Ish haqi»da qayta yozilmaydi. Sig'magani keyingi oyga qarz bo'lib o'tadi.${m !== cur ? " Summasini o'zgartirsangiz ham oyi o'zgarmaydi." : ''}${s && !s.active ? ` ${s.name} arxivda: ${n}da ishlagan kuni bo'lmasa, hech narsa ushlanmaydi va qarz siz kechmaguningizcha turadi.` : ''}`;
}
/* the base asks (0040): is the fine the same sum that is written off the salary by hand already, or the other way round? One block for both windows, the fine and «Bonus / ushlanma»
   (oylik.js): what is typed stays; «the same» — nothing is written, «another» — it is sent again with that answer. Another sum or person: the question is not there any more */
const oyBox = '<div class="over" id="oy_q" hidden></div>', oyOff = () => { const q = $('#oy_q', sbox); S.oyq = ''; if (q) q.hidden = true; };
const oySays = e => { let d = null; try { d = JSON.parse(e.details); } catch (x) { } S.oyq = d?.jarima ? e.message : ''; return S.oyq ? 'Oynadagi savolga javob bering. Hech narsa saqlanmadi.' : ''; };
function oyAsk(id, again, no, yes, act = 'oyNo', more = '') {
  const q = $('#oy_q', sbox), i = (S.oyq || '').indexOf('?') + 1; if (!q || !i) return;
  q.innerHTML = `<b>${esc(S.oyq.slice(0, i))}</b><div>${esc(S.oyq.slice(i).trim())}.${more ? ' ' + esc(more) : ''}</div><div class="tools" style="margin:0"><button class="btn" type="button" data-a="${act}" data-id="${esc(id)}">${no}</button><button class="btn" type="button" data-a="${again}" data-id="${esc(id)}">${yes}</button></div>`;
  q.hidden = false; S.oyq = ''; q.scrollIntoView({ block: 'center' });
}
const issRk = x => x.reason_kind || (x.status !== 'new' && x.reason ? 'Boshqa' : '');
const ddm = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
// what waits for this person: the owner — red and yellow cases, the operator — red ones
const issWait = () => D.iss.filter(x => x.status === 'new' || (x.status === 'explained' && S.role === 'rahbar'));
// a staff list for a choice: those working in these roles, and the one already chosen
const stOpts = (roles, cur) => D.staff.filter(s => (s.active && (!roles || roles.includes(s.role))) || s.id === cur).map(s => [s.id, s.name + (roles ? '' : ` (${RL[s.role] || s.role})`)]);
// the office's list of reasons, and the case's own if it was taken off the list since
const issRsn = (cur, x) => [...new Set([...rsn(!x || isBox(x) ? 'cash' : isMol(x) ? 'short' : isAcc(x) ? 'accept' : isCnt(x) ? 'count_less' : 'hand'), ...(cur ? [cur] : [])])].map(r => [r, r]);
// the month of a case is closed: its reason, fine and decision are still written; its sums, who was at the box and the words of the count are not (the base: cash_issues_lock)
const issShut = x => isClosed(x.date.slice(0, 7)), shutSay = (x, t) => `${monthName(x.date.slice(0, 7))} yopilgan: ${t}`;
// a paper that was forgotten: written now, it would be taken off once more (the difference has taken it off already)
const issOnce = x => isBox(x) ? `<p class="note" style="margin:0">To'lov yoki xarajat yozilmay qolgan bo'lsa: avval rahbar ${issShut(x) ? "Sozlamalarda oyni qayta ochadi, shu farqni o'chiradi" : "shu farqni o'chiradi"}, keyin hujjat yoziladi. Aks holda bitta pul ikki marta hisoblanadi.</p>` : '';
const SHUTW = "bu oyning farqida faqat sababi, jarima va hal qilish yoziladi. Summasini tuzatish kerak bo'lsa, rahbar Sozlamalarda oyni qayta ochadi.";
function issueSheet(x) {
  if (issShut(x)) return toast(shutSay(x, SHUTW), 1);
  if (!ready(() => { const y = D.iss.find(i => i.id === x.id); if (y) issueSheet(y); }, ['iss'], ['boxes', 'reasons'])) return;
  const kind = issDiff(x) < 0 ? 'short' : 'over', fix = !!x.counted, off = fix ? ' disabled' : '', ro = fix ? ' readonly' : '';
  S.iss = { id: x.id, rk: x.reason_kind || '', rs: x.reason || '' };
  openSheet(`${shHead("Kassa farqini o'zgartirish")}<div class="sh-b">
    <div class="seg" id="is_kind" data-kind="${kind}" role="group" aria-label="Farq turi"><button data-a="isKind" data-id="short" class="${kind === 'short' ? 'on' : ''}"${off}>Kam chiqdi (kamomad)</button><button data-a="isKind" data-id="over" class="${kind === 'over' ? 'on' : ''}"${off}>Ko'p chiqdi (ortiqcha)</button></div>
    ${fix ? `<p class="note" style="margin:0">Bu farq kassani sanab yozilgan: kassa, sana va summalar o'zgarmaydi. Xato bo'lsa, rahbar uni o'chirib, kassani qayta sanaydi.</p>` : ''}
    <div class="row2"><label class="fld"><span>Kassa</span><select id="is_box"${off}>${boxOpts(x.cashbox_id)}</select></label>${dayFld('is_date', x.date, fix)}</div>
    <div class="row2"><label class="fld"><span>Qancha bo'lishi kerak edi, so'm</span><input id="is_ex" inputmode="numeric" value="${esc(String(+x.expected))}"${ro}></label><label class="fld"><span>Haqiqatda qancha chiqdi, so'm</span><input id="is_ac" inputmode="numeric" value="${esc(String(+x.actual))}"${ro}></label></div>
    <p class="note" id="is_res" style="margin:0"></p>${issWho(x, x.taker_id)}
    <label class="fld"><span>Nima bo'ldi (izoh)</span><input id="is_note" value="${esc(x.note || '')}"></label>
    <label class="fld"><span>Sabab — tanlansa, farq qizildan sariqqa o'tadi</span><select id="is_rk">${opts(issRsn(x.reason_kind), x.reason_kind || '', 'Hali tanlanmagan (qizil)')}</select></label>
    <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><textarea id="is_rs" rows="2" maxlength="300">${esc(x.reason || '')}</textarea></label>
    </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isSave">Saqlash</button></div>`); S.was = x;
  isRes();
}
const issWho = (x, taker) => `
    <h3 style="margin:6px 0 0">Kim bilan bog'liq</h3>
    <div class="row2"><label class="fld"><span>Dostavshik</span><select id="is_dr">${opts(stOpts(['driver'], x.driver_id), x.driver_id || '', "Yo'q")}</select></label><label class="fld"><span>Agent</span><select id="is_ag">${opts(stOpts(['agent'], x.agent_id), x.agent_id || '', "Yo'q")}</select></label></div>
    <label class="fld"><span>Kassani kim qabul qildi</span><select id="is_tk">${opts(stOpts(null, taker), taker || '', "Ko'rsatilmagan")}</select></label>`;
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
  if (issShut(S.was) && !S.wr?.issfix?.sent) return toast(shutSay(S.was, SHUTW), 1);   // (closed while the window was open; what was sent before is looked for first)
  const { ok, ex, ac, kind, d } = isVals();
  if (!ok) return toast('Ikkala summani yozing', 1);
  if (!d) return toast("Farq yo'q: summalar bir xil", 1);
  if ((d < 0) !== (kind === 'short')) return toast(d < 0 ? 'Bu kamomad: «Kam chiqdi»ni tanlang' : "Bu ortiqcha: «Ko'p chiqdi»ni tanlang", 1);
  const day = $('#is_date'), date = day.disabled ? day.value : dayOk('#is_date'); if (!date) return;
  const p = { id: S.iss.id, box: $('#is_box').value, date, expected: ex, actual: ac, count: false,
    agent_id: $('#is_ag').value || null, driver_id: $('#is_dr').value || null, taker_id: $('#is_tk').value || null,
    note: $('#is_note').value.trim(), reason_kind: $('#is_rk').value, reason: $('#is_rs').value.trim() };
  if (p.reason && !p.reason_kind) return toast("Sababni ro'yxatdan tanlang", 1);
  // an unchanged reason is not sent: a reason written meanwhile by someone else stays
  if (p.reason_kind === S.iss.rk && p.reason === S.iss.rs) { delete p.reason_kind; delete p.reason; } else if (p.reason_kind && !rsnOk(p.reason_kind, p.reason, $('#is_rs'))) return;
  if (!p.box) return toast('Kassani tanlang', 1);
  const yellow = 'reason_kind' in p ? !!p.reason_kind : !!S.iss.rk;
  if (!(await ask(`Kerak edi ${fm(ex)} so'm, haqiqatda ${fm(ac)} so'm. ${d < 0 ? 'Kamomad' : 'Ortiqcha'}: ${fm(Math.abs(d))} so'm. «${boxName(p.box)}» shunga tuzatiladi, farq «Farqlar»da ${yellow ? 'sariq' : 'qizil'} bo'lib turadi. Saqlansinmi?`))) return;
  await busy(btn, () => write('issfix', { s: d, p, id: p.id, old: S.was }, async () => { closeSheet(); toast("O'zgartirildi"); await saved('iss', 'moves', 'boxrep'); render(); }));
}
// the goods of a paper, while it is in the lists of the phone
const docGoods = x => isAcc(x) ? qbTxt(qbTot((D.racc.find(a => a.id === x.doc_id)?.ret_accept_items || []).map(i => ({ product_id: i.product_id, qty: +i.lost })))).replace(/^—$/, '')
  : (D.counts.find(c => c.id === x.doc_id)?.stock_count_items || []).filter(i => i.known && +i.actual < +i.expected).map(i => `${pShort(i.product_id)}: ${fmq(i.expected)} → ${fmq(i.actual)}`).join(', ');
const docSay = x => { const g = docGoods(x), v = issRaw(x) ? `${issV(x)} (${isAcc(x) ? 'qaytarish narxida' : 'tannarxda'})` : noCost(x) ? "tannarx yo'q" : ''; return !v && isCnt(x) ? "mol hisobi to'liq" : [isAcc(x) ? `${whoOf(x)}: qabulda kam chiqdi` : 'sanoqda kam chiqdi', [g, v].filter(Boolean).join(' — ')].join(' '); };
// a case in a few words, over its windows
// (an order without a driver may leave a case too: it is on nobody, and it is said so)
const whoOf = x => x.staff_id ? sName(x.staff_id) : 'dostavshiksiz', molSay = x => `${whoOf(x)}, ${cName(x.client_id)}: ${x.lost_id ? `yo'qolgan ${dfSum(x.lost_sum)} so'mlik mol` : issLeft(x) ? `hali mashinada ${qbTxt(qbTot(molOf(x)))} (${dfSum(x.left_sum)} so'm)` : "mol hisobi to'liq"}`;
const issSay = x => isDoc(x) ? docSay(x) : isMol(x) ? molSay(x) : isBox(x) ? `${issDiff(x) < 0 ? 'kamomad' : 'ortiqcha'} ${dfSum(Math.abs(issDiff(x)))} so'm${x.lost_move ? " (yo'qolgan deb yozilgan)" : ''}` : `${sName(x.staff_id)} topshirishi kerak edi ${dfSum(x.expected)}, topshirdi ${dfSum(x.actual)} so'm; ${x.lost_id ? `yo'qolgan ${dfSum(x.lost_sum)}` : +x.left_sum ? `hali yetishmaydi ${dfSum(x.left_sum)}` : "qolgani olib kelingan"}${+x.lost_sum || +x.left_sum ? " so'm" : ''}`;
const issHead = x => `<p class="note" style="margin:0">${dFull(x.date)} · ${esc(issWhere(x))}: <b>${esc(issSay(x))}</b>${isBox(x) && x.driver_id ? ` · dostavshik ${esc(sName(x.driver_id))}` : ''}${x.taker_id ? ` · qabul qildi ${esc(sName(x.taker_id))}` : ''}</p>`;
// who was at the box, under the reason of its case: of a closed month it is not written any more
const noteWho = x => (issShut(x) ? `<p class="note" style="margin:0">${esc(shutSay(x, "endi faqat sababi yoziladi. Kassani kim qabul qilgani, dostavshik va agent o'zgarmaydi."))}</p>` : issWho(x, x.taker_id || x.created_by)) + issOnce(x);
// a red case: its reason, and who is concerned — said once (0035: issue_note). It is written already: closed, this window leaves it red
function noteSheet(id) {
  if (!ready(() => noteSheet(id), ['iss'], ['reasons'], null, ISSN)) return; const x = D.iss.find(y => y.id === id); if (!x) return;
  if (!HAS.far || x.status !== 'new') return isReasonSheet(id);
  openSheet(`${shHead('Farqning sababi')}<div class="sh-b">${issHead(x)}
    <label class="fld"><span>Sabab</span><select id="is_rk1">${opts(issRsn('', x), '', 'Tanlang')}</select></label>
    <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><textarea id="is_rs1" rows="2" maxlength="300"></textarea></label>${isBox(x) ? `<div id="is_who" style="display:grid;gap:14px">${noteWho(x)}</div>` : ''}
    <p class="mut" style="margin:0;font-size:13px">Farq yozilgan: oynani yopsangiz ham «Farqlar»da qizil bo'lib turadi. Sababi yozilgach sariq bo'ladi${S.role === 'rahbar' ? '' : ": uni siz bir marta yozasiz, keyin faqat rahbar o'zgartiradi"}. Sabablar ro'yxati «Ma'lumotnomalar»da.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Keyinroq</button><button class="btn pri" data-a="isNoteSave" data-id="${esc(id)}">Saqlash</button></div>`); S.was = x;
}
// closed while the window was open: the fields go, what is typed stays
function noteShut(x) { $('#is_who').innerHTML = noteWho(x); return shutSay(x, "endi faqat sababi yoziladi, qolgan maydonlar olib tashlandi. Hech narsa saqlanmadi: yana «Saqlash»ni bosing."); }
// the reason chosen in a window: none, or «Boshqa» without a word — said, and nothing is sent
const rsnOk = (k, t, el) => { if (!k) return void toast("Sababni ro'yxatdan tanlang", 1); if (k !== 'Boshqa' || t.length > 2) return true; el.focus(); toast("«Boshqa» bo'lsa, sababini so'z bilan yozing", 1); };
function isReasonSheet(id) {
  if (!ready(() => isReasonSheet(id), [], ['reasons'], null, ISSN)) return;
  const x = D.iss.find(y => y.id === id); if (!x) return;
  openSheet(`${shHead('Sabab')}<div class="sh-b">${issHead(x)}
    <label class="fld"><span>Sabab</span><select id="is_rk1">${opts(issRsn(x.reason_kind, x), x.reason_kind || '', 'Tanlang')}</select></label>
    <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><textarea id="is_rs1" rows="3">${esc(x.reason || '')}</textarea></label>${issOnce(x)}
    <p class="mut" style="margin:0;font-size:13px">Sabab tanlangach farq sariq bo'ladi. Yashil qilish — faqat rahbar. Sabablar ro'yxati «Ma'lumotnomalar»da.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isReasonSave" data-id="${esc(id)}">Saqlash</button></div>`); S.was = x;
}
// the owner writes off what was not brought: what will happen is said before the button is pressed
function isLostSheet(id) {
  if (!ready(() => isLostSheet(id), ['iss', ...(HAS.short === false ? [] : ['short'])], ['boxes', 'costs'])) return; const x = D.iss.find(y => y.id === id); if (!x) return; if (isMol(x)) return molLostSheet(x); if (isBox(x)) return boxLostSheet(x); const v = `<b>${dfSum(x.left_sum)}</b> so'm`, n = esc(sName(x.staff_id));
  openSheet(`${shHead("Yo'qolgan deb yozish")}<div class="sh-b">${issHead(x)}
    <div class="note" style="margin:0">Yozilgach:<ul style="margin:6px 0 0;padding-left:20px">
      <li>foydadan ${v} ayriladi: bugungi sana bilan «Yo'qolgan pul» xarajati bo'lib, ${monthName(today().slice(0, 7))} hisobotiga tushadi;</li>
      <li>${n}ning qo'lidagi pul ${v}ga kamayadi: bu pul undan endi so'ralmaydi;</li>
      <li>kassadagi qoldiq o'zgarmaydi;</li>
      <li>jarima alohida: bu tugma jarima yozmaydi${issFine(x) ? `. Hozir belgilangan jarima — <b>${fm(x.fine)}</b> so'm (${esc(sName(x.fine_staff))}), u o'z holicha qoladi` : ", kerak bo'lsa «Jarima belgilash»"}.</li></ul></div>
    <label class="fld"><span>Nega yo'qolgan deb yozilyapti</span><textarea id="is_lw" rows="2" maxlength="300" placeholder="Masalan: yo'lda yo'qotgan, qaytara olmaydi"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Pul keyin topilsa: «Qayta ochish» ikkala yozuvni ham qaytaradi, shundan keyin pulni «Qabul qildim» bilan olasiz.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn danger" data-a="isLostSave" data-id="${esc(id)}">Yo'qolgan: ${dfSum(x.left_sum)} so'm</button></div>`); S.was = x;
}
// a box: the count has made it smaller already, so its balance stays; the loss goes off the profit
function boxLostSheet(x) {
  const v = `<b>${dfSum(lossOf(x))}</b> so'm`;
  openSheet(`${shHead("Yo'qolgan deb yozish")}<div class="sh-b">${issHead(x)}
    <div class="note" style="margin:0">Yozilgach:<ul style="margin:6px 0 0;padding-left:20px">
      <li>foydadan ${v} ayriladi: bugungi sana bilan «Yo'qolgan pul» xarajati bo'lib, ${monthName(today().slice(0, 7))} hisobotiga tushadi;</li>
      <li>«${esc(boxName(x.cashbox_id))}» qoldig'i o'zgarmaydi: farq yozilganda u allaqachon kamaygan;</li>
      <li>jarima alohida: bu tugma jarima yozmaydi${issFine(x) ? `. Hozir belgilangan jarima — <b>${fm(x.fine)}</b> so'm (${esc(sName(x.fine_staff))}), u o'z holicha qoladi: ish haqidan ushlansa, foyda shuncha tiklanadi` : ", kerak bo'lsa «Jarima belgilash». Ish haqidan ushlansa, foyda shuncha tiklanadi"}.</li></ul></div>
    <label class="fld"><span>Nega yo'qolgan deb yozilyapti</span><textarea id="is_lw" rows="2" maxlength="300" placeholder="Masalan: qidirildi, topilmadi"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Pul topilgan yoki sababi hujjatda bo'lsa — bu tugma emas, «Hal qilindi». Pul keyin topilsa: «Qayta ochish» ikkala yozuvni ham qaytaradi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn danger" data-a="isLostSave" data-id="${esc(x.id)}">Yo'qolgan: ${dfSum(lossOf(x))} so'm</button></div>`); S.was = x;
}
// goods: they were not in the warehouse, so its stock stays; the loss is what they were bought for
function molLostSheet(x) {
  const l = molOf(x), t = esc(S.lostT = qbTxt(qbTot(l))), v = sum(l, y => y.qty * (D.costs.get(y.product_id) || 0));
  openSheet(`${shHead("Yo'qolgan deb yozish")}<div class="sh-b">${issHead(x)}
    <div class="note" style="margin:0">Yozilgach:<ul style="margin:6px 0 0;padding-left:20px">
      <li><b>${t}</b> hisobdan chiqadi${x.staff_id ? `: endi ${esc(sName(x.staff_id))}dan so'ralmaydi` : ''};</li>
      <li>foydadan <b>${dfSum(v)}</b> so'm ayriladi (tannarxda): bugungi sana bilan «Yo'qolgan mol» bo'lib, ${monthName(today().slice(0, 7))} hisobotiga tushadi;</li>
      <li>ombordagi qoldiq o'zgarmaydi: bu mol omborda hisoblanmagan;</li>
      <li>jarima alohida: bu tugma jarima yozmaydi${issFine(x) ? `. Hozir belgilangan jarima — <b>${fm(x.fine)}</b> so'm (${esc(sName(x.fine_staff))}), u o'z holicha qoladi` : ", kerak bo'lsa «Jarima belgilash»"}.</li></ul></div>
    <label class="fld"><span>Nega yo'qolgan deb yozilyapti</span><textarea id="is_lw" rows="2" maxlength="300" placeholder="Masalan: yo'lda singan, topilmadi"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Mol keyin topilsa: «Qayta ochish» yozuvni qaytaradi, shundan keyin «Omborga qaytdi» bilan qabul qilasiz.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn danger" data-a="isLostSave" data-id="${esc(x.id)}">Yo'qolgan: ${t}</button></div>`); S.was = x;
}
// the same of goods: what of the order did not reach the shop, what became of it, and every paper of it. Taken in by mistake, the owner takes the paper back
async function goodsHist(x) {
  const el = $('#is_hist'), by = f => all(() => f(sb.from('short_doc_items').select('*')).order('doc_id').order('issue_id').order('product_id')); let s, d, it;
  try {
    [s, it] = await Promise.all([all(() => sb.from('order_shorts').select('*').eq('issue_id', x.id).order('product_id')), by(t => t.eq('issue_id', x.id))]); const ids = [...new Set(it.map(i => i.doc_id))];
    d = ids.length ? await all(() => sb.from('short_docs').select('*').in('id', ids).order('created_at').order('id')) : []; if (ids.length) it = await by(t => t.in('doc_id', ids));   // (one paper may be of several orders: taken back, it is taken back whole)
  } catch (e) { if ($('#is_hist') === el) el.innerHTML = `<p class="red">${esc(errText(e))}</p>`; return; }
  if ($('#is_hist') !== el) return; S.gh = d.map(p => ({ ...p, its: it.filter(i => i.doc_id === p.id) }));
  const own = l => l.filter(i => i.issue_id === x.id), n = (p, k) => sum(S.gh.filter(y => y.kind === k).flatMap(y => own(y.its)).filter(i => i.product_id === p), i => +i.qty), c = v => v ? fmq(v) : '—';
  el.innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Olib chiqilgan</th><th class="n">Topshirilmagan</th><th class="n">Omborga qaytdi</th><th class="n">Yo'qolgan</th><th class="n">Mashinada</th></tr></thead><tbody>
    ${s.map(r => { const b = n(r.product_id, 'qaytdi'), l = n(r.product_id, 'yoqoldi'), v = cent(+r.qty - b - l); return `<tr><td><b>${esc(M.products.get(r.product_id)?.name || '—')}</b></td><td class="n">${fmq(r.asked)}</td><td class="n">${c(+r.qty)}</td><td class="n">${c(b)}</td><td class="n">${c(l)}</td><td class="n">${v ? `<b class="red">${fmq(v)}</b>` : '—'}</td></tr>`; }).join('')}</tbody></table></div>
    ${S.gh.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Nima bo'ldi</th><th>Mollar</th><th>Kim yozdi</th><th></th></tr></thead><tbody>${S.gh.map(p => `<tr><td>${tm(p.created_at)}</td><td>${p.kind === 'yoqoldi' ? `<b class="red">Yo'qolgan deb yozildi</b>` : 'Omborga qaytdi'}${p.note ? `<br><small>${esc(p.note)}</small>` : ''}${own(p.its).some(i => i.count_id) ? `<br><small class="mut">sanoqdan oldin qaytgan: sanoq qo'shib bo'lgan</small>` : ''}</td><td>${esc(qbTxt(qbTot(own(p.its))))}</td><td>${p.created_by ? esc(sName(p.created_by)) : '—'}</td>
      <td>${p.kind === 'qaytdi' && S.role === 'rahbar' ? `<button class="btn sm danger" data-a="shUndo" data-id="${esc(p.id)}">Qabulni bekor qilish</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : "<p class=\"mut\">Hali hech narsa qabul qilinmagan</p>"}`;
}
// how the case went: every handover of it. Read only when it is opened
async function isHist(id) {
  if (!ready(() => isHist(id), [], [], null, ISSN)) return;
  const x = D.iss.find(y => y.id === id); if (!x) return;
  openSheet(`${shHead('Farq tarixi')}<div class="sh-b">${issHead(x)}<div id="is_hist" data-id="${esc(id)}"><p class="mut">Yuklanmoqda…</p></div></div>`); if (isMol(x)) return goodsHist(x);
  let l; try { l = await all(() => sb.from('handovers').select('*').eq('issue_id', id).order('created_at').order('id')); } catch (e) { l = e; }
  const el = $('#is_hist'); if (el?.dataset.id !== id) return;   // (closed meanwhile, or another one is open)
  el.innerHTML = l instanceof Error ? `<p class="red">${esc(errText(l))}</p>` : !l.length ? `<p class="empty">Bu farqning topshirishi yo'q: u o'chirilgan yoki boshqa xodimga o'tkazilgan</p>` : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th class="n">Kerak edi</th><th class="n">Topshirdi</th><th>Nima bo'ldi</th><th>Kim yozdi</th></tr></thead><tbody>
    ${l.map(h => `<tr><td>${dFull(h.date)}${tkDay(h.created_at) === h.date ? ' ' + tkHm(h.created_at) : `<br><small class="mut">yozilgan ${tm(h.created_at)}</small>`}</td><td class="n">${h.had != null ? fm(h.had) : '—'}</td><td class="n">${h.lost ? '—' : fm(h.amount)}</td>
      <td>${h.lost ? `<b class="red">Yo'qolgan deb yozildi: ${fm(h.amount)} so'm</b><br><small>${esc(x.lost_why || '')}</small>` : h.why_kind ? `${esc(h.why_kind)}${h.why ? ' — ' + esc(h.why) : ''}` : h.id === x.doc_id ? 'Kam topshirdi' : 'Pul olib keldi'}</td><td>${h.created_by ? esc(sName(h.created_by)) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}
// the owner's fine: on whom, how much, and a comment
function isFineSheet(id) {
  if (!ready(() => isFineSheet(id), [], [], null, ISSN)) return;
  const x = D.iss.find(y => y.id === id); if (!x) return; const d = issDiff(x), w = fineOn(x), lock = fineLock(x);
  openSheet(`${shHead('Jarima')}<div class="sh-b">${issHead(x)}
    ${issRk(x) ? `<p style="margin:0">Sabab: <b>${esc(issRk(x))}</b>${x.reason ? ' — ' + esc(x.reason) : ''}</p>` : '<p class="red" style="margin:0">Sabab hali yozilmagan</p>'}
    ${fineIdle(x) ? `<p class="red" style="margin:0">Kamomad qolmagan, jarima esa turibdi va ish haqidan ushlanadi. Kerak bo'lmasa, «Jarimani olib tashlash»ni bosing.</p>` : ''}<p class="note" style="margin:0" id="is_fway">${esc(fineWay(x, x.fine_staff))}</p>
    <div class="row2"><label class="fld"><span>Jarima, so'm</span><input id="is_fine" inputmode="numeric" value="${x.fine ? esc(String(+x.fine)) : ''}"${lock ? ' readonly' : ''}></label>
    <label class="fld"><span>Kim to'laydi</span><select id="is_fw"${lock ? ' disabled' : ''}>${opts(stOpts(null, x.fine_staff).filter(o => o[0] === x.fine_staff || M.staff.get(o[0])?.role !== 'rahbar'), x.fine_staff || '', 'Tanlang')}</select></label></div>
    ${d < 0 && !lock ? `<div class="tools" style="margin:0"><button class="btn sm" data-a="isFineAll" data-id="${esc(id)}">Jarima = kamomad (${fm(-d)} so'm)${w ? ' — ' + esc(sName(w)) : ''}</button></div>` : ''}
    <label class="fld"><span>Jarima uchun izoh</span><textarea id="is_fn" rows="2">${esc(x.fine_note || '')}</textarea></label>${oyBox}
    <p class="mut" style="margin:0;font-size:13px">Jarima shu yerda, statistikada va hisobotlarda ko'rinadi.${isBox(x) ? '' : isDoc(x) ? ' Jarima farqni yopmaydi: uni «Hal qilindi» yopadi.' : isMol(x) ? " Jarima molni hisobdan chiqarmaydi: u omborga qaytguncha yoki rahbar «Yo'qolgan» deb yozguncha turadi." : " Jarima yetishmagan pulni xodim qo'lidan olib tashlamaydi: u olib kelguncha yoki rahbar «Yo'qolgan» deb yozguncha turadi."}</p></div>
    <div class="sh-f"><span class="tot"></span>${x.fine && !lock ? `<button class="btn danger" data-a="isFineDel" data-id="${esc(id)}">Jarimani olib tashlash</button>` : ''}<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="isFineSave" data-id="${esc(id)}">Saqlash</button></div>`); S.was = x;
}
async function isFineSave(id, btn, apart) {
  const fs = $('#is_fine').value.trim(), fine = amt(fs), who = $('#is_fw').value || null, note = $('#is_fn').value.trim();
  if (/^\d{1,3}[.,]\d{3}$/.test(fs.replace(/\s/g, ''))) return toast('Summani nuqtasiz yozing: 100 000', 1);
  if (!(fine > 0)) return toast('Jarima summasini yozing', 1);
  if (!who) return toast("Jarimani kim to'lashini tanlang", 1);
  oyOff(); await busy(btn, async () => { try { return await write('issfine', { id, s: fine, p: { fine_sum: fine, fine_who: who, note: note || null, ...(apart ? { apart: true } : {}) }, old: S.was, ok: 'Jarima yozildi' }); }
    catch (e) { const x = S.was; oyAsk(id, 'isFineApart', x?.fine ? "O'sha: jarima olib tashlansin" : "O'sha: jarima yozilmasin", 'Boshqa: jarima ham yozilsin', ...(x?.fine ? ['isFineSame', `«O'sha» desangiz, bu farqdagi jarima (${sName(x.fine_staff)}, ${dfSum(x.fine)} so'm) olib tashlanadi, qo'lda ushlangani qoladi.`] : [])); throw e; } });
}
// «the same», and the case has a fine already (its sum or its person was being changed): the deduction by hand is that fine, so the fine goes — as «Jarimani olib tashlash» takes it, if it is still the one
// this person saw. Counted by a month that is closed since, it cannot go: said why
const isFineSame = (id, b) => busy(b, async () => { const x = S.was, now = D.iss.find(y => y.id === id) || x; if (fineLock(now) || fineLock(x)) return toast(`Jarimani olib tashlab bo'lmaydi. ${fineWay(fineLock(now) ? now : x, x.fine_staff)}`, 1, 12e3);
  await write('issfinedel', { id, old: x, ok: `Jarima olib tashlandi: ${sName(x.fine_staff)}, ${dfSum(x.fine)} so'm. Qo'lda ushlangani o'z holicha qoldi` }); });
// a case of a paper: how much there should have been, how much there was, and of what goods
const issDocHtml = (x, d) => { const acc = isAcc(x), g = docGoods(x), no = acc && D.racc.find(a => a.id === x.doc_id)?.no, f = x.first_expected != null && (+x.first_expected !== +x.expected || +x.first_actual !== +x.actual) && !acc;
  return `${acc ? `<div>Dostavshik do'konlardan olgan mollarni omborga kam topshirdi${no ? ` · qabul <b>${esc(no)}</b>` : ''}</div>` : "<div>Ombor sanalganda hisobdagidan kam chiqdi. Hech kim nomiga emas: kim javob berishini rahbar hal qiladi</div>"}
    <div class="iss-m">${noCost(x) ? `Summasi: <b>tannarx yo'q</b> <small class="mut">(mahsulotning tannarxi yozilmagan)</small>` : d ? `${acc ? 'Olingan' : "Bo'lishi kerak edi"} <b>${dfSum(x.expected)}</b> → ${acc ? 'qabul qilindi' : 'sanaldi'} <b>${dfSum(x.actual)}</b> · <b class="red">Kamomad −${dfSum(-d)} so'm</b> <small class="mut">(${acc ? 'qaytarish narxida' : 'faqat kam chiqqan mollar, tannarxda'})</small>` : `<b class="grn">Mol hisobi to'liq</b> <small class="mut">— keyin yozilgan hujjatlar kamomadni yopdi</small>`}</div>
    ${g ? `<div>Kam chiqqani: <b class="red">${esc(g)}</b></div>` : ''}${f ? `<div class="warn">Sanalganda ${dfSum(x.first_expected - x.first_actual)} so'm kam edi: keyin yozilgan hujjatlar o'zgartirgan</div>` : ''}`; };
function issCard(x) {
  const bx = isBox(x), mol = isMol(x), doc = isDoc(x), acc = isAcc(x), d = bx ? issDiff(x) : issRaw(x), left = !bx && issLeft(x), [cls, col, st] = IST[x.status], owner = S.role === 'rahbar', shut = issShut(x);
  const who = [['Dostavshik', bx && x.driver_id && sName(x.driver_id)], ['Agent', bx && x.agent_id && sName(x.agent_id)], ['Kassani qabul qildi', x.taker_id && sName(x.taker_id)]].filter(r => r[1]);
  const b = [];
  if (x.status === 'new' || (owner && x.status === 'explained')) b.push(`<button class="btn sm${x.status === 'new' ? ' pri' : ''}" data-a="isReason" data-id="${esc(x.id)}">${x.reason_kind ? "Sababni o'zgartirish" : 'Sabab yozish'}</button>`);
  if (left && mol) b.push(`<button class="btn sm${x.status === 'new' ? '' : ' pri'}" data-a="shIss" data-id="${esc(x.id)}">Omborga qaytdi</button>`);
  if (left && !mol && x.staff_id) b.push(`<button class="btn sm${x.status === 'new' ? '' : ' pri'}" data-a="kHand" data-id="${esc(x.staff_id)}">Pulni qabul qildim</button>`);
  const lost = `<button class="btn sm danger" data-a="isLost" data-id="${esc(x.id)}">Yo'qolgan</button>`, two = boxLoss(x);
  if (owner && x.status === 'explained') b.push(left ? lost : `<button class="btn sm${two ? '' : ' pri'}" data-a="isOk" data-id="${esc(x.id)}">Hal qilindi (yashil)</button>${two ? lost : ''}`);
  if (owner) b.push(`<button class="btn sm" data-a="isFine" data-id="${esc(x.id)}">${x.fine ? "Jarimani o'zgartirish" : 'Jarima belgilash'}</button>`);
  if (owner && x.status === 'resolved' && (bx || x.lost_id || doc && x.resolved_by && (d || noCost(x)))) b.push(`<button class="btn sm" data-a="isReopen" data-id="${esc(x.id)}">Qayta ochish</button>`);
  if (mol) b.push(`<button class="btn sm" data-a="oSee" data-id="${esc(x.doc_id)}">Buyurtma</button>`);
  if (doc) b.push(`<button class="btn sm" data-a="${acc ? 'qbOpen' : 'cntOpen'}" data-id="${esc(x.doc_id)}">${acc ? 'Qabul' : 'Sanoq'}</button>`);
  if (!bx && !doc) b.push(`<button class="btn sm" data-a="isHist" data-id="${esc(x.id)}">Tarixi</button>`);
  if (bx && owner && !shut && x.status !== 'resolved') b.push(`<button class="btn sm" data-a="isEdit" data-id="${esc(x.id)}">O'zgartirish</button>`);
  if (bx && owner && !shut && !x.lost_move) b.push(delBtn('isDel', x.id));
  return `<div class="iss iss-${x.status}">
    <div class="iss-h"><b>${dFull(x.date)} · ${esc(issWhere(x))}${bx ? '' : x.staff_id ? ': ' + esc(sName(x.staff_id)) : mol || acc ? ': ' + whoOf(x) : ''}${x.counted ? ' <small class="mut">· sanoq bilan</small>' : ''}</b><span class="bdg ${cls}">${col}: ${st}</span></div>
    ${mol ? `<div>Do'kon: <b>${esc(cName(x.client_id))}</b>${molOf(x)[0] ? ` · buyurtma ${esc(molOf(x)[0].no)}` : ''}</div>` : ''}
    ${doc ? issDocHtml(x, d) : `<div class="iss-m">${bx ? 'Kerak edi' : 'Topshirishi kerak edi'} <b>${dfSum(x.expected)}</b> → ${bx ? 'chiqdi' : 'topshirdi'} <b>${dfSum(x.actual)}</b> · <b class="${d < 0 ? 'red' : 'grn'}">${d < 0 ? 'Kamomad −' : 'Ortiqcha +'}${dfSum(Math.abs(d))} so'm</b>${mol ? ' <small class="mut">(faqat kam berilgan mollar, buyurtma narxida)</small>' : ''}</div>`}
    ${bx || doc ? '' : mol ? `<div>${x.lost_id ? `<b class="red">Yo'qolgan deb yozilgan: ${dfSum(x.lost_sum)} so'mlik mol</b> — ${esc(x.lost_why || '')} <small class="mut">(tannarxi foydadan ayrilgan)</small>` : left ? `Hali mashinada: <b class="red">${esc(qbTxt(qbTot(molOf(x))))}</b> <small class="mut">— ${dfSum(x.left_sum)} so'm, omborda ham, do'kon qarzida ham emas</small>` : '<b class="grn">Mol hisobi to\'liq</b>'}</div>` : `<div>${x.lost_id ? `<b class="red">Yo'qolgan deb yozilgan: ${dfSum(x.lost_sum)} so'm</b> — ${esc(x.lost_why || '')} <small class="mut">(foydadan ayrilgan, xodim qo'lida emas)</small>` : left ? `Hali olib kelinmagan: <b class="red">${dfSum(x.left_sum)} so'm</b> <small class="mut">— xodim qo'lida hisoblanadi</small>` : '<b class="grn">Pul to\'liq olib kelingan</b>'}</div>`}
    ${x.lost_move ? `<div><b class="red">Yo'qolgan deb yozilgan: ${dfSum(x.lost_sum)} so'm</b> — ${esc(x.lost_why || '')} <small class="mut">(foydadan ayrilgan, kassa qoldig'i o'zgarmagan)</small></div>` : ''}
    ${bx && x.first_expected != null && (+x.first_expected !== +x.expected || +x.first_actual !== +x.actual) ? `<div class="warn">Dastlab yozilgan: kerak edi ${dfSum(x.first_expected)} → chiqdi ${dfSum(x.first_actual)} (farq ${dfSum(+x.first_actual - +x.first_expected)})</div>` : ''}
    ${who.length ? `<div class="iss-w">${who.map(([k, v]) => `<span>${k}: <b>${esc(v)}</b></span>`).join('')}</div>` : ''}
    ${x.note ? `<div>Izoh: ${esc(x.note)}</div>` : ''}
    <div>${issRk(x) ? `Sabab: <b>${esc(issRk(x))}</b>${x.reason ? ' — ' + esc(x.reason) : ''}${x.reason_by ? ` <small class="mut">— ${esc(sName(x.reason_by))}, ${tm(x.reason_at)}</small>` : ''}` : '<b class="red">Sabab yozilmagan</b>'}</div>
    ${x.fine ? `<div>Jarima: <b class="red">${dfSum(x.fine)} so'm</b> — <b>${esc(sName(x.fine_staff))}</b>${x.fine_note ? ` · ${esc(x.fine_note)}` : ''}${x.fine_by ? ` <small class="mut">— ${esc(sName(x.fine_by))}, ${tm(x.fine_at)}</small>` : ''}${fineAt(x) ? `<br><small class="mut">${esc(fineAt(x))}</small>` : ''}</div>` : ''}
    ${fineIdle(x) ? `<div class="warn">Kamomad qolmagan, lekin jarima turibdi va ish haqidan ushlanadi.${owner ? x.status === 'resolved' ? " Kerak bo'lmasa, jarimani olib tashlang." : " Kerak bo'lmasa — jarimani olib tashlang, qolsin desangiz — «Hal qilindi»ni bosing." : ''}</div>` : ''}
    ${x.status === 'resolved' && x.resolved_by ? `<small class="mut">Hal qildi: ${esc(sName(x.resolved_by))}, ${tm(x.resolved_at)}</small>` : ''}
    <small class="mut">Yozdi: ${x.created_by ? esc(sName(x.created_by)) : 'ilova'}, ${tm(x.created_at)}${x.edited_by ? ` · o'zgartirdi: ${esc(sName(x.edited_by))}, ${tm(x.edited_at)}` : ''}${shut ? ' · oy yopilgan' : ''}</small>
    ${b.length ? `<div class="tools" style="margin:6px 0 0">${b.join('')}</div>` : ''}</div>`;
}
// one case on its own, opened from a report row
function issOpen(id) { if (!ready(() => issOpen(id), [], [], null, ISSN)) return; const x = D.iss.find(y => y.id === id); if (x) openSheet(`${shHead('Farq')}<div class="sh-b">${issCard(x)}</div>`); }
// per person, over the chosen cases: how often they are in one (as the driver, the agent, or who took the money), on which days,
// how much less and more, their fines and their most frequent reason; staff with no case work clean
function issPeople(l) {
  const P = new Map(), z = () => ({ n: 0, tk: 0, dr: 0, ag: 0, sh: 0, ml: 0, ov: 0, open: 0, fine: 0, days: [], rs: new Map() });
  for (const s of D.staff) if (s.active && ['driver', 'agent', 'operator'].includes(s.role)) P.set(s.id, z());
  for (const x of l) {
    const d = issDiff(x);
    for (const id of new Set([x.agent_id, x.driver_id, x.taker_id].filter(Boolean))) {
      const r = P.get(id) || z(); r.n++; if (x.taker_id === id) r.tk++; if (x.driver_id === id) r.dr++; if (x.agent_id === id) r.ag++;
      if (d < 0) r[isGoods(x) ? 'ml' : 'sh'] -= d; else r.ov += d; if (x.status !== 'resolved') r.open++; r.days.push(x.date);
      const k = issRk(x) || 'Sababi yozilmagan'; r.rs.set(k, (r.rs.get(k) || 0) + 1); P.set(id, r);
    }
    if (x.fine && x.fine_staff) { const r = P.get(x.fine_staff) || z(); r.fine += +x.fine; P.set(x.fine_staff, r); }
  }
  return [...P].map(([id, r]) => ({ id, ...r, top: [...r.rs].sort((a, b) => b[1] - a[1])[0], days: [...new Set(r.days)].sort() }))
    .sort((a, b) => b.n - a.n || b.sh + b.ml - a.sh - a.ml || b.fine - a.fine || sName(a.id).localeCompare(sName(b.id)));
}
function issStats(base, mb, year) {
  const PP = issPeople(mb), dd = d => year ? `${ddm(d)}.${d.slice(2, 4)}` : ddm(d), sh = base.filter(x => issDiff(x) < 0), ov = base.filter(x => issDiff(x) > 0), nc = base.filter(noCost).length, back = base.length - sh.length - ov.length - nc;
  const RS = new Map(); for (const x of base) { const k = issRk(x); const r = RS.get(k) || { n: 0, sh: 0, ml: 0, ov: 0 }; r.n++; if (issDiff(x) < 0) r[isGoods(x) ? 'ml' : 'sh'] -= issDiff(x); else r.ov += issDiff(x); RS.set(k, r); }
  const DY = new Map(); for (const x of base) { const r = DY.get(x.date) || []; r.push(x); DY.set(x.date, r); }
  const names = x => [x.driver_id, x.agent_id, x.taker_id].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).map(sName).join(', ');
  const K = kamOf(base), ml = !!(HAS.short || HAS.sq), th = ml ? '<th class="n">Kamomad: pul</th><th class="n">Kamomad: mol</th>' : '<th class="n">Kamomad</th>', red = v => `<td class="n ${v ? 'red' : ''}">${v ? fm(v) : ''}</td>`, td = r => red(r.sh) + (ml ? red(r.ml) : '');
  return `<section class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr))"><div class="kpi"><span>Holatlar</span><b class="${base.length ? 'red' : 'grn'}">${base.length}</b><small>${sh.length + nc} kamomad${nc ? ` (${nc} tasining tannarxi yo'q)` : ''} · ${ov.length} ortiqcha${back ? ` · ${back} tasi yopilgan` : ''}</small></div>
      <div class="kpi"><span>Kamomad${ml ? ': pul' : ''}</span><b class="${K.pul ? 'red' : ''}">${fm(K.pul)}</b><small>so'm</small></div>
      ${ml ? `<div class="kpi"><span>Kamomad: mol</span><b class="${K.mol ? 'red' : ''}">${fm(K.mol)}</b><small>so'm: hali kelmagan yoki kam chiqqan mol</small></div>
      ` : ''}      <div class="kpi"><span>Ortiqcha</span><b>${fm(sum(ov, x => issDiff(x)))}</b><small>so'm</small></div>
      <div class="kpi"><span>Jarimalar</span><b>${fm(sum(base, issFine))}</b><small>${base.filter(issFine).length} ta${HAS.oy ? ", farq kuni bo'yicha («Ish haqi»da — jarima yozilgan oy bo'yicha)" : ''}</small></div></section>
    <section class="sec"><h2>Kim toza ishlaydi</h2><p class="sub">Har bir xodim nechta farqda bo'lgan: dostavshik, agent yoki kassani qabul qilgan bo'lib — tanlangan oyda, hamma kassalar bo'yicha. Kam topshirgan pulini keyin to'liq olib kelgan${HAS.short ? ' yoki topshirilmagan molni omborga qaytargan' : ''} bo'lsa, holat sanaladi, kamomad — yo'q. Xodimni bossangiz — uning holatlari.</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Holatlar</th><th class="n">Qabul qilganda</th><th class="n">Dostavshik</th><th class="n">Agent</th>${th}<th class="n">Ortiqcha</th><th class="n">Jarima</th><th>Sanalar</th><th>Ko'p uchragan sabab</th></tr></thead><tbody>
      ${PP.map(r => `<tr class="click${S.f.is.who === r.id ? ' on' : ''}" data-a="isWho" data-id="${esc(r.id)}"><td><b>${esc(sName(r.id))}</b> <small class="mut">${esc(RL[M.staff.get(r.id)?.role] || '')}</small>${r.n ? (r.open ? ` <span class="bdg bad">${r.open} ochiq</span>` : '') : r.fine ? '' : ' <span class="bdg ok">Toza</span>'}</td>
        <td class="n ${r.n >= 3 ? 'red' : ''}"><b>${r.n}</b></td><td class="n">${r.tk || ''}</td><td class="n">${r.dr || ''}</td><td class="n">${r.ag || ''}</td>
        ${td(r)}<td class="n">${r.ov ? fm(r.ov) : ''}</td><td class="n">${r.fine ? fm(r.fine) : ''}</td>
        <td>${r.days.map(dd).join(', ')}</td><td>${r.top ? `${esc(r.top[0])} (${r.top[1]})` : ''}</td></tr>`).join('')}</tbody></table></div></section>
    ${RS.size ? `<section class="sec"><h2>Sabablar</h2><div class="scroll"><table class="stack"><thead><tr><th>Sabab</th><th class="n">Holatlar</th><th class="n">Ulush</th>${th}<th class="n">Ortiqcha</th></tr></thead><tbody>
      ${[...RS].sort((a, b) => b[1].n - a[1].n).map(([k, r]) => `<tr><td>${k ? `<b>${esc(k)}</b>` : '<b class="red">Sababi yozilmagan</b>'}</td><td class="n">${r.n}</td><td class="n">${Math.round(r.n / base.length * 100)}%</td>${td(r)}<td class="n">${r.ov ? fm(r.ov) : ''}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
    ${DY.size ? `<section class="sec"><h2>Kunlar bo'yicha</h2><div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th class="n">Holatlar</th>${th}<th class="n">Ortiqcha</th><th>Kimlar</th></tr></thead><tbody>
      ${[...DY].sort((a, b) => b[0].localeCompare(a[0])).map(([dt, l]) => `<tr><td><b>${dFull(dt)}</b></td><td class="n">${l.length}</td>${(k => td({ sh: k.pul, ml: k.mol }))(kamOf(l))}<td class="n">${l.some(x => issDiff(x) > 0) ? fm(sum(l.filter(x => issDiff(x) > 0), x => issDiff(x))) : ''}</td><td>${esc(l.map(names).filter(Boolean).join('; '))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
}
S.f.is = { tab: 'list', st: 'wait', m: '', who: '', box: '', tur: '' };
VIEWS.farq = {
  need: [...ISSN, 'reasons'].join(' '),   // (reasons: which kinds of cases the base knows)
  html() {
    const f = S.f.is, owner = S.role === 'rahbar', stat = owner && f.tab === 'stat';
    const months = [...new Set([today().slice(0, 7), ...D.iss.map(x => x.date.slice(0, 7))])].sort().reverse();
    const base = D.iss.filter(x => (!f.tur || issTur(x) === f.tur) && (!f.m || x.date.startsWith(f.m)) && (!f.box || x.cashbox_id === f.box) && (!f.who || [x.agent_id, x.driver_id, x.taker_id, x.fine_staff].includes(f.who)));
    const l = base.filter(x => f.st === 'all' || (f.st === 'wait' ? x.status !== 'resolved' : x.status === f.st));
    const n = s => base.filter(x => x.status === s).length;
    return `<div class="vh"><h1>Farqlar</h1>${shBtn()}</div>
      <p class="mut" style="margin-top:-6px">Kassani sanaganda pul kam yoki ko'p chiqqan${HAS.far ? ', xodim qo\'lidagidan kam topshirgan' : ''}${HAS.short ? ", buyurtma bilan chiqqan mol do'konga berilmagan" : ''}${HAS.sq ? ', qaytgan mollar qabulida yoki ombor sanog\'ida mol kam chiqqan' : ''} holatlar: ularni ilova o'zi yozadi. <b class="red">Qizil</b> — sababi yozilmagan (operator yoki rahbar tanlaydi), <b style="color:var(--warn)">sariq</b> — rahbar tekshiruvini${HAS.far ? ` yoki pul${HAS.short ? ' (mol)' : ''} olib kelinishini` : ''} kutmoqda, <b class="grn">yashil</b> — hal qilingan. Jarimani rahbar istalgan vaqtda izoh bilan belgilaydi${HAS.oy ? ": u shu oygi ish haqidan o'zi ushlanadi" : ''}.</p>
      ${HAS.far ? `<div class="tools"><div class="seg" role="group" aria-label="Farq turi">${[['', 'Hammasi'], ...Object.entries(TUR).filter(([k]) => turOn(k))].map(([k, t]) => `<button data-a="isTur" data-id="${k}" class="${f.tur === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>` : ''}
      <div class="tools">${owner ? `<div class="seg" role="group" aria-label="Bo'lim"><button data-a="isTab" data-id="list" class="${!stat ? 'on' : ''}">Holatlar</button><button data-a="isTab" data-id="stat" class="${stat ? 'on' : ''}">Statistika</button></div>` : ''}
        <label class="fld"><span>Oy</span><select id="is_fm">${opts(months.map(m => [m, monthName(m)]), f.m, 'Hamma oylar')}</select></label>
        <label class="fld"><span>Kassa</span><select id="is_fb">${opts(D.boxes.map(b => [b.id, b.name]), f.box, 'Hammasi')}</select></label>
        <label class="fld"><span>Xodim</span><select id="is_fw2">${opts(stOpts(null, f.who), f.who, 'Hammasi')}</select></label></div>
      ${stat ? issStats(base, D.iss.filter(x => (!f.tur || issTur(x) === f.tur) && (!f.m || x.date.startsWith(f.m))), !f.m) : `
      <div class="tools"><div class="seg" role="group" aria-label="Holat">${[['wait', `Hal qilinmagan (${n('new') + n('explained')})`], ['new', `Qizil (${n('new')})`], ['explained', `Sariq (${n('explained')})`], ['resolved', `Yashil (${n('resolved')})`], ['all', `Hammasi (${base.length})`]].map(([k, t]) => `<button data-a="isSt" data-id="${k}" class="${f.st === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${l.length ? l.map(issCard).join('') : `<p class="empty">${f.st === 'wait' ? "Hal qilinmagan farq yo'q" : "Bu tanlovda farq yo'q"}</p>`}`}
      ${owner ? '' : `<p class="mut" style="font-size:13px">Siz qizil farqning sababini tanlaysiz (bir marta)${HAS.short ? ' va omborga qaytgan molni qabul qilasiz' : ''}. Farqni o'zgartirish, o'chirish, yashil qilish, «Yo'qolgan», jarima va statistika — faqat rahbar.</p>`}`;
  },
};
// the owner's first screen: what waits for the owner (red and yellow), for the operator the red ones
function issAlert() {
  if (!HAS.iss) return ''; const w = issWait(); if (!w.length) return '';
  const r = w.filter(x => x.status === 'new'), y = w.filter(x => x.status === 'explained'), s = kamTxt(kamOf(w));
  return `<a class="iss-al iss-${r.length ? 'new' : 'explained'}" href="#farq"><b>Farqlar: ${r.length ? `${r.length} ta qizil (sababi yozilmagan)` : ''}${r.length && y.length ? ', ' : ''}${y.length ? `${y.length} ta sariq (tekshiruvingizni kutmoqda)` : ''}</b>${s ? ` · kamomad: ${s}` : ''} — ko'rish</a>`;
}

/* profit and loss for the owner: the month on screen against the month before */
// what the business has today: money, goods and shops' debts, less what it owes (as Sales Doctor's "business balance")
function bizBalance() {
  if (S.month !== today().slice(0, 7)) return `<section class="sec"><h2>Biznes balansi</h2><p class="mut">Bugungi holat: joriy oyni tanlang.</p></section>`;
  // not loaded is «—», and so is a total that needs it: never nought
  const nb = MO.boxrep !== S.month, ns = !NET.ok.has('sup') && NET.bad.has('sup'), boxes = sum([...D.boxrep.values()], b => b.b1), hands = sum([...D.cash.values()], c => c.got - c.gave);
  const goods = sum(D.products, p => { const s = D.stock.get(p.id); return s ? Math.max(0, s.in - s.out) * (D.costs.get(p.id) || 0) : 0; });
  // goods in neither the stock nor the debts (0037): what is left in the cars, and the orders on their way. A thing is in one of the three
  const cost = p => D.costs.get(p) || 0, van = sum([...D.stock], ([p, s]) => (s.van || 0) * cost(p)), nw = NET.bad.has('orders'), way = sum(D.orders.filter(o => o.status === 'onway' && !o.archive), o => sum(itemsOf(o), i => (+i.qty + +(i.bonus || 0)) * cost(i.product_id)));
  const debts = [...D.debt.values()], owed = sum(debts.filter(v => v > 0), v => v), pre = sum(debts.filter(v => v < 0), v => -v);
  const sup = HAS.sup ? sum([...D.sdebt.values()].filter(d => d.d > 0), d => d.d) : 0, supPre = HAS.sup ? sum([...D.sdebt.values()].filter(d => d.d < 0), d => -d.d) : 0;
  const has = boxes + hands + goods + van + way + owed + supPre, owe = pre + sup, tr = (t, v, o = {}) => `<tr${o.b ? ' class="b"' : ''}><td>${o.sub ? '<span class="mut">— </span>' : ''}${t}</td><td class="n">${v == null ? '—' : (o.neg && v > 0.5 ? '−' : '') + fm(v)}</td></tr>`;
  return `<section class="sec"><h2>Biznes balansi</h2><p class="sub">Bugungi holat: biznesda nima bor va kimga qancha qarzmiz.</p>
    <div class="scroll"><table class="stack pnl"><thead><tr><th>Nima</th><th class="n">So'm</th></tr></thead><tbody>
    ${tr('Kassalardagi pul', nb ? null : boxes, { sub: 1 })}${tr("Xodimlar qo'lidagi naqd pul", hands, { sub: 1 })}${tr('Ombordagi mol (tannarxda)', goods, { sub: 1 })}${tr("Yo'ldagi buyurtmalar moli (tannarxda)", nw ? null : way, { sub: 1 })}${HAS.short ? tr("Mashinada qolgan, do'konga berilmagan mol (tannarxda)", van, { sub: 1 }) : ''}${tr("Do'konlarning qarzi", owed, { sub: 1 })}
    ${supPre ? tr("Yetkazib beruvchilarga oldindan to'langan", supPre, { sub: 1 }) : ''}${tr('Aktivlar jami', nb || ns || nw ? null : has, { b: 1 })}
    ${tr("Do'konlar oldindan to'lagan", pre, { sub: 1, neg: 1 })}${HAS.sup || ns ? tr('Yetkazib beruvchilarga qarzimiz', ns ? null : sup, { sub: 1, neg: 1 }) : ''}
    ${tr('Biznesning sof qiymati', nb || ns || nw ? null : has - owe, { b: 1 })}</tbody></table></div>
    <p class="mut" style="font-size:13px">Kassalar — «Kassa» bo'limidagi qoldiqlar. Ombordagi mol — «Ombor»dagi qoldiq tannarxda; yo'ldagi va mashinada qolgan mollar unga kirmaydi, ular alohida qatorda. Do'konlar qarzi — hamma do'konlarning qarzi (Sales Doctor'dan ko'chirilmagan eski qarzlarsiz).</p></section>`;
}
VIEWS.foyda = {
  need: 'rep pnl boxrep cash costs debts exps stock sup orders',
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
  need: 'cash hands pays orders cols fixes', own: 'boxes',   // (boxes: the office's only, a driver has none)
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
      <section class="sec"><h2>Kassaga topshirganlarim</h2>${D.hands.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Kim qabul qildi</th><th class="n">Summa</th></tr></thead><tbody>${D.hands.map(h => `<tr><td>${dFull(h.date)}</td><td>${h.created_by ? esc(sName(h.created_by)) : 'Ofis'}${h.lost ? `<br><span class="bdg warn">Yo'qolgan</span> <small>${esc(h.note || '')}. Pul topshirilmagan, qo'lingizdan olib tashlangan</small>` : handWhy(h)}${fixHtml(h.id)}</td><td class="n">${fm(h.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Hali topshirilmagan</p>'}</section>`;
  },
  after: () => fixFill(),
};
// who takes cash from a shop and hands it in: the one list of the roles, the same as cash_role() of the base (0034). A role added there is added here
const cashRole = r => r === 'driver';
// the debt is put in as the sum: an old one would be paid twice. nd: the debts do not come — the window opens without them
function paySheet(cid = '', nd = false) {
  if (!ready(() => paySheet(cid, nd), nd ? [] : ['debts'], ['boxes'], () => paySheet(cid, true), ['pays', 'ref'])) return;   // (pays: is it a second one?)
  S.od = { id: '', client_id: cid, pick: '', ro: false, pay: true, nd };
  const takers = D.staff.filter(s => s.active && cashRole(s.role));
  openSheet(`${shHead("To'lov qabul qilish")}<div class="sh-b">${nd ? '<p class="note" style="margin:0"><b class="red">Qarzlar yuklanmadi</b>, shuning uchun summa qo\'yilmadi. Bu to\'lov allaqachon yozilmaganini tekshirib, summani o\'zingiz yozing.</p>' : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="p_amt" inputmode="numeric" value="${!nd && cid && debtOf(cid) > 0.5 ? fmi(debtOf(cid)) : ''}"></label>${dayFld('p_date')}</div>
    <div class="row2"><label class="fld"><span>Usul</span><select id="p_m">${opts(Object.entries(PM), 'cash')}</select></label>
    <label class="fld"><span>Pulni kim oldi</span><select id="p_st">${opts(takers.map(s => [s.id, `${s.name} (${RL[s.role]})`]), '', 'Ofis (kassaga tushdi)')}</select></label></div>
    <p class="mut" style="margin:0;font-size:13px">Naqd pulni dostavshik olgan bo'lsa, uni tanlang: pul uning qo'lida hisoblanadi, kassaga topshirgach «Naqd topshirildi» bilan belgilaysiz.</p>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassaga tushdi</span><select id="p_box">${boxOpts('', "To'lov usuli bo'yicha (asosiy)")}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="p_note"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kPaySave">Saqlash</button></div>`);
}
async function paySave(btn) {
  const cid = S.od?.client_id, sumv = amt($('#p_amt').value);
  if (!cid) return toast('Mijozni tanlang', 1);
  if (!(sumv > 0)) return toast('Summani kiriting', 1);
  const date = dayOk('#p_date'); if (!date) return;
  const p = { client_id: cid, amount: sumv, date, method: $('#p_m').value, staff_id: $('#p_st').value || null, note: $('#p_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#p_box').value || null } : {}) };
  await busy(btn, () => write('pay', { c: cid, s: sumv, p }, async () => {
    closeSheet(); toast(`To'lov saqlandi: ${cName(cid)}, ${fm(sumv)} so'm`); await saved('pays', 'debts', 'cash', 'boxrep'); render();
  }));
}
function expSheet(e = null) {
  if (!ready(() => { const y = e && D.exps.find(x => x.id === e.id); if (!e || y) expSheet(y || null); }, e ? ['exps'] : [], ['boxes'], null, e ? ['fixes'] : [])) return;
  // the office's list of expense types (Ma'lumotnomalar); the built-in list until the database update is run
  const cats = D.ecats.length ? D.ecats.filter(c => c.active).map(c => c.name) : EXP;
  if (e && !cats.includes(e.category)) cats.unshift(e.category); // an expense of a type switched off keeps its type
  openSheet(`${shHead(e ? "Xarajatni o'zgartirish" : "Xarajat qo'shish")}<div class="sh-b"><div class="row2"><label class="fld"><span>Turi</span><select id="e_cat">${opts(cats.map(x => [x, x]), e ? e.category : cats[0])}</select></label>${dayFld('e_date', e?.date)}</div>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="e_amt" inputmode="numeric" value="${e ? esc(String(+e.amount)) : ''}"></label>${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="e_box">${boxOpts(e?.cashbox_id || '', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}</div>
    ${HAS.road ? `<div class="row2"><label class="fld"><span>Mashina (dostavshik)</span><select id="e_drv">${opts(D.staff.filter(s => s.role === 'driver' && (s.active || s.id === e?.driver_id)).map(s => [s.id, s.name]), e?.driver_id || '', '—')}</select></label>
      <label class="fld"><span>Yoqilg'i, litr</span><input id="e_lit" inputmode="decimal" placeholder="ixtiyoriy" value="${e?.liters ? esc(String(+e.liters).replace('.', ',')) : ''}"></label></div>
      <p class="mut" style="margin:-6px 0 0;font-size:13px">Yoqilg'i yoki ta'mirni dostavshik bilan yozsangiz, «Hisobotlar → Yo'l va yoqilg'i»da 1 km narxi va 100 km ga litr chiqadi.</p>` : ''}
    <label class="fld"><span>Izoh</span><input id="e_note" value="${esc(e?.note || '')}"></label>${e ? fixWhy(e.id) : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kExpSave" data-id="${esc(e?.id || '')}">Saqlash</button></div>`); S.was = e;
}
async function expSave(btn, id = '') {
  const sumv = amt($('#e_amt').value); if (!(sumv > 0)) return toast('Summani kiriting', 1);
  if (!$('#e_cat').value) return toast('Xarajat turini tanlang', 1);
  const lit = HAS.road ? num($('#e_lit')?.value) : 0; if (lit < 0) return toast("Litr manfiy bo'lmasin", 1);
  const date = dayOk('#e_date'); if (!date) return;
  const row = { category: $('#e_cat').value, date, amount: sumv, note: $('#e_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#e_box').value || null } : {}),
    ...(HAS.road ? { driver_id: $('#e_drv')?.value || null, liters: lit > 0 ? lit : null } : {}) };
  const end = async () => { closeSheet(); toast(id ? "Xarajat o'zgartirildi" : 'Xarajat saqlandi'); RD.at = 0; await saved('exps', 'boxrep', 'rep', 'pnl', ...(id ? ['fixes'] : [])); render(); };
  if (id) return docFix(btn, 'expfix', id, row, end);
  await busy(btn, async () => { if (await boxAsk('exp', 'expenses', row)) await write('exp', { s: sumv, p: row }, end); });
}
/* the office takes cash from a person. What it means is said while the sum is typed, before anything is pressed: less than he should hand in — the reasons appear here,
   and it becomes a case on him; more than he has; money that is written off already. S.hs.m — what of each person the window has shown: it goes to the base as «seen», and when
   the base says it is not so any more, the new sum is shown and what is typed stays. h: a handover that is there is being changed */
function handSheet(sid = '', h = null) {
  if (!ready(() => { const y = h && D.hands.find(x => x.id === h.id); if (!h || y) handSheet(y ? y.staff_id : sid, y || null); }, ['cash', ...(HAS.far ? ['iss'] : []), ...(h ? ['hands'] : [])], ['boxes', 'reasons'], null, ['hands', 'pays', ...(h ? ['fixes'] : [])])) return;   // what is on hand is put in as the sum: an old one would be handed in twice
  // (whoever has cash left on him may hand it in, whatever he is now: an agent of before 0034, a dismissed driver)
  const l = D.staff.filter(s => (s.active && cashRole(s.role)) || onHand(s.id) > 0.5 || (s.id === sid && h)).sort((a, b) => onHand(b.id) - onHand(a.id));
  openSheet(`${shHead(h ? "Topshirilgan pulni o'zgartirish" : 'Naqd pul topshirildi')}<div class="sh-b">${h ? '' : `<p class="note" style="margin:0">Dostavshik yig'gan naqd pulni kassaga topshirganini yozing. Uning qo'lidagi qoldiq shuncha kamayadi.</p>`}
    <label class="fld"><span>Kim topshirdi</span><select id="h_st">${opts(l.map(s => [s.id, `${s.name} · qo'lida ${fm(onHand(s.id))}`]), sid, 'Tanlang')}</select></label>
    <p id="h_has" style="margin:0" hidden></p>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="h_amt" inputmode="numeric" value="${h ? esc(String(+h.amount)) : sid && onHand(sid) > 0.5 ? cent(onHand(sid)) % 1 ? dfSum(onHand(sid)) : fmi(onHand(sid)) : ''}"></label>${dayFld('h_date', h?.date)}</div>
    <p class="note" id="h_res" role="status" style="margin:0" hidden></p>
    <div id="h_why" style="display:grid;gap:14px" hidden><label class="fld"><span>Nega kam topshirildi</span><select id="h_rk">${opts(rsn('hand').map(r => [r, r]), '', 'Tanlang')}</select></label>
      <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><input id="h_rs" maxlength="300" autocomplete="off"></label></div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassaga</span><select id="h_box">${boxOpts(h?.cashbox_id || '', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="h_note" value="${esc(h?.note || '')}"></label>${h ? fixWhy(h.id) : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kHandSave" data-id="${esc(h?.id || '')}">Saqlash</button></div>`); S.was = h;
  S.hs = { m: new Map(), force: false }; handShow();
}
// what the window knows of the person chosen: on his hands, an open case, written off
const hsOf = sid => { const m = S.hs.m; if (!m.has(sid)) m.set(sid, { held: cent(onHand(sid)), left: openLeft(sid), lost: lostOf(sid) }); return m.get(sid); };
// a day before today: what he took later is no part of that handover. null — this phone has not all the payments since then: the base will tell
const paidAfter = (sid, d) => d >= today() ? 0 : S.month === today().slice(0, 7) && d >= addDays(S.month + '-01', -1) ? sum(D.pays.filter(p => p.staff_id === sid && p.method === 'cash' && p.date > d), p => +p.amount) : null;
// short: how much is missing and nobody has told why; over: more than the program knows of; stop: it is written off, and this money may be that one
function handCalc() {
  const sid = $('#h_st').value, v = cent(amt($('#h_amt').value)), x = hsOf(sid), af = paidAfter(sid, $('#h_date').value || today()), must = af == null ? null : cent(x.held - af), lft = must == null ? 0 : cent(must - v);
  return { ...x, sid, v, must, lft, short: lft >= 1 && lft > x.left ? lft : 0, over: v > x.held ? cent(v - x.held) : 0, stop: x.lost > 0 && v >= Math.max(x.held, 0) + 1 };
}
function handShow() {
  const sid = $('#h_st')?.value, has = $('#h_has'), res = $('#h_res'); if (!has || !S.hs) return;
  if (S.was || !HAS.far) {   // a correction: what it does is said, how much is missing after it the base works out
    const v = amt($('#h_amt').value), d = S.was && HAS.far && sid === S.was.staff_id && v > 0 ? cent(+S.was.amount - v) : 0; res.hidden = !(d > 0); res.textContent = d > 0 ? `${dfSum(d)} so'm yana xodim qo'lida hisoblanadi. Yetishmasa, «Farqlar»da qizil farq ochiladi.` : ''; return;
  }
  const c = sid && handCalc(), so = v => `<b>${dfSum(v)}</b>`;
  has.hidden = !sid; if (sid) has.innerHTML = `Qo'lida ${so(c.held)} so'm${c.left ? `, shundan ${so(c.left)} — ochiq farq${c.held - c.left >= 1 ? `, ${so(c.held - c.left)} — oxirgi topshirishdan keyin yozilgan` : ''}` : ''}`;
  const has1 = sid && c.v > 0, need = has1 && !c.stop && (c.short > 0 || S.hs.force);
  $('#h_why').hidden = !need;
  const t = !has1 ? '' : c.stop ? `Uning ${so(c.lost)} so'm puli «yo'qolgan» deb yozilgan. Shuni olib kelgan bo'lsa, avval rahbar «Farqlar»da qarorni qaytarsin («Qayta ochish»), keyin pulni qabul qiling. Qaror yozilgan oy yopilgan bo'lsa, ortig'ini «Pul kiritildi» bilan yozing.`
    : c.over ? `Qo'lida ${so(c.held)} so'm hisoblanadi, siz ${so(c.over)} so'm ko'p qabul qilyapsiz. Biror to'lov hali yozilmagan bo'lishi mumkin: qaysi do'kondan olganini so'rang.`
    : c.short ? `Topshirishi kerak ${so(c.must)}, topshirilyapti ${so(c.v)}: <b>${dfSum(c.lft)} so'm yetishmaydi</b>. Pul uning qo'lida qoladi va «Farqlar»ga uning nomiga yoziladi. Sababini tanlang.`
    : c.lft >= 1 ? `${so(c.lft)} so'm qoladi — bu avvalgi ochiq farq.` : '';
  res.innerHTML = t; res.hidden = !t; res.className = 'note' + (!t ? '' : c.stop || c.short ? ' bad' : c.over ? ' warn' : '');
}
async function handSave(btn, id = '') {
  const sid = $('#h_st').value, sumv = amt($('#h_amt').value);
  if (!sid) return toast('Kim topshirganini tanlang', 1); if (!(sumv > 0)) return toast('Summani kiriting', 1);
  const date = dayOk('#h_date'); if (!date) return;
  const far = !id && HAS.far, f = S.hs, sent = S.wr?.hand?.sent, c = far ? handCalc() : { held: onHand(sid) + (id && S.was.staff_id === sid ? +S.was.amount : 0) };   // what is being changed was taken off his cash already
  const rk = $('#h_rk').value, rs = $('#h_rs').value.trim(), need = far && !c.stop && (c.short > 0 || f.force);
  if (far && !sent && c.stop) return toast("Bu xodimning puli «yo'qolgan» deb yozilgan: avval rahbar «Farqlar»da qarorni qaytarsin", 1);
  if (need && !rsnOk(rk, rs, $('#h_rs'))) return;
  if (sumv > c.held + (far ? 0.004 : 0.5) && !sent && !(await ask(`${sName(sid)} qo'lida ${dfSum(c.held)} so'm hisoblangan, siz ${dfSum(sumv)} so'm yozyapsiz: ${dfSum(sumv - c.held)} so'm ko'p. Shunday saqlansinmi?`))) return;
  const p = { staff_id: sid, amount: sumv, date, note: $('#h_note').value.trim() || null, ...(D.boxes.length ? { cashbox_id: $('#h_box').value || null } : {}), ...(far ? { seen: c.held } : {}), ...(need ? { why_kind: rk, why: rs || null } : {}) };
  if (id) return docFix(btn, 'handfix', id, p, async () => { closeSheet(); toast("O'zgartirildi"); await saved('hands', 'cash', 'boxrep', 'fixes', 'iss'); render(); });
  await busy(btn, async () => {
    try {
      return await write('hand', { c: sid, s: sumv, p }, async () => {
        closeSheet(); toast(`Qabul qilindi: ${sName(sid)}, ${fm(sumv)} so'm${need && c.short ? `. Farq yozildi: ${dfSum(c.short)} so'm` : ''}`); await saved('hands', 'cash', 'boxrep', 'iss'); render(); });
    } catch (e) {
      if (S.hs !== f || !$('#h_res')) throw e;
      if (/Sababini tanlang/.test(e.message)) f.force = true;   // (a day before today: the base knows what he should have handed in by then)
      // he has another sum now: another phone has taken it, or a payment has come. The window shows the new one and waits for one more press
      if (/^Qo'lidagi pul hozirgina o'zgardi/.test(e.message)) {
        const was = c.held; await readIn(['cash', 'iss', 'pays']); f.m.clear(); const now = hsOf(sid).held; handShow(); for (const o of $('#h_st').options) if (o.value) o.textContent = `${sName(o.value)} · qo'lida ${fm(onHand(o.value))}`; if (now === was) throw e;   // (it could not be read: the base's own words say how much)
        throw Object.assign(new Error(`Qo'lidagi pul shu orada o'zgardi: ${dfSum(was)} edi, endi ${dfSum(now)} so'm. Hech narsa yozilmadi: summani tekshirib, yana bosing.`), { keep: true });
      }
      handShow(); throw e;
    }
  });
}

/* ---------- a document of money that is there, changed (0032) ----------
   only by the function of the base, with the reason; the base keeps what stood there. Shown on the document itself: what it was (crossed out), what it is, when, by whom, why */
const FXN = { amount: 'Summa', date: 'Sana', staff_id: 'Kim topshirdi', supplier_id: 'Kimga', category: 'Turi', from_id: 'Qayerdan', to_id: 'Qayerga', cashbox_id: 'Kassa', driver_id: 'Mashina', liters: 'Litr', note: 'Izoh', d1: 'Ishga kelgan kuni', d2: 'Oxirgi ish kuni' };
const fxVal = (k, v) => k === 'd1' ? v ? dFull(v) : 'boshidan' : k === 'd2' ? v ? dFull(v) : 'ishlayapti' : k === 'from_id' ? v ? boxName(v) : 'tashqaridan' : k === 'to_id' ? v ? boxName(v) : 'tashqariga' : k === 'cashbox_id' ? boxW(v)[1] : v == null || v === '' ? '—' : k === 'amount' ? dfSum(v) : k === 'liters' ? fmq(v) : k === 'date' ? dFull(v) : k === 'supplier_id' ? supName(v) : /_id$/.test(k) ? sName(v) : v;
const fixBits = r => Object.keys(FXN).filter(k => k in r.was && (k !== 'cashbox_id' || D.boxes.length)).map(k => `${FXN[k]}: <s>${esc(fxVal(k, r.was[k]))}</s> → <b>${esc(fxVal(k, r.now[k]))}</b>`).join(', ');   // (the names of the boxes are the office's)
const fixHtml = id => { const l = D.fixes.get(id); return l ? `<br><span class="bdg warn">O'zgartirilgan</span>${l.map(r => `<br><small class="mut">${ddm(tkDay(r.created_at))} ${tkHm(r.created_at)} · ${esc(r.created_by ? sName(r.created_by) : '—')} · ${fixBits(r)} · «${esc(r.reason)}»</small>`).join('')}` : ''; };
// which lines the page on the screen needs: from what day, of which tables
const fixWant = () => { const min = l => l.reduce((m, x) => x.date < m ? x.date : m, today());
  return S.view === 'kassa' ? [S.month + '-01', 'expenses', 'handovers', 'cash_moves'] : S.view === 'ombor' ? [min(D.spays), 'supplier_payments'] : S.view === 'hisob' ? [min(D.hands), 'handovers'] : null; };
function fixFill() { const w = fixWant()?.join(); if (w && HAS.fix !== false && MO.fixes !== w && !NET.run.has('fixes') && !NET.bad.has('fixes')) readIn(['fixes']).then(netDraw); }
const fixWhy = id => `<label class="fld"><span>Nega o'zgartirilyapti</span><input id="fx_why" maxlength="300" autocomplete="off" placeholder="Masalan: summa xato yozilgan"></label>${D.fixes.has(id) ? `<p style="margin:0">${fixHtml(id).slice(4)}</p>` : ''}`;
const fixNow = (old, row) => Object.fromEntries(Object.entries(row).filter(([k, v]) => (old[k] || null) !== (v || null)));
async function docFix(btn, kind, id, row, done) {
  const reason = $('#fx_why').value.trim();
  // (sent before and not answered yet: it may be what stands there now)
  if (!Object.keys(fixNow(S.was, row)).length && !S.wr?.[kind]?.sent && !wMine(e => e.id === `${kind}:${id}`).length) return toast("Hech narsa o'zgartirilmadi", 1);
  if (reason.length < 3) { $('#fx_why').focus(); return toast("Nega o'zgartirilayotganini yozing", 1); }
  await busy(btn, async () => { if (await boxAsk(kind, FXT[kind], { ...S.was, ...row }, S.was)) await write(kind, { id, s: row.amount, p: { ...row, reason }, old: S.was }, done); });
}
const FXT = { expfix: 'expenses', movefix: 'cash_moves', handfix: 'handovers', suppayfix: 'supplier_payments' };
// how such a change is sent: the fields that differ, and all that the window showed — by that the base refuses the same thing sent twice, and it is found there
function fixW(tbl, see) { return { step: 1,   // (hoisted: another section's kinds are described with it before this one has run)
  tbl, rpc: 'doc_fix', at: x => x.fx?.created_at, who: x => x.fx?.created_by, see: x => ({ ...see(x), Sababi: x.fx ? x.fx.reason || '' : x.reason }),
  arg: (w, old) => { const { reason, ...row } = w.p; return { p: { rid: newId(), tbl, id: w.id, reason, was: wPick(old, Object.keys(row).join(' ')), now: fixNow(old, row) } }; },
  look: id => Promise.all([sb.from(tbl).select('*').eq('id', id).maybeSingle(), sb.from('doc_fixes').select('reason, created_by, created_at').eq('row_id', id).order('created_at', { ascending: false }).limit(1)])
    .then(([r, f]) => r.error ? r : f.error ? f : { data: r.data && { ...r.data, fx: f.data[0] || {} } }) }; }

/* ---------- a debt corrected (0032): the owner's own document, of a shop or of a supplier ---------- */
const dfName = id => M.clients.get(id)?.name || supName(id), dfOld = e => /^Qarz hozirgina o'zgardi/.test(e?.message || ''), dfSum = v => { const c = Math.round(Math.abs(v) * 100); return (+v < 0 && c ? '−' : '') + fm(Math.floor(c / 100)).replace(/ /g, '\u00a0') + (c % 100 ? ',' + String(c % 100).padStart(2, '0').replace(/0$/, '') : ''); };   // with the tiyin, when there are any; one sum is never on two lines
/* a debt corrected reaches an open program of who names it to the shop (0034, core.js: live-ping). PING: the shops named since the last reading. PINGD: what was read of
   them, until a reading of the whole list that began later has come: one that began earlier and comes after does not bring the old debt back */
const PING = new Set(), PINGD = new Map();
function pingPut() {
  for (const [id, x] of PINGD) {
    const d = x.n > (NET.at.get('debts') || 0), a = x.n > (NET.at.get('aging') || 0); if (!d && !a) { PINGD.delete(id); continue; }
    if (d) if (x.d) debtRow(x.d); else for (const m of [D.debt, D.room, D.lastOrd]) m.delete(id);   // (no row: the shop is another agent's now)
    if (a && x.a !== undefined) if (x.a) D.aging.set(id, x.a); else D.aging.delete(id);
  }
}
const debtRow = r => { D.debt.set(r.client_id, +r.debt); D.lastOrd.set(r.client_id, r.last_order); if (r.room == null) D.room.delete(r.client_id); else D.room.set(r.client_id, +r.room); };
const dfDebt = (id, sup) => sup ? D.sdebt.get(id)?.d || 0 : debtOf(id);
// key: c|a shop, s|a supplier
function debtSheet(key) {
  const [k, id] = key.split('|'), sup = k === 's'; if (!ready(() => debtSheet(key), [sup ? 'sup' : 'debts'], [], null, ['clients', 'sup'])) return;
  openSheet(`${shHead('Qarzni tuzatish · ' + dfName(id))}<div class="sh-b"><p class="note" id="df_cur" style="margin:0"></p>
    <div class="fld"><span>${sup ? 'Qarzimiz' : 'Qarz'} qaysi tomonga tuzatiladi</span><div class="seg" id="df_kind" data-kind="" role="group" aria-label="Qaysi tomonga"><button data-a="dfKind" data-id="+">Qarz oshadi</button><button data-a="dfKind" data-id="-">Qarz kamayadi</button></div></div>
    <div class="row2"><label class="fld"><span>Qancha, so'm</span><input id="df_amt" inputmode="numeric" autocomplete="off"></label>${dayFld('df_date')}</div>
    <label class="fld"><span>Sababi</span><input id="df_why" maxlength="300" autocomplete="off" placeholder="Masalan: ilovadan oldingi qarz"><small>Bu matn dalolatnomada ko'rinadi</small></label>
    <p class="note" id="df_res" role="status" style="margin:0"></p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="dfSave">Saqlash</button></div>`);
  S.df = { id, sup, debt: dfDebt(id, sup) }; debtShow();
}
const dfVal = () => { const k = $('#df_kind').dataset.kind, a = amt($('#df_amt').value); return k && a > 0 ? k === '-' ? -a : a : NaN; };
// the debt as the owner sees it, and what it will be
function debtShow() {
  const { sup, debt } = S.df, v = dfVal(), t = Math.round((debt + v) * 100) / 100, el = $('#df_res');
  $('#df_cur').innerHTML = `${sup ? 'Unga hozirgi qarzimiz' : 'Hozirgi qarzi'}: <b>${dfSum(debt)}</b> so'm`;
  el.innerHTML = Number.isNaN(v) ? "Qarz oshadimi yoki kamayadimi — tanlang va summani yozing: tuzatishdan keyin qancha bo'lishi shu yerda chiqadi." : `Tuzatishdan keyin: ${dfSum(debt)} ${v > 0 ? '+' : '−'} ${dfSum(Math.abs(v))} = <b>${dfSum(t)}</b> so'm${t < -0.004 ? ` (${sup ? "oldindan to'langan" : "do'kon oldindan to'lagan"})` : ''}`;
}
async function debtSave(btn) {
  const f = S.df, v = dfVal(), reason = $('#df_why').value.trim(); if (!$('#df_kind').dataset.kind) return toast('Qarz oshadimi yoki kamayadimi — tanlang', 1);
  if (Number.isNaN(v)) return toast('Summani kiriting', 1); if (reason.length < 3) { $('#df_why').focus(); return toast('Tuzatish sababini yozing', 1); }
  const date = dayOk('#df_date'); if (!date) return;
  const name = dfName(f.id);   // (taken while the window is open: after it the list of the suppliers may be nobody's)
  await busy(btn, async () => {
    for (let t = ''; ;) {
      if (!(await ask(`${t}${name}: qarz ${dfSum(f.debt)} so'mdan ${dfSum(Math.round((f.debt + v) * 100) / 100)} so'mga ${v > 0 ? 'oshadi' : 'kamayadi'}. Bu hujjat o'chirilmaydi va o'zgartirilmaydi. Yozilsinmi?`))) return;
      try {
        S.dfNow = null;
        return await write('debtfix', { c: f.id, s: v, p: { [f.sup ? 'supplier_id' : 'client_id']: f.id, amount: v, date, reason, seen: f.debt } }, async () => { closeSheet(); toast(`Qarz tuzatildi: ${name}`); await saved('debts', 'aging', 'sup', 'fixes'); render(); });
      } catch (e) {
        if (S.dfNow == null || S.df !== f || !$('#df_res')) throw e;
        // the debt has become another one since the window was opened: the new one is shown, and it is asked again
        const was = f.debt; await readIn([f.sup ? 'sup' : 'debts']); f.debt = +S.dfNow; debtShow(); t = `Qarz shu orada o'zgardi: ${dfSum(was)} edi, endi ${dfSum(f.debt)} so'm. Hech narsa saqlanmadi. `;
      }
    }
  });
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const boxW = v => [v || '', v ? boxName(v) : 'asosiy'], sumW = v => [Math.round(+v * 100) / 100, wSum(v)], goCash = () => { if (S.view !== 'kassa') location.hash = 'kassa'; };
const wToday = x => tkDay(x.created_at) === today();
// an expense and the salary paid (staff.js) are rows of one table
const seeE = x => ({ Turi: x.category, Summa: sumW(x.amount), Sana: wDay(x.date), Kassa: boxW(x.cashbox_id), Izoh: x.note || '', Mashina: 'driver_id' in x ? wWho(x.driver_id) : undefined, Litr: 'liters' in x ? [+x.liters || 0, String(+x.liters || 0)] : undefined, Kim: wWho(x.staff_id), Oy: x.salary_month || '' });
const colTxt = x => `${cName(x.client_id)}${x.got ? ', ' + wSum(x.got) : ''}`, colW = { tbl: 'collections', about: (x, w) => x.id === w.p.id, look: (id, w) => sb.from('collections').select('*').eq(w ? 'id' : 'done_rid', w ? w.p.id : id).maybeSingle(), act: x => x.status !== 'open', at: x => x.done_at, ver: x => x.done_at || x.created_at, txt: colTxt, lists: ['cols', 'debts', 'pays', 'cash', 'clients'], fix: "Xato bo'lsa, ofisga ayting." };
// the same words for a record and for what is done to it: from its row, and by its number from the lists of this phone
const payT = x => `${cName(x.client_id)}, ${wSum(x.amount)}, ${PM[x.method] || x.method}`, expT = x => `${x.category}, ${wSum(x.amount)}`, handT = x => `${sName(x.staff_id)}, ${wSum(x.amount)}`;
const moveT = x => `${x.from_id ? boxName(x.from_id) : 'tashqaridan'} → ${x.to_id ? boxName(x.to_id) : 'tashqariga'}, ${wSum(x.amount)}`, issT = x => `${isBox(x) ? boxName(x.cashbox_id || x.box) : isCnt(x) ? TUR.sanoq : whoOf(x)}, ${wSum('actual' in x ? issDiff(x) : '')}`;
const openExp = id => { goCash(); const e = D.exps.find(x => x.id === id); if (e) expSheet(e); }, openMove = id => { goCash(); const x = D.moves.find(y => y.id === id); if (x) moveSheet(mvKind(x), '', x); };
const openHand = id => { goCash(); const x = D.hands.find(y => y.id === id); if (x) handSheet(x.staff_id, x); }, seeH = x => ({ Kim: wWho(x.staff_id), Summa: sumW(x.amount), Sana: wDay(x.date), Kassa: boxW(x.cashbox_id), Izoh: x.note || '' });
const seeM = x => ({ Qayerdan: [x.from_id || '', x.from_id ? boxName(x.from_id) : 'tashqaridan'], Qayerga: [x.to_id || '', x.to_id ? boxName(x.to_id) : 'tashqariga'], Summa: sumW(x.amount), Sana: wDay(x.date), Izoh: x.note || '', Sabab: x.reason_kind ?? undefined });
// p: a reason that was not changed is not sent (isSave), so it is not compared either
const seeI = x => ({ Kassa: boxW(x.box || x.cashbox_id), Sana: x.count ? undefined : wDay(x.date), 'Kerak edi': sumW(x.expected), Chiqdi: sumW(x.actual), Agent: wWho(x.agent_id), Dostavshik: wWho(x.driver_id), 'Qabul qildi': wWho(x.taker_id), Izoh: x.note || '', Sabab: 'reason_kind' in x ? x.reason_kind || '' : undefined, Batafsil: 'reason' in x ? x.reason || '' : undefined });
const LOSTL = ['iss', 'hands', 'cash', 'exps', 'boxrep', 'moves', 'rep', 'pnl', 'short', 'woffs'];   // a write-off is two papers: a handover and an expense; of goods — a write-off of the stock; of a box — an expense and the sum put back to the box
const issW = { step: 1, tbl: 'cash_issues', lists: ['iss'], txt: issT, of: [() => D.iss, issT] };
writes({
  pay: { t: "To'lov", tbl: 'payments', lists: ['pays', 'debts', 'cash', 'boxrep'], txt: payT, told: (id, w, k) => notifyShop('payment', id, k),
    // cash a driver or an agent holds is in no box, whatever box was chosen
    see: x => ({ Mijoz: [x.client_id, cName(x.client_id)], Summa: sumW(x.amount), Sana: wDay(x.date), Usul: [x.method, PM[x.method]], 'Pulni oldi': [x.staff_id || '', x.staff_id ? sName(x.staff_id) : 'ofis'], Kassa: x.method === 'cash' && x.staff_id ? '' : boxW(x.cashbox_id), Izoh: x.note || '' }),
    twin: w => D.pays.find(x => x.client_id === w.p.client_id && x.method === w.p.method && Math.abs(+x.amount - +w.p.amount) < 0.005 && wToday(x)), open: goCash, fix: "To'lovlar ro'yxatida uni o'chirib, to'g'risini yozing." },
  exp: { t: 'Xarajat', tbl: 'expenses', lists: ['exps', 'boxrep', 'rep', 'pnl'], txt: expT, see: seeE, open: openExp },
  // (a base before 0035 has no function of its own for it: the row itself, as before. The reason is compared only when both have one: the base keeps none when nothing was missing after all, and the window opened again does not ask for it twice)
  hand: { t: 'Topshirilgan pul', tbl: 'handovers', get rpc() { return HAS.far ? 'hand_save' : undefined; }, lists: ['hands', 'cash', 'boxrep', 'iss'], txt: handT, see: x => ({ ...seeH(x), 'Nega kam': x.why_kind ? x.why_kind + (x.why ? ' — ' + x.why : '') : undefined }),
    twin: w => D.hands.find(x => x.staff_id === w.p.staff_id && Math.abs(+x.amount - +w.p.amount) < 0.005 && wToday(x)), open: openHand },
  move: { t: "Kassadagi pul harakati", tbl: 'cash_moves', lists: ['moves', 'boxrep'], txt: moveT, see: seeM, open: openMove },
  issue: { t: 'Kassa farqi', tbl: 'cash_issues', rpc: 'cash_issue_save', lists: ['iss', 'moves', 'boxrep'], txt: issT, see: seeI, open: id => issOpen(id) },
  col: { ...colW, t: "Qarzga olingan pul", rpc: 'col_collect', see: x => { const v = 'status' in x ? x.status === 'done' ? x.got : null : x.amount; return { Olindi: [v == null ? '' : Math.round(+v), v == null ? colStT(x) : wSum(v)] }; } },
  colno: { ...colW, t: '«Ololmadim»', rpc: 'col_fail', see: x => ({ Sabab: x.status ? x.status === 'failed' ? x.reason : colStT(x) : [x.reason, x.note].filter(Boolean).join(' — ') }) },
  // several shops given at one time: one number for all of them (batch), which the base knows
  colgive: { t: 'Inkassatsiyaga topshirish', rpc: 'col_assign', tbl: 'collections', lists: ['cols'], txt: x => `${sName(x.driver_id)}, ${x.items.length} ta do'kon`,
    look: id => sb.from('collections').select('*').eq('batch', id).then(r => r.error ? r : { data: r.data.length ? { ...r.data[0], items: r.data } : null }),
    see: x => { const l = x.items.map(i => [i.client_id, Math.round(+i.amount * 100) / 100]).sort((a, b) => a[0] < b[0] ? -1 : 1); return { Dostavshik: wWho(x.driver_id), Kun: wDay(x.date), "Do'konlar": [l, l.map(i => `${cName(i[0])} — ${wSum(i[1])}`).join(', ')] }; }, open: goCash, fix: "Xato topshirilgan do'konni ro'yxatda bekor qilib, qaytadan topshiring." },
  colcancel: { step: 1, t: 'Inkassatsiyani bekor qilish', tbl: 'collections', rpc: 'col_cancel', arg: w => ({ cid: w.id, reason: w.p.reason }), lists: ['cols'], act: x => x.status === 'cancelled', at: x => x.done_at, who: x => x.done_by, txt: x => `${cName(x.client_id)}, ${wSum(x.amount)}`, of: [() => D.cols, x => `${cName(x.client_id)}, ${wSum(x.amount)}`] },
  // what is done to a record that is there
  paydel: { step: 1, gone: 1, doc: 1, t: "To'lovni o'chirish", tbl: 'payments', lists: ['pays', 'debts', 'cash', 'boxrep', 'iss'], of: [() => D.pays, payT] },
  expdel: { step: 1, gone: 1, doc: 1, t: "Xarajatni o'chirish", tbl: 'expenses', lists: ['exps', 'boxrep', 'rep', 'pnl', 'sal'], of: [() => D.exps, expT] },
  handdel: { step: 1, gone: 1, doc: 1, t: "Topshirilgan pulni o'chirish", tbl: 'handovers', lists: ['hands', 'cash', 'boxrep', 'iss'], of: [() => D.hands, handT] },
  movedel: { step: 1, gone: 1, doc: 1, t: "Pul harakatini o'chirish", tbl: 'cash_moves', lists: ['moves', 'boxrep'], of: [() => D.moves, moveT] },
  expfix: { ...fixW('expenses', seeE), t: "Xarajatni o'zgartirish", lists: ['exps', 'boxrep', 'rep', 'pnl', 'fixes'], txt: expT, of: [() => D.exps, expT], open: openExp },
  movefix: { ...fixW('cash_moves', seeM), t: "Pul harakatini o'zgartirish", lists: ['moves', 'boxrep', 'fixes'], txt: moveT, of: [() => D.moves, moveT], open: openMove },
  handfix: { ...fixW('handovers', seeH), t: "Topshirilgan pulni o'zgartirish", lists: ['hands', 'cash', 'boxrep', 'fixes', 'iss'], txt: handT, of: [() => D.hands, handT], open: openHand },
  // a debt is corrected by a document of its own (0032): it is never changed and never deleted, a slip is corrected by one the other way
  debtfix: { t: 'Qarzni tuzatish', tbl: 'debt_fixes', rpc: 'debt_fix', lists: ['debts', 'aging', 'sup', 'fixes'], txt: x => `${dfName(x.client_id || x.supplier_id)}, ${+x.amount > 0 ? '+' : '−'}${wSum(Math.abs(x.amount))}`,
    see: x => ({ Kimning: [x.client_id || x.supplier_id, dfName(x.client_id || x.supplier_id)], Summa: [Math.round(+x.amount * 100) / 100, `${+x.amount > 0 ? '+' : '−'}${wSum(Math.abs(x.amount))}`], Sana: wDay(x.date), Sababi: x.reason || '' }),
    says: e => { if (dfOld(e)) S.dfNow = e.details; return ''; }, fix: "Tuzatish hujjati o'zgarmaydi: xato bo'lsa, teskari hujjat yozing." },
  // a box counted: the base writes the difference as a money move of today and keeps no number of it. Mine is the move of this box written by me since then
  cashcount: { step: 1, make: 1, t: 'Kassa sanog\'i', rpc: 'cash_count', arg: w => ({ box: w.id, counted: w.p.counted, seen: w.p.seen, note: w.p.note }), lists: ['moves', 'boxrep'], at: x => x.created_at, who: x => x.created_by, txt: moveT, of: boxName,
    look: (id, w, e) => sb.from('cash_moves').select('*').eq('created_by', S.me.id).gte('created_at', new Date(e.t - 6e4).toISOString()).order('created_at', { ascending: false }).then(r => { if (r.error) return r;
      const l = r.data.filter(x => x.from_id === id || x.to_id === id), x = w && l.find(x => Math.abs((x.to_id === id ? +x.amount : -x.amount) - w.p.seen) < 0.005) || l[0]; return { data: x ? { ...x, box: id } : null }; }),
    see: (x, p) => { const v = 'seen' in x ? +x.seen : x.to_id === x.box ? +x.amount : -x.amount; return { Qoldiq: [Math.round(v * 100) / 100, wSum('counted' in x ? x.counted : p ? +p.counted - +p.seen + v : v)] }; }, open: (id, x) => openMove(x.id) },
  issfix: { ...issW, t: "Kassa farqini o'zgartirish", rpc: 'cash_issue_save', lists: ['iss', 'moves', 'boxrep'], at: x => x.edited_at,
    arg: (w, old) => ({ p: { ...w.p, was: wPick(old, 'date cashbox_id expected actual agent_id driver_id taker_id note' + ('reason_kind' in w.p ? ' reason_kind reason' : '')) } }), who: x => x.edited_by, see: seeI, open: id => issOpen(id) },
  issnote: { ...issW, t: 'Farqning sababi', rpc: 'issue_note', arg: w => ({ p: { id: w.id, ...w.p } }), act: x => x.status !== 'new', at: x => x.reason_at, who: x => x.reason_by,
    see: x => ({ Sabab: x.reason_kind || '', Batafsil: x.reason || '', ...Object.fromEntries([['driver_id', 'Dostavshik'], ['agent_id', 'Agent'], ['taker_id', 'Qabul qildi']].map(([k, t]) => [t, x[k] ? wWho(x[k]) : undefined])) }), open: id => issOpen(id) },
  isslost: { ...issW, t: "Yo'qolgan deb yozish", rpc: 'issue_lost', arg: (w, old) => ({ p: { rid: newId(), id: w.id, seen: isBox(old) ? lossOf(old) : old.left_sum, why: w.p.why } }), lists: LOSTL, act: isLoss, at: x => x.resolved_at, who: x => x.resolved_by,
    see: x => ({ Sababi: ('lost_why' in x ? x.lost_why : x.why) || '' }), open: id => issOpen(id) },
  sundo: { step: 1, gone: 1, kept: 1, t: 'Omborga qaytgan mol qabulini bekor qilish', tbl: 'short_docs', rpc: 'short_undo', arg: w => ({ p: { id: w.id, reason: w.p.why } }), lists: ['short', 'stock', 'iss', 'woffs', 'rep', 'pnl'], of: [() => S.gh || [], x => qbTxt(qbTot(x.its))] },
  issreason: { ...issW, t: 'Farqning sababi', rpc: 'cash_issue_reason_was', arg: (w, old) => ({ iid: w.id, kind: w.p.kind, txt: w.p.txt, was: wPick(old, 'reason_kind reason') }), at: x => x.reason_at, who: x => x.reason_by, see: x => 'kind' in x ? { Sabab: x.kind, Batafsil: x.txt || '' } : { Sabab: x.reason_kind || '', Batafsil: x.reason || '' }, open: id => issOpen(id) },
  issfine: { ...issW, t: 'Jarima', rpc: 'cash_issue_fine_was', lists: ['iss', 'sal'], says: oySays, arg: (w, old) => ({ iid: w.id, ...w.p, was: wPick(old, 'fine fine_staff fine_note') }), at: x => x.fine_at, who: x => x.fine_by, see: x => 'fine_sum' in x ? { Jarima: sumW(x.fine_sum), "Kim to'laydi": wWho(x.fine_who), Izoh: x.note || '' } : { Jarima: sumW(x.fine || 0), "Kim to'laydi": wWho(x.fine_staff), Izoh: x.fine_note || '' }, open: id => isFineSheet(id) },
  issfinedel: { ...issW, t: 'Jarimani olib tashlash', rpc: 'cash_issue_fine_was', lists: ['iss', 'sal'], arg: (w, old) => ({ iid: w.id, fine_sum: null, fine_who: null, note: null, was: wPick(old, 'fine fine_staff fine_note') }), act: x => !x.fine },
  issok: { ...issW, t: 'Farqni «Hal qilindi» deb belgilash', rpc: 'cash_issue_resolve', arg: w => ({ iid: w.id, ok: true }), act: x => x.status === 'resolved', at: x => x.resolved_at, who: x => x.resolved_by },
  issopen: { ...issW, t: 'Farqni qayta ochish', rpc: 'cash_issue_resolve', arg: w => ({ iid: w.id, ok: false }), lists: LOSTL, act: x => x.status !== 'resolved' },
  issdel: { ...issW, t: "Kassa farqini o'chirish", gone: 1, kept: 1, rpc: 'cash_issue_delete', arg: w => ({ iid: w.id, why: w.p.why }), lists: ['iss', 'moves', 'boxrep', 'sal'] },
});
buttons({
  // cash collection (0022)
  colNew: id => colNewSheet(id || ''),
  colGive: (id, b) => colGive(b),
  colOpen: id => colSheet(id),
  colNo: id => colFailSheet(id),
  colGot: (id, b) => colGot(id, b),
  colFail: (id, b) => colFail(id, b),
  colCancel: (id, b) => busy(b, async () => { const x = D.cols.find(y => y.id === id); if (!x) return;
    const why = await ask(`${cName(x.client_id)}: ${sName(x.driver_id)}ga topshirilgan ${fm(x.amount)} so'm inkassatsiya bekor qilinsinmi?`, 1); if (!why) return;
    try { await write('colcancel', { id, c: x.client_id, p: { reason: why }, ok: 'Bekor qilindi' }); } catch (e) { await load('cols').catch(() => { }); render(); throw e; } }),
  // money
  kPay: id => paySheet(id),
  kPaySave: (id, b) => paySave(b),
  kExp: () => expSheet(),
  kExpEdit: id => { const e = D.exps.find(x => x.id === id); if (e) expSheet(e); },
  kExpSave: (id, b) => expSave(b, id),
  kHand: id => handSheet(id),
  kHandEdit: id => { const x = D.hands.find(y => y.id === id); if (x) handSheet(x.staff_id, x); },
  kHandSave: (id, b) => handSave(b, id),
  // a debt corrected
  dfNew: id => debtSheet(id),
  dfKind: (id, b) => { const seg = b.closest('.seg'); seg.dataset.kind = id; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); debtShow(); },
  dfSave: (id, b) => debtSave(b),
  kPayDel: (id, b) => busy(b, async () => { const p = D.pays.find(x => x.id === id); if (p.order_id) await freshen('orders'); const mn = await delMinus('payments', p), o = p.order_id && D.orders.find(x => x.id === p.order_id);
    const why = await ask(`${cName(p.client_id)}: ${fm(p.amount)} so'm (${PM[p.method]}${p.order_id ? `, ${o ? o.no + ' ' : ''}yetkazishda olingan` : ''}) to'lovi o'chirilsinmi? Do'konning qarzi shuncha oshadi.${mn}${dayBad(p.date) ? " To'g'risini shu sana bilan faqat rahbar yozadi." : ''}`, 1); if (!why) return;
    await write('paydel', { id, c: p.client_id, s: p.amount, p: { why }, ok: "To'lov o'chirildi" }); }),
  kExpDel: (id, b) => busy(b, async () => { const e = D.exps.find(x => x.id === id); const why = await ask(`«${e.category}» xarajati, ${fm(e.amount)} so'm, o'chirilsinmi?`, 1); if (!why) return; await write('expdel', { id, s: e.amount, p: { why }, ok: "Xarajat o'chirildi" }); }),
  kHandDel: (id, b) => busy(b, async () => { const h = D.hands.find(x => x.id === id), mn = await delMinus('handovers', h), why = await ask(`${sName(h.staff_id)} topshirgan ${fm(h.amount)} so'm o'chirilsinmi? Pul yana uning qo'lida hisoblanadi.${HAS.far && (h.issue_id || D.iss.some(x => x.doc_id === id)) ? " Farq ham shunga qarab o'zgaradi." : ''}${mn}`, 1); if (!why) return; await write('handdel', { id, c: h.staff_id, s: h.amount, p: { why }, ok: "O'chirildi" }); }),
  // cashboxes and money moves
  mvNew: id => moveSheet(id),
  mvFix: id => moveSheet('fix', id),
  mvEdit: id => { const x = D.moves.find(y => y.id === id); if (x) moveSheet(mvKind(x), '', x); },
  // cash differences
  isEdit: id => { const x = D.iss.find(y => y.id === id); if (x) issueSheet(x); },
  isOpen: id => issOpen(id),
  isKind: (id, b) => { const seg = b.closest('.seg'); seg.dataset.kind = id; [...seg.children].forEach(x => x.classList.toggle('on', x === b)); isRes(); },
  isSave: (id, b) => isSave(b),
  isReason: id => noteSheet(id),
  isNoteSave: (id, b) => { const x = S.was, k = $('#is_rk1').value, t = $('#is_rs1').value.trim(); if (!rsnOk(k, t, $('#is_rs1'))) return;
    if ($('#is_tk') && issShut(x) && !S.wr?.issnote?.sent) return toast(noteShut(x), 1);
    const who = Object.fromEntries([['driver_id', '#is_dr'], ['agent_id', '#is_ag'], ['taker_id', '#is_tk']].map(([n, s]) => [n, $(s)?.value]).filter(x => x[1]));
    return busy(b, async () => { try { return await write('issnote', { id, p: { reason_kind: k, reason: t || null, ...who }, ok: 'Sabab yozildi: farq sariq' }); } catch (e) {
      // (this phone has not heard yet that the month is closed: the base says so)
      if (!$('#is_tk') || S.was !== x || !/ yopilgan: /.test(e.message)) throw e; await readIn(['closed']); if (!$('#is_tk') || S.was !== x || !issShut(x)) throw e; throw new Error(noteShut(x)); } }); },
  isLost: id => isLostSheet(id),
  isLostSave: (id, b) => { const x = S.was, why = $('#is_lw').value.trim(); if (why.length < 3) { $('#is_lw').focus(); return toast("Nega yo'qolgan deb yozilayotganini yozing", 1); }
    return busy(b, async () => {
      const mol = isMol(x), was = S.lostT, v = lossOf(x);
      try { return await write('isslost', { id, c: x.staff_id, s: v, p: { why }, old: x, ok: `Yo'qolgan deb yozildi: ${mol ? was : `${dfSum(v)} so'm`}` }); }
      catch (e) {   // some of it has been brought back meanwhile: what is missing now is shown, and it waits for one more press
        if (/^((Yetishmagan pul|Mashinadagi mol) hozirgina o'zgardi|Yetishmagan pul qolmagan|Mashinada mol qolmagan|Bu farq allaqachon hal qilingan)/.test(e?.message || '')) {
          const now = () => { const y = D.iss.find(i => i.id === id); return y ? y.status === 'resolved' ? 0 : Math.max(lossOf(y), 0) : 0; }, r = await afresh(['iss', mol ? 'short' : 'cash'], v, now, () => isLostSheet(id)), left = r && (mol ? molOf(x).length && qbTxt(qbTot(molOf(x))) : r.now >= 1);
          if (left) e.message = `${mol ? `Mashinadagi mol shu orada o'zgardi: ${was} edi, endi ${left}` : `Yetishmagan pul shu orada o'zgardi: ${dfSum(r.was)} edi, endi ${dfSum(r.now)} so'm`}. Hech narsa yozilmadi: ko'rib chiqib, yana bosing.`;
          else if (r) { closeSheet(); render(); e.message = `${mol ? 'Mashinada mol' : 'Yetishmagan pul'} qolmagan: farq hal bo'lgan. Hech narsa yozilmadi.`; } }
        throw e;
      } }); },
  isHist: id => isHist(id),
  shUndo: (id, b) => busy(b, async () => { const d = S.gh?.find(y => y.id === id); if (!d) return; const n = new Set(d.its.map(i => i.issue_id)).size;
    // (what a count had added already: its write-off goes with it, and the stock is what it was)
    const T = l => qbTxt(qbTot(l)), cnt = d.its.filter(i => i.count_id), out = d.its.filter(i => !i.count_id), t = `ombor qoldig'i ${cnt.length ? `kamayadi: ${T(out)}` : 'shuncha kamayadi'}`;
    const why = await ask(`${tm(d.created_at)} qabuli bekor qilinsinmi? ${qbTxt(qbTot(d.its))}${n > 1 ? ` (${n} ta buyurtmadan, hammasi birga)` : ''} yana ${d.staff_id ? sName(d.staff_id) + 'ning mashinasida' : 'mashinada'} hisoblanadi${out.length ? `, ${t}` : ''}.${cnt.length ? ` ${T(cnt)} — sanoqdan oldin qaytgan, sanoq uni qo'shib bo'lgan: ombor qoldig'i o'zgarmaydi.` : ''}`, 1); if (!why) return;
    await write('sundo', { id, c: d.staff_id, p: { why }, ok: 'Qabul bekor qilindi' }); }),
  isTur: id => { S.f.is.tur = id; render(); },
  isReasonSave: (id, b) => { const k = $('#is_rk1').value, t = $('#is_rs1').value.trim(); if (!rsnOk(k, t, $('#is_rs1'))) return;
    return busy(b, () => write('issreason', { id, p: { kind: k, txt: t || null }, old: S.was, ok: 'Sabab yozildi: farq sariq' })); },
  isOk: (id, b) => busy(b, async () => { const x = D.iss.find(y => y.id === id); if (!x) return;
    if (!(await ask(`${dFull(x.date)}, ${issWhere(x)}: ${issSay(x)}. Sabab: ${issRk(x)}${x.reason ? ' — ' + x.reason : ''}.${x.fine ? ` Jarima: ${fm(x.fine)} so'm — ${sName(x.fine_staff)}.` : ' Jarima belgilanmagan.'} Hal qilindi (yashil) deb belgilansinmi?${boxLoss(x) ? " Foyda o'zgarmaydi: pul topilgan yoki sababi ma'lum bo'lsa — shu. Pul yo'qolgan bo'lsa, «Yo'qolgan»ni bosing." : ''}`))) return;
    await write('issok', { id, ok: 'Hal qilindi' }); }),
  isFine: id => isFineSheet(id),
  isFineSave: (id, b) => isFineSave(id, b),
  isFineApart: id => isFineSave(id, $('.sh-f .btn.pri', sbox), true),
  isFineSame: (id, b) => isFineSame(id, b),
  oyNo: () => { closeSheet(); toast('Yozilmadi: bu summa allaqachon ushlanadi'); },
  isFineAll: id => { const x = D.iss.find(y => y.id === id); if (!x) return; $('#is_fine').value = String(-issDiff(x)); oyOff(); const w = fineOn(x);
    if (w) { const sel = $('#is_fw'); if (![...sel.options].some(o => o.value === w)) sel.insertAdjacentHTML('beforeend', opts([[w, sName(w)]], w)); sel.value = w; $('#is_fway').textContent = fineWay(x, w); } },
  isFineDel: (id, b) => busy(b, async () => { const x = S.was; if (!(await ask(`Jarima olib tashlansinmi?${x?.fine && x.fine_month && HAS.oy ? ` ${sName(x.fine_staff)}: ${monthName(x.fine_month)} ish haqidan ${dfSum(x.fine)} so'm ushlanmaydi.` : ''}`))) return;
    await write('issfinedel', { id, old: S.was, ok: 'Jarima olib tashlandi' }); }),
  isReopen: (id, b) => busy(b, async () => { const x = D.iss.find(y => y.id === id); if (!x) return;
    if (!(await ask(isDoc(x) ? `Farq qayta ochilsinmi? U sariq bo'ladi: sababini yana o'zgartirish mumkin. Jarima o'z holicha qoladi.` : x.lost_id && isMol(x) ? `«Yo'qolgan» qarori qaytarilsinmi? Mol yana ${x.staff_id ? sName(x.staff_id) + 'ning mashinasida' : 'mashinada'} hisoblanadi, «Yo'qolgan mol» hisobdan chiqarishi o'chadi va foydadan ayrilmaydi. Jarima o'z holicha qoladi.` : x.lost_move ? `«Yo'qolgan» qarori qaytarilsinmi? «Yo'qolgan pul» xarajati (${dfSum(x.lost_sum)} so'm) o'chadi va foydadan ayrilmaydi. Kassa qoldig'i o'zgarmaydi: kamomad yana ochiq farq bo'ladi. Jarima o'z holicha qoladi.` : x.lost_id ? `«Yo'qolgan» qarori qaytarilsinmi? ${dfSum(x.lost_sum)} so'm yana ${sName(x.staff_id)} qo'lida hisoblanadi, «Yo'qolgan pul» xarajati o'chadi va foydadan ayrilmaydi. Jarima o'z holicha qoladi.` : `Farq qayta ochilsinmi? U sariq bo'ladi: sababini ${issShut(x) ? "yana o'zgartirish mumkin (oy yopilgan: summalari o'zgarmaydi)" : "va summalarini yana o'zgartirish mumkin"}. Jarima o'z holicha qoladi.`))) return;
    // (a case whose paper is not there any more goes away itself: there is nothing to decide about)
    await write('issopen', { id }, async (i, row, was) => { await saved(...LOSTL); render(); if (!was) toast(D.iss.some(y => y.id === id) ? 'Qayta ochildi' : "Bu farqning hujjati bazada yo'q edi: farq o'chirildi"); }); }),
  isDel: (id, b) => busy(b, async () => { const x = D.iss.find(y => y.id === id); if (!x) return;
    const why = await ask(`${dFull(x.date)}, ${boxName(x.cashbox_id)}: ${issDiff(x) < 0 ? 'kamomad' : 'ortiqcha'} ${fm(Math.abs(issDiff(x)))} so'm o'chirilsinmi? Kassadagi tuzatish ham o'chadi. Faqat xato yozilgan bo'lsa o'chiring.`, 1); if (!why) return;
    await write('issdel', { id, s: issDiff(x), p: { why }, ok: "O'chirildi" }); }),
  isSt: id => { S.f.is.st = id; render(); },
  isTab: id => { S.f.is.tab = S.role === 'rahbar' ? id : 'list'; render(); },
  // a person in the statistics: their cases, all of them
  isWho: id => { if (S.f.is.tab === 'stat' && S.role === 'rahbar') { S.f.is = { ...S.f.is, tab: 'list', st: 'all', who: id }; } else S.f.is.who = S.f.is.who === id ? '' : id; render(); },
  mvSave: (id, b) => mvSave(id, b),
  mvDel: (id, b) => busy(b, async () => { const x = D.moves.find(y => y.id === id); if (!x) return; const mn = await delMinus('cash_moves', x);
    const why = await ask(`${x.from_id ? boxName(x.from_id) : 'Tashqaridan'} → ${x.to_id ? boxName(x.to_id) : 'tashqariga'}, ${fm(x.amount)} so'm: yozuv o'chirilsinmi?${mn}`, 1); if (!why) return;
    await write('movedel', { id, s: x.amount, p: { why }, ok: "O'chirildi" }); }),
});
// D.room: how much more may be ordered by the shop's limit: the base counts it (0033), the program only shows it; no row — no limit, or an older base
loaders({
  // a function also gives at most 1000 rows a request: read it page by page
  debts: async () => { const n = NET.n, l = await all(() => sb.rpc('client_debts').order('client_id')); if (!newer('debts', n)) return; D.debt = new Map(l.map(r => [r.client_id, +r.debt])); D.room = new Map(l.filter(r => r.room != null).map(r => [r.client_id, +r.room])); D.lastOrd = new Map(l.map(r => [r.client_id, r.last_order])); pingPut(); limFresh(); },
  // the debts (and how old they are) of the shops named by the signal, and of no other
  ping: async () => {
    const n = NET.n, ids = [...PING]; PING.clear(); if (!ids.length) return;
    try {
      const [d, a] = await Promise.all([q(sb.rpc('client_debts').in('client_id', ids)), HAS.aging ? q(sb.rpc('debt_aging').in('client_id', ids)) : null]), of = (l, id) => l && (l.find(r => r.client_id === id) || null);
      for (const id of ids) if (!(PINGD.get(id)?.n > n)) PINGD.set(id, { n, d: of(d, id), a: a ? of(a, id) : undefined }); pingPut(); limFresh(ids);
    } catch (e) { ids.forEach(id => PING.add(id)); throw e; }
  },
  // money: the office gets the month on screen, a driver only their own payments of today
  pays: async () => {
    if (!isBoss() && S.role !== 'driver') return; const n = NET.n, m = S.month;
    const l = isBoss() ? await all(() => sb.from('payments').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false }).order('id'))
      : await all(() => sb.from('payments').select('*').eq('staff_id', S.me.id).eq('date', today()).order('created_at', { ascending: false }).order('id'));
    if (newer('pays', n)) D.pays = l;
  },
  exps: async () => { if (!isBoss()) return; const n = NET.n, m = S.month, l = await all(() => sb.from('expenses').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false }).order('id')); if (newer('exps', n)) D.exps = l; },
  hands: async () => {
    if (!isBoss() && S.role !== 'driver') return; const n = NET.n, m = S.month;
    const l = isBoss() ? await all(() => sb.from('handovers').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false }).order('id'))
      : await q(sb.from('handovers').select('*').eq('staff_id', S.me.id).order('date', { ascending: false }).limit(20));
    if (newer('hands', n)) D.hands = l;
  },
  cash: async () => { if (S.role === 'agent') return; const n = NET.n, l = await q(sb.rpc('cash_on_hand')); if (newer('cash', n)) D.cash = new Map(l.map(r => [r.staff_id, { got: +r.collected, gave: +r.handed }])); },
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
    try { [D.boxes, D.ecats] = await Promise.all([q(sb.from('cashboxes').select('*').order('sort').order('name')), q(sb.from('expense_categories').select('*').order('sort').order('name'))]); HAS.box = true; HAS.far = D.boxes.some(b => 'tick' in b); }   // (0035 marks the boxes; its way back takes the mark away)
    catch (e) { if (!noTbl(e)) throw e; console.warn('boxes', e); D.boxes = []; D.ecats = []; HAS.box = HAS.far = false; }
  },
  // cash differences (the office): all of them, newest first (until the database update is run there are none)
  iss: async () => { if (!isBoss()) return; try { D.iss = await all(() => sb.from('cash_issues').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }).order('id')); HAS.iss = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('iss', e); D.iss = []; HAS.iss = false; } },
  boxrep: async () => {
    if (!isBoss()) return; const n = NET.n, m = S.month;
    // MO.boxrep: the month the balances are of; for any other month the screen says «—», not nought
    try { const l = await q(sb.rpc('cashbox_report', { m })); if (m !== S.month || !newer('boxrep', n)) return; D.boxrep = new Map(l.map(r => [r.box_id, { b0: +r.bal0, inc: +r.inc, out: +r.outg, b1: +r.bal1 }])); MO.boxrep = m; }
    catch (e) { if (noTbl(e)) { D.boxrep = new Map(); MO.boxrep = m; } else throw e; }
  },
  moves: async () => {
    if (!isBoss()) return; const m = S.month;
    try { const l = await all(() => sb.from('cash_moves').select('*').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date', { ascending: false }).order('created_at', { ascending: false }).order('id')); if (m !== S.month) return; D.moves = l; MO.moves = m; }
    catch (e) { const no = noTbl(e); if (no || MO.moves !== m) D.moves = []; if (!no) throw e; }
  },
  // what was changed in the documents on the page (0032): when, by whom, why, what stood there. Asked only while a page that shows it is open: the money, the
  // stock (what was paid to suppliers, and the corrections of what is owed to them), a driver's own money
  fixes: async () => {
    const w = fixWant(); if (!w) return; const n = NET.n, key = w.join(), sel = () => sb.from('doc_fixes').select('id, tbl, row_id, reason, was, now, created_by, created_at');
    try {
      const l = await all(() => sel().in('tbl', w.slice(1)).gte('created_at', dayRange(w[0])[0]).order('created_at').order('id'));
      // a document whose day was moved may have been changed before the days on the page: all its lines
      const ids = [...new Set(l.filter(x => 'date' in x.was).map(x => x.row_id))], m = new Map(l.map(x => [x.id, x]));
      for (let i = 0; i < ids.length; i += 100) for (const x of await all(() => sel().in('row_id', ids.slice(i, i + 100)).order('created_at').order('id'))) m.set(x.id, x);
      const sf = S.view === 'ombor' ? await q(sb.from('debt_fixes').select('*').is('client_id', null).order('created_at', { ascending: false }).limit(300)) : null;
      HAS.fix = true; if (!newer('fixes', n)) return;
      D.fixes = new Map(); for (const x of [...m.values()].sort((a, b) => a.created_at < b.created_at ? -1 : 1)) D.fixes.set(x.row_id, [...(D.fixes.get(x.row_id) || []), x]);
      if (sf) D.sfix = sf; MO.fixes = key;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('fixes', e); D.fixes = new Map(); D.sfix = []; HAS.fix = false; }
  },
  // the owner's profit and loss compares with the month before
  pnl: async () => {
    if (S.role !== 'rahbar') return; const p = shiftMonth(S.month, -1);
    try {
      const [r, ex] = await Promise.all([q(sb.rpc('month_report', { m: p })), all(() => sb.from('expenses').select('category, amount').gte('date', p + '-01').lt('date', S.month + '-01').order('date').order('id'))]);
      if (p !== shiftMonth(S.month, -1)) return;
      D.pnl = { m: p, rep: { ...NOREP, ...r }, exps: ex }; MO.pnl = p;
    } catch (e) { const no = noTbl(e); if (no || MO.pnl !== p) D.pnl = null; if (!no) throw e; MO.pnl = p; console.warn('pnl', e); }
  },
});
typing({
  '#mv_real': () => mvDiff(),
  '#is_ex, #is_ac': () => isRes(),
  '#df_amt': () => debtShow(),
  '#h_amt, #h_date': () => handShow(),
  '#cn_q': () => cnList(),
  '#is_fine': () => oyOff(),
  '.cn_a': t => { if (S.cn) { S.cn.amt.set(t.dataset.id, amt(t.value)); cnTot(); } },   // a collection's sum, as it is typed
});
changing({
  '#is_fw': t => { oyOff(); if (S.was) $('#is_fway').textContent = fineWay(S.was, t.value); },
  '#h_st': () => { if (S.hs) S.hs.force = false; handShow(); },
  '.cn_c': t => { if (S.cn) { t.checked ? S.cn.sel.add(t.value) : S.cn.sel.delete(t.value); t.closest('.cnr')?.classList.toggle('on', t.checked); cnTot(); } },
  '#is_fm, #is_fb, #is_fw2': t => { S.f.is[{ is_fm: 'm', is_fb: 'box', is_fw2: 'who' }[t.id]] = t.value; render(); },
});
moneyFields('#p_amt, #cl_amt, #e_amt, #h_amt, #mv_amt, #df_amt');

export { PING, fixWant, pingPut, dfSum, seeE, sumW, boxW, fixBits, fixHtml, fixFill, fixWhy, docFix, fixW, drvColCard, colStT, colPlaceT, colNoGps, onHand, delBtn, boxName, defBox, boxOf, boxOpts, IST, TUR, issTur, isBox, issWhere, issRaw, issDiff, issFine, issRk, issWait, issAlert, issOf, moveWhy, openLeft, takes, boxAsk, lostExp, rsnOk, isMol, whoOf, issDoc, isDoc, isCnt, isGoods, noCost, kamOf, kamTxt, issIn, issCarry, issSince, oyBox, oyOff, oySays, oyAsk };
