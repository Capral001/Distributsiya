import { $, $$, esc, fm, fmi, num, sum, today, addDays, dFull, dayRange, tm, opts, RST, RK, monthName, shiftMonth, monthOpts, SQB, S, D, HAS, rsn, M, VIEWS, tkDay, buttons, writes, loaders, changing } from './base.js';
import { sb, sbox, isBoss, sName, cName, cAddr, errText, noTbl, all, write, wAnswer, wSum, wItems, wWho, wDay, toast, ask, openSheet, closeSheet, shHead, busy, qtyOk, cam, fillPhotos, phRender, uploadPhoto, staffBy, fmq, MO, load, readIn, saved, ready, netDraw, render, SEEN } from './core.js';
import { pShort, telA, navLinks, pickHtml, itemsHtml, readItems, recalc } from './orders.js';
import { pinLine } from './routes.js';
import { sqHtml, sqDraw, sqNew, sqSays, sqTake, sqRead } from './sanoq.js';
// two returns of one shop (goods of two deliveries) stand one after the other, and each says that there is another one
const rTog = l => l.flatMap((x, i) => l.findIndex(y => y.client_id === x.client_id) === i ? l.filter(y => y.client_id === x.client_id) : []);
const rMore = x => x?.driver_id ? D.rets.filter(r => r.id !== x.id && r.client_id === x.client_id && r.driver_id === x.driver_id && r.status === 'new') : [];
const rMoreTxt = x => { const l = rMore(x); return l.length ? `Shu do'kondan yana olinadi: ${l.map(r => `${r.no} (${rItems(r)})`).join('; ')}. Hammasini oling.` : ''; };
const drvRetCard = (x, n) => { const c = M.clients.get(x.client_id); return `<div class="card" style="cursor:default"><div class="t"><span class="nm">${n != null ? `<span class="num${n ? '' : ' x'}" title="${n ? 'Marshrutdagi tartib raqami' : 'Marshrutga kirmagan'}">${n || '+'}</span>` : ''}<b>${esc(c?.name || '—')}</b></span><span class="bdg warn">${x.kind === 'exchange' ? 'Almashtirish' : 'Qaytarish'}</span></div>
  <div class="m">${esc(cAddr(c))} · ${esc(x.no)}</div>${c?.phone ? `<div class="m">Tel: ${telA(c.phone)}${c.contact ? ' · ' + esc(c.contact) : ''}</div>` : ''}
  <div class="m">${esc(rItems(x))}${x.reason ? ' · ' + esc(x.reason) : ''}</div>${x.note ? `<div class="m">Izoh: ${esc(x.note)}</div>` : ''}${rMoreTxt(x) ? `<p class="note red" style="margin:8px 0 0">${esc(rMoreTxt(x))}</p>` : ''}<div class="links" style="margin-top:6px">${navLinks(c)}</div>
  ${pinLine(x.client_id)}<div class="acts"><button class="btn pri" data-a="rtOpen" data-id="${esc(x.id)}">Mollarni olish</button></div></div>`; };

/* returns and exchanges: the office writes one by a delivered order, the driver or the office takes the goods back; an agent asks for one (below) */
const rBadge = s => `<span class="bdg ${s === 'done' ? 'ok' : s === 'cancelled' ? 'bad' : 'warn'}">${RST[s] || s}</span>`;
const rItems = r => (r.return_items || []).map(i => `${pShort(i.product_id)} × ${fm(i.qty)}`).join(', ');
const rCard = r => `<button class="card${r.status === 'cancelled' ? ' stale' : ''}" data-a="rtOpen" data-id="${esc(r.id)}"><div class="t"><b>${esc(cName(r.client_id))}</b><span>${rBadge(r.status)}${HAS.qb && r.status === 'done' ? (D.rpend.some(x => x.return_id === r.id) ? ' <span class="bdg warn">Mashinada</span>' : qbAccOf(r) ? ' <span class="bdg ok">Omborda</span>' : '') : ''}</span></div>
  <div class="m">${esc(r.no)} · ${dFull(r.date)} · ${RK[r.kind] || ''}${r.reason ? ' · ' + esc(r.reason) : ''}</div><div class="m">${esc(rItems(r))}</div>
  <div class="s"><small class="mut">${esc([r.agent_id && 'Agent: ' + sName(r.agent_id), r.driver_id && 'Dostavshik: ' + sName(r.driver_id)].filter(Boolean).join(' · '))}</small>${r.kind === 'return' ? `<b>${fm(r.total)}</b>` : ''}</div></button>`;
