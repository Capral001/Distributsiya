import { $, $$, esc, fm, fmi, amt, sum, today, tkHm, tkDay, addDays, dFull, hm, tm, dayRange, RL, PM, monthName, shiftMonth, S, D, HAS, M, VIEWS, buttons, writes, loaders, changing } from './base.js';
import { sb, wOpen, sheet, isBoss, sName, cName, hasLL, parseLoc, errText, noTbl, q, all, fn, write, wCell, wCells, wasIn, wFresh, wSum, wItems, noDup, toast, ask, openSheet, closeSheet, shHead, busy, fmBytes, load, saved, ready, netDraw, NET, ALL, render, SEEN, freshen } from './core.js';
import { chNorm } from './clients.js';
import { badge, pShort, orderSheet } from './orders.js';
import { pastOf } from './promos.js';
import { boxName, IST, issDiff, issFine, isBox, isMol, isGoods, noCost, kamOf, kamTxt, issCarry, issSince, whoOf, issWhere, issOf, moveWhy, fixBits, dfSum } from './cash.js';
import { supName, minT } from './stock.js';
import { oyM, payOf } from './oylik.js';
/* reference lists: territories, shop categories, price types and their prices, reasons (office) */
// key → table, its name in the app, its rows, the shops using a row (reasons are kept as text, so any can go)
const REF = {
  territories: { tbl: 'territories', t: 'Hudud', rows: () => D.terr, use: r => D.clients.filter(c => c.district === r.name).length },
  client_categories: { tbl: 'client_categories', t: 'Toifa', rows: () => D.cats, use: r => D.clients.filter(c => c.category_id === r.id).length },
  price_types: { tbl: 'price_types', t: 'Narx turi', rows: () => D.ptypes, use: r => D.clients.filter(c => c.price_type_id === r.id).length },
  r_visit: { tbl: 'reasons', kind: 'visit', t: 'Tashrif natijasi', rows: () => D.reasons.filter(x => x.kind === 'visit') },
  r_cancel: { tbl: 'reasons', kind: 'cancel', t: 'Bekor qilish sababi', rows: () => D.reasons.filter(x => x.kind === 'cancel') },
  r_return: { tbl: 'reasons', kind: 'return', t: 'Qaytarish sababi', rows: () => D.reasons.filter(x => x.kind === 'return') },
  r_writeoff: { tbl: 'reasons', kind: 'writeoff', t: 'Hisobdan chiqarish sababi', rows: () => D.reasons.filter(x => x.kind === 'writeoff') },
  r_cash: { tbl: 'reasons', kind: 'cash', t: 'Kassa farqi sababi', rows: () => D.reasons.filter(x => x.kind === 'cash') },
  r_hand: { tbl: 'reasons', kind: 'hand', t: 'Kam topshirish sababi', rows: () => D.reasons.filter(x => x.kind === 'hand') },
  r_short: { tbl: 'reasons', kind: 'short', t: 'Kam yetkazish sababi', rows: () => D.reasons.filter(x => x.kind === 'short') },
  r_accept: { tbl: 'reasons', kind: 'accept', t: 'Qabulda kam chiqish sababi', rows: () => D.reasons.filter(x => x.kind === 'accept') },
  r_cless: { tbl: 'reasons', kind: 'count_less', t: 'Sanoqda kam chiqish sababi', rows: () => D.reasons.filter(x => x.kind === 'count_less') },
  r_cmore: { tbl: 'reasons', kind: 'count_more', t: "Sanoqda ko'p chiqish sababi", rows: () => D.reasons.filter(x => x.kind === 'count_more') },
  r_cout: { tbl: 'reasons', kind: 'cash_out', t: 'Pul olish sababi', rows: () => D.reasons.filter(x => x.kind === 'cash_out') },
  r_cin: { tbl: 'reasons', kind: 'cash_in', t: 'Pul kiritish sababi', rows: () => D.reasons.filter(x => x.kind === 'cash_in') },
  exp_cats: { tbl: 'expense_categories', t: 'Xarajat turi', rows: () => D.ecats },
  boxes: { tbl: 'cashboxes', t: 'Kassa', rows: () => D.boxes },
  chains: { tbl: 'chains', t: 'Tarmoq', rows: () => D.chains, use: r => D.clients.filter(c => c.chain_id === r.id && !c.merged_into).length },
};
const refUse = (k, r) => REF[k].use ? REF[k].use(r) : null;
const refLoad = k => ({ reasons: ['reasons'], expense_categories: ['boxes', 'exps', 'pnl'], cashboxes: ['boxes', 'boxrep'], chains: ['chains'] })[REF[k].tbl] || ['ref', 'clients'];
function refList(k) {
  const R = REF[k], rows = R.rows(), shops = !!R.use;
  return `<table class="stack"><thead><tr><th>Nomi</th>${shops ? '<th class="n">Do\'konlar</th>' : ''}<th>Holat</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.active ? '' : 'stale'}"><td><b>${esc(r.name)}</b></td>${shops ? `<td class="n">${fm(refUse(k, r))}</td>` : ''}<td>${r.active ? '<span class="bdg ok">Faol</span>' : '<span class="bdg bad">O\'chirilgan</span>'}</td><td><button class="btn sm" data-a="refEdit" data-id="${k}|${esc(r.id)}">O'zgartirish</button></td></tr>`).join('') || `<tr><td colspan="${shops ? 4 : 3}" class="mut">Hali yo'q</td></tr>`}</tbody></table>
    <div class="tools" style="margin-top:10px"><input id="rn_${k}" placeholder="Yangi: nomi" aria-label="Yangi ${R.t.toLowerCase()}"><button class="btn" data-a="refAdd" data-id="${k}">Qo'shish</button></div>`;
}
function priceGrid() {
  const pts = D.ptypes.filter(t => t.active), ps = D.products.filter(p => p.active), op = HAS.opt;
  if ((!pts.length && !op) || !ps.length) return '<p class="mut">Narx turi va sotuvdagi mahsulot bo\'lsa, shu yerda narxlar jadvali chiqadi.</p>';
  return `<div class="scroll" style="margin-top:14px"><table class="pgrid"><thead><tr><th>Mahsulot</th><th class="n">Asosiy narx</th>${op ? '<th class="n">Optom narx</th><th class="n">Optom: kamida</th>' : ''}${pts.map(t => `<th class="n">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>
    ${ps.map(p => `<tr><td><b>${esc(p.name)}</b> <small class="mut">${esc(p.unit || '')}</small></td><td class="n">${fm(p.price)}</td>${op ? `<td class="n"><input class="opi" data-p="${esc(p.id)}" inputmode="numeric" value="${p.opt_price != null ? fmi(p.opt_price) : ''}" placeholder="yo'q" aria-label="${esc(p.name + ' · optom narx')}"></td><td class="n"><input class="omi" data-p="${esc(p.id)}" inputmode="numeric" value="${fmi(p.opt_min ?? 50)}" aria-label="${esc(p.name + ' · optom: kamida')}"></td>` : ''}${pts.map(t => { const v = D.pp.get(t.id + '|' + p.id); return `<td class="n"><input class="ppi" data-t="${esc(t.id)}" data-p="${esc(p.id)}" inputmode="numeric" value="${v != null ? fmi(v) : ''}" placeholder="${fmi(p.price)}" aria-label="${esc(p.name + ' · ' + t.name)}"></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="mut" style="font-size:13px">Bo'sh katak: shu narx turidagi do'kon mahsulotni asosiy narxda oladi. Asosiy narx «Ombor» bo'limida o'zgaradi. Yangi narx keyingi buyurtmalarga qo'llanadi.</p>
    ${op ? `<p class="mut" style="font-size:13px">Optom narx: buyurtmada shu mahsulotdan «kamida» va undan ko'p bo'lsa, agent optom narxni tanlay oladi (oddiy narxda sotishi ham mumkin). Yetkazishda kam berilsa, narx oddiyga qaytadi. Bo'sh — bu mahsulotga optom yo'q. Bitta do'konga alohida chegara — do'kon kartasida.</p>
    <div class="tools" style="margin:0 0 10px"><input id="om_all" inputmode="numeric" placeholder="50" aria-label="Hamma mahsulotga optom chegarasi" style="max-width:110px"><button class="btn" type="button" data-a="omAll">«Kamida» — hamma mahsulotga</button></div>` : ''}
    <button class="btn pri" data-a="ppSave">Narxlarni saqlash</button>`;
}
VIEWS.malumot = {
  need: 'boxes chains reasons ref',
  html() {
    return `<div class="vh"><h1>Ma'lumotnomalar</h1></div>
      <div class="grid2"><section class="sec"><h2>Hududlar</h2><p class="sub">Do'konlar shu ro'yxatdan tanlanadi. Nomini o'zgartirsangiz, do'konlarda ham o'zgaradi.</p>${refList('territories')}</section>
      <section class="sec"><h2>Mijoz toifalari</h2><p class="sub">Chakana, supermarket, HoReCa va hokazo: hisobotlarda shu bo'yicha ajratiladi.</p>${refList('client_categories')}</section></div>
      <section class="sec"><h2>Narx turlari</h2><p class="sub">Har xil do'konlarga har xil narx: do'kon kartasida narx turini tanlaysiz (yoki «Mijozlar»da birdan ko'p do'konga). Narx turi yo'q do'kon asosiy narxni to'laydi.</p>${refList('price_types')}${priceGrid()}</section>
      ${HAS.chain ? `<section class="sec"><h2>Tarmoqlar</h2><p class="sub">Bir nechta filiali bor do'konlar (masalan, «Buka fitness»): do'kon kartasida tarmog'ini tanlaysiz. Har filialning qarzi, hisobi, mas'ul shaxsi va telefoni alohida; «Hisobotlar → Tarmoqlar»da — tarmoq bo'yicha jami va har filial.</p>${refList('chains')}</section>` : ''}
      <section class="sec"><h2>Sabablar</h2><p class="sub">Agent va dostavshik ro'yxatdan tanlaydi. Avval yozilganlar o'zgarmaydi: nomni o'zgartirsangiz, yangisi keyingi yozuvlarga qo'llanadi.</p>
      <div class="grid2"><div><h3>Tashrif natijasi («Keldim»)</h3>${refList('r_visit')}</div><div><h3>Buyurtmani bekor qilish</h3>${refList('r_cancel')}</div><div><h3>Qaytarish sababi</h3>${refList('r_return')}</div>${HAS.sup ? `<div><h3>Hisobdan chiqarish sababi</h3>${refList('r_writeoff')}</div>` : ''}${HAS.iss ? `<div><h3>Kassa farqi sababi</h3>${refList('r_cash')}</div>` : ''}${HAS.far ? `<div><h3>Kam topshirish sababi</h3>${refList('r_hand')}</div><div><h3>Kassadan pul olindi</h3>${refList('r_cout')}</div><div><h3>Kassaga pul kiritildi</h3>${refList('r_cin')}</div>` : ''}${HAS.short ? `<div><h3>Buyurtma kam yetkazildi</h3>${refList('r_short')}</div>` : ''}${HAS.sq ? `<div><h3>Qaytgan mol qabulda kam chiqdi</h3>${refList('r_accept')}</div><div><h3>Sanoqda kam chiqdi</h3>${refList('r_cless')}</div><div><h3>Sanoqda ko'p chiqdi</h3>${refList('r_cmore')}</div>` : ''}</div></section>
      ${D.boxes.length ? `<section class="sec"><h2>Pul</h2><p class="sub">Kassalar: pul turadigan joylar (naqd kassa, bank hisobi, Click, seyf). Xarajat turlari foyda hisobotida alohida qator bo'ladi; nomini o'zgartirsangiz, ochiq oylardagi xarajatlarda ham o'zgaradi.</p>
      <div class="grid2"><div><h3>Kassalar</h3>${refList('boxes')}</div><div><h3>Xarajat turlari</h3>${refList('exp_cats')}</div></div></section>` : ''}`;
  },
};
function refSheet(key) {
  const [k, id] = key.split('|'); if (!ready(() => refSheet(key), [refLoad(k)[0]])) return;
  const R = REF[k], r = R?.rows().find(x => x.id === id); if (!r) return;
  const used = refUse(k, r) || 0, fixed = R.tbl === 'cashboxes' && !!r.def_for; // the three default boxes stay
  openSheet(`${shHead(R.t + ': ' + r.name)}<div class="sh-b">
    <label class="fld"><span>Nomi</span><input id="rf_n" value="${esc(r.name)}"></label>
    <label class="fld"><span>Ro'yxatdagi o'rni</span><input id="rf_s" inputmode="numeric" value="${esc(r.sort ?? 99)}"></label>
    ${fixed ? `<input type="checkbox" id="rf_a" checked hidden><p class="mut" style="margin:0">Asosiy kassa: ${esc(PM[r.def_for])} to'lovlari, kassa tanlanmasa, shu yerga tushadi. Uni o'chirib bo'lmaydi, nomini o'zgartirish mumkin.</p>`
      : `<label class="chk"><input type="checkbox" id="rf_a"${r.active ? ' checked' : ''}> Faol (ro'yxatlarda ko'rinadi)</label>`}
    ${R.use ? `<p class="mut" style="margin:0">${fm(used)} ta do'konda ishlatilgan.${used ? " O'chirib bo'lmaydi: kerak bo'lmasa, «Faol»ni olib tashlang." : ''}</p>` : ''}</div>
    <div class="sh-f">${used || fixed ? '' : `<button class="btn danger" data-a="refDel" data-id="${esc(key)}">O'chirish</button>`}<span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="refSave" data-id="${esc(key)}">Saqlash</button></div>`);
  S.was = r;
}
async function ppSave(btn) {
  const up = [], pu = [];
  // the wholesale price and threshold of each product (an empty price: no wholesale for it)
  // only what was changed on this page, and only over what it showed (was): a price another person has changed meanwhile is not written over
  const ch = i => !!i && i.value.trim() !== i.defaultValue.trim(), other = (v, x) => (v == null) !== (x == null) || v != null && Math.abs(v - x) > 0.001;
  for (const i of $$('.opi')) { const p = M.products.get(i.dataset.p), m = $(`.omi[data-p="${i.dataset.p}"]`), s = i.value.trim(), v = s ? amt(s) : null, mn = amt(m?.value.trim() || '');
    if (!p || !ch(i) && !ch(m)) continue;
    if (s && (!(v > 0) || v % 1)) { i.focus(); return toast(`Optom narxni butun son bilan yozing: «${s}» noto'g'ri`, 1); }
    if (!(mn > 0) || mn % 1) { m?.focus(); return toast(`«${p.name}»: optom chegarasini butun son bilan yozing`, 1); }
    const w = wasIn(i, p.opt_price), mw = wasIn(m, p.opt_min ?? 50), vch = ch(i) && other(v, w), mch = ch(m) && other(mn, mw);
    // a wholesale price being written must be below the usual one (one written before stays as it is: it is simply not offered)
    if (vch && v != null && v >= +p.price) { i.focus(); return toast(`«${p.name}»: optom narx oddiy narxdan (${fm(p.price)} so'm) past bo'lsin`, 1); }
    if (vch || mch) pu.push({ t: 'products', key: { id: p.id }, was: { ...(vch ? { opt_price: w } : {}), ...(mch ? { opt_min: mw } : {}) }, now: { ...(vch ? { opt_price: v } : {}), ...(mch ? { opt_min: mn } : {}) }, i: [i, m] }); }
  for (const i of $$('.ppi').filter(ch)) { const k = i.dataset.t + '|' + i.dataset.p, was = wasIn(i, D.pp.get(k)), s = i.value.trim(), v = s ? amt(s) : null;
    if (s && !(v >= 0)) { i.focus(); return toast(`Narxni raqam bilan yozing: «${s}» noto'g'ri`, 1); }
    if (other(v, was)) up.push({ t: 'product_prices', key: { price_type_id: i.dataset.t, product_id: i.dataset.p }, was: was == null ? null : { price: was }, now: v == null ? null : { price: v }, i: [i] }); }
  if (!up.length && !pu.length) { for (const i of $$('.ppi, .opi, .omi').filter(ch)) i.value = i.defaultValue; return toast("O'zgarish yo'q"); }
  // a cell counts as written with what it held when the button was pressed: typed over meanwhile, it is a change again
  const cells = new Map($$('.ppi, .opi, .omi').filter(ch).map(i => [i, i.value])), no = [];
  // each written price is at once the known one: put back to the old one before the lists come, it is a change again. One that another person
  // has changed meanwhile stays; it is shown, it is the known one now, and the next press goes over it
  const end = (x, r) => { const v = r.ok ? x.now : r.row, id = x.key.product_id;
    if (id) { const k = x.key.price_type_id + '|' + id; if (v) D.pp.set(k, +v.price); else D.pp.delete(k); } else if (v) Object.assign(M.products.get(x.key.id) || {}, r.ok ? v : { opt_price: v.opt_price, opt_min: v.opt_min });
    for (const i of x.i) if (cells.has(i)) { const b = v && (id ? v.price : i.matches('.opi') ? v.opt_price : v.opt_min); i.defaultValue = r.ok ? cells.get(i) : b == null ? '' : fmi(b); cells.delete(i); }
    if (!r.ok) no.push(`${M.products.get(id || x.key.id)?.name || ''}${id ? ` (${D.ptypes.find(t => t.id === x.key.price_type_id)?.name || ''})` : ''} — ${id ? v ? fm(v.price) : "yo'q" : v ? `optom ${v.opt_price == null ? "yo'q" : fm(v.opt_price)}, kamida ${fm(v.opt_min ?? 50)}` : "yo'q"}`); };
  await busy(btn, async () => {
    // part by part: what is written is said, and pressed again only the rest goes
    let n = 0; const put = async l => { try { return await write('prices', { id: 'all', p: l.map(({ t, key, was, now }) => ({ t, key, was, now })), part: n ? `${n} ta narx yozildi, qolgani noma'lum. ` : '' }, (id, r) => { l.forEach((x, j) => { end(x, r[j]); if (r[j].ok) n++; }); }); } catch (e) { throw n ? new Error(`${n} ta narx yozildi, qolgani yozilmadi: ${errText(e)}`) : e; } };
    if (up.length && !(await put(up))) return; for (const x of pu) if (!(await put([x]))) return;
    for (const [i, v] of cells) i.defaultValue = v;
    if (no.length) toast(`${n ? `${n} ta narx yozildi. ` : ''}Shu orada o'zgargan narxlar bor. Bazada: ${no.join('; ')}. Siz yozganingiz saqlanmadi: uning ustidan yozish uchun yana bosing.`, 1, 15e3);
    else toast(`Narxlar saqlandi (${n} ta o'zgarish)`);
    // drawn again with the prices as written, whether the lists came or not — but not over a price being typed meanwhile
    await saved('ref', 'products'); netDraw();
  });
}

/* ---------- shops in Telegram ---------- */
// a note to the shop's Telegram (delivered, money taken, its message turned into an order); only if someone of the shop is linked
// the server knows who is linked right now (a shop may link after this page was opened), so every event is passed on
// k: the access of the common protection (core.js: write()), which calls it once a record is confirmed. Without it nothing is sent: a
// button of its own would send a second message when pressed twice
const notifyShop = (kind, id, k) => { if (k && !(HAS.shop && id && D.settings.tg_bot)) return; fn('telegram', { action: 'notify', kind, id }, k).catch(e => console.warn('notify', e)); };
const myShop = c => !!c && (isBoss() || (S.role === 'agent' && (c.agent_id === S.me.id || c.agent2_id === S.me.id)));
// what shops wrote to the bot and is not yet taken care of (the office: all; an agent: their shops)
function reqsHtml() {
  const l = HAS.shop ? D.reqs.filter(r => r.status === 'new') : [];
  if (!l.length) return '';
  return `<section class="sec"><h2>Telegram'dan do'kon xabarlari (${l.length})</h2>
    ${l.map(r => { const c = M.clients.get(r.client_id); return `<div class="prow" style="grid-template-columns:1fr auto;align-items:start">
      <div><b>${esc(c?.name || "Do'kon")}</b> <small class="mut">${tm(r.created_at)}${r.who ? ' · ' + esc(r.who) : ''}${isBoss() && c?.agent_id ? ' · agent ' + esc(sName(c.agent_id)) : ''}</small><br>${esc(r.text)}</div>
      <div class="tools" style="flex-wrap:nowrap"><button class="btn sm pri" data-a="rqOrder" data-id="${esc(r.id)}">Buyurtma yozish</button><button class="btn sm" data-a="rqClose" data-id="${esc(r.id)}">Yopish</button></div></div>`; }).join('')}
    <p class="mut" style="font-size:13px">«Buyurtma yozish»: buyurtma saqlangach, do'konga Telegram'da «Buyurtmangiz yozildi» xabari boradi. «Yopish»: buyurtmasiz yopiladi.</p></section>`;
}
function tgShopSheet(cid) {
  if (!ready(() => tgShopSheet(cid), [], ['shoptg'])) return;   // «nobody is linked» is said by the list only
  const c = M.clients.get(cid), l = D.shopTg.get(cid) || [], bot = D.settings.tg_bot; if (!c) return;
  openSheet(`${shHead('Telegram: ' + c.name)}<div class="sh-b">
    <p class="mut" style="margin:0">Do'kon egasi yoki sotuvchisi botga ulansa: qarzini, so'nggi buyurtmalarini, oy bo'yicha solishtirmani va narxlarni o'zi ko'radi; mol yetkazilganda va to'lov qabul qilinganda xabar oladi; buyurtmani botga yozib yuboradi (u sizga «Buyurtmalar»da chiqadi).</p>
    ${bot ? '' : `<p class="note">Avval rahbar Sozlamalarda Telegram botni ulashi kerak.</p>`}
    <div id="tg_code"></div>
    <h3 style="margin:14px 0 6px">Ulanganlar</h3>${l.length ? l.map(r => `<div class="prow" style="grid-template-columns:1fr auto"><div><b>${esc(r.name || 'Ismsiz')}</b><br><small class="mut">Ulangan: ${tm(r.linked_at)}</small></div><button class="btn sm danger" data-a="tgsDel" data-id="${esc(String(r.tg_user_id))}">Uzish</button></div>`).join('') : '<p class="empty" style="margin:0">Hali hech kim ulanmagan</p>'}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button>${bot ? `<button class="btn pri" data-a="tgsCode" data-id="${esc(cid)}">Ulash kodini olish</button>` : ''}</div>`);
  S.tgs = { cid, text: '' };
}

/* settings */
VIEWS.sozlama = {
  need: 'tg', own: 'arch',
  html() {
    const s = D.settings;
    return `<div class="vh"><h1>Sozlamalar</h1></div><div class="sh-b" style="padding:0;max-width:640px">
      <label class="fld"><span>Kompaniya nomi</span><input id="z_co" value="${esc(s.company || '')}"></label>
      <label class="fld"><span>«Keldim» uchun ruxsat etilgan masofa, metr</span><input id="z_r" type="number" min="10" max="500" value="${esc(s.checkin_radius || 30)}"></label>
      <label class="fld"><span>Ombor (marshrut boshlanadigan joy)</span><input id="z_dep" value="${hasLL({ lat: s.depot_lat, lng: s.depot_lng }) ? `${s.depot_lat}, ${s.depot_lng}` : ''}" placeholder="41.2995, 69.2401 yoki Yandex havolasi"></label>
      <label class="chk"><input type="checkbox" id="z_ph"${s.photo_deliver !== false ? ' checked' : ''}> Dostavshik yetkazishda rasm olishi majburiy</label>
      <label class="chk"><input type="checkbox" id="z_ap"${s.agent_price ? ' checked' : ''}> Agent narxni o'zgartira oladi</label>
      <p class="mut" style="margin:-6px 0 0;font-size:13px">Faqat yuqoriga. Pastroq narx — chegirmaga ruxsat bilan («Aksiyalar → Ruxsatlar»).</p>
      <div><button class="btn pri" data-a="zSave">Saqlash</button></div></div>
      <section class="sec" style="margin-top:36px"><h2>Telegram bot</h2>${tgAdmin()}</section>
      <section class="sec" style="margin-top:36px"><h2>Arxiv va joy</h2><div id="arch"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec" style="margin-top:36px"><h2>Sinov ma'lumotlari</h2><div id="demo"><p class="mut">Yuklanmoqda…</p></div></section>`;
  },
  after() { archFill(true); demoFill(); },
};

/* ---------- the owner's watch: the nightly copy, deleted documents, errors on the phones ---------- */
// on the Panel: red when the nightly copy is older than 36 hours; yellow for a big copy, errors of the day, documents deleted this week
function watchAlert() {
  const w = HAS.watch && D.watch; if (!w) return '';
  const out = [];
  if (w.backup_h == null || +w.backup_h > 36) out.push(['new', w.backup_h == null ? 'Zaxira nusxa haqida xabar yo\'q' : `Zaxira nusxa ${Math.floor(+w.backup_h)} soatdan beri olinmagan`]);
  else if (+w.backup_mb >= 70) out.push(['explained', `Zaxira fayli katta: ${String(w.backup_mb).replace('.', ',')} MB (GitHub 100 MB dan kattasini olmaydi)`]);
  out.push(...chkAlert(w));
  if (+w.errors) out.push(['explained', `Telefonlarda ${w.errors} ta xato (oxirgi 24 soat)`]);
  if (+w.deleted) out.push(['explained', `${w.deleted} ta hujjat o'chirilgan (oxirgi 7 kun)`]);
  return out.map(([c, t]) => `<a class="iss-al iss-${c}" href="#nazorat"><b>${esc(t)}</b></a>`).join('');
}
// the nightly check (0029): red when it found a red problem or has not run for 36 hours, yellow for a yellow one.
// A database before 28 has no "check": nothing is said.
function chkAlert(w) {
  const c = w.check; if (!c) return [];
  if (+c.h > 36) return [['new', c.note ? "Tungi tekshiruv hali bir marta ham o'tmagan" : `Tungi tekshiruv ${Math.floor(+c.h)} soatdan beri o'tmagan`]];
  if (c.note) return [];   // the update's start line, less than 36 hours old: the first night has not come yet
  const out = +c.red ? [['new', `Tungi tekshiruv: ${c.red} ta qizil muammo`]] : +c.yellow ? [['explained', `Tungi tekshiruv: ${c.yellow} ta ogohlantirish`]] : [];
  if (+c.tried > +c.sent) out.push(['explained', "Tungi tekshiruv xabari Telegram'ga yetmadi"]);   // linked owners Telegram refused
  return out;
}
async function watchTick() {   // (every 10 minutes and when the owner comes back to the program, but not each time he looks at another window for a second)
  if (document.hidden || !HAS.watch || Date.now() - (NET.beg.get('watch') || 0) < 6e4) return;
  const was = watchAlert(); await load('watch').catch(() => { });
  if (S.view === 'panel' && sheet.hidden && watchAlert() !== was) render();
}
const DOCN = { payments: "To'lov", expenses: 'Xarajat', handovers: 'Pul topshirish', cash_moves: "Kassalar o'rtasida o'tkazma", receipts: 'Kirim (ombor)',
  supplier_payments: "Ta'minotchiga to'lov", write_offs: 'Hisobdan chiqarish', stock_counts: "Ombor sanog'i", cash_issues: 'Farq', short_docs: 'Omborga qaytgan mol qabuli', salary_kechim: 'Qarzdan kechish (ish haqi)', staff_work: 'Ish kunlari' };
// what the nightly check has found of the salaries (0040): where it is looked at
const CHKGO = { jarima: ['ishhaqi', '«Ish haqi»'], jarima_ikki: ['ishhaqi', '«Ish haqi»'], jarima_asossiz: ['farq', '«Farqlar»'], ish_kunlari: ['xodim', '«Xodimlar»'] };
function docLine(r) {
  const d = r.doc || {}, bits = [];
  if (d.date) bits.push(dFull(d.date));
  if (d.client_id) bits.push(cName(d.client_id));
  if (d.staff_id) bits.push(sName(d.staff_id));
  if (d.supplier_id) bits.push(supName(d.supplier_id));
  if (d.category) bits.push(d.category);
  if (r.tbl === 'salary_kechim') bits.push(monthName(d.month));
  if (d.method) bits.push(PM[d.method] || d.method);
  if (r.tbl === 'cash_moves') bits.push(`${d.from_id ? boxName(d.from_id) : 'tashqaridan'} → ${d.to_id ? boxName(d.to_id) : 'tashqariga'}`);
  if (r.tbl === 'cash_issues') bits.push(issWhere(d), isBox(d) ? `kutilgan ${fm(d.expected)}, sanalgan ${fm(d.actual)}` : isGoods(d) ? `kam: ${fm(d.expected - d.actual)}` : `topshirishi kerak edi ${fm(d.expected)}, topshirdi ${fm(d.actual)}`);
  if (r.tbl === 'cash_moves' && d.reason_kind) bits.push(d.reason_kind);
  if (r.tbl === 'handovers' && d.why_kind) bits.push(`kam topshirdi: ${d.why_kind}`);
  if (r.tbl === 'write_offs' && d.reason) bits.push(d.reason);
  if (r.tbl === 'receipts') bits.push(minT(d));
  if (d.note) bits.push(d.note);
  const ls = r.lines || [], pn = id => M.products.get(id)?.name || '—';
  const lt = ls.slice(0, 6).map(l => `${pn(l.product_id)}: ${l.qty != null ? fm(l.qty) : `${fm(l.expected)} → ${fm(l.actual)}`}`).join(', ');
  return esc(bits.filter(Boolean).join(' · ')) + (lt ? `<br><small class="mut">${esc(lt)}${ls.length > 6 ? ` va yana ${ls.length - 6} ta` : ''}</small>` : '');
}
const uaShort = ua => ((ua || '').match(/Android [\d.]+|iPhone OS [\d_]+|iPad; CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_.]+/)?.[0] || '').replace(/_/g, '.');
function bkHtml() {
  const w = D.watch || {}, wait = w.backup_note === 'kuzatuv boshlandi', old = w.backup_h == null || +w.backup_h > 36, big = +w.backup_mb >= 70;
  const [c, t] = old ? ['bad', 'Eskirgan'] : wait ? ['warn', 'Kutilmoqda'] : big ? ['warn', 'Fayl katta'] : ['ok', 'Joyida'];
  return `<p>${!w.backup_at ? "Nusxa haqida xabar hali kelmagan" : wait ? `Kuzatuv boshlangan: <b>${dFull(tkDay(w.backup_at))} ${tkHm(w.backup_at)}</b>, nusxa hali xabar bermagan`
      : `Oxirgi nusxa: <b>${dFull(tkDay(w.backup_at))} ${tkHm(w.backup_at)}</b>${w.backup_mb != null ? ` · fayl ${String(w.backup_mb).replace('.', ',')} MB` : ''}`} <span class="bdg ${c}">${t}</span></p>`;
}
VIEWS.nazorat = {
  need: 'watch alog sup receipts boxes iss', anew: 'watch', own: 'tg',   // (tg: with the nightly check, below; sup … iss: the names in what was corrected and deleted)
  html() {
    if (!$('#nz_ov')) { Object.assign(OV, { open: false, l: null }); MVD.open = false; }   // the page is opened, not drawn again
    return `<div class="vh"><h1>Nazorat</h1></div>
      <section class="sec"><h2>Tungi tekshiruv</h2><p class="sub">Har kecha zaxira nusxadan keyin dastur o'zini o'zi tekshiradi: bir raqam turli yo'l bilan sanalganda teng chiqadimi, o'tgan oylar o'z-o'zidan o'zgarmadimi, bo'lishi mumkin bo'lmagan narsa (minus kassa, ikki marta yozilgan to'lov) yo'qmi. Natija ertalab Telegram'ingizga keladi va shu yerda turadi. Qizil — hisobda xato bo'lishi mumkin: xabarni dasturchiga yuboring. Sariq — ishda e'tibor kerak.</p><div id="nz_chk"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Zaxira nusxa</h2><div id="nz_bk">${bkHtml()}</div>
        <p class="sub">Nusxa har kecha 02:00 da GitHub'da (Distributsiya_zahira) olinadi va shu yerga xabar beradi. 36 soatdan eski bo'lsa, Panelda qizil ogohlantirish chiqadi: GitHub → Actions → «Kunlik zaxira»da xatoni ko'ring yoki «Run workflow» tugmasini bosing.</p></section>
      <section class="sec"><h2>Tuzatishlar</h2><p class="sub">Topshirilgan pul, xarajat, pul harakati yoki ta'minotchiga to'lov o'zgartirilganda, do'kon yoki ta'minotchi qarzi tuzatilganda, kirimdan mol qaytarilganda yoki kirim tuzatilganda, xodimning ish kunlari tuzatilganda shu yerda qoladi: kim, qachon, nima edi, nima bo'ldi, nega. Hech kim o'zgartira olmaydi.</p>
        <div class="tools"><label class="fld"><span>Kun</span><input type="date" id="nz_d" value="${esc(S.f.nz.d || today())}" max="${today()}"></label></div><div id="nz_fix"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Pul olindi va kiritildi</h2><p class="sub">Yuqorida tanlangan kuni kassadan olingan va kassaga kiritilgan pul: kim, qachon, qancha, nega. Kassadan kassaga o'tkazilgani va sanoqdagi farqlar («Farqlar»da) kirmaydi. Ro'yxat faqat ochilganda o'qiladi.</p>
        <details class="pctl" id="nz_mv"${MVD.open ? ' open' : ''}><summary>Ro'yxat</summary><div id="nz_mvl"><p class="mut">Yuklanmoqda…</p></div></details></section>
      <section class="sec"><h2>O'chirilgan yozuvlar</h2><p class="sub">To'lov, xarajat, pul topshirish, kassa va ombor hujjatlari o'chirilganda, kechilgan qarz qaytarilganda shu yerda butunligicha qoladi: kim, qachon, nimani, nega. Hech kim o'zgartira olmaydi.</p><div id="nz_del"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Arxiv tarixi</h2><p class="sub">Do'kon yoki xodim arxivga olinganda va qaytarilganda: kim, qachon, nega. Hech kim o'zgartira olmaydi.</p>${alogHtml()}</section>
      <section class="sec"><h2>Rasmsiz yetkazilganlar</h2><p class="sub">Ofis yetkazishni dostavshikning rasmisiz yopsa, sababi bilan shu yerda turadi (oxirgi 60 kun). Dostavshik rasm olishi majburiy: bu yerda ko'p bo'lsa, sababini so'rang.</p><div id="nz_np"><p class="mut">Yuklanmoqda…</p></div></section>
      <section class="sec"><h2>Limitdan oshgan va arzon buyurtmalar</h2><p class="sub">Ofis do'kon limitidan oshirib yoki do'kon narxidan past yozgan buyurtmalar, sababi bilan (sanasi oxirgi 60 kunda). Ro'yxat faqat ochilganda o'qiladi.</p>
        <details class="pctl" id="nz_ov"${OV.open ? ' open' : ''}><summary>Ro'yxat</summary><div id="nz_ovl">${ovHtml()}</div></details></section>
      <section class="sec"><h2>Telefonlardagi xatolar</h2><p class="sub">Ilova xodimning telefonida xato bersa, shu yerga yoziladi (60 kun saqlanadi). Bir xil xato bir soat ichida bir qatorda sanaladi.</p><div id="nz_err"><p class="mut">Yuklanmoqda…</p></div></section>`;
  },
  async after() {
    chkFill(); npFill(); fixDay();
    const mv = $('#nz_mv'); mv.ontoggle = () => { if (mv.open === MVD.open) return; MVD.open = mv.open; mvFill(); }; mvFill();
    const ov = $('#nz_ov'); ov.ontoggle = () => { if (ov.open === OV.open) return; OV.open = ov.open; if (ov.open) ovFill(); };   // (drawn again by itself, it stays open and is not read again)
    const [dl, er] = await Promise.all([q(sb.from('deleted_docs').select('*').order('at', { ascending: false }).limit(300)).catch(e => e),
      q(sb.from('app_errors').select('*').order('last_at', { ascending: false }).limit(200)).catch(e => e)]);
    const a = $('#nz_del'), b = $('#nz_err'); if (!a || !b) return;
    a.innerHTML = dl instanceof Error ? `<p class="red">${esc(errText(dl))}</p>` : !dl.length ? `<p class="empty">Hech narsa o'chirilmagan</p>`
      : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th>Nima</th><th class="n">Summa</th><th>Sababi</th></tr></thead><tbody>
        ${dl.map(r => `<tr><td>${dFull(tkDay(r.at))} ${tkHm(r.at)}</td><td>${r.actor ? esc(sName(r.actor)) : 'SQL Editor'}</td><td><b>${esc(DOCN[r.tbl] || r.tbl)}</b><br>${docLine(r)}</td><td class="n">${r.amount != null ? fm(r.amount) : '—'}</td><td>${esc(r.reason)}</td></tr>`).join('')}</tbody></table></div>`;
    b.innerHTML = er instanceof Error ? `<p class="red">${esc(errText(er))}</p>` : !er.length ? '<p class="empty">Xato yozilmagan</p>'
      : `<div class="scroll"><table class="stack"><thead><tr><th>Oxirgi marta</th><th>Xodim</th><th>Ilova</th><th>Xato</th><th class="n">Necha marta</th></tr></thead><tbody>
        ${er.map(r => `<tr><td>${dFull(tkDay(r.last_at))} ${tkHm(r.last_at)}</td><td>${r.staff_id ? esc(sName(r.staff_id)) : '—'}</td><td>${esc(r.ver || '')}${r.view ? ` · ${esc(r.view)}` : ''}<br><small class="mut">${esc(uaShort(r.ua))}</small></td>
          <td><span style="word-break:break-word">${esc(r.msg)}</span>${r.stack ? `<details><summary class="mut">batafsil</summary><pre style="white-space:pre-wrap;font-size:11px;margin:4px 0 0">${esc(r.stack)}</pre></details>` : ''}</td><td class="n">${r.n}</td></tr>`).join('')}</tbody></table></div>`;
  },
};

// money taken out of the boxes and put in on the day chosen above (0035): read only while this part is open
const MVD = { open: false, n: 0 };
async function mvFill() {
  if (!MVD.open) return; const n = ++MVD.n, d = S.f.nz.d || today(), [t1, t2] = dayRange(d);
  let l; try { l = (await all(() => sb.from('cash_moves').select('*').gte('created_at', t1).lt('created_at', t2).order('created_at').order('id'))).filter(x => (!x.from_id || !x.to_id) && !issOf(x.id)).reverse(); } catch (e) { l = e; }
  const el = $('#nz_mvl'); if (!el || n !== MVD.n) return;   // (asked again meanwhile: the later answer stands)
  if (l instanceof Error) return void (el.innerHTML = `<p class="red">${esc(errText(l))}</p>`);
  const t = out => sum(l.filter(x => !x.to_id === out), x => +x.amount);
  el.innerHTML = !l.length ? `<p class="empty">${dFull(d)}: kassadan pul olinmagan va kiritilmagan</p>` : `<p class="sumline"><span>${dFull(d)}</span><span>Olindi: <b>${dfSum(t(true))}</b></span><span>Kiritildi: <b>${dfSum(t(false))}</b></span></p>
    <div class="scroll"><table class="stack"><thead><tr><th>Soat</th><th>Kim</th><th>Nima</th><th class="n">Summa</th><th>Sababi</th></tr></thead><tbody>
    ${l.map(x => `<tr><td>${tkHm(x.created_at)}</td><td>${x.created_by ? esc(sName(x.created_by)) : 'SQL Editor'}</td><td><b>${x.to_id ? 'Kiritildi' : 'Olindi'}</b>: ${esc(boxName(x.to_id || x.from_id))}${x.date === d ? '' : `<br><small class="mut">${dFull(x.date)} sanasi bilan</small>`}</td><td class="n"><b class="${x.to_id ? '' : 'red'}">${x.to_id ? '+' : '−'}${dfSum(x.amount)}</b></td><td>${moveWhy(x) || '<span class="mut">yozilmagan</span>'}</td></tr>`).join('')}</tbody></table></div>`;
}

// the documents of money and the debts corrected on one day (0032): read only here, when the owner opens the page or chooses a day
S.f.nz = { d: '' };
async function fixDay() {
  const d = S.f.nz.d || today(), [t1, t2] = dayRange(d), day = (t, sel = '*') => all(() => sb.from(t).select(sel).gte('created_at', t1).lt('created_at', t2).order('created_at').order('id'));
  // (the receipts of the day: goods taken off by a receipt are among them, and a base before 0034 has none such)
  let l; try { const [a, b, c] = await Promise.all([day('doc_fixes'), day('debt_fixes'), day('receipts', '*, receipt_items(*)')]); l = [...a, ...b, ...c.filter(r => r.src_id)].sort((x, y) => x.created_at < y.created_at ? 1 : -1); } catch (e) { l = e; }
  const el = $('#nz_fix'); if (!el || (S.f.nz.d || today()) !== d) return;
  el.innerHTML = l instanceof Error ? noTbl(l) || /bazani yangilash/i.test(l.message) ? '<p class="mut">Bazani yangilash kerak (32-tuzatish.sql).</p>' : `<p class="red">${esc(errText(l))}</p>` : !l.length ? `<p class="empty">${dFull(d)}: tuzatish yo'q</p>`
    : `<div class="scroll"><table class="stack"><thead><tr><th>Soat</th><th>Kim</th><th>Hujjat</th><th>Nima o'zgardi</th><th>Sababi</th></tr></thead><tbody>
      ${l.map(r => `<tr><td>${tkHm(r.created_at)}</td><td>${r.created_by ? esc(sName(r.created_by)) : 'SQL Editor'}</td>${r.src_id ? `<td><b>${esc(minT(r))}</b><br>${dFull(r.date)}${r.supplier_id ? ' · ' + esc(supName(r.supplier_id)) : ''}</td><td>${esc(wItems(r.receipt_items)[1])}${+r.total ? ` · <b>${dfSum(r.total)}</b> so'm` : ''}</td><td>${esc(r.note || '—')}` : `<td>${r.tbl ? `<b>${esc(DOCN[r.tbl] || r.tbl)}</b><br>${docLine(r)}`
        : `<b>Qarz tuzatildi</b><br>${dFull(r.date)} · ${esc(r.client_id ? cName(r.client_id) : supName(r.supplier_id))}`}</td><td>${r.tbl ? fixBits(r) : `Qarz: <s>${dfSum(r.debt_was)}</s> → <b>${dfSum(+r.debt_was + +r.amount)}</b>`}</td><td>${esc(r.reason)}`}</td></tr>`).join('')}</tbody></table></div>`;
}

// orders over the shop's limit and lines below its price (0033): read only when the owner opens this part, and once each time (risk 2а: no new reading for an open page)
const OV = { open: false, l: null };
async function ovFill() {
  const sel = 'id, no, date, client_id, agent_id, status, total, limit_over, limit_note, limit_by, low_by, manual_note, order_items(*)', d1 = addDays(today(), -60), at = OV.n = (OV.n || 0) + 1;
  const rows = f => q(f(sb.from('orders').select(sel).gte('date', d1)).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(300)); OV.l = null; ovPut();
  let l; try { const r = await Promise.all([rows(b => b.gt('limit_over', 0)), rows(b => b.neq('low_by', '00000000-0000-0000-0000-000000000000'))]);   // (neq: is there anybody at all)
    l = [...new Map(r.flat().map(o => [o.id, o])).values()].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : String(b.no).localeCompare(String(a.no), undefined, { numeric: true })); if (r.some(x => x.length === 300)) l.full = true; } catch (e) { l = e; }
  if (OV.n === at) { OV.l = l; ovPut(); }
}
const ovPut = () => { const el = $('#nz_ovl'); if (el) el.innerHTML = ovHtml(); };
function ovHtml() {
  const l = OV.l; if (!l) return '<p class="mut">Yuklanmoqda…</p>';
  if (l instanceof Error) return noTbl(l) || /bazani yangilash/i.test(l.message) ? '<p class="mut">Bazani yangilash kerak (33-chegara.sql).</p>' : `<p class="red">${esc(errText(l))}</p>`;
  if (!l.length) return "<p class=\"empty\">Oxirgi 60 kunda bunday buyurtma yo'q</p>";
  const row = (o, what, who, why) => `<tr class="click" data-a="ordOpen" data-id="${esc(o.id)}"><td>${dFull(o.date)}</td><td><b>${esc(o.no)}</b> · ${esc(cName(o.client_id))} ${badge(o.status)}</td><td>${o.agent_id ? esc(sName(o.agent_id)) : 'Ofis'}</td><td class="n">${fm(o.total)}</td><td>${what}</td><td>${who ? esc(sName(who)) : '—'}</td><td>${esc(why || '—')}</td></tr>`;
  return `${l.full ? '<p class="mut">Oxirgi 300 tasi ko\'rsatildi.</p>' : ''}<div class="scroll"><table class="stack"><thead><tr><th>Sana</th><th>Buyurtma</th><th>Agent</th><th class="n">Summa</th><th>Nima</th><th>Kim yozdi</th><th>Sababi</th></tr></thead><tbody>
    ${l.map(o => { const low = (o.order_items || []).filter(pastOf);
      return (+o.limit_over > 0 ? row(o, `<b>Limitdan ${wSum(o.limit_over)} oshgan</b>`, o.limit_by, o.limit_note) : '')
        + (low.length ? row(o, `<b>Arzon narx:</b> ${low.map(i => `${esc(pShort(i.product_id))} × ${fm(i.qty)} — ${wSum(i.base_price ?? i.price)} (do'kon narxi ${wSum(i.reg_price)})`).join('; ')}`, o.low_by, o.manual_note) : ''); }).join('')}</tbody></table></div>`;
}

// the nightly check (0029): the last answer with what it found, the owner's Telegram, every rule, the history
async function chkFill() {
  let l, last, rs;
  try {
    [l, [last], rs] = await Promise.all([
      q(sb.from('tekshiruv_log').select('id, at, note, took_ms, total, red, yellow, sent, tried').order('id', { ascending: false }).limit(15)),
      q(sb.from('tekshiruv_log').select('id, at, took_ms, total, red, yellow, sent, tried, items').is('note', null).order('id', { ascending: false }).limit(1)),
      q(sb.rpc('tekshiruv_qoidalar')), load('tg').catch(() => { })]);
  } catch (e) { l = e; }
  if (last?.items?.some(i => i.k === 'sanoq_farqi' && i.n > 0)) await load('late').catch(() => { });   // (some of these are questions that wait for the office)
  const el = $('#nz_chk'); if (!el) return;
  if (l instanceof Error) { el.innerHTML = /bazani yangilash/i.test(l.message) ? '<p class="mut">Bazani yangilash kerak (29-tekshiruv.sql).</p>' : `<p class="red">${esc(l.message)}</p>`; return; }
  const at = t => `${dFull(tkDay(t))} ${tkHm(t)}`, sec = ms => `${String(((+ms || 0) / 1000).toFixed(1)).replace('.', ',')} soniya`;
  const R = new Map(rs.map(r => [r.k, r])), runs = l.filter(r => !r.note), start = l.find(r => r.note);
  const isRed = i => i.n < 0 || R.get(i.k)?.lvl === 'qizil';
  let h;
  if (!last) h = `<p>Hali bir marta ham o'tmagan${start ? ` (kuzatuv ${at(start.at)} da boshlangan)` : ''}. Birinchi tekshiruv kechasi, zaxira nusxadan keyin o'tadi.</p>`
    + (start && (Date.now() - new Date(start.at)) / 36e5 > 36 ? `<p class="red">36 soatdan beri bir marta ham o'tmagan: GitHub → Distributsiya_zahira → Actions → «Kunlik zaxira»da «Tungi tekshiruv» qadamini ko'ring.</p>` : '');
  else {
    const old = (Date.now() - new Date(last.at)) / 36e5 > 36;
    const [c, t] = old ? ['bad', 'Eskirgan'] : last.red ? ['bad', `Qizil: ${last.red}`] : last.yellow ? ['warn', `Sariq: ${last.yellow}`] : ['ok', 'Hammasi joyida'];
    const bad = (last.items || []).filter(i => i.n && R.has(i.k)).sort((a, b) => isRed(b) - isRed(a));
    h = `<p>Oxirgi tekshiruv: <b>${at(last.at)}</b> · ${last.total} ta qoida · ${sec(last.took_ms)} <span class="bdg ${c}">${t}</span></p>`
      + (old ? `<p class="red">Tekshiruv 36 soatdan beri o'tmagan: GitHub → Distributsiya_zahira → Actions → «Kunlik zaxira»da «Tungi tekshiruv» qadamini ko'ring.</p>` : '')
      + bad.map(i => {
        const r = R.get(i.k), ls = i.l || [];
        return `<div class="iss-al iss-${isRed(i) ? 'new' : 'explained'}"><b>${isRed(i) ? '🔴' : '🟡'} ${esc(r.m)}</b> — ${i.n < 0 ? 'tekshiruv ishlamadi' : `${i.n} ta`}
          <br><small class="mut">${esc(r.izoh)}</small>${ls.length ? `<ul style="margin:8px 0 0;padding-left:20px">${ls.map(x => `<li style="word-break:break-word">${esc(x)}</li>`).join('')}</ul>` : ''}
          ${i.n > ls.length ? `<p class="mut" style="margin:4px 0 0">… va yana ${i.n - ls.length} ta</p>` : ''}${i.k !== 'sanoq_farqi' ? '' : D.late?.length ? `<p style="margin:8px 0 0"><a class="btn sm pri" href="#ombor">Javob berish: «Ombor» (${D.late.length})</a></p>` : ls.some(x => /mashinada edimi yoki omborda, aytilmagan/.test(x)) ? '<p style="margin:8px 0 0">Savollarga javob berilgan: keyingi tungi tekshiruvda bu qatorlar yo\'qoladi.</p>' : ''}${CHKGO[i.k] && i.n > 0 ? `<p style="margin:8px 0 0"><a class="btn sm" href="#${CHKGO[i.k][0]}">${CHKGO[i.k][1]}ni ochish</a></p>` : ''}</div>`;
      }).join('')
      + `<p class="sub">Telegram: ${tgSent(last)}.</p>`;
  }
  const bot = D.settings.tg_bot, me = D.tg.get(S.me.id), on = !!(me?.linked || me?.tg_user_id);
  h += `<p>Sizning Telegram'ingiz: ${on ? '<span class="bdg ok">Ulangan</span> — natija har kecha shu yerga keladi.' : bot ? "<span class=\"bdg warn\">Ulanmagan</span> — natija Telegram'ga kelishi uchun bir marta ulang." : '<span class="bdg warn">Bot hali ulanmagan</span> (Sozlamalar → Telegram)'}</p>`
    + (!on && bot ? `<div id="tg_code"><button class="btn pri" data-a="tgLink">Telegram'ni ulash</button></div>` : '');
  const ln = new Map((last?.items || []).map(i => [i.k, i.n]));
  h += `<details class="pctl" style="margin-top:12px"><summary>Hamma qoidalar (${rs.length} ta)</summary><div class="scroll"><table class="stack"><thead><tr><th>Qoida</th><th>Nimani tekshiradi</th><th>Oxirgi natija</th></tr></thead><tbody>
    ${rs.map(r => { const n = ln.get(r.k); return `<tr><td><b>${esc(r.t)}</b> <span class="tag">${r.lvl}</span></td><td>${esc(r.izoh)}</td>
      <td>${n == null ? '—' : n < 0 ? '<span class="bdg bad">Ishlamadi</span>' : n ? `<span class="bdg ${r.lvl === 'qizil' ? 'bad' : 'warn'}">${n} ta</span>` : '<span class="bdg ok">Joyida</span>'}</td></tr>`; }).join('')}</tbody></table></div></details>`;
  if (runs.length) h += `<details class="pctl" style="margin-top:12px"><summary>Tarix (oxirgi ${runs.length} ta)</summary><div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th class="n">Qizil</th><th class="n">Sariq</th><th class="n">Vaqt</th><th>Telegram</th></tr></thead><tbody>
    ${runs.map(r => `<tr><td>${at(r.at)}</td><td class="n">${r.red ? `<b class="red">${r.red}</b>` : 0}</td><td class="n">${r.yellow}</td><td class="n">${sec(r.took_ms)}</td><td>${r.sent == null ? '—' : +r.tried > +r.sent ? `<span class="red">${r.tried} tadan ${r.sent} taga</span>` : `${r.sent} kishiga`}</td></tr>`).join('')}</tbody></table></div></details>`;
  el.innerHTML = h;
}
// what became of a run's message: not sent at all, nobody linked, Telegram refused it, or delivered
const tgSent = r => r.sent == null ? "bu tekshiruv haqida xabar yuborilmagan (GitHub'da TELEGRAM_BOT_TOKEN siri yo'q yoki tekshiruv qo'lda ishga tushirilgan)"
  : +r.tried > +r.sent ? `Telegram xabarni qabul qilmadi: ${r.tried} ta rahbardan ${r.sent} tasiga yetdi (GitHub'dagi TELEGRAM_BOT_TOKEN sirini tekshiring)`
  : +r.sent ? `xabar ${r.sent} kishiga yuborildi` : "xabar hech kimga yuborilmadi: rahbarning Telegram'i ulanmagan";

// deliveries the office closed without their photo (0025): when, who, which order, why
async function npFill() {
  let l; try { l = await q(sb.from('orders').select('id, no, client_id, total, status, delivered_at, delivered_by, nophoto_reason').neq('nophoto_reason', '')
    .gte('delivered_at', dayRange(addDays(today(), -60))[0]).order('delivered_at', { ascending: false }).limit(300)); } catch (e) { l = e; }
  const el = $('#nz_np'); if (!el) return;
  el.innerHTML = l instanceof Error ? `<p class="red">${esc(errText(l))}</p>` : !l.length ? '<p class="empty">Oxirgi 60 kunda ofis rasmsiz yetkazmagan</p>'
    : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim yopdi</th><th>Buyurtma</th><th class="n">Summa</th><th>Sababi</th></tr></thead><tbody>
      ${l.map(o => `<tr><td>${dFull(tkDay(o.delivered_at))} ${tkHm(o.delivered_at)}</td><td>${o.delivered_by ? esc(sName(o.delivered_by)) : '—'}</td><td><b>${esc(o.no)}</b> · ${esc(cName(o.client_id))}${o.status !== 'delivered' ? ' ' + badge(o.status) : ''}</td><td class="n">${fm(o.total)}</td><td>${esc(o.nophoto_reason)}</td></tr>`).join('')}</tbody></table></div>`;
}
const alogHtml = () => !HAS.alog ? '<p class="mut">Bazani yangilash kerak (18-arxiv.sql).</p>' : !D.alog.length ? "<p class=\"empty\">Hali hech narsa arxivga olinmagan</p>"
  : `<div class="scroll"><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th>Nima</th><th>Amal</th><th>Sababi</th></tr></thead><tbody>
    ${D.alog.slice(0, 300).map(r => `<tr><td>${dFull(tkDay(r.at))} ${tkHm(r.at)}</td><td>${r.actor ? esc(sName(r.actor)) : 'SQL Editor'}</td><td>${r.kind === 'staff' ? 'Xodim' : "Do'kon"}: <b>${esc(r.kind === 'staff' ? sName(r.obj_id) : cName(r.obj_id))}</b></td>
      <td>${r.action === 'archive' ? '<span class="bdg bad">Arxivga</span>' : '<span class="bdg ok">Qaytarildi</span>'}</td><td>${esc(r.reason || '—')}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>`;

/* ---------- Telegram: live location keeps arriving while the app is closed ---------- */
const tgLive = l => !!(l?.live_until && new Date(l.live_until) > Date.now());
const tgBadge = l => tgLive(l) ? `<span class="bdg ok">Jonli, ${hm(l.live_until)} gacha</span>` : (l?.linked || l?.tg_user_id) ? '<span class="bdg warn">Ulangan, jonli emas</span>' : '<span class="mut">Ulanmagan</span>';
const TG_HOW = "Telegram'da botni oching: qisqich (📎) → Joylashuv → «Jonli joylashuvni ulashish» → 8 soat.";
function tgAdmin() {
  const bot = D.settings.tg_bot, field = D.staff.filter(s => (s.role === 'agent' || s.role === 'driver') && s.active);
  return `<p class="sub">Agent va dostavshiklar Telegram'da jonli joylashuvni ulashsa, ilova yopiq bo'lsa ham ular xaritada ko'rinib turadi. Bot bir marta ulanadi: BotFather'da bot ochiladi, uning tokeni Supabase'ga sir sifatida kiritiladi (yo'riqnomada qadamma-qadam), keyin shu tugma bosiladi.</p>
    <p>${bot ? `Bot: <a href="https://t.me/${esc(bot)}" target="_blank" rel="noopener"><b>@${esc(bot)}</b></a> <span class="bdg ok">Ulangan</span>` : '<span class="bdg warn">Bot hali ulanmagan</span>'}</p>
    <div class="tools"><button class="btn${bot ? '' : ' pri'}" data-a="tgSetup">${bot ? 'Qayta ulash' : 'Botni ulash'}</button></div>
    ${bot ? `<div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th>Telegram</th><th></th></tr></thead><tbody>${field.map(s => { const l = D.tg.get(s.id); return `<tr><td><b>${esc(s.name)}</b> <span class="tag">${RL[s.role]}</span></td><td>${tgBadge(l)}</td><td>${l?.linked ? `<button class="btn sm" data-a="tgOff" data-id="${esc(s.id)}">Uzish</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="note">Xodim o'zi ulanadi: ilovadagi «Keldim» bo'limida «Telegram'ni ulash» tugmasini bosadi.</p>` : ''}`;
}
// on the staff member's own "Keldim" page
function tgCard() {
  const l = D.tg.get(S.me.id), bot = D.settings.tg_bot;
  if (!bot && !l?.tg_user_id) return '';
  const head = `<div class="sec tgc"><h2>Telegram orqali kuzatish</h2>`;
  if (l?.tg_user_id) return `${head}<p>${tgBadge(l)}</p>
    <p class="sub">${tgLive(l) ? "Ilovani yopsangiz ham ofis sizni xaritada ko'radi. Ish tugagach Telegram'da ulashishni to'xtating." : TG_HOW + ' Shunda ilova yopiq bo\'lsa ham ofis sizni xaritada ko\'radi.'}</p>
    <div class="tools">${bot ? `<a class="btn${tgLive(l) ? '' : ' pri'}" href="https://t.me/${esc(bot)}" target="_blank" rel="noopener">Botni ochish</a>` : ''}<button class="btn" data-a="tgOff">Uzish</button></div></div>`;
  return `${head}<p class="sub">Ilova yopiq bo'lsa ham ish vaqtida joylashuvingiz ofisga borib turishi uchun Telegram akkauntingizni bir marta ulang.</p>
    <div id="tg_code"><button class="btn pri" data-a="tgLink">Telegram'ni ulash</button></div></div>`;
}

/* ---------- sample data: made and removed on the server in one step each ---------- */
async function demoFill() {
  let n; try { n = await q(sb.rpc('demo_info')); } catch (e) { const b = $('#demo'); if (b) b.innerHTML = `<p class="red">${esc(errText(e))}</p>`; return; }
  const b = $('#demo'); if (!b) return;
  const has = n.staff || n.clients || n.orders, m0 = today().slice(0, 7), mp = shiftMonth(m0, -1);
  b.innerHTML = `<p class="sub">Hisobotlarni tekshirish uchun: o'tgan oyda (${monthName(mp)}) taxminan 300 mln, shu oyda (${monthName(m0)}, bugungacha) taxminan 400 mln so'mlik yetkazilgan buyurtmalar — agenti yo'q, joylashuvi belgilangan 400 tagacha haqiqiy do'koningizda (avval Sales Doctor agenti yozilmaganlari, omborga yaqinlari; ular kam bo'lsa — 150 ta sinov do'konida). Sinov xodimlari: 2 supervayzer, 6 agent, 4 dostavshik (GPS yo'li va yoqilg'isi bilan); tashriflar, to'lovlar, qaytarish va almashtirishlar, 2 aksiya va ruxsat bilan chegirma, kirim, xarajatlar va reja. Hammasi «sinov» belgisi bilan yoziladi va bitta tugma bilan o'chiriladi: do'konlar yana agentsiz qoladi. Sinov xodimlarining logini yo'q.</p>
    ${has ? `<p>Hozir bazada: <b>${fm(n.staff)}</b> ta sinov xodimi${n.clients ? `, <b>${fm(n.clients)}</b> ta sinov do'koni` : ''}${n.shops ? `, <b>${fm(n.shops)}</b> ta haqiqiy do'kon sinov agentlariga biriktirilgan` : ''}, <b>${fm(n.orders)}</b> ta buyurtma${n.s1 != null ? ` (${monthName(mp)}: ${fm(n.s1)}, ${monthName(m0)}: ${fm(n.s2)} so'm)` : ''}, <b>${fm(n.payments)}</b> ta to'lov.</p>
      <p class="mut" style="font-size:13px">Sinov ma'lumotlari turganda o'sha oylarni yopib, kassa va omborni sanab bo'lmaydi (ularning puli va mahsuloti qoldiqda): avval ularni o'chiring. Do'konlarga agentni ham o'chirgandan keyin biriktirgan ma'qul.</p><button class="btn danger" data-a="dmDrop">Sinov ma'lumotlarini o'chirish</button>`
      : `<button class="btn pri" data-a="dmMake">Sinov ma'lumotlarini yaratish</button>${D.products.some(p => p.active !== false && +p.price > 0) ? '' : '<p class="mut">Avval Ombor bo\'limida mahsulotlar va narxlarni kiriting.</p>'}`}`;
}
async function demoRun(btn, rpc, label) {
  await busy(btn, async () => {
    btn.textContent = label;
    let r = null; if (!(await write('demorun', { id: rpc }, (id, x) => { r = x; }))) return;
    if (r?.photos?.length) for (let i = 0; i < r.photos.length; i += 100) if (!(await write('photodel', { id: 'sinov', p: { paths: r.photos.slice(i, i + 100) }, part: "Sinov yozuvlari o'chirildi, rasmlarining bir qismi qoldi. " }, () => { }))) return;
    toast(rpc === 'make_demo' ? `Tayyor: ${fm(r.shops ?? r.clients)} ta do'kon, ${fm(r.orders)} ta buyurtma, ${fm(r.payments)} ta to'lov yaratildi` : `Sinov ma'lumotlari o'chirildi (${fm(r.rows)} ta yozuv)`);
    await saved(...ALL); render();
  });
}

/* ---------- closing months, freeing space ---------- */
const LIMITS = { db: 500 * 1048576, photos: 1024 * 1048576 }; // Supabase free plan
async function archFill(again = false) {
  if (!$('#arch')) return;
  if (again || !D.arch) try { await load('arch'); } catch (e) { const t = errText(e), b = $('#arch'); if (b) b.innerHTML = /^Internet aloqasi/.test(t) ? '<p class="mut">Yuklanmadi: internet qaytganda o\'zi chiqadi.</p>' : `<p class="red">${esc(t)}</p>`; return; }
  const b = $('#arch'); if (b && D.arch) { b.innerHTML = archHtml(); SEEN.arch = D.arch; }
}
function archHtml() {
  const a = D.arch, cur = today().slice(0, 7);
  const meter = (used, lim, label) => { const p = used / lim; return `<div class="fld" style="margin-bottom:12px"><span>${label}: <b>${fmBytes(used)}</b> / ${fmBytes(lim)} (${String(Math.round(p * 1000) / 10).replace('.', ',')}%)</span><div class="bar"><i class="${p > .85 ? 'bad' : p > .6 ? 'warn' : 'ok'}" style="width:${Math.max(.5, Math.min(100, p * 100))}%"></i></div></div>`; };
  return `<p class="sub">Bepul tarifda baza 500 MB, rasmlar 1 GB gacha sig'adi. Eng ko'p joyni rasmlar egallaydi.</p>
    ${meter(+a.db, LIMITS.db, 'Baza')}${meter(+a.photos, LIMITS.photos, `Rasmlar (${fm(a.photo_n)} ta)`)}
    ${a.months.length ? `<table class="stack" style="margin-top:8px"><thead><tr><th>Oy</th><th class="n">Buyurtmalar</th><th class="n">To'lovlar</th><th class="n">Tashriflar</th><th class="n">Rasmlar</th><th>Holat</th><th></th></tr></thead><tbody>
    ${a.months.map(x => { const closed = !!x.closed_at, m = esc(x.month); return `<tr><td><b>${monthName(x.month)}</b></td><td class="n">${fm(x.orders)}</td><td class="n">${fm(x.payments)}</td><td class="n">${fm(x.visits)}</td><td class="n">${x.photo_n ? `${fm(x.photo_n)} ta · ${fmBytes(+x.photo_bytes)}` : '—'}</td>
      <td>${closed ? `<span class="bdg ok">Yopilgan</span> <small>${tm(x.closed_at)}${x.closed_by ? ' · ' + esc(sName(x.closed_by)) : ''}</small>` : x.month < cur ? '<span class="mut">Ochiq</span>' : x.month === cur ? '<span class="mut">Joriy oy</span>' : ''}</td>
      <td><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-a="xlsx" data-id="${m}">Excel</button>${!closed && x.month < cur ? `<button class="btn sm" data-a="arClose" data-id="${m}">Oyni yopish</button>` : ''}${closed ? `<button class="btn sm" data-a="arOpen" data-id="${m}">Qayta ochish</button>` : ''}${closed && x.photo_n ? `<button class="btn sm danger" data-a="arPhotos" data-id="${m}">Rasmlarni o'chirish</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Hali yozuvlar yo\'q</p>'}
    <p class="mut" style="font-size:14px;margin-top:12px"><b>Oyni yopish:</b> tugagan oyning buyurtma, to'lov, xarajat, kirim, kassa topshirish va tashriflarini hech kim o'zgartira olmaydi, orqa sana bilan yangi yozuv ham qo'shib bo'lmaydi. Hisobotlar va qarzlar o'zgarmaydi; kerak bo'lsa, oyni qayta ochasiz.<br>
    <b>Rasmlarni o'chirish</b> (faqat yopilgan oy uchun) joy bo'shatadi: tashrif va yetkazish yozuvlari, vaqti va GPS ma'lumoti qoladi, faqat rasm o'chadi. Avval oyni Excel'ga yuklab oling.</p>`;
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const REFL = ['ref', 'clients', 'chains', 'reasons', 'boxes', 'exps', 'boxrep', 'pnl'], yn = v => [!!v, v ? 'ha' : "yo'q"];
const refN = (k, x) => (k === 'chains' ? chNorm(x.name) : (x.name || '').trim()).toLowerCase();
writes({
  // the lists of names: in one list there is only one of a name
  refnew: { t: "Ro'yxatga qo'shish", tbl: k => REF[k].tbl, lists: REFL, txt: x => x.name, see: x => ({ Nomi: x.name }), about: (x, w) => refN(w.c, x) === refN(w.c, w.p), says: e => noDup(e), fix: "Nomini ro'yxatdagi «O'zgartirish»da tuzatasiz." },
  reffix: { step: 1, t: "Ro'yxatdagi yozuvni o'zgartirish", tbl: k => REF[k].tbl, lists: REFL, txt: x => x.name, says: e => noDup(e), see: x => ({ Nomi: x.name, "O'rni": +x.sort, Faol: yn(x.active) }), fix: "Ro'yxatdan qayta oching." },
  refdel: { step: 1, gone: 1, t: "Ro'yxatdan o'chirish", tbl: k => REF[k].tbl, lists: REFL, of: id => Object.values(REF).flatMap(R => R.rows()).find(x => x.id === id)?.name || '' },
  setup: { step: 1, t: 'Sozlamalar', tbl: 'settings', lists: ['settings'], row: w => ({ ...w.p, updated_at: new Date().toISOString() }), of: () => '', who: () => null, fix: "Bazadagisini ko'rish uchun boshqa bo'limga o'tib qayting, keyin qaytadan yozing.",
    see: x => ({ Nomi: x.company || '', 'Masofa, m': +x.checkin_radius, Ombor: [x.depot_lat == null ? '' : `${+x.depot_lat}, ${+x.depot_lng}`][0], 'Yetkazishda rasm': yn(x.photo_deliver), 'Agent narxi': yn(x.agent_price) }) },
  mclose: { step: 1, make: 1, t: 'Oyni yopish', lists: ['closed'], rpc: 'close_month', arg: w => ({ m: w.id }), look: m => sb.from('closed_months').select('*').eq('month', m).maybeSingle(), at: x => x.closed_at, who: x => x.closed_by, of: m => monthName(m) },
  mopen: { step: 1, gone: 1, t: 'Oyni qayta ochish', lists: ['closed', 'arch'], rpc: 'reopen_month_was', arg: (w, old) => ({ m: w.id, was: old?.closed_at ?? null }), look: m => sb.from('closed_months').select('*').eq('month', m).maybeSingle(), of: m => monthName(m) },
  rqclose: { step: 1, t: 'Xabarni yopish', tbl: 'shop_requests', lists: ['reqs'], rpc: 'shop_request_set', arg: w => ({ rid: w.id, st: 'done' }), act: x => x.status !== 'new', at: x => x.done_at, who: x => x.done_by, txt: x => cName(x.client_id) },
  tgsdel: { step: 1, gone: 1, t: "Do'kon botidan uzish", tbl: 'client_tg', key: 'tg_user_id', lists: ['shoptg'] },
  // sent again they do no harm: the same prices (each written only over the one that was seen), a new code instead of the old one, a photo that is gone already
  prices: { step: 1, free: 1, t: 'Narxlar', lists: ['ref', 'products'], ops: ['insert product_prices', 'update product_prices', 'delete product_prices', 'update products'],
    send: (k, w) => wCells(w.p.map(x => wCell(k, x.t, x.key, x.was, x.now))) },
  tgsetup: { step: 1, free: 1, t: 'Botni ulash', lists: ['settings'], fn: 'telegram', arg: () => ({ action: 'setup' }) },
  tglink: { step: 1, free: 1, t: "Telegram kodi", lists: ['tg'], rpc: 'tg_link_code', arg: () => undefined },
  tgoff: { step: 1, free: 1, t: "Telegram'ni uzish", lists: ['tg'], rpc: 'tg_unlink', arg: w => w.p },
  tgscode: { step: 1, free: 1, t: "Do'kon kodi", lists: [], rpc: 'shop_tg_code', arg: w => ({ cid: w.id }) },
  demorun: { step: 1, free: 1, t: "Sinov ma'lumotlari", lists: [], ops: ['make_demo', 'drop_demo'], send: (k, w) => k.rpc(w.id),
    says: (e, row, w) => /statement timeout|canceling statement/i.test(e.message) ? `Bazada vaqt yetmadi. Supabase → SQL Editor'da «${w.id === 'make_demo' ? '11-sinov-yaratish' : '12-sinov-ochirish'}.sql» faylini ishga tushiring.` : '' },
  photodel: { step: 1, free: 1, t: "Rasmlarni o'chirish", lists: [], ops: ['remove photos', 'photos_forgotten'],
    send: (k, w) => w.p.m ? k.rpc('photos_forgotten', { m: w.p.m }) : k.storage.from('photos').remove(w.p.paths).then(r => r.error?.status ? { ...r, status: +r.error.status } : r) },
});
buttons({
  // Telegram
  async tgSetup(id, b) { await busy(b, async () => { await write('tgsetup', { id: 'bot' }, async (x, r) => { toast(`Bot ulandi: @${r.bot}`); await saved('settings'); render(); }); }); },
  async tgLink(id, b) {
    await busy(b, () => write('tglink', { id: S.me.id }, (x, code) => {
      const bot = D.settings.tg_bot, box = $('#tg_code'); if (!box) return;
      box.innerHTML = `<p>Kodingiz: <b class="tgcode">${esc(code)}</b> <span class="mut">(15 daqiqa amal qiladi)</span></p>
        <p class="sub">Tugmani bosing va Telegram'da «Start» (yoki «Boshlash») ni bosing. Agar ochilmasa, botga shu 6 ta raqamni yozib yuboring.</p>
        <a class="btn pri" href="https://t.me/${esc(bot)}?start=${esc(code)}" target="_blank" rel="noopener">Telegram'da ochish</a>`;
    }));
  },
  async tgOff(id, b) {
    const other = id && id !== S.me.id;
    if (!await ask(other ? `${sName(id)} ning Telegram akkaunti ilovadan uzilsinmi? Uning jonli joylashuvi kelmay qoladi.` : "Telegram akkauntingiz ilovadan uzilsinmi? Jonli joylashuvingiz ofisga kelmay qoladi.")) return;
    await busy(b, () => write('tgoff', { id: id || S.me.id, c: id || S.me.id, p: other ? { sid: id } : {} }, async () => { toast('Uzildi'); await saved('tg'); render(); }));
  },
  // sample data
  async dmMake(id, b) { if (await ask("Sinov ma'lumotlari yaratilsinmi? 12 ta sinov xodimi va o'tgan hamda shu oyning savdosi (taxminan 300 + 400 mln so'm, GPS yo'llari bilan) qo'shiladi. Agenti yo'q haqiqiy do'konlar (400 tagacha) vaqtincha sinov agentlariga biriktiriladi. Keyin bitta tugma bilan o'chirasiz.")) demoRun(b, 'make_demo', 'Yaratilmoqda…'); },
  async dmDrop(id, b) { if (await ask("Barcha sinov ma'lumotlari o'chirilsinmi? Sinov xodimlari va do'konlari, sinov buyurtma, to'lov, qaytarish, tashrif, GPS yo'llari, xarajat va kirimlari o'chadi; sinov do'konlariga siz kiritganlaringiz ham. Sinov agentlariga biriktirilgan haqiqiy do'konlar yana agentsiz qoladi: do'konning o'zi va siz kiritgan haqiqiy yozuvlar qoladi. Buni qaytarib bo'lmaydi.")) demoRun(b, 'drop_demo', "O'chirilmoqda…"); },
  arClose: (m, b) => busy(b, async () => {
    // cash differences of the month that are not settled yet: the owner should see them before closing. (This page shows none of them: what is not fresh is read first)
    if ((await freshen('iss', 'boxes', 'counts')).length) throw new Error(`«Farqlar» ro'yxati yuklanmadi, ${monthName(m)} yopilmadi: birozdan keyin yana bosing.`);
    const mi = D.iss.filter(x => x.date.startsWith(m)), old = issCarry(m + '-01').filter(x => x.status !== 'resolved'), w = mi.filter(x => x.status !== 'resolved'), r = w.filter(x => x.status === 'new').length;
    const sh = kamTxt(kamOf(mi)), ov = sum(mi.filter(x => issDiff(x) > 0), x => issDiff(x)), fines = sum(mi, issFine);
    const line = x => { const d = issDiff(x), who = [x.driver_id ? sName(x.driver_id) : isMol(x) && whoOf(x), x.agent_id && sName(x.agent_id), x.taker_id && 'qabul qildi ' + sName(x.taker_id)].filter(Boolean).join(', ');
      return `• ${dFull(x.date)}, ${issWhere(x)}: ${noCost(x) ? "tannarx yo'q" : !d ? isGoods(x) ? "mol hisobi to'liq" : 'pul olib kelingan' : `${d > 0 ? 'ortiqcha' : isBox(x) || isGoods(x) && !isMol(x) ? 'kamomad' : x.lost_id ? "yo'qolgan" : isMol(x) ? 'mol hali mashinada,' : 'hali yetishmaydi'} ${fm(Math.abs(d))}`}${who ? ' — ' + who : ''} (${IST[x.status][1].toLowerCase()}${issFine(x) ? `, jarima ${fm(issFine(x))} — ${sName(x.fine_staff)}` : ''})`; };
    const top = [...mi].sort((a, b) => issDiff(a) - issDiff(b)).slice(0, 8);
    // the salaries of the month (0040): what is taken and what is owed on stays so once it is closed
    let pw = ''; if (oyM(m)) {
      let l; try { l = (await q(sb.rpc('salary_report', { m }))).map(x => ({ ...payOf(x), id: x.staff_id })); } catch (e) { throw new Error(`Ish haqi hisobi yuklanmadi, ${monthName(m)} yopilmadi: birozdan keyin yana bosing. (${e.message})`); }
      const T = k => sum(l, x => x[k]), dl = l.filter(x => x.debt > 0.004).sort((a, b) => b.debt - a.debt), rest = sum(l.filter(x => x.rest > 0.5), x => x.rest);
      if (T('all') || T('held') || dl.length) pw = `\n\nIsh haqi, ${monthName(m)}: hisoblandi ${dfSum(T('all'))}, ushlandi ${dfSum(T('held'))} so'm${rest ? `, hali to'lanmagan ${dfSum(rest)} so'm` : ''}. ${dl.length ? `Keyingi oyga qarz: ${dl.slice(0, 5).map(x => `${sName(x.id)} — ${dfSum(x.debt)}`).join(', ')}${dl.length > 5 ? ` va yana ${dl.length - 5} kishi` : ''}. ` : ''}Yopilgach, bu oy ushlangani, jarimalari va ish kunlari o'zgarmaydi.`;
    }
    const iw = mi.length ? `\n\nFarqlar, ${monthName(m)}: kamomad ${sh || "yo'q"}; ortiqcha ${fm(ov)} so'm${fines ? `, jarimalar ${fm(fines)} so'm${HAS.oy ? " (farq kuni bo'yicha)" : ''}` : ''}.\n${top.map(line).join('\n')}${mi.length > top.length ? `\n… yana ${mi.length - top.length} ta — «Farqlar»da` : ''}${w.length ? `\nDiqqat: ${w.length} ta farq hal qilinmagan (${r} qizil, ${w.length - r} sariq). Yopilgandan keyin ham sabab, jarima va «hal qilindi» yoziladi${HAS.oy ? " (yangi jarima yozilgan oyning ish haqidan ushlanadi)" : ''}.` : ''}` : '', io = old.length ? `\n\nOldingi oylardan hali ochiq: ${old.length} ta (bu oy jamiga kirmaydi).\n${old.slice(0, 4).map(x => `${line(x).replace(/\)$/, '')}, ${issSince(x)})`).join('\n')}${old.length > 4 ? `\n… yana ${old.length - 4} ta — «Farqlar»da` : ''}` : '';
    if (!(await ask(`${monthName(m)} yopilsinmi? Shundan keyin bu oyning buyurtma, to'lov, xarajat, kirim va tashriflarini hech kim o'zgartira olmaydi, orqa sana bilan yozuv ham qo'shib bo'lmaydi. Kerak bo'lsa, oyni qayta ochishingiz mumkin.${iw}${io}${pw}`))) return;
    await write('mclose', { id: m }, async (x, r, was) => { if (!was) toast(`${monthName(m)} yopildi`); await saved('closed'); await archFill(true); }); }),
  arOpen: (m, b) => busy(b, async () => { const old = SEEN.arch?.months.find(r => r.month === m);
    if (!(await ask(`${monthName(m)} qayta ochilsinmi? Bu oyning yozuvlarini yana o'zgartirish mumkin bo'ladi.`))) return;
    try { await write('mopen', { id: m, old }, async (x, r, was) => { if (!was) toast(`${monthName(m)} qayta ochildi`); await saved('closed'); await archFill(true); }); }
    catch (e) { await archFill(); throw e; } }),   // what is there now is shown, whatever is being typed above it
  arPhotos: (m, b) => busy(b, async () => {
    const x = D.arch?.months.find(r => r.month === m); if (!x?.photo_n) return;
    if (!(await ask(`${monthName(m)}ning ${fm(x.photo_n)} ta rasmi (${fmBytes(+x.photo_bytes)}) butunlay o'chirilsinmi? Tashrif va yetkazish yozuvlari qoladi, faqat rasmlar o'chadi. Buni qaytarib bo'lmaydi.`))) return;
    const paths = (await all(() => sb.from('visits').select('id, photo').gte('date', m + '-01').lt('date', shiftMonth(m, 1) + '-01').order('id'))).map(v => v.photo).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) { if (!(await write('photodel', { id: m, p: { paths: paths.slice(i, i + 100) }, part: i ? `${fm(i)} ta rasm o'chirildi, qolgani noma'lum. ` : '' }, () => { }))) return; b.textContent = `${fm(Math.min(i + 100, paths.length))} / ${fm(paths.length)}`; }
    await write('photodel', { id: m, p: { m }, part: "Rasmlar o'chirildi, ro'yxati hali tozalanmadi. " }, async (x, n) => { toast(`${fm(n)} ta rasm o'chirildi`); await archFill(true); }); }),
  // reference lists
  refAdd: (k, b) => busy(b, async () => {
    const R = REF[k], name = k === 'chains' ? chNorm($('#rn_' + k).value) : $('#rn_' + k).value.trim(); if (!name) return toast('Nomini yozing', 1);
    if (R.rows().some(r => (k === 'chains' ? chNorm(r.name) : r.name).toLowerCase() === name.toLowerCase()) && !wOpen('refnew')) return toast(`«${name}» ro'yxatda bor`, 1);   // (his own, whose answer was lost: write() says that it is there)
    await write('refnew', { c: k, p: { name, sort: R.rows().length + 1, ...(R.kind ? { kind: R.kind } : {}) } }, async () => { toast(`Qo'shildi: ${name}`); await saved(...refLoad(k)); render(); }); }),
  refEdit: key => refSheet(key),
  refSave: (key, b) => busy(b, async () => {
    const [k, id] = key.split('|'), R = REF[k], name = k === 'chains' ? chNorm($('#rf_n').value) : $('#rf_n').value.trim(); if (!name) return toast('Nomini yozing', 1);
    if (R.rows().some(r => r.id !== id && (k === 'chains' ? chNorm(r.name) : r.name).toLowerCase() === name.toLowerCase())) return toast(`«${name}» ro'yxatda bor`, 1);
    await write('reffix', { id, c: k, p: { name, sort: parseInt($('#rf_s').value, 10) || 99, active: $('#rf_a').checked }, old: S.was }, async (x, r, was) => { closeSheet(); if (!was) toast('Saqlandi'); await saved(...refLoad(k)); render(); }); }),
  refDel: (key, b) => busy(b, async () => {
    const [k, id] = key.split('|'), R = REF[k], r = R.rows().find(x => x.id === id); if (!(await ask(r ? `«${r.name}» ro'yxatdan o'chirilsinmi?` : "Bu yozuv ro'yxatdan o'chirilsinmi?"))) return;
    await write('refdel', { id, c: k }, async (x, y, was) => { closeSheet(); if (!was) toast("O'chirildi"); await saved(...refLoad(k)); render(); }); }),
  ppSave: (id, b) => ppSave(b),
  omAll() { const v = $('#om_all')?.value.trim(); if (!(amt(v) > 0)) { $('#om_all')?.focus(); return toast('Chegarani musbat son bilan yozing', 1); } for (const i of $$('.omi')) i.value = fmi(amt(v)); toast("Qo'yildi: «Narxlarni saqlash»ni bosing"); },
  zSave: (id, b) => busy(b, async () => {
    const dep = parseLoc($('#z_dep').value); if (dep === undefined) return toast("Ombor joylashuvini o'qib bo'lmadi", 1);
    const r = Math.round(+$('#z_r').value); if (!(r >= 10 && r <= 500)) return toast('Masofa 10 dan 500 metrgacha bo\'lsin', 1);
    const row = { company: $('#z_co').value.trim() || null, checkin_radius: r, depot_lat: dep?.[0] ?? null, depot_lng: dep?.[1] ?? null, photo_deliver: $('#z_ph').checked, agent_price: $('#z_ap').checked };
    wFresh('setup', SEEN.settings);
    await write('setup', { id: '1', p: row, old: SEEN.settings }, async (x, y, was) => {
    D.settings = { ...D.settings, ...row };   // written: true on the screen too, even if it is not read again now
    if (!was) toast('Saqlandi'); await saved('settings'); $('#cname').textContent = D.settings.company || 'Distributsiya'; render(); });
  }),
  // shops in Telegram
  rqOrder: (id, b) => busy(b, async () => { const r = D.reqs.find(x => x.id === id); if (!r) return;
    const { data: now } = await sb.from('shop_requests').select('status').eq('id', id).maybeSingle();
    if (now && now.status !== 'new') { toast("Bu xabar bo'yicha buyurtma allaqachon yozilgan", 1); await load('reqs'); return render(); }
    orderSheet('', { client_id: r.client_id, req: r.id, note: r.text }); }),
  rqClose: (id, b) => busy(b, () => write('rqclose', { id, c: D.reqs.find(x => x.id === id)?.client_id, ok: 'Xabar yopildi' }, async () => { await saved('reqs'); render(); })),
  cTg: (id, b) => busy(b, async () => { await load('shoptg'); tgShopSheet(id); }),
  tgsCode: (id, b) => busy(b, () => write('tgscode', { id, c: id }, (x, code) => {
    if (!$('#tg_code')) return; const c = M.clients.get(id), link = `https://t.me/${D.settings.tg_bot}?start=${code}`;
    S.tgs = { cid: id, text: `«${c?.name || ''}» do'konini Telegram botga ulash: ${link}\nYoki botga shu kodni yuboring: ${code}\nKod bir kishi uchun, 3 kun amal qiladi.` };
    $('#tg_code').innerHTML = `<div class="note" style="margin:10px 0 0"><p style="margin:0">Ulash kodi (bir kishi uchun, 3 kun amal qiladi; ikkinchi kishiga yangi kod oling):</p><p style="font-size:28px;font-weight:700;letter-spacing:3px;margin:6px 0">${esc(code)}</p>
      <p style="margin:0;word-break:break-all"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></p>
      <p class="mut" style="margin:6px 0 0;font-size:13px">Havolani do'kon egasiga yuboring: u bossa, bot ochiladi va do'kon o'zi ulanadi. Yangi kod olinsa, eskisi ishlamaydi.</p>
      <div class="tools" style="margin-top:8px">${navigator.share ? '<button class="btn sm pri" data-a="tgsShare">Yuborish</button>' : ''}<button class="btn sm" data-a="tgsCopy">Nusxa olish</button></div></div>`;
  })),
  tgsShare: () => navigator.share?.({ text: S.tgs?.text || '' }).catch(() => { }),
  tgsCopy: () => navigator.clipboard?.writeText(S.tgs?.text || '').then(() => toast('Nusxa olindi'), () => toast("Nusxa olib bo'lmadi: matnni qo'lda belgilang", 1)),
  tgsDel: (id, b) => busy(b, async () => { const cid = S.tgs?.cid; if (!(await ask("Bu odam do'kon botidan uzilsinmi?"))) return; await write('tgsdel', { id, c: cid }, async (x, y, was) => { if (!was) toast('Uzildi'); await saved('shoptg'); if (cid) tgShopSheet(cid); }); }),
});
changing({
  '#nz_d': t => { S.f.nz.d = t.value; fixDay(); mvFill(); },
});
loaders({
  // closed months are read-only; sizes and per-month counts only for the owner, and only on the Settings screen
  closed: async () => { D.closed = new Set((await q(sb.from('closed_months').select('month'))).map(r => r.month)); },
  arch: async () => { if (S.role !== 'rahbar') return; D.arch = await q(sb.rpc('archive_info')); },
  settings: async () => { D.settings = (await q(sb.from('settings').select('*').eq('id', 1).maybeSingle())) || {}; HAS.road = 'road_k' in D.settings; HAS.oy = !!D.settings.fines_from && !D.settings.oylik_orqaga; },
  // reference lists: territories, shop categories, price types and their prices
  // (until the database update is run these tables do not exist: the app then works as before, without them)
  ref: async () => {
    try {
      const [t, c, pt, pp] = await Promise.all([q(sb.from('territories').select('*').order('sort').order('name')), q(sb.from('client_categories').select('*').order('sort').order('name')),
        q(sb.from('price_types').select('*').order('sort').order('name')), all(() => sb.from('product_prices').select('*').order('price_type_id').order('product_id'))]);
      D.terr = t; D.cats = c; D.ptypes = pt; D.pp = new Map(pp.map(r => [r.price_type_id + '|' + r.product_id, +r.price])); M.cats = new Map(c.map(x => [x.id, x])); HAS.ref = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('ref', e); D.terr = []; D.cats = []; D.ptypes = []; D.pp = new Map(); M.cats = new Map(); HAS.ref = false; }
  },
  // reason lists and returns (until the database update is run they do not exist: built-in lists, no returns). Is it the base of the counts (0039)? Its own table says so, not its lists: a person
  // may delete every reason of a list. The office is asked once, until it is there
  reasons: async () => { try {
      const [l, sq] = await Promise.all([q(sb.from('reasons').select('*').order('sort').order('name')), HAS.sq || !isBoss() ? HAS.sq : q(sb.from('count_fixes').select('id').limit(1)).then(() => true, e => { if (!noTbl(e)) throw e; return false; })]);
      D.reasons = l; HAS.ret = true; HAS.sq = sq; } catch (e) { if (!noTbl(e)) throw e; console.warn('reasons', e); D.reasons = []; HAS.ret = false; } },
  // shops in Telegram: their unanswered messages (not for drivers), and who of each shop is linked
  reqs: async () => { if (S.role === 'driver') return; try { D.reqs = (await q(sb.from('shop_requests').select('*').eq('status', 'new').order('created_at', { ascending: false }).limit(300))).reverse(); HAS.shop = true; } catch (e) { if (!noTbl(e)) throw e; D.reqs = []; } },
  shoptg: async () => {
    try { const m = new Map(); for (const r of await all(() => sb.from('client_tg').select('*').order('linked_at').order('tg_user_id'))) { if (!m.has(r.client_id)) m.set(r.client_id, []); m.get(r.client_id).push(r); } D.shopTg = m; HAS.shop = true; }
    catch (e) { if (!noTbl(e)) throw e; D.shopTg = new Map(); HAS.shop = false; }
  },
  watch: async () => { if (S.role !== 'rahbar') return; try { D.watch = await q(sb.rpc('watch_info')); HAS.watch = !!D.watch; } catch (e) { if (!noTbl(e)) throw e; console.warn('watch', e); D.watch = null; HAS.watch = false; } },
  tg: async () => {
    const r = isBoss() ? await q(sb.rpc('tg_status')) : await q(sb.from('tg_links').select('*').eq('staff_id', S.me.id));
    D.tg = new Map(r.map(x => [x.staff_id, x]));
  },
});

export { notifyShop, myShop, reqsHtml, watchAlert, watchTick, tgLive, tgBadge, tgCard };
