import { $, $$, esc, fm, sum, lastOf, today, tkDay, dFull, hm, tm, ago, dayRange, opts, RL, DAYS, DAYN, isoDay, daysTxt, S, D, HAS, M, VIEWS, WRITE, buttons, writes, loaders, typing, changing } from './base.js';
import { sb, logErr, sheet, sbox, isBoss, sName, cName, isMine, cAddr, cDays, hasLL, depot, km, distM, ymap, errText, noTbl, q, all, write, wAgo, wSame, wSome, wPick, wCell, wCells, wWhen, NOANS, toast, ask, openSheet, closeSheet, shHead, busy, lmap, pin, debtOf, staffBy, load, saved, ready, netDraw, render, SEEN } from './core.js';
import { shpOpen, clientSheet } from './clients.js';
import { ckOpen, telA, orderSheet } from './orders.js';
import { tgBadge } from './settings.js';
/* ---------- routes: the order a driver visits today's shops in ---------- */
const pendingOf = did => D.orders.filter(o => o.driver_id === did && (o.status === 'confirmed' || o.status === 'onway'));
// the goods a driver is to take back (a return or an exchange), the shops he is to collect an old debt from today
// (0022; one given for a later day waits for its day), and every shop he has a job at
const retsOf = did => D.rets.filter(x => x.driver_id === did && x.status === 'new');
const colsOf = did => (D.cols || []).filter(x => x.driver_id === did && x.status === 'open' && x.date <= today());
const jobCids = did => [...new Set([...pendingOf(did).map(o => o.client_id), ...retsOf(did).map(x => x.client_id), ...colsOf(did).map(x => x.client_id)])];
// the office's time for a shop today: «… gacha» goes first (0), «… dan keyin» last (2), the rest between (1)
const pinOf = cid => D.pins.find(p => p.client_id === cid && p.date === today());
const pinTxt = p => p ? `${String(p.at).slice(0, 5)} ${p.mode === 'after' ? 'dan keyin' : 'gacha'}` : '';
const pinGrp = cid => ({ before: 0, after: 2 })[pinOf(cid)?.mode] ?? 1;
// two stops can change places by hand when neither has a time, or both have the same one
const pinSame = (a, b) => pinGrp(a) === pinGrp(b) && (pinGrp(a) === 1 || String(pinOf(a)?.at) === String(pinOf(b)?.at));
const pinLine = cid => { const p = pinOf(cid); return p ? `<div class="m"><span class="bdg warn">${esc(pinTxt(p))}</span>${p.note ? ' ' + esc(p.note) : ''}</div>` : ''; };
const jobsTxt = s => [...s.orders.map(o => o.no), ...s.rets.map(x => (x.kind === 'exchange' ? 'Almashtirish ' : 'Qaytarish ') + x.no), ...(s.cols || []).map(x => "Qarz yig'ish " + fm(x.amount))].join(', ');
const routeOf = did => D.routes.find(r => r.driver_id === did && r.date === today());
const stopNo = (did, cid) => { const i = routeOf(did)?.stops.indexOf(cid) ?? -1; return i < 0 ? null : i + 1; };
const llOf = c => [+c.lat, +c.lng];
const hasDepot = () => hasLL({ lat: D.settings.depot_lat, lng: D.settings.depot_lng });
const kmTxt = k => String(Math.round(k * 10) / 10).replace('.', ',');
// Yandex takes a start and many stops in one link; with no start the phone's own position is used
const ynav = (pts, from) => `https://yandex.uz/maps/?rtext=${from ? from.join(',') : ''}~${pts.map(p => p.join(',')).join('~')}&rtt=auto`;
/* shortest open path from the start through every point: nearest neighbour, then 2-opt and single-point moves */
function tsp(start, pts) {
  const n = pts.length; if (n < 2) return pts.slice();
  const P = [start, ...pts.map(p => p.ll)], Mx = P.map(a => P.map(b => km(a, b)));
  const left = new Set(pts.map((x, i) => i + 1)); let rt = [0];
  while (left.size) { const c = rt[rt.length - 1]; let b = -1, bd = Infinity; for (const j of left) if (Mx[c][j] < bd) { bd = Mx[c][j]; b = j; } rt.push(b); left.delete(b); }
  const d = (i, j) => i < 0 || j < 0 ? 0 : Mx[i][j];
  for (let pass = 0, imp = true; imp && pass < 60; pass++) {
    imp = false;
    for (let i = 1; i < rt.length - 1; i++) for (let k = i + 1; k < rt.length; k++) { const e = k + 1 < rt.length ? rt[k + 1] : -1; if (d(rt[i - 1], rt[k]) + d(rt[i], e) < d(rt[i - 1], rt[i]) + d(rt[k], e) - 1e-9) { rt = rt.slice(0, i).concat(rt.slice(i, k + 1).reverse(), rt.slice(k + 1)); imp = true; } }
    for (let i = 1; i < rt.length; i++) {
      const x = rt[i], a = rt[i - 1], b = i + 1 < rt.length ? rt[i + 1] : -1, gain = d(a, x) + d(x, b) - d(a, b), r2 = rt.slice(0, i).concat(rt.slice(i + 1));
      let best = -1, bc = gain - 1e-9; for (let j = 1; j <= r2.length; j++) { const p = r2[j - 1], q2 = j < r2.length ? r2[j] : -1, c = d(p, x) + d(x, q2) - d(p, q2); if (c < bc) { bc = c; best = j; } }
      if (best > 0) { r2.splice(best, 0, x); rt = r2; imp = true; }
    }
  }
  return rt.slice(1).map(i => pts[i - 1]);
}
// distance is along straight lines times 1.3 for the streets, so it is only an estimate
const stopsKm = stops => { let k = 0, prev = depot(); for (const id of stops) { const c = M.clients.get(id); if (hasLL(c)) { k += km(prev, llOf(c)); prev = llOf(c); } } return Math.round(k * roadK() * 10) / 10; };
// every shop the driver has a job at. A shop the office put at a time goes first («… gacha») or last («… dan keyin»),
// in the order of the times. keep: the order the office set by hand (the route's stops) — the other shops keep it,
// a new one is put in where the way gets the least longer; without it the way is made shortest
function makeRoute(did, keep = null) {
  const pos = new Map((keep || []).map((id, i) => [id, i])), at = id => String(pinOf(id)?.at || ''), kp = id => pos.get(id) ?? 1e9;
  const byT = (a, b) => at(a).localeCompare(at(b)) || kp(a) - kp(b), ll = id => hasLL(M.clients.get(id)) ? llOf(M.clients.get(id)) : null;
  const cids = jobCids(did), B = cids.filter(id => pinGrp(id) === 0).sort(byT), A = cids.filter(id => pinGrp(id) === 2).sort(byT), F = cids.filter(id => pinGrp(id) === 1);
  const from = [...B].reverse().map(ll).find(Boolean) || depot(), to = A.map(ll).find(Boolean);
  let mid;
  if (keep) {
    mid = F.filter(id => pos.has(id)).sort((a, b) => kp(a) - kp(b));
    for (const id of F.filter(id => !pos.has(id) && ll(id))) {
      const p = ll(id); let bi = mid.length, bc = Infinity;
      for (let i = 0; i <= mid.length; i++) {
        const a = mid.slice(0, i).reverse().map(ll).find(Boolean) || from, b = mid.slice(i).map(ll).find(Boolean) || to, c = km(a, p) + (b ? km(p, b) - km(a, b) : 0);
        if (c < bc - 1e-9) { bc = c; bi = i; }
      }
      mid.splice(bi, 0, id);
    }
    mid.push(...F.filter(id => !pos.has(id) && !ll(id)));
  } else mid = tsp(from, F.filter(ll).map(id => ({ id, ll: ll(id) }))).map(p => p.id).concat(F.filter(id => !ll(id)));
  const stops = [...B, ...mid, ...A];
  return { date: today(), driver_id: did, stops, km: stopsKm(stops), noLoc: cids.filter(id => !ll(id)).length };
}
// fresh: the office lets go of its order by hand and makes the way shortest again; hold: keep today's order (a shop's
// time was just set: only that shop moves, new ones are put in) without marking it as set by hand.
// Every saving says which version of the route it changes (rev): when another phone changed it meanwhile, the route is
// loaded again and made once more from what is saved; but an order set by hand that nobody here has seen is not let go of
// (fresh: the stops as the page showed them)
async function saveRoute(did, quiet = false, fresh = false, hold = false) {
  for (let n = 0; ; n++) {
    await load('routes', 'pins');   // the office may have just set the order or a time on another phone: start from what is saved
    const r0 = routeOf(did), man = !fresh && !!r0?.manual, keep = man || (hold && r0) ? r0.stops : null, r = makeRoute(did, keep);
    if (!r.stops.length) { if (!quiet) toast(`${sName(did)}: faol buyurtma yoki qaytarish yo'q`); return false; }
    if (fresh && String(r0?.stops) !== String(fresh) && String(r0?.stops) !== S.rtf?.[did]) return rtNew(did);   // (what this phone itself sent, its answer lost, is nobody else's)
    if (fresh) S.rtf = { ...S.rtf, [did]: String(r.stops) };
    try {
      // made again from what is saved, it is the same route: pressed again after a lost answer it does no harm (quiet: what called it says what came of it)
      if (!(await write('route', { id: did, c: did, hush: quiet, p: { date: r.date, driver_id: did, stops: r.stops, km: r.km, ...(HAS.pin !== false ? { rev: (r0?.rev ?? 0) + 1, ...(isBoss() ? { manual: man } : {}) } : {}) } }, () => { }))) return false;
    } catch (e) { if (n < 2 && routeRace(e)) continue; throw e; }
    if (!quiet) toast(`${S.role === 'driver' ? 'Marshrut' : sName(did) + ': marshrut'} tuzildi · ${r.stops.length} ta do'kon · taxminan ${kmTxt(r.km)} km${r.noLoc ? ` · ${r.noLoc} ta do'kon joylashuvsiz` : ''}`);
    return true;
  }
}
// the stops as the page shows them; the order is another one by now: it is shown, and the person decides again
const rtSeen = did => SEEN.routes.find(r => r.driver_id === did)?.stops || [];
const rtNew = did => { render(); toast(`${sName(did)}: marshrut tartibi shu orada o'zgargan. Yangisi ko'rsatildi: ko'rib chiqib, kerak bo'lsa yana bosing.`, 1, 9e3); return false; };
const routeRace = e => /boshqa telefonda o'zgardi/.test(e?.message || '');
// shops of the driver's jobs (orders to take, goods to take back, debts to collect) in route order; several jobs at
// one shop are one stop; shops added after the route was made come last, without a number
function routeStops(did) {
  const byC = new Map(), add = (cid, k, x) => { if (!byC.has(cid)) byC.set(cid, { orders: [], rets: [], cols: [] }); byC.get(cid)[k].push(x); };
  for (const o of pendingOf(did)) add(o.client_id, 'orders', o);
  for (const x of retsOf(did)) add(x.client_id, 'rets', x);
  for (const x of colsOf(did)) add(x.client_id, 'cols', x);
  const r = routeOf(did), ids = r ? r.stops.filter(id => byC.has(id)).concat([...byC.keys()].filter(id => !r.stops.includes(id))) : [...byC.keys()];
  return ids.map(id => ({ id, c: M.clients.get(id), n: stopNo(did, id), pin: pinOf(id), ...byC.get(id) }));
}
// the route no longer fits: a shop came after it was made ('new'), or a shop's time does not fit its place ('time')
function routeStale(did) {
  const st = routeStops(did); if (st.some(s => !s.n)) return 'new';
  const g = st.map(s => [pinGrp(s.id), String(s.pin?.at || '')]);
  return g.some((x, i) => i && (x[0] < g[i - 1][0] || (x[0] === g[i - 1][0] && x[0] !== 1 && x[1] < g[i - 1][1]))) ? 'time' : '';
}
function routeHtml(did, driver) {
  const stops = routeStops(did), r = routeOf(did);
  if (!stops.length) return `<p class="empty">${driver ? 'Sizga' : esc(sName(did)) + 'ga'} biriktirilgan faol buyurtma yoki qaytarish yo'q</p>`;
  if (!r) return `<button class="btn pri big" data-a="rtMake" data-id="${esc(did)}">Eng qisqa marshrutni tuzish (${stops.length} ta do'kon)</button>`;
  const geo = stops.filter(s => hasLL(s.c)), chunks = []; for (let i = 0; i < geo.length; i += 10) chunks.push(geo.slice(i, i + 10));
  const stale = routeStale(did);
  return `<div class="rbar"><span><b>Marshrut:</b> ${r.stops.length} ta do'kon · taxminan ${kmTxt(+r.km)} km · ${hm(r.created_at)} da${r.created_by && r.created_by !== S.me.id ? ` ${esc(sName(r.created_by))}` : ''} tuzilgan${r.manual ? " · tartibni ofis qo'lda belgilagan" : ''}${stale ? ` · <span class="red">${stale === 'new' ? "yangi buyurtma yoki qaytarish qo'shilgan" : "do'kon vaqti o'zgargan"}, yangilang</span>` : ''}</span>
    <button class="btn sm${stale ? ' pri' : ''}" data-a="rtMake" data-id="${esc(did)}">Yangilash</button>${!driver && r.manual && isBoss() ? `<button class="btn sm" data-a="rtFresh" data-id="${esc(did)}">Qo'lda tartibsiz, eng qisqa</button>` : ''}${driver ? `<button class="btn sm" data-a="rtMap">${S.f.d.map ? 'Xaritani yopish' : 'Xaritada'}</button>` : ''}</div>
    ${chunks.length ? `<div class="links" style="margin-bottom:12px"><span>Navigatorda ochish (Yandex):</span>${chunks.map((c, i) => `<a href="${esc(ynav(c.map(s => llOf(s.c)), driver ? null : depot()))}" target="_blank" rel="noopener">${c[0].n ?? i * 10 + 1}–${c[c.length - 1].n ?? i * 10 + c.length}</a>`).join('')}</div>` : ''}
    ${!driver || S.f.d.map ? `<div id="rt_map" class="lmap"></div><p class="mut" style="font-size:13px;margin:6px 0 0">O: ${hasDepot() ? 'ombor' : 'Toshkent markazi (ombor joylashuvini Sozlamalarda kiriting)'}. Raqamlar: borish tartibi. Chiziq to'g'ri yo'nalishni ko'rsatadi; ko'chalar bo'yicha yo'lni navigator havolasi beradi.</p>` : ''}`;
}
function routeMap(did) {
  const stops = routeStops(did).filter(s => hasLL(s.c)), st = depot(), m = lmap('rt_map', [st, ...stops.map(s => llOf(s.c))]); if (!m) return;
  L.polyline([st, ...stops.filter(s => s.n).map(s => llOf(s.c))], { color: '#1d2bd8', weight: 3, opacity: .75, dashArray: '6 6' }).addTo(m);
  pin(st, 'O', 'st', 'Ombor').addTo(m);
  for (const s of stops) pin(llOf(s.c), s.n || '+', s.n ? '' : 'mut', `${s.n ? s.n + '. ' : ''}${s.c.name}`).bindPopup(`<b>${s.n ? s.n + '. ' : ''}${esc(s.c.name)}</b>${s.pin ? ` · ${esc(pinTxt(s.pin))}` : ''}<br>${esc(cAddr(s.c))}<br>${esc(jobsTxt(s))}${s.orders.length ? ` · ${fm(sum(s.orders, o => o.total))} so'm` : ''}`).addTo(m);
}
// the office's list of stops: every job at the shop, its time, and the buttons to move it (among the stops of its kind:
// a shop with a time stands by its time) or to set its time
const routeList = did => {
  const st = routeStops(did), num = st.filter(s => s.n), ed = isBoss() && HAS.pin, key = s => esc(did + '|' + s.id);
  return `<div class="rlist">${st.map(s => {
    const i = num.indexOf(s), up = ed && i > 0 && pinSame(num[i - 1].id, s.id), dn = ed && i >= 0 && i < num.length - 1 && pinSame(num[i + 1].id, s.id);
    return `<div><span class="num${s.n ? '' : ' x'}">${s.n ?? '+'}</span><span><b>${esc(s.c?.name || '—')}</b>${s.pin ? ` <span class="bdg warn">${esc(pinTxt(s.pin))}</span>` : ''}<br><small>${[esc(cAddr(s.c)), hasLL(s.c) ? '' : '<span class="red">joylashuvsiz</span>', esc(jobsTxt(s))].filter(Boolean).join(' · ')}</small>${s.pin?.note ? `<br><small>«${esc(s.pin.note)}»</small>` : ''}</span>
    <span class="n">${s.orders.length ? fm(sum(s.orders, o => o.total)) : ''}${ed ? `<span class="rmv">${up ? `<button class="btn sm" data-a="rtUp" data-id="${key(s)}" aria-label="Yuqoriga" title="Yuqoriga">↑</button>` : ''}${dn ? `<button class="btn sm" data-a="rtDown" data-id="${key(s)}" aria-label="Pastga" title="Pastga">↓</button>` : ''}<button class="btn sm" data-a="rtPin" data-id="${key(s)}">Vaqt</button></span>` : ''}</span></div>`; }).join('')}</div>`;
};
// the office moves a stop one place up or down among the numbered stops of its kind (and hour); the route keeps that
// order. A route changed meanwhile on another phone is shown again, not overwritten
async function rtMove(key, dir) {
  const [did, cid] = key.split('|'), seen = rtSeen(did);
  // moved before and never answered: if that has arrived, moving again would move it one place more
  for await (const x of wAgo(e => e.id === 'rtmove:' + did)) {
    if (x.lost || x.hid) return;
    if (x.fate === 'is') { await saved('routes'); render(); return toast(`Avvalgi surishingiz bajarilgan ekan, ${wWhen(x.t)}. Yana surish kerak bo'lsa, yana bosing.`, 0, 9e3); }
  }
  await load('routes', 'pins'); const r = routeOf(did); if (!r) return render();
  const num = routeStops(did).filter(s => s.n), i = num.findIndex(s => s.id === cid), j = i + dir;
  const l = seen.filter(id => num.some(s => s.id === id)); if (l[l.indexOf(cid) + dir] !== num[j]?.id) return rtNew(did);   // beside it stands another one than on the screen
  if (i < 0 || j < 0 || j >= num.length) return render();
  if (!pinSame(num[j].id, cid)) { render(); return toast("Vaqti belgilangan do'kon vaqti bo'yicha turadi: uni «Vaqt» bilan o'zgartiring"); }
  const st = r.stops.slice(), a = st.indexOf(cid), b = st.indexOf(num[j].id); [st[a], st[b]] = [st[b], st[a]];
  try { await write('rtmove', { id: did, c: did, p: { stops: st }, km: stopsKm(st), old: r }); }
  catch (e) { if (routeRace(e)) { await load('routes'); render(); } throw e; }
}
function pinSheet(key) {
  if (!ready(() => pinSheet(key), ['pins'])) return;
  const [, cid] = key.split('|'), p = pinOf(cid), c = M.clients.get(cid);
  openSheet(`${shHead('Vaqt · ' + (c?.name || ''))}<div class="sh-b">
    <p class="mut" style="margin:0">Bugun shu do'konga qachon borish kerak. «… dan keyin» — marshrut oxiriga, «… gacha» — boshiga qo'yiladi (bir nechtasi bo'lsa, soat tartibida). Marshrut qayta tuzilganda ham joyida qoladi, izoh dostavshikka ko'rinadi.</p>
    <div class="row2"><label class="fld"><span>Qachon</span><select id="pn_m">${opts([['', "Vaqt yo'q"], ['after', '… dan keyin'], ['before', '… gacha']], p?.mode || '')}</select></label>
    <label class="fld"><span>Soat</span><input id="pn_t" type="time" value="${esc(String(p?.at || '').slice(0, 5))}"></label></div>
    <label class="fld"><span>Dostavshikka izoh</span><input id="pn_n" maxlength="200" value="${esc(p?.note || '')}" placeholder="Mas'ul kechqurun bo'ladi"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rtPinSave" data-id="${esc(key)}">Saqlash</button></div>`); S.was = p || null;
}
async function pinSave(key) {
  const [did, cid] = key.split('|'), m = $('#pn_m').value, t = $('#pn_t').value, n = $('#pn_n').value.trim();
  if (m && !/^\d\d:\d\d/.test(t)) { $('#pn_t').focus(); return toast('Soatni yozing', 1); }
  let now = null; if (!(await write('pin', { id: cid, c: cid, p: { key: { date: today(), client_id: cid }, was: wPick(S.was, 'mode at note'), now: m ? { mode: m, at: t.length === 5 ? t + ':00' : t, note: n || null } : null } }, (id, r) => { now = r[0]; }))) return;
  // another person has set it meanwhile: not written over, and the next press goes over what is said here
  if (!now.ok) { S.was = now.row; load('pins').then(netDraw, () => { }); return toast(`${cName(cid)}: vaqti shu orada o'zgargan. Bazada — ${now.row ? [pinTxt(now.row), now.row.note].filter(Boolean).join(', ') : "vaqt yo'q"}. Sizniki saqlanmadi: uning ustidan yozish uchun yana bosing.`, 1, 12e3); }
  closeSheet();
  // the time is written: if the routes cannot be made again now, that is said by itself, not as «try again»
  let ok = await saved('pins', 'routes');
  if (ok) try {
    for (const d of staffBy('driver').filter(d => (d.id === did || routeOf(d.id)) && jobCids(d.id).includes(cid))) await saveRoute(d.id, true, false, true);
    await saved('routes');
  } catch (e) { ok = false; console.warn('marshrut', e); if (e?.constructor !== Error) logErr(e, 'marshrut'); }
  render();
  if (ok) toast(m ? 'Vaqt saqlandi, marshrut yangilandi' : 'Vaqt olib tashlandi, marshrut yangilandi');
  else toast(`${m ? 'Vaqt yozildi' : 'Vaqt olib tashlandi'}, lekin marshrut hali qayta tuzilmadi: internet qaytgach marshrutda «Yangilash»ni bosing.`, 0, 9e3);
}