VIEWS.qaytarish = {
  need: { office: 'rets rpend racc rreq', agent: 'rets rreq', driver: 'rets rpend' },
  html() {
    const f = S.f.q, boss = isBoss(), drv = S.role === 'driver';
    let l = D.rets.filter(r => (!f.st || r.status === f.st) && (!drv || (r.driver_id === S.me.id && (r.status === 'new' || M.clients.has(r.client_id))))); if (drv) l = rTog(l);
    const credit = sum(l.filter(r => r.status === 'done'), r => r.total);
    return `<div class="vh"><h1>${drv ? 'Qaytarishlar' : 'Qaytarish va almashtirish'}</h1>${boss ? '<button class="btn pri" data-a="rtNew">+ Qaytarish</button>' : drv || HAS.rreq === false ? '' : '<button class="btn pri" data-a="rqNew">So\'rov yozish</button>'}</div>
      ${drv ? '' : rqHtml()}
      <div class="tools">${boss ? `<select id="q_m" aria-label="Oy">${monthOpts(f.m)}</select>` : ''}
      <div class="seg" role="group" aria-label="Holat">${[['', 'Hammasi'], ['new', 'Kutilmoqda'], ['done', 'Olingan'], ['cancelled', 'Bekor']].map(([k, t]) => `<button data-a="rtSt" data-id="${k}" class="${f.st === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <p class="sumline"><span>Jami: <b>${l.length}</b></span><span>Kutilmoqda: <b>${l.filter(r => r.status === 'new').length}</b></span><span>Olingan qaytarishlar: <b>${fm(credit)}</b> so'm</span></p>
      <p class="mut" style="margin-top:0;font-size:14px">${drv ? "Sizga berilgan qaytarishlar: do'kondan mollarni olib, «Mollarni oldim»ni bosing." : boss ? `${monthName(f.m)} va hali kutilayotganlar.` : "So'nggi 30 kun va hali kutilayotganlar. Qaytarishni ofis yozadi, siz so'rov yuborasiz."} Qaytarish do'kon qarzini kamaytiradi, almashtirishda pul o'zgarmaydi.</p>
      <div class="cards">${l.map(rCard).join('') || '<p class="empty">Qaytarish yo\'q</p>'}</div>`;
  },
};
function retSheet(id, preset = {}) {
  const r = id ? D.rets.find(x => x.id === id) : null; if (id && !r) return;
  const boss = isBoss(), drv = S.role === 'driver', me = S.me.id, edit = boss && (!r || r.status === 'new'); if (!r && !boss) return;
  if (!ready(() => retSheet(id, preset), edit ? ['clients', ...(id ? ['rets'] : []), ...(preset.rq ? ['rreq'] : [])] : [], edit ? ['reasons'] : [], null, ['rets', 'orders', 'debts', 'rpend', 'racc', 'reasons', 'ref', 'stock'])) return;
  const rq = preset.rq ? D.rreq.find(x => x.id === preset.rq) : null; if (preset.rq && !rq) return toast("So'rov topilmadi: ro'yxat yangilandi, qayta ko'ring", 1);
  const od = !r && preset.order_id ? D.orders.find(o => o.id === preset.order_id) : null, oid = r?.order_id || od?.id || '';
  const fin = !!r && r.status === 'new' && drv && r.driver_id === me;
  // rl: the deliveries of the shop as they were read (rtOrders); rq: the request this return is written by
  S.od = { id: r?.id || '', seen: r ? r.updated_at || r.created_at : '', client_id: r?.client_id || od?.client_id || rq?.client_id || preset.client_id || '', pick: '', ro: !edit || !!r || !!oid || !!rq, order_id: oid, ret: true, rl: null, r, rq };
  S.od.pcid = S.od.client_id;
  const kind = (r || rq)?.kind || 'return', oNo = D.orders.find(o => o.id === oid)?.no, why = (r || rq)?.reason;
  const reasons = [...new Set([...rsn('return'), ...(why ? [why] : [])])], dis = edit ? '' : ' disabled', drs = staffBy('driver').map(s => [s.id, s.name]);
  openSheet(`${shHead(r ? `${RK[r.kind]} ${r.no}` : 'Qaytarish yoki almashtirish')}<div class="sh-b">
    ${r ? `<div>${rBadge(r.status)}</div>` : ''}${rq ? rqNote(rq) : ''}${fin && rMoreTxt(r) ? `<p class="note red" style="margin:0">${esc(rMoreTxt(r))}</p>` : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    ${!edit && oid ? `<p class="mut" style="margin:0;font-size:14px">Buyurtma${oNo ? ' ' + esc(oNo) : ''} bo'yicha: narxlar o'sha buyurtmadan (bonusli mol o'rtacha narxda: summa ÷ bonus bilan birga soni).</p>` : ''}
    <div class="row2"><label class="fld"><span>Turi</span><select id="r_kind"${dis}>${opts(Object.entries(RK), kind)}</select></label>
      <label class="fld"><span>Sababi</span><select id="r_reason"${dis}>${opts(reasons.map(x => [x, x]), why || reasons[0])}</select></label></div>
    ${boss ? `<div class="row2"><label class="fld"><span>Sana</span><input type="date" id="r_date" value="${esc(r?.date || today())}"${edit ? '' : ' readonly'}></label>
      <label class="fld"><span>Dostavshik (mollarni olib keladi)</span><select id="o_dr"${dis}>${opts(drs, r ? r.driver_id || '' : M.clients.get(S.od.client_id)?.driver_id || '', 'Biriktirilmagan')}</select></label></div>
      <label class="chk"><input type="checkbox" id="r_restock"${(r ? r.restock : kind === 'return') ? ' checked' : ''}${dis}> ${HAS.qb ? "Mollar sotishga yaroqli bo'lsa kerak (omborda qabulda sanab tekshiriladi)" : 'Qaytgan mollar sotishga yaroqli: omborga qaytadi'}</label>` : ''}
    ${edit ? `<div class="fld"><span>${r ? 'Mahsulotlar' : "Do'kon olgan mollar: qaysi yetkazishdan nechta qaytadi"}</span><div id="r_ord" class="rds"></div></div>
    <p class="mut" style="margin:0;font-size:13px">Narx — o'sha buyurtmadan (bonusli mol o'rtacha narxda). Yetkazilganidan ko'p qaytarib bo'lmaydi. Har yetkazish bo'yicha alohida hujjat yoziladi.</p>`
      : `<div class="fld"><span>${fin ? "Olingan miqdor (kam bo'lsa tuzating)" : 'Mahsulotlar'}</span>${itemsHtml(r.return_items || [], { ro: !fin, only: true })}</div>`}
    <p class="mut" id="r_hint" style="margin:0;font-size:13px">${rHint(kind)}</p>
    <label class="fld"><span>Izoh</span><textarea id="r_note" rows="2"${edit || fin ? '' : ' readonly'}>${esc((r || rq)?.note || '')}</textarea></label>
    ${edit ? `<div class="over" id="r_byb" hidden><label class="fld"><span>Mollarni kim olib keldi?</span><select id="r_by">${opts([...drs, ['office', "Dostavshiksiz: mollar ofisda (do'kon o'zi keltirgan)"]], '', 'Tanlang')}</select></label></div>${boss ? sqHtml('ket') : ''}` : ''}
    ${r?.status === 'cancelled' && r.cancel_reason ? `<p class="note red">Bekor qilish sababi: ${esc(r.cancel_reason)}</p>` : ''}${r && HAS.qb && r.status === 'done' ? qbWhere(r) : ''}
    ${r ? `<p class="mut" style="font-size:13px;margin:0">Yozildi: ${tm(r.created_at)}${r.created_by ? ' · ' + esc(sName(r.created_by)) : ''}${r.req_id && D.rreq.some(x => x.id === r.req_id) ? ` · so'rov ${esc(D.rreq.find(x => x.id === r.req_id).no)}` : ''}${r.done_at ? `<br>Olindi: ${tm(r.done_at)}${r.done_by ? ' · ' + esc(sName(r.done_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot">Qiymati: <b id="o_tot">0</b> so'm</span>
    ${r && r.status !== 'cancelled' && (boss || fin) ? `<button class="btn danger" data-a="rtCancel" data-id="${esc(r.id)}">Bekor qilish</button>` : ''}
    ${edit ? `<button class="btn" data-a="close">Yopish</button><button class="btn" data-a="rtSave">Saqlash</button><button class="btn pri" data-a="rtSave" data-id="done">Olindi</button>`
      : fin ? `<button class="btn" data-a="close">Yopish</button><button class="btn pri" data-a="rtFinish" data-id="${esc(r.id)}">Mollarni oldim</button>` : '<button class="btn" data-a="close">Yopish</button>'}</div>`);
  if (edit) $('#r_date').onchange = () => sqNew();
  recalc(); if (rq?.photo) fillPhotos();
  if (edit) rtOrders(S.od.client_id);
}
/* ---------- what the shop was brought, the last delivery first, with what may still be given back of it: ret_left() of the base (0036) ----------
   The window of a return shows it delivery by delivery; an agent's request — by the products (S.od.ask). Without it nothing is written: the
   limit is held by the base, and here it is only shown. how: 'more' — the older deliveries too, 'again' — the numbers anew; what is typed stays */
const rtN = i => Math.max(Math.round((+i.b - +i.t) * 100) / 100, 0);
const rtTyped = () => new Map($$('#r_ord .it', sbox).filter(x => $('.q', x).value.trim()).map(x => [`${x.dataset.o}|${x.dataset.p}`, $('.q', x).value]));
const rtSum = (l, pid) => { const x = l.flatMap(o => o.items).filter(i => i.p === pid); return { b: sum(x, i => i.b), t: sum(x, i => i.t), n: Math.round(sum(x, rtN) * 100) / 100 }; };
async function rtOrders(cid, how = '') {
  const d = S.od; if (!d || !$('#r_ord')) return;
  const old = how ? d.rl : null, z = d.rl = { st: cid ? 'load' : '', l: old?.l || [], more: old?.more || 0 }, here = () => S.od === d && d.rl === z && !!$('#r_ord');
  if (!how) rtDraw(new Map()); if (!cid) return recalc();
  const want = (d.rq?.return_request_items || []).map(i => [i.product_id, +i.qty]); let kept = new Map();
  try {
    if (d.r && !d.r.order_id) z.l = [{ id: '', no: '', day: d.r.date, items: d.r.return_items.map(i => ({ p: i.product_id, b: +i.qty, t: 0, pr: +i.price })) }];   // one from before 0036, by no order
    else {
      const at = how === 'more' ? z.l.length : 0, enough = l => l.length > at && (how !== 'again' || l.length >= z.l.length) && want.every(([p, n]) => rtSum(l, p).n >= n); let l = how === 'more' ? z.l : [], more = 1;
      while (more && !enough(l)) {   // a page is 40 deliveries; for a request as many as it takes to find what was asked for
        const r = await wAnswer(sb.rpc('ret_left', { cid, but: d.id || null, oid: d.order_id || null, skip: l.length })); if (!here()) return;
        if (r.lost) throw new Error('network'); if (r.error) throw r.error; if (!r.data.orders.length) { more = 0; break; }
        l = [...l, ...r.data.orders.filter(o => !l.some(y => y.id === o.id))]; more = r.data.more;
      }
      z.l = d.r ? l.filter(o => o.id === d.r.order_id) : l; z.more = d.r ? 0 : more;
      if (d.r && !z.l.length) throw new Error("Bu qaytarishning buyurtmasi topilmadi. Uni faqat bekor qilish mumkin.");
    }
    z.st = 'ok';
  } catch (e) {
    if (!here()) return; if (how) { d.rl = { ...z, st: 'ok' }; return toast(errText(e), 1); }
    z.st = 'err'; z.err = noTbl(e) ? "Qaytarish yozish uchun bazani yangilash kerak: Supabase'da «36-qaytarish.sql» faylini ishga tushiring." : errText(e); rtDraw(new Map()); return recalc();
  }
  if (how) kept = rtTyped();
  else if (d.r) { kept = new Map(d.r.return_items.map(i => [`${d.r.order_id || ''}|${i.product_id}`, fmq(i.qty)])); const o = z.l[0]; for (const i of d.r.return_items) if (!o.items.some(y => y.p === i.product_id)) o.items.push({ p: i.product_id, b: 0, t: 0, pr: +i.price }); }
  else for (let [p, n] of want) for (const o of z.l) for (const i of o.items) { const k = i.p === p ? Math.min(n, rtN(i)) : 0; if (k > 0) { kept.set(`${o.id}|${p}`, fmq(k)); n = Math.round((n - k) * 100) / 100; } }   // what was asked for: from the last delivery back
  rtDraw(kept, how ? new Set($$('#r_ord .ho[open]', sbox).map(x => x.dataset.o)) : null); recalc();
}
const rtRow = (oid, i, v, day) => { const p = M.products.get(i.p), n = rtN(i), u = esc(p?.unit || 'dona'), byP = day != null, ro = !byP && !n && !v ? ' disabled' : '';
  return `<div class="it${byP ? ' np' : ''}" data-o="${esc(oid)}" data-p="${esc(i.p)}" data-n="${n}"><div class="it-n"><b>${esc(p?.name || '—')}</b><small>${S.od.r && !S.od.r.order_id ? `Yozilgan ${fmq(i.b)} ${u}` : `Olgan ${fmq(i.b)}${+i.t ? ` · qaytarilgan ${fmq(i.t)}` : ''} · mumkin ${fmq(n)} ${u}`}${byP ? ` · oxirgisi ${dFull(day)}` : ''}</small><small class="rv"></small></div>
    ${byP ? '' : `<input class="pr" inputmode="numeric" aria-label="Narx" value="${fmi(i.pr)}" readonly tabindex="-1"${+i.pr % 1 ? ` data-v="${+i.pr}"` : ''}>`}
    <div class="step"><button type="button" data-a="qm" aria-label="Kamaytirish"${ro}>−</button><input class="q" inputmode="numeric" aria-label="Soni" value="${esc(v || '')}" placeholder="0"${ro}><button type="button" data-a="qp" aria-label="Ko'paytirish"${ro}>+</button></div></div>`; };
function rtDraw(kept, open) {
  const d = S.od, z = d.rl, box = $('#r_ord'), has = o => o.items.some(i => kept.has(`${o.id}|${i.p}`)); let h = '';
  if (!z.st) h = '<p class="mut" style="margin:0">Avval mijozni tanlang</p>';
  else if (z.st === 'load') h = `<p class="mut" style="margin:0">Do'kon olgan mollar o'qilmoqda…</p>`;
  else if (z.st === 'err') h = `<p class="note red" style="margin:0">${esc(z.err)} Mollar ro'yxatisiz yozib bo'lmaydi.</p><button class="btn" type="button" data-a="rtAgain">Qayta o'qish</button>`;
  else if (!z.l.length) h = `<p class="empty" style="margin:0">Bu do'konga yetkazilgan buyurtma yo'q: qaytariladigan mol ham yo'q</p>`;
  else if (d.ask) {   // by the products: which delivery it goes to is the office's choice
    const by = new Map(); for (const o of z.l) for (const i of o.items) if (!by.has(i.p)) by.set(i.p, o.day);
    const at = p => D.products.findIndex(x => x.id === p); h = `<div class="items">${[...by].sort((a, b) => at(a[0]) - at(b[0])).map(([p, day]) => { const s = rtSum(z.l, p); return rtRow('', { p, b: s.b, t: Math.round((s.b - s.n) * 100) / 100 }, kept.get(`|${p}`), day); }).join('')}</div>`;
  } else h = rqShort() + z.l.map((o, n) => { const l = o.items.filter(i => rtN(i) > 0), row = o.items.map(i => rtRow(o.id, i, kept.get(`${o.id}|${i.p}`))).join('');
    return d.r ? `<div class="items">${row}</div>` : `<details class="ho" data-o="${esc(o.id)}"${(open ? open.has(o.id) : !n && !d.rq) || has(o) ? ' open' : ''}><summary><span><b>${dFull(o.day)}</b> · ${esc(o.no)}</span><b class="rn"></b><small class="mut">${l.length ? 'Mumkin: ' + esc(l.map(i => `${pShort(i.p)} × ${fmq(rtN(i))}`).join(', ')) : 'Hammasi qaytarilgan'}</small></summary><div class="items">${row}</div></details>`; }).join('');
  if (z.st === 'ok' && z.more) h += `<button class="btn" type="button" data-a="rtMore">Eskiroq yetkazishlar (yana ${z.more} ta)</button>`;
  if (z.st === 'ok' && d.r && !d.r.order_id) h = `<p class="note" style="margin:0">Buyurtmasiz yozilgan eski qaytarish: miqdorini faqat kamaytirish mumkin.</p>` + h;
  box.classList.toggle('ask', !!d.ask); box.innerHTML = h;
}
// under each line that is over what may be given back; in the head of a delivery — how much of it goes back (it may be folded)
function rtOver() {
  for (const x of $$('#r_ord .it', sbox)) { const v = num($('.q', x).value), n = +x.dataset.n; $('.rv', x).textContent = v < 0 ? "Miqdor manfiy bo'lmaydi" : v <= n + 1e-9 ? '' : S.od.ask ? `Ko'pi bilan ${fmq(n)} qaytarish mumkin: ofis hal qiladi` : `Ko'pi bilan ${fmq(n)}`; }
  for (const b of $$('#r_ord .ho', sbox)) { const n = sum($$('.q', b), i => num(i.value)); $('.rn', b).textContent = n ? `Qaytadi: ${fmq(n)}` : ''; }
}
const rtLines = () => $$('#r_ord .it', sbox).map(x => ({ o: x.dataset.o, p: x.dataset.p, n: +x.dataset.n, q: num($('.q', x).value), row: x })).filter(i => i.q);
// the lines may be read and sent: else what is missing is said, and false
function rtReady(l) {
  const d = S.od, st = d.rl?.st; if (!d.client_id) return toast('Mijozni tanlang', 1), false;
  if (st !== 'ok') return toast(st === 'err' ? "Do'kon olgan mollar o'qilmadi: «Qayta o'qish»ni bosing. Hech narsa yozilmadi." : "Do'kon olgan mollar hali o'qilmoqda, biroz kuting", 1), false;
  if (!qtyOk()) return false; if (!l.length) return toast('Kamida bitta mahsulot sonini kiriting', 1), false;
  const bad = l.find(i => i.q < 0 || !d.ask && i.q > i.n + 1e-9); if (!bad) return true;
  const o = bad.row.closest('details'); if (o) o.open = true; $('.q', bad.row).focus();
  toast(bad.q < 0 ? "Miqdor manfiy bo'lishi mumkin emas" : `«${pShort(bad.p)}»: ko'pi bilan ${fmq(bad.n)} qaytarish mumkin`, 1); return false;
}
// a refusal of the base is long (what was counted, which return stands in the way): it stays in the window, not only on top of the screen
async function rtTry(f) { $('#r_err')?.remove(); try { return await f(); } catch (e) { const b = $('.sh-f', sbox); if (b) b.insertAdjacentHTML('afterbegin', `<p class="note red" id="r_err" role="alert" style="flex:0 0 100%;margin:0;max-height:30vh;overflow:auto">${esc(errText(e))}</p>`); throw e; } }

/* ---------- requests (0036): an agent asks for the goods of his shop to be taken back, the office writes the return or says no ---------- */
D.rreq = [];
const RQT = { new: ['warn', 'Kutilmoqda'], done: ['ok', 'Rasmiylashtirildi'], rejected: ['bad', 'Rad etildi'], withdrawn: ['', "Agent qaytarib oldi"] };
const rqSt = (x, st) => [x.status || st, RQT[x.status || st][1]], rqWait = () => D.rreq.filter(x => x.status === 'new'), rqItems = x => (x.return_request_items || []).map(i => `${pShort(i.product_id)} × ${fmq(i.qty)}`).join(', ');
const rqTxt = x => [cName(x.client_id), x.no].filter(Boolean).join(', ');
const rqLine0 = x => `${esc(x.no)} · ${tm(x.created_at)} · ${RK[x.kind]} · ${esc(x.reason)}`;
function rqCard(x) {
  const mine = x.created_by === S.me.id, l = D.rets.filter(r => r.req_id === x.id).sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true })), acts = x.status !== 'new' ? '' : isBoss() ? `<button class="btn pri" data-a="rqDo" data-id="${esc(x.id)}">Rasmiylashtirish</button><button class="btn" data-a="rqNo" data-id="${esc(x.id)}">Rad etish</button>` : mine ? `<button class="btn" data-a="rqBack" data-id="${esc(x.id)}">Qaytarib olish</button>` : '';
  return `<div class="card${x.status === 'withdrawn' ? ' stale' : ''}" style="cursor:default" data-rq="${esc(x.id)}"><div class="t"><b>${esc(M.clients.get(x.client_id)?.name || (mine ? "Boshqa agentga berilgan do'kon" : '—'))}</b><span class="bdg ${RQT[x.status][0]}">${RQT[x.status][1]}</span></div>
    <div class="m">${rqLine0(x)}</div><div class="m"><b>${esc(rqItems(x))}</b></div>${x.note ? `<div class="m">Izoh: ${esc(x.note)}</div>` : ''}${mine ? '' : `<div class="m">Agent: ${esc(sName(x.created_by))}</div>`}
    ${x.status === 'rejected' ? `<div class="m red">Sababi: ${esc(x.why)}</div>` : ''}${l.map(r => `<div class="m">${esc(r.no)}: ${esc(rItems(r))} — <b>${esc(RST[r.status])}</b></div>`).join('')}${x.done_at ? `<div class="m">${esc(RQT[x.status][1])}: ${tm(x.done_at)}${x.done_by && !(mine && x.done_by === S.me.id) ? ' · ' + esc(sName(x.done_by)) : ''}</div>` : ''}
    ${x.photo ? isBoss() || mine ? `<div class="links" style="margin-top:6px"><button class="btn sm" data-a="rqPh" data-id="${esc(x.id)}">Rasm</button></div>` : '<div class="m">Rasmi bor (ofis ko\'radi)</div>' : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
}
// those that wait, the oldest first; the others are folded, but an agent sees at once what became of his last ones. A supervisor only looks: three stand over
// the orders of his team, the newest first, those that wait before the others, and the rest are under a button. What is opened stays so when the list comes anew (S.f)
function rqHtml(t = '') {
  if (HAS.rreq === false) return S.role === 'agent' ? `<p class="note">So'rov yozish hali yoqilmagan: ofis bazani yangilashi kerak. Qaytarishni ofisga ayting.</p>` : '';
  const ag = S.role === 'agent', sv = S.role === 'supervisor', w = rqWait(), z = D.rreq.filter(x => x.status !== 'new').sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)));
  const l = [...(sv ? w : [...w].reverse()), ...z], n = sv ? 3 : w.length + (ag ? 6 : 0), open = S.f.q.all, more = l.length - n; if (!l.length) return ag ? `<section class="sec"><h2>So'rovlarim</h2><p class="empty">So'rov yo'q. Do'kon mol qaytarmoqchi bo'lsa, «So'rov yozish»ni bosing: ofis ko'rib chiqadi.</p></section>` : '';
  return `<section class="sec" id="rq_l"><h2>${t || (ag ? "So'rovlarim" : "Agentlar so'rovlari")}${w.length ? ` <span class="cnt bad" title="Kutilmoqda">${w.length}</span>` : ''}</h2>
    <p class="sub">${w.length ? `${w.length} ta so'rov kutmoqda` : "Kutayotgan so'rov yo'q"}</p><div class="cards">${(open ? l : l.slice(0, n)).map(rqCard).join('')}</div>
    ${more > 0 ? `<button class="btn" style="margin-top:10px" data-a="rqAll" aria-expanded="${!!open}">${open ? sv ? "Yig'ish" : "Yakunlanganlarni yig'ish" : sv ? `Yana ${more} ta` : `Yakunlanganlar (${more})`}</button>` : ''}</section>`;
}
const rqTeam = () => HAS.rreq ? rqHtml("Agentlarning qaytarish so'rovlari") : '';   // the supervisor: on the page of his agents' orders, to look at
const rqLine = () => { const n = rqWait().length; return n ? `<p class="note">Agentlardan qaytarish so'rovi: <b>${n}</b> ta kutmoqda. <a href="#qaytarish">Ko'rish</a></p>` : ''; };
const rqNote = x => `<div class="note"><b>So'rov ${esc(x.no)}</b> · ${esc(sName(x.created_by))} · ${tm(x.created_at)}<br>So'ralgan: ${esc(rqItems(x))}${x.note ? `<br>Izoh: ${esc(x.note)}` : ''}${x.photo ? `<details style="margin-top:6px"><summary style="cursor:pointer">Rasm</summary><img class="bigimg" data-ph="${esc(x.photo)}" alt="So'rov rasmi"></details>` : ''}</div>`;
// asked for more than may be given back: both numbers in red
const rqShort = () => (S.od.rq?.return_request_items || []).map(i => { const s = rtSum(S.od.rl.l, i.product_id); return s.n >= +i.qty ? '' : `<p class="note red" style="margin:0">«${esc(pShort(i.product_id))}»: so'ralgan ${fmq(i.qty)}, sotib olingan ${fmq(s.b)}${s.b > s.n ? `, qaytarilgan ${fmq(s.b - s.n)}` : ''}. Ko'pi bilan ${fmq(s.n)} ta yoziladi.</p>`; }).join('');
function rqSheet() {
  if (!ready(() => rqSheet(), ['clients'], ['reasons'], null, ['rreq', 'orders', 'debts'])) return;
  S.od = { id: '', client_id: '', pcid: '', pick: '', ro: false, ret: true, ask: true, rl: null, path: null };
  S.ph = { live: false, photo: null, onChange: () => { if (S.od) S.od.path = null; }, lines: () => [`${cName(S.od?.client_id)} · ${tm(Date.now())}`, S.me.name] };
  S.onClose = () => { cam.close(); S.ph = null; };
  openSheet(`${shHead("Qaytarish so'rovi")}<div class="sh-b">
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div></div>
    <div class="row2"><label class="fld"><span>Turi</span><select id="r_kind">${opts(Object.entries(RK), 'return')}</select></label>
      <label class="fld"><span>Sababi</span><select id="r_reason">${opts(rsn('return').map(x => [x, x]), '', 'Tanlang')}</select></label></div>
    <div class="fld"><span>Do'kon olgan mollar: nechtasi qaytadi</span><div id="r_ord" class="rds"></div></div>
    <p class="mut" id="r_hint" style="margin:0;font-size:13px">${rHint('return')}</p>
    <div class="fld"><span>Rasm (ixtiyoriy)</span><div class="cam" id="ph_cam"></div></div>
    <label class="fld"><span>Izoh</span><textarea id="r_note" rows="2" maxlength="300"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">So'rov qarz va omborni o'zgartirmaydi: ofis ko'rib chiqib, qaytarishni yozadi yoki sababi bilan rad etadi.</p>
  </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button><button class="btn pri" data-a="rqSave">So'rov yuborish</button></div>`);
  phRender(); rtOrders('');
}
const rqDone = async () => { if (!$('#sheet').hidden) closeSheet(); await saved('rreq', 'rets'); render(); };
async function rqSave(btn) {
  const d = S.od, l = rtLines(), ph = S.ph?.photo; if (!rtReady(l)) return;
  const p = { client_id: d.client_id, kind: $('#r_kind').value, reason: $('#r_reason').value, note: $('#r_note').value.trim(), items: l.map(i => ({ product_id: i.p, qty: i.q })), photo: d.path };
  if (!p.reason) { $('#r_reason').focus(); return toast('Sababini tanlang', 1); }
  if (S.ph?.live && !(await ask("Kamera ochiq, lekin rasm olinmadi. So'rov rasmsiz yuborilsinmi?"))) return;
  await busy(btn, () => rtTry(() => write('rreq', { c: d.client_id, p, prep: ph && (async (id, k) => { if (!d.path) d.path = await uploadPhoto(ph, k); p.photo = d.path; }) },   // kept: sent again, the same photo
    async () => { closeSheet(); toast("So'rov yuborildi: ofis ko'rib chiqadi"); await saved('rreq'); render(); })));
}
function rqNoSheet(id) {
  if (!ready(() => rqNoSheet(id), [], [], null, ['rreq'])) return;
  const x = D.rreq.find(y => y.id === id); if (!x) return;
  openSheet(`${shHead("So'rovni rad etish")}<div class="sh-b"><p style="margin:0"><b>${esc(cName(x.client_id))}</b> · ${esc(x.no)} · ${esc(sName(x.created_by))}<br>${esc(rqItems(x))}</p>
    <label class="fld"><span>Nega rad etiladi (agent ko'radi)</span><textarea id="rq_why" rows="2" maxlength="300"></textarea></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="rqNoSave" data-id="${esc(id)}">Rad etish</button></div>`); S.was = x; $('#rq_why').focus();
}
const rHint = k => k === 'exchange' ? "Almashtirish: yaroqsiz mol o'rniga shuncha yangi mol beriladi, pul o'zgarmaydi." : "Qaytarish: do'kon qarzi mollar qiymaticha kamayadi (naqd pul qaytarilmaydi).";
async function rtSave(btn, done) {
  const d = S.od, l = rtLines(); if (!rtReady(l)) return;
  // «Olindi»: who has brought the goods is asked, never guessed (the driver above is only who is to go for them)
  const by = $('#r_by').value; if (done && !by) { $('#r_byb').hidden = false; $('#r_byb').scrollIntoView({ block: 'center' }); $('#r_by').focus(); return toast('Mollarni kim olib kelganini tanlang', 1); }
  // an exchange moves the stock at once: goods that were counted are asked about (sanoq.js)
  const sq = done ? sqRead() : {}; if (!sq) return;
  const items = l.map(i => ({ order_id: i.o || null, product_id: i.p, qty: i.q })), docs = new Set(l.map(i => i.o)).size;
  const p = { id: d.id || null, client_id: d.client_id, kind: $('#r_kind').value, reason: $('#r_reason').value, note: $('#r_note').value.trim(), items, driver_id: (done ? by === 'office' ? '' : by : $('#o_dr').value) || null,
    restock: $('#r_restock').checked, date: $('#r_date').value || today(), done: !!done, ...(done ? { by: by === 'office' ? 'office' : 'driver' } : {}), ...sq };
  if (done && !(await ask(`Mollar qaytib keldimi? Olib kelgan: ${by === 'office' ? "dostavshiksiz (mollar ofisda)" : sName(by)}.${p.kind === 'return' ? ` Do'kon qarzi ${fm(recalc())} so'mga kamayadi.` : ''}`))) return;
  await busy(btn, () => rtTry(async () => {
    S.sqNow = null;
    try {
      await write(d.id ? 'retfix' : d.rq ? 'retreq' : 'ret', { c: d.client_id, s: recalc(), p, ...(d.id ? { id: d.id, seen: d.seen } : {}), ...(d.rq ? { rq: d.rq.id } : {}) },
        async () => { closeSheet(); toast((done ? 'Olindi' : d.id ? 'Saqlandi' : 'Qaytarish yozildi') + (docs > 1 ? `: ${docs} ta hujjat, har yetkazish bo'yicha alohida` : '')); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : []), ...(d.rq ? ['rreq'] : []), ...(sq.sanoq ? ['counts', 'iss'] : [])); render(); });
    } catch (e) {   // the numbers have changed meanwhile: they are read again, what is typed stays
      if (S.od === d && sqTake()) throw e; if (S.od === d && /ko'pi bilan|qaytarish mumkin/.test(e.message)) rtOrders(d.client_id, 'again'); else if (d.rq && /So'rov allaqachon/.test(e.message)) readIn(['rreq', 'rets']).then(netDraw);
      throw e;
    }
  }));
}
async function rtFinish(id, btn) {
  if (!qtyOk()) return; const items = readItems(true), r = D.rets.find(x => x.id === id), was = new Map((r?.return_items || []).map(i => [i.product_id, +i.qty]));
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.some(i => i.qty > 0)) return toast("Miqdor kiritilmagan. Qaytarish bo'lmasa, «Bekor qilish»ni bosing", 1);
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lishi mumkin emas", 1);
  const over = items.find(i => i.qty > (was.get(i.product_id) || 0) + 1e-9);
  if (over) return toast(`«${pShort(over.product_id)}»: so'ralgani ${fm(was.get(over.product_id) || 0)}, undan ko'p qabul qilib bo'lmaydi. Ko'proq bo'lsa, ofisga ayting.`, 1);
  await busy(btn, () => write('retfin', { id, seen: S.od?.seen, c: r?.client_id, s: recalc(), p: { id, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), note: $('#r_note').value.trim() } },
    async () => { const l = rMore(r); closeSheet(); toast('Mollar qabul qilindi'); if (l.length) toast(`Shu do'kondan yana olinadi: ${l.map(x => `${x.no} (${rItems(x)})`).join('; ')}`, 1, 12e3); await saved('rets', 'debts', 'stock', ...(HAS.qb ? ['rpend'] : [])); render(); }));
}
// a return taken back (0021): its goods are in the van until the office takes them in
const qbAccOf = r => isBoss() ? D.racc.find(a => !a.cancelled_at && (a.ret_accept_items || []).some(i => i.active && i.return_id === r.id)) : null;
const qbWhere = r => { const a = qbAccOf(r);
  return D.rpend.some(x => x.return_id === r.id) ? '<p class="note" style="margin:0">Mollar hali mashinada: omborga qabul qilinmagan.</p>'
    : a ? `<p class="mut" style="margin:0;font-size:13px">Omborga qabul qilingan: ${esc(a.no)} · ${tm(a.created_at)}</p>` : ''; };
