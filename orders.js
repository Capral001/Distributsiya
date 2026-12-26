import { WRITE, $, $$, esc, fm, fmi, num, amt0, sum, tkNow, today, addDays, dFull, hm, tm, fmDist, dayRange, opts, NPR, npOf, isoDay, S, D, HAS, rsn, M, VIEWS, tkDay, buttons, writes, loaders, typing, changing, moneyFields } from './base.js';
import { sb, sbox, isBoss, isRahbar, sName, cName, isMine, cAddr, cDays, ptOf, priceOf, priceSure, optMin, optOf, optPick, hasLL, km, distM, radius, all, write, wAnswer, wMine, wAgo, wSum, wItems, wWho, wDay, wWhen, toast, ask, openSheet, closeSheet, shHead, busy, geoErr, geo, cam, fillPhotos, lmap, debtOf, staffBy, fmq, q, noTbl, errText, NET, newer, TMP, load, saved, tmpOrder, tmpOf, tmpWait, ready, isOld, render, gpsLine, phRender, uploadPhoto, SEEN, qtyOk } from './core.js';
import { drvRetCard, rTog, rtOrders, rtOver, rqTeam, rqLine } from './returns.js';
import { pendingOf, retsOf, colsOf, pinLine, routeOf, stopNo, routeHtml, routeMap } from './routes.js';
import { drvColCard, rsnOk, issTur, IST } from './cash.js';
import { drvCar, drvShort, lowStock } from './stock.js';
import { promoCtx, promoShow, savedNotes, savedPromo, promoCtl, promoForm, pastOf, mnFld, MN_T, LOCK_M, lockOf } from './promos.js';
import { planTot } from './plan.js';
import { notifyShop, reqsHtml, tgCard } from './settings.js';
import { sqDraw } from './sanoq.js';
const vBadge = v => v.verified ? `<span class="bdg ok">GPS ✓ ${fmDist(v.distance_m)}</span>` : `<span class="bdg bad">GPS tasdiqlanmagan${v.distance_m != null ? ' · ' + fmDist(v.distance_m) : ''}</span>`;
const visitRow = (v, who) => `<div class="vrow">${v.photo ? `<button class="thumbb" data-a="photo" data-id="${esc(v.id)}" aria-label="Rasmni kattalashtirish"><img class="thumb" data-ph="${esc(v.photo)}" alt="Tashrif rasmi"></button>` : '<span class="thumb"></span>'}
  <div><b>${esc(cName(v.client_id))}</b><div class="mut" style="font-size:14px">${hm(v.at)}${who ? ' · ' + esc(sName(v.staff_id)) : ''} · ${esc(v.kind === 'delivery' ? 'Yetkazish' : v.result || 'Tashrif')}${v.note ? ' · ' + esc(v.note) : ''}</div></div>${vBadge(v)}</div>`;
/* agent / driver: check in at a shop */
VIEWS.keldim = {
  need: 'visits tg',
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

function ckOpen(cid = '') {
  if (!ready(() => ckOpen(cid), [], [], null, ['clients', 'reasons', 'visits'])) return;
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
    const p = { client_id: c.id, kind: 'visit', result: $('#ck_res').value, note: $('#ck_note').value.trim() || null, lat: k.pos.lat, lng: k.pos.lng, accuracy: Math.round(k.pos.acc), photo: k.path, phash: ph.bits };
    await write('visit', { c: c.id, p, prep: async (id, key) => { if (!k.path) k.path = await uploadPhoto(ph, key); p.photo = k.path; } },   // kept, so a retry after a network error does not upload twice
      async () => { closeSheet(); toast(`Tashrif saqlandi: ${c.name}`); await saved('visits'); render(); });
  });
}