VIEWS.marshrut = {
  need: 'orders routes pins cols rets',
  html() {
    const drs = staffBy('driver'), un = D.orders.filter(o => o.status === 'new' && !o.driver_id), sel = drs.some(d => d.id === S.f.r.dr) ? S.f.r.dr : drs.find(d => jobCids(d.id).length)?.id || '';
    S.f.r.dr = sel;
    return `<div class="vh"><h1>Marshrutlar</h1><button class="btn" data-a="rtSplit">Yangi buyurtmalarni bo'lish</button><button class="btn pri" data-a="rtAll">Hammasi uchun marshrut tuzish</button></div>
      <p class="note">Marshrut ${hasDepot() ? 'ombordan' : 'Toshkent markazidan (ombor joylashuvini <a href="#sozlama">Sozlamalar</a>da kiriting)'} boshlanib, do'konlar orasidagi eng qisqa tartibda tuziladi: yetkaziladigan buyurtmalar va qaytarib olinadigan mollar birga, bitta do'kondagi ishlar — bitta to'xtash. Masofa to'g'ri chiziq bo'yicha hisoblanib, ko'chalar uchun 1,3 ga ko'paytiriladi, shuning uchun taxminiy. Do'konni ↑ ↓ bilan suring yoki «Vaqt» bilan soatini belgilang (masalan, «17:00 dan keyin» — marshrut oxiriga): marshrut yangilanganda ham shunday qoladi. Dostavshik shu tartibni o'z telefonida «Yetkazish» bo'limida ko'radi.</p>
      ${un.length ? `<p class="note"><b>${un.length} ta yangi buyurtma</b> hali dostavshikka biriktirilmagan. «Yangi buyurtmalarni bo'lish» ularni hududlar bo'yicha teng taqsimlaydi.</p>` : ''}
      ${drs.length ? `<table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Buyurtmalar</th><th class="n">Qaytarish</th>${HAS.col ? '<th class="n">Qarz yig\'ish</th>' : ''}<th class="n">Do'konlar</th><th class="n">Summa</th><th>Marshrut</th><th></th></tr></thead><tbody>
      ${drs.map(d => { const os = pendingOf(d.id), rs = retsOf(d.id), cs = colsOf(d.id), r = routeOf(d.id), nc = jobCids(d.id).length, stale = r && routeStale(d.id);
        return `<tr class="click" data-a="rtShow" data-id="${esc(d.id)}"${sel === d.id ? ' style="background:var(--soft)"' : ''}><td><b>${esc(d.name)}</b></td><td class="n">${os.length}</td><td class="n">${rs.length}</td>${HAS.col ? `<td class="n">${cs.length ? `${cs.length} · ${fm(sum(cs, x => x.amount))}` : '0'}</td>` : ''}<td class="n">${nc}</td><td class="n">${fm(sum(os, o => o.total))}</td>
        <td>${r ? `<span class="bdg ${stale ? 'warn' : 'ok'}">~${kmTxt(+r.km)} km</span> <small>${hm(r.created_at)}${stale ? ' · eskirgan' : ''}${r.manual ? " · qo'lda" : ''}</small>` : nc ? '<span class="mut">Tuzilmagan</span>' : ''}</td>
        <td>${nc ? `<button class="btn sm" data-a="rtMake" data-id="${esc(d.id)}">${r ? 'Yangilash' : 'Tuzish'}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
      ${sel ? `<section class="sec" style="margin-top:24px"><h2>${esc(sName(sel))} marshruti</h2>${routeHtml(sel, false)}${routeOf(sel) ? routeList(sel) : ''}</section>` : '<p class="mut" style="margin-top:14px">Dostavshiklarda faol buyurtma yoki qaytarish yo\'q.</p>'}`
      : '<p class="empty">Dostavshiklar qo\'shilmagan. <a href="#xodim">Xodimlar</a></p>'}`;
  },
  after() { if (S.f.r.dr && routeOf(S.f.r.dr)) routeMap(S.f.r.dr); },
};
/* split new orders between drivers: by angle around the warehouse, equal in count, so each gets shops near each other */
function sweep(pts, k) {
  const o = depot(), cs = Math.cos(o[0] * Math.PI / 180), a = pts.map(p => ({ ...p, g: Math.atan2(p.ll[0] - o[0], (p.ll[1] - o[1]) * cs) })).sort((x, y) => x.g - y.g);
  let gi = 0, gm = -1; for (let i = 0; i < a.length; i++) { const g = i ? a[i].g - a[i - 1].g : a[0].g + 2 * Math.PI - a[a.length - 1].g; if (g > gm) { gm = g; gi = i; } }
  const r = a.slice(gi).concat(a.slice(0, gi)), out = Array.from({ length: k }, () => []); r.forEach((p, i) => out[Math.min(k - 1, Math.floor(i * k / r.length))].push(p.id)); return out;
}
function splitSheet() {
  if (!ready(() => splitSheet(), [], [], null, ['orders', 'routes'])) return;
  const un = D.orders.filter(o => o.status === 'new' && !o.driver_id), drs = staffBy('driver');
  if (!un.length) return toast("Biriktirilmagan yangi buyurtma yo'q"); if (!drs.length) return toast("Dostavshiklar qo'shilmagan", 1);
  openSheet(`${shHead("Buyurtmalarni bo'lish")}<div class="sh-b"><p style="margin:0">${un.length} ta yangi buyurtma tanlangan dostavshiklarga hududlar bo'yicha teng bo'linadi: har biriga bir-biriga yaqin do'konlar tushadi. Buyurtmalar «Tasdiqlangan» bo'ladi va marshrut o'zi tuziladi.</p>
    <div class="fld"><span>Dostavshiklar</span>${drs.map(d => `<label class="chk"><input type="checkbox" class="sp_dr" value="${esc(d.id)}" checked> ${esc(d.name)} <small>· hozir ${pendingOf(d.id).length} ta buyurtmasi bor</small></label>`).join('')}</div></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="rtSplitSave">Bo'lish va tasdiqlash</button></div>`);
}
async function splitSave(btn) {
  const dids = $$('.sp_dr', sbox).filter(x => x.checked).map(x => x.value); if (!dids.length) return toast('Kamida bitta dostavshikni tanlang', 1);
  const un = D.orders.filter(o => o.status === 'new' && !o.driver_id), pts = un.filter(o => hasLL(M.clients.get(o.client_id))).map(o => ({ id: o.id, ll: llOf(M.clients.get(o.client_id)) }));
  const g = sweep(pts, dids.length); un.filter(o => !hasLL(M.clients.get(o.client_id))).forEach((o, i) => g[i % dids.length].push(o.id));
  await busy(btn, async () => {
    // given driver by driver: broken off in the middle, it says how many are given already; pressed again, it gives the rest
    let n = 0; const all = sum(g, l => l.length), said = () => n ? `${all} ta buyurtmadan ${n} tasi biriktirildi (${dids.filter((d, i) => g[i].done).map(sName).join(', ')}). ` : '';
    for (let i = 0; i < dids.length; i++) if (g[i].length) {
      try { if (!(await write('oassign', { id: dids[i], c: dids[i], p: { ids: g[i], drv: dids[i], was: Object.fromEntries(g[i].map(x => [x, null])) }, part: said() }, (x, k) => { n += k; g[i].done = 1; }))) { if (n) load('orders').then(netDraw, () => { }); return; } }
      catch (e) { if (!n) throw e; load('orders').then(netDraw, () => { }); throw new Error(`${said()}Qolgani biriktirilmadi: ${errText(e)}`); }
    }
    // the orders are given to the drivers: if the routes cannot be made now, that is said by itself, not as «try again»
    closeSheet(); let ok = await saved('orders');
    if (ok) try { for (const d of dids) await saveRoute(d, true); await saved('routes'); } catch (e) { ok = false; console.warn('marshrut', e); if (e?.constructor !== Error) logErr(e, 'marshrut'); }
    if (ok) toast(`${n} ta buyurtma ${dids.length} ta dostavshikka bo'lindi, marshrutlar tuzildi`);
    else toast(`${n} ta buyurtma ${dids.length} ta dostavshikka bo'lindi. Marshrutlar hali tuzilmadi: internet qaytgach «Hammasi uchun marshrut tuzish»ni bosing.`, 0, 9e3);
    render();
  });
}

const roadK = () => +D.settings?.road_k || 1.3;

/* office: where everyone is now */
VIEWS.xarita = {
  need: 'locs tg visits',
  html() {
    const field = D.staff.filter(s => (s.role === 'agent' || s.role === 'driver') && s.active), last = new Map();
    for (const l of D.locs) last.set(l.staff_id, l);
    const isToday = S.f.v.date === today();
    return `<div class="vh"><h1>Xodimlar qayerda</h1>${isToday ? '' : `<span class="bdg warn">${dFull(S.f.v.date)} holati</span> <button class="btn sm" data-a="vToday">Bugunga qaytish</button>`}</div>
      <div id="x_map" class="lmap"></div>
      <div class="sec" style="margin-top:20px"><div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th>Oxirgi joylashuv</th><th class="n">Aniqlik</th><th>Bugungi tashrif</th><th>Telegram</th><th></th></tr></thead><tbody>
      ${field.map(s => { const l = last.get(s.id); return `<tr><td><b>${esc(s.name)}</b> <span class="tag">${RL[s.role]}</span></td><td>${l ? `${hm(l.at)} <span class="mut">(${ago(l.at)}${l.source === 'telegram' ? ', Telegram' : ''})</span>` : '<span class="mut">Bugun yubormagan</span>'}</td><td class="n">${l?.accuracy ? '±' + Math.round(l.accuracy) + ' m' : ''}</td><td>${D.visits.filter(v => v.staff_id === s.id).length}</td><td>${tgBadge(D.tg.get(s.id))}</td><td>${l ? `<a href="${esc(ymap([l.lat, l.lng]))}" target="_blank" rel="noopener">Yandex</a> · ` : ''}<button class="btn sm" data-a="vSt" data-id="${esc(s.id)}">Yo'li</button></td></tr>`; }).join('')}</tbody></table></div>
      <p class="note">Joylashuv ikki yo'l bilan keladi: xodimning telefonida ilova ochiq turganda, va Telegram'da jonli joylashuvni ulashganda (ilova yopiq bo'lsa ham). Telegram bot Sozlamalarda ulanadi, xodim esa «Keldim» bo'limidan o'z akkauntini ulaydi.</p></div>`;
  },
  after() {
    const last = new Map(); for (const l of D.locs) last.set(l.staff_id, l);
    const ls = [...last.values()].filter(l => M.staff.get(l.staff_id)?.active);
    const m = lmap('x_map', ls.map(l => [l.lat, l.lng])); if (!m) return;
    for (const l of ls) { const s = M.staff.get(l.staff_id), fresh = Date.now() - new Date(l.at) < 15 * 60e3; pin([l.lat, l.lng], esc(s?.name || '?'), 'st ' + (fresh ? 'ok' : 'mut'), s?.name).bindPopup(`<b>${esc(s?.name)}</b><br>${hm(l.at)} (${ago(l.at)})`).addTo(m); }
  },
};

/* ---------- the agent's map «Xarita» (stage 29: stage 3g of the map, item 4; the owner's word of 21.12.2026) ----------
   His own shops around him (the database gives him no other), the nearest first. A dot's colour is today: in today's
   plan, an order taken today, another day; a shop with a debt has the dot's right half red. Zoomed in, the names stand
   by the dots (how the shop is written). A tap opens the shop: photos, address and landmark, the seller's phone, the
   debt, the last order, and the buttons to write an order, say «Keldim», go there and see its whole history.
   «Yo'lim»: the shops he picks for today, in the order the program proposes (the shortest way from where he is), or in
   his own once he moves one. Kept on this phone only, for today: the office does not see it. */
const YQ_C = { plan: '#6a4fd6', ord: '#1f8a4c', oth: '#2f7fd8', debt: '#d8343a' };
const yqKm = m => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
// today's marks: the shops of today's plan, visited today, an order taken today (by him: dated today, or written today for a later day)
function yqMarks() {
  const me = S.me?.id, td = today(), day = isoDay();
  return { vis: new Set(D.visits.filter(v => v.date === td && v.staff_id === me).map(v => v.client_id)),
    ord: new Set(D.orders.filter(o => (o.date === td || tkDay(o.created_at) === td) && o.status !== 'cancelled' && o.agent_id === me).map(o => o.client_id)),
    plan: c => cDays(c, me).includes(day) };
}
const yqMine = () => D.clients.filter(c => isMine(c) && c.active !== false && !c.merged_into);
// the shops on screen: the filter (all his, today's plan, with a debt) and the search; the nearest first, then today's plan, then by name
function yqList() {
  const f = S.f.y, qq = f.q.trim().toLowerCase(), k = yqMarks(), pos = S.pos;
  const l = yqMine().filter(c => (f.who !== 'today' || k.plan(c)) && (f.who !== 'debt' || debtOf(c.id) > 0.5)
    && (!qq || [c.name, c.firm, c.contact, c.phone, c.phone2, c.address, c.landmark, c.district].join(' ').toLowerCase().includes(qq)));
  const far = c => pos && hasLL(c) ? distM(pos, c) : Infinity;
  return { k, l: l.map(c => ({ c, m: far(c), p: k.plan(c) })).sort((a, b) => a.m - b.m || b.p - a.p || a.c.name.localeCompare(b.c.name)) };
}
const yqCol = (c, k) => k.ord.has(c.id) ? YQ_C.ord : k.plan(c) ? YQ_C.plan : YQ_C.oth;
// a dot: its colour, the right half red with a debt, the number of the shop in today's way
const yqDot = (c, k, n = '') => { const b = yqCol(c, k); return `<span class="dp${n ? ' n' : ''}" style="background:${debtOf(c.id) > 0.5 ? `linear-gradient(90deg,${b} 50%,${YQ_C.debt} 50%)` : b}">${n}</span>`; };
const yqIcon = (c, k, n) => L.divIcon({ className: '', html: yqDot(c, k, n), iconSize: null, iconAnchor: n ? [13, 13] : [9, 9] });
const yqGpsTxt = () => S.pos ? (S.pos.acc <= 100 ? `GPS ±${Math.round(S.pos.acc)} m` : `GPS zaif: ±${Math.round(S.pos.acc)} m`) : 'GPS kutilmoqda…';
const yqLeg = () => `<p class="yleg"><span><span class="dp" style="background:${YQ_C.plan}"></span> bugungi reja</span><span><span class="dp" style="background:${YQ_C.ord}"></span> bugun buyurtma olindi</span><span><span class="dp" style="background:${YQ_C.oth}"></span> boshqa kun</span><span><span class="dp" style="background:linear-gradient(90deg,${YQ_C.oth} 50%,${YQ_C.debt} 50%)"></span> qizil yarmi — qarzi bor</span></p>`;
function yqRow(c, m, k, no) {
  const lo = D.lastOrd.get(c.id), dv = debtOf(c.id), n = no.get(c.id) || '';
  return `<div class="yr"><button class="yb" data-a="yqOpen" data-id="${esc(c.id)}">${yqDot(c, k, n)}<span class="yt"><b>${esc(c.name)}</b>${k.plan(c) ? ' <span class="tag">Bugun</span>' : ''}${k.ord.has(c.id) ? ' <span class="tag">Buyurtma ✓</span>' : k.vis.has(c.id) ? ' <span class="tag">Borildi</span>' : ''}
    <small>${esc(cAddr(c) || '—')}</small><small>${lo ? 'Oxirgi buyurtma ' + dFull(lo) : "Buyurtma hali yo'q"}${dv > 0.5 ? ` · <span class="red">qarz ${fm(dv)}</span>` : ''}</small></span>${m < Infinity ? `<small class="yd">${yqKm(m)}</small>` : ''}</button>
    <button class="btn sm" data-a="yolTog" data-id="${esc(c.id)}" aria-pressed="${!!n}">${n ? "✓ Yo'lda" : "+ Yo'lga"}</button></div>`;
}
const YQ_MAX = 30;
function yqRows() {
  const { l, k } = yqList(), no = new Map(yolGet().stops.map((id, i) => [id, i + 1])), ll = l.filter(x => hasLL(x.c)), nl = l.filter(x => !hasLL(x.c));
  if (!l.length) return `<p class="empty">${S.f.y.q ? "Topilmadi: boshqacha yozib ko'ring" : yqMine().length ? "Bu ro'yxatda do'kon yo'q" : "Sizga hali do'kon biriktirilmagan: ofisga ayting"}</p>`;
  return `${ll.length ? `<div class="ylist">${ll.slice(0, YQ_MAX).map(x => yqRow(x.c, x.m, k, no)).join('')}</div>` : ''}
    ${ll.length > YQ_MAX ? `<p class="mut">Yana ${ll.length - YQ_MAX} ta uzoqroqda: kerakligini qidiruvga yozing yoki xaritada bosing.</p>` : ''}
    ${nl.length ? `<details class="ynl"${ll.length ? '' : ' open'}><summary>Joylashuvsiz: ${nl.length} ta do'kon</summary><p class="mut" style="margin:6px 0">Xaritada yo'q. Do'kon ichida turib kartasini oching va «Hozirgi joyim»ni bosing.</p><div class="ylist">${nl.map(x => yqRow(x.c, Infinity, k, no)).join('')}</div></details>` : ''}`;
}
/* ---------- the weekly plan («Haftalik reja», 0030): the program spreads an agent's shops over the days of the week;
   the office (any agent) or his supervisor (his own agents) corrects it by hand and saves, at any time, also in the
   middle of the day: the agent's today's plan follows at once (his phone reads the shops again on the change) ---------- */
const WK_C = ['#2f7fd8', '#1f8a4c', '#d8343a', '#8a4fd6', '#e08a00', '#0f9da6', '#7a5c3a'];
const wkS = () => S.wk || (S.wk = { aid: '', days: [1, 2, 3, 4, 5, 6], keep: true, edit: new Map(), day: 0, q: '', res: null, saving: false });
const wkAgents = () => staffBy('agent').filter(a => isBoss() || (S.role === 'supervisor' && a.supervisor_id === S.me?.id));
const wkMay = aid => isBoss() || (S.role === 'supervisor' && M.staff.get(aid)?.supervisor_id === S.me?.id);
const wkSame = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const wkDays = l => [...new Set((l || []).map(Number))].filter(d => d >= 1 && d <= 7).sort((a, b) => a - b);
// an agent's shops: f 1 he is its agent (its visit_days), 2 its second agent (visit_days2)
const wkShops = (aid, l = D.clients) => l.filter(c => c.active !== false && !c.merged_into && (c.agent_id === aid || c.agent2_id === aid)).map(c => {
  const f = c.agent_id === aid ? 1 : 2; return { c, id: c.id, f, cur: wkDays(f === 1 ? c.visit_days : c.visit_days2), ll: hasLL(c) ? llOf(c) : null };
});
// m more visits spread so that the days come out as equal as they can: each to the day that has the fewest so far
const wkRooms = (loads, m) => { const r = loads.map(() => 0); for (let i = 0; i < m; i++) { let b = 0; for (let k = 1; k < loads.length; k++) if (loads[k] + r[k] < loads[b] + r[b]) b = k; r[b]++; } return r; };
// The split (only the shops and the days in, each shop's days out; the same shops give the same answer every time).
// keep: a shop visited on two days or more keeps its days, and the days it fills take fewer of the others. The rest is
// spread so that the days come out equal. Shops with a location are cut into areas of those sizes, each as tight as it
// can be: a sweep around their middle to start, then each shop to the nearest area that still has room (the hardest
// to place first), then swaps that bring both shops nearer to their areas. The areas go to the days so that the days
// come out equal (one shop more or less) and the most shops keep the day they have. Shops without a location go to the
// lightest days (their own if it is one).
function weekSplit(list, days, keep) {
  days = wkDays(days); const K = days.length, out = new Map(), load = new Map(days.map(d => [d, 0]));
  if (!K) return out;
  for (const s of keep ? list.filter(x => x.cur.length > 1) : []) { out.set(s.id, s.cur.slice()); for (const d of s.cur) if (load.has(d)) load.set(d, load.get(d) + 1); }
  const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0, free = list.filter(s => !out.has(s.id)), P = free.filter(s => s.ll).sort(byId), Q = free.filter(s => !s.ll).sort(byId), N = P.length;
  // each day's places; the shops without a location take theirs from the days with the most, the rest is the areas'
  const size = wkRooms(days.map(d => load.get(d)), N + Q.length);
  for (let i = 0; i < Q.length; i++) { let b = 0; for (let k = 1; k < K; k++) if (size[k] > size[b]) b = k; size[b]--; }
  if (N) {
    const lat0 = P.reduce((t, s) => t + s.ll[0], 0) / N, lng0 = P.reduce((t, s) => t + s.ll[1], 0) / N, cs = Math.cos(lat0 * Math.PI / 180);
    const xy = P.map(s => [(s.ll[1] - lng0) * cs * 111.32, (s.ll[0] - lat0) * 110.57]), d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
    // the start: around the middle, cut where the gap between two neighbouring shops is the widest
    const ang = xy.map((p, i) => [Math.atan2(p[1], p[0]), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let gi = 0, gm = -1; for (let i = 0; i < N; i++) { const g = i ? ang[i][0] - ang[i - 1][0] : ang[0][0] + 2 * Math.PI - ang[N - 1][0]; if (g > gm) { gm = g; gi = i; } }
    let area = new Array(N); { let k = 0, c = 0; for (const [, i] of ang.slice(gi).concat(ang.slice(0, gi))) { while (c >= size[k]) { k++; c = 0; } area[i] = k; c++; } }
    const mids = () => { const m = Array.from({ length: K }, () => [0, 0, 0]); xy.forEach((p, i) => { const a = m[area[i]]; a[0] += p[0]; a[1] += p[1]; a[2]++; }); return m.map(a => a[2] ? [a[0] / a[2], a[1] / a[2]] : [0, 0]); };
    for (let it = 0; it < 40; it++) {
      const C = mids(), room = size.slice(), Dm = xy.map(p => C.map(c => d2(p, c))), nx = new Array(N);
      const reg = Dm.map((r, i) => { const s = r.filter((_, k) => size[k] > 0).sort((a, b) => a - b); return [s.length > 1 ? s[1] - s[0] : 0, i]; }).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      for (const [, i] of reg) { let b = -1; for (let k = 0; k < K; k++) if (room[k] > 0 && (b < 0 || Dm[i][k] < Dm[i][b])) b = k; nx[i] = b; room[b]--; }
      const same = nx.every((a, i) => a === area[i]); area = nx; if (same) break;
    }
    for (let pass = 0, imp = true; imp && pass < 20; pass++) {
      imp = false; const C = mids();
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = area[i], b = area[j]; if (a !== b && d2(xy[i], C[b]) + d2(xy[j], C[a]) < d2(xy[i], C[a]) + d2(xy[j], C[b]) - 1e-9) { area[i] = b; area[j] = a; imp = true; }
      }
    }
    // which area on which day: every order is tried (7 days: 5040). The days must come out as equal as they can
    // (one shop more or less is let), and of those the order where the most shops keep the day they have wins
    const cnt = Array.from({ length: K }, () => new Map()); P.forEach((s, i) => { for (const d of s.cur) cnt[area[i]].set(d, (cnt[area[i]].get(d) || 0) + 1); });
    const base = days.map(d => load.get(d)), all = [], p = [], used = [];
    const spr = l => {   // the days' spread once the shops without a location are added to the lightest
      l = l.slice().sort((x, y) => x - y); let q = Q.length, i = 0;
      while (q > 0) { while (i + 1 < K && l[i + 1] === l[0]) i++; const nx = i + 1 < K ? l[i + 1] : Infinity, can = (nx - l[0]) * (i + 1);
        if (q >= can) { for (let k = 0; k <= i; k++) l[k] = nx; q -= can; } else { const up = Math.floor(q / (i + 1)), r = q % (i + 1); for (let k = 0; k <= i; k++) l[k] += up + (k < r ? 1 : 0); q = 0; } }
      return Math.max(...l) - Math.min(...l);
    };
    const go = () => {
      if (p.length === K) { let kept = 0; const l = base.slice(); p.forEach((di, a) => { kept += cnt[a].get(days[di]) || 0; l[di] += size[a]; }); all.push([spr(l), kept, p.slice()]); return; }
      for (let di = 0; di < K; di++) if (!used[di]) { used[di] = 1; p.push(di); go(); p.pop(); used[di] = 0; }
    };
    go();
    const lo = Math.min(...all.map(x => x[0])); let pick = null;
    for (const x of all) if (x[0] <= lo + 1 && (!pick || x[1] > pick[1] || (x[1] === pick[1] && x[0] < pick[0]))) pick = x;
    const best = pick[2]; P.forEach((s, i) => out.set(s.id, [days[best[area[i]]]])); best.forEach((di, a) => load.set(days[di], load.get(days[di]) + size[a]));
  }
  for (const s of Q) {
    const m = Math.min(...load.values()), light = days.filter(d => load.get(d) === m), d = light.find(x => s.cur.includes(x)) ?? light[0];
    out.set(s.id, [d]); load.set(d, m + 1);
  }
  return out;
}
// a day's way: from its shop farthest from the middle through all of them in the shortest order (an estimate: straight
// lines times the streets' factor); kept for the same shops, so moving one shop does not count every day again
function wkWay(lls) {
  if (lls.length < 2) return { path: lls.slice(), km: 0 };
  const key = lls.map(p => p.join(',')).sort().join(';'), C = S.wkC || (S.wkC = new Map()); if (C.has(key)) return C.get(key);
  const m = [lls.reduce((t, p) => t + p[0], 0) / lls.length, lls.reduce((t, p) => t + p[1], 0) / lls.length];
  let fi = 0; lls.forEach((p, i) => { if (km(p, m) > km(lls[fi], m)) fi = i; });
  const path = [lls[fi], ...tsp(lls[fi], lls.filter((_, i) => i !== fi).map(ll => ({ ll }))).map(x => x.ll)];
  let k = 0; for (let i = 1; i < path.length; i++) k += km(path[i - 1], path[i]);
  const r = { path, km: k * roadK() }; if (C.size > 60) C.clear(); C.set(key, r); return r;
}
const wkTxt = d => d.length ? d.map(x => DAYS[x - 1]).join(', ') : 'kunsiz';
// a change on screen keeps the days it was made over (base): if someone else saves this shop meanwhile, the shop is
// read again live and the change is not sent over theirs unseen (the server refuses it as well)
const wkNd = (w, s) => w.edit.get(s.id)?.d || s.cur;
const wkStale = (w, s) => { const e = w.edit.get(s.id); return !!e && !wkSame(e.base, s.cur); };
// the screen is not drawn again under the hands (a day being picked, the search being typed, saving): it waits
const wkHold = () => S.view === 'hafta' && (!!S.wk?.saving || $('#ask')?.hidden === false || !!document.activeElement?.matches?.('.wk_sel, #wk_q'));
VIEWS.hafta = {
  need: 'wk',
  html() {
    const w = wkS(), ags = wkAgents();
    if (!ags.length) return `<div class="vh"><h1>Haftalik reja</h1></div><p class="empty">${S.role === 'supervisor' ? "Sizga biriktirilgan agent yo'q" : "Agentlar qo'shilmagan"}</p>`;
    if (!ags.some(a => a.id === w.aid)) { w.aid = ags[0].id; w.edit = new Map(); w.res = null; w.day = 0; }
    const may = wkMay(w.aid), sh = wkShops(w.aid), nd = s => wkNd(w, s), ch = sh.filter(s => w.edit.has(s.id) && !wkSame(nd(s), s.cur)), st = sh.filter(s => wkStale(w, s));
    const on = [1, 2, 3, 4, 5, 6, 7].filter(d => w.days.includes(d) || sh.some(s => nd(s).includes(d)));
    const per = d => sh.filter(s => nd(s).includes(d)), now = d => sh.filter(s => s.cur.includes(d)).length;
    const visits = w.days.reduce((t, d) => t + per(d).length, 0), avg = w.days.length ? visits / w.days.length : 0;
    const none = sh.filter(s => !nd(s).length), noLL = sh.filter(s => !s.ll);
    const card = d => {
      const l = per(d), n = l.length, way = wkWay(l.filter(s => s.ll).map(s => s.ll)), off = !w.days.includes(d);
      const warn = off && n ? 'dam olish kuni' : !off && avg >= 5 && n > avg * 1.3 && n - avg > 4 ? "ko'p" : !off && avg >= 5 && n < avg * .7 && avg - n > 4 ? 'kam' : '';
      return `<button class="kpi wkd${w.day === d ? ' on' : ''}" data-a="wkDay" data-id="${d}" aria-pressed="${w.day === d}"><span><i class="wdot" style="background:${WK_C[d - 1]}"></i>${DAYN[d - 1]}</span>
        <b>${n}</b><small>ta do'kon${way.km ? ` · ~${kmTxt(way.km)} km` : ''}${ch.length && n !== now(d) ? ` · hozir ${now(d)}` : ''}</small>${warn ? `<small class="${warn === 'kam' ? 'mut' : 'red'}">${warn}</small>` : ''}</button>`;
    };
    // the list: the chosen day's shops in the order of its way, or all of them by name
    const qq = w.q.trim().toLowerCase(), hit = s => !qq || [s.c.name, s.c.address, s.c.district, s.c.landmark, s.c.phone].some(x => String(x || '').toLowerCase().includes(qq));
    let list = sh.filter(s => (!w.day || nd(s).includes(w.day)) && hit(s));
    if (w.day) { const way = wkWay(list.filter(s => s.ll).map(s => s.ll)), at = new Map(way.path.map((p, i) => [p.join(','), i])); list.sort((a, b) => (a.ll ? at.get(a.ll.join(',')) ?? 1e6 : 1e6) - (b.ll ? at.get(b.ll.join(',')) ?? 1e6 : 1e6) || a.c.name.localeCompare(b.c.name)); }
    else list.sort((a, b) => a.c.name.localeCompare(b.c.name));
    const sel = s => { const d = nd(s), one = d.length === 1 ? d[0] : 0;
      return `<select class="wk_sel" data-id="${esc(s.id)}" aria-label="${esc(s.c.name)}: kuni"${may && !w.saving ? '' : ' disabled'}>${!d.length ? '<option value="" selected>— kunsiz —</option>' : ''}${DAYN.map((t, i) => `<option value="${i + 1}"${one === i + 1 ? ' selected' : ''}>${t}</option>`).join('')}${d.length > 1 ? `<option value="m" selected>${wkTxt(d)}</option>` : ''}<option value="x">Bir necha kun…</option></select>`; };
    const row = (s, i) => { const d = nd(s), moved = !wkSame(d, s.cur), stale = wkStale(w, s);
      return `<tr${moved ? ' class="wkm"' : ''}><td class="n">${w.day ? i + 1 : ''}</td><td><b>${esc(s.c.name)}</b>${s.f === 2 ? ' <span class="tag">2-agent</span>' : ''}${s.ll ? '' : ' <span class="tag">joyi yo\'q</span>'}${stale ? ' <span class="tag red">shu orada o\'zgardi</span>' : ''}<br><small class="mut">${esc(cAddr(s.c))}</small></td>
        <td>${moved ? `<s class="mut">${wkTxt(s.cur)}</s> → <b>${wkTxt(d)}</b>` : wkTxt(d)}</td><td>${sel(s)}</td></tr>`; };
    // the districts by day, as Sales Doctor shows its visits
    const dist = [...new Set(sh.map(s => s.c.district || ''))].sort((a, b) => !a - !b || a.localeCompare(b));
    const hist = (D.wk || []).filter(p => p.agent_id === w.aid).slice(0, 12), last = hist.find(p => !p.undone_at);
    return `<div class="vh"><h1>Haftalik reja</h1></div>
      <p class="note">Dastur agentning do'konlarini hafta kunlariga taqsimlaydi: har kuni bir-biriga yaqin do'konlar, kunlar teng. Siz qo'lda tuzatasiz va saqlaysiz — agentning bugungi rejasi saqlangan zahoti o'zgaradi (kun boshlangan bo'lsa ham). Agent o'zi kunlarni o'zgartira olmaydi.</p>
      <div class="tools"><label class="fld"><span>Agent</span><select id="wk_a"${w.saving ? ' disabled' : ''}>${opts(ags.map(a => [a.id, a.name]), w.aid)}</select></label>
        <label class="fld"><span>Qidirish</span><input type="search" id="wk_q" value="${esc(w.q)}" placeholder="Do'kon, manzil" autocomplete="off"></label></div>
      ${may ? `<div class="tools wkt"><div class="fld"><span>Ish kunlari</span><div class="days">${DAYS.map((t, i) => `<label class="chk"><input type="checkbox" class="wk_d" value="${i + 1}"${w.days.includes(i + 1) ? ' checked' : ''}> ${t}</label>`).join('')}</div></div>
        <label class="chk"><input type="checkbox" id="wk_keep"${w.keep ? ' checked' : ''}> Bir necha kun boriladigan do'konlar o'z kunlarida qolsin</label>
        <button class="btn pri" data-a="wkAuto"${w.saving ? ' disabled' : ''}>Dastur taqsimlasin</button></div>
        <p class="mut" style="margin:-8px 0 14px;font-size:14px">«Dastur taqsimlasin» har safar boshidan hisoblaydi: ilgari qo'lda tuzatilgan do'konlar ham boshqa kunga o'tishi mumkin — saqlashdan oldin ko'rib chiqing.</p>` : ''}
      <div class="sumline"><span>Do'konlar: <b>${sh.length}</b></span><span>Ish kuniga o'rtacha: <b>${Math.round(avg)}</b></span>${none.length ? `<span class="red">Kunsiz: <b>${none.length}</b></span>` : ''}${noLL.length ? `<span>Joylashuvi yo'q: <b>${noLL.length}</b> (xaritada yo'q, kunlar bo'yicha teng bo'linadi)</span>` : ''}</div>
      ${w.res ? `<p class="note"><b>Taklif:</b> ${w.res.n} ta do'konning kuni o'zgaradi, ${w.res.k} tasi o'z kunida qoladi. Ko'rib chiqing, kerak bo'lsa qo'lda tuzating (ro'yxatda yoki xaritadagi nuqtani bosib) va «Saqlash»ni bosing.</p>` : ''}
      ${st.length ? `<p class="note red"><b>${st.length} ta do'konning kunini shu orada boshqa kishi o'zgartirdi</b> (ro'yxatda «shu orada o'zgardi»). «Saqlash» ularni tashlab ketadi: kerak bo'lsa ularni qaytadan tanlang.</p>` : ''}
      <section class="kpis wkds">${on.map(card).join('')}</section>
      <div id="wk_map" class="lmap"></div>
      <p class="yleg">${on.map(d => `<span><i class="wdot" style="background:${WK_C[d - 1]}"></i>${DAYS[d - 1]}</span>`).join('')}<span>Kunni bossangiz — shu kunning yo'li va tartibi</span></p>
      <section class="sec" style="margin-top:18px"><h2>${w.day ? `${DAYN[w.day - 1]}: ${per(w.day).length} ta do'kon, yo'l tartibida` : "Hamma do'konlar"}</h2>
        ${list.length ? `<table class="stack wkl"><thead><tr><th class="n">№</th><th>Do'kon</th><th>Kunlari</th><th>O'zgartirish</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>` : `<p class="empty">Do'kon yo'q</p>`}</section>
      ${dist.length > 1 ? `<section class="sec"><h2>Hududlar bo'yicha</h2><table class="stack"><thead><tr><th>Hudud</th>${on.map(d => `<th class="n">${DAYS[d - 1]}</th>`).join('')}<th class="n">Jami</th></tr></thead><tbody>
        ${dist.map(t => { const l = sh.filter(s => (s.c.district || '') === t); return `<tr><td>${esc(t || 'Hududsiz')}</td>${on.map(d => `<td class="n">${l.filter(s => nd(s).includes(d)).length || ''}</td>`).join('')}<td class="n"><b>${l.length}</b></td></tr>`; }).join('')}</tbody></table></section>` : ''}
      ${hist.length ? `<section class="sec"><h2>Saqlangan taqsimotlar</h2><table class="stack"><thead><tr><th>Qachon</th><th>Kim</th><th class="n">Do'konlar</th><th></th></tr></thead><tbody>
        ${hist.map(p => `<tr><td>${tm(p.at)}</td><td>${p.by_id ? esc(sName(p.by_id)) : 'Ofis'}</td><td class="n">${p.n}</td><td>${p.undone_at ? `<span class="mut">Qaytarilgan ${tm(p.undone_at)}${p.undone_by ? ' · ' + esc(sName(p.undone_by)) : ''}</span>` : p === last && may ? `<button class="btn sm" data-a="wkUndo" data-id="${esc(p.id)}"${w.saving ? ' disabled' : ''}>Qaytarish</button>` : ''}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${ch.length ? `<div class="wkbar"><span>${w.saving ? 'Saqlanmoqda…' : `<b>${ch.length}</b> ta do'konning kuni o'zgaradi`}</span><button class="btn" data-a="wkDrop"${w.saving ? ' disabled' : ''}>Bekor qilish</button><button class="btn pri" data-a="wkSave"${w.saving ? ' disabled' : ''}>Saqlash</button></div>` : ''}`;
  },
  after() {
    const w = wkS(); if (!w.aid) return;
    const may = wkMay(w.aid), sh = wkShops(w.aid).filter(s => s.ll), nd = s => wkNd(w, s);
    const v = S.wkView, keep = v && v.aid === w.aid && Date.now() - v.t < 120e3;
    const m = lmap('wk_map', keep ? [] : sh.map(s => s.ll)); if (!m) return;
    if (keep) m.setView(v.c, v.z, { animate: false });
    m.on('moveend', () => { S.wkView = { aid: w.aid, c: m.getCenter(), z: m.getZoom(), t: Date.now() }; });
    const day = w.day, inDay = s => !day || nd(s).includes(day);
    for (const s of [...sh].sort((a, b) => inDay(a) - inDay(b))) {
      const d = nd(s), hot = inDay(s), col = d.length ? WK_C[(day && d.includes(day) ? day : d[0]) - 1] : '#8a8a8a';
      const mk = L.circleMarker(s.ll, { radius: hot ? 7 : 4, color: '#fff', weight: 1.5, fillColor: col, fillOpacity: hot ? .95 : .3, opacity: hot ? 1 : .5 })
        .bindTooltip(`${esc(s.c.name)} · ${wkTxt(d)}`).addTo(m);
      if (may) mk.on('click', () => wkDaysSheet(s.id));
    }
    if (day) { const way = wkWay(sh.filter(s => nd(s).includes(day)).map(s => s.ll)); if (way.path.length > 1) L.polyline(way.path, { color: WK_C[day - 1], weight: 3, opacity: .75, interactive: false }).addTo(m); }
  },
};
// a shop's new days, made over the days now on screen
function wkSet(id, d) { const w = wkS(), s = wkShops(w.aid, SEEN.clients).find(x => x.id === id); if (!s || w.saving) return; d = wkDays(d); if (wkSame(d, s.cur)) w.edit.delete(id); else w.edit.set(id, { d, base: s.cur }); }   // (over the days that stand on the page)
function wkDaysSheet(id) {
  const w = wkS(), s = wkShops(w.aid).find(x => x.id === id); if (!s || !wkMay(w.aid) || w.saving) return;
  const cur = wkNd(w, s);
  openSheet(`${shHead(s.c.name)}<div class="sh-b"><p class="mut" style="margin:0 0 8px">${esc(cAddr(s.c))}</p><p style="margin:0 0 6px">${esc(sName(w.aid))} bu do'konga qaysi kunlari boradi:</p>
    <div class="days">${DAYS.map((t, i) => `<label class="chk"><input type="checkbox" class="wk_md" value="${i + 1}"${cur.includes(i + 1) ? ' checked' : ''}> ${t}</label>`).join('')}</div>
    ${!wkSame(cur, s.cur) ? `<p class="mut" style="margin:8px 0 0">Hozir saqlangani: ${wkTxt(s.cur)}</p>` : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="wkDaysOk" data-id="${esc(id)}">Qo'llash</button></div>`);
}
async function wkAuto() {
  const w = wkS(); if (!wkMay(w.aid) || w.saving) return; if (!w.days.length) return toast('Kamida bitta ish kunini tanlang', 1);
  const sh = wkShops(w.aid); if (!sh.length) return toast("Bu agentda do'kon yo'q", 1);
  if (w.edit.size && !await ask(`Saqlanmagan ${w.edit.size} ta o'zgarish o'rniga dasturning yangi taklifi qo'yiladi. Davom etilsinmi?`)) return;
  const r = weekSplit(sh, w.days, w.keep); w.edit = new Map(); let n = 0;
  for (const s of sh) { const d = r.get(s.id); if (d && !wkSame(d, s.cur)) { w.edit.set(s.id, { d, base: s.cur }); n++; } }
  w.res = { n, k: sh.length - n }; w.day = 0; render();
}
// what is known to be saved is no change any more; typed over meanwhile, it is a change of what is saved now
function wkGot(w, l) { for (const [id, d] of l) { const e = w.edit.get(id); if (!e) continue; if (wkSame(e.d, d)) w.edit.delete(id); else e.base = d; } }
async function wkSave() {
  const w = wkS(); if (w.saving) return;
  // saved before and never answered: if it has arrived, those days are mine, not «somebody else's»; what was changed after that is saved now
  w.saving = true;
  try {
    for await (const x of wAgo(e => e.id === 'week:' + w.aid)) {
      if (x.lost || x.hid) return;
      if (x.fate === 'is') { wkGot(w, x.row.items.map(i => [i.c, i.a])); w.res = null; await saved('clients', 'wk'); toast(`Avvalgi saqlaganingiz bazaga yozilgan ekan, ${wWhen(x.row.at)}: ${x.row.n} ta do'kon.`, 0, 9e3); if (!w.edit.size) { if (S.view === 'hafta' && sheet.hidden) render(); return; } }
    }
  } finally { w.saving = false; }
  const sh = new Map(wkShops(w.aid).map(s => [s.id, s]));
  for (const id of [...w.edit.keys()]) if (!sh.has(id)) w.edit.delete(id);   // a shop given to another agent or archived meanwhile
  // someone saved some of these shops meanwhile: not sent over theirs; the rest waits for another «Saqlash»
  const stale = [...w.edit].filter(([id, e]) => !wkSame(e.base, sh.get(id).cur));
  if (stale.length) { for (const [id] of stale) w.edit.delete(id); render(); return toast(`${stale.length} ta do'konning kunini shu orada boshqa kishi o'zgartirdi: ular uchun o'zgarishingiz olib tashlandi. Ro'yxatni tekshirib, yana «Saqlash»ni bosing`, 1); }
  const items = [...w.edit].filter(([id, e]) => !wkSame(e.d, sh.get(id).cur)).map(([id, e]) => ({ id, was: e.base, days: e.d }));
  if (!items.length) { w.edit = new Map(); render(); return toast("O'zgarish yo'q"); }
  if (items.some(x => !x.days.length)) return toast("Har bir do'konga kamida bitta kun tanlang", 1);
  w.saving = true;   // a second tap while asking or saving does nothing
  if (!await ask(`${sName(w.aid)}: ${items.length} ta do'konning tashrif kunlari o'zgaradi. Agentning bugungi rejasi ham darhol yangilanadi. Saqlansinmi?`)) { w.saving = false; if (S.wkLate) render(); return; }
  render();
  let ok = false;
  try { await write('week', { id: w.aid, c: w.aid, p: { items } }, async (x, r, was) => { ok = true; wkGot(w, items.map(i => [i.id, i.days])); w.res = null; if (!was) toast(`Saqlandi: ${r?.n ?? items.length} ta do'kon. Agentning rejasi yangilandi`); else { await saved('clients', 'wk'); if (S.view === 'hafta' && sheet.hidden) render(); } }); }
  // refused (someone saved meanwhile, a shop left him): the changes stay on screen, the shops are read again. The same days were put by another — that is no error
  catch (e) { await load('clients', 'wk').catch(() => { }); const now = new Map(wkShops(w.aid).map(s => [s.id, s])), x = (D.wk || []).find(p => p.agent_id === w.aid && !p.undone_at);
    if (items.every(i => now.has(i.id) && wkSame(i.days, now.get(i.id).cur))) { ok = true; wkGot(w, items.map(i => [i.id, i.days])); w.res = null; toast(`Haftalik reja (${sName(w.aid)}): bajarilgan ekan${x ? `, ${wWhen(x.at)}, ${sName(x.by_id)}` : ''}.`, 0, 7e3); return; }
    toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, 'hafta'); }
  finally { w.saving = false; await (ok ? saved('clients', 'wk') : load('clients', 'wk').catch(() => { })); if (S.view === 'hafta' && sheet.hidden) render(); }
}
async function wkUndo(id) {
  const w = wkS(), p = (D.wk || []).find(x => x.id === id); if (!p || w.saving) return;
  w.saving = true;
  if (!await ask(`${tm(p.at)} dagi taqsimot qaytarilsinmi? ${p.n} ta do'konning kunlari avvalgidek bo'ladi (keyin qo'lda o'zgartirilganlari o'zgarmaydi).${w.edit.size ? ` Saqlanmagan ${w.edit.size} ta o'zgarish ham bekor qilinadi.` : ''}`)) { w.saving = false; if (S.wkLate) render(); return; }
  render();
  let ok = false;
  try { await write('weekundo', { id, c: p.agent_id }, async (x, r, was) => { ok = true; w.edit = new Map(); w.res = null; if (!was) toast(`Qaytarildi: ${r?.n ?? 0} ta do'kon${r?.kept ? `; ${r.kept} tasi keyin o'zgartirilgani uchun o'zgarmadi` : ''}`); else { await saved('clients', 'wk'); if (S.view === 'hafta' && sheet.hidden) render(); } }); }
  catch (e) { toast(errText(e), 1); if (e?.constructor !== Error || /bazani yangilash kerak/.test(e.message)) logErr(e, 'hafta'); }
  finally { w.saving = false; await (ok ? saved('clients', 'wk') : load('clients', 'wk').catch(() => { })); if (S.view === 'hafta' && sheet.hidden) render(); }
}
VIEWS.yaqin = {
  need: 'debts orders visits',
  html() {
    const f = S.f.y, k = yqMarks(), mine = yqMine(), r = yolGet();
    const cnt = { mine: mine.length, today: mine.filter(k.plan).length, debt: mine.filter(c => debtOf(c.id) > 0.5).length };
    return `<div class="vh"><h1>Xarita</h1><span class="mut" id="y_gps">${yqGpsTxt()}</span></div>
      <div class="tools"><div class="seg" role="group" aria-label="Bo'lim">${[['near', "Yaqin do'konlar"], ['yol', `Yo'lim (${r.stops.length})`]].map(([x, t]) => `<button data-a="yqTab" data-id="${x}" class="${f.tab === x ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${f.tab === 'yol' ? yolHtml(r, k) : `<div class="tools"><div class="seg" role="group" aria-label="Qaysi do'konlar">${[['mine', 'Meniki', cnt.mine], ['today', 'Bugungi reja', cnt.today], ['debt', 'Qarzdorlar', cnt.debt]].map(([x, t, n]) => `<button data-a="yqWho" data-id="${x}" class="${f.who === x ? 'on' : ''}">${t} ${n}</button>`).join('')}</div>
        <input type="search" id="y_q" placeholder="Nomi, oriyentir, telefon" aria-label="Do'konni qidirish" value="${esc(f.q)}"></div>
        ${S.pos ? '' : `<p class="note" id="y_nogps">Yaqin do'konlar chiqishi uchun telefonda joylashuvni (GPS) yoqing. Hozircha hamma do'konlaringiz ko'rsatilgan.</p>`}
        <div id="y_map" class="lmap yq"></div>${yqLeg()}
        <div class="sec"><h2>Yaqin do'konlar</h2><div id="y_list">${yqRows()}</div></div>`}`;
  },
  after() { yqMap(); },
};
function yqMap() {
  const f = S.f.y, k = yqMarks(), r = yolGet(), no = new Map(r.stops.map((id, i) => [id, i + 1]));
  const shops = (f.tab === 'yol' ? r.stops.map(id => M.clients.get(id)) : yqList().l.map(x => x.c)).filter(hasLL);
  // drawn again soon after he moved or zoomed it (an update from the office, a tap in the list): the map stays where he left it
  const v = S.yqView, keep = v && v.tab === f.tab && v.q === f.q && v.who === f.who && Date.now() - v.t < 120e3, near = !keep && f.tab === 'near' && !f.q && S.pos;
  const m = lmap('y_map', keep || near ? [] : shops.map(llOf)); if (!m) { S.yq = null; return; }
  if (keep) m.setView(v.c, v.z, { animate: false }); else if (near) m.setView([S.pos.lat, S.pos.lng], 15, { animate: false });
  m.on('moveend', () => { S.yqView = { tab: f.tab, q: f.q, who: f.who, c: m.getCenter(), z: m.getZoom(), t: Date.now() }; });
  S.yq = { m, at: S.pos, mk: new Map(), me: null, acc: null, line: null };
  for (const c of shops) S.yq.mk.set(c.id, L.marker(llOf(c), { title: c.name, icon: yqIcon(c, k, no.get(c.id) || '') })
    .bindTooltip(esc(c.name), { permanent: true, direction: 'right', offset: [10, 0], className: 'ytip' }).on('click', () => yqOpen(c.id)).addTo(m));
  // the names by the dots once it is zoomed in enough to read them
  const el = m.getContainer(), names = () => el.classList.toggle('names', m.getZoom() >= 16); m.on('zoomend', names); names();
  if (f.tab === 'yol') yolLine();
  yqMe();
}
// where he is: a blue dot (under the shops' dots: a shop where he stands can still be tapped) and how exact the phone is (a light circle)
function yqMe() {
  const y = S.yq, p = S.pos; if (!y?.m || !p) return;
  const ll = [p.lat, p.lng];
  if (!y.me) { y.acc = L.circle(ll, { radius: p.acc, color: '#2f7fd8', weight: 1, fillOpacity: .1, interactive: false }).addTo(y.m); y.me = L.marker(ll, { icon: L.divIcon({ className: '', html: '<span class="dme"></span>', iconSize: null, iconAnchor: [9, 9] }), zIndexOffset: -1000, title: 'Siz shu yerdasiz', interactive: false }).addTo(y.m); }
  else { y.me.setLatLng(ll); y.acc.setLatLng(ll).setRadius(p.acc); }
}
// a new position from the phone: the dot moves; the list is sorted again after 25 m (not on every small step, so a tap is not lost)
function yqGps(p) {
  const y = S.yq; if (S.view !== 'yaqin' || !y?.m || !y.m.getContainer().isConnected) return;
  const g = $('#y_gps'); if (g) g.textContent = yqGpsTxt();
  const first = !y.at; yqMe(); if (first) $('#y_nogps')?.remove();
  if (first && S.f.y.tab === 'near' && !S.f.y.q && !S.yqView) y.m.setView([p.lat, p.lng], 15, { animate: false });
  if (first || km([y.at.lat, y.at.lng], [p.lat, p.lng]) * 1000 > 25) {
    y.at = p;
    if (S.f.y.tab === 'near') { const l = $('#y_list'); if (l) l.innerHTML = yqRows(); } else yolLine();
  }
}
// after a shop goes into or out of the way: the list, the numbers on the dots and the tab's count, without drawing the map again
function yqRefresh() {
  const y = S.yq, k = yqMarks(), r = yolGet(), no = new Map(r.stops.map((id, i) => [id, i + 1]));
  const l = $('#y_list'); if (l) l.innerHTML = yqRows();
  if (y?.mk) for (const [id, mk] of y.mk) { const c = M.clients.get(id); if (c) mk.setIcon(yqIcon(c, k, no.get(id) || '')); }
  const b = $('[data-a="yqTab"][data-id="yol"]'); if (b) b.textContent = `Yo'lim (${r.stops.length})`;
}
// a shop of his: the card on the map (the office's full card is behind «Kartasi»)
function yqOpen(id) {
  const c = M.clients.get(id); if (!c) return;
  if (!ready(() => yqOpen(id), [], [], null, ['debts', 'orders', 'ref', 'visits'])) return;
  closeSheet(); S.next = ['debts', 'orders', 'ref', 'visits'];
  const k = yqMarks(), inWay = yolGet().stops.includes(id), m = S.pos && hasLL(c) ? distM(S.pos, c) : null, dv = debtOf(id), lo = D.lastOrd.get(id), days = cDays(c, S.me.id), cat = M.cats.get(c.category_id)?.name, own = isMine(c) && c.active !== false;
  openSheet(`${shHead(c.name)}<div class="sh-b">
    <p class="ytags">${k.plan(c) ? '<span class="bdg plan">Bugungi reja</span>' : ''}${k.ord.has(id) ? '<span class="bdg ok">Bugun buyurtma olindi</span>' : k.vis.has(id) ? '<span class="bdg ok">Bugun borildi</span>' : ''}${cat ? `<span class="tag">${esc(cat)}</span>` : ''}${c.trade_kind ? `<span class="tag">${c.trade_kind === 'ulgurji' ? 'Ulgurji (optom)' : 'Oddiy nuqta'}</span>` : ''}${m != null ? `<span class="tag">${yqKm(m)}</span>` : ''}</p>
    <div id="c_ph" class="sph"></div>
    <dl class="yinfo"><dt>Manzil</dt><dd>${esc([c.district, c.address].filter(Boolean).join(', ') || '—')}</dd>
      ${c.landmark ? `<dt>Oriyentir</dt><dd>${esc(c.landmark)}</dd>` : ''}
      <dt>Sotuvchi</dt><dd>${esc(c.contact || '—')}${[c.phone, c.phone2].filter(Boolean).map(p => ' · ' + telA(p)).join('')}</dd>
      <dt>Qarz</dt><dd>${dv > 0.5 ? `<b class="red">${fm(dv)} so'm</b>` : dv < -0.5 ? `Avans: ${fm(-dv)} so'm` : "Yo'q"}</dd>
      <dt>Oxirgi buyurtma</dt><dd>${lo ? dFull(lo) : "Hali yo'q"}</dd>
      <dt>Tashrif kunlari</dt><dd>${days.length ? daysTxt(days) : '—'}</dd></dl>
    <div class="yacts">${own ? `<button class="btn pri big" data-a="yqOrd" data-id="${esc(id)}">Buyurtma yozish</button><button class="btn" data-a="yqCk" data-id="${esc(id)}">Keldim</button>` : ''}
      ${hasLL(c) ? `<a class="btn" href="${esc(`https://yandex.uz/maps/?rtext=~${c.lat},${c.lng}&rtt=auto`)}" target="_blank" rel="noopener">Yo'l: Yandex</a><a class="btn" href="${esc(`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`)}" target="_blank" rel="noopener">Yo'l: Google</a>` : ''}
      <button class="btn" data-a="cHist" data-id="${esc(id)}">Tarixi</button>${own ? `<button class="btn" data-a="yolTog" data-id="${esc(id)}">${inWay ? "Yo'ldan olish" : "Yo'lga qo'shish"}</button>` : ''}
      <button class="btn" data-a="yqCard" data-id="${esc(id)}">Kartasi</button></div>
    ${hasLL(c) ? '' : `<p class="note" style="margin:0">Joylashuvi yo'q: do'kon ichida turib «Kartasi» → «Hozirgi joyim»ni bosing.</p>`}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Yopish</button></div>`);
  shpOpen(id, false, false);
}

/* «Yo'lim»: today's way, on this phone (localStorage), only today's key is kept. A shop he no longer has, or one put in
   the archive, falls out. manual: he moved a shop himself — then the program keeps his order and puts a new shop in
   where the way gets the least longer; «Eng qisqa tartib» gives the order back to the program. */
const yolKey = () => `dist.yol.${S.me?.id}.${today()}`;
function yolGet() {
  let v = null; try { v = JSON.parse(localStorage.getItem(yolKey()) || 'null'); } catch (e) { }
  const ok = id => { const c = M.clients.get(id); return !!c && isMine(c) && c.active !== false && !c.merged_into; };
  return { stops: Array.isArray(v?.stops) ? [...new Set(v.stops)].filter(ok) : [], manual: !!v?.manual };
}
function yolSave(r) {
  try {
    const pre = `dist.yol.${S.me.id}.`;
    for (let i = localStorage.length - 1; i >= 0; i--) { const x = localStorage.key(i); if (x?.startsWith(pre) && x !== yolKey()) localStorage.removeItem(x); }
    localStorage.setItem(yolKey(), JSON.stringify({ stops: r.stops, manual: !!r.manual }));
  } catch (e) { toast("Telefon xotirasiga yozib bo'lmadi", 1); }
}
const yolLL = id => { const c = M.clients.get(id); return hasLL(c) ? llOf(c) : null; };
const yolDone = (id, k) => k.vis.has(id) || k.ord.has(id);
// where the way starts: where he is, else the last shop he has been to today, else the warehouse
const yolFrom = (stops, k) => S.pos ? [S.pos.lat, S.pos.lng] : [...stops].reverse().filter(id => yolDone(id, k)).map(yolLL).find(Boolean) || depot();
// the program's order: the shops done today first (as they were), the rest the shortest way, the shops without a location last
function yolSort(stops, k) {
  const done = stops.filter(id => yolDone(id, k)), rest = stops.filter(id => !yolDone(id, k));
  return [...done, ...tsp(yolFrom(stops, k), rest.filter(yolLL).map(id => ({ id, ll: yolLL(id) }))).map(p => p.id), ...rest.filter(id => !yolLL(id))];
}
// his order kept: a new shop goes in where the way gets the least longer, after the shops done today; the shops without a
// location stay where he put them; the way starts where the program's order starts it (yolFrom)
function yolIns(stops, id, k) {
  const p = yolLL(id); if (!p) return [...stops, id];
  const from = yolFrom(stops, k), start = Math.max(0, ...stops.map((x, i) => yolDone(x, k) ? i + 1 : 0));
  let bi = stops.length, bc = Infinity;
  for (let i = start; i <= stops.length; i++) {
    const a = stops.slice(0, i).reverse().map(yolLL).find(Boolean) || from, b = stops.slice(i).map(yolLL).find(Boolean), c = km(a, p) + (b ? km(p, b) - km(a, b) : 0);
    if (c < bc - 1e-9) { bc = c; bi = i; }
  }
  return [...stops.slice(0, bi), id, ...stops.slice(bi)];
}
function yolTog(id) {
  const r = yolGet(), k = yqMarks(), i = r.stops.indexOf(id), c = M.clients.get(id);
  if (i >= 0) r.stops.splice(i, 1);
  else { if (!c || !isMine(c) || c.active === false) return; r.stops = r.manual ? yolIns(r.stops, id, k) : yolSort([...r.stops, id], k); }
  yolSave(r);
  if (!sheet.hidden) { closeSheet(); toast(i >= 0 ? "Yo'ldan olindi" : `Yo'lga qo'shildi: ${r.stops.indexOf(id) + 1}-o'rin`); }
  if (S.view === 'yaqin') { if (S.f.y.tab === 'yol') render(); else yqRefresh(); }
}
function yolMv(id, d) {
  const r = yolGet(), i = r.stops.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= r.stops.length) return;
  [r.stops[i], r.stops[j]] = [r.stops[j], r.stops[i]]; r.manual = true; yolSave(r); render();
}
// the shops of today's plan not in the way yet
const yolPlanLeft = (r, k) => yqMine().filter(c => k.plan(c) && !r.stops.includes(c.id));
function yolPlan() {
  const r = yolGet(), k = yqMarks(), add = yolPlanLeft(r, k).map(c => c.id); if (!add.length) return toast("Bugungi rejadagi hamma do'kon yo'lda bor");
  if (r.manual) for (const id of add) r.stops = yolIns(r.stops, id, k); else r.stops = yolSort([...r.stops, ...add], k);
  yolSave(r); toast(`${add.length} ta do'kon qo'shildi`); render();
}
function yolBest() { const r = yolGet(); if (!r.stops.length) return; r.stops = yolSort(r.stops, yqMarks()); r.manual = false; yolSave(r); toast("Eng qisqa tartibda"); render(); }
function yolClear() { if (!yolGet().stops.length || !confirm("Bugungi yo'lingizdagi hamma do'konni olib tashlaysizmi?")) return; yolSave({ stops: [], manual: false }); render(); }
// what is left to go: the shops not done today, with a location, from where he is
const yolLeft = (r, k) => r.stops.filter(id => !yolDone(id, k) && yolLL(id));
function yolKm(r, k) { let s = 0, prev = yolFrom(r.stops, k); for (const id of yolLeft(r, k)) { s += km(prev, yolLL(id)); prev = yolLL(id); } return Math.round(s * roadK() * 10) / 10; }
function yolLine() {
  const y = S.yq; if (!y?.m) return; const r = yolGet(), k = yqMarks(), pts = [yolFrom(r.stops, k), ...yolLeft(r, k).map(yolLL)];
  if (y.line) y.line.remove(); y.line = pts.length > 1 ? L.polyline(pts, { color: '#6a4fd6', weight: 3, opacity: .75, dashArray: '6 6', interactive: false }).addTo(y.m) : null;
}
function yolHtml(r, k) {
  const plan = yolPlanLeft(r, k), done = r.stops.filter(id => yolDone(id, k)).length, left = yolLeft(r, k), next = left[0] && M.clients.get(left[0]);
  const ch = []; for (let i = 0; i < left.length; i += 10) ch.push(left.slice(i, i + 10));
  const tools = `<button class="btn sm" data-a="yolPlan">+ Bugungi reja${plan.length ? ` (${plan.length})` : ''}</button>${r.stops.length > 1 ? `<button class="btn sm" data-a="yolBest">Eng qisqa tartib</button>` : ''}${r.stops.length ? `<button class="btn sm" data-a="yolClear">Tozalash</button>` : ''}`;
  if (!r.stops.length) return `<div class="rbar"><span>Bugungi yo'lingizda hali do'kon yo'q. Bugungi rejadagi do'konlarni qo'shing yoki «Yaqin do'konlar»da kerakligini «+ Yo'lga» bilan tanlang: tartibni dastur taklif qiladi, xohlasangiz o'zingiz o'zgartirasiz.</span>${tools}</div>`;
  return `<div class="rbar"><span><b>Bugungi yo'lim:</b> ${r.stops.length} ta do'kon · borildi ${done}${left.length ? ` · qolgan yo'l taxminan ${kmTxt(yolKm(r, k))} km` : ''} · ${r.manual ? "tartibni o'zingiz belgilagansiz" : 'eng qisqa tartib'}</span>${tools}</div>
    ${next ? `<div class="tools"><a class="btn pri" href="${esc(ynav([llOf(next)]))}" target="_blank" rel="noopener">Keyingisi: ${esc(next.name)} — yo'l</a></div>` : done === r.stops.length ? `<p class="note">Yo'ldagi hamma do'konga borildi.</p>` : ''}
    ${ch.length > 1 || left.length > 1 ? `<div class="links" style="margin-bottom:12px"><span>Hammasi navigatorda (Yandex):</span>${ch.map((c, i) => `<a href="${esc(ynav(c.map(yolLL), i ? yolLL(lastOf(ch[i - 1])) : null))}" target="_blank" rel="noopener">${i * 10 + 1}–${i * 10 + c.length}</a>`).join('')}</div>` : ''}
    <div id="y_map" class="lmap yq"></div>${yqLeg()}
    <div class="sec"><div class="ylist">${r.stops.map((id, i) => { const c = M.clients.get(id), dn = yolDone(id, k);
      return `<div class="yr${dn ? ' dn' : ''}"><button class="yb" data-a="yqOpen" data-id="${esc(id)}">${yqDot(c, k, i + 1)}<span class="yt"><b>${esc(c.name)}</b>${k.ord.has(id) ? ' <span class="tag">Buyurtma ✓</span>' : k.vis.has(id) ? ' <span class="tag">Borildi</span>' : ''}<small>${esc(cAddr(c) || '—')}</small>${yolLL(id) ? '' : '<small class="red">Joylashuvsiz: navigator ko\'rsatmaydi</small>'}</span></button>
        <span class="ymv"><button class="btn sm" data-a="yolUp" data-id="${esc(id)}" aria-label="Yuqoriga"${i ? '' : ' disabled'}>↑</button><button class="btn sm" data-a="yolDn" data-id="${esc(id)}" aria-label="Pastga"${i < r.stops.length - 1 ? '' : ' disabled'}>↓</button><button class="btn sm" data-a="yolTog" data-id="${esc(id)}" aria-label="Yo'ldan olish">×</button></span></div>`; }).join('')}</div>
    <p class="mut" style="font-size:13px">Yo'l faqat shu telefonda, bugun uchun saqlanadi. ↑ ↓ bilan tartibni o'zingiz o'zgartirasiz; «Eng qisqa tartib» uni dasturga qaytaradi.</p></div>`;
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const wkL = l => [l.map(x => [x.id || x.c, [...(x.days || x.a)].sort()]).sort((a, b) => a[0] < b[0] ? -1 : 1), `${l.length} ta do'kon`];
const stL = l => [l || [], `${(l || []).slice(0, 4).map(cName).join(' → ')}${(l || []).length > 4 ? ' → …' : ''}`];
writes({
  // sent again they do no harm: a route is made again from what is saved, a shop's time for today is the same time (written only over the one that was seen)
  route: { step: 1, free: 1, t: 'Marshrut', lists: ['routes'], ops: ['upsert routes'], send: (k, w) => k.from('routes').upsert(w.p, { onConflict: 'date,driver_id' }) },
  pin: { step: 1, free: 1, t: "Do'konga borish vaqti", lists: ['pins', 'routes'], ops: ['insert stop_times', 'update stop_times', 'delete stop_times'], send: (k, w) => wCells([wCell(k, 'stop_times', w.p.key, w.p.was, w.p.now)]) },
  // a stop moved one place: what is sent is the order that is wanted, so that the same press never moves it twice
  rtmove: { step: 1, t: "Marshrut tartibi", lists: ['routes'], ops: ['update routes'], see: x => ({ Tartib: stL(x.stops) }), at: x => x.created_at, who: () => null,
    look: (id, w, e) => sb.from('routes').select('*').eq('date', tkDay(e.t)).eq('driver_id', id).maybeSingle(),
    send: (k, w, old) => wSome(k.from('routes').update({ ...w.p, km: w.km, manual: true, rev: (old.rev ?? 0) + 1 }).eq('date', old.date).eq('driver_id', w.id).select('driver_id')) },
  // the days of the week: the base notes every saving with what it changed; mine is the one with exactly these days
  week: { step: 1, make: 1, t: 'Haftalik reja', lists: ['clients', 'wk'], rpc: 'week_save', arg: w => ({ aid: w.id, items: w.p.items }), see: x => ({ Kunlar: wkL(x.items) }), at: x => x.at, who: x => x.by_id,
    look: (id, w, e) => sb.from('week_plans').select('*').eq('agent_id', id).eq('by_id', S.me.id).gte('at', new Date(e.t - 6e4).toISOString()).order('at', { ascending: false }).limit(20).then(r => r.error ? r : { data: r.data.find(x => wSame(WRITE.week, e.h || e.h0, x)) || null }) },
  weekundo: { step: 1, t: 'Haftalik rejani qaytarish', tbl: 'week_plans', lists: ['clients', 'wk'], rpc: 'week_undo', arg: w => ({ pid: w.id }), act: x => !!x.undone_at, at: x => x.undone_at, who: x => x.undone_by, txt: x => `${sName(x.agent_id)}, ${tm(x.at)}, ${x.n} ta do'kon` },
});
buttons({
  // the weekly plan (0030)
  wkDay: id => { const w = wkS(); w.day = w.day === +id ? 0 : +id; render(); },
  wkAuto: () => wkAuto(),
  wkDrop: () => { const w = wkS(); if (w.saving) return; w.edit = new Map(); w.res = null; render(); },
  wkSave: () => wkSave(),
  wkUndo: id => wkUndo(id),
  wkDaysOk: id => { const d = $$('.wk_md', sbox).filter(x => x.checked).map(x => +x.value); if (!d.length) return toast('Kamida bitta kunni tanlang', 1); wkSet(id, d); closeSheet(); render(); },
  // the agent's «Xarita» (stage 29)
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
  // routes
  rtMake: (id, b) => busy(b, async () => { if (await saveRoute(id)) { await saved('routes'); if (S.role === 'driver') S.f.d.map = true; render(); } }),
  rtAll: (id, b) => busy(b, async () => { const drs = staffBy('driver').filter(d => jobCids(d.id).length); if (!drs.length) return toast("Dostavshiklarda faol buyurtma yoki qaytarish yo'q");
    let n = 0;
    try { for (const d of drs) { await saveRoute(d.id, true); n++; } }
    catch (e) { if (e.message !== NOANS && !n) throw e; load('routes').then(netDraw, () => { }); throw new Error(`${drs.length} ta marshrutdan ${n} tasi tuzildi. ${sName(drs[n].id)}: ${e.message === NOANS ? "tuzilgan-tuzilmagani noma'lum, serverdan javob kelmadi. Aloqa qaytgach yana bosing: qayta bosishning zarari yo'q." : errText(e)}`); }
    toast(`${drs.length} ta dostavshik uchun marshrut tuzildi`); await saved('routes'); render(); }),
  rtShow(id) { S.f.r.dr = id; render(); $('#rt_map')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  rtUp: (id, b) => busy(b, () => rtMove(id, -1)),
  rtDown: (id, b) => busy(b, () => rtMove(id, 1)),
  rtPin: id => pinSheet(id),
  rtPinSave: (id, b) => busy(b, () => pinSave(id)),
  rtFresh: (id, b) => busy(b, async () => { if (await saveRoute(id, false, rtSeen(id))) { await saved('routes'); render(); } }),
  rtMap() { S.f.d.map = !S.f.d.map; render(); },
  rtSplit: () => splitSheet(),
  rtSplitSave: (id, b) => splitSave(b),
});
loaders({
  routes: async () => { if (S.role === 'agent') return; D.routes = await q(sb.from('routes').select('*').eq('date', today())); },
  // the office's times for today's shops («17:00 dan keyin»); a driver gets those of his own shops
  pins: async () => {
    if (S.role === 'agent') return;
    try { D.pins = await q(sb.from('stop_times').select('*').eq('date', today())); HAS.pin = true; }
    // no table (the database update is not run): no times; no internet: the times as they were
    catch (e) { if (!noTbl(e)) throw e; D.pins = []; HAS.pin = false; }
  },
  // the weekly plan's savings (0030): the office everyone's, a supervisor his agents'; until the database update there are none
  wk: async () => {
    if (!isBoss() && S.role !== 'supervisor') { D.wk = []; return; }
    try { D.wk = await q(sb.from('week_plans').select('id, agent_id, at, by_id, n, undone_at, undone_by').order('at', { ascending: false }).limit(1000)); HAS.wk = true; }
    // no table (the database update is not run): no screen; no internet: the list as it was
    catch (e) { if (!noTbl(e)) throw e; console.warn('wk', e); D.wk = []; HAS.wk = false; }
  },
  locs: async () => { if (!isBoss()) return; const [a, b] = dayRange(S.f.v.date); D.locs = await all(() => sb.from('locations').select('*').gte('at', a).lt('at', b).order('at').order('id')); },
});
typing({
  '#y_q': t => { S.f.y.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'yaqin') return; render(); const i = $('#y_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); },
  '#wk_q': t => { wkS().q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'hafta') return; render(); const i = $('#wk_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); },
});
changing({
  '#wk_a': async t => { const w = wkS(); if (w.saving) { t.value = w.aid; return; } if (w.edit.size && !await ask("Saqlanmagan o'zgarishlar bekor qilinadi. Boshqa agentga o'tilsinmi?")) { t.value = w.aid; return; } Object.assign(w, { aid: t.value, edit: new Map(), res: null, day: 0 }); S.wkView = null; render(); },
  '.wk_d': () => { wkS().days = $$('.wk_d').filter(x => x.checked).map(x => +x.value); render(); },
  '#wk_keep': t => { wkS().keep = t.checked; },
  '.wk_sel': t => { const id = t.dataset.id; if (wkS().saving) return render(); if (t.value === 'x') { render(); wkDaysSheet(id); } else if (/^[1-7]$/.test(t.value)) { wkSet(id, [+t.value]); render(); } },
});

export { pendingOf, retsOf, colsOf, pinLine, routeOf, stopNo, llOf, hasDepot, kmTxt, ynav, routeHtml, routeMap, roadK, wkHold, yqGps };
