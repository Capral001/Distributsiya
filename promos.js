import { $, $$, esc, fm, fmi, num, amt0, sum, today, addDays, dFull, tm, opts, RL, S, D, HAS, M, VIEWS, buttons, writes, loaders, typing, changing } from './base.js';
import { sb, sheet, sbox, isBoss, sName, cName, ptOf, priceOf, noTbl, q, all, write, wSaw, wWho, wDay, wSum, toast, ask, openSheet, closeSheet, shHead, busy, saved, ready, render } from './core.js';
import { ST, pShort, itemsOf, orderSheet } from './orders.js';
import { pc1, hiOf, cntBy, xulBox } from './reports.js';

/* ---------- promotions, free goods, permissions (stage 10) ---------- */
const ZERO = '00000000-0000-0000-0000-000000000000';
const pctS = v => String(+(+v || 0).toFixed(2));
const promoLive = (pm, d = today()) => !!pm.active && (!pm.d1 || d >= pm.d1) && (!pm.d2 || d <= pm.d2);
// the promotions an order is worked out from (as the server's promo_snap): a saved order keeps those of the day it was taken,
// plus any given later outside their conditions; a new order takes today's
function promoPool(o, forced = []) {
  if (!o) return D.promos.filter(p => promoLive(p));
  const snap = o.promo_snap || [], has = new Set(snap.map(p => p.id));
  return [...snap, ...D.promos.filter(p => forced.includes(p.id) && !has.has(p.id))];
}
// a promotion is for this shop (forced: given by a permission, its price type and shop category do not matter)
function promoOk(pm, c, f) {
  if (f) return true;
  const pt = ptOf(c)?.id || ZERO, pts = pm.price_types || [], cats = pm.categories || [];
  return (!pts.length || pts.includes(pt)) && (!cats.length || (!!c?.category_id && cats.includes(c.category_id)));
}
// the same rule as the server's order_promo_apply: a line's price (the best percent or the permitted one, never both)
// and its free goods; lines: [{pid, qty, base, bonus}]
function promoCalc(cid, pool, lines, { disc = 0, forced = [], bm = false } = {}) {
  // the price after a percent, rounded half up to tiyins as Postgres does (base × (100 − p) is exact in decimals)
  const c = M.clients.get(cid), out = new Map(), got = [], disc2 = (b, p) => Math.round(+(b * (100 - p)).toFixed(6)) / 100;
  for (const l of lines) {
    let best = 0, bp = null;
    for (const pm of pool) if (pm.kind === 'pct' && (!(pm.products || []).length || pm.products.includes(l.pid))) {
      const f = forced.includes(pm.id);
      if (promoOk(pm, c, f) && +pm.pct > best && (f || ((pm.min_price == null || l.base >= +pm.min_price) && (pm.min_qty == null || l.qty >= +pm.min_qty)))) { best = +pm.pct; bp = pm; }
    }
    const price = disc2(l.base, Math.max(best, disc));
    out.set(l.pid, { price, bonus: bm ? l.bonus || 0 : 0 });
    if (best > 0 && best >= disc && l.qty > 0) got.push({ pm: bp, pid: l.pid, q: 0, a: l.qty * (l.base - price) });
  }
  if (bm) return { out, got };
  const add = (pm, pid, g) => { if (!out.has(pid)) out.set(pid, { price: priceOf(pid, cid), bonus: 0 }); out.get(pid).bonus += g; got.push({ pm, pid, q: g, a: 0 }); };
  for (const pm of [...pool].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || (a.id < b.id ? -1 : 1))) {
    if (pm.kind === 'pct') continue;
    const f = forced.includes(pm.id); if (!promoOk(pm, c, f)) continue;
    const cap = g => pm.max_gift != null ? Math.min(g, +pm.max_gift) : g, okP = l => f || pm.min_price == null || l.base >= +pm.min_price;
    if (pm.kind === 'each') { // the limit is per order: counted over its lines, in the server's order (by product id)
      let gt = 0;
      for (const l of [...lines].sort((a, b) => a.pid < b.pid ? -1 : 1)) if ((pm.products || []).includes(l.pid) && l.qty > 0 && okP(l)) {
        const g0 = Math.floor(l.qty / +pm.step) * +pm.gift_qty, g = pm.max_gift != null ? Math.min(g0, +pm.max_gift - gt) : g0;
        if (g > 0) { gt += g; add(pm, l.pid, g); }
      }
    }
    else if (pm.gift_product) {
      const qv = pm.kind === 'set' ? sum(lines.filter(l => (pm.products || []).includes(l.pid) && okP(l)), l => l.qty)
        : sum(lines.filter(l => !(pm.products || []).length || pm.products.includes(l.pid)), l => l.qty * (out.get(l.pid)?.price ?? l.base));
      const g = cap(Math.floor(qv / +pm.step) * +pm.gift_qty); if (g > 0) add(pm, pm.gift_product, g);
    }
  }
  return { out, got };
}
// what the free goods and discounts on screen are worked out from: the order being delivered, or the order editor's choices
function promoCtx() {
  // a delivery is counted by the order's own terms: whether the list of promotions has come to this phone does not matter
  if (S.dl && $('#ph_cam')) {
    const o = S.dl.o; if (!o || !itemsOf(o).some(i => i.base_price != null)) return null; // an order from before promotions stays as it was
    return { cid: o.client_id, pool: o.promo_snap || [], disc: +o.disc_pct || 0, forced: o.promos_forced || [], bm: !!o.bonus_manual, dl: true,
      base: new Map(itemsOf(o).map(i => [i.product_id, +(i.base_price ?? i.price)])), bon: new Map(itemsOf(o).map(i => [i.product_id, +i.bonus || 0])),
      rev: new Map(itemsOf(o).filter(i => i.price_kind === 'optom' && i.reg_price != null && i.opt_min != null).map(i => [i.product_id, [+i.opt_min, +i.reg_price]])) };
  }
  if (!HAS.promo || !S.od || S.od.ret || S.od.ro || !$('#o_promo')) return null;
  const forced = $$('.o_pf', sbox).filter(x => x.checked).map(x => x.value);
  return { cid: S.od.client_id || S.od.pcid, pool: promoPool(S.od.o, forced), disc: num($('#o_disc')?.value), forced, bm: !!$('#o_bm')?.checked };
}
const gotText = got => { const m = new Map(); for (const g of got) { const k = (g.pm?.id || '') + '|' + g.pid, x = m.get(k) || { ...g, q: 0, a: 0 }; x.q += g.q; x.a += g.a; m.set(k, x); }
  return [...m.values()].map(g => `${esc(g.pm?.name || 'Bonus')}: ${g.q ? `+${fm(g.q)} × ${esc(pShort(g.pid))}` : `−${fm(g.a)} so'm`}`).join(' · '); };
function promoShow(pc) {
  const pv = r => { const pi = $('.pr', r); return amt0(pi?.dataset.v ?? pi?.value) || 0; }; // data-v: the exact price behind a rounded one
  // delivering: a wholesale line below the threshold it reached goes back to the price it had without it (as the server does)
  const lines = $$('.it', sbox).map(r => { const pid = r.dataset.p, qty = num($('.q', r).value), rv = pc.dl ? pc.rev?.get(pid) : null, back = !!rv && qty < rv[0];
    return { pid, r, qty, rv, back, base: pc.dl ? (back ? rv[1] : pc.base.get(pid) ?? pv(r)) : pv(r), bonus: pc.dl ? pc.bon.get(pid) || 0 : num($('.bq', r)?.value) }; });
  const res = promoCalc(pc.cid, pc.pool, lines, pc); let t = 0;
  for (const l of lines) {
    const x = res.out.get(l.pid), b = x.bonus, pr = x.price;
    l.r.classList.toggle('has', l.qty !== 0 || b > 0);
    const bn = $('.bn', l.r); if (bn) bn.innerHTML = [b > 0 ? `<b>+${fm(b)} bonus</b>` : '', l.qty > 0 && pr < l.base - 0.004 ? `${pctS((1 - pr / l.base) * 100)}% chegirma: ${fm(pr)} so'm` : '',
      l.back ? `<span class="red">${fm(l.rv[0])} ${esc(M.products.get(l.pid)?.unit || 'dona')}dan kam: optom emas, ${fm(l.rv[1])} so'm</span>` : l.rv ? 'Optom narx' : ''].filter(Boolean).join(' · ');
    l.r.dataset.gb = b;   // the free goods of the line as they come out now: a delivery looks at them too (orders.js: kamLess)
    if (pc.dl) { const pi = $('.pr', l.r); if (pi) { pi.value = fmi(pr); if (pr % 1) pi.dataset.v = pr; else pi.removeAttribute('data-v'); } }
    t += l.qty * pr;
  }
  const hs = pc.dl || pc.bm ? [] : promoHints(pc.cid, pc.pool, lines, pc.forced, res);
  const box = $('#o_promo'); if (box) box.innerHTML = (pc.bm ? "<b>Bonus qo'lda yozilgan:</b> aksiyalar hisoblanmaydi" : res.got.length ? `<b>Aksiya:</b> ${gotText(res.got)}` : '')
    + (hs.length ? `<div class="phint">Maslahat: ${hs.map(esc).join(' · ')}</div>` : '');
  return t;
}
// a little more for the next free goods (or discount): what the agent can offer the shop
function promoHints(cid, pool, lines, forced, res) {
  const c = M.clients.get(cid), out = [], near = (have, step) => { if (!(have > 0) || !(step > 0)) return null; const r = step - have % step; return r > 0 && r < step && r <= Math.max(2, step * 0.3) ? r : null; };
  for (const pm of pool) {
    const f = forced.includes(pm.id); if (!promoOk(pm, c, f)) continue;
    const okP = l => f || pm.min_price == null || l.base >= +pm.min_price, mine = l => !(pm.products || []).length || pm.products.includes(l.pid);
    const room = pm.max_gift != null ? +pm.max_gift - sum(res.got.filter(g => g.pm?.id === pm.id), g => g.q) : Infinity, gq = Math.min(+pm.gift_qty || 0, room);
    if (pm.kind !== 'pct' && !(gq > 0)) continue;
    if (pm.kind === 'each') { for (const l of lines) if ((pm.products || []).includes(l.pid) && okP(l)) { const r = near(l.qty, +pm.step); if (r) out.push(`yana ${fm(r)} ta ${pShort(l.pid)} — +${fm(gq)} bonus`); } }
    else if (pm.kind === 'set') { const ls = lines.filter(l => (pm.products || []).includes(l.pid) && okP(l) && l.qty > 0), r = near(sum(ls, l => l.qty), +pm.step); if (r) out.push(`yana ${fm(r)} ta (${ls.map(l => pShort(l.pid)).join(', ')}) — +${fm(gq)} × ${pShort(pm.gift_product)}`); }
    else if (pm.kind === 'sum') { const r = near(sum(lines.filter(mine), l => l.qty * (res.out.get(l.pid)?.price ?? l.base)), +pm.step); if (r) out.push(`yana ${fm(Math.ceil(r))} so'mlik mol — +${fm(gq)} × ${pShort(pm.gift_product)}`); }
    else if (pm.min_qty != null && !f) for (const l of lines) if (mine(l) && okP(l) && l.qty > 0 && l.qty < +pm.min_qty && l.qty >= +pm.min_qty * 0.7
      && (1 - (res.out.get(l.pid)?.price ?? l.base) / (l.base || 1)) * 100 < +pm.pct - 0.001) out.push(`yana ${fm(+pm.min_qty - l.qty)} ta ${pShort(l.pid)} — ${pctS(pm.pct)}% chegirma`);
  }
  return [...new Set(out)].slice(0, 3);
}
// a saved order: what each line got
const savedNotes = o => new Map(itemsOf(o).map(i => [i.product_id, [+i.bonus ? `<b>+${fm(i.bonus)} bonus</b>` : '',
  i.base_price != null && +i.qty && +i.price < +i.base_price - 0.004 ? `${pctS((1 - i.price / i.base_price) * 100)}% chegirma (${fm(i.base_price)} o'rniga)` : '',
  i.price_kind === 'optom' ? 'Optom narx' : i.opt_min != null && i.price_kind ? `Optom emas: ${fm(i.opt_min)} ${esc(M.products.get(i.product_id)?.unit || 'dona')}dan kam olindi` : ''].filter(Boolean).join(' · ')]));
// a line sold below the price the shop was due that day (the base's past_narx): beside it stands that price
const pastOf = i => +i.qty > 0 && (i.price_kind ?? 'qolda') === 'qolda' && i.reg_price != null && +(i.base_price ?? i.price) < +i.reg_price;
function savedPromo(o) {
  if (!o?.manual) return '';
  const g = D.grants.find(x => x.id === o.grant_id), what = [+o.disc_pct ? `${pctS(o.disc_pct)}% chegirma` : '', ...(o.promos_forced || []).map(id => `«${D.promos.find(p => p.id === id)?.name || 'aksiya'}» shartsiz`), o.bonus_manual ? "bonus qo'lda" : '',
    ...itemsOf(o).filter(pastOf).map(i => `${pShort(i.product_id)} — ${wSum(i.base_price ?? i.price)} (do'kon narxi ${wSum(i.reg_price)})`)].filter(Boolean).join(', ');
  return `<b>Ruxsat bilan:</b> ${esc(what)}${o.manual_note ? ` · Sababi: ${esc(o.manual_note)}` : ''}${g ? ` · Ruxsat bergan: ${esc(sName(g.created_by))}` : ''}`;
}
// why: one field for a discount, free goods and a price below the shop's own (the base keeps one reason); for a low price it moves under its line (orders.js: lowShow)
const MN_T = 'Sababi (chegirma, bonus yoki past narx berilsa majburiy)';
const mnFld = o => `<label class="fld" id="o_mnf"><span>${MN_T}</span><textarea id="o_mn" rows="2" placeholder="Nega berildi">${esc(o?.manual_note || '')}</textarea><small class="mut" hidden>Saqlangach, bu buyurtmani faqat rahbar o'zgartiradi.</small></label>`;
// the order editor's choices beyond the promotions: the office's own, or an agent's permissions
function promoCtl(o) {
  const boss = isBoss(), td = today();
  const mine = S.role === 'agent' ? D.grants.filter(g => g.staff_id === S.me.id && g.active && g.d1 <= td && g.d2 >= td) : [];
  const maxP = Math.max(0, ...mine.filter(g => g.kind === 'pct').map(g => +g.max_pct)), gpr = mine.filter(g => g.kind === 'promo');
  const live = D.promos.filter(p => promoLive(p, td) || (o?.promos_forced || []).includes(p.id));
  const canF = boss ? live : live.filter(p => gpr.some(g => !g.promo_id || g.promo_id === p.id));
  if (!boss && !maxP && !canF.length) return '';
  const forced = o?.promos_forced || [];
  return `<details class="pctl"${o?.manual ? ' open' : ''}><summary>${boss ? 'Chegirma va bonus (aksiyadan tashqari)' : 'Ruxsat bilan chegirma yoki aksiya'}</summary>
    ${boss || maxP ? `<label class="fld"><span>Chegirma, %${boss ? '' : ` (ruxsatingiz: ${pctS(maxP)}% gacha)`}</span><input id="o_disc" inputmode="decimal" value="${+o?.disc_pct ? pctS(o.disc_pct) : ''}" placeholder="0"></label>` : ''}
    ${canF.length ? `<div class="fld"><span>Shartlari to'g'ri kelmasa ham berish</span>${canF.map(p => `<label class="chk"><input type="checkbox" class="o_pf" value="${esc(p.id)}"${forced.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` : ''}
    ${boss ? `<label class="chk"><input type="checkbox" id="o_bm"${o?.bonus_manual ? ' checked' : ''}> Bonusni qo'lda yozish (aksiyalar hisoblanmaydi)</label>${mnFld(o)}`
      : `<p class="mut" style="margin:0;font-size:13px">Ruxsat: ${esc(mine.map(g => `${g.kind === 'pct' ? pctS(g.max_pct) + '% gacha' : g.promo_id ? '«' + (D.promos.find(p => p.id === g.promo_id)?.name || 'aksiya') + '»' : 'istalgan aksiya'}, ${dFull(g.d2)} gacha${g.clients ? `, ${g.clients.length} ta do'konga` : ''} — ${g.note}`).join('; '))}. Bunday buyurtma «Ruxsat bilan» deb belgilanadi va ofis ko'radi.</p>`}</details>`;
}
// why an agent does not change this new order of his, in the words of the base (save_order, 0033); '' — he does. What the office has given (a discount, a promotion outside its
// conditions, free goods by hand) only the office changes; what he gave by a permission of his own he does, while his permissions still allow as much
const LOCK_M = "Bu buyurtmada ruxsat bilan chegirma, bonus yoki past narx bor: uni faqat rahbar o'zgartiradi yoki o'chiradi.";
function lockOf(o) {
  if (!o || S.role !== 'agent') return '';
  const pct = +o.disc_pct || 0, forced = o.promos_forced || [], what = [pct ? 'chegirma' : '', forced.length ? 'aksiya' : '', o.bonus_manual ? 'bonus' : ''].filter(Boolean).join(', '), only = "o'zgartirish faqat ofis orqali.";
  if (what) {
    const mine = D.grants.filter(g => g.staff_id === S.me.id), ok = mine.filter(g => grLive(g) && (!g.clients || g.clients.includes(o.client_id)));
    if (o.bonus_manual || !mine.some(g => g.id === o.grant_id)) return `Bu buyurtmada ofis ${what} bergan: ${only}`;
    if (pct && !ok.some(g => g.kind === 'pct' && +g.max_pct >= pct) || forced.some(id => !ok.some(g => g.kind === 'promo' && (!g.promo_id || g.promo_id === id)))) return `Bu buyurtmadagi ${what} sizga berilgan ruxsat bilan yozilgan, bu ruxsat endi amalda emas: ${only}`;
  }
  return o.manual && o.created_by !== S.me.id ? LOCK_M : '';
}
function promoForm() {
  if (!HAS.promo || !S.od || S.od.ro || !$('#o_promo')) return null;
  return { disc_pct: num($('#o_disc')?.value), promos: $$('.o_pf', sbox).filter(x => x.checked).map(x => x.value), bonus_manual: !!$('#o_bm')?.checked, manual_note: $('#o_mn')?.value.trim() || '' };
}
// an order that is not loaded (an older one from a report) is read first
async function ordOpen(id) {
  if (!D.orders.some(o => o.id === id)) { const o = await q(sb.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle()); if (!o) return toast('Buyurtma topilmadi', 1); D.orders.push(o); }
  orderSheet(id);
}

const PMK = [['each', "Har N taga M bonus (o'sha mahsulotdan)"], ['set', 'N ta shu mahsulotlarga M ta boshqa mahsulot'], ['sum', "Buyurtma summasiga bonus mahsulot"], ['pct', 'Foiz chegirma']];
const pmDesc = p => p.kind === 'each' ? `har ${fm(p.step)} taga ${fm(p.gift_qty)} bonus` : p.kind === 'set' ? `${fm(p.step)} taga ${fm(p.gift_qty)} × ${pShort(p.gift_product)}`
  : p.kind === 'sum' ? `har ${fm(p.step)} so'mga ${fm(p.gift_qty)} × ${pShort(p.gift_product)}` : `${pctS(p.pct)}% chegirma${p.min_qty != null ? `, ${fm(p.min_qty)} tadan` : ''}`;
const ptName = id => id === ZERO ? 'asosiy narx' : D.ptypes.find(t => t.id === id)?.name || '?';
const pmCond = p => [p.min_price != null && `narxi ${fm(p.min_price)} so'mdan`, (p.price_types || []).length && 'narx turi: ' + p.price_types.map(ptName).join(', '),
  (p.categories || []).length && 'toifa: ' + p.categories.map(id => D.cats.find(c => c.id === id)?.name || '?').join(', '), p.max_gift != null && `ko'pi bilan ${fm(p.max_gift)} bonus`].filter(Boolean).join('; ') || 'shartsiz';
const pmState = p => !p.active ? ['bad', "To'xtatilgan"] : p.d2 && p.d2 < today() ? ['bad', "Muddati o'tgan"] : p.d1 && p.d1 > today() ? ['warn', 'Boshlanmagan'] : ['ok', 'Faol'];
const grLive = g => {
  if (!g || !g.active || g.d1 > today() || g.d2 < today()) return false;
  if (!g.parent_id) return true;
  const p = D.grants.find(x => x.id === g.parent_id), sv = p && M.staff.get(p.staff_id), a = M.staff.get(g.staff_id);
  if (!p) return true; // not ours to see: the server decides
  return grLive(p) && !!sv?.active && sv.role === 'supervisor' && a?.supervisor_id === p.staff_id && p.kind === g.kind
    && (g.kind !== 'pct' || +g.max_pct <= +p.max_pct) && (g.kind !== 'promo' || !p.promo_id || p.promo_id === g.promo_id)
    && (!p.clients || (!!g.clients && g.clients.every(c => p.clients.includes(c))));
};
const grState = g => !g.active ? ['bad', "To'xtatilgan"] : g.d2 < today() ? ['bad', 'Muddati tugagan'] : grLive(g) ? ['ok', 'Amalda'] : ['warn', 'Supervayzer ruxsati tugagan'];
const grWhat = g => g.kind === 'pct' ? `${pctS(g.max_pct)}% gacha chegirma` : g.promo_id ? `«${D.promos.find(p => p.id === g.promo_id)?.name || 'aksiya'}» shartsiz` : 'istalgan aksiya shartsiz';
S.f.pr = { tab: 'promo', d1: today().slice(0, 8) + '01', d2: today() };
// what the promotions and permissions gave this month (the office's), read now and then
function prmLoad() {
  if (!isBoss() || !HAS.promo) return null;
  const k = today().slice(0, 8) + '01|' + today();
  if (!S.prm || S.prm.k !== k || Date.now() - S.prm.at > 5 * 60e3) {
    const st = S.prm = { k, at: Date.now(), data: S.prm?.k === k ? S.prm.data : null }, [d1, d2] = k.split('|');
    q(sb.rpc('promo_report', { d1, d2 })).then(d => { st.data = d; if (S.prm === st && S.view === 'aksiya' && sheet.hidden) render(); }, () => {});
  }
  return S.prm.data;
}
// what to look out for on a promotion that is on now
function pmWarn(p) {
  const w = []; if (!promoLive(p)) return w;
  if (p.d2) { const n = Math.round((new Date(p.d2) - new Date(today())) / 864e5); if (n <= 3) w.push(n ? `${n} kundan keyin tugaydi` : 'bugun tugaydi'); }
  if (p.kind !== 'sum' && p.min_price == null && !(p.price_types || []).length) w.push("optom narxdagi do'konlarga ham beriladi");
  if (p.kind !== 'pct' && (p.products || []).length) { const o = D.promos.filter(x => x.id !== p.id && x.kind !== 'pct' && promoLive(x) && (x.products || []).some(y => p.products.includes(y)));
    if (o.length) w.push(`bir mahsulotda «${o.map(x => x.name).join('», «')}» bilan birga beriladi`); }
  return w;
}
const pmUse = x => x ? `${fm(x.n)} buyurtma${+x.q ? ` · ${fm(x.q)} dona bonus` : ''} · ${fm(+x.c + +x.a)} so'm` : '—';
const daysTo = d => Math.round((new Date(d) - new Date(today())) / 864e5);
VIEWS.aksiya = {
  need: { office: 'promo rep ref hrep', supervisor: 'promo ref', agent: 'promo ref' },   // (ref: a promotion for some kinds of prices names them)
  html() {
    const f = S.f.pr, boss = isBoss(), sv = S.role === 'supervisor', tabs = [['promo', 'Aksiyalar'], ['grant', boss || sv ? 'Ruxsatlar' : 'Ruxsatlarim'], ...(boss ? [['manual', 'Ruxsat bilan buyurtmalar']] : [])];
    if (!tabs.some(([k]) => k === f.tab)) f.tab = sv ? 'grant' : 'promo';
    let body = '';
    if (f.tab === 'promo') {
      const u = boss ? prmLoad() : null, um = new Map((u?.promo || []).map(x => [x.id, x])), live = D.promos.filter(p => promoLive(p)), dsc = u ? Math.max(+u.disc || 0, sum(u.promo, x => +x.a)) : 0, cost = sum(u?.promo || [], x => +x.c) + dsc;
      let ord = [...D.promos].sort((a, b) => promoLive(b) - promoLive(a) || String(b.created_at).localeCompare(String(a.created_at)));
      // the agent: the promotions on now and those coming, not the stopped or ended ones
      if (!boss && !sv) ord = ord.filter(p => p.active && (!p.d2 || p.d2 >= today()));
      body = `${boss ? '<p class="mut" style="margin-top:0;font-size:14px">Aksiyalar buyurtmada o\'zi hisoblanadi: agent va ofis bonusni ko\'rib turadi, dostavshik kam topshirsa qayta hisoblanadi. Arzon (optom) narxdagi do\'konlarni chiqarish uchun «narxi kamida» yoki narx turini belgilang.</p>'
        : '<p class="mut" style="margin-top:0;font-size:14px">Aksiya buyurtmada o\'zi hisoblanadi: shartiga mos kelsa, bonus buyurtma oynasida ko\'rinadi. Batafsil — aksiyani bosing.</p>'}
      ${boss ? `<p class="sumline"><span>Hozir amalda: <b>${live.length}</b> ta</span>${u ? `<span>Shu oy bonus: <b>${fm(sum(u.promo, x => +x.q))}</b> dona</span><span>Chegirma: <b>${fm(dsc)}</b></span><span>Aksiya xarajati: <b>${fm(cost)}</b>${S.month === today().slice(0, 7) && +D.rep?.sales ? ` (savdoning ${pc1(cost / D.rep.sales)})` : ''}</span>` : ''}</p>` : ''}
      ${ord.length ? `<table class="stack"><thead><tr><th>Aksiya</th><th>Nima beriladi</th><th>Mahsulotlar</th><th>Shartlar</th><th>Muddati</th><th>Holat</th>${boss ? '<th>Shu oy</th>' : ''}</tr></thead><tbody>
      ${ord.map(p => { const st = pmState(p), w = boss ? pmWarn(p) : pmWarn(p).filter(x => /tugaydi/.test(x)); return `<tr class="click${p.active ? '' : ' stale'}" data-a="pmOpen" data-id="${esc(p.id)}"><td><b>${esc(p.name)}</b>${w.length ? `<br><small class="pmw">Diqqat: ${esc(w.join('; '))}</small>` : ''}</td><td>${esc(pmDesc(p))}</td><td>${esc((p.products || []).map(pShort).join(', ') || 'butun buyurtma')}</td><td>${esc(pmCond(p))}</td><td>${!p.d1 && !p.d2 ? 'Muddatsiz' : `${p.d1 ? dFull(p.d1) : '…'} – ${p.d2 ? dFull(p.d2) : '…'}`}</td><td><span class="bdg ${st[0]}">${st[1]}</span></td>${boss ? `<td>${u ? esc(pmUse(um.get(p.id))) : '…'}</td>` : ''}</tr>`; }).join('')}</tbody></table>`
      : '<p class="empty">Aksiya yo\'q</p>'}
      ${boss ? '<p class="mut" style="font-size:13px">Aksiya savdoni oshirdimi va qarzga qanday ta\'sir qildi — «Hisobotlar → Aksiya samarasi».</p>' : ''}`;
    }
    else if (f.tab === 'grant') {
      const u = boss ? prmLoad() : null, used = new Map(); for (const m of u?.manual || []) if (m.g && m.st !== 'cancelled') used.set(m.g, (used.get(m.g) || 0) + 1);
      const row = g => { const st = grState(g), w = M.staff.get(g.staff_id), dl = daysTo(g.d2); return `<tr class="click${st[0] === 'ok' ? '' : ' stale'}" data-a="grOpen" data-id="${esc(g.id)}"><td><b>${esc(w?.name || '—')}</b> <span class="tag">${esc(RL[w?.role] || '')}</span></td><td>${esc(grWhat(g))}</td><td>${g.clients ? `${g.clients.length} ta do'kon` : 'hammasi'}</td><td>${dFull(g.d1)} – ${dFull(g.d2)}${st[0] === 'ok' && dl <= 3 ? `<br><small class="pmw">${dl ? `${dl} kun qoldi` : 'bugun tugaydi'}</small>` : ''}</td><td>${esc(g.note)}</td><td>${esc(sName(g.created_by))}</td><td><span class="bdg ${st[0]}">${st[1]}</span></td>${boss ? `<td class="n">${u ? fm(used.get(g.id) || 0) : '…'}</td>` : ''}</tr>`; };
      const tbl = l => l.length ? `<table class="stack"><thead><tr><th>Kimga</th><th>Nima</th><th>Do'konlar</th><th>Muddati</th><th>Sababi</th><th>Bergan</th><th>Holat</th>${boss ? '<th class="n">Shu oy ishlatildi</th>' : ''}</tr></thead><tbody>${[...l].sort((a, b) => (grState(b)[0] === 'ok') - (grState(a)[0] === 'ok') || b.d2.localeCompare(a.d2)).map(row).join('')}</tbody></table>` : '<p class="mut">Yo\'q</p>';
      const on = D.grants.filter(g => grState(g)[0] === 'ok'), soon = on.filter(g => daysTo(g.d2) <= 3).length;
      body = !boss && !sv ? `<p class="mut" style="margin-top:0;font-size:14px">Ofis yoki supervayzer sizga bergan ruxsatlar, muddati bilan.</p>${tbl(D.grants)}`
        : `<p class="mut" style="margin-top:0;font-size:14px">Ruxsat oldindan, muddat bilan beriladi: ${boss ? 'ofis supervayzer yoki agentga, supervayzer o\'z agentlariga (o\'z ruxsatidan oshirmay)' : 'siz o\'z agentlaringizga, ofis bergan ruxsatdan oshirmay'}. Sababi majburiy. Berilgan ruxsatni faqat rahbar o'zgartiradi yoki o'chiradi.</p>
        <p class="sumline"><span>Amalda: <b>${on.length}</b> ta</span>${soon ? `<span>3 kun ichida tugaydi: <b class="red">${soon}</b></span>` : ''}${u ? `<span>Shu oy ruxsat bilan buyurtmalar: <b>${fm((u.manual || []).filter(m => m.st !== 'cancelled').length)}</b></span>` : ''}</p>
        ${sv ? `<section class="sec"><h2>Ofis bergan ruxsatlarim</h2>${tbl(D.grants.filter(g => g.staff_id === S.me.id))}</section><section class="sec"><h2>Agentlarimga berilgan</h2>${tbl(D.grants.filter(g => g.staff_id !== S.me.id))}</section>` : tbl(D.grants)}`;
    } else body = prManual();
    return `<div class="vh"><h1>${sv ? 'Ruxsatlar' : boss ? 'Aksiyalar va ruxsatlar' : 'Aksiyalar'}</h1>${boss && f.tab === 'promo' ? '<button class="btn pri" data-a="pmNew">+ Yangi aksiya</button>' : ''}${(boss || sv) && f.tab === 'grant' ? '<button class="btn pri" data-a="grNew">+ Ruxsat berish</button>' : ''}</div>
      <div class="tools"><div class="seg" role="group" aria-label="Bo'lim">${tabs.map(([k, t]) => `<button data-a="prTab" data-id="${k}" class="${f.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>${body}`;
  },
};
// promotions over a period: what each gave, and every order with something given by permission or by the office
function prTables(R) {
  const P = R.promo.map(x => ({ ...x, n: +x.n, q: +x.q, v: +x.v, c: +x.c, a: +x.a, f: +x.f })).sort((a, b) => b.v + b.a - a.v - a.a);
  const pm = id => id ? D.promos.find(p => p.id === id)?.name || "(o'chirilgan aksiya)" : "Qo'lda yozilgan bonus";
  const mn = R.manual.filter(m => m.st !== 'cancelled');
  // a discount given by permission and no percent promotion: the part of all discounts the promotions do not cover
  const dA = sum(P, x => x.a), dG = Math.max(0, (+R.disc || 0) - dA), nG = mn.filter(m => +m.pct > 0 && m.st === 'delivered').length;
  const T1 = ['Aksiya va bonuslar', ['Aksiya', 'Buyurtmalar', 'Bonus soni', "Bonus qiymati (narxda), so'm", "Bonus tannarxi, so'm", "Chegirma, so'm", 'Ruxsat bilan'],
      [...P.map(x => [pm(x.id), x.n, x.q, x.v, x.c, x.a, x.f]), ...(dG > 0.5 ? [['Ruxsat bilan chegirma (aksiyadan tashqari)', nG, 0, 0, 0, dG, nG]] : [])]];
  const cost = sum(P, x => x.c + x.a) + dG, tb = hiOf(P, x => x.c + x.a);
  T1.x = !P.length && dG < 0.5 ? [['', "Bu davrda aksiya yoki bonus berilmagan."]] : [['', `Aksiya xarajati: ${fm(cost)} so'm — bonus tannarxi ${fm(sum(P, x => x.c))}, chegirma ${fm(dA + dG)}${dG > 0.5 ? ` (shundan ruxsat bilan ${fm(dG)})` : ''}; ${fm(sum(P, x => x.q))} dona bepul.`],
    ...(tb && P.length > 1 ? [['', `Eng ko'p xarajat: ${pm(tb.id)} — ${fm(tb.c + tb.a)} so'm (${pc1((tb.c + tb.a) / (cost || 1))}).`]] : []),
    ...(mn.length ? [['warn', `Ruxsat bilan (shartsiz, qo'lda yoki past narxda) berilgan buyurtmalar: ${mn.length} ta — sababi «Ruxsat bilan berilganlar»da.`]] : []),
    ['', "Aksiya savdo va qarzga qanday ta'sir qilgani — «Aksiya samarasi» bo'limida."]];
  const ag = cntBy(mn, m => m.ag ? sName(m.ag) : 'Ofis');
  const T2x = !mn.length ? [['ok', "Bu davrda ruxsat bilan berilgan buyurtma yo'q."]] : [['', `${mn.length} ta buyurtma, jami ${fm(sum(mn, m => +m.s))} so'm.`], ...(ag[0] ? [['', `Eng ko'p: ${ag[0][0]} — ${ag[0][1]} ta.`]] : [])];
  return [T1,
    Object.assign(['Ruxsat bilan berilganlar', ['Sana', '№', "Do'kon", 'Agent', 'Nima berildi', "Summa, so'm", 'Sababi', 'Ruxsat bergan', 'Holat'],
      R.manual.map(m => Object.assign([dFull(m.d), m.no, cName(m.c), m.ag ? sName(m.ag) : 'Ofis', [+m.pct ? pctS(m.pct) + '% chegirma' : '', ...(m.pf || []).map(id => `«${pm(id)}» shartsiz`), m.bm ? "bonus qo'lda" : '', +m.np ? `narx pastga${+m.np > 1 ? ` (${m.np} qator)` : ''}` : ''].filter(Boolean).join(', '),
        +m.s, m.note || '', [...new Set([m.by, m.lb].filter(Boolean))].map(sName).join(', '), ST[m.st] || m.st], { id: m.id, a: 'ordOpen' }))], { x: T2x })];
}
function prManual() {
  const f = S.f.pr, k = f.d1 + '|' + f.d2;
  if (S.prv?.k !== k || Date.now() - S.prv.at > (S.prv.err ? 30e3 : 10 * 60e3)) {
    const v = S.prv = { k, at: Date.now(), data: S.prv?.k === k ? S.prv.data : null, err: '' }, end = () => { if (S.prv === v && S.view === 'aksiya' && sheet.hidden) render(); };
    q(sb.rpc('promo_report', { d1: f.d1, d2: f.d2 })).then(d => { v.data = d; end(); }, e => { v.err = e.message; end(); });
  }
  const tools = `<div class="tools"><label class="fld"><span>Dan</span><input type="date" id="pr_d1" value="${esc(f.d1)}"></label><label class="fld"><span>Gacha</span><input type="date" id="pr_d2" value="${esc(f.d2)}"></label></div>`;
  if (S.prv.err) return tools + `<p class="note red">${esc(S.prv.err)}</p>`;
  if (!S.prv.data) return tools + '<p class="mut">Yuklanmoqda…</p>';
  const [, T] = prTables(S.prv.data);
  return tools + `<p class="mut" style="margin-top:0;font-size:14px">Chegirma, shartsiz aksiya, qo'lda bonus yoki past narx berilgan buyurtmalar (bekor qilinganlari ham, holati bilan), sababi bilan. Ularni faqat rahbar o'zgartiradi.</p>` + xulBox(T.x)
    + (T[2].length ? `<table class="stack"><thead><tr>${T[1].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${T[2].map(r => `<tr class="click" data-a="ordOpen" data-id="${esc(r.id)}">${r.map((v, i) => `<td${i === 5 ? ' class="n"' : ''}>${i === 5 ? fm(v) : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="empty">Bu davrda yo\'q</p>');
}

function promoSheet(id, copy) {
  const p = id ? D.promos.find(x => x.id === id) : null, ed = isBoss(), dis = ed ? '' : ' disabled', sid = copy ? '' : id, u = p && !copy ? prmLoad() : null;
  if (id && !p) return;
  if (!ready(() => promoSheet(id, copy), ed ? ['promo'] : [], ed ? ['ref'] : [], null, ['promo', 'ref'])) return;
  const kind = p?.kind || 'each', has = (l, v) => (l || []).includes(v);
  const k = (ks, html) => `<div class="pmk" data-k="${ks}">${html}</div>`;
  openSheet(`${shHead(copy ? 'Yangi aksiya (nusxa)' : p ? p.name : 'Yangi aksiya')}<div class="sh-b">
    ${p && !copy && u ? `<p class="sumline" style="margin:0"><span>Shu oy: <b>${esc(pmUse((u.promo || []).find(x => x.id === p.id)))}</b></span></p>` : ''}
    <label class="fld"><span>Nomi</span><input id="pm_name" value="${esc(copy ? `${p.name} (nusxa)` : p?.name || '')}" placeholder="masalan: 10+1 Ake water 0.5L"${dis}></label>
    <div class="row2"><label class="fld"><span>Turi</span><select id="pm_kind"${dis}>${opts(PMK, kind)}</select></label>
      <label class="chk" style="align-self:end"><input type="checkbox" id="pm_act"${p && !copy ? (p.active ? ' checked' : '') : ' checked'}${dis}> Faol</label></div>
    <div class="fld"><span id="pm_pl">Mahsulotlar</span><div class="chks">${D.products.filter(x => x.active || has(p?.products, x.id)).map(x => `<label class="chk"><input type="checkbox" class="pm_p" value="${esc(x.id)}"${has(p?.products, x.id) ? ' checked' : ''}${dis}> ${esc(x.name)}</label>`).join('')}</div></div>
    ${k('each set sum', `<div class="row2"><label class="fld"><span id="pm_sl">Nechta uchun (N)</span><input id="pm_step" inputmode="decimal" value="${p?.step != null ? +p.step : ''}"${dis}></label>
      <label class="fld"><span>Nechta bonus (M)</span><input id="pm_gq" inputmode="decimal" value="${p?.gift_qty != null ? +p.gift_qty : ''}"${dis}></label></div>`)}
    ${k('set sum', `<label class="fld"><span>Bonus mahsulot</span><select id="pm_gp"${dis}>${opts(D.products.filter(x => x.active || x.id === p?.gift_product).map(x => [x.id, x.name]), p?.gift_product || '', 'Tanlang')}</select></label>`)}
    ${k('each set sum', `<label class="fld"><span>Bir buyurtmaga ko'pi bilan bonus (bo'sh — cheksiz)</span><input id="pm_mg" inputmode="decimal" value="${p?.max_gift != null ? +p.max_gift : ''}"${dis}></label>`)}
    ${k('pct', `<div class="row2"><label class="fld"><span>Chegirma, %</span><input id="pm_pct" inputmode="decimal" value="${p?.pct != null ? pctS(p.pct) : ''}"${dis}></label>
      <label class="fld"><span>Qatorda kamida, dona (bo'sh — har qanday)</span><input id="pm_mq" inputmode="decimal" value="${p?.min_qty != null ? +p.min_qty : ''}"${dis}></label></div>`)}
    ${k('each set pct', `<label class="fld"><span>Narxi kamida, so'm (arzonroq — masalan optom — narxda olganlarga berilmaydi)</span><input id="pm_mp" inputmode="numeric" value="${p?.min_price != null ? fmi(p.min_price) : ''}"${dis}></label>`)}
    <div class="fld"><span>Faqat shu narx turlari (hech biri belgilanmasa — hammasi)</span><div class="chks">${[[ZERO, 'Asosiy narx (narx turisiz)'], ...D.ptypes.filter(t => t.active || has(p?.price_types, t.id)).map(t => [t.id, t.name])].map(([v, t]) => `<label class="chk"><input type="checkbox" class="pm_pt" value="${esc(v)}"${has(p?.price_types, v) ? ' checked' : ''}${dis}> ${esc(t)}</label>`).join('')}</div></div>
    ${D.cats.length ? `<div class="fld"><span>Faqat shu do'kon toifalari (hech biri — hammasi)</span><div class="chks">${D.cats.map(c => `<label class="chk"><input type="checkbox" class="pm_cat" value="${esc(c.id)}"${has(p?.categories, c.id) ? ' checked' : ''}${dis}> ${esc(c.name)}</label>`).join('')}</div></div>` : ''}
    <div class="row2"><label class="fld"><span>Boshlanishi (bo'sh — hozirdan)</span><input type="date" id="pm_d1" value="${esc(copy ? '' : p?.d1 || '')}"${dis}></label><label class="fld"><span>Tugashi (bo'sh — muddatsiz)</span><input type="date" id="pm_d2" value="${esc(copy ? '' : p?.d2 || '')}"${dis}></label></div>
    <div class="note" id="pm_ex" aria-live="polite"></div>
    <label class="fld"><span>Izoh</span><textarea id="pm_note" rows="2"${dis}>${esc(p?.note || '')}</textarea></label>
    ${p && !copy ? `<p class="mut" style="font-size:13px;margin:0">Yozildi: ${tm(p.created_at)}${p.created_by ? ' · ' + esc(sName(p.created_by)) : ''}${p.updated_at ? `<br>O'zgartirildi: ${tm(p.updated_at)}${p.updated_by ? ' · ' + esc(sName(p.updated_by)) : ''}` : ''}</p>` : ''}
  </div><div class="sh-f"><span class="tot"></span>${p && !copy && S.role === 'rahbar' ? `<button class="btn danger" data-a="pmDel" data-id="${esc(p.id)}">O'chirish</button>` : ''}${p && !copy && ed ? `<button class="btn" data-a="pmCopy" data-id="${esc(p.id)}" title="Shu aksiyadan yangisini yasash">Nusxa olish</button>` : ''}<button class="btn" data-a="close">${ed ? 'Bekor' : 'Yopish'}</button>${ed ? `<button class="btn pri" data-a="pmSave" data-id="${esc(sid || '')}">Saqlash</button>` : ''}</div>`);
  if (sid) S.was = p;
  pmKind();
}
function pmKind() {
  const k = $('#pm_kind')?.value; if (!k) return;
  for (const el of $$('.pmk', sbox)) el.hidden = !el.dataset.k.split(' ').includes(k);
  $('#pm_sl').textContent = k === 'sum' ? "Har qancha so'mga (S)" : 'Nechta uchun (N)';
  $('#pm_pl').textContent = k === 'each' ? 'Qaysi mahsulotlarga (har biriga o\'zidan bonus)' : k === 'set' ? 'Qaysi mahsulotlar sanaladi' : k === 'sum' ? "Qaysi mahsulotlar summasi (hech biri — butun buyurtma)" : 'Qaysi mahsulotlarga (hech biri — hammasi)';
  pmEx();
}
// the promotion as it is filled in, in an example, and who it leaves out
function pmEx() {
  const box = $('#pm_ex'); if (!box) return;
  const k = $('#pm_kind').value, n = id => { const v = ($(id)?.value || '').trim(); return v === '' ? null : num(v); };
  const st = n('#pm_step'), gq = n('#pm_gq'), mg = n('#pm_mg'), pct = n('#pm_pct'), mq = n('#pm_mq'), mp = n('#pm_mp'), gp = $('#pm_gp')?.value;
  const pr = $$('.pm_p', sbox).filter(x => x.checked).map(x => pShort(x.value)), pts = $$('.pm_pt', sbox).filter(x => x.checked).length, cap = g => mg != null ? Math.min(g, mg) : g, L = [];
  if (k === 'pct') { if (pct > 0 && pct < 100) L.push(`Masalan: narxi 10 000 so'm bo'lsa — ${fm(10000 * (100 - pct) / 100)} so'm${mq ? `, agar qatorda kamida ${fm(mq)} ta bo'lsa` : ''}.`); else L.push('Chegirma foizini yozing — misol shu yerda chiqadi.'); }
  else if (!(st > 0 && gq > 0)) L.push(`${k === 'sum' ? 'Summani (S)' : 'Nechta uchun (N)'} va bonus sonini (M) yozing — misol shu yerda chiqadi.`);
  else if (k === 'each') { const q1 = st * 2 + Math.max(1, Math.round(st / 5)); L.push(`Masalan: ${fm(q1)} ta ${pr[0] || 'mahsulot'} olsa — ${fm(cap(Math.floor(q1 / st) * gq))} ta bonus (har ${fm(st)} taga ${fm(gq)} ta)${pr.length > 1 ? '; har mahsulotga alohida' : ''}.`); }
  else if (k === 'set') L.push(`Masalan: ${pr.length ? pr.join(', ') : 'tanlangan mahsulotlar'} — jami ${fm(st * 2)} ta olsa, ${fm(cap(gq * 2))} × ${gp ? pShort(gp) : 'bonus mahsulot'} bepul.`);
  else L.push(`Masalan: ${pr.length ? pr.join(', ') + ' — ' : ''}${fm(st * 2)} so'mlik olsa, ${fm(cap(gq * 2))} × ${gp ? pShort(gp) : 'bonus mahsulot'} bepul.`);
  if (mg != null && k !== 'pct') L.push(`Bir buyurtmaga ko'pi bilan ${fm(mg)} ta bonus.`);
  if (k !== 'sum') L.push(mp != null ? `Narxi ${fm(mp)} so'mdan arzon (masalan optom) bo'lsa — berilmaydi.` : pts ? 'Faqat belgilangan narx turidagi do\'konlarga.' : '<b class="red">Narxi kamida ham, narx turi ham belgilanmagan: optom narxdagi do\'konlar ham oladi.</b>');
  box.innerHTML = L.map(x => x.startsWith('<b') ? x : esc(x)).join('<br>');
}
async function pmSave(id, btn) {
  const k = $('#pm_kind').value, vals = c => $$(c, sbox).filter(x => x.checked).map(x => x.value), n = v => v.trim() === '' ? null : num(v);
  const p = { id: id || null, name: $('#pm_name').value.trim(), kind: k, active: $('#pm_act').checked, products: vals('.pm_p'), price_types: vals('.pm_pt'), categories: vals('.pm_cat'),
    step: n($('#pm_step').value), gift_qty: n($('#pm_gq').value), gift_product: $('#pm_gp').value || null, max_gift: n($('#pm_mg').value), pct: n($('#pm_pct').value), min_qty: n($('#pm_mq').value),
    min_price: n($('#pm_mp').value), d1: $('#pm_d1').value || null, d2: $('#pm_d2').value || null, note: $('#pm_note').value.trim() };
  if (!p.name) return toast('Aksiya nomini yozing', 1);
  if (k !== 'pct') { p.pct = null; p.min_qty = null; } else { p.step = p.gift_qty = p.max_gift = null; p.gift_product = null; }
  if (k === 'sum') p.min_price = null;
  await busy(btn, () => write(id ? 'pmfix' : 'promo', { ...(id ? { id, old: S.was } : {}), p }, async () => { closeSheet(); toast('Aksiya saqlandi'); await saved('promo'); render(); }));
}
async function pmDel(id, btn) {
  const p = D.promos.find(x => x.id === id); if (!p || !(await ask(`«${p.name}» aksiyasi o'chirilsinmi? Buyurtmalarda berilgan bo'lsa, o'chirib bo'lmaydi: uni to'xtating (Faol belgisini oling).`))) return;
  await busy(btn, () => write('pmdel', { id, ok: "Aksiya o'chirildi" }));
}

// permissions: given ahead, until a date, with a reason; once given only the owner changes or deletes one
function grantSheet(id) {
  const g = id ? D.grants.find(x => x.id === id) : null; if (id && !g) return;
  if (!ready(() => grantSheet(id), ['promo'], ['ref'])) return;
  const own = S.role === 'rahbar', td = today();
  if (g) {
    const st = grState(g), w = M.staff.get(g.staff_id), dis = own ? '' : ' disabled';
    openSheet(`${shHead('Ruxsat')}<div class="sh-b">
      <p style="margin:0"><b>${esc(w?.name || '—')}</b> <span class="tag">${esc(RL[w?.role] || '')}</span> · <span class="bdg ${st[0]}">${st[1]}</span></p>
      <p style="margin:0">${esc(grWhat(g))} · do'konlar: ${g.clients ? esc(g.clients.map(cName).join(', ')) : 'hammasi'}</p>
      ${g.kind === 'pct' ? `<label class="fld"><span>Chegirma, ko'pi bilan %</span><input id="gr_pct" inputmode="decimal" value="${pctS(g.max_pct)}"${dis}></label>` : ''}
      <div class="row2"><label class="fld"><span>Berilgan</span><input type="date" value="${esc(g.d1)}" disabled></label><label class="fld"><span>Qaysi sanagacha</span><input type="date" id="gr_d2" value="${esc(g.d2)}"${dis}></label></div>
      <label class="fld"><span>Sababi</span><textarea id="gr_note" rows="2"${dis}>${esc(g.note)}</textarea></label>
      ${own ? `<label class="chk"><input type="checkbox" id="gr_act"${g.active ? ' checked' : ''}> Amalda (belgini olsangiz — to'xtatiladi)</label>` : ''}
      <p class="mut" style="font-size:13px;margin:0">Bergan: ${esc(sName(g.created_by))} · ${tm(g.created_at)}${g.updated_at ? `<br>O'zgartirdi: ${esc(sName(g.updated_by))} · ${tm(g.updated_at)}` : ''}${g.parent_id ? '<br>Supervayzerga berilgan ruxsat asosida' : ''}</p>
      ${own ? '' : '<p class="note" style="margin:0">Berilgan ruxsatni faqat rahbar o\'zgartiradi yoki o\'chiradi.</p>'}
    </div><div class="sh-f"><span class="tot"></span>${own ? `<button class="btn danger" data-a="grDel" data-id="${esc(g.id)}">O'chirish</button>` : ''}<button class="btn" data-a="close">${own ? 'Bekor' : 'Yopish'}</button>${own ? `<button class="btn pri" data-a="grSave" data-id="${esc(g.id)}">Saqlash</button>` : ''}</div>`);
    S.was = g; return;
  }
  const sv = S.role === 'supervisor', who = D.staff.filter(s => s.active && (sv ? s.role === 'agent' && s.supervisor_id === S.me.id : s.role === 'supervisor' || s.role === 'agent'));
  if (!who.length) return toast(sv ? "Sizga hali agent biriktirilmagan" : "Supervayzer yoki agent yo'q", 1);
  const mine = sv ? D.grants.filter(x => x.staff_id === S.me.id && grLive(x)) : [];
  if (sv && !mine.length) return toast("Ofisdan amaldagi ruxsatingiz yo'q: avval operator yoki rahbar sizga ruxsat bersin", 1);
  S.gs = { sel: new Set(), all: true };
  openSheet(`${shHead('Ruxsat berish')}<div class="sh-b">
    ${sv ? `<p class="mut" style="margin:0;font-size:14px">Ofis bergan ruxsatingiz: ${esc(mine.map(x => `${grWhat(x)}, ${dFull(x.d2)} gacha${x.clients ? `, ${x.clients.length} ta do'konga` : ''}`).join('; '))}. Agentga bundan oshirib bera olmaysiz.</p>` : ''}
    <label class="fld"><span>Kimga</span><select id="gr_st">${opts(who.map(s => [s.id, `${s.name} (${RL[s.role]})`]), who[0].id)}</select></label>
    <div class="row2"><label class="fld"><span>Nima</span><select id="gr_kind">${opts([['pct', 'Foiz chegirma berish'], ['promo', 'Aksiyani shartlari to\'g\'ri kelmasa ham berish']], 'pct')}</select></label>
      <label class="fld" id="gr_pctf"><span>Chegirma, ko'pi bilan %</span><input id="gr_pct" inputmode="decimal" placeholder="masalan: 5"></label>
      <label class="fld" id="gr_pmf" hidden><span>Qaysi aksiya</span><select id="gr_pm">${opts(D.promos.filter(p => p.active).map(p => [p.id, p.name]), '', 'Istalgan aksiya')}</select></label></div>
    <label class="fld"><span>Qaysi sanagacha</span><input type="date" id="gr_d2" value="${esc(addDays(td, 30) > (mine[0]?.d2 || '9999') ? mine[0].d2 : addDays(td, 30))}" min="${esc(td)}"></label>
    <div class="fld"><span>Do'konlar</span><label class="chk"><input type="checkbox" id="gr_all" checked> Barcha do'konlariga</label><div id="gr_sh" hidden><input type="search" id="gr_cq" placeholder="Do'konni qidiring" aria-label="Do'konni qidirish"><div id="gr_cl" class="chks"></div></div></div>
    <label class="fld"><span>Sababi (majburiy: nega beriladi)</span><textarea id="gr_note" rows="2"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Agent ruxsat bilan yozgan buyurtma «Ruxsat bilan» deb belgilanadi; operator va rahbar ularni sababi bilan ko'radi. Ruxsatni berilgandan keyin faqat rahbar o'zgartiradi yoki o'chiradi.</p>
  </div><div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="grSave">Ruxsat berish</button></div>`);
  grForm();
}
function grForm() {
  const k = $('#gr_kind')?.value; if (!k) return;
  $('#gr_pctf').hidden = k !== 'pct'; $('#gr_pmf').hidden = k !== 'promo';
  S.gs.sel.clear(); grShops();
}
// the chosen worker's shops (a supervisor: their agents' shops), to pick some
function grShops() {
  const box = $('#gr_cl'); if (!box) return;
  $('#gr_sh').hidden = S.gs.all;
  const w = M.staff.get($('#gr_st').value), team = w?.role === 'supervisor' ? new Set(D.staff.filter(s => s.supervisor_id === w.id).map(s => s.id)) : new Set([w?.id]);
  const qq = ($('#gr_cq')?.value || '').trim().toLowerCase();
  const l = D.clients.filter(c => !c.merged_into && c.active !== false && (team.has(c.agent_id) || team.has(c.agent2_id)));
  const sel = l.filter(c => S.gs.sel.has(c.id)), rest = l.filter(c => !S.gs.sel.has(c.id) && (!qq || `${c.name} ${c.address || ''} ${c.district || ''}`.toLowerCase().includes(qq))).slice(0, 40);
  box.innerHTML = [...sel, ...rest].map(c => `<label class="chk"><input type="checkbox" class="gr_c" value="${esc(c.id)}"${S.gs.sel.has(c.id) ? ' checked' : ''}> ${esc(c.name)} <small class="mut">${esc(c.district || '')}</small></label>`).join('') || `<p class="mut" style="margin:6px 0">${l.length ? 'Topilmadi' : "Bu xodimda do'kon yo'q"}</p>`;
}
async function grSave(id, btn) {
  const p = id ? { id, d2: $('#gr_d2').value, note: $('#gr_note').value.trim(), active: $('#gr_act').checked, ...($('#gr_pct') ? { max_pct: num($('#gr_pct').value) } : {}) }
    : { staff_id: $('#gr_st').value, kind: $('#gr_kind').value, max_pct: num($('#gr_pct').value) || null, promo_id: $('#gr_pm').value || null, d2: $('#gr_d2').value, note: $('#gr_note').value.trim(), clients: S.gs.all ? [] : [...S.gs.sel] };
  if (!p.note) { $('#gr_note').focus(); return toast('Ruxsat nega berilganini yozing', 1); }
  if (!p.d2) return toast('Ruxsat qaysi sanagacha ekanini yozing', 1);
  if (!id && p.kind === 'pct' && !(p.max_pct > 0 && p.max_pct < 100)) return toast('Chegirma foizini yozing (0 dan 100 gacha)', 1);
  if (!id && !S.gs.all && !S.gs.sel.size) return toast("Do'konlarni tanlang yoki «Barcha do'konlariga»ni belgilang", 1);
  const g = id && D.grants.find(x => x.id === id);
  await busy(btn, () => write(id ? 'grfix' : 'grant', { ...(id ? { id, old: S.was } : {}), c: id ? g?.staff_id : p.staff_id, p }, async () => { closeSheet(); toast(id ? 'Ruxsat saqlandi' : 'Ruxsat berildi'); await saved('promo'); render(); }));
}
async function grDel(id, btn) {
  if (!(await ask("Ruxsat o'chirilsinmi? U bilan buyurtma yozilgan bo'lsa, o'chirib bo'lmaydi: uni to'xtating («Amalda» belgisini oling)."))) return;
  await busy(btn, () => write('grdel', { id, c: D.grants.find(x => x.id === id)?.staff_id, ok: "Ruxsat o'chirildi" }));
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const pmL = (l, nm, all) => [[...(l || [])].sort(), (l || []).map(nm).join(', ') || all], pmN = v => v == null || v === '' ? '' : +v;
const seePm = x => ({ Nomi: (x.name || '').trim(), Turi: [x.kind, PMK.find(k => k[0] === x.kind)?.[1]], Faol: [x.active !== false, x.active !== false ? 'ha' : "yo'q"], Mahsulotlar: pmL(x.products, pShort, 'hammasi'),
  'N (yoki S)': pmN(x.step), 'M': pmN(x.gift_qty), 'Bonus mahsulot': x.kind === 'each' || x.kind === 'pct' ? '' : [x.gift_product || '', x.gift_product ? pShort(x.gift_product) : ''], "Ko'pi bilan": pmN(x.max_gift), 'Chegirma, %': pmN(x.pct), 'Qatorda kamida': pmN(x.min_qty), 'Narxi kamida': pmN(x.min_price),
  'Narx turlari': pmL(x.price_types, v => D.ptypes.find(t => t.id === v)?.name || 'Asosiy narx', 'hammasi'), Toifalar: pmL(x.categories, v => D.cats.find(t => t.id === v)?.name || '—', 'hammasi'), Boshlanishi: wDay(x.d1), Tugashi: wDay(x.d2), Izoh: (x.note || '').trim() });
const seeGr = x => ({ Kimga: wWho(x.staff_id), Nima: [x.kind, x.kind === 'pct' ? 'foiz chegirma' : 'aksiya'], 'Chegirma, %': x.kind === 'pct' ? pmN(x.max_pct) : '', Aksiya: x.kind === 'promo' ? [x.promo_id || '', x.promo_id ? D.promos.find(p => p.id === x.promo_id)?.name : 'istalgan'] : '', 'Qaysi sanagacha': wDay(x.d2), "Do'konlar": pmL(x.clients, cName, 'hammasi'), Sababi: (x.note || '').trim() });
const grT = g => [sName(g.staff_id), grWhat(g)].filter(Boolean).join(', ');
const pmW = { t: 'Aksiya', tbl: 'promos', rpc: 'promo_save', lists: ['promo'], txt: p => p.name, see: seePm, open: id => promoSheet(id) };
const grW = { t: 'Ruxsat', tbl: 'grants', rpc: 'grant_save', lists: ['promo'], txt: grT, see: seeGr, open: id => grantSheet(id), fix: "Berilgan ruxsatni faqat rahbar o'zgartiradi." };
writes({
  promo: { ...pmW, old: 'pmnew' }, grant: { ...grW, old: 'grnew' },
  // what dist-v38 sent and does not know the fate of is still looked for in the list; to be taken away in the next version
  pmnew: { ...pmW, guess: 1 }, grnew: { ...grW, guess: 1 },
  pmfix: { step: 1, t: "Aksiyani o'zgartirish", tbl: 'promos', rpc: 'promo_save', arg: (w, old) => ({ p: { ...w.p, seen: wSaw(old) } }), lists: ['promo'], txt: p => p.name, see: seePm, open: id => promoSheet(id) },
  pmdel: { step: 1, gone: 1, t: "Aksiyani o'chirish", tbl: 'promos', rpc: 'promo_delete', arg: w => ({ pid: w.id }), lists: ['promo'], of: [() => D.promos, p => p.name] },
  grfix: { step: 1, t: "Ruxsatni o'zgartirish", tbl: 'grants', rpc: 'grant_save', arg: (w, old) => ({ p: { ...w.p, seen: wSaw(old) } }), lists: ['promo'], txt: grT, open: id => grantSheet(id),
    see: x => ({ 'Chegirma, %': 'max_pct' in x ? pmN(x.max_pct) : undefined, 'Qaysi sanagacha': wDay(x.d2), Sababi: (x.note || '').trim(), Amalda: [!!x.active, x.active ? 'ha' : "yo'q"] }) },
  grdel: { step: 1, gone: 1, t: "Ruxsatni o'chirish", tbl: 'grants', rpc: 'grant_delete', arg: w => ({ gid: w.id }), lists: ['promo'], of: [() => D.grants, grT] },
});
buttons({
  prTab(id) { S.f.pr.tab = id; render(); },
  pmNew: () => promoSheet(''), pmOpen: id => promoSheet(id), pmCopy: id => promoSheet(id, true), pmSave: (id, b) => pmSave(id, b), pmDel: (id, b) => pmDel(id, b),
  grNew: () => grantSheet(''), grOpen: id => grantSheet(id), grSave: (id, b) => grSave(id, b), grDel: (id, b) => grDel(id, b),
  ordOpen: id => ordOpen(id),
});
loaders({
  // promotions and permissions (stage 10): every worker reads the promotions, the permissions as the database shows them to each
  promo: async () => {
    try {
      const [p, g] = await Promise.all([all(() => sb.from('promos').select('*').order('created_at').order('id')),
        S.role === 'driver' ? [] : all(() => sb.from('grants').select('*').order('created_at', { ascending: false }).order('id'))]);
      D.promos = p; D.grants = g; HAS.promo = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('promo', e); D.promos = []; D.grants = []; HAS.promo = false; }
  },
});
typing({
  '#gr_cq': () => grShops(),
  '#pm_step, #pm_gq, #pm_mg, #pm_pct, #pm_mq, #pm_mp': () => pmEx(),
});
changing({
  '#pm_kind': () => pmKind(),
  '#pm_gp, .pm_p, .pm_pt': () => pmEx(),
  '#gr_st, #gr_kind': () => grForm(),
  '.gr_c': t => { t.checked ? S.gs.sel.add(t.value) : S.gs.sel.delete(t.value); grShops(); },
  '#gr_all': t => { S.gs.all = t.checked; grShops(); },
  '#pr_d1, #pr_d2': t => { if (t.value) { S.f.pr[t.id.slice(3)] = t.value; S.prv = null; render(); } },
});

export { pctS, promoCtx, promoShow, pastOf, savedNotes, savedPromo, MN_T, mnFld, promoCtl, promoForm, LOCK_M, lockOf, prTables };
