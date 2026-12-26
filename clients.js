import { $, $$, esc, fm, fmi, amt, sum, lastOf, today, tkDay, dFull, hm, tm, opts, RST, DAYS, DAYN, isoDay, daysTxt, PM, shiftMonth, S, D, HAS, M, VIEWS, buttons, writes, loaders, typing, changing } from './base.js';
import { sb, forFile, sbox, isBoss, sName, cName, isMine, cAddr, cDays, terrNames, ptOf, hasLL, parseLoc, ymap, errText, noTbl, q, all, newId, write, wPick, wCell, wCells, wasIn, noDup, wWho, toast, ask, openSheet, closeSheet, shHead, busy, geoErr, geo, cam, stamp, toBlob, fillPhotos, lmap, debtOf, staffBy, fmq, fileSheet, NET, newer, load, readIn, freshen, saved, ready, render, SEEN } from './core.js';
import { ST, telA, roomOf, roomTxt } from './orders.js';
import { llOf, ynav } from './routes.js';
import { eqOfShop } from './equip.js';
import { archLine } from './staff.js';
import { dfSum } from './cash.js';
import { NPK } from './reports.js';
import { myShop } from './settings.js';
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
  // a shop that is saved already gets the photo at once (no other photo is taken meanwhile). Its answer lost, the next one of this side first asks about
  // it: it is another picture, and is never taken for the one sent before
  st.saving = true; shpRender(); let ok = false; if (S.wr) delete S.wr['shot' + s];
  try {
    const p = { client_id: st.cid, side: s, path: null };
    await write('shot' + s, { c: st.cid, p, prep: async (id, k) => {
      const path = shpPath(st.cid), up = await k.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw new Error('Rasm yuklanmadi: ' + errText(up.error)); p.path = path;
    } }, (id, row) => { ok = true; toast('Rasm saqlandi'); if (S.shp === st && Array.isArray(st.list) && !st.list.some(x => x.id === id)) st.list = [...st.list, { ...p, ...row, id }]; });
  } finally { st.saving = false; if (S.shp === st) await shpLoad(st.cid, ok); }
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
  const shots = [...st.add.out.map(x => ['out', x]), ...st.add.in.map(x => ['in', x])], list = () => shots.map(([side, x]) => ({ side, path: x.path }));
  const w = { p: { ...row, photos: list() }, prep: async (cid, k) => {
    for (const [, x] of shots) {
      if (x.path && x.cid === cid) continue;   // sent before the connection broke, for this very shop: the base takes a photo only for the shop its file is named after
      const path = shpPath(cid), up = await k.storage.from('photos').upload(path, x.blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw new Error('Rasm yuklanmadi: ' + errText(up.error));
      x.path = path; x.cid = cid;
    }
    w.p.photos = list();
  } };
  try {
    await write('shopnew', w, async () => { closeSheet(); toast("Saqlandi. Ofis do'konni tekshirib tasdiqlaydi; buyurtma yozaverishingiz mumkin"); await saved('clients'); render(); });
  } finally { if (S.shp === st) { st.saving = false; shpRender(); } }
}