function rtCancelSheet(id) {
  if (!ready(() => rtCancelSheet(id), [], ['rpend', 'racc'], null, ['rets', 'reasons'])) return;   // where its goods are now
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
// the goods of a return by the deliveries they came with: the same from what was sent and from the base
const rGoods = x => { const l = (x.items || x.return_items || []).filter(i => +i.qty).map(i => [i.order_id || x.order_id || '', i.product_id, +i.qty]).sort((a, b) => a[0] + a[1] < b[0] + b[1] ? -1 : 1); return [l, l.map(i => `${pShort(i[1])} × ${fmq(i[2])}`).join(', ')]; };
// what is typed in a return's window, the same from what was sent and from the return (the price is the order's: it is not typed)
const seeR = x => { const row = 'created_at' in x;
  return { Mijoz: [x.client_id, cName(x.client_id)], Turi: [x.kind, RK[x.kind]], Mahsulotlar: rGoods(x), Sabab: x.reason || '', Izoh: x.note || '', Dostavshik: 'driver_id' in x ? wWho(x.driver_id) : undefined, Sana: 'date' in x ? wDay(x.date) : undefined,
    Yaroqli: 'restock' in x ? [!!x.restock, x.restock ? 'ha' : "yo'q"] : undefined, Holat: row || 'done' in x ? (row ? x.status === 'done' : x.done) ? 'olindi' : 'kutilmoqda' : undefined }; };
// lines of two deliveries are written as two returns by one act (the base gives them one moment): found by the number of the first one, both are looked at
const retLook = async id => { const get = () => sb.from('returns').select('*, return_items(*)'), r = await get().eq('id', id).maybeSingle(), x = r.data; if (r.error || !x?.order_id || !x.created_by) return r;
  const o = await get().eq('client_id', x.client_id).eq('created_by', x.created_by).eq('created_at', x.created_at).order('no'); if (o.error) return o; const l = o.data.some(y => y.id === id) ? o.data : [x];
  return { data: { ...x, no: l.map(y => y.no).join(', '), total: sum(l, y => y.total), return_items: l.flatMap(y => y.return_items.map(i => ({ ...i, order_id: y.order_id }))) }, error: null }; };
const retTxt = r => [cName(r.client_id), r.no, +r.total ? wSum(r.total) : ''].filter(Boolean).join(', ');
const retW = { rpc: 'save_return', tbl: 'returns', sel: '*, return_items(*)', lists: ['rets', 'debts', 'stock', 'rep', 'rpend', 'rstock', 'counts', 'iss'], blind: [SQB, p => p.sanoq], says: e => sqSays(e), see: seeR, txt: retTxt, open: id => retSheet(id) };
const retNew = { ...retW, look: retLook,   // a new one
  twin: w => D.rets.find(r => { const its = w.p.items.filter(i => i.order_id === r.order_id); return its.length && r.client_id === w.p.client_id && r.kind === w.p.kind && r.status !== 'cancelled' && tkDay(r.created_at) === today() && JSON.stringify(rGoods(r)[0]) === JSON.stringify(rGoods({ items: its })[0]); }) };
const rqStep = { step: 1, tbl: 'return_requests', rpc: 'return_req_set', lists: ['rreq', 'rets'], txt: rqTxt, act: x => x.status !== 'new', at: x => x.done_at, who: x => x.done_by };
writes({
  ret: { ...retNew, t: 'Qaytarish' },
  // a waiting return changed or taken back: with the version this window showed (the base refuses an older one); mine is what holds what this
  // window sent, whoever's name is on it
  retfix: { ...retW, t: 'Qaytarish', arg: w => ({ p: { ...w.p, seen: w.seen } }), at: r => r.done_at || r.updated_at || r.created_at, act: () => true },
  retfin: { ...retW, blind: null, t: 'Qaytgan mollarni olish', rpc: 'finish_return', arg: w => ({ p: { ...w.p, seen: w.seen } }), at: r => r.done_at, act: r => r.status === 'done', open: null, fix: "Xato bo'lsa, ofisga ayting.",
    see: x => ({ Mahsulotlar: wItems(x.items || x.return_items), Izoh: x.note || undefined }) },
  rcancel: { step: 1, t: 'Qaytarishni bekor qilish', tbl: 'returns', rpc: 'cancel_return_was', arg: (w, old) => ({ rid: w.id, reason: w.p.reason, was: old?.status ?? null }), lists: ['rets', 'debts', 'stock', 'rep', 'rpend', 'rstock', 'counts', 'iss', 'late'], act: r => r.status === 'cancelled',
    says: (e, x, w) => x && w.old && x.status !== w.old.status ? `Qaytarish holati shu orada o'zgargan. Bazada — ${RST[x.status] || x.status}. Bekor qilinmadi: oynani yopib, qayta oching.` : '', txt: retTxt, see: x => ({ Sababi: (x.status ? x.cancel_reason : x.reason) || '' }) },
  // an agent's request; written into a return by the office — the base writes both together, and once; rejected, or taken back by the agent
  rreq: { t: "Qaytarish so'rovi", tbl: 'return_requests', sel: '*, return_request_items(*)', rpc: 'rec_new', arg: (w, id) => ({ fn: 'save_return_req', p: { ...w.p, rid: id } }), lists: ['rreq'], txt: rqTxt, loose: ['Rasm'],
    see: x => ({ Mijoz: [x.client_id, cName(x.client_id)], Turi: [x.kind, RK[x.kind]], Mahsulotlar: wItems(x.items || x.return_request_items), Sabab: x.reason || '', Izoh: x.note || '', Rasm: [x.photo || '', x.photo ? 'bor' : "yo'q"] }),
    twin: w => D.rreq.find(x => x.client_id === w.p.client_id && x.kind === w.p.kind && x.status === 'new' && x.created_by === S.me.id && tkDay(x.created_at) === today() && JSON.stringify(wItems(x.return_request_items)[0]) === JSON.stringify(wItems(w.p.items)[0])),
    fix: "Xato bo'lsa, ro'yxatda «Qaytarib olish»ni bosib, yangisini yozing." },
  retreq: { ...retNew, sure: 1, t: "So'rov bo'yicha qaytarish", rpc: 'rec_new', arg: (w, id) => ({ fn: 'return_from_request', p: { ...w.p, rid: id }, req: w.rq }), lists: [...retNew.lists, 'rreq'], about: (r, w) => r.req_id === w.rq },
  rqno: { ...rqStep, t: "So'rovni rad etish", arg: w => ({ rid: w.id, st: 'rejected', why: w.p.why }), see: x => ({ Holat: rqSt(x, 'rejected'), Sababi: x.why || '' }) },
  rqback: { ...rqStep, t: "So'rovni qaytarib olish", arg: w => ({ rid: w.id, st: 'withdrawn', why: null }), see: x => ({ Holat: rqSt(x, 'withdrawn') }) },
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
    await rtTry(() => write('rcancel', { id, c: x?.client_id, s: x?.total, p: { reason: r }, old: S.was, ok: 'Qaytarish bekor qilindi' }, async () => { closeSheet(); await saved('rets', 'debts', 'stock', 'rep', ...(HAS.qb ? ['rpend', 'rstock'] : []), 'counts', 'iss', 'late'); render(); })); }),
  cRet: id => retSheet('', { client_id: id }),
  oRet: id => retSheet('', { order_id: id }),
  rtAgain: () => rtOrders(S.od?.client_id),
  rtMore: (id, b) => busy(b, () => rtOrders(S.od?.client_id, 'more')),
  // an agent's requests
  rqNew: () => rqSheet(),
  rqSave: (id, b) => rqSave(b),
  rqDo: id => retSheet('', { rq: id }),
  rqNo: id => rqNoSheet(id),
  rqNoSave: (id, b) => busy(b, async () => { const w = $('#rq_why').value.trim(), x = D.rreq.find(y => y.id === id); if (w.length < 3) { $('#rq_why').focus(); return toast("Nega rad etilayotganini yozing: agent uni ko'radi", 1); }
    await rtTry(() => write('rqno', { id, c: x?.client_id, p: { why: w }, old: S.was, ok: "So'rov rad etildi" }, rqDone)); }),
  rqBack: (id, b) => busy(b, async () => { const x = D.rreq.find(y => y.id === id); if (!x || !(await ask(`${x.no} so'rovi qaytarib olinsinmi? Ofis uni ko'rib chiqmaydi.`))) return;
    await write('rqback', { id, c: x.client_id, p: {}, old: SEEN.rreq?.find(y => y.id === id), ok: "So'rov qaytarib olindi" }, rqDone); }),
  rqPh: function open(id) { if (!ready(() => open(id), [], [], null, ['rreq'])) return; const x = D.rreq.find(y => y.id === id); if (!x?.photo) return; openSheet(`${shHead(cName(x.client_id))}<div class="sh-b"><img class="bigimg" data-ph="${esc(x.photo)}" alt="So'rov rasmi"><p>${esc(x.no)} · ${tm(x.created_at)} · ${esc(sName(x.created_by))}</p></div>`); fillPhotos(); },
  rqAll() { S.f.q.all = !S.f.q.all; render(); },
});
loaders({
  // agents' requests: those that wait, whatever their age, and what became of the others of the last 30 days. The office sees all, an agent his own, a supervisor his team's
  rreq: async () => {
    if (S.role === 'driver') { D.rreq = []; return; }   // (what the one before him has read on this phone is not his)
    try { D.rreq = await all(() => sb.from('return_requests').select('*, return_request_items(*)').or(`status.eq.new,created_at.gte.${dayRange(addDays(today(), -30))[0]}`).order('created_at', { ascending: false }).order('id')); HAS.rreq = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('rreq', e); D.rreq = []; HAS.rreq = false; }
  },
  // waiting returns always; besides them the office's month on screen, for others the last 30 days
  rets: async () => {
    const m = S.f.q.m;
    try {
      const sel = '*, return_items(*)', lists = [all(() => sb.from('returns').select(sel).eq('status', 'new').order('date').order('id'))];
      lists.push(isBoss() ? all(() => sb.from('returns').select(sel).gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('date').order('id'))
        : all(() => sb.from('returns').select(sel).gte('date', addDays(today(), -30)).order('date').order('id')));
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
  // who has brought them is the driver of the return: the field above shows the same person, one answer in the window, not two
  '#r_by': t => { const o = $('#o_dr'); if (t.value) o.value = t.value === 'office' ? '' : t.value; o.disabled = !!t.value; },
  '#r_kind': t => { $('#r_hint').textContent = rHint(t.value); const rs = $('#r_restock'); if (rs) rs.checked = t.value === 'return'; sqDraw(); },
});

export { drvRetCard, rTog, rtOrders, rtOver, rqTeam, rqLine };
