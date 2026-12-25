import { $, esc, fm, fmi, amt, sum, ymd, today, tkDay, addDays, dFull, hm, tm, dayRange, opts, RL, monthName, monthSel, rate, S, D, HAS, rsn, M, VIEWS, buttons, writes, loaders, typing, changing, moneyFields } from './base.js';
import { sb, wOpen, wCheck, isBoss, sName, cName, cAddr, hasLL, km, ymap, errText, noTbl, q, all, write, wPick, wSum, wWho, wDay, wSome, toast, ask, openSheet, closeSheet, shHead, busy, fillPhotos, lmap, pin, debtOf, isClosed, closedNote, wFresh, dayFld, dayOk, MO, load, saved, ready, netDraw, render, SEEN } from './core.js';
import { vBadge, visitRow } from './orders.js';
import { hasDepot, roadK } from './routes.js';
import { onHand, delBtn, defBox, boxOpts, seeE, sumW, dfSum, openLeft, boxAsk } from './cash.js';

/* office: visits by person and day */
// distance moved by GPS, counted as on the server (track_km): GPS wobbles by tens of metres, so only a move of 40 m or
// more from the last counted point counts; a point less accurate than 60 m is left out, and so is a jump (faster than
// 150 km/h from the good point just before it)
function trackKm(pts) {
  let s = 0, a = null, pv = null;
  for (const p of pts) {
    if ((p.accuracy ?? 0) > 60) continue;
    if (!a) { a = pv = p; continue; }
    if (km([pv.lat, pv.lng], [p.lat, p.lng]) / Math.max((new Date(p.at) - new Date(pv.at)) / 3600e3, 1 / 3600) > 150) continue;
    pv = p;
    const d = km([a.lat, a.lng], [p.lat, p.lng]);
    if (d >= 0.04) { s += d; a = p; }
  }
  return s;
}
// the distance the day's route needs: the shops in the order they were visited (a driver from the warehouse and back),
// straight lines times the road factor (roads are longer than straight lines)
function routeKm(id) {
  const [a, b] = dayRange(S.f.v.date), A = +new Date(a), B = +new Date(b), seen = new Set();
  const st = [...D.visits.filter(v => v.staff_id === id).map(v => [v.at, v.client_id]),
    ...D.orders.filter(o => o.driver_id === id && o.status === 'delivered' && o.delivered_at && +new Date(o.delivered_at) >= A && +new Date(o.delivered_at) < B).map(o => [o.delivered_at, o.client_id])];
  const pts = st.sort((x, y) => new Date(x[0]) - new Date(y[0]))
    .map(x => M.clients.get(x[1])).filter(c => hasLL(c) && !seen.has(c.id) && seen.add(c.id)).map(c => [+c.lat, +c.lng]);
  if (!pts.length) return 0;
  if (M.staff.get(id)?.role === 'driver' && hasDepot()) { const w = [+D.settings.depot_lat, +D.settings.depot_lng]; pts.unshift(w); pts.push(w); }
  let s = 0; for (let i = 1; i < pts.length; i++) s += km(pts[i - 1], pts[i]);
  return s * roadK();
}
VIEWS.tashrif = {
  need: 'visits orders locs',
  html() {
    const f = S.f.v, field = D.staff.filter(s => s.role === 'agent' || s.role === 'driver');
    const vs = D.visits.filter(v => (!f.st || v.staff_id === f.st) && (!f.q || (f.q === 'ok' ? v.verified : !v.verified))), kv = D.visits.filter(v => !f.st || v.staff_id === f.st);
    const by = new Map(); for (const v of D.visits) { const a = by.get(v.staff_id) || []; a.push(v); by.set(v.staff_id, a); }
    const path = id => D.locs.filter(l => l.staff_id === id);
    const kmOf = id => trackKm(path(id));
    const rows = field.map(s => { const a = by.get(s.id) || []; return { s, a, ok: a.filter(v => v.verified).length, first: a.at(-1)?.at, last: a[0]?.at, km: kmOf(s.id), rk: routeKm(s.id), seen: path(s.id).at(-1)?.at }; }).filter(r => r.a.length || r.seen || r.s.active);
    return `<div class="vh"><h1>Borilgan joylar</h1></div>
      <div class="tools"><label class="fld"><span>Sana</span><input type="date" id="v_date" value="${esc(f.date)}" max="${today()}"></label>
      <label class="fld"><span>Xodim</span><select id="v_st">${opts(field.map(s => [s.id, `${s.name} (${RL[s.role]})`]), f.st, 'Hammasi')}</select></label>
      <div class="seg" role="group" aria-label="GPS">${[['', 'Hammasi'], ['ok', 'GPS tasdiqlangan'], ['no', 'Tasdiqlanmagan']].map(([v, t]) => `<button data-a="vq" data-id="${v}" class="${f.q === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="kpis"><div class="kpi"><span>Tashriflar</span><b>${kv.length}</b></div><div class="kpi"><span>GPS tasdiqlangan</span><b class="acc">${kv.filter(v => v.verified).length}</b></div>
      <div class="kpi"><span>Do'konlar</span><b>${new Set(kv.map(v => v.client_id)).size}</b></div><div class="kpi"><span>${f.st ? "Yurgan yo'li (GPS)" : 'Xodimlar'}</span><b>${f.st ? kmOf(f.st).toFixed(1) + ' km' : by.size}</b></div>
      ${f.st ? `<div class="kpi"><span>Marshrut bo'yicha</span><b>~${routeKm(f.st).toFixed(1)} km</b><small>${M.staff.get(f.st)?.role === 'driver' && hasDepot() ? "ombor → do'konlar → ombor" : "do'konlar orasida"}, borgan tartibida; to'g'ri chiziq × ${String(roadK()).replace('.', ',')}</small></div>` : ''}</div>
      <div class="sec"><h2>Xodimlar bo'yicha</h2><div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Tashrif</th><th class="n">GPS ✓</th><th>Birinchi</th><th>Oxirgi</th><th class="n">Yurgan yo'li (GPS)</th><th class="n">Marshrut bo'yicha</th><th>Oxirgi joylashuv</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="click" data-a="vSt" data-id="${esc(r.s.id)}"><td><b>${esc(r.s.name)}</b> <span class="tag">${RL[r.s.role]}</span></td><td class="n">${r.a.length}</td><td class="n">${r.ok}</td><td>${hm(r.first)}</td><td>${hm(r.last)}</td><td class="n">${r.km ? r.km.toFixed(1) + ' km' : '—'}</td><td class="n">${r.rk ? '~' + r.rk.toFixed(1) + ' km' : '—'}</td><td>${r.seen ? hm(r.seen) : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="mut">Ma\'lumot yo\'q</td></tr>'}</tbody></table></div></div>
      <div class="sec"><h2>Xarita</h2><p class="sub">${f.st ? `${esc(sName(f.st))}: kun davomidagi yo'li va tashriflari` : "Barcha tashriflar. Xodimni tanlasangiz, uning yurgan yo'li ham chiziladi."} Yashil — GPS tasdiqlangan, qizil — tasdiqlanmagan.</p><div id="v_map" class="lmap"></div></div>
      <div class="sec"><h2>Ro'yxat</h2><p class="sub">${vs.length} ta</p>${vs.map(v => visitRow(v, true)).join('') || '<p class="empty">Bu kunda tashrif yo\'q</p>'}</div>`;
  },
  after() {
    const f = S.f.v, vs = D.visits.filter(v => (!f.st || v.staff_id === f.st) && (!f.q || (f.q === 'ok' ? v.verified : !v.verified)));
    const pts = [], path = f.st ? D.locs.filter(l => l.staff_id === f.st).map(l => [l.lat, l.lng]) : [];
    const vpts = vs.map(v => { const c = M.clients.get(v.client_id); return hasLL(c) ? [v, [+c.lat, +c.lng]] : null; }).filter(Boolean);
    pts.push(...vpts.map(x => x[1]), ...path);
    const m = lmap('v_map', pts); if (!m) return;
    if (path.length > 1) L.polyline(path, { color: '#1d2bd8', weight: 3, opacity: .7 }).addTo(m);
    vpts.slice().reverse().forEach(([v, ll], i) => pin(ll, hm(v.at), 'st ' + (v.verified ? 'ok' : 'bad'), cName(v.client_id)).bindPopup(`<b>${esc(cName(v.client_id))}</b><br>${esc(sName(v.staff_id))}, ${hm(v.at)}<br>${esc(v.result || '')}`).addTo(m));
  },
};

/* staff */
VIEWS.xodim = {
  need: 'locs alog',
  html() {
    const last = new Map(); for (const l of D.locs) last.set(l.staff_id, l);
    return `<div class="vh"><h1>Xodimlar</h1><button class="btn pri" data-a="sNew">+ Xodim qo'shish</button></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Ism</th><th>Lavozim</th><th>Login</th><th>Telefon</th><th>Holat</th></tr></thead><tbody>
      ${D.staff.filter(s => s.active).map(s => `<tr class="click" data-a="sEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${RL[s.role]}</td><td>${esc(s.login || (s.role === 'rahbar' ? '(email)' : '—'))}</td><td>${esc(s.phone || '')}</td><td><span class="bdg ok">Faol</span></td></tr>`).join('')}</tbody></table></div>
      ${D.staff.some(s => !s.active) ? `<section class="sec"><h2>Arxiv (${D.staff.filter(s => !s.active).length})</h2><p class="sub">Tizimga kira olmaydi; hisobotlarda ismi qoladi. Bosing — kartasi ochiladi, u yerda «Arxivdan qaytarish».</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Ism</th><th>Lavozim</th><th>Login</th><th>Arxivga olingan</th></tr></thead><tbody>
      ${D.staff.filter(s => !s.active).map(s => `<tr class="click stale" data-a="sEdit" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${RL[s.role]}</td><td>${esc(s.login || '—')}</td><td>${esc(archLine(s.id))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <p class="note" style="margin-top:16px">Har bir xodimga login va parol berasiz. Xodim telefonida shu sayt manzilini ochib, login-parol bilan kiradi va «Bosh ekranga qo'shish» orqali ilova sifatida o'rnatadi.</p>`;
  },
};
function staffSheet(id) {
  if (id && !ready(() => staffSheet(id), ['staff'], [], null, ['alog'])) return;
  const s = id ? M.staff.get(id) : null, roles = S.role === 'rahbar' ? ['operator', 'supervisor', 'agent', 'driver'] : ['supervisor', 'agent', 'driver'];
  const svs = D.staff.filter(x => x.role === 'supervisor' && (x.active || x.id === s?.supervisor_id));
  const canEdit = !s ? true : S.role === 'rahbar' ? (s.role !== 'rahbar' || s.id === S.me.id) : roles.includes(s.role);
  openSheet(`${shHead(s ? s.name : 'Yangi xodim')}<div class="sh-b">
    <label class="fld"><span>Ism familiya</span><input id="s_name" value="${esc(s?.name || '')}"${canEdit ? '' : ' readonly'}></label>
    <div class="row2">${s?.role === 'rahbar' ? '' : `<label class="fld"><span>Lavozim</span><select id="s_role"${canEdit ? '' : ' disabled'}>${opts(roles.map(r => [r, RL[r]]), s?.role || 'agent')}</select></label>`}
    <label class="fld"><span>Telefon</span><input id="s_phone" type="tel" value="${esc(s?.phone || '')}"${canEdit ? '' : ' readonly'}></label></div>
    ${svs.length && s?.role !== 'rahbar' ? `<label class="fld" id="s_svf"${(s?.role || 'agent') === 'agent' ? '' : ' hidden'}><span>Supervayzeri (agent uchun)</span><select id="s_sv"${canEdit ? '' : ' disabled'}>${opts(svs.map(x => [x.id, x.name]), s?.supervisor_id || '', "Yo'q")}</select></label>` : ''}
    ${s?.role === 'supervisor' ? `<p class="mut" style="margin:0">Agentlari: ${esc(D.staff.filter(x => x.supervisor_id === s.id).map(x => x.name).join(', ') || "hali yo'q (agent kartasida supervayzerni tanlang)")}</p>` : ''}
    ${s ? `<p class="mut">Login: <b>${esc(s.login || '—')}</b></p>` : `<div class="row2"><label class="fld"><span>Login (lotin harflari, raqam)</span><input id="s_login" autocapitalize="none" spellcheck="false" placeholder="masalan: aziz"></label>
      <label class="fld"><span>Parol (kamida 8 belgi)</span><input id="s_pass" type="text" autocomplete="new-password"></label></div>`}
    ${s && canEdit && s.role !== 'rahbar' ? `<div class="row2"><label class="fld"><span>Yangi parol</span><input id="s_np" type="text" autocomplete="new-password" placeholder="kamida 8 belgi"></label><div class="fld"><span>&nbsp;</span><button class="btn" data-a="sPass" data-id="${esc(s.id)}">Parolni almashtirish</button></div></div>` : ''}
    ${s && !s.active ? `<p class="note" style="margin:0"><b>Arxivda:</b> ${esc(archLine(s.id))}</p>` : ''}
    </div><div class="sh-f">${s && canEdit && s.role !== 'rahbar' && s.id !== S.me.id ? (s.active ? `<button class="btn danger" data-a="sArch" data-id="${esc(s.id)}">Arxivga olish</button>` : `<button class="btn" data-a="sBack" data-id="${esc(s.id)}">Arxivdan qaytarish</button>`) : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button>${canEdit ? `<button class="btn pri" data-a="sSave" data-id="${esc(id || '')}">Saqlash</button>` : ''}</div>`);
  if (s) S.was = s;
}

/* ---------- the archive: a shop or a staff member is taken off only with a reason, and can be brought back (office) ---------- */
// the last line of its history: when, why, who (a shop switched off before stage 19 has none)
const archLine = id => { const r = M.alog?.get(id);
  return r && r.action === 'archive' ? `${dFull(tkDay(r.at))} · ${r.reason}${r.note ? ` (${r.note})` : ''}${r.actor ? ` · ${sName(r.actor)}` : ''}` : "sababi yozilmagan (oldin o'chirilgan)"; };
function archSheet(kind, id) {
  if (!ready(() => archSheet(kind, id), [], kind === 'staff' ? ['orders', 'rets', 'cash', 'iss'] : ['debts'], null, ['reasons'])) return;   // what stands in the way is told by these
  const st = kind === 'staff', x = st ? M.staff.get(id) : M.clients.get(id); if (!x) return;
  const w = [], shops = st ? D.clients.filter(c => c.active !== false && !c.merged_into && (c.agent_id === id || c.agent2_id === id || c.driver_id === id)).length : 0;
  if (!st && debtOf(id) > 0.5) w.push(`<p class="note" style="margin:0">Qarzi bor: <b>${fm(debtOf(id))}</b> so'm. Qarz o'chmaydi — «Qarzdor do'konlar»da qoladi, to'lovni olish mumkin.</p>`);
  if (st && onHand(id) > 0.5) w.push(`<p class="red" style="margin:0">Qo'lida <b>${fm(onHand(id))}</b> so'm naqd bor: avval Kassa → «Qabul qildim».${openLeft(id) ? ` Shundan <b>${dfSum(openLeft(id))}</b> so'm — ochiq farq: olib kelmasa, rahbar «Farqlar»da «Yo'qolgan» deb yozadi.` : ''} Shundan keyin arxivga olinadi.</p>`);
  const open = st ? D.orders.filter(o => o.driver_id === id && ['new', 'confirmed', 'onway'].includes(o.status)).length : 0;
  if (open) w.push(`<p class="red" style="margin:0"><b>${fm(open)}</b> ta yetkazilmagan buyurtmasi bor: avval ularni boshqa dostavshikka bering (Buyurtmalar). Shundan keyin arxivga olinadi.</p>`);
  const rOpen = st ? (D.rets || []).filter(r => r.driver_id === id && r.status === 'new').length : 0;
  if (rOpen) w.push(`<p class="red" style="margin:0"><b>${fm(rOpen)}</b> ta olinmagan qaytarishi bor: avval ularni boshqa dostavshikka bering (Qaytarish). Shundan keyin arxivga olinadi.</p>`);
  if (shops) w.push(`<p class="note" style="margin:0">${fm(shops)} ta do'koni bor: boshqa ${x.role === 'driver' ? 'dostavshik' : 'agent'}ga o'tkazing (Mijozlar → ${x.role === 'driver' ? '' : 'agent filtri → '}«birdan o'zgartirish»).</p>`);
  openSheet(`${shHead(`${x.name} — arxivga olish`)}<div class="sh-b">
    <label class="fld"><span>Sababi <b class="red">*</b></span><select id="ar_r">${opts(rsn(st ? 'arch_staff' : 'arch_client').map(r => [r, r]), '', '—')}</select></label>
    <label class="fld"><span>Izoh</span><input id="ar_n" maxlength="500" autocomplete="off" placeholder="${st ? 'masalan: 20-dekabrdan ishlamaydi' : 'masalan: ijara tugadi'}"></label>
    ${w.join('')}
    <p class="mut" style="margin:0">${st ? 'Arxivdagi xodim tizimga kira olmaydi; hisobotlarda ismi qoladi.' : "Agent, dostavshik va buyurtmada do'kon tanlashda ko'rinmaydi, yangi buyurtma olinmaydi. Buyurtma, to'lov va hisobotlar o'z holicha qoladi."} Kerak bo'lsa, «Arxivdan qaytarish» bilan qaytariladi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn danger" data-a="arGo" data-id="${esc(kind + ':' + id)}">Arxivga olish</button></div>`);
}
async function archGo(kid, btn) {
  const [kind, id] = kid.split(':'), st = kind === 'staff', r = $('#ar_r').value, n = $('#ar_n').value.trim();
  if (!r) return toast('Sababini tanlang', 1);
  if (r === 'Boshqa' && n.length < 3) return toast("«Boshqa» bo'lsa, izohda nega ekanini yozing", 1);
  await busy(btn, async () => {
    // two steps: the card, then the sign-in. S.made: the first is done by this window already, so that only the rest is sent again (rule 9)
    const m = S.made = S.made || {};
    // (a shop, or one with no sign-in: one step, and the window is closed by it, also when it is found done later)
    const two = st && M.staff.get(id)?.user_id, w = { id, c: id, p: { reason: r, note: n || null } };
    if (!two) return void await write(st ? 'sarch' : 'carch', { ...w, ok: 'Arxivga olindi' });
    if (!m.arch && !(await write('sarch', { ...w, part: 'Kirishi hali yopilmagan. ' }, () => { m.arch = 1; }))) return;
    // the sign-in is locked too, as «O'chirish» did (one with no sign-in has none); if that fails, the archived account
    // still can do nothing in the app, and the office is told
    let lockErr = '';
    try { if (!(await write('slock', { id, c: id, part: "Arxivga olindi (ilovada hech narsa ko'rmaydi), kirish yopilgani noma'lum. " }, () => { }))) return void load('staff', 'alog').then(netDraw, () => { }); } catch (e) { lockErr = errText(e); }
    closeSheet(); toast(lockErr ? `Arxivga olindi (ilovada hech narsa ko'rmaydi), lekin kirish yopilmadi: ${lockErr}` : 'Arxivga olindi', !!lockErr);
    await saved('staff', 'alog'); render();
  });
}
async function archBack(kind, id, btn) {
  const st = kind === 'staff', x = st ? M.staff.get(id) : M.clients.get(id); if (!x) return;
  if (!(await ask(`${x.name} arxivdan qaytarilsinmi?${st ? ' U yana tizimga kira oladi.' : " Do'kon yana ro'yxatlarda ko'rinadi va buyurtma olinadi."}`))) return;
  // a staff member with a sign-in comes back with it opened (staff-admin: the card first, then the sign-in);
  // a shop, or a staff member with no sign-in (test staff, one added in the SQL Editor), by the archive button
  await busy(btn, () => write(st ? x.user_id ? 'sopen' : 'sback' : 'cback', { id, c: id, ok: 'Arxivdan qaytarildi' }));
}

/* ---------- tasks ---------- */
const TST = { open: 'Bajarilmagan', done: 'Bajarildi', cancelled: 'Bekor qilingan' };
const taskShop = t => t.client_id ? (M.clients.get(t.client_id) || D.tshops.get(t.id) || null) : null;
const overdue = t => t.status === 'open' && t.due && t.due < today();
VIEWS.vazifa = {
  need: { office: 'tasks', agent: 'tasks kpi sal', driver: 'tasks kpi sal' },
  html() {
    if (!isBoss()) return myTasksHtml();
    const f = S.f.t, l = D.tasks.filter(t => (!f.st || t.status === f.st) && (!f.who || t.staff_id === f.who));
    const ppl = D.staff.filter(s => s.active && s.role !== 'rahbar');
    return `<div class="vh"><h1>Vazifalar</h1><button class="btn pri" data-a="tNew">+ Vazifa</button></div>
      <div class="tools"><label class="fld"><span>Kimga</span><select id="t_fwho">${opts(ppl.map(s => [s.id, s.name]), f.who, 'Hammasi')}</select></label>
      <label class="fld"><span>Holat</span><select id="t_fst">${opts(Object.entries(TST), f.st, 'Hammasi')}</select></label></div>
      ${l.length ? `<table class="stack"><thead><tr><th>Muddat</th><th>Kimga</th><th>Vazifa</th><th>Holat</th></tr></thead><tbody>
      ${l.map(t => { const c = taskShop(t); return `<tr class="click" data-a="tEdit" data-id="${esc(t.id)}"><td class="${overdue(t) ? 'red' : ''}">${t.due ? dFull(t.due) : '—'}</td><td>${esc(sName(t.staff_id))}</td>
        <td><b>${esc(t.title)}</b>${c ? `<br><small>${esc(c.name)}</small>` : ''}${t.note ? `<br><small class="mut">${esc(t.note)}</small>` : ''}</td>
        <td><span class="bdg ${t.status === 'done' ? 'ok' : t.status === 'cancelled' ? 'bad' : ''}">${TST[t.status]}</span>${t.done_at ? `<br><small class="mut">${dFull(ymd(new Date(t.done_at)))}${t.done_note ? ': ' + esc(t.done_note) : ''}</small>` : ''}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="empty">Vazifa yo\'q</p>'}
      <p class="mut" style="font-size:13px">Vazifa xodimning telefonida «Vazifalarim» bo'limida chiqadi; u bajargach izoh bilan belgilaydi. Bajarilgan va bekor qilinganlar 60 kun ko'rinadi.</p>`;
  },
};
// an agent's or a driver's own tasks, with their month in short
function myTasksHtml() {
  const open = D.tasks.filter(t => t.status === 'open'), done = D.tasks.filter(t => t.status === 'done').slice(0, 10);
  const k = D.kpi.find(r => r.staff_id === S.me.id), s = D.sal.find(r => r.staff_id === S.me.id);
  return `<div class="vh"><h1>Vazifalarim</h1></div>
    ${k || s ? `<section class="kpis">${k ? `<div class="kpi"><span>${S.role === 'driver' ? 'Yetkazganlarim' : 'Savdom'} · ${monthName(S.month)}</span><b>${fm(S.role === 'driver' ? +k.sales : +k.sales - +k.ret)}</b><small>${k.n} ta buyurtma · ${k.days} ish kuni${S.role !== 'driver' && +k.ret ? ` · qaytarish ${fm(k.ret)} ayirildi` : ''}</small></div>` : ''}
      ${s && +s.total ? `<div class="kpi"><span>Ish haqim (taxminiy)</span><b class="acc">${fm(s.total)}</b><small>To'langan ${fm(s.paid)}</small></div>` : ''}</section>` : ''}
    ${open.length ? open.map(t => { const c = taskShop(t), ll = c && c.lat != null ? [c.lat, c.lng] : null; return `<section class="sec task${overdue(t) ? ' late' : ''}"><h2 style="margin:0 0 4px">${esc(t.title)}</h2>
      ${t.due ? `<p class="${overdue(t) ? 'red' : 'mut'}" style="margin:0">Muddat: ${dFull(t.due)}${overdue(t) ? ' (o\'tib ketdi)' : ''}</p>` : ''}
      ${c ? `<p style="margin:6px 0 0"><b>${esc(c.name)}</b>${(c.id ? cAddr(c) : c.address) ? `<br><small>${esc(c.id ? cAddr(c) : c.address)}</small>` : ''}${c.phone ? `<br><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ''}</p>` : ''}
      ${t.note ? `<p class="mut" style="margin:6px 0 0">${esc(t.note)}</p>` : ''}
      <div class="tools" style="margin-top:10px"><button class="btn pri" data-a="tDone" data-id="${esc(t.id)}">Bajarildi</button>${ll ? `<a class="btn" href="${esc(ymap(ll))}" target="_blank" rel="noopener">Xaritada</a>` : ''}</div></section>`; }).join('')
      : '<p class="empty">Bajarilmagan vazifa yo\'q</p>'}
    ${done.length ? `<section class="sec"><h2>Bajarilganlar</h2>${done.map(t => `<p style="margin:0 0 8px"><b>${esc(t.title)}</b> <small class="mut">${t.done_at ? dFull(ymd(new Date(t.done_at))) : ''}${t.done_note ? ' · ' + esc(t.done_note) : ''}</small> <button class="btn sm" data-a="tUndo" data-id="${esc(t.id)}">Qaytarish</button></p>`).join('')}</section>` : ''}`;
}
function taskSheet(id, preset = {}) {
  if (id && S.role !== 'agent' && S.role !== 'driver' && !ready(() => taskSheet(id, preset), ['tasks'])) return;
  const t = id ? D.tasks.find(x => x.id === id) : { title: '', note: '', staff_id: preset.staff_id || '', client_id: preset.client_id || '', due: '', status: 'open' }; if (!t) return;
  const ppl = D.staff.filter(s => (s.active && (s.role === 'agent' || s.role === 'driver')) || s.id === t.staff_id), c = t.client_id ? M.clients.get(t.client_id) : null;
  openSheet(`${shHead(id ? 'Vazifa' : 'Yangi vazifa')}<div class="sh-b">
    <label class="fld"><span>Vazifa</span><input id="t_title" value="${esc(t.title)}" placeholder="Masalan: qarzni undirish, yangi mahsulotni taklif qilish"></label>
    <div class="row2"><label class="fld"><span>Kimga</span><select id="t_who">${opts(ppl.map(s => [s.id, `${s.name} · ${RL[s.role]}`]), t.staff_id, 'Tanlang')}</select></label>
    <label class="fld"><span>Muddat</span><input type="date" id="t_due" value="${esc(t.due || '')}"></label></div>
    <div class="fld"><span>Do'kon (ixtiyoriy)</span><input id="t_cq" placeholder="Do'kon nomi bo'yicha qidirish" value=""><select id="t_c">${opts(c ? [[c.id, c.name]] : [], t.client_id || '', 'Do\'konsiz')}</select></div>
    <label class="fld"><span>Izoh</span><input id="t_note" value="${esc(t.note || '')}"></label>
    ${id ? `<p class="mut" style="margin:0">Holat: <b>${TST[t.status]}</b>${t.done_note ? ` · ${esc(t.done_note)}` : ''} · Bergan: ${t.created_by ? esc(sName(t.created_by)) : '—'}</p>` : ''}</div>
    <div class="sh-f">${id ? `<button class="btn danger" data-a="tDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span>
    ${id && t.status === 'open' ? `<button class="btn" data-a="tCancel" data-id="${esc(id)}">Bekor qilish</button>` : ''}${id && t.status !== 'open' ? `<button class="btn" data-a="tReopen" data-id="${esc(id)}">Qayta ochish</button>` : ''}
    <button class="btn" data-a="close">Yopish</button><button class="btn pri" data-a="tSave" data-id="${esc(id)}">Saqlash</button></div>`);
  if (id) S.was = t;
}
async function taskSave(id, btn) {
  const title = $('#t_title').value.trim(), who = $('#t_who').value; if (!title) return toast('Vazifani yozing', 1); if (!who) return toast('Kimga ekanini tanlang', 1);
  const row = { title, staff_id: who, client_id: $('#t_c').value || null, due: $('#t_due').value || null, note: $('#t_note').value.trim() || null };
  await busy(btn, () => write(id ? 'taskfix' : 'task', { ...(id ? { id, old: S.was } : {}), c: who, p: row }, async (x, y, was) => { closeSheet(); if (!id || !was) toast(id ? 'Saqlandi' : `Vazifa berildi: ${sName(who)}`); await saved('tasks', 'kpi'); render(); }));
}
function taskDoneSheet(id) {
  if (!ready(() => taskDoneSheet(id), [], [], null, ['tasks'])) return;
  const t = D.tasks.find(x => x.id === id);   // (the page may show as open what is not any more)
  if (t?.status === 'done' && wOpen('taskdone', id)) { render(); return wCheck(true); }   // it is his own press whose answer was lost: said so, and not that somebody has changed it
  if (t?.status !== 'open') { render(); return toast(`Vazifa shu orada o'zgargan: ${t ? TST[t.status].toLowerCase() : "ro'yxatda yo'q"}. Ro'yxat yangilandi.`, 1); }
  openSheet(`${shHead(t.title)}<div class="sh-b"><label class="fld"><span>Natija (ixtiyoriy)</span><input id="td_note" placeholder="Masalan: 500 000 so'm undirildi"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="tDoneSave" data-id="${esc(id)}">Bajarildi</button></div>`); S.was = t;
}

/* ---------- staff results (KPI) ---------- */
VIEWS.kpi = {
  need: 'kpi',
  html() {
    const m = S.month, K = new Map(D.kpi.map(r => [r.staff_id, r]));
    const sv = S.role === 'supervisor', ags = D.staff.filter(s => s.role === 'agent' && (!sv || s.supervisor_id === S.me.id) && (s.active || +K.get(s.id)?.n)), drs = D.staff.filter(s => s.role === 'driver' && (s.active || +K.get(s.id)?.n));
    const z = { n: 0, sales: 0, ret: 0, akb: 0, target: 0, visits: 0, visits_ok: 0, days: 0, new_shops: 0, collected: 0, tasks_open: 0, tasks_done: 0 }, k = id => K.get(id) || z;
    const shops = id => D.clients.filter(c => c.agent_id === id && c.active !== false).length;
    return `<div class="vh"><h1>Xodimlar natijasi (KPI)</h1>${monthSel()}</div>
      <section class="sec"><h2>Agentlar · ${monthName(m)}</h2><div class="scroll"><table class="stack"><thead><tr><th>Agent</th><th class="n">Reja</th><th class="n">Sof savdo</th><th class="n">Bajarildi</th><th class="n">AKB</th><th class="n">Buyurtma</th><th class="n">O'rtacha</th><th class="n">Tashrif (joyida)</th><th class="n">Ish kuni</th><th class="n">Yangi do'kon</th><th class="n">Qaytarish</th><th class="n">Undirilgan pul</th><th class="n">Vazifa</th></tr></thead><tbody>
      ${ags.map(a => { const r = k(a.id), net = +r.sales - +r.ret, p = +r.target ? net / +r.target : null; return `<tr><td><b>${esc(a.name)}</b></td><td class="n">${+r.target ? fm(r.target) : '—'}</td><td class="n"><b>${fm(net)}</b></td>
        <td class="n ${p == null ? '' : p >= 1 ? 'grn' : rate(p, m)[0] === 'bad' ? 'red' : ''}">${p == null ? '—' : Math.round(p * 100) + '%'}</td><td class="n">${r.akb} / ${shops(a.id)}</td><td class="n">${r.n}</td><td class="n">${fm(r.n ? +r.sales / r.n : 0)}</td>
        <td class="n">${r.visits} <small class="mut">(${r.visits_ok})</small></td><td class="n">${r.days}</td><td class="n">${r.new_shops}</td><td class="n">${+r.sales ? (+r.ret / +r.sales * 100).toFixed(1) + '%' : '—'}</td><td class="n">${fm(r.collected)}</td>
        <td class="n">${r.tasks_done}${r.tasks_open ? ` <small class="red">+${r.tasks_open} ochiq</small>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="13" class="mut">Agent yo\'q</td></tr>'}</tbody></table></div>
      <p class="mut" style="font-size:13px">Sof savdo: yetkazilgan buyurtmalar minus qabul qilingan qaytarishlar. AKB: shu oyda mol olgan do'konlar / agentning faol do'konlari. Tashrif: «Keldim» belgilari, qavsda joyida tasdiqlanganlari. Undirilgan pul: agent o'zi olgan to'lovlar.</p></section>
      ${sv ? '' : `<section class="sec"><h2>Dostavshiklar · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Yetkazildi</th><th class="n">Summa</th><th class="n">Do'konlar</th><th class="n">Ish kuni (tashrif yoki yetkazish)</th><th class="n">Yig'ilgan pul (hamma usulda)</th><th class="n">Vazifa</th></tr></thead><tbody>
      ${drs.map(d => { const r = k(d.id); return `<tr><td><b>${esc(d.name)}</b></td><td class="n">${r.n}</td><td class="n">${fm(r.sales)}</td><td class="n">${r.akb}</td><td class="n">${r.days}</td><td class="n">${fm(r.collected)}</td><td class="n">${r.tasks_done}${r.tasks_open ? ` <small class="red">+${r.tasks_open} ochiq</small>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="mut">Dostavshik yo\'q</td></tr>'}</tbody></table></section>`}`;
  },
};

/* ---------- salary (the owner) ---------- */
const ruleOf = (sid, m = S.month) => D.srules.find(r => r.staff_id === sid && r.month <= m) || null; // D.srules is newest first
VIEWS.ishhaqi = {
  need: 'sal',
  html() {
    // the salary of this month has not come: «—», not nought
    const m = S.month, kn = MO.sal === m, f = x => kn ? fm(x) : '—', R = new Map(D.sal.map(r => [r.staff_id, r])), z = { base: 0, by_pct: 0, by_orders: 0, bonus: 0, adj: 0, total: 0, paid: 0, sales: 0, n: 0, pct: 0, per_order: 0 };
    const ppl = D.staff.filter(s => s.role !== 'rahbar' && (s.active || +(R.get(s.id) || z).total || +(R.get(s.id) || z).paid)), T = k => sum(ppl, s => (R.get(s.id) || z)[k]);
    return `<div class="vh"><h1>Ish haqi</h1>${monthSel()}</div>${closedNote(m)}
      <section class="kpis"><div class="kpi"><span>Hisoblandi · ${monthName(m)}</span><b>${f(T('total'))}</b></div><div class="kpi"><span>To'landi</span><b>${f(T('paid'))}</b></div><div class="kpi"><span>Qoldiq (to'lanadi)</span><b class="${T('total') - T('paid') > 0.5 ? 'red' : ''}">${f(T('total') - T('paid'))}</b></div></section>
      <div class="scroll"><table class="stack"><thead><tr><th>Xodim</th><th class="n">Oklad</th><th class="n">Savdodan %</th><th class="n">Buyurtmalardan</th><th class="n">Reja bonusi</th><th class="n">Bonus / jarima</th><th class="n">Hisoblandi</th><th class="n">To'landi</th><th class="n">Qoldiq</th></tr></thead><tbody>
      ${ppl.map(s => { const r = R.get(s.id) || z, rest = +r.total - +r.paid; return `<tr><td><b>${esc(s.name)}</b><br><small class="mut">${esc(RL[s.role])}${!ruleOf(s.id) ? ' · qoida yo\'q' : ruleOf(s.id).basis && ruleOf(s.id).basis !== s.role ? ` · <span class="red">qoida «${esc(RL[ruleOf(s.id).basis] || 'boshqa')}» uchun yozilgan: yangi qoida kiriting</span>` : ''}</small>
          <div class="tools" style="margin-top:6px;flex-wrap:nowrap">${isClosed(m) ? '' : `<button class="btn sm" data-a="salRule" data-id="${esc(s.id)}">Qoida</button><button class="btn sm" data-a="salAdj" data-id="${esc(s.id)}" title="Bonus yoki jarima">±</button>`}<button class="btn sm pri" data-a="salPay" data-id="${esc(s.id)}">To'lash</button></div></td><td class="n">${f(r.base)}</td>
        <td class="n">${f(r.by_pct)}${+r.pct ? `<br><small class="mut">${+r.pct}% × ${f(r.sales)}</small>` : ''}</td><td class="n">${f(r.by_orders)}${+r.per_order ? `<br><small class="mut">${r.n} × ${f(r.per_order)}</small>` : ''}</td><td class="n">${f(r.bonus)}</td><td class="n ${+r.adj < 0 ? 'red' : ''}">${f(r.adj)}</td>
        <td class="n"><b>${f(r.total)}</b></td><td class="n">${f(r.paid)}</td><td class="n"><b class="${rest > 0.5 ? 'red' : ''}">${f(rest)}</b></td>
        </tr>`; }).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${f(T('base'))}</td><td class="n">${f(T('by_pct'))}</td><td class="n">${f(T('by_orders'))}</td><td class="n">${f(T('bonus'))}</td><td class="n">${f(T('adj'))}</td><td class="n">${f(T('total'))}</td><td class="n">${f(T('paid'))}</td><td class="n">${f(T('total') - T('paid'))}</td></tr></tfoot></table></div>
      <p class="mut" style="font-size:13px">Savdodan %: agentga o'z sof savdosidan (qaytarishlar ayirilgan), dostavshikka o'zi yetkazgan buyurtmalar summasidan. Reja bonusi: agent oylik rejasini bajarsa. Qoida o'zgarsa, shu oydan boshlab qo'llanadi; oldingi oylar o'z qoidasi bilan qoladi. «To'lash» xarajat bo'lib kassadan chiqadi va «Foyda»da «Ish haqi» qatoriga tushadi.</p>
      ${D.sadj.length ? `<section class="sec"><h2>Bonus va jarimalar · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Xodim</th><th>Sabab</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${D.sadj.map(a => `<tr><td>${esc(sName(a.staff_id))}</td><td>${esc(a.note)}</td><td class="n ${+a.amount < 0 ? 'red' : 'grn'}">${+a.amount > 0 ? '+' : ''}${f(a.amount)}</td><td>${isClosed(m) ? '' : delBtn('salAdjDel', a.id)}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  },
};
function salRuleSheet(sid) {
  if (!ready(() => salRuleSheet(sid), ['sal'])) return;   // without the rules the fixed salary would be shown (and written) as nought
  const s = M.staff.get(sid), r = ruleOf(sid) || { base: 0, pct: 0, per_order: 0, plan_bonus: 0 }, v = x => +x ? fmi(x) : '';
  openSheet(`${shHead(`Ish haqi qoidasi: ${s.name}`)}<div class="sh-b">
    <p class="mut" style="margin:0">${monthName(S.month)}dan boshlab qo'llanadi${ruleOf(sid) && ruleOf(sid).month !== S.month ? ` (hozirgi qoida ${monthName(ruleOf(sid).month)}dan)` : ''}. Kerak bo'lmagan qatorni bo'sh qoldiring.</p>
    <label class="fld"><span>Oklad (har oy), so'm</span><input id="sr_b" inputmode="numeric" value="${v(r.base)}"></label>
    <div class="row2"><label class="fld"><span>${s.role === 'driver' ? 'Yetkazgan summasidan' : s.role === 'agent' ? 'Sof savdosidan' : 'Savdodan'}, %</span><input id="sr_p" inputmode="decimal" value="${+r.pct ? +r.pct : ''}" placeholder="masalan 1.5"></label>
    <label class="fld"><span>Har yetkazilgan buyurtma uchun, so'm</span><input id="sr_o" inputmode="numeric" value="${v(r.per_order)}"></label></div>
    ${s.role === 'agent' ? `<label class="fld"><span>Oylik reja bajarilsa bonus, so'm</span><input id="sr_bn" inputmode="numeric" value="${v(r.plan_bonus)}"></label>` : ''}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salRuleSave" data-id="${esc(sid)}">Saqlash</button></div>`);
  S.was = ruleOf(sid)?.month === S.month ? ruleOf(sid) : null;
}
async function salRuleSave(sid, btn) {
  const g = (id, f = amt) => { const v = $(id)?.value.trim(); return v ? f(v) : 0; };
  const row = { base: g('#sr_b'), pct: g('#sr_p'), per_order: g('#sr_o'), plan_bonus: g('#sr_bn') };
  if (![row.base, row.pct, row.per_order, row.plan_bonus].every(x => x >= 0)) return toast("Raqamlarni to'g'ri yozing", 1);
  if (row.pct > 100) return toast('Foiz 100 dan oshmasin', 1);
  await busy(btn, () => write('salrule', { id: `${sid}|${S.month}`, c: sid, p: row, old: S.was, ok: 'Saqlandi' }));
}
function salAdjSheet(sid) {
  if (!ready(() => salAdjSheet(sid), ['sal'])) return;
  openSheet(`${shHead(`Bonus yoki jarima: ${sName(sid)}`)}<div class="sh-b"><p class="mut" style="margin:0">${monthName(S.month)} ish haqiga qo'shiladi (jarima ayiriladi).</p>
    <div class="row2"><label class="fld"><span>Turi</span><select id="sa_k">${opts([['1', 'Bonus (+)'], ['-1', 'Jarima (−)']], '1')}</select></label>
    <label class="fld"><span>Summa, so'm</span><input id="sa_a" inputmode="numeric"></label></div><label class="fld"><span>Sabab</span><input id="sa_n"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salAdjSave" data-id="${esc(sid)}">Saqlash</button></div>`);
}
async function salAdjSave(sid, btn) {
  const v = amt($('#sa_a').value), a = v * +$('#sa_k').value, note = $('#sa_n').value.trim(); if (!(v > 0)) return toast('Summani yozing', 1); if (!note) return toast('Sababini yozing', 1);
  await busy(btn, () => write('saladj', { c: sid, s: a, p: { staff_id: sid, month: S.month, amount: a, note } }, async () => { closeSheet(); toast('Saqlandi'); await saved('sal'); render(); }));
}
function salPaySheet(sid) {
  if (!ready(() => salPaySheet(sid), ['sal'], ['boxes'])) return;
  const r = D.sal.find(x => x.staff_id === sid), rest = r ? +r.total - +r.paid : 0;
  openSheet(`${shHead(`Ish haqi to'lash: ${sName(sid)}`)}<div class="sh-b"><p class="mut" style="margin:0">${monthName(S.month)} uchun · hisoblangan ${fm(r?.total || 0)}, to'langan ${fm(r?.paid || 0)} so'm</p>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="spy_a" inputmode="numeric" value="${rest > 0.5 ? fmi(rest) : ''}"></label>${dayFld('spy_d')}</div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="spy_box">${boxOpts('', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="spy_n" placeholder="Masalan: avans"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salPaySave" data-id="${esc(sid)}">To'lash</button></div>`);
}
async function salPaySave(sid, btn) {
  const a = amt($('#spy_a').value); if (!(a > 0)) return toast('Summani kiriting', 1);
  const cat = D.ecats.find(c => /ish haqi/i.test(c.name))?.name || 'Ish haqi', date = dayOk('#spy_d'); if (!date) return;
  const p = { category: cat, amount: a, date, staff_id: sid, salary_month: S.month, note: $('#spy_n').value.trim() || `${sName(sid)}: ${monthName(S.month)} ish haqi`, ...(D.boxes.length ? { cashbox_id: $('#spy_box').value || null } : {}) };
  await busy(btn, async () => { if (await boxAsk('salpay', 'expenses', p)) await write('salpay', { c: sid, s: a, p }, async () => {
    closeSheet(); toast(`To'landi: ${sName(sid)}, ${fm(a)} so'm`); await saved('sal', 'exps', 'boxrep', 'rep'); render(); }); });
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const taskT = t => [t.title, sName(t.staff_id)].filter(Boolean).join(', '), seeT = x => ({ Vazifa: x.title, Kimga: wWho(x.staff_id), Muddat: wDay(x.due), "Do'kon": [x.client_id || '', x.client_id ? cName(x.client_id) : "do'konsiz"], Izoh: x.note || '' });
const seeTs = x => ({ Holati: [x.status, TST[x.status]], Natija: x.done_note || '' });
const seeSt = x => ({ Ism: x.name, Lavozim: x.role ? [x.role, RL[x.role]] : undefined, Telefon: x.phone || '', Supervayzer: 'supervisor_id' in x ? wWho(x.supervisor_id) : undefined });
// a card of the archive with the last line of its history: when, why, who
const archRow = tbl => async id => {
  const [r, l] = await Promise.all([sb.from(tbl).select('*').eq('id', id).maybeSingle(), sb.from('archive_log').select('at, actor, reason, action').eq('obj_id', id).order('at', { ascending: false }).limit(1)]);
  return r.error || !r.data ? r : l.error ? l : { data: { ...r.data, log: l.data[0] || {} } };
};
const archW = (tbl, on, t) => ({ step: 1, t, tbl, rpc: tbl === 'staff' ? 'staff_archive' : 'client_archive', lists: [tbl, 'alog'], look: archRow(tbl), txt: x => x.name, at: x => x.log?.at, who: x => x.log?.actor, act: x => (x.active === false) === on,
  arg: w => ({ [tbl === 'staff' ? 'sid' : 'cid']: w.id, arch: on, ...(on ? w.p : {}) }), ...(on ? { see: x => ({ Sababi: 'log' in x ? x.log.reason || '' : x.reason }) } : {}) });
const goSal = () => { if (S.view !== 'ishhaqi') location.hash = 'ishhaqi'; };
writes({
  task: { t: 'Vazifa', tbl: 'tasks', lists: ['tasks', 'kpi'], txt: taskT, see: seeT, open: id => taskSheet(id) },
  taskfix: { step: 1, t: "Vazifani o'zgartirish", tbl: 'tasks', lists: ['tasks', 'kpi'], txt: taskT, see: seeT, at: () => null, open: id => taskSheet(id) },
  taskst: { step: 1, t: 'Vazifa holati', tbl: 'tasks', lists: ['tasks', 'kpi'], cond: ['status'], txt: taskT, see: seeTs, at: x => x.done_at, who: () => null },
  taskdone: { step: 1, t: 'Vazifa holati', tbl: 'tasks', lists: ['tasks', 'kpi'], rpc: 'task_done_was', arg: (w, old) => ({ tid: w.id, done: w.p.status === 'done', msg: w.p.done_note, was: wPick(old, 'status done_note') }), txt: t => t.title, see: seeTs, at: x => x.done_at, who: () => null },
  taskdel: { step: 1, gone: 1, t: "Vazifani o'chirish", tbl: 'tasks', lists: ['tasks', 'kpi'], of: [() => D.tasks, taskT] },
  // an account: its login is one in the whole base, so there cannot be two. The login and the password are kept on no phone (here)
  staffnew: { step: 1, make: 1, on: 1, here: 1, t: 'Yangi xodim', tbl: 'staff', key: 'login', lists: ['staff'], part: 1, next: "Xodim qo'shilgan. Tugatish uchun «Saqlash»ni yana bosing.", fn: 'staff-admin', arg: w => ({ action: 'create', login: w.id, password: w.password, ...w.p }), at: x => x.created_at, who: () => null, txt: x => x.name,
    see: x => ({ Ism: x.name, Lavozim: [x.role, RL[x.role]], Telefon: x.phone || '' }), says: (e, x) => x && /login band/i.test(e.message) ? `Bu login band: ${x.name}${x.active === false ? ' (arxivda)' : ''}, ${dFull(tkDay(x.created_at))} dan beri. Shu xodim bo'lsa, ro'yxatdan uning kartasini oching.` : '',
    open: (login, x) => staffSheet(x.id), fix: "Supervayzeri va paroli yozilganini kartasida tekshiring." },
  staffsv: { step: 1, here: 1, t: 'Xodim kartasi', tbl: 'staff', key: 'login', lists: ['staff'], txt: x => x.name, see: seeSt, at: () => null, open: (login, x) => staffSheet(x.id) },
  stafffix: { step: 1, t: "Xodim kartasini o'zgartirish", tbl: 'staff', lists: ['staff'], txt: x => x.name, see: seeSt, at: () => null, open: id => staffSheet(id) },
  sarch: { ...archW('staff', true, 'Arxivga olish'), part: 1, next: "Arxivga olindi, lekin kirishi hali yopilmagan: «Arxivga olish»ni yana bosing." }, carch: archW('clients', true, 'Arxivga olish'), sback: archW('staff', false, 'Arxivdan qaytarish'), cback: archW('clients', false, 'Arxivdan qaytarish'),
  // the sign-in opened, locked, or given another password: the same thing twice is the same
  sopen: { step: 1, free: 1, t: 'Arxivdan qaytarish', lists: ['staff', 'alog'], fn: 'staff-admin', arg: w => ({ action: 'active', staff_id: w.id, active: true }) },
  slock: { step: 1, free: 1, t: 'Kirishni yopish', lists: ['staff', 'alog'], fn: 'staff-admin', arg: w => ({ action: 'active', staff_id: w.id, active: false }) },
  staffpass: { step: 1, free: 1, t: 'Parol', lists: [], fn: 'staff-admin', arg: w => ({ action: 'password', staff_id: w.id, password: w.p.password }) },
  // a rule of a month is one: over the one this person saw, never over another's
  salrule: { step: 1, make: 1, on: 1, t: 'Ish haqi qoidasi', lists: ['sal'], ops: ['insert salary_rules', 'update salary_rules'], look: id => sb.from('salary_rules').select('*').eq('staff_id', id.split('|')[0]).eq('month', id.split('|')[1]).maybeSingle(), who: () => null,
    see: x => ({ Oklad: sumW(x.base), Foiz: +x.pct, 'Har buyurtma': sumW(x.per_order), 'Reja bonusi': sumW(x.plan_bonus) }), txt: x => `${sName(x.staff_id)}, ${monthName(x.month)}`, open: id => { if (S.month === id.split('|')[1]) salRuleSheet(id.split('|')[0]); },
    send: (k, w, old) => { const [staff_id, month] = w.id.split('|'), row = { ...w.p, updated_at: new Date().toISOString() }; if (!old) return k.from('salary_rules').insert({ staff_id, month, ...row });
      let b = k.from('salary_rules').update(row).eq('staff_id', staff_id).eq('month', month); for (const c of Object.keys(w.p)) b = b.eq(c, old[c]); return wSome(b.select('month')); } },
  saladjdel: { step: 1, gone: 1, t: "Bonus yoki jarimani o'chirish", tbl: 'salary_adj', lists: ['sal'], of: [() => D.sadj, x => `${sName(x.staff_id)}, ${wSum(x.amount)}`] },
  saladj: { t: 'Bonus yoki jarima', tbl: 'salary_adj', lists: ['sal'], txt: x => `${sName(x.staff_id)}, ${wSum(x.amount)}`, see: x => ({ Kim: wWho(x.staff_id), Oy: x.month, Summa: sumW(x.amount), Sabab: x.note || '' }), open: goSal, fix: "Ish haqi sahifasida uni o'chirib, to'g'risini yozing." },
  salpay: { t: "Ish haqi to'lovi", tbl: 'expenses', lists: ['sal', 'exps', 'boxrep', 'rep'], txt: x => `${sName(x.staff_id)}, ${wSum(x.amount)}`, see: x => seeE(x), open: goSal, fix: "Kassa xarajatlarida uni o'chirib, to'g'risini yozing." },
});
buttons({
  photo: function open(id) { if (!ready(() => open(id), [], [], null, ['visits'])) return; const v = D.visits.find(x => x.id === id); if (!v) return; openSheet(`${shHead(cName(v.client_id))}<div class="sh-b"><img class="bigimg" data-ph="${esc(v.photo)}" alt="Tashrif rasmi"><p>${esc(sName(v.staff_id))} · ${tm(v.at)} · ${esc(v.result || '')}</p>${vBadge(v)}${v.lat ? `<p><a href="${esc(ymap([v.lat, v.lng]))}" target="_blank" rel="noopener">Rasm olingan joy (Yandex)</a></p>` : ''}</div>`); fillPhotos(); },
  vq(id) { S.f.v.q = id; render(); },
  vSt(id) { S.f.v.st = id; S.view = 'tashrif'; history.replaceState(null, '', '#tashrif'); render(); },
  async vToday() { S.f.v.date = today(); await load('visits', 'locs'); render(); },
  sNew: () => staffSheet(''),
  sEdit: id => staffSheet(id),
  sSave: (id, b) => busy(b, async () => {
    const name = $('#s_name').value.trim(), role = $('#s_role')?.value, phone = $('#s_phone').value.trim() || null;
    if (!name) return toast('Ismni kiriting', 1);
    const svEl = $('#s_sv'), sv = svEl && (role || M.staff.get(id)?.role) === 'agent' ? svEl.value || null : null;
    if (id) { const row = { name, phone }; if (role) row.role = role; if (svEl) row.supervisor_id = sv; return write('stafffix', { id, c: id, p: row, old: S.was }); }
    const login = $('#s_login').value.trim().toLowerCase(), password = $('#s_pass').value;
    if (!/^[a-z0-9._-]{3,32}$/.test(login)) return toast('Login 3–32 ta lotin harfi yoki raqamdan iborat bo\'lsin', 1);
    if (password.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1);
    // two steps: the account, then the supervisor. S.made: what of them this window has done already, so that only the rest is sent again (rule 9)
    const p = { name, role, phone }, whole = { ...p, supervisor_id: sv }; let m = S.made; if (m?.login !== login) m = S.made = { login, pws: new Set() };
    let pwd = ''; const end = async () => { closeSheet(); toast(`Xodim qo'shildi. Login: ${login}.${pwd}`, 0, pwd ? 15e3 : undefined); await saved('staff'); render(); };
    if (!m.p) { m.pws.add(password);
      if (!(await write('staffnew', { id: login, p, password }, (x, row, was) => { m.p = { ...p, supervisor_id: was ? row.supervisor_id ?? null : null }; if (was) pwd = m.pws.size > 1 ? " Parolni ikki xil yozgansiz, qaysi biri o'tgani noma'lum: kartasida «Yangi parol» qo'ying." : ''; }))) return; }
    if (Object.keys(whole).some(k => (whole[k] ?? '') !== (m.p[k] ?? ''))) {
      const step = `Xodim qo'shildi (login: ${login}), ${sv ? 'supervayzeri' : "o'zgartirganingiz"} hali yozilmadi. `;
      try { if (!(await write('staffsv', { id: login, p: whole, old: m.p, part: step }, async () => { m.p = whole; await end(); }))) load('staff').then(netDraw, () => { }); return; }
      catch (e) { load('staff').then(netDraw, () => { }); throw Object.assign(new Error(step + errText(e)), { keep: true }); }
    }
    await end();
  }),
  sPass: (id, b) => busy(b, async () => { const p = $('#s_np').value; if (p.length < 8) return toast('Parol kamida 8 belgi bo\'lsin', 1); await write('staffpass', { id, c: id, p: { password: p } }, () => { const i = $('#s_np'); if (i) i.value = ''; toast('Parol almashtirildi'); }); }),
  cArch: id => archSheet('client', id),
  sArch: id => archSheet('staff', id),
  arGo: (kid, b) => archGo(kid, b),
  cBack: (id, b) => archBack('client', id, b),
  sBack: (id, b) => archBack('staff', id, b),
  // tasks
  tNew: () => taskSheet(''),
  tFor: id => taskSheet('', { client_id: id, staff_id: M.clients.get(id)?.agent_id || '' }),
  tEdit: id => taskSheet(id),
  tSave: (id, b) => taskSave(id, b),
  tDel: (id, b) => busy(b, async () => { if (!(await ask("Vazifa o'chirilsinmi?"))) return; await write('taskdel', { id, ok: "O'chirildi" }); }),
  tCancel: (id, b) => busy(b, () => write('taskst', { id, p: { status: 'cancelled', done_at: new Date().toISOString(), done_note: null }, old: S.was, ok: 'Bekor qilindi' })),
  tReopen: (id, b) => busy(b, () => write('taskst', { id, p: { status: 'open', done_at: null, done_note: null }, old: S.was, ok: 'Qayta ochildi' })),
  tDone: id => taskDoneSheet(id),
  tDoneSave: (id, b) => busy(b, () => write('taskdone', { id, p: { status: 'done', done_note: $('#td_note').value.trim() || null }, old: S.was, ok: 'Bajarildi deb belgilandi' })),
  tUndo: (id, b) => busy(b, () => { const old = SEEN.tasks.find(x => x.id === id); wFresh('taskdone', old); return write('taskdone', { id, p: { status: 'open', done_note: null }, old, ok: 'Bajarilmagan deb qaytarildi' }); }),
  // salary
  salRule: id => salRuleSheet(id),
  salRuleSave: (id, b) => salRuleSave(id, b),
  salAdj: id => salAdjSheet(id),
  salAdjSave: (id, b) => salAdjSave(id, b),
  salAdjDel: (id, b) => busy(b, async () => { if (!(await ask("Bonus yoki jarima o'chirilsinmi?"))) return; const x = D.sadj.find(y => y.id === id); await write('saladjdel', { id, c: x?.staff_id, s: x?.amount, ok: "O'chirildi" }); }),
  salPay: id => salPaySheet(id),
  salPaySave: (id, b) => salPaySave(id, b),
});
loaders({
  staff: async () => { D.staff = await q(sb.from('staff').select('*').order('name')); M.staff = new Map(D.staff.map(s => [s.id, s])); },
  // tasks: the office sees all open ones and those done in the last 60 days; everyone else their own (with the shops they name)
  tasks: async () => {
    try {
      const sel = () => sb.from('tasks').select('*');
      const [open, rest] = await Promise.all([all(() => sel().eq('status', 'open').order('due').order('created_at').order('id')),
        q(sel().neq('status', 'open').gte('done_at', addDays(today(), -60) + 'T00:00:00').order('done_at', { ascending: false }).limit(300))]);
      const ts = isBoss() ? null : new Map((await q(sb.rpc('task_shops'))).map(r => [r.task_id, r]));
      D.tasks = [...open, ...rest]; if (ts) D.tshops = ts; HAS.task = true;
    } catch (e) { if (!noTbl(e)) throw e; console.warn('tasks', e); D.tasks = []; D.tshops = new Map(); HAS.task = false; }
  },
  // the archive's history (office): the last line of each shop and staff member, and the list for Nazorat
  alog: async () => {
    if (!isBoss()) { D.alog = []; M.alog = new Map(); return; }
    try { D.alog = await q(sb.from('archive_log').select('*').order('at', { ascending: false }).limit(2000)); HAS.alog = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('alog', e); D.alog = []; HAS.alog = false; }
    M.alog = new Map(); for (const r of D.alog) if (!M.alog.has(r.obj_id)) M.alog.set(r.obj_id, r);
  },
  // the month's results of agents and drivers (the office: everyone; others: their own)
  // (a list of one month: when another month's did not come, the old month's figures are not left under its name; a slow
  // answer for a month already left is dropped)
  kpi: async () => {
    if (!S.role) return; const m = S.month;
    try { const l = await q(sb.rpc('kpi_report', { m })); if (m !== S.month) return; D.kpi = l; MO.kpi = m; HAS.kpi = isBoss() || S.role === 'supervisor'; }
    catch (e) { const no = noTbl(e); if (no || MO.kpi !== m) D.kpi = []; if (!no) throw e; HAS.kpi = false; }
  },
  // salary: the owner everyone's with the rules and the month's bonuses; others their own month
  sal: async () => {
    const m = S.month, own = S.role === 'rahbar';
    try {
      const [l, ru, ad] = await Promise.all([q(sb.rpc('salary_report', { m })), ...(own ? [q(sb.from('salary_rules').select('*').order('month', { ascending: false })), q(sb.from('salary_adj').select('*').eq('month', m).order('created_at'))] : [])]);
      if (m !== S.month) return;
      D.sal = l; if (own) { D.srules = ru; D.sadj = ad; } MO.sal = m; HAS.sal = own;
    } catch (e) {
      const no = noTbl(e); if (no || MO.sal !== m) { D.sal = []; D.sadj = []; }   // the rules are of every month: they stay
      if (!no) throw e; D.srules = []; MO.sal = m; HAS.sal = false;
    }
  },
  visits: async () => { D.visits = await all(() => sb.from('visits').select('*').eq('date', S.f.v.date).order('at', { ascending: false }).order('id')); },
});
typing({
  '#t_cq': t => { // a task's shop: pick from the shops whose name or address match
    const s = t.value.trim().toLowerCase(), sel = $('#t_c'), cur = sel.value;
    const l = s.length < 2 ? [] : D.clients.filter(c => c.active !== false && `${c.name} ${c.address || ''} ${c.phone || ''}`.toLowerCase().includes(s)).slice(0, 40);
    const keep = cur && !l.some(c => c.id === cur) && M.clients.get(cur) ? [M.clients.get(cur)] : [];
    sel.innerHTML = opts([...keep, ...l].map(c => [c.id, `${c.name}${cAddr(c) ? ' · ' + cAddr(c) : ''}`]), cur, l.length && !cur ? `Topildi: ${l.length} ta — tanlang` : "Do'konsiz");
  },
});
changing({
  '#v_date': async t => { if (t.value) { S.f.v.date = t.value; await load('visits', 'locs'); render(); } },
  '#v_st': t => { S.f.v.st = t.value; render(); },
  '#t_fst, #t_fwho': t => { S.f.t[t.id.slice(3)] = t.value; render(); },
  '#s_role': t => { const f = $('#s_svf'); if (f) f.hidden = t.value !== 'agent'; },
});
moneyFields('#spy_a, #sa_a');

export { archLine };