/* ---------- orders ---------- */
const ST = { new: 'Yangi', confirmed: 'Tasdiqlangan', onway: "Yo'lda", delivered: 'Yetkazildi', cancelled: 'Bekor qilingan' };
const ACTIVE = ['new', 'confirmed', 'onway'];
const badge = s => `<span class="bdg b-${esc(s)}">${esc(ST[s] || s)}</span>`;
const pShort = id => M.products.get(id)?.short || M.products.get(id)?.name || '—';
const itemsOf = o => o?.order_items || [];
const itemsLine = o => itemsOf(o).map(i => +i.qty ? `${pShort(i.product_id)} × ${fm(i.qty)}${+i.bonus ? ` + ${fm(i.bonus)} bonus` : ''}` : `${pShort(i.product_id)} × ${fm(i.bonus)} bonus`).join(', ');
const mMark = o => o?.manual ? ' <span class="bdg warn" title="Chegirma, bonus yoki past narx ruxsat bilan berilgan">Ruxsat bilan</span>' : '';
const telA = p => p ? `<a href="tel:${esc(String(p).replace(/[^\d+]/g, ''))}">${esc(p)}</a>` : '';
const navLinks = c => hasLL(c) ? `<a href="${esc(`https://yandex.uz/maps/?rtext=~${c.lat},${c.lng}&rtt=auto`)}" target="_blank" rel="noopener">Yo'l: Yandex</a><a href="${esc(`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`)}" target="_blank" rel="noopener">Google</a>` : '<span class="mut">Joylashuvi kiritilmagan</span>';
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
  need: { office: 'orders stock reqs rreq', supervisor: 'orders rreq rets', agent: 'orders debts reqs' },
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
    // whose each ticked order was when its row was last on the screen (oAssign): one that a filter or the map hides keeps what was shown
    const drs = new Map(f.map ? [] : shown.map(o => [o.id, o.driver_id ?? null])); S.selDr = new Map([...S.sel].filter(id => drs.has(id) || S.selDr.has(id)).map(id => [id, (drs.has(id) ? drs : S.selDr).get(id)]));
    return `<div class="vh"><h1>Buyurtmalar</h1>${sv ? '' : '<button class="btn pri" data-a="oNew">+ Yangi buyurtma</button>'}</div>${sv ? rqTeam() : reqsHtml() + rqLine() + lowStock()}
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
  need: 'orders debts pins routes cols rets rpend racc short',
  html() {
    const act = S.f.d.tab === 'act', me = S.me.id, t0 = new Date(dayRange(today())[0]), r = routeOf(me);
    const l = act ? pendingOf(me).sort((a, b) => (stopNo(me, a.client_id) ?? 1e4) - (stopNo(me, b.client_id) ?? 1e4) || String(M.clients.get(a.client_id)?.district || '').localeCompare(M.clients.get(b.client_id)?.district || '') || a.date.localeCompare(b.date))
      : D.orders.filter(o => o.driver_id === me && o.status === 'delivered' && new Date(o.delivered_at) >= t0);
    const goods = {}; for (const o of l) for (const i of itemsOf(o)) goods[i.product_id] = (goods[i.product_id] || 0) + +i.qty + +(i.bonus || 0);
    // the goods to take back are stops of the same route: at one shop, the order and the return come one after the other
    const rl = act ? rTog(retsOf(me)) : [], cl = act ? colsOf(me) : [], sn = id => stopNo(me, id) ?? 1e4;
    const jobs = [...l.map((x, i) => ({ k: 'o', x, i })), ...rl.map((x, i) => ({ k: 'r', x, i: 1e5 + i })), ...cl.map((x, i) => ({ k: 'c', x, i: 2e5 + i }))];
    if (act) jobs.sort((a, b) => sn(a.x.client_id) - sn(b.x.client_id) || a.i - b.i);
    return `<div class="vh"><h1>Yetkazish</h1></div><div class="tools"><div class="seg" role="group"><button data-a="dTab" data-id="act" class="${act ? 'on' : ''}">Yetkazilishi kerak</button><button data-a="dTab" data-id="done" class="${act ? '' : 'on'}">Bugun yetkazilgan</button></div></div>
      <p class="sumline"><span>Buyurtmalar: <b>${l.length}</b></span><span>Summa: <b>${fm(sum(l, o => o.total))}</b> so'm</span>${act ? `<span>Mahsulot: <b>${esc(Object.entries(goods).map(([p, n]) => pShort(p) + ' × ' + fm(n)).join(', ') || '—')}</b></span>` : ''}${rl.length ? `<span>Qaytarib olish: <b>${rl.length}</b></span>` : ''}${cl.length ? `<span>Qarz yig'ish: <b>${cl.length}</b> · ${fm(sum(cl, x => x.amount))} so'm</span>` : ''}</p>
      ${act && jobs.length ? routeHtml(me, true) : ''}
      ${jobs.length ? `<div class="cards" style="margin-top:14px">${jobs.map(({ k, x: o }) => k === 'c' ? drvColCard(o, r ? stopNo(me, o.client_id) || 0 : null) : k === 'r' ? drvRetCard(o, r ? stopNo(me, o.client_id) || 0 : null)
        : oCard(o, act ? `${pinLine(o.client_id)}<div class="acts">${o.status === 'confirmed' ? `<button class="btn" data-a="oOnway" data-id="${esc(o.id)}">Yo'lga chiqdim</button>` : ''}<button class="btn pri" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi</button></div>` : '', act && r ? stopNo(me, o.client_id) || 0 : null)).join('')}</div>`
      : `<p class="empty">${act ? "Sizga biriktirilgan faol buyurtma yoki qaytarish yo'q" : "Bugun hali yetkazilmagan"}</p>`}${drvShort(me)}${drvCar(me)}`;
  },
  after() { if (S.f.d.tab === 'act' && S.f.d.map) routeMap(S.me.id); },
};

/* order editor */
// the debt in a window: a window at a shop with a weak connection opens with the debts this phone has (core.js: ready); that they are old is said, and goes away by itself
// once they come (limFresh). was: how a delivery calls it
const debtLine = (cid, was) => { const c = M.clients.get(cid), dv = debtOf(cid); return (dv > 0.5 ? `<small class="red">${was || 'Qarzi'}: ${fm(dv)} so'm${!was && c?.debt_limit != null ? ` · limit ${fm(c.debt_limit).replace(/ /g, '\u00a0')}` : ''}</small>` : '') + (isOld('debts') ? '<small class="red">Qarz yangilanmadi</small>' : ''); };
function pickHtml() {
  const d = S.od;
  if (d.client_id) { const c = M.clients.get(d.client_id), pt = S.role === 'driver' ? null : ptOf(c);
    return `<div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc(cAddr(c))}${c?.phone ? ' · ' + esc(c.phone) : ''}</small>${pt ? `<small>Narx turi: ${esc(pt.name)}</small>` : ''}${!d.id && !d.ret && !d.pay && tmpOf(d.client_id) ? '<small class="grn"><b>Bu do\'konga hozirgina buyurtma yozildi</b> (ro\'yxat hali yangilanmagan)</small>' : ''}
      <span id="o_dv">${d.nd ? '' : debtLine(d.client_id)}</span></div>${d.ro ? '' : '<button class="btn sm" type="button" data-a="oPick" data-id="">O\'zgartirish</button>'}</div>`; }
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
function itemsHtml(list, { editPrice = false, ro = false, only = false, stock = false, cost = false, bonus = false, notes = null, brak = false, opt = false, low = false, asked = false } = {}) {
  const map = new Map(list.map(i => [i.product_id, i]));
  const cid = S.od?.client_id, np = stock && !cost;
  return `<div class="items">${D.products.filter(p => only ? map.has(p.id) : p.active || map.has(p.id)).map(p => { const it = map.get(p.id), qv = +it?.qty || 0, base = priceOf(p.id, cid), pr = it ? +it.price : base, s = D.stock.get(p.id);
    // a saved line keeps its wholesale choice: on when it got wholesale; off when it could have and did not (or a price by hand)
    const oc = opt && p.opt_price != null, och = !oc || !it?.price_kind ? '' : it.price_kind === 'optom' ? '1' : it.price_kind === 'qolda' || qv >= optMin(p.id, cid) ? '0' : '';
    // a saved wholesale line, opened by whoever may write prices, keeps its wholesale price, the threshold it reached and its
    // usual price (for that shop only)
    const sv = oc && editPrice && it?.price_kind === 'optom' && it.base_price != null && it.opt_min != null ? ` data-sv="${+it.base_price}|${+it.opt_min}|${+it.reg_price || ''}|${esc(cid || '')}"` : '';
    return `<div class="it${qv || +it?.bonus ? ' has' : ''}${np ? ' np' : ''}" data-p="${esc(p.id)}"${och ? ` data-opt="${och}"` : ''}${sv}><div class="it-n"><b>${esc(p.name)}</b><small>${brak ? `Brakda: ${fmq(D.rstock.get(p.id)?.b || 0)} ${esc(p.unit || 'dona')}` : stock ? `Omborda: ${fm(s ? s.in - s.out : 0)} ${esc(p.unit || 'dona')}` : `<span class="bp">${fm(only && it ? pr : base)}</span> so'm / ${esc(p.unit || 'dona')}`}</small>${stock || cost ? '' : `<small class="bn">${notes?.get(p.id) || ''}</small>${asked ? '<small class="dq"></small>' : ''}${low ? '<small class="lw red"></small>' : ''}${S.od?.keep ? '<small class="hn mut"></small>' : ''}`}${oc ? '<label class="ochk" hidden><input type="checkbox" class="oc"> <span></span></label><small class="oh"></small>' : ''}${bonus ? `<label class="bql">Bonus: <input class="bq" inputmode="numeric" aria-label="Bonus soni" value="${+it?.bonus || ''}" placeholder="0"></label>` : ''}</div>
      ${np ? '' : cost ? `<input class="pr" inputmode="numeric" aria-label="Xarid narxi" placeholder="narx" value="${D.costs.get(p.id) ? fmi(D.costs.get(p.id)) : ''}">`
        : `<input class="pr" inputmode="numeric" aria-label="Narx" value="${fmi(pr)}"${editPrice && !ro ? '' : ' readonly tabindex="-1"'}${pr % 1 && (low || ro || !editPrice) ? ` data-v="${pr}"` : ''}>`}
      <div class="step"><button type="button" data-a="qm" aria-label="Kamaytirish"${ro ? ' disabled' : ''}>−</button><input class="q" inputmode="numeric" aria-label="Soni" value="${qv || ''}" placeholder="0"${ro ? ' readonly' : ''}><button type="button" data-a="qp" aria-label="Ko'paytirish"${ro ? ' disabled' : ''}>+</button></div></div>`; }).join('')}</div>`;
}
// (an order's price with tiyins is shown rounded and sent as it is: sent rounded down, it would be below the shop's own)
const prOf = r => { const i = $('.pr', r); return amt0($('.lw', r) ? i.dataset.v ?? i.value : i?.value); };
const readItems = (keepZero = false) => { const bm = !!$('#o_bm')?.checked; return $$('.it', sbox).map(r => ({ product_id: r.dataset.p, qty: num($('.q', r).value), price: prOf(r), ...(bm ? { bonus: num($('.bq', r)?.value) } : {}), ...(r.dataset.ou ? { opt: r.dataset.ou === '1' } : {}) })).filter(i => keepZero || i.qty > 0 || i.bonus > 0); };
// a price the office has put by hand in the order of an agent who does not write prices: it stays while there is no more of the goods than there was, more of
// them get today's price (the base does the same, 0033; an older one, whose orders have no low_by, puts today's price always). One between the wholesale and the usual
// one (opt_due: the wholesale it stands instead of) holds while the wholesale threshold is reached. null: this line has none, or the order is for another shop now
const handOf = r => { const d = S.od, l = d.keep && 'low_by' in d.o && d.o.client_id === d.client_id ? itemsOf(d.o).find(i => i.product_id === r.dataset.p) : null; return l && (l.price_kind ? l.price_kind === 'qolda' || l.price_kind === 'optom' && l.opt_due != null : l.reg_price != null) ? l : null; };
// the wholesale choice on each line of the order being written: offered once the line reaches its threshold (on by itself;
// the agent may turn it off and sell at the usual price), a hint while it does not; the price follows the choice, unless
// the office wrote its own by hand
function optSync() {
  if (!S.od || S.od.ro || S.od.ret || S.dl) return;
  const cid = S.od.client_id, near = (a, b) => b != null && Math.abs(a - b) < 0.005, nbs = n => (fm(n) + " so'm").replace(/ /g, '\u00a0');
  for (const r of $$('.it', sbox)) {
    const oc = $('.oc', r), hl = handOf(r), qv = num($('.q', r).value), fits = hl && qv <= +hl.qty, hand = fits && (hl.price_kind !== 'optom' || qv >= +hl.opt_min); if (!oc && !S.od.keep) continue;
    if (r.dataset.ak != null && !priceSure(r.dataset.p, cid)) continue;   // the lists have come without these goods or this shop: nothing to work the price out of
    // a kept line (see itemsHtml) of the same shop; below its threshold in the owner's fix of a delivered order it goes back to
    // its own usual price, as the delivery would have
    const pid = r.dataset.p, pi = $('.pr', r), s0 = r.dataset.sv?.split('|'), sv = s0 && s0[3] === cid ? s0.slice(0, 3).map(Number) : null;
    const own = hl && +(hl.base_price ?? hl.price), un = M.products.get(pid)?.unit || 'dona', base = hand ? own : sv && sv[2] && S.od.o?.status === 'delivered' ? sv[2] : priceOf(pid, cid);
    const v = !oc || hand ? null : sv ? sv[0] : cid ? optOf(pid, cid) : null, x = optPick(qv, sv ? sv[1] : optMin(pid, cid), v, base, r.dataset.opt);
    // the office's price between the two, the line below its threshold: that price is what it comes back to
    const h = fits && !hand && !x.ok && +hl.opt_min <= optMin(pid, cid) ? optPick(qv, +hl.opt_min, own, base) : x;
    if (oc) {
      oc.parentElement.hidden = !x.ok; oc.checked = x.use; oc.nextElementSibling.textContent = v != null ? `Optom narx: ${nbs(v)}` : '';
      $('.oh', r).textContent = h.need ? `Yana ${fm(h.need)} ${un} — optom: ${nbs(h === x ? v : own)}` : '';
    }
    if ($('.hn', r)) $('.hn', r).textContent = hand ? "Narxni ofis qo'ygan" : hl && !fits ? `Ofis narxi ${nbs(own)} — ${fm(hl.qty)} ${un}gacha edi` : '';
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
/* the three limits of an order — price, the shop's limit, the day (0033, task № Б2). The base decides, the window only tells beforehand: its lists may be old.
   A refusal brings the exact number (details, limSays): it is shown at once, and with the reason the order is written from this very window */
// the lowest price of a line without a reason: the shop's own, or the wholesale one once its threshold is reached (the base's due_price). kept: a line nobody has
// touched keeps its price whatever the price list says now; low: it is sold below
function lowOf(r) {
  const d = S.od, pid = r.dataset.p, cid = d.client_id, qv = num($('.q', r).value), pi = $('.pr', r), p = amt0(pi.dataset.v ?? pi.value), ou = r.dataset.ou;
  const l = d.o?.client_id === cid ? itemsOf(d.o).find(i => i.product_id === pid) : null, b = l && +(l.base_price ?? l.price);
  const due = priceOf(pid, cid), op = d.old ? null : optOf(pid, cid), s = d.low?.[pid], own = op != null && qv >= optMin(pid, cid) ? op : due, said = s && s.cid === cid && s.qv === qv;
  const kept = !!l && !said && p === b && qv <= +l.qty && (l.price_kind === 'optom' ? qv >= +l.opt_min && ou !== '0' : (p !== due || due <= 0) && ou !== '1'), least = said ? s.v : own;
  return { qv, p, least, kept, low: qv > 0 && !!cid && !kept && p < least - 0.004 };
}
// under such a line: the shop's price, and there the office writes the reason (one for the whole order: the field of the discounts comes here)
function lowShow() {
  const f = $('#o_mnf'); let at = null, n = 0;
  for (const r of $$('.it', sbox)) {
    const lw = $('.lw', r); if (!lw) continue;   // an agent who does not write prices: the base puts them
    const x = lowOf(r); lw.textContent = !x.low ? '' : x.p === 0 ? "Narx 0 bo'lmaydi" : `${isBoss() ? "Do'kon narxi:" : 'Kamida'} ${sumN(x.least)}`;
    if (x.low && x.p > 0) { n++; at = at || r; }
  }
  if (!f) return; if (S.od.o?.status === 'delivered') at = null;   // there the reason of the fix does for it
  S.od.home = S.od.home || f.parentElement; const to = at || S.od.home; if (f.parentElement !== to) to.append(f);
  $('span', f).textContent = at ? `Arzon narx sababi (majburiy${n > 1 ? ', hamma arzon qatorlar uchun bitta' : ''})` : MN_T; $('small', f).hidden = !at || isRahbar();
}
const sumN = v => wSum(v).replace(/ /g, '\u00a0');   // a sum is never broken between two lines
// how much more may be ordered by a shop: the number of the base, as the list brought it. null: no limit, or not known — then nothing is said (the list has not
// come since this phone wrote something, or the base is older)
const roomOf = cid => D.room.has(cid) && (NET.ok.get('debts') || 0) > (NET.due.get('debts') ?? -1) ? D.room.get(cid) : null;
const roomTxt = v => v == null ? '' : v > 0 ? `Yana ${sumN(v)}ga buyurtma yozish mumkin` : "Limit to'lgan";
// how much this order may be: that number, or the one of the last refusal; an order that waits already is counted in it, so its own sum is given back to it
function limOf() {
  const d = S.od; if (!d || d.ro || !d.client_id || !ACTIVE.includes(isBoss() ? $('#o_st')?.value : 'new')) return null;
  const own = d.o?.client_id === d.client_id && ACTIVE.includes(d.o.status) ? +d.o.total : null, s = d.room, v = roomOf(d.client_id);
  if (s && s.cid === d.client_id && s.of === D.room) return { room: s.v, own };
  return v == null ? null : { room: v + (own || 0), own };
}
// over the limit by how much (0: it fits). An order that waits already may stay as big as it was; its sum has grown — it is as a new one, whatever it has grown of.
// (rounded to a tiyin, as the base keeps it)
const limOver = (x, t) => { const s = Math.round(t * 100) / 100; return x && s > Math.max(x.room, x.own ?? -Infinity) + 0.004 ? s - x.room : 0; };
function limShow(t) {
  const el = $('#o_lim'), ov = $('#o_over'); if (!el) return;
  S.od.t = t; const x = limOf(), n = limOver(x, t), ag = !isBoss(), hold = !n && document.activeElement?.id === 'o_lr', most = x && Math.max(x.room, x.own || 0), zero = +M.clients.get(S.od.client_id)?.debt_limit === 0;
  el.className = x && most <= 0 ? 'red' : 'mut';
  el.textContent = !x ? '' : most > 0 ? (x.own != null ? `Limit bo'yicha bu buyurtma ko'pi bilan ${sumN(most)} bo'lishi mumkin` : roomTxt(most))
    : !ag ? roomTxt(0) : zero ? "Bu do'konning limiti 0: unga buyurtmani faqat ofis yozadi. Ofisga ayting" : "Limit to'lgan: do'kon qarzini to'lagach yozing yoki ofisga ayting";
  ov.hidden = !n && !hold; $('#o_ovt').className = hold ? 'mut' : 'red'; $('#o_ovt').textContent = n ? `Limitdan ${sumN(n)} oshadi${ag ? ': kamaytiring yoki ofisga ayting' : ''}` : hold ? "Endi limitga sig'adi: sabab shart emas" : ''; $('#o_tot')?.classList.toggle('red', !!n);
}
// the debts have come while the window of an order is open (somebody else's order of this shop, its payment): the line and the frame say the new number at once. Nothing else
// of the window is drawn; the frame does not go from under the hands of who is writing the reason. ids: only these shops were read — then the number of a refusal is old for them
const limFresh = ids => setTimeout(() => { const d = S.od, a = $('#o_dv'), b = $('#d_dv'); if (a && d?.client_id && !d.nd) a.innerHTML = debtLine(d.client_id); if (b && S.dl) b.innerHTML = debtLine(S.dl.o.client_id, 'Oldingi qarzi');
  if (!d || !$('#o_lim')) return; if (ids?.includes(d.room?.cid)) d.room = null; limShow(d.t || 0); });   // (after the loader: only then its list counts as read)
// the base has refused by one of the three limits: its number is newer than the lists of this phone. What is typed stays, and the field that is wanted is ready
function limSays(e) {
  const d = S.od, v = e?.details, m = e?.message || ''; if (!d || !$('#o_lim') || v == null) return;
  if (/^(Do'kon limiti|Bu do'konning limiti)/.test(m) && Number.isFinite(+v)) { d.room = { cid: d.client_id, v: +v, of: D.room }; recalc(); $('#o_lr')?.focus(); }
  else if (/^Buyurtma sanasi/.test(m)) { $('#o_date').max = v; $('#o_date').focus(); }
  else { const n = m.match(/^«(.+)»: narx (kamida|do'kon narxidan)/)?.[1], r = n && $$('.it', sbox).find(x => M.products.get(x.dataset.p)?.name === n); if (!r || !Number.isFinite(+v)) return;
    d.low = { ...d.low, [r.dataset.p]: { cid: d.client_id, qv: num($('.q', r).value), v: +v } }; recalc(); (isBoss() ? $('#o_mn') : $('.pr', r))?.focus(); }
}
// a saved order over the limit: why and by how much — the office only; the others are told that the office did it (the CTO, 25.12.2026)
const limNote = o => !(+o?.limit_over > 0) ? '' : !isBoss() ? 'Ofis limitdan oshirib yozgan' : `Limitdan ${sumN(o.limit_over)} oshgan${o.limit_by ? ` (${sName(o.limit_by)}, ${wWhen(o.limit_at)})` : ''}. Sababi: ${o.limit_note || '—'}`;
/* ---------- less than was taken for the shop (0037, task № В2-1) ----------
   What the shop did not get does not come back to the warehouse by itself: it is in the car, and a case of «Farqlar», until the office takes it in or the owner writes it off.
   So the window asks why it is less and, of the office, where the rest is. The base decides: its refusal opens the same questions (kamSays) */
const kamQ = i => +i.qty + +(i.bonus || 0), kamT = l => l.map(x => `${pShort(x.p)} × ${fmq(x.had - x.now)}`).join(', ');
// the order of the window, its goods out of the warehouse: one being delivered, one on its way that the office changes, a delivered one the owner corrects
const kamO = () => S.dl?.o || (S.od?.id && !S.od.ro && ['onway', 'delivered'].includes(S.od.o?.status) ? S.od.o : null), kamBack = () => !S.dl && kamO()?.status === 'onway' && $('#o_st')?.value !== 'onway';
// what of it is not in the window now, free goods too: as they come out by its promotions (promoShow). Put back to «Tasdiqlangan», nothing of it is on the way
function kamLess() {
  const o = kamO(), back = kamBack(); if (!o) return [];
  return itemsOf(o).map(i => { const r = back ? null : $$('.it', sbox).find(x => x.dataset.p === i.product_id); return { p: i.product_id, had: kamQ(i), now: r ? num($('.q', r).value) + (+r.dataset.gb || 0) : 0 }; }).filter(x => x.now < x.had - 1e-9);
}
const segOf = (id, l, on = '') => `<div class="seg" id="${id}" data-kind="${on}" role="group">${l.map(([k, t]) => `<button type="button" data-a="molPick" data-id="${k}" class="${k === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const kamHtml = () => `<div id="km" class="over" hidden><b class="red" id="km_t" role="status"></b>
    <label class="fld"><span>Nega kam (majburiy)</span><select id="km_rk">${opts(rsn('short').map(x => [x, x]), '', 'Sababni tanlang')}</select></label>
    <label class="fld"><span>Batafsil («Boshqa» bo'lsa, albatta)</span><input id="km_rs" maxlength="300" autocomplete="off"></label>
    ${isBoss() ? `<div class="fld"><span>Qolgan mol qayerda?</span>${segOf('km_mol', [['shelf', 'Omborga qaytdi'], ['van', 'Hali mashinada']])}</div>` : ''}</div>`;
function kamShow() {
  const el = $('#km'), nt = $('#km_n'), w = S.dl || S.od; if (!el && !nt) return; const l = kamLess();
  if (S.dl) for (const r of $$('.it', sbox)) {
    const i = itemsOf(S.dl.o).find(x => x.product_id === r.dataset.p), d = $('.dq', r); if (!i || !d) continue;
    const v = num($('.q', r).value), b = +r.dataset.gb || 0, t = (n, g) => fmq(n) + (g ? ` + ${fmq(g)} bonus` : '');
    d.innerHTML = `Buyurtma: ${t(+i.qty, +i.bonus)}${v === +i.qty && b === +(i.bonus || 0) ? '' : ` · <b class="${v + b < kamQ(i) - 1e-9 ? 'red' : ''}">berildi: ${t(v, b)}</b>`}`;
  }
  const d0 = kamO()?.driver_id, d1 = $('#o_dr')?.value;   // a delivered order: the base refuses another driver and another quantity by one saving
  if (nt) {   // (a case is on a driver only: an order that is on somebody else, or on nobody, leaves one without a name)
    const two = d1 != null && (d1 || '') !== (d0 || '') && (l.length || $$('.it', sbox).some(r => Math.abs(num($('.q', r).value) + (+r.dataset.gb || 0) - sum(itemsOf(kamO()).filter(i => i.product_id === r.dataset.p), kamQ)) > 1e-9));
    nt.hidden = !l.length && !two; nt.textContent = two ? "Dostavshik va miqdorni birga o'zgartirib bo'lmaydi: avval dostavshikni saqlang, keyin miqdorni." : `Kamaytirildi: ${kamT(l)}. Bu mol omborga o'zi qaytmaydi: ${M.staff.get(d0)?.role === 'driver' ? sName(d0) + ' nomiga' : 'dostavshiksiz,'} «Farqlar»ga yoziladi. Omborga qaytgan bo'lsa, o'sha yerda «Omborga qaytdi»ni bosing.`;
  }
  if (!el) return; el.hidden = !(l.length && HAS.short !== false || w?.kam);
  $('#km_t').textContent = !l.length ? "Bazaning hisobida mol buyurtmadan kam: sababini tanlang" : S.dl ? `Kam berilyapti: ${kamT(l)}${isBoss() ? '' : ". Qolgani mashinangizda hisoblanadi: omborga topshiring"}` : `${kamBack() ? "Buyurtma yo'ldan qaytarilyapti" : 'Kamaytirilyapti'}: ${kamT(l)}`;
}
// what is said of it: {} — nothing is asked, null — not said yet
function kamRead() {
  const el = $('#km'), k = $('#km_rk'), m = $('#km_mol'), t = $('#km_rs')?.value.trim(); if (!el || el.hidden) return {};
  if (!k.value) k.focus(); if (!rsnOk(k.value, t, $('#km_rs'))) return null;
  if (m && !m.dataset.kind) { m.firstElementChild.focus(); toast('Qolgan mol qayerda — tanlang: omborga qaytdimi yoki hali mashinadami', 1); return null; }
  return { why_kind: k.value, why: t || null, ...(m ? { mol: m.dataset.kind } : {}) };
}
const kamSays = e => { const w = S.dl || S.od; if (/"kam"/.test(e?.details || '') && w && $('#km')) { w.kam = true; kamShow(); $('#km_rk').focus(); } };
// why it was less and where the rest is are not in the order itself: in the comparison with the base (core.js: see) what this window has sent before stands for them.
// An action already done is not done over: there it is what is chosen now (S.crMol) that has to be what was sent
const KM = 'Kam berish sababi', MOLW = { shelf: 'omborda', van: 'mashinada' }, kmV = p => [p.why_kind, p.why, MOLW[p.mol]].filter(Boolean).join(', '), sentOf = (kind, f) => [...new Set((S.wr?.[kind]?.ps || []).map(f))];
const kmSee = (kind, x, p) => { if (!('created_at' in x)) return kmV(x) || undefined; const v = p ? kmV(p) : '', l = sentOf(kind, kmV); return !p || !l.length || l.length === 1 && l[0] === v ? v || undefined : l.length === 1 ? l[0] : "noma'lum"; };
const molSee = (x, p) => { const m = y => y.mol || '', w = v => [v, MOLW[v] || 'omborda'], l = sentOf('ocancel', m); return !('status' in x) ? w(m(x)) : !p || l.every(v => v === S.crMol) ? w(p ? m(p) : '') : ['?', l.length === 1 ? w(l[0])[1] : "noma'lum"]; };
const shortL = () => HAS.short !== false ? ['short', 'iss'] : [];   // the lists it changes
const shortIs = () => NET.ok.has('short') ? [] : ['short'];   // read once: it tells whether the base knows of such goods
// the order as it was asked and as it was given, and where the rest is: read when the order is opened (an agent sees it too). A line that went out with the order again is of an earlier trip
async function shortFill(o) {
  const el = $('#o_short'); if (!el || HAS.short === false) return; let l = [], er = '';
  if (o.status === 'delivered' || o.status === 'cancelled') try { l = (await q(sb.from('order_shorts').select('*').eq('order_id', o.id))).filter(x => +x.qty > 0 && !(x.gone && x.gone > x.at)); } catch (e) { if (noTbl(e)) return; er = errText(e); }
  if ($('#o_short') !== el) return;
  const kam = new Map(); for (const x of l) kam.set(x.product_id, (kam.get(x.product_id) || 0) + +x.qty);
  const gave = p => o.delivered_at ? sum(itemsOf(o).filter(i => i.product_id === p), kamQ) : 0, car = D.short.filter(x => x.order_id === o.id), is = isBoss() ? D.iss.filter(x => issTur(x) === 'yetkazish' && x.doc_id === o.id) : [];
  el.innerHTML = `${er ? `<p class="red" style="margin:0">Kam berilgani yuklanmadi: ${esc(er)}</p>` : ''}${kam.size ? `<table class="stack"><thead><tr><th>Kam berilgan mol</th><th class="n">Buyurtma</th><th class="n">Berildi</th><th class="n">Kam</th></tr></thead><tbody>
    ${[...kam].map(([p, n]) => `<tr><td><b>${esc(pShort(p))}</b></td><td class="n">${fmq(gave(p) + n)}</td><td class="n">${fmq(gave(p))}</td><td class="n"><b class="red">${fmq(n)}</b></td></tr>`).join('')}</tbody></table>` : ''}
    ${car.length ? `<p class="note" style="margin:0">Hali mashinada: <b>${esc(car.map(x => `${pShort(x.product_id)} × ${fmq(x.qty)}`).join(', '))}</b>${car[0].staff_id ? ` — ${esc(sName(car[0].staff_id))}` : ''}</p>` : ''}
    ${is.length ? `<div class="tools" style="margin:0">${is.map(x => `<button class="btn sm" data-a="isOpen" data-id="${esc(x.id)}">Farqni ochish (${esc(IST[x.status][1])})</button>`).join('')}</div>` : ''}`;
  el.hidden = !el.textContent.trim();
}
// an order from a case or a list of the goods: one that is not in the lists of the phone is read by itself. The lists are read again before its window opens: it is put back (S.far)
async function oShow(id) {
  S.far = null; if (isOld('orders') || !D.orders.some(x => x.id === id)) { S.far = await q(sb.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle()); if (!S.far) return toast("Buyurtma topilmadi yoki sizga ko'rinmaydi", 1); }
  if (oHas(id)) orderSheet(id);
}
const oHas = id => D.orders.some(x => x.id === id) || S.far?.id === id && !!(D.orders = [...D.orders, S.far]);
// the order a button of an open window is about: given to another driver meanwhile, it is in the lists no more, and the window still shows it
const oOf = id => D.orders.find(x => x.id === id) || [S.dl?.o, S.od?.o].find(x => x?.id === id) || void toast("Buyurtma ro'yxatda yo'q: boshqa dostavshikka berilgan yoki yakunlangan. Ro'yxatni yangilang", 1);
function recalc() {
  optSync();
  let t = 0; const pc = promoCtx();
  if (pc) t = promoShow(pc);
  else for (const r of $$('.it', sbox)) { const qv = num($('.q', r).value), pi = $('.pr', r); r.classList.toggle('has', qv !== 0); t += qv * (amt0(pi?.dataset.v ?? pi?.value) || 0); } // data-v: a price with tiyins, shown rounded
  const el = $('#o_tot'); if (el) el.textContent = fm(t); if ($('#o_lim')) { lowShow(); limShow(t); }
  if (S.od?.ret) rtOver(); else kamShow(); sqDraw();
  const rest = $('#d_rest'); if (rest) { const r = t - (amt0($('#pc')?.value) || 0) - (amt0($('#pt')?.value) || 0) - (amt0($('#pk')?.value) || 0);
    rest.innerHTML = r > 0.5 ? `Qarzga qoladi: <b class="red">${fm(r)} so'm</b>` : r < -0.5 ? `Ortiqcha to'lov (eski qarzga): <b class="grn">${fm(-r)} so'm</b>` : '<b class="grn">To\'liq to\'landi</b>'; }
  return t;
}
// the list has come again, and the order is not in it: deleted, or somebody else's now
const orderGone = () => { closeSheet(); render(); toast("Bu buyurtma ro'yxatda endi yo'q: o'chirilgan yoki boshqa xodimga berilgan", 1); };
function orderSheet(id, preset = {}) {
  const o = id ? D.orders.find(x => x.id === id) : null, ag = S.role === 'agent';
  // only the owner changes an order with something given by permission; a supervisor only reads
  const lockM = !!o?.manual && S.role === 'operator';
  // a delivered order is fixed only by the owner, with a reason (the operator and the rest only read it)
  let ro = (ag && !!o && (o.status !== 'new' || o.agent_id !== S.me.id)) || S.role === 'supervisor' || lockM || (!!o && o.status === 'delivered' && !isRahbar());
  // the prices of the window come from these lists. The office sends the price it sees, so they must be up to date; an
  // agent's price is worked out by the server: the lists of the morning are enough (unless he may write prices himself),
  // and a new order needs no promotions or wholesale terms (a written one does: it is sent back with what it was given)
  // beside them: the debt of the shop, the orders of today (is it a second one?), what is in the stock
  const again = () => !id || oHas(id) ? orderSheet(id, preset) : orderGone(), own = ag && !D.settings.agent_price, few = own && !o, pl = ['ref', ...(few ? [] : ['opt', 'promo']), 'products', 'clients'];
  if (!tmpWait(o, again) || !ready(again, ro || own ? [] : pl, !ro && own ? pl : [], null, ['orders', 'debts', 'stock', ...(ro ? ['ref', 'promo', 'clients'] : few ? ['opt', 'promo'] : []), ...(o ? [...shortL(), ...(ro ? [] : ['reasons'])] : [])])) return; S.far = null;
  // what the office has given in an agent's order the base does not let him change (0033): the window opens for reading at once and says so. He may still cancel his own, with a reason
  const lock = ro ? '' : lockOf(o); ro = ro || !!lock;
  S.od = { id: o?.id || '', client_id: o?.client_id || preset.client_id || '', pcid: o?.client_id || preset.client_id || '', pick: '', ro, req: o ? '' : preset.req || '', o };
  const oldO = !!o && itemsOf(o).length > 0 && !itemsOf(o).some(i => i.base_price != null); // written before promotions: stays without them
  const editPrice = !ag || !!D.settings.agent_price, pOn = HAS.promo && !ro && !oldO, far = addDays(today(), 7); S.od.old = oldO; S.od.keep = !!o && !ro && !editPrice;
  // on screen the price before discounts (the line keeps it); a saved order shows what it got; an agent who cannot set
  // prices gets today's price from the server, so they see that one (keep: a price the office put by hand they see too, handOf)
  const lines = itemsOf(o).map(i => ({ ...i, price: ro ? i.price : !editPrice ? priceOf(i.product_id, o.client_id) : i.base_price ?? i.price }));
  openSheet(`${shHead(o ? 'Buyurtma ' + o.no : 'Yangi buyurtma')}<div class="sh-b">
    ${o ? `<div>${badge(o.status)}</div>` : ''}${lock ? `<p class="note" id="o_lock" style="margin:0">${esc(lock)}</p>` : ''}
    <div class="fld"><span>Mijoz</span><div class="pick" id="o_pick">${pickHtml()}</div>${ro ? '' : '<b id="o_lim" class="mut" aria-live="polite"></b>'}</div>
    <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="o_date" value="${esc(o?.date || today())}"${ro ? '' : ` max="${o?.date > far ? o.date : far}"`}${S.role === 'agent' && !(o?.date < today()) ? ` min="${today()}"` : ''}${ro ? ' readonly' : ''}></label>
    ${isBoss() ? `<label class="fld"><span>Holat</span><select id="o_st"${ro || o?.status === 'delivered' ? ' disabled' : ''}>${opts(Object.entries(ST).filter(([k]) => (k !== 'delivered' && k !== 'cancelled') || o?.status === k), o?.status || 'new')}</select></label>` : ''}</div>
    ${isBoss() ? `<div class="row2"><label class="fld"><span>Agent</span><select id="o_ag"${ro ? ' disabled' : ''}>${opts(staffBy('agent').map(s => [s.id, s.name]), o?.agent_id || '', "Mijozning agenti")}</select></label><label class="fld"><span>Dostavshik</span><select id="o_dr"${ro ? ' disabled' : ''}>${opts(staffBy('driver').map(s => [s.id, s.name]), o ? o.driver_id || '' : M.clients.get(preset.client_id)?.driver_id || '', 'Biriktirilmagan')}</select></label></div>` : ''}
    <div class="fld"><span>Mahsulotlar</span>${itemsHtml(lines, { editPrice, ro, bonus: pOn && isBoss(), notes: ro ? savedNotes(o) : null, opt: HAS.opt && !ro && !oldO, low: editPrice && !ro })}</div>
    ${o && HAS.short !== false ? '<div class="fld" id="o_short" hidden></div>' : ''}${o && !ro && o.status === 'onway' ? kamHtml() : ''}${!ro && o?.status === 'delivered' && HAS.short !== false ? '<p class="note" id="km_n" role="status" style="margin:0" hidden></p>' : ''}
    ${ro ? '' : `<div id="o_over" class="over" role="status" hidden><b class="red" id="o_ovt"></b>${isBoss() ? '<label class="fld"><span>Limitdan oshirish sababi (majburiy)</span><input id="o_lr" maxlength="300" autocomplete="off" placeholder="Nega oshiriladi"></label>' : ''}</div>`}
    ${limNote(o) ? `<p class="note" id="o_limn" style="margin:0">${esc(limNote(o))}</p>` : ''}
    ${HAS.promo ? `<div id="o_promo" class="promo" aria-live="polite">${ro ? savedPromo(o) : ''}</div>${pOn ? promoCtl(o) : ''}` : ''}${!pOn && isBoss() && !ro ? `<div hidden>${mnFld(o)}</div>` : ''}${!ro && itemsOf(o).some(pastOf) ? `<p class="mut" style="margin:0;font-size:13px">${savedPromo(o)}</p>` : ''}${lockM ? `<p class="note" style="margin:0">${LOCK_M}</p>` : ''}
    ${S.od.req ? `<p class="note" style="margin:0">Telegram'dan xabar: «${esc(preset.note || '')}». Mahsulotlarni shunga qarab kiriting; saqlangach, do'konga «Buyurtmangiz yozildi» xabari boradi.</p>` : ''}
    <label class="fld"><span>Izoh</span><textarea id="o_note" rows="2"${ro ? ' readonly' : ''}>${esc(o?.note || (preset.req ? 'Telegram: ' + (preset.note || '') : ''))}</textarea></label>
    ${o?.status === 'cancelled' && o.cancel_reason ? `<p class="note red">Bekor qilish sababi: ${esc(o.cancel_reason)}</p>` : ''}
    ${o?.fix_note ? `<p class="note">Rahbar tuzatgan: ${esc(o.fix_note)}</p>` : ''}
    ${o?.status === 'delivered' && !ro ? `<label class="fld"><span>Tuzatish sababi (majburiy)</span><input id="o_fix" placeholder="Nega o'zgartirilyapti"></label><p class="mut" style="margin:-6px 0 0;font-size:13px">Yetkazilgan buyurtma: o'zgarish sababi va avvalgi miqdorlar jurnalga yoziladi. Mol qaytgan bo'lsa, «Qaytarish» yozing.</p>` : ''}
    ${o?.photo_visit ? '<div class="fld"><span>Topshirish rasmi</span><div class="phbox" id="o_ph"><small class="mut">Yuklanmoqda…</small></div></div>' : ''}
    ${o?.nophoto_reason ? `<p class="note">Ofis rasmsiz yopdi${o.delivered_by ? ': ' + esc(sName(o.delivered_by)) : ''}. Sababi: ${esc(o.nophoto_reason)}</p>` : ''}
    ${o ? `<p class="mut" style="font-size:13px;margin:0">Yaratildi: ${tm(o.created_at)}${o.created_by ? ' · ' + esc(sName(o.created_by)) : ''}${o.updated_at ? `<br>Oxirgi o'zgarish: ${tm(o.updated_at)}${o.updated_by ? ' · ' + esc(sName(o.updated_by)) : ''}` : ''}${o.delivered_at ? `<br>Yetkazildi: ${tm(o.delivered_at)}${o.delivered_by ? ' · ' + esc(sName(o.delivered_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot">Jami: <b id="o_tot">0</b> so'm</span>
    ${o && isBoss() && o.status !== 'delivered' && !(HAS.short && o.status === 'onway') && !lockM ? `<button class="btn danger" data-a="oDel" data-id="${esc(o.id)}">O'chirish</button>` : ''}
    ${o && ((ag && (lock ? o.created_by === S.me.id : !ro) && o.status === 'new') || (isBoss() && !lockM && ACTIVE.includes(o.status)) || (isRahbar() && o.status === 'delivered')) ? `<button class="btn danger" data-a="oCancel" data-id="${esc(o.id)}">Bekor qilish</button>` : ''}
    ${o && isBoss() && ACTIVE.includes(o.status) ? `<button class="btn" data-a="dOpen" data-id="${esc(o.id)}">Yetkazildi…</button>` : ''}
    ${o && o.status === 'delivered' && isBoss() ? `<button class="btn" data-a="oRet" data-id="${esc(o.id)}">Qaytarish</button>` : ''}
    ${ro ? '<button class="btn" data-a="close">Yopish</button>' : `<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="oSave">Saqlash</button>`}</div>`);
  if (o?.bonus_manual && !ro) $('.items', sbox)?.classList.add('bm');
  recalc(); if (o) shortFill(o);
  if (o?.photo_visit) sb.from('visits').select('*').eq('id', o.photo_visit).maybeSingle().then(({ data: v }) => { const el = $('#o_ph'); if (!el) return;
    el.innerHTML = v?.photo ? `<img data-ph="${esc(v.photo)}" alt="Topshirish rasmi"><small>${tm(v.at)} · ${esc(sName(v.staff_id))}<br>${vBadge(v)}</small>`
      : v ? `<small class="mut">${v.phash ? "Rasm joy bo'shatish uchun o'chirilgan." : 'Rasmsiz'}<br>${tm(v.at)} · ${esc(sName(v.staff_id))}</small> ${vBadge(v)}` : '<small class="mut">Rasm topilmadi</small>'; fillPhotos(); });
}
// a new order has no version to be compared with: if its first sending comes late, after the second one, it is refused
// (the server would take it for a change of the order that is there)
const NOT_SEEN = '2000-01-01T00:00:00Z';
async function oSave(btn) {
  const d = S.od, items = readItems();
  if (!d.client_id) return toast('Mijozni tanlang', 1); if (!qtyOk()) return;
  if (items.some(i => Number.isNaN(i.price))) return toast("Narxni to'g'ri yozing: masalan 12000 yoki 12 000", 1);
  if (!items.length) return toast('Kamida bitta mahsulot sonini kiriting', 1);
  // seen: the version this window showed; if someone changed the order since, the server refuses (no silent overwrite)
  // the day: a new order of an agent whose window was opened before midnight goes without one, and the base puts its own today — if it had been written already
  // and only the answer was lost, it keeps its day
  const far = addDays(today(), 7), was = d.o?.date || '', dt = $('#o_date').value || was, wait = isBoss() ? ACTIVE.includes($('#o_st').value) : true;
  if (dt > far && (dt !== was || wait && !ACTIVE.includes(d.o.status) && d.o.status !== 'delivered')) { $('#o_date').focus(); return toast(`Buyurtma sanasi 7 kundan uzoq bo'lmasin: eng kechi ${dFull(far)}`, 1); }
  const p = { id: d.id || null, client_id: d.client_id, date: S.role === 'agent' && !d.id && dt < today() ? null : dt || null, items, note: $('#o_note').value.trim(), ...(d.id ? d.o ? { seen: d.o.updated_at || d.o.created_at } : {} : { seen: NOT_SEEN }) };
  if ($('#o_fix')) { p.reason = $('#o_fix').value.trim(); if (!p.reason) { $('#o_fix').focus(); return toast('Tuzatish sababini yozing', 1); } }
  if (isBoss()) Object.assign(p, { agent_id: $('#o_ag').value, driver_id: $('#o_dr').value, status: $('#o_st').value });
  const pf = promoForm();
  if (pf) {
    if (pf.disc_pct < 0 || pf.disc_pct >= 100) return toast("Chegirma 0 dan 100 foizgacha bo'lsin", 1);
    if (isBoss() && (pf.disc_pct > 0 || pf.promos.length || pf.bonus_manual) && !pf.manual_note) { $('#o_mn')?.focus(); return toast('Chegirma yoki bonus nega berilganini izohda yozing', 1); }
    Object.assign(p, pf);
  }
  // the reasons go only when they are asked for on the screen: what is typed in a field that is hidden now is not said to the base
  if (isBoss()) { const own = d.o?.status === 'delivered', gave = pf && (pf.disc_pct > 0 || pf.promos.length || pf.bonus_manual), l = $$('.it', sbox).map(r => ({ r, ...lowOf(r) }));
    p.manual_note = gave || !own && l.some(x => x.low) || l.some(x => x.kept && x.qv > 0 && itemsOf(d.o).some(i => i.product_id === x.r.dataset.p && pastOf(i))) ? $('#o_mn')?.value.trim() || '' : '';
    if ((!$('#o_over').hidden || !limOf()) && $('#o_lr').value.trim()) p.limit_note = $('#o_lr').value.trim(); }   // (or how much is left is not known now: one that is not needed the base leaves out)
  const km = kamRead(); if (!km) return; Object.assign(p, km);
  await busy(btn, async () => {
    // for a shop's Telegram message the order is written and the message closed in one step (never two orders for it)
    const w = { c: d.client_id, s: recalc(), p, req: d.req, ...(d.id ? { id: d.id } : {}), ...(d.req ? { rpc: 'order_from_request' } : {}) };
    await write(d.id ? 'oedit' : 'order', w, async (oid, row) => {
    const day = p.date || row?.date || w.day || today();
    // it is in the database: the list shows it at once, even if it cannot be read again now
    tmpOrder({ ...(d.o || { status: 'new', created_at: new Date().toISOString(), created_by: S.me.id, driver_id: null }), id: oid, client_id: p.client_id, date: day, note: p.note, total: recalc(), order_items: items.map(i => ({ ...i })),
      ...(isBoss() ? { agent_id: p.agent_id || M.clients.get(p.client_id)?.agent_id || null, driver_id: p.driver_id || null, status: p.driver_id && (p.status || 'new') === 'new' ? 'confirmed' : p.status || d.o?.status || 'new' } : { agent_id: d.o?.agent_id || S.me.id }) });
    if (S.role === 'agent' && !d.id && day !== S.f.a.date) S.f.a.date = day;
    closeSheet(); toast(d.id ? 'Buyurtma saqlandi' : 'Buyurtma yozildi'); render(); await saved('orders', 'debts', 'stock', ...(d.id ? shortL() : []), ...(d.req ? ['reqs'] : [])); render();
    });
  });
}

/* delivery: what was handed over, the money taken, and a live photo as proof */
// sent before, the answer lost and the window closed: first what the base says (rule 4). Done already — told; its photo is
// there — it is used, no second one is taken; could not be asked, or the order is not shown to this person any more — the window does not open
async function dlvLook(id) {
  const o = D.orders.find(x => x.id === id); let visit = null;
  for await (const x of wAgo(e => e.k === 'dlv' && e.id === id || e.k === 'dphoto' && e.c === o?.client_id)) {
    if (x.k === 'dphoto' && !x.lost) { if (x.row?.order_id === id) visit = x.row.id; continue; }   // a photo that cannot be seen (the role was changed) does not stop the delivery: another one is taken
    if (x.lost || x.hid) return false; if (x.fate === 'no') continue;
    const mine = x.fate === 'is';
    toast(`Yetkazilgan: ${x.row.no}, ${wWhen(x.row.delivered_at)}.${mine ? '' : ` Bazada siz yozgandek emas (${x.by === S.me.id ? 'sizning nomingizdan, boshqa telefon yoki oynadan' : sName(x.by)}): buyurtmani ochib tekshiring, xato bo'lsa ofisga ayting.`}`, !mine, mine ? 7e3 : 12e3); await saved(...WRITE.dlv.lists); render(); return false;
  }
  // the photo went through, the delivery did not: the photo of this very order is taken as it is
  if (!visit) { const { data, error } = await sb.from('visits').select('id').eq('order_id', id).eq('staff_id', S.me.id).eq('kind', 'delivery').order('at', { ascending: false }).limit(1); if (!error) visit = data?.[0]?.id || null; }
  return { visit };
}
function deliverSheet(id, was = null) {
  const again = () => deliverSheet(id, was), o = oOf(id);
  if (!o || !tmpWait(o, again) || !ready(again, [], [], null, ['orders', 'debts', 'clients', 'products', 'visits', 'promo', 'ref', 'stock', 'reasons', ...shortIs()])) return;   // (at the shop with no connection it opens with what the phone has)
  if (!was && wMine(e => e.k === 'dlv' && e.id === id || e.k === 'dphoto' && e.c === o.client_id).length) return dlvLook(id).then(x => { if (x) deliverSheet(id, x); });
  const c = M.clients.get(o.client_id), need = S.role === 'driver' && D.settings.photo_deliver !== false;
  S.dl = { id, visit: was?.visit || D.visits.find(v => v.order_id === id && v.kind === 'delivery' && v.staff_id === S.me.id && v.photo)?.id || null,   // this order's photo is in the base already: no second one
     path: null, pos: null, need, o, debt: false };   // debt: «Hammasi qarzga» is pressed, or the question about the debt is answered
  S.dl.h = geo.watch(p => { if (S.dl) S.dl.pos = p; }, () => { });
  S.ph = { live: false, photo: null, lines: () => [`${c?.name || ''} · ${tm(Date.now())}`, `${S.me.name} · ${o.no}${gpsLine(S.dl?.pos)}`] };
  S.onClose = () => { geo.clear(S.dl?.h); cam.close(); S.dl = null; S.ph = null; };
  openSheet(`${shHead('Yetkazish · ' + o.no)}<div class="sh-b">
    <div class="chip"><div><b>${esc(c?.name || '—')}</b><small>${esc(cAddr(c))}</small>${c?.phone ? `<small>Tel: ${telA(c.phone)}</small>` : ''}<span id="d_dv">${debtLine(o.client_id, 'Oldingi qarzi')}</span></div></div>
    <div class="fld"><span>${need ? 'Topshirish rasmi (majburiy)' : 'Topshirish rasmi'} — faqat kamerada shu zahoti</span><div class="cam" id="ph_cam"></div></div>
    ${isBoss() && D.settings.photo_deliver !== false ? `<div class="fld"><label for="d_np">Rasm olinmasa — sababi (majburiy)</label><select id="d_np">${opts(NPR.map(x => [x, x]), '', 'Sababni tanlang')}</select><input id="d_npo" maxlength="250" placeholder="Qanday sabab? (majburiy)" aria-label="Boshqa sabab" hidden></div>` : ''}
    <div class="fld"><span>Topshirilgan miqdor (o'zgargan bo'lsa tuzating)</span>${itemsHtml(itemsOf(o), { only: true, notes: savedNotes(o), asked: true })}</div>
    ${kamHtml()}
    ${itemsOf(o).some(i => i.base_price != null) ? `<div id="o_promo" class="promo" aria-live="polite"></div>${o.manual ? `<p class="mut" style="margin:0;font-size:13px">${savedPromo(o)}</p>` : ''}` : ''}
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
  if (S.dl.visit) $('#ph_cam').innerHTML = '<p class="mut" style="margin:0">Topshirish rasmi bazada bor: qayta olish shart emas.</p>';
}
async function dSave(btn) {
  const d = S.dl, o = d.o, items = readItems(true), ph = S.ph?.photo;   // (the window's own: given to another driver meanwhile, it is in the list no more; the base says so)
  if (!qtyOk()) return;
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
  if (items.some(i => i.qty < 0)) return toast("Miqdor manfiy bo'lishi mumkin emas", 1);
  const km = kamRead(), kl = km && $('#km').hidden ? [] : kamLess(), tot = recalc(); if (!km) return;
  await busy(btn, async () => {
    // no money is written at all: the whole sum would go into the shop's debt without a word, and the cash into nobody's hands (Н-1)
    if (tot > 0.5 && !d.debt && ['#pc', '#pt', '#pk'].every(s => !$(s)?.value.trim())) { if (!(await ask(`Olingan pul yozilmagan. ${fm(tot)} so'm do'kon qarziga yozilsinmi?`, 0, ['Ha, qarzga', "Yo'q, pul yozaman"]))) return void $('#pc')?.focus(); d.debt = true; }
    const p = { id: o.id, seen: d.o.updated_at || d.o.created_at, items: items.map(i => ({ product_id: i.product_id, qty: i.qty })), pays, note: $('#o_note').value.trim(), visit_id: d.visit, ...(np ? { nophoto_reason: np } : {}), ...km };
    await write('dlv', { id: o.id, c: o.client_id, s: pays.cash + pays.transfer + pays.click, p, prep: async (id, k) => {
      // the photo is a writing of its own: kept, so that a retry uses it instead of tripping the «photo already used» check
      if (ph && !d.visit) {
        if (!d.path) d.path = await uploadPhoto(ph, k);
        const g = d.pos;
        if (!(await write('dphoto', { c: o.client_id, p: { client_id: o.client_id, kind: 'delivery', order_id: o.id, lat: g?.lat ?? null, lng: g?.lng ?? null, accuracy: g ? Math.round(g.acc) : null, photo: d.path, phash: ph.bits } }, vid => { d.visit = vid; }))) return false;
      }
      p.visit_id = d.visit;
    } }, async () => {
    tmpOrder({ ...o, status: 'delivered', delivered_at: new Date().toISOString(), delivered_by: S.me.id, total: recalc(), order_items: itemsOf(o).map(i => ({ ...i, qty: items.find(x => x.product_id === i.product_id)?.qty ?? i.qty })), nophoto_reason: np || null });
    closeSheet(); toast(`Yetkazildi: ${o.no}${kl.length ? `. ${km.mol === 'shelf' ? 'Qolgani omborga qaytdi' : 'Mashinada qoldi'}: ${kamT(kl)}` : ''}`); render(); await saved('orders', 'debts', 'visits', 'pays', 'cash', 'stock', ...shortL()); render();
    });
  });
}
// where the goods are is asked too: of the office — an order on its way or given to a driver, of a driver — one he has not marked as on its way. His own on the way are in his car
function cancelSheet(id) {
  if (!oOf(id) || !ready(() => cancelSheet(id), [], [], null, ['orders', 'reasons', ...shortIs()])) return;
  const o = oOf(id); S.onClose?.(); S.onClose = null;
  const on = o.status === 'onway', ld = o.status === 'confirmed' && !!o.driver_id, boss = isBoss(), drv = S.role === 'driver', no = HAS.short === false;
  openSheet(`${shHead('Buyurtmani bekor qilish')}<div class="sh-b"><p style="margin:0"><b>${esc(cName(o.client_id))}</b> · ${esc(o.no)} · ${fm(o.total)} so'm ${badge(o.status)}</p>
    ${o.status === 'delivered' ? `<p class="note" style="margin:0">Yetkazilgan buyurtma bekor qilinsa, mollar omborga qaytgan hisoblanadi va do'kon qarzi kamayadi; olingan to'lovlar qoladi. Faqat xato yozilgan bo'lsa bekor qiling; mol qaytsa — «Qaytarish» yozing.</p>` : ''}
    <label class="fld"><span>Sababi</span><select id="cr">${opts(rsn('cancel').map(x => [x, x]), rsn('cancel')[0])}</select></label>
    <label class="fld"><span>Izoh</span><textarea id="crn" rows="2"></textarea></label>
    ${no ? '' : on && boss ? `<div class="fld"><span>Mol omborga qaytdimi?</span>${segOf('cr_mol', [['shelf', 'Ha, omborda'], ['van', "Yo'q, mashinada"]])}</div>` : ld && drv ? `<div class="fld"><span>Mol mashinaga yuklanganmi?</span>${segOf('cr_mol', [['van', 'Ha, mashinada'], ['shelf', "Yo'q, omborda"]])}</div>` : ld && boss ? `<div class="fld"><span>Mol qayerda?</span>${segOf('cr_mol', [['shelf', 'Omborda'], ['van', 'Mashinaga yuklangan']], 'shelf')}</div>` : ''}
    ${no || !(on || ld) || !(boss || drv) ? '' : `<p class="mut" style="margin:0;font-size:13px">${drv ? on ? "Mollar mashinangizda hisoblanadi: omborga topshiring, ofis qabul qiladi." : 'Mashinada bo\'lsa, mollar sizda hisoblanadi: omborga topshiring, ofis qabul qiladi.' : "Mashinada bo'lsa, mol dostavshik nomiga «Farqlar»ga yoziladi: omborga qaytganda «Omborga qaytdi» bilan qabul qilinadi."}</p>`}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Ortga</button><button class="btn pri" data-a="oCancelSave" data-id="${esc(o.id)}">Bekor qilish</button></div>`); S.was = o;
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const ver = o => o.updated_at || o.created_at;
// what is typed in an order's window: the same from what was sent (p) and from the order. What the server works out itself is
// not compared: gifts and discounts of the promotions, a price that this person does not write
const RANK = { new: 0, confirmed: 1, onway: 2, delivered: 3 }, prs = l => [JSON.stringify([...l].sort()), l.map(id => D.promos.find(p => p.id === id)?.name || '?').join(', ')];
function seeO(x, p) {
  const row = 'created_at' in x, l = x.items || x.order_items || [], o = { Mijoz: [x.client_id, cName(x.client_id)], Mahsulotlar: wItems(l), Sana: x.date || row ? wDay(x.date) : undefined, Izoh: x.note || '' };
  if (x.far) return { ...(p ? seeO(p, p) : {}), ...o };   // read from the shop's history: it has only these
  o.Agent = !row && !('agent_id' in x) || !row && !x.agent_id && x.status === 'delivered' ? undefined : wWho(x.agent_id || (row ? '' : M.clients.get(x.client_id)?.agent_id));   // left out: the server puts the shop's agent
   o.Dostavshik = 'driver_id' in x ? wWho(x.driver_id) : undefined;
  if (isBoss() || D.settings.agent_price) { const v = l.filter(i => +i.qty).map(i => [i.product_id, Math.round((row ? i.base_price ?? i.price : i.price) * 100) / 100]).sort((a, b) => a[0] < b[0] ? -1 : 1); o.Narxlar = [v, v.map(i => fm(i[1])).join(', ')]; }
  else { const s = (p?.items || []).filter(i => 'opt' in i).map(i => i.product_id), v = l.filter(i => s.includes(i.product_id) && (row ? i.price_kind === 'optom' : i.opt)).map(i => i.product_id).sort(); o.Optom = s.length ? [v, v.length ? wItems(l.filter(i => v.includes(i.product_id)))[1] : "yo'q"] : undefined; }
  if ('disc_pct' in x) o.Chegirma = [+x.disc_pct || 0, `${+x.disc_pct || 0}%`];
  if (x.promos || x.promos_forced) o.Aksiyalar = prs(x.promos || x.promos_forced);
  if ('bonus_manual' in x) { const v = x.bonus_manual ? l.filter(i => +i.bonus).map(i => [i.product_id, +i.bonus]).sort((a, b) => a[0] < b[0] ? -1 : 1) : []; o.Bonus = [[!!x.bonus_manual, v], x.bonus_manual ? wItems(v.map(([product_id, qty]) => ({ product_id, qty })))[1] || "qo'lda" : 'aksiya bo\'yicha']; }
  if (row || isBoss() && (x.disc_pct > 0 || x.promos?.length || x.bonus_manual)) o['Chegirma sababi'] = x.manual_note || '';
  // (a reason the base did not need — the limit was enough after all, the price was the shop's own — is not kept: that is no difference)
  else if (x.manual_note) o['Narx sababi'] = x.manual_note;
  if (row) o['Narx sababi'] = x.manual_note || p?.manual_note || '';
  if (row || x.limit_note) o['Limit sababi'] = x.limit_note || p?.limit_note || '';
  if (row || x.reason) o['Tuzatish sababi'] = (row ? x.status === 'cancelled' ? x.cancel_reason : x.fix_note : x.reason) || '';
  // the status: an order goes on its way by itself (a driver takes it); that is not somebody's change of what was typed
  if (row || x.status) { const to = y => y.status === 'new' && y.driver_id ? 'confirmed' : y.status, s = row && p?.status && x.updated_by && x.updated_by !== S.me.id && RANK[x.status] > RANK[to(p)] ? to(p) : to(x); o.Holat = [s, ST[s] || s]; }
  return o;
}
// a driver is given to several orders, and the base has refused: those another person has given meanwhile (and the one the base names, if the list was not read again).
// None is written, and it is said which of them are whose now
const givenOf = (e, p) => /-buyurtmaning dostavshigi o'zgargan/.test(e.message) ? D.orders.filter(o => o.id in p.was && ((o.driver_id ?? null) !== p.was[o.id] && o.driver_id !== p.drv || e.message.startsWith(o.no + '-'))) : [];
const givenTxt = (l, p) => { const n = p.ids.length - l.length; return `Dostavshigi shu orada o'zgargan: ${l.slice(0, 5).map(o => `№ ${o.no} (${cName(o.client_id)}), hozir — ${(o.driver_id ?? null) === p.was[o.id] ? "kimdaligi noma'lum, ro'yxat o'qilmadi" : o.driver_id ? sName(o.driver_id) : 'dostavshiksiz'}`).join('; ')}${l.length > 5 ? ` va yana ${l.length - 5} ta` : ''}. Hech biri yozilmadi${n > 0 ? `: qolgan ${n} tasi uchun yana bosing` : ''}.`; };
const orderTxt = o => [cName(o.client_id), o.no, wSum(o.total)].filter(Boolean).join(', ');
// brought to what is typed now, as a change of the order that is there. write() asks for it only when a person has pressed, and only
// when the order holds exactly what this window itself sent: this is the version he saw. Changed since — not even then
// (a reason of the limit is written only with a new excess: another one typed over it alone would be left out without a word, so it is not promised;
// an order with something given by permission is changed only by the owner: an operator is told what is written in it)
const orderRedo = (w, o) => ['new', 'confirmed', 'delivered'].includes(o.status) && !(o.manual && S.role === 'operator') && (o.updated_by || o.created_by) === S.me.id && !(o.limit_note && w.p.limit_note && o.limit_note !== w.p.limit_note && w.s <= +o.total) ? (w.day = o.date, { rpc: 'save_order', arg: { p: { ...w.p, id: o.id, seen: ver(o) } } }) : null;   // w.day: the day it has; one that is not named stays
const orderW = { rpc: 'save_order', tbl: 'orders', sel: '*, order_items(*)', lists: ['orders', 'debts', 'stock', 'short', 'iss'], see: seeO, loose: ['Optom', 'Narx sababi', 'Limit sababi'], says: e => { kamSays(e); return limSays(e); }, ver, txt: orderTxt, redo: orderRedo, open: id => orderSheet(id) };
const bag = l => JSON.stringify(wItems(l)[0]);
const ordW = { step: 1, tbl: 'orders', rpc: 'set_order_status', at: ver, txt: orderTxt };
writes({
  order: { ...orderW, t: 'Buyurtma', arg: (w, id) => w.req ? { rid: w.req, p: { ...w.p, rid: id } } : { p: { ...w.p, rid: id } }, lists: ['orders', 'debts', 'stock', 'reqs'],
    // an agent is shown the orders that are his; one the office gave to another agent is in the history of the shop, while the shop is his
    far: async e => { const r = await wAnswer(sb.rpc('shop_history', { cid: e.c, d1: addDays(tkDay(e.t), -62), d2: today() })); if (r.lost) return { lost: true }; if (r.error) return { hid: 'row' };
      const o = r.data.orders.find(x => x.id === e.id); return { row: o ? { far: true, id: o.id, no: o.no, client_id: e.c, date: o.d, status: o.st, total: o.t, note: o.n, created_at: null, order_items: (o.i || []).map(i => ({ product_id: i.p, qty: i.q, bonus: i.b })) } : null }; },
    by: async o => { const { data } = await wAnswer(sb.from('shop_requests').select('id').eq('order_id', o.id).limit(1)); return data?.length ? "do'konning Telegram xabari orqali" : ''; },   // asked only when the question is put about an order that has no author
    twin: w => D.orders.find(o => o.client_id === w.p.client_id && o.status !== 'cancelled' && tkDay(o.created_at) === today() && bag(itemsOf(o)) === bag(w.p.items)),
    // written from a shop's Telegram message: the shop is told (which message it was, the message itself knows)
    told: async (id, w, k) => { if (w) return w.req && notifyShop('request', w.req, k); const { data } = await sb.from('shop_requests').select('id').eq('order_id', id).maybeSingle(); if (data) notifyShop('request', data.id, k); } },
  // the base keeps no number of a change: it is mine if the order holds what this window sent, whoever's name is on it
  oedit: { ...orderW, t: "Buyurtma o'zgarishi", see: (x, p) => ({ ...seeO(x, p), [KM]: kmSee('oedit', x, p) }), loose: [...orderW.loose, KM], arg: w => ({ p: w.p }), at: ver, act: () => true },
  dlv: { t: 'Yetkazish', rpc: 'deliver_order', tbl: 'orders', sel: '*, order_items(*), payments(*)', arg: w => ({ p: w.p }), lists: ['orders', 'debts', 'visits', 'pays', 'cash', 'stock', 'short', 'iss'], txt: orderTxt, at: o => o.delivered_at, says: kamSays, loose: [KM],
    act: o => o.status === 'delivered', ver: o => o.delivered_at || ver(o), told: (id, w, k) => notifyShop('order', id, k),
    see: (x, p) => { const m = k => { const v = x.pays ? +x.pays[k] : sum((x.payments || []).filter(y => y.method === k), y => +y.amount); return [v || 0, wSum(v || 0)]; };
      return { Mahsulotlar: wItems((x.items || x.order_items || []).map(i => ({ product_id: i.product_id, qty: i.qty }))), Naqd: m('cash'), "O'tkazma": m('transfer'), Click: m('click'), Izoh: x.note || undefined, 'Rasmsiz sababi': x.nophoto_reason || undefined, [KM]: kmSee('dlv', x, p) }; },
    fix: "Xato bo'lsa, ofisga ayting: rahbar tuzatadi." },
  dphoto: { t: 'Topshirish rasmi', tbl: 'visits', lists: ['visits'], quiet: true, part: 'Bu — topshirish rasmi; yetkazish hali yozilmagan. ', next: 'Topshirish rasmi yozilgan. Endi «Yetkazildi»ni yana bosing.', about: (v, w) => v.order_id === w.p.order_id, see: x => ({ Buyurtma: x.order_id }), at: v => v.at, fix: "Rasm boshqa buyurtmaga tegishli: oynani yopib, qaytadan oching." },
  visit: { t: 'Tashrif', tbl: 'visits', lists: ['visits'], txt: v => [cName(v.client_id), v.result].filter(Boolean).join(', '), see: x => ({ Natija: x.result || '', Izoh: x.note || '' }), at: v => v.at, fix: "Saqlangan tashrif o'zgartirilmaydi. Xato bo'lsa, ofisga ayting." },
  // what is done to an order that is there
  ocancel: { ...ordW, rpc: 'set_order_status_was', t: 'Buyurtmani bekor qilish', lists: ['orders', 'stock', 'debts', 'short', 'iss'], arg: (w, old) => ({ oid: w.id, st: 'cancelled', reason: w.p.reason, was: old?.status ?? null, ...(w.p.mol ? { mol: w.p.mol } : {}) }),   // (a base before 0037 is not told where the goods are)
    act: o => o.status === 'cancelled',
    says: (e, x, w) => x && w.old && x.status !== w.old.status ? `Buyurtma holati shu orada o'zgargan. Bazada — ${ST[x.status] || x.status}. Bekor qilinmadi: oynani yopib, qayta oching.` : '', see: (x, p) => ({ Sababi: (x.status ? x.cancel_reason : x.reason) || '', 'Mol qayerda': molSee(x, p) }), loose: ['Mol qayerda'] },
  oonway: { ...ordW, rpc: 'set_order_status_was', t: "«Yo'lda» deb belgilash", lists: ['orders', 'stock'], arg: (w, old) => ({ oid: w.id, st: 'onway', reason: null, was: old?.status ?? null }), act: o => o.status === 'onway' || o.status === 'delivered',
    says: (e, x, w) => x && w.old && x.status !== w.old.status ? `Buyurtma holati shu orada o'zgargan. Bazada — ${ST[x.status] || x.status}. «Yo'lda» deb belgilanmadi.` : '' },
  odel: { step: 1, gone: 1, t: "Buyurtmani o'chirish", tbl: 'orders', lists: ['orders', 'debts', 'stock'], of: [() => D.orders, orderTxt] },
  // a driver given to several orders (was: whose each of them was): the same thing sent again changes nothing
  oassign: { step: 1, free: 1, t: 'Dostavshikka biriktirish', rpc: 'assign_driver_was', arg: w => w.p, lists: ['orders'], says: (e, x, w) => { const l = w.given = givenOf(e, w.p); return l.length ? givenTxt(l, w.p) : ''; } },
});
buttons({
  ckOpen: () => ckOpen(),
  ckPick(id) { S.ck.cid = id; S.ck.path = null; S.ph.photo = null; S.ph.live = false; cam.close(); ckRender(); },
  ckSave: (id, b) => ckSave(b),
  // orders
  oNew: () => orderSheet(''),
  cOrder: id => orderSheet('', { client_id: id }),
  oOpen: id => orderSheet(id),
  oPick(id) {
    // pcid: the shop whose prices are on screen (set when the sheet opens, kept while no shop is chosen)
    const old = S.od.pcid || ''; S.od.client_id = id; if (id) S.od.pcid = id;
    S.od.pick = ''; $('#o_pick').innerHTML = pickHtml(); if (!id) { $('#o_cq')?.focus(); limShow(0); }
    const a = $('#p_amt'); if (a && id && !S.od.nd && !a.value && debtOf(id) > 0.5) a.value = fmi(debtOf(id));
    if (S.od.ret && !S.od.id) rtOrders(id);
    if (!id) return;
    // the new shop's price list: prices still at the old shop's price change, prices typed by hand stay
    for (const r of $$('.it', sbox)) { const pid = r.dataset.p, pi = $('.pr', r), bp = $('.bp', r); if (!pi) continue;
      if (Math.abs((amt0(pi.value) || 0) - priceOf(pid, old)) < 0.5) { const v = priceOf(pid, id); pi.value = fmi(v); if (v % 1 && (pi.readOnly || $('.lw', r))) pi.dataset.v = v; else delete pi.dataset.v; } if (bp) bp.textContent = fm(priceOf(pid, id)); }
    const dr = $('#o_dr'), c = M.clients.get(id); if (dr && !dr.value && c?.driver_id && staffBy('driver').some(s => s.id === c.driver_id)) { dr.value = c.driver_id; const st = $('#o_st'); if (st?.value === 'new') { st.value = 'confirmed'; st.dataset.auto = '1'; } }
    if ($('#o_tot')) recalc(); },
  qm(id, b) { const i = $('.q', b.closest('.it')); i.value = Math.max(0, num(i.value) - 1) || ''; recalc(); },
  qp(id, b) { const i = $('.q', b.closest('.it')); i.value = num(i.value) + 1; recalc(); },
  oSave: (id, b) => oSave(b),
  async oRange(id) { setRange(id); S.sel.clear(); await load('orders'); render(); },
  oFold() { S.f.o.open = !S.f.o.open; render(); },
  oSel(id) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); render(); },
  oSelAll() { const ids = ordersF().slice(0, 400).filter(o => ACTIVE.includes(o.status)).map(o => o.id), all = ids.every(i => S.sel.has(i)); ids.forEach(i => all ? S.sel.delete(i) : S.sel.add(i)); render(); },
  oSelClear() { S.sel.clear(); render(); },
  oAssign: (id, b) => busy(b, async () => { const dr = $('#bk_dr').value; if (!dr) return toast('Dostavshikni tanlang', 1);
    const w = { id: dr, c: dr, p: { ids: [...S.sel], drv: dr, was: Object.fromEntries(S.selDr) } };
    try { await write('oassign', w, async (id, n) => { S.sel.clear(); toast(`${n} ta buyurtma ${sName(dr)}ga biriktirildi`); await saved('orders'); render(); }); }
    catch (e) { if (w.given?.length) { w.given.forEach(o => S.sel.delete(o.id)); render(); const s = $('#bk_dr'); if (s) s.value = dr; } throw e; } }),   // those are ticked no more, the rest and the driver stay chosen: pressed again, they are given
  oDel: (id, b) => busy(b, async () => { const o = D.orders.find(x => x.id === id) || (S.od?.o?.id === id ? S.od.o : null);   // (sent before, the answer lost and the list read since: it is asked about all the same)
    if (!(await ask(`${o?.no || 'Bu'} buyurtma butunlay o'chirilsinmi? Buni qaytarib bo'lmaydi.`))) return; await write('odel', { id, c: o?.client_id, s: o?.total, ok: "O'chirildi" }); }),
  oCancel: id => cancelSheet(id),
  oCancelSave: (id, b) => { const r = [$('#cr').value, $('#crn').value.trim()].filter(Boolean).join(': '), o = S.was, m = $('#cr_mol')?.dataset.kind;
    if (m === '') return toast('Mol qayerda — tanlang: omborda yoki mashinada', 1);
    S.crMol = m === 'van' || m === 'shelf' && o.status === 'onway' ? m : '';
    return busy(b, () => write('ocancel', { id, c: o.client_id, s: o.total, p: { reason: r, mol: S.crMol || null }, old: o, ok: 'Buyurtma bekor qilindi' }, async () => { tmpOrder({ ...o, status: 'cancelled', cancel_reason: r }); closeSheet(); render(); await saved('orders', 'stock', 'debts', ...shortL()); render(); })); },
  molPick: (id, b) => { const s = b.closest('.seg'); s.dataset.kind = id; [...s.children].forEach(x => x.classList.toggle('on', x === b)); },
  oSee: (id, b) => busy(b, () => oShow(id)),
  oOnway: (id, b) => busy(b, async () => { const o = D.orders.find(x => x.id === id);
    await write('oonway', { id, c: o?.client_id, s: o?.total, old: SEEN.orders.find(x => x.id === id) }, async (x, row) => { tmpOrder({ ...o, status: row?.status || 'onway' }); render(); await saved('orders', 'stock'); render(); }); }),
  dTab(id) { S.f.d.tab = id; render(); },
  dOpen: id => deliverSheet(id),
  dAllCash() { S.dl.debt = false; const t = Math.round(recalc() * 100) / 100, k = Math.round(t * 100) % 100; $('#pc').value = fmi(Math.trunc(t)) + (k ? ',' + String(k).padStart(2, '0') : ''); for (const k of ['#pt', '#pk']) if ($(k)) $(k).value = ''; recalc(); },
  dAllDebt() { S.dl.debt = true; for (const k of ['#pc', '#pt', '#pk']) if ($(k)) $(k).value = ''; recalc(); },
  dSave: (id, b) => dSave(b),
  oMap: () => { S.f.o.map = !S.f.o.map; render(); },
});
loaders({
  // unfinished orders always; besides them, the period on screen (office), the chosen day (agent) or today's deliveries (driver)
  orders: async () => {
    const n0 = NET.n, days = `and(date.gte.${S.f.o.from},date.lte.${S.f.o.to})`, brought = `and(status.eq.delivered,delivered_at.gte."${dayRange(today())[0]}")`;   // brought today: the Panel's table, the driver's day
    // (one question for all of them; page after page needs an order in which no two are equal)
    const w = [`status.in.(${ACTIVE.join(',')})`, ...(S.role === 'supervisor' ? [days] : isBoss() ? [days, brought] : S.role === 'agent' ? [...new Set([S.f.a.date, today()])].map(d => `date.eq.${d}`) : [brought])];   // an agent: and today's — «Xarita» marks the shops of today's orders
    const l = await all(() => sb.from('orders').select('*, order_items(*)').or(w.join(',')).order('date').order('id')), on = o => ACTIVE.includes(o.status), m = new Map([...l.filter(on), ...l.filter(o => !on(o))].map(o => [o.id, o]));
    if (!newer('orders', n0)) return;
    // written on this phone after this reading began: it cannot know them yet; one that began later does
    for (const [id, t] of TMP) { if (t.n < n0) TMP.delete(id); else m.set(id, t.o); }
    D.orders = [...m.values()];
  },
});
typing({
  '#ck_q': t => { if (S.ck) { S.ck.q = t.value; ckList(); } },
  '#o_cq': t => { if (S.od) { S.od.pick = t.value; $('#o_clist').innerHTML = clistHtml(); } },
  '.it .q, .it .pr, .it .bq, #o_disc, #pc, #pt, #pk': t => { if (t.matches('.pr')) delete t.dataset.v; if (S.dl && t.matches('#pc, #pt, #pk')) S.dl.debt = false; $('#pl_tot') ? planTot() : recalc(); },   // the rows of an order, a return, a receipt and of the plan are one editor
  '#o_q': t => { S.f.o.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#o_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); },
});
changing({
  '#o_from, #o_to': async t => { if (t.value) { S.f.o[t.id.slice(2)] = t.value; S.f.o.r = ''; await load('orders'); render(); } },
  '#o_fst, #o_fag, #o_fdr': t => { S.f.o[t.id.slice(3)] = t.value; render(); },
  '#a_date': async t => { if (t.value) { S.f.a.date = t.value; await load('orders'); render(); } },
  '#d_np': t => { const x = $('#d_npo'); if (x) { x.hidden = t.value !== 'Boshqa'; if (!x.hidden) x.focus(); } },
  // a driver picked for a «Yangi» order confirms it; cleared again (before «Saqlash»), it is «Yangi» again
  '#o_dr': t => { if ($('#o_st')) { const st = $('#o_st'); if (t.value && st.value === 'new') { st.value = 'confirmed'; st.dataset.auto = '1'; } else if (!t.value && st.dataset.auto && st.value === 'confirmed') { st.value = 'new'; delete st.dataset.auto; } } kamShow(); },
  '.oc': t => { const r = t.closest('.it'); if (r) r.dataset.opt = t.checked ? '1' : '0'; recalc(); },
  '.o_pf, #o_date, #o_st': () => recalc(),
  '#o_bm': t => { $('.items', sbox)?.classList.toggle('bm', t.checked); recalc(); },
  '#ck_res': t => { if (S.ck) S.ck.res = t.value; },
  '#ck_note': t => { if (S.ck) S.ck.note = t.value; },
});
moneyFields('#pc, #pt, #pk');

export { vBadge, visitRow, ckOpen, ST, ACTIVE, badge, pShort, itemsOf, telA, navLinks, setRange, pickHtml, itemsHtml, readItems, recalc, orderSheet, segOf, roomOf, roomTxt, limNote, limFresh };