/* clients */
const CF = { c_dist: 'dist', c_cat: 'cat', c_ag: 'ag', c_day: 'day', c_st: 'st', c_fl: 'loc' }; // filter selects → S.f.c keys
// the shops on screen: search, territory, category, agent (or a Sales Doctor agent not yet given to anyone), visit day, location, active
const newShops = () => D.clients.filter(c => c.approved === false && c.active !== false);
// two cards of one shop: everything of the second goes to the first (rahbar)
function mergeSheet(id) {
  const c = M.clients.get(id); if (!c) return; if (!ready(() => mergeSheet(id), ['debts'])) return;   // (the question names the debt that goes over, and there is no way back)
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
  if (!ready(() => chainSheet(id), [], [], null, ['chains', 'debts'])) return;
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
const LIM0 = "0 — bu do'konga buyurtmani faqat ofis yozadi, sababi bilan. Do'kon oldindan to'lagan bo'lsa, agent ham yozadi — avansi yetguncha.";
const chName = c => (c?.chain_id && M.chains.get(c.chain_id)?.name) || '';
const cCard = (c, vis, ord) => { const dv = debtOf(c.id), days = cDays(c, S.role === 'agent' ? S.me.id : null), cat = S.role === 'driver' ? '' : M.cats.get(c.category_id)?.name;
  return `<button class="card${c.active === false ? ' stale' : ''}" data-a="cEdit" data-id="${esc(c.id)}"><div class="t"><b>${esc(c.name)}</b><span>${c.active === false && !c.merged_into ? '<span class="bdg bad">Arxivda</span> ' : ''}${c.ctype ? `<span class="tag">${esc(c.ctype)}</span> ` : ''}${vis.has(c.id) ? '<span class="bdg ok">Borildi</span> ' : ''}${ord.has(c.id) ? '<span class="bdg ok">Buyurtma</span> ' : ''}${c.kind === 'active' ? '<span class="tag">Yetkazish</span> ' : c.kind === 'fixed' ? '<span class="tag">Doimiy</span> ' : ''}${hasLL(c) ? '' : '<span class="bdg warn">Joylashuvsiz</span>'}${c.approved === false ? ' <span class="bdg warn">Tasdiqlanmagan</span>' : ''}${c.merged_into ? ' <span class="bdg">Birlashtirilgan</span>' : ''}</span></div>
    ${c.firm ? `<div class="m">${esc(c.firm)}</div>` : ''}<div class="m">${esc(cAddr(c) || '—')}</div>
    <div class="m">${esc([cat, chName(c) && 'Tarmoq: ' + chName(c), c.contact, c.phone].filter(Boolean).join(' · '))}${isBoss() ? (c.agent_id ? ' · Agent: ' + esc(sName(c.agent_id)) : c.sd_agent ? ' · SD: ' + esc(c.sd_agent) : '') : ''}${days.length ? ' · Kunlar: ' + daysTxt(days) : ''}</div>
    ${isBoss() && c.active === false ? `<div class="m">${c.merged_into ? `Birlashtirilgan: «${esc(cName(c.merged_into))}»` : esc(archLine(c.id))}</div>` : ''}
    ${dv > 0.5 ? `<div class="s"><small class="red">Qarz: ${fm(dv)} so'm${c.debt_limit != null ? ` · limit ${fm(c.debt_limit)}` : ''}</small></div>` : ''}</button>`; };
VIEWS.mijoz = {
  need: () => `debts orders ref visits chains${isBoss() && /^(off|all)$/.test(S.f.c.st) ? ' alog' : ''}`,   // (alog: when and why a shop went to the archive)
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

/* a shop's history (0028 shop_history), as Sales Doctor's client profile: its orders with their lines, what it takes,
   by month, payments and returns. For the office and the shop's own agent (the server refuses anyone else, and gives
   no purchase cost). S.hs = { cid, per (months), tab, data (null while loading), err, key } */
const HS_PER = [['3', '3 oy'], ['6', '6 oy'], ['12', '1 yil'], ['36', '3 yil']];
const HS_TAB = [['o', 'Buyurtmalar'], ['a', 'Assortiment'], ['m', 'Oylar'], ['p', "To'lovlar"]];
const hsPer = per => [shiftMonth(today().slice(0, 7), 1 - +per) + '-01', today()];
function histSheet(cid) {
  if (!ready(() => histSheet(cid), [], [], null, ['debts'])) return;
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
    gap: ds.length > 1 ? Math.round((Date.parse(lastOf(ds)) - Date.parse(ds[0])) / 864e5 / (ds.length - 1)) : null };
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
  if (!ready(() => drvCard(id), [], [], null, ['debts'])) return;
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
  if (isBoss() ? !ready(() => clientSheet(id), ['ref', 'chains', 'opt'], [], null, id ? ['debts', 'eq', 'shoptg', 'alog'] : []) : !ready(() => clientSheet(id), [], id ? [] : ['ref'], null, ['ref', 'debts', 'opt', 'eq', 'chains', 'shoptg'])) return;
  const c = id ? M.clients.get(id) : { name: '', agent_id: S.role === 'agent' ? S.me.id : '', visit_days: [], visit_days2: [], req: {} }, boss = isBoss(), locked = !boss && id && (hasLL(c) || !myShop(c));
  const agents = D.staff.filter(s => s.role === 'agent' && (s.active || s.id === c.agent_id || s.id === c.agent2_id)), drivers = D.staff.filter(s => s.role === 'driver' && (s.active || s.id === c.driver_id));
  const rq = c.req || {}, rf = (k, t, v = rq[k]) => `<label class="fld"><span>${t}</span><input id="c_r_${k}" value="${esc(v || '')}"></label>`;
  const dayBox = (cls, sel) => `<div class="days">${DAYS.map((d, i) => `<label class="chk"><input type="checkbox" class="${cls}" value="${i + 1}"${(sel || []).map(Number).includes(i + 1) ? ' checked' : ''}> ${d}</label>`).join('')}</div>`;
  const myDays = id && !boss ? cDays(c, S.me.id) : [];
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
      <div class="row2"><label class="fld"><span>Qarz limiti, so'm (bo'sh — limitsiz)</span><input id="c_lim" inputmode="numeric" value="${c.debt_limit != null ? fmi(c.debt_limit) : ''}"><small class="mut">${LIM0}${id && roomOf(id) != null ? ` ${roomTxt(roomOf(id))}.` : ''}</small></label></div>`
      : `${myDays.length ? `<p class="mut" style="margin:0">Tashrif kunlarim: <b>${daysTxt(myDays)}</b></p>` : ''}${ptOf(c) ? `<p class="mut" style="margin:0">Narx turi: ${esc(ptOf(c).name)}</p>` : ''}${c.debt_limit != null ? `<p class="mut" style="margin:0">Qarz limiti: ${fm(c.debt_limit)} so'm${roomOf(id) != null ? `; ${roomTxt(roomOf(id)).toLowerCase()}` : ''}</p>` : ''}`}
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
    ${id && S.role === 'rahbar' && HAS.fix !== false && !c.merged_into ? `<p style="margin:0"><b class="${debtOf(id) > 0.5 ? 'red' : ''}">Qarzi: ${fm(debtOf(id))} so'm</b> <button class="btn sm" data-a="dfNew" data-id="c|${esc(id)}">Qarzni tuzatish</button></p>`
      : id && debtOf(id) > 0.5 ? `<p class="red" style="margin:0"><b>Qarzi: ${fm(debtOf(id))} so'm</b></p>` : ''}
    ${id && c.approved === false ? `<p class="note" style="margin:0">Agent qo'shgan yangi do'kon: ofis hali tasdiqlamagan.${boss ? ` Ma'lumotini tekshirib «Tasdiqlash»ni bosing; takror bo'lsa, asl kartasida «Birlashtirish» bilan qo'shing. <button class="btn sm" data-a="cApprove" data-id="${esc(id)}">Tasdiqlash</button>` : ''}</p>` : ''}
    ${id && c.active === false && !c.merged_into ? `<p class="note" style="margin:0"><b>Arxivda:</b> ${boss ? esc(archLine(id)) : "buyurtma olinmaydi; kerak bo'lsa, ofisga ayting"}</p>` : ''}
    ${id && c.merged_into ? `<p class="note" style="margin:0">Bu karta «${esc(cName(c.merged_into))}» bilan birlashtirilgan: hamma yozuvlari o'sha yerda.</p>` : ''}
    ${id && HAS.eq ? eqOfShop(id, boss && !c.merged_into) : ''}
    ${id && S.role === 'rahbar' && HAS.eq && !c.merged_into && c.active !== false ? `<p class="mut" style="margin:0;font-size:13px">Shu do'konning ikkinchi (takror) kartasi bormi? <button class="btn sm" data-a="cMerge" data-id="${esc(id)}">Birlashtirish</button></p>` : ''}</div>
    <div class="sh-f">${id && boss && !c.merged_into ? (c.active === false ? `<button class="btn" data-a="cBack" data-id="${esc(id)}">Arxivdan qaytarish</button>` : `<button class="btn danger" data-a="cArch" data-id="${esc(id)}">Arxivga olish</button>`) : ''}<span class="tot"></span>${id && boss ? `<button class="btn" data-a="kPay" data-id="${esc(id)}">To'lov qabul qilish</button>` : ''}${id && myShop(c) ? `${c.active !== false ? `<button class="btn" data-a="cOrder" data-id="${esc(id)}">Buyurtma yozish</button>` : ''}${boss ? `<button class="btn" data-a="cRet" data-id="${esc(id)}">Qaytarish</button>` : ''}<button class="btn" data-a="cAct" data-id="${esc(id)}">Solishtirma</button><button class="btn" data-a="cHist" data-id="${esc(id)}">Tarixi</button>` : ''}${id && boss && HAS.task ? `<button class="btn" data-a="tFor" data-id="${esc(id)}">Vazifa berish</button>` : ''}${id && HAS.shop && myShop(c) ? `<button class="btn" data-a="cTg" data-id="${esc(id)}">Telegram${D.shopTg.get(id)?.length ? ` (${D.shopTg.get(id).length})` : ''}</button>` : ''}${S.role === 'supervisor' || (ro && locked) ? '<button class="btn" data-a="close">Yopish</button>' : `<button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cSave" data-id="${esc(id || '')}">Saqlash</button>`}</div>`);
  if (ro) $$('input, select', sbox).forEach(x => { if (x.id !== 'c_loc' || locked) x.disabled = true; });
  S.was = id ? c : null;   // its version goes with what is saved: changed since on another phone, it is not written over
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
        let r = {}; if (!(await write('sdimp', { id: 'xlsx', p: { rows: rows.slice(i, i + 250) }, part: i ? `${fm(i)} ta do'kon yuklandi, qolgani noma'lum. ` : '' }, (id, x) => { r = x || {}; }))) return;
        for (const k in res) res[k] += +r[k] || 0;
      }
      ok = true;
    } finally { btn.textContent = t; if (!ok) await load('clients', 'ref', 'debts').catch(() => { }); }   // a part went in: shown, and the error is said
    closeSheet(); toast(`Tayyor: ${fm(res.added)} ta yangi do'kon, ${fm(res.updated)} ta yangilandi${res.skipped ? `, ${res.skipped} ta o'tkazildi` : ''}`);
    await saved('clients', 'ref', 'debts'); render();
  });
}
// one change for every shop on screen (one of them is not as the page shows it any more: the page first)
const BULK = 'agent_id agent2_id driver_id district category_id price_type_id debt_limit visit_days';
function bulkSheet() {
  if (!ready(bulkSheet, ['ref'], ['chains'])) return;
  const l = clientsF(), ids = l.map(c => c.id), K = '__', on = new Map(SEEN.clients.map(c => [c.id, c])), see = c => JSON.stringify(wPick(c, BULK));
  if (l.some(c => see(on.get(c.id)) !== see(c))) { render(); return toast("Do'konlar shu orada o'zgargan: ro'yxat yangilandi. Ko'rib chiqib, yana bosing.", 1, 9e3); }
  const sel = (id, list, none) => `<select id="${id}">${opts([[K, "— o'zgartirilmasin —"], ...(none ? [['', none]] : []), ...list], K)}</select>`;
  S.bulk = ids;
  openSheet(`${shHead(`${fm(ids.length)} ta do'konni o'zgartirish`)}<div class="sh-b"><p class="mut" style="margin:0">Faqat tanlagan maydonlaringiz o'zgaradi; «o'zgartirilmasin»lar avvalgicha qoladi.</p>
    <div class="row2"><label class="fld"><span>Agent</span>${sel('b_ag', staffBy('agent').map(s => [s.id, s.name]), 'Agentsiz')}</label><label class="fld"><span>Ikkinchi agent</span>${sel('b_ag2', staffBy('agent').map(s => [s.id, s.name]), "Yo'q")}</label></div>
    <div class="row2"><label class="fld"><span>Doimiy dostavshik</span>${sel('b_dr', staffBy('driver').map(s => [s.id, s.name]), "Yo'q")}</label><label class="fld"><span>Hudud</span>${sel('b_ds', terrNames().map(n => [n, n]))}</label></div>
    <div class="row2"><label class="fld"><span>Toifa</span>${sel('b_cat', D.cats.filter(x => x.active).map(x => [x.id, x.name]), 'Toifasiz')}</label><label class="fld"><span>Narx turi</span>${sel('b_pt', D.ptypes.filter(x => x.active).map(x => [x.id, x.name]), 'Asosiy narx')}</label></div>
    <div class="row2"><div class="fld"><span><label class="chk" style="min-height:0"><input type="checkbox" id="b_limx"> Qarz limitini o'zgartirish</label></span><input id="b_lim" inputmode="numeric" placeholder="bo'sh — limitsiz"><small class="mut">${LIM0}</small></div></div>
    <div class="fld"><span><label class="chk" style="min-height:0"><input type="checkbox" id="b_dx"> Agentning tashrif kunlarini o'zgartirish</label></span><div class="days">${DAYS.map((d, i) => `<label class="chk"><input type="checkbox" class="b_d" value="${i + 1}"> ${d}</label>`).join('')}</div></div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="cBulkGo">Qo'llash</button></div>`); S.was = new Map(l.map(c => [c.id, c]));
}
async function bulkGo(btn) {
  const K = '__', p = {}, set = (k, id) => { const v = $('#' + id).value; if (v !== K) p[k] = v; };
  set('agent_id', 'b_ag'); set('agent2_id', 'b_ag2'); set('driver_id', 'b_dr'); set('district', 'b_ds'); set('category_id', 'b_cat'); set('price_type_id', 'b_pt');
  if ($('#b_limx').checked) { const s = $('#b_lim').value.trim(); p.debt_limit = s ? amt(s) : null; if (p.debt_limit != null && !(p.debt_limit >= 0)) return toast("Qarz limitini raqam bilan yozing, masalan 2 000 000", 1); }
  if ($('#b_dx').checked) p.visit_days = $$('.b_d', sbox).filter(x => x.checked).map(x => +x.value);
  if (!Object.keys(p).length) return toast("Hech narsa tanlanmadi", 1);
  if (!(await ask(`${fm(S.bulk.length)} ta do'kon o'zgartirilsinmi?`))) return;
  await busy(btn, () => write('bulk', { id: 'all', p: { ids: S.bulk, patch: { ...p, was: Object.fromEntries(S.bulk.map(id => [id, wPick(S.was.get(id), Object.keys(p).join(' '))])) } } }, async (id, n) => { closeSheet(); toast(`${fm(n)} ta do'kon o'zgartirildi`); await saved('clients', 'ref');
    if (S.f.c.ag.startsWith('sd')) S.f.c.ag = ''; // those shops now have an agent: back to all shops
    render(); }));
}
// the shops on screen as an Excel list
async function clientsXls(btn) {
  await busy(btn, async () => {
    const { xlsx } = await import('./xlsx.js'); await forFile('clients', 'debts', 'ref', 'chains', 'alog', 'staff');
    const l = clientsF(), rows = [['Nomi', 'Firma', 'Toifa', 'Sinfi', 'Hudud', 'Manzil', 'Oriyentir', 'Telefon', "Mas'ul shaxs", 'Agent', 'Ikkinchi agent', 'Tashrif kunlari', 'Dostavshik', 'Narx turi', "Qarz limiti", "Qarz, so'm", 'Kenglik', 'Uzunlik', 'INN', 'Holat', 'Sales Doctor ID', 'Ikkinchi telefon', 'Savdo turi', 'Arxiv sababi', 'Tarmoq'],
      ...l.map(c => [c.name, c.firm || '', M.cats.get(c.category_id)?.name || '', c.ctype || '', c.district || '', c.address || '', c.landmark || '', c.phone || '', c.contact || '',
        c.agent_id ? sName(c.agent_id) : c.sd_agent ? 'SD: ' + c.sd_agent : '', c.agent2_id ? sName(c.agent2_id) : '', daysTxt(cDays(c)), c.driver_id ? sName(c.driver_id) : '', ptOf(c)?.name || '',
        c.debt_limit != null ? Math.round(+c.debt_limit) : '', Math.round(debtOf(c.id)), hasLL(c) ? +c.lat : '', hasLL(c) ? +c.lng : '', c.inn || '', c.active === false ? 'Arxivda' : 'Faol', c.ext_id || '', c.phone2 || '', { ulgurji: 'Ulgurji', nuqta: 'Nuqta' }[c.trade_kind] || '', c.active === false ? (c.merged_into ? 'Birlashtirilgan' : archLine(c.id)) : '', chName(c)])];
    fileSheet(await xlsx([{ name: 'Mijozlar', rows }]), `Mijozlar_${today()}.xlsx`);
  });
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
  const cid = btn.dataset.id, l = [];
  for (const i of $$('.coi', sbox)) { if (i.value.trim() === i.defaultValue.trim()) continue;   // only what was changed here
    const pid = i.dataset.p, was = wasIn(i, D.copt.get(cid + '|' + pid)), s = i.value.trim(), v = s ? amt(s) : null;
    if (s && (!(v > 0) || v % 1)) { i.focus(); return toast(`Chegarani butun son bilan yozing: «${s}» noto'g'ri`, 1); } if ((v == null) !== (was == null) || v != null && Math.abs(was - v) > 0.001) l.push({ pid, was, now: v, i, s: i.value }); }
  if (!l.length) return toast("O'zgarish yo'q");
  await busy(btn, async written => {
    // each written one is at once the known one; what another person has written meanwhile stays, is shown, and the next press goes over it
    const no = []; if (!(await write('shopopt', { id: cid, c: cid, p: l.map(({ pid, was, now }) => ({ pid, was, now })) }, (id, r) => { l.forEach((x, n) => { const v = r[n].ok ? x.now : r[n].row ? +r[n].row.min_qty : null, k = cid + '|' + x.pid;
      if (v == null) D.copt.delete(k); else D.copt.set(k, v); x.i.defaultValue = r[n].ok ? x.s : v == null ? '' : fmi(v); if (!r[n].ok) no.push(`${M.products.get(x.pid)?.name || ''} — ${v == null ? "yo'q" : fm(v)}`); }); }))) return;
    if (no.length) toast(`Optom chegarasi shu orada o'zgargan. Bazada: ${no.join('; ')}. Siz yozganingiz saqlanmadi: uning ustidan yozish uchun yana bosing.`, 1, 12e3); else toast(`Optom chegaralari saqlandi (${l.length} ta o'zgarish)`);
    written(); await saved('opt');   // written: the window may be closed while the list is read
  });
}
// the office is told of new shops an agent added (they wait for approval)
const newAlert = () => isBoss() && HAS.eq && newShops().length ? `<a class="iss-al iss-explained" href="#mijoz" data-a="cNewOnes"><b>Yangi do'konlar: ${newShops().length} ta</b> · agentlar qo'shgan, ofis tasdiqlashini kutmoqda</a>` : '';

/* a shop's reconciliation act: its debt at the start, what it took, paid and gave back, its debt at the end */
const ACT_K = { order: 'Yetkazildi', return: 'Qaytarildi', payment: "To'lov", receipt: 'Mol olindi (kirim)', rback: 'Yetkazib beruvchiga qaytarildi', rfix: 'Kirim tuzatildi', spay: "To'lov", fix: 'Qarz tuzatildi' };
// the act's columns and closing words: a shop owes us, we owe a supplier
const actCols = a => a.sup ? ["Mol olindi (qarzimiz +)", "To'landi, qaytarildi (qarzimiz −)"] : ['Berildi (qarz +)', "To'landi, qaytdi (qarz −)"];
const actDoc = r => `${ACT_K[r.kind] || r.kind}${r.no ? ' ' + r.no : ''}${r.kind === 'payment' ? ` (${PM[r.note] || r.note || ''})` : r.note ? ` (${r.note})` : ''}`;
// the running balance after each line
const actLines = a => { let b = +a.opening; return a.rows.map(r => ({ ...r, bal: (b += +r.debit - +r.credit) })); };
function actSheet(cid, sup = false, p1 = '', p2 = '') {
  if (!ready(() => actSheet(cid, sup, p1, p2), [], [], null, sup ? ['sup'] : [])) return;
  const c = sup ? D.sups.find(x => x.id === cid) : M.clients.get(cid); if (!c) return; S.act = null; S.actSup = sup;
  openSheet(`${shHead('Solishtirma dalolatnoma')}<div class="sh-b"><p style="margin:0"><b>${esc(c.name)}</b>${c.firm ? ` · ${esc(c.firm)}` : ''}</p>
    <div class="row2"><label class="fld"><span>Davr boshi</span><input type="date" id="act_1" value="${p1 || shiftMonth(today().slice(0, 7), -2) + '-01'}"></label><label class="fld"><span>Davr oxiri</span><input type="date" id="act_2" value="${p2 || today()}"></label></div>
    <div><button class="btn" data-a="actShow" data-id="${esc(cid)}">Ko'rsatish</button></div>${sup ? '<p class="mut" style="margin:0;font-size:13px">Yetkazib beruvchi bilan: olingan mol (kirimlar summasi), unga qaytarilgani va to\'lovlar.</p>' : ''}
    <div id="act_box"></div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button><button class="btn" data-a="actPrint" disabled>Chop etish</button><button class="btn pri" data-a="actXls" disabled>Excel</button></div>`);
  actShow(cid);
}
async function actShow(cid, btn) {
  const d1 = $('#act_1').value, d2 = $('#act_2').value; if (!d1 || !d2) return toast('Davrni tanlang', 1);
  S.act = null; for (const b of $$('#sheet [data-a="actPrint"], #sheet [data-a="actXls"]')) b.disabled = true;   // (until it has come there is nothing to print or to send: the one before is of another period)
  await busy(btn, async () => {
    // a reply for another shop or period (an earlier request) is not shown
    const key = [cid, d1, d2].join('|'); S.actKey = key;
    const a = S.actSup ? { ...(await q(sb.rpc('supplier_act', { sid: cid, d1, d2 }))), sup: true } : await q(sb.rpc('client_act', { cid, d1, d2 })); if (!$('#act_box') || S.actKey !== key) return; S.act = a;
    const [cd, cc] = actCols(a);
    $('#act_box').innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">${cd}</th><th class="n">${cc}</th><th class="n">Qoldiq</th></tr></thead><tbody>
      <tr><td>${dFull(a.d1)}</td><td><b>Davr boshidagi qarz</b></td><td></td><td></td><td class="n"><b>${dfSum(a.opening)}</b></td></tr>
      ${actLines(a).map(r => `<tr><td>${dFull(r.date)}</td><td>${esc(actDoc(r))}</td><td class="n">${+r.debit ? dfSum(r.debit) : ''}</td><td class="n">${+r.credit ? dfSum(r.credit) : ''}</td><td class="n">${dfSum(r.bal)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>Davr oxiridagi qarz</td><td class="n">${dfSum(a.debit)}</td><td class="n">${dfSum(a.credit)}</td><td class="n"><b class="${+a.closing > 0.004 ? 'red' : ''}">${dfSum(a.closing)}</b></td></tr></tfoot></table></div>
      ${+a.closing < -0.004 ? `<p class="mut">Manfiy qoldiq: ${a.sup ? 'yetkazib beruvchiga oldindan to\'langan' : "do'kon oldindan to'lagan"}, ${dfSum(-a.closing)} so'm.</p>` : ''}${a.rows.length ? '' : '<p class="mut">Bu davrda yozuv yo\'q.</p>'}`;
    for (const b of $$('#sheet [data-a="actPrint"], #sheet [data-a="actXls"]')) b.disabled = false;
  });
}
// printed on its own page (the browser's print window: paper or PDF), with places to sign for both sides
function actPrint() {
  const a = S.act; if (!a) return;
  const co = D.settings.company || 'Yetkazib beruvchi', who = a.name + (a.firm ? ` (${a.firm})` : '');
  const end = a.sup ? (+a.closing > 0.004 ? `${esc(co)}ning ${esc(who)} oldidagi qarzi: <b>${dfSum(a.closing)} so'm</b>` : +a.closing < -0.004 ? `${esc(who)}ga oldindan to'langan: <b>${dfSum(-a.closing)} so'm</b>` : "o'zaro qarz yo'q")
    : +a.closing > 0.004 ? `${esc(who)} qarzi: <b>${dfSum(a.closing)} so'm</b>` : +a.closing < -0.004 ? `${esc(who)} oldindan to'lagan: <b>${dfSum(-a.closing)} so'm</b>` : "o'zaro qarz yo'q";
  const [cd, cc] = actCols(a);
  const html = `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>Solishtirma: ${esc(a.name)}</title><style>
    body{font:13px/1.45 Arial,sans-serif;margin:28px;color:#000}h1{font-size:17px;margin:0 0 6px}table{border-collapse:collapse;width:100%;margin:14px 0}
    th,td{border:1px solid #888;padding:4px 7px;text-align:left;vertical-align:top}th{background:#eee}.n{text-align:right;white-space:nowrap}tfoot td,.b{font-weight:bold}
    .sig{display:flex;justify-content:space-between;gap:40px;margin-top:44px}.sig div{flex:1}.ln{border-bottom:1px solid #000;height:34px}</style></head><body>
    <h1>Hisob-kitoblarni solishtirish dalolatnomasi</h1>
    <div>Davr: ${dFull(a.d1)} – ${dFull(a.d2)}</div><div>${esc(co)} va ${esc(who)}${a.inn ? `, INN ${esc(a.inn)}` : ''}</div>
    <table><thead><tr><th>Sana</th><th>Hujjat</th><th class="n">${cd}, so'm</th><th class="n">${cc}, so'm</th><th class="n">Qoldiq, so'm</th></tr></thead><tbody>
    <tr class="b"><td>${dFull(a.d1)}</td><td>Davr boshidagi qarz</td><td></td><td></td><td class="n">${dfSum(a.opening)}</td></tr>
    ${actLines(a).map(r => `<tr><td>${dFull(r.date)}</td><td>${esc(actDoc(r))}</td><td class="n">${+r.debit ? dfSum(r.debit) : ''}</td><td class="n">${+r.credit ? dfSum(r.credit) : ''}</td><td class="n">${dfSum(r.bal)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>${dFull(a.d2)}</td><td>Davr oxiridagi qarz</td><td class="n">${dfSum(a.debit)}</td><td class="n">${dfSum(a.credit)}</td><td class="n">${dfSum(a.closing)}</td></tr></tfoot></table>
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

// the database has no driver's list yet (before stage 17, or after its way back): q() turns that into «bazani yangilash»
const DSHOP_OLD = /driver_shops|PGRST202|does not exist|schema cache|bazani yangilash/i;

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
// everything typed in the card, the same from what was sent and from the shop (what is not on this screen is not compared)
const SEEC = { name: 'Nomi', firm: 'Firma', contact: "Mas'ul", phone: 'Telefon', phone2: '2-telefon', district: 'Hudud', address: 'Manzil', landmark: 'Oriyentir', ctype: 'Turi', trade_kind: 'Savdo turi', inn: 'INN', note: 'Izoh', category_id: 'Toifa', price_type_id: 'Narx turi', chain_id: 'Tarmoq', debt_limit: 'Qarz limiti' };
const seeC = x => { const o = {}, set = k => k in x, pt = v => v == null ? '' : (+v).toFixed(6);
  for (const k in SEEC) if (set(k)) o[SEEC[k]] = /_id$/.test(k) ? [x[k] || '', x[k] ? 'tanlangan' : "yo'q"] : k === 'debt_limit' ? [x[k] == null ? '' : +x[k], x[k] == null ? '' : fm(x[k])] : String(x[k] ?? '').trim();
  if (set('lat')) o.Joylashuv = x.lat == null ? '' : `${pt(x.lat)}, ${pt(x.lng)}`; if (set('req')) o.Rekvizitlar = [JSON.stringify(Object.entries(x.req || {}).sort()), Object.values(x.req || {}).join(', ')];
  for (const [k, n] of [['agent_id', 'Agent'], ['agent2_id', '2-agent'], ['driver_id', 'Dostavshik']]) if (set(k)) o[n] = wWho(x[k]);
  for (const [k, n] of [['visit_days', 'Kunlari'], ['visit_days2', '2-agent kunlari']]) if (set(k)) o[n] = [(x[k] || []).map(Number).sort().join(), daysTxt((x[k] || []).map(Number))];
  const ph = x.photos || x.shop_photos; if (ph) o.Rasmlar = `${ph.filter(p => p.side === 'out').length} + ${ph.filter(p => p.side === 'in').length}`; return o; };
const shotW = { tbl: 'shop_photos', lists: [], one: 1, see: x => ({ Tomon: x.side }), fix: "Noto'g'ri rasmni o'chirib, qaytadan oling." };
const shopW = { t: "Yangi do'kon", tbl: 'clients', lists: ['clients'], txt: c => c.name, see: seeC };
writes({
  shop: { ...shopW, open: id => clientSheet(id) },
  shopnew: { ...shopW, rpc: 'shop_new', sel: '*, shop_photos(*)', arg: (w, id) => ({ p: { ...w.p, id } }),
    // a shop the office has given to another agent is not shown to the one who wrote it, and nothing else tells of it: both are said.
    // Pressed again the server itself knows the number
    far: async () => ({ hid: 'new' }), again: true, fix: "Kartani ofis tuzatadi: ofisga ayting." },
  // the card changed: only what was changed in it, with the version of the card this person saw (the base refuses an older one)
  card: { step: 1, t: "Do'kon kartasi", tbl: 'clients', lists: ['clients'], txt: c => c.name, see: seeC, row: (w, old) => ({ ...w.p, updated_at: old?.updated_at ?? null }), cond: [], open: id => clientSheet(id) },
  approve: { step: 1, t: "Do'konni tasdiqlash", tbl: 'clients', rpc: 'client_approve', arg: w => ({ cid: w.id }), lists: ['clients'], act: c => c.approved !== false, at: c => c.approved_at, who: c => c.approved_by },
  merge: { step: 1, t: "Do'konlarni birlashtirish", tbl: 'clients', rpc: 'client_merge', arg: w => ({ keep: w.p.keep, dup: w.id }), lists: ['clients', 'debts', 'orders', 'rets', 'rreq', 'pays', 'visits', 'routes'], act: c => !!c.merged_into, see: x => ({ "Qo'shilgan karta": [x.keep || x.merged_into || '', cName(x.keep || x.merged_into)] }) },
  // sent again they do no harm: the same patch over the same shops (was: what each of them had when the window was opened), a list where a shop is known by
  // its number of Sales Doctor, a shop's own thresholds (each written only over the one that was seen)
  bulk: { step: 1, free: 1, t: "Do'konlarni o'zgartirish", rpc: 'clients_bulk', arg: w => w.p, lists: ['clients', 'ref'] },
  sdimp: { step: 1, free: 1, t: "Do'konlarni yuklash", rpc: 'import_clients', arg: w => w.p, lists: ['clients', 'ref', 'debts'] },
  shopopt: { step: 1, free: 1, t: 'Optom chegaralari', ops: ['insert client_opt', 'update client_opt', 'delete client_opt'], lists: ['opt'],
    send: (k, w) => wCells(w.p.map(x => wCell(k, 'client_opt', { client_id: w.id, product_id: x.pid }, x.was == null ? null : { min_qty: x.was }, x.now == null ? null : { min_qty: x.now }))) },
  chain: { t: 'Tarmoq', tbl: 'chains', lists: ['chains'], txt: x => x.name, see: x => ({ Nomi: x.name }), about: (x, w) => chNorm(x.name).toLowerCase() === chNorm(w.p.name).toLowerCase(), says: e => noDup(e), fix: "Nomini «Ma'lumotnomalar → Tarmoqlar»da tuzatasiz." },
  // a photo of a shop that is there: the two sides are two kinds, so that one never stands for the other
  shotout: { ...shotW, t: 'Tashqaridan rasm' }, shotin: { ...shotW, t: 'Ichkaridan rasm' },
  shotdel: { step: 1, gone: 1, t: "Rasmni o'chirish", tbl: 'shop_photos', lists: [], ops: ['delete shop_photos', 'remove photos'],
    send: async (k, w) => { const r = await k.from('shop_photos').delete().eq('id', w.id).select('id'); if (r.error) return r; if (!r.data.length) return { none: true };
      k.storage.from('photos').remove([w.p.path]).catch(() => { }); return r; } },   // if the file stays, only its space is lost
});
buttons({
  // a shop's photos
  shpLive(s) { const st = S.shp; if (st && !st.live && !st.saving) { st.live = s; st.vid = null; shpRender(); } },
  shpStop() { cam.close(); if (S.shp) { S.shp.live = null; S.shp.vid = null; shpRender(); } },
  shpShot: (id, b) => busy(b, shpShot),
  shpDrop(k) { const [s, i] = k.split(':'), a = S.shp?.saving ? null : S.shp?.add[s]; if (a?.[+i]) { URL.revokeObjectURL(a[+i].url); a.splice(+i, 1); shpRender(); } },
  shpBig(pid) { if (S.shp) { S.shp.big = pid && S.shp.big !== pid ? pid : null; shpRender(); } },
  shpDel: (pid, b) => busy(b, async () => {
    const st = S.shp, x = st?.list?.find(r => r.id === pid); if (!x) return;
    if (!(await ask("Bu rasm o'chirilsinmi? Uni qaytarib bo'lmaydi."))) return;
    if (!(await write('shotdel', { id: pid, c: st.cid, p: { path: x.path }, ok: "Rasm o'chirildi" }, () => { }))) return;
    st.list = st.list.filter(y => y.id !== pid); await shpLoad(st.cid, true); }),
  cHist: id => { closeSheet(); histSheet(id); },
  hsTab: id => { if (S.hs) { S.hs.tab = id; hsDraw(); } },
  // a shop's reconciliation act
  cAct: id => actSheet(id),
  actShow: (id, b) => actShow(id, b),
  actPrint: () => actPrint(),
  actXls: (id, b) => actXls(b),
  cMap() { S.f.c.map = !S.f.c.map; render(); },
  cWho(id) { S.f.c.who = id; render(); },
  cImp: () => impSheet(),
  cImpGo: (id, b) => impGo(b),
  cBulk: () => bulkSheet(),
  cBulkGo: (id, b) => bulkGo(b),
  cXls: (id, b) => clientsXls(b),
  coSave: (id, b) => coSave(b),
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
    const end = async () => { closeSheet(); toast(!id && !isBoss() && HAS.eq ? "Saqlandi. Ofis do'konni tekshirib tasdiqlaydi; buyurtma yozaverishingiz mumkin" : 'Saqlandi'); await saved('clients'); render(); };
    if (!id) return write('shop', { p: row }, end);
    await write('card', { id, c: id, p: ch, old: S.was }, end);
  }),
  cApprove: (id, b) => busy(b, () => write('approve', { id, c: id, ok: "Do'kon tasdiqlandi" })),
  cNewOnes: () => { S.f.c.st = 'new'; if (S.view !== 'mijoz') location.hash = 'mijoz'; else render(); },
  cMerge: id => mergeSheet(id),
  mgSave: (id, b) => busy(b, async () => {
    const dup = $('#mg_c').value, k = M.clients.get(id), d = M.clients.get(dup); if (!dup || !d) return toast("Qo'shiladigan kartani tanlang", 1);
    if ((await freshen('debts')).length) throw new Error("Qarzlar yuklanmadi, do'konlar birlashtirilmadi: birozdan keyin yana bosing.");
    if (!(await ask(`«${d.name}» kartasi «${k.name}» bilan birlashtirilsinmi?\n\n«${d.name}»ning barcha buyurtmalari, to'lovlari, qaytarishlari va qarzi${debtOf(dup) ? ` (${fm(debtOf(dup))} so'm)` : ''} «${k.name}»ga o'tadi, «${d.name}» kartasi faol emas bo'ladi. Buni ortga qaytarib bo'lmaydi.`))) return;
    await write('merge', { id: dup, c: dup, p: { keep: id } }, async (x, r, was) => {
    closeSheet(); if (!was) toast(`Birlashtirildi: ${r.orders} ta buyurtma, ${r.payments} ta to'lov, ${r.returns} ta qaytarish, ${r.visits} ta tashrif o'tdi`);
    await saved('clients', 'debts', 'orders', 'rets', 'rreq', 'pays', 'visits', 'routes', 'eq', ...(HAS.task ? ['tasks'] : []), ...(HAS.aging ? ['aging'] : []), ...(HAS.iss ? ['iss'] : []), ...(HAS.shop ? ['shoptg', 'reqs'] : []));
    render(); });
  }),
  supAct: id => actSheet(id, true),
  hAct: id => actSheet(id, false, S.f.h.from, S.f.h.to),
  chOpen: id => chainSheet(id),
  chAct: id => actSheet(id),
  // a new chain from the shop's sheet: made, then picked, the rest of the sheet kept as typed
  chNew: (id, b) => busy(b, async () => {
    const name = chNorm($('#c_chn').value); if (!name) { $('#c_chn').focus(); return toast('Tarmoq nomini yozing', 1); }
    const same = x => chNorm(x.name).toLowerCase() === name.toLowerCase(), was = D.chains.find(same);
    if (was && !was.active) return toast(`«${was.name}» tarmog'i o'chirilgan: «Ma'lumotnomalar → Tarmoqlar»da «Faol»ni yoqing`, 1);
    if (!was) { if (!(await write('chain', { p: { name, sort: D.chains.length + 1 } }, () => { }))) return; await readIn(['chains']); }   // did not come: said in the next line
    const ch = was || D.chains.find(same); if (!ch) return toast("Tarmoq qo'shildi, lekin ro'yxat yangilanmadi: oynani yopib, qayta oching", 1);
    $('#c_chain').innerHTML = chOpts(ch.id); $('#c_chain').value = ch.id; $('#c_chn').value = '';
    toast(was ? `«${ch.name}» ro'yxatda bor edi: tanlandi` : `Tarmoq qo'shildi: ${ch.name}`); }),
  hSupAct: id => actSheet(id, true, S.f.h.from, S.f.h.to),
});
loaders({
  // a driver gets his shops from the server's list: his usual ones, those he serves now and for a week after, with
  // what the road needs only (a database before stage 17 still gives him the shop table)
  clients: async () => {
    const n = NET.n; let l;
    if (S.role === 'driver') try { l = await all(() => sb.rpc('driver_shops').order('name').order('id')); }
      catch (e) { if (!DSHOP_OLD.test(`${e.code || ''} ${e.message || ''}`)) throw e; console.warn('driver_shops', e); l = await all(() => sb.from('clients').select('*').order('name').order('id')); }
    else l = await all(() => sb.from('clients').select('*').order('name').order('id'));
    if (!newer('clients', n)) return;
    D.clients = l; M.clients = new Map(D.clients.map(c => [c.id, c]));
  },
  // a shop's own wholesale thresholds (stage 27; until the database update is run there are none, and no wholesale)
  opt: async () => {
    try { const r = await all(() => sb.from('client_opt').select('client_id, product_id, min_qty').order('client_id').order('product_id')); D.copt = new Map(r.map(x => [x.client_id + '|' + x.product_id, +x.min_qty])); HAS.opt = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('opt', e); D.copt = new Map(); HAS.opt = false; }
  },
  // chains of shops («Tarmoq»): everybody working reads their names (until the database update is run there are none)
  chains: async () => {
    try { D.chains = await q(sb.from('chains').select('*').order('sort').order('name')); HAS.chain = true; }
    // no table (the database update is not run): no chains; no internet: the list as it was
    catch (e) { if (!noTbl(e)) throw e; console.warn('chains', e); D.chains = []; HAS.chain = false; }
    M.chains = new Map(D.chains.map(x => [x.id, x]));
  },
});
typing({
  '#mg_q': t => shopPick(t, $('#mg_c'), 'Avval qidiring'),
  '#c_q': t => { S.f.c.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#c_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); },
});
changing({
  '#hs_per': t => { if (S.hs) { S.hs.per = t.value; hsLoad(); } },
  '#c_dist, #c_cat, #c_ag, #c_day, #c_st, #c_fl': t => { S.f.c[CF[t.id]] = t.value; render(); },
  '#imp_f': t => { if (t.files[0]) impRead(t.files[0]); },
});

export { ACT_K, shpOpen, shopPick, chNorm, clientSheet, hereOnce, newAlert };
