import { $, $$, esc, fm, fmi, num, sum, ymd, today, addDays, dFull, tm, dayRange, opts, monthName, shiftMonth, monthSel, dim, weekIx, WW, rate, S, D, NOREP, M, VIEWS, buttons, writes, loaders } from './base.js';
import { sb, sbox, isBoss, sName, q, write, toast, openSheet, closeSheet, shHead, busy, debtOf, staffBy, isClosed, closedNote, NET, newer, MO, saved, ready, render } from './core.js';
import { newAlert } from './clients.js';
import { ACTIVE } from './orders.js';
import { onHand, issAlert } from './cash.js';
import { lowStock } from './stock.js';
import { pc1, nmList, xulBox } from './reports.js';
import { watchAlert } from './settings.js';

/* ---------- dashboard and plan ---------- */
const bepOf = () => +(D.plan?.bep ?? D.prevPlan?.bep ?? 50000000);
const planSum = pl => pl ? sum(D.products, p => (+pl.items?.[p.id] || 0) * +p.price) : 0;
const pctTxt = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
// days of the month gone by: all of a past month, none of a future one
const elapsed = m => { const c = today().slice(0, 7); return m === c ? +today().slice(8, 10) : m < c ? dim(m) : 0; };
const bar = (r, cls, m) => `<div class="bar"><i class="${cls}" style="width:${Math.min(100, Math.max(0, r * 100))}%"></i>${m === today().slice(0, 7) ? `<em style="left:${elapsed(m) / dim(m) * 100}%" title="Oyning o'tgan qismi"></em>` : ''}</div>`;
function dailyBars(F, m, perDay = 0) {
  const days = dim(m), bd = Array.from({ length: days }, (x, i) => ({ d: i + 1, v: +F.days[i + 1] || 0, we: new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, i + 1).getDay() === 0 }));
  const mx = Math.max(1, perDay * 1.15, ...bd.map(x => x.v)), on = bd.filter(x => x.v > 0).length;
  return `<p class="sub">${on ? `O'rtacha kuniga ${fm(F.sales / on)} so'm (savdo bo'lgan ${on} kun)` : "Bu oyda hali savdo yo'q"}</p>
    <div class="cols" role="img" aria-label="Kunlik savdo ustunlari">${bd.map((x, i) => `<div class="col${x.we ? ' we' : ''}${i === 0 || (i + 1) % 5 === 0 ? ' lb' : ''}" title="${x.d}-kun: ${fm(x.v)} so'm"><i style="height:${x.v / mx * 100}%"></i><span>${x.d}</span></div>`).join('')}${perDay ? `<div class="pline" style="bottom:${perDay / mx * 100}%"><b>Kunlik reja ${fm(perDay)}</b></div>` : ''}</div>
    <div class="legend"><span>Och rangli ustun: yakshanba</span><span>Faqat yetkazilgan buyurtmalar</span></div>`;
}
const weekSums = F => { const w = [0, 0, 0, 0], k = [0, 0, 0, 0];
  for (const [d, v] of Object.entries(F.days)) w[weekIx(+d)] += +v || 0;
  for (const [d, v] of Object.entries(F.paydays || {})) k[weekIx(+d)] += sum(Object.values(v), x => x);
  return { w, k }; };

// the month in a few words: the plan, who is behind, the shops' debts, shops that stopped buying
function panIns(F, m, ps, inc, ags, dsum) {
  const L = [], cur = m === today().slice(0, 7), days = dim(m), el = elapsed(m);
  if (ps && el) {
    const need = cur ? el / days : 1, done = F.sales / ps, [rc] = rate(done, m); // the same rule as the plan bar
    L.push([rc, cur
      ? `Reja ${pc1(done)} bajarildi, oyning ${pc1(need)} qismi o'tdi: ${rc === 'ok' ? "reja bo'yicha ketyapmiz" : `orqadamiz — rejaga yetish uchun qolgan kunlarda kuniga ${fm((ps - F.sales) / Math.max(1, days - el + 1))} so'm sotish kerak`}.`
      : `Reja ${pc1(done)} bajarildi.`]);
    const back = ags.filter(r => r.pl > 0 && rate(r.s / r.pl, m)[0] !== 'ok').sort((a, b) => a.s / a.pl - b.s / b.pl);
    if (back.length) L.push(['warn', `Rejadan orqada: ${nmList(back.map(r => `${r.a.name} (${pctTxt(r.s, r.pl)})`))}.`]);
  }
  if (F.sales > 0.5) { const d = F.sales - (+F.ret || 0) - inc; L.push(d > F.sales * 0.1 ? ['warn', `Bu oy sof savdo (qaytarishlar ayirilgan) pul tushumidan ${fm(d)} so'm ko'p: do'konlar qarzi o'smoqda.`] : d < -0.5 ? ['ok', `Pul tushumi sof savdodan ${fm(-d)} so'm ko'p: eski qarzlar yig'ilmoqda.`] : ['', 'Sof savdo va pul tushumi deyarli teng.']); }
  if (D.aging.size) { const o = sum([...D.aging.values()], r => +r.older); if (o > 0.5) L.push(['bad', `60 kundan eski qarz: ${fm(o)} so'm (jami qarz ${fm(dsum)}) — «Hisobotlar → Qarzlar yoshi».`]); }
  // as «Uxlab qolgan do'konlar» counts them: those that stopped ordering, and apart those that never ordered in the app
  const lim = addDays(today(), -30), act = D.clients.filter(c => c.active !== false && !c.merged_into), sl = act.filter(c => D.lastOrd.get(c.id) && D.lastOrd.get(c.id) < lim).length, nv = act.filter(c => !D.lastOrd.get(c.id)).length;
  if (sl) L.push(['warn', `${sl} ta do'kon ilgari buyurtma bergan, lekin 30 kundan beri bermagan — «Hisobotlar → Uxlab qolgan do'konlar».`]);
  if (nv) L.push(['', `${nv} ta do'kon ilovada hali birorta ham buyurtma bermagan.`]);
  return L;
}
VIEWS.panel = {
  need: { rahbar: 'orders debts stock rep aging plan cash iss watch', office: 'orders debts stock rep aging plan cash iss' },
  html() {
    const m = S.month, F = D.rep, cur = m === today().slice(0, 7), days = dim(m), el = elapsed(m), owner = S.role === 'rahbar';
    const pl = D.plan, ps = planSum(pl), pct = ps ? F.sales / ps : 0, fc = cur && el ? F.sales / el * days : 0;
    const inc = F.pay.cash + F.pay.transfer + F.pay.click, gr = +F.gross || 0, exp = +F.exp || 0, bep = bepOf(), loss = (+F.woff || 0) + (+F.cnt || 0);
    const debtors = D.clients.filter(c => debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id)), dsum = sum(debtors, c => debtOf(c.id));
    const pend = D.orders.filter(o => ACTIVE.includes(o.status)), t0 = new Date(dayRange(today())[0]);
    const { w, k } = weekSums(F);
    // an agent's sales count net of the returns from its shops (what was taken back is not sold)
    // an agent switched off this month who still sold is listed too, so the rows add up to the month's sales
    const ags = [...staffBy('agent'), ...D.staff.filter(s => !(s.role === 'agent' && s.active) && (F.ag[s.id] || +F.ret_ag?.[s.id]))].map(a => { const g = F.ag[a.id] || { n: 0, s: 0, akb: 0 }, rt = +F.ret_ag?.[a.id] || 0; return { a, ...g, rt, s: g.s - rt, pl: +pl?.agents?.[a.id] || 0 }; }).sort((x, y) => y.s - x.s), na = F.ag['-'];
    return `<div class="vh"><h1>Panel</h1>${monthSel(true)}<button class="btn" data-a="xlsx">Excel'ga yuklab olish</button></div>${closedNote(m)}${watchAlert()}${newAlert()}${issAlert()}${lowStock()}
      <section class="kpis">
      <div class="kpi"><span>Savdo · ${monthName(m)}</span><b class="acc">${fm(F.sales)}</b><small>${ps ? `Reja ${fm(ps)} · <b>${pctTxt(F.sales, ps)}</b>` : 'Reja kiritilmagan'}${fc ? ` · prognoz ${fm(fc)}` : ''}${+F.ret ? `<br><a href="#qaytarish">Qaytarildi ${fm(F.ret)} (${F.retn} ta)</a> · sof savdo ${fm(F.sales - F.ret)}` : ''}</small>${ps ? bar(pct, rate(pct, m)[0], m) : ''}</div>
      <div class="kpi"><span>Pul tushumi</span><b>${fm(inc)}</b><small>Naqd ${fm(F.pay.cash)} · O'tkazma ${fm(F.pay.transfer)} · Click ${fm(F.pay.click)}</small></div>
      <div class="kpi"><span>Mijozlar qarzi (jami)</span><b class="${dsum > 0.5 ? 'red' : ''}">${fm(dsum)}</b><small>${debtors.length} ta qarzdor do'kon</small></div>
      ${owner ? `<div class="kpi"><span>Yalpi foyda</span><b>${fm(gr)}</b><small>${gr >= bep ? `<span class="grn">BEP yutildi, ortiqcha ${fm(gr - bep)}</span>` : `BEP ${fm(bep)} uchun yana ${fm(bep - gr)}`}${exp || loss ? ` · xarajat ${fm(exp)}${loss ? ` · mol yo'qotish ${fm(loss)}` : ''} · sof foyda ${fm(gr - exp - loss)}` : ''}</small>${bar(bep ? gr / bep : 0, gr >= bep ? 'ok' : 'warn')}</div>`
        : `<div class="kpi"><span>Jarayondagi buyurtmalar</span><b>${pend.length}</b><small>${fm(sum(pend, o => o.total))} so'm</small></div>`}
      </section>${xulBox(panIns(F, m, ps, inc, ags, dsum))}
      <div class="grid2"><section class="sec"><h2>Kunlik savdo</h2>${dailyBars(F, m, ps / days)}</section>
      <section class="sec"><h2>Haftalar kesimida</h2><p class="sub">1-hafta: 1–7, 2: 8–14, 3: 15–21, 4: 22–${days}</p>
      <table class="stack"><thead><tr><th>Hafta</th><th class="n">Reja</th><th class="n">Savdo</th><th class="n">Tushum</th><th class="n">Savdo − tushum</th></tr></thead><tbody>
      ${WW.map((x, i) => `<tr><td>${i + 1}-hafta</td><td class="n">${fm(ps * x)}</td><td class="n">${fm(w[i])}</td><td class="n">${fm(k[i])}</td><td class="n ${w[i] - k[i] > 0.5 ? 'red' : 'grn'}">${fm(w[i] - k[i])}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${fm(ps)}</td><td class="n">${fm(F.sales)}</td><td class="n">${fm(inc)}</td><td class="n">${fm(F.sales - inc)}</td></tr></tfoot></table></section></div>
      <section class="sec"><h2>Mahsulotlar: reja va fakt</h2><p class="sub">${cur ? `Oyning ${Math.round(el / days * 100)}% qismi o'tdi, chiziq shu joyni ko'rsatadi` : el ? "Oy yakuni bo'yicha" : 'Oy hali boshlanmagan'}</p>
      ${D.products.map(p => { const q = F.prod[p.id]?.q || 0, pq = +pl?.items?.[p.id] || 0; if (!q && !pq) return ''; const r = pq ? q / pq : 0, [c, t] = pq ? rate(r, m) : ['warn', 'Rejasiz'];
        return `<div class="prow"><div class="nm">${esc(p.name)}<small>${fm(q)} / ${fm(pq)} ${esc(p.unit || '')}</small></div>${bar(r, c, pq ? m : '')}<div><b>${pq ? pctTxt(q, pq) : ''}</b> <span class="bdg ${c}">${t}</span></div></div>`; }).join('') || '<p class="empty">Ma\'lumot yo\'q</p>'}</section>
      <div class="grid2"><section class="sec"><h2>Agentlar</h2><p class="sub">AKB: shu oyda xarid qilgan do'konlar soni</p>
      ${ags.length ? `<table class="stack"><thead><tr><th>Agent</th><th class="n">Buyurtma</th><th class="n">AKB</th><th class="n">Sof savdo</th><th class="n">Reja</th></tr></thead><tbody>
      ${ags.map(r => `<tr><td>${esc(r.a.name)}</td><td class="n">${r.n}</td><td class="n">${r.akb}</td><td class="n">${fm(r.s)}${r.rt ? `<br><small class="mut">qaytarildi ${fm(r.rt)}</small>` : ''}</td><td class="n">${r.pl ? `${pctTxt(r.s, r.pl)} <small>${fm(r.pl)}</small>` : '—'}</td></tr>`).join('')}
      ${na?.n ? `<tr><td class="mut">Agentsiz (ofis)</td><td class="n">${na.n}</td><td class="n">${na.akb}</td><td class="n">${fm(na.s - (+F.ret_ag?.['-'] || 0))}</td><td class="n">—</td></tr>` : ''}</tbody></table>` : '<p class="empty">Agentlar qo\'shilmagan</p>'}</section>
      <section class="sec"><h2>Bugungi yetkazish</h2><p class="sub">${dFull(today())} · qo'lidagi naqd: hali kassaga topshirilmagan pul</p>
      ${staffBy('driver').length ? `<table class="stack"><thead><tr><th>Dostavshik</th><th class="n">Kutilmoqda</th><th class="n">Yo'lda</th><th class="n">Yetkazildi</th><th class="n">Qo'lidagi naqd</th></tr></thead><tbody>
      ${staffBy('driver').map(d => { const mine = D.orders.filter(o => o.driver_id === d.id); return `<tr><td>${esc(d.name)}</td><td class="n">${mine.filter(o => o.status === 'confirmed').length}</td><td class="n">${mine.filter(o => o.status === 'onway').length}</td><td class="n">${mine.filter(o => o.status === 'delivered' && new Date(o.delivered_at) >= t0).length}</td><td class="n"><b>${fm(onHand(d.id))}</b></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">Dostavshiklar qo\'shilmagan</p>'}
      <p style="margin-top:14px"><a href="#buyurtma">Jarayonda: ${pend.filter(o => o.status === 'new').length} yangi, ${pend.filter(o => o.status === 'confirmed').length} tasdiqlangan, ${pend.filter(o => o.status === 'onway').length} yo'lda</a></p></section></div>
      <section class="sec"><h2>Eng katta qarzdorlar</h2>${debtors.length ? `<table class="stack"><thead><tr><th>Do'kon</th><th>Tuman</th><th>Agent</th><th>Oxirgi buyurtma</th><th class="n">Qarz</th></tr></thead><tbody>
      ${debtors.slice(0, 10).map(c => `<tr class="click" data-a="cEdit" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b></td><td>${esc(c.district || '')}</td><td>${c.agent_id ? esc(sName(c.agent_id)) : '—'}</td><td>${dFull(D.lastOrd.get(c.id) || '')}</td><td class="n red"><b>${fm(debtOf(c.id))}</b></td></tr>`).join('')}</tbody></table>
      <p><a href="#kassa">Barcha qarzdorlar: Kassa</a></p>` : '<p class="empty">Qarzdor do\'kon yo\'q</p>'}</section>`;
  },
};

VIEWS.natija = {
  need: 'rep kpi plan debts aging',
  html() {
    const me = S.me.id, m = S.month, F = D.rep, g0 = F.ag[me] || { n: 0, s: 0, akb: 0 }, pl = D.target;
    const g = { ...g0, s: g0.s - (+F.ret_ag?.[me] || 0) }; // sales net of returns, as the plan counts them
    const myc = D.clients.filter(c => c.agent_id === me && c.active !== false), nw = D.kpi?.find(r => r.staff_id === me)?.new_shops ?? D.clients.filter(c => c.created_by === me && !c.merged_into && c.created_at && ymd(new Date(c.created_at)).startsWith(m)).length; // as the KPI counts them
    const debtors = D.clients.filter(c => c.agent_id === me && debtOf(c.id) > 0.5).sort((a, b) => debtOf(b.id) - debtOf(a.id)); // a shop switched off still owes
    return `<div class="vh"><h1>Natijam</h1>${monthSel()}</div>
      <section class="kpis"><div class="kpi"><span>Savdom · ${monthName(m)}</span><b class="acc">${fm(g.s)}</b><small>${pl ? `Reja ${fm(pl)} · <b>${pctTxt(g.s, pl)}</b>` : 'Reja belgilanmagan'}</small>${pl ? bar(g.s / pl, rate(g.s / pl, m)[0], m) : ''}</div>
      <div class="kpi"><span>Yetkazilgan buyurtmalar</span><b>${g.n}</b><small>O'rtacha ${fm(g.n ? g0.s / g.n : 0)} so'm${+F.ret ? ` · qaytarildi ${fm(F.ret)}, savdomdan ayirildi` : ''}</small></div>
      <div class="kpi"><span>AKB (xarid qilgan do'konlar)</span><b>${g.akb} / ${myc.length}</b><small>Shu oyda siz qo'shgan do'konlar: ${nw}</small></div>
      <div class="kpi"><span>Do'konlarim qarzi</span><b class="${debtors.length ? 'red' : ''}">${fm(sum(debtors, c => debtOf(c.id)))}</b><small>${debtors.length} ta qarzdor</small></div></section>
      <section class="sec"><h2>Kunlik savdom</h2>${dailyBars(F, m, pl / dim(m))}</section>
      <section class="sec"><h2>Mahsulotlar bo'yicha</h2>${D.products.map(p => { const q = F.ap[me]?.[p.id] || 0; return q ? `<div class="prow" style="grid-template-columns:1fr auto"><div class="nm">${esc(p.name)}</div><b>${fm(q)} ${esc(p.unit || '')}</b></div>` : ''; }).join('') || '<p class="empty">Bu oyda yetkazilgan savdo yo\'q</p>'}</section>
      ${debtors.length ? `<section class="sec"><h2>Qarzdor do'konlarim</h2><table class="stack"><thead><tr><th>Do'kon</th><th>Oxirgi buyurtma</th>${D.aging.size ? '<th>Eng eski qarz</th>' : ''}<th class="n">Qarz</th></tr></thead><tbody>
      ${debtors.map(c => { const g = D.aging.get(c.id), days = g?.oldest ? Math.round((new Date(today()) - new Date(g.oldest)) / 864e5) : null;
        return `<tr class="click" data-a="cEdit" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b><br><small>${esc(c.phone || '')}</small></td><td>${dFull(D.lastOrd.get(c.id) || '')}</td>${D.aging.size ? `<td class="${days > 30 || (g && !g.oldest) ? 'red' : ''}">${g ? (g.oldest ? `${days} kun oldin` : 'ilovadan oldingi') : ''}</td>` : ''}<td class="n red">${fm(debtOf(c.id))}</td></tr>`; }).join('')}</tbody></table></section>` : ''}`;
  },
};

VIEWS.reja = {
  need: 'plan rep costs',
  html() {
    const m = S.month, pl = D.plan, F = D.rep, owner = S.role === 'rahbar';
    const head = `<div class="vh"><h1>Sotuv rejasi</h1>${monthSel(true)}${isClosed(m) ? '' : `<button class="btn pri" data-a="plEdit">${pl ? 'Rejani tahrirlash' : 'Reja tuzish'}</button>`}</div>${closedNote(m)}`;
    if (!pl) return `${head}<p class="empty">${monthName(m)} uchun reja kiritilmagan.${D.prevPlan ? ` Oxirgi reja: ${monthName(D.prevPlan.month)}. «Reja tuzish» oynasida undan nusxa olish yoki o'tgan oy faktidan hisoblash mumkin.` : ''}</p>`;
    const rows = D.products.map(p => { const q = +pl.items?.[p.id] || 0, f = F.prod[p.id] || { q: 0, s: 0 }; return { p, q, ps: q * +p.price, pg: q * (+p.price - (D.costs.get(p.id) || 0)), fq: +f.q, fs: +f.s }; }).filter(r => r.q || r.fq);
    const T = k => sum(rows, r => r[k]), bep = bepOf(), pg = T('pg'), { w } = weekSums(F), ag = staffBy('agent').filter(a => pl.agents?.[a.id] || F.ag[a.id]);
    return `${head}${pl.note ? `<p class="mut">${esc(pl.note)}</p>` : ''}
      <section class="kpis"><div class="kpi"><span>Reja, so'm</span><b>${fm(T('ps'))}</b><small>${fm(T('q'))} birlik</small></div>
      <div class="kpi"><span>Fakt, so'm</span><b class="acc">${fm(T('fs'))}</b><small>${T('ps') ? pctTxt(T('fs'), T('ps')) + ' bajarildi' : ''}</small>${T('ps') ? bar(T('fs') / T('ps'), rate(T('fs') / T('ps'), m)[0], m) : ''}</div>
      ${owner ? `<div class="kpi"><span>Rejadagi yalpi foyda</span><b>${fm(pg)}</b><small>${pg >= bep ? `<span class="grn">BEP (${fm(bep)}) yutiladi, +${fm(pg - bep)}</span>` : `<span class="red">BEP ${fm(bep)} ga ${fm(bep - pg)} yetmaydi</span>`}</small></div>` : ''}</section>
      <table class="stack"><thead><tr><th>Mahsulot</th><th class="n">Narx</th><th class="n">Reja</th><th class="n">Reja, so'm</th><th class="n">Fakt</th><th class="n">Fakt, so'm</th><th class="n">%</th><th>Holat</th></tr></thead><tbody>
      ${rows.map(r => { const x = r.q ? r.fq / r.q : 0, [c, t] = r.q ? rate(x, m) : ['warn', 'Rejasiz']; return `<tr><td><b>${esc(r.p.name)}</b></td><td class="n">${fm(r.p.price)}</td><td class="n">${fm(r.q)}</td><td class="n">${fm(r.ps)}</td><td class="n">${fm(r.fq)}</td><td class="n">${fm(r.fs)}</td><td class="n">${r.q ? pctTxt(r.fq, r.q) : '—'}</td><td><span class="bdg ${c}">${t}</span></td></tr>`; }).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td></td><td class="n">${fm(T('q'))}</td><td class="n">${fm(T('ps'))}</td><td class="n">${fm(T('fq'))}</td><td class="n">${fm(T('fs'))}</td><td class="n">${T('ps') ? pctTxt(T('fs'), T('ps')) : ''}</td><td></td></tr></tfoot></table>
      <div class="grid2" style="margin-top:30px"><section class="sec"><h2>Haftalik taqsimot</h2><p class="sub">Reja haftalarga 22% · 27% · 30% · 21% ulushda bo'linadi</p>
      <table class="stack"><thead><tr><th>Hafta</th><th class="n">Reja, so'm</th><th class="n">Fakt, so'm</th><th class="n">%</th></tr></thead><tbody>
      ${WW.map((x, i) => `<tr><td>${i + 1}-hafta</td><td class="n">${fm(T('ps') * x)}</td><td class="n">${fm(w[i])}</td><td class="n">${pctTxt(w[i], T('ps') * x)}</td></tr>`).join('')}</tbody></table></section>
      ${ag.length ? `<section class="sec"><h2>Agentlar rejasi</h2><table class="stack"><thead><tr><th>Agent</th><th class="n">Reja</th><th class="n">Sof savdo</th><th class="n">%</th></tr></thead><tbody>
      ${ag.map(a => { const f = (F.ag[a.id]?.s || 0) - (+F.ret_ag?.[a.id] || 0), p = +pl.agents?.[a.id] || 0; return `<tr><td>${esc(a.name)}</td><td class="n">${p ? fm(p) : '—'}</td><td class="n">${fm(f)}</td><td class="n">${pctTxt(f, p)}</td></tr>`; }).join('')}</tbody></table></section>` : ''}</div>
      <p class="mut" style="font-size:13px">Fakt: shu oyda yetkazilgan buyurtmalar. Agentlarda — qaytarishlar ayirilgan sof savdo (Panel, KPI va ish haqidagidek).${pl.updated_by ? ` Reja oxirgi marta ${tm(pl.updated_at)} da o'zgartirildi: ${esc(sName(pl.updated_by))}.` : ''}</p>`;
  },
};
function planSheet() {
  if (!ready(planSheet, ['plan'])) return;   // the plan is saved whole: an old one would take back what was written
  const m = S.month, p = D.plan || { items: {}, agents: {}, note: '' }, owner = S.role === 'rahbar';
  const bases = Array.from({ length: 12 }, (x, i) => shiftMonth(m, -1 - i));
  openSheet(`${shHead('Reja · ' + monthName(m))}<div class="sh-b">
    <div class="note"><b>Tez hisoblash:</b> tanlangan oy faktiga o'sish foizini qo'shib, mahsulot va agent rejalarini to'ldiradi.
      <div class="row2" style="margin-top:8px"><label class="fld"><span>Asos oy</span><select id="pl_base">${opts(bases.map(x => [x, monthName(x)]), bases[0])}</select></label><label class="fld"><span>O'sish, %</span><input id="pl_g" inputmode="decimal" value="10"></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" type="button" data-a="plCalc">Faktdan hisoblash</button><button class="btn sm" type="button" data-a="plCopy">Asos oy rejasidan nusxa</button></div></div>
    ${owner ? `<label class="fld"><span>BEP: oylik yalpi foyda maqsadi (doimiy xarajatlar), so'm</span><input id="pl_bep" inputmode="numeric" value="${fmi(p.bep ?? bepOf())}"></label>` : ''}
    <div class="fld"><span>Mahsulotlar rejasi (soni)</span><div class="items">${D.products.filter(x => x.active || p.items?.[x.id]).map(x => `<div class="it np" data-p="${esc(x.id)}"><div class="it-n"><b>${esc(x.name)}</b><small>${fm(x.price)} so'm / ${esc(x.unit || 'dona')}</small></div><input class="q" inputmode="numeric" aria-label="${esc(x.name)} rejasi" value="${p.items?.[x.id] || ''}" placeholder="0" style="text-align:right"></div>`).join('')}</div></div>
    ${staffBy('agent').length ? `<div class="fld"><span>Agentlar rejasi, so'm <button class="btn sm" type="button" data-a="plSplit" style="margin-left:8px">Jami rejani teng bo'lish</button></span><div class="items">${staffBy('agent').map(a => `<div class="it np" data-ag="${esc(a.id)}"><div class="it-n"><b>${esc(a.name)}</b></div><input class="aq" inputmode="numeric" aria-label="${esc(a.name)} rejasi" value="${p.agents?.[a.id] ? fmi(p.agents[a.id]) : ''}" placeholder="0" style="text-align:right"></div>`).join('')}</div></div>` : ''}
    <label class="fld"><span>Izoh</span><input id="pl_note" value="${esc(p.note || '')}"></label></div>
    <div class="sh-f"><span class="tot">Jami reja: <b id="pl_tot">0</b> so'm</span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="plSave">Saqlash</button></div>`);
  S.was = D.plan || null;   // with its version: changed meanwhile by another person, it is not written over
  planTot();
}
function planTot() {
  let t = 0; for (const r of $$('.it[data-p]', sbox)) { const qv = num($('.q', r).value); r.classList.toggle('has', qv > 0); t += qv * (+M.products.get(r.dataset.p)?.price || 0); }
  const el = $('#pl_tot'); if (el) el.textContent = fm(t); return t;
}
async function planCalc(btn) {
  const b = $('#pl_base').value, g = num($('#pl_g').value) / 100;
  await busy(btn, async () => {
    const F = { ...NOREP, ...(await q(sb.rpc('month_report', { m: b }))) };
    if (!F.n) return toast(`${monthName(b)} oyida yetkazilgan savdo yo'q`, 1);
    for (const r of $$('.it[data-p]', sbox)) { const v = F.prod[r.dataset.p]?.q || 0; $('.q', r).value = v ? Math.ceil(v * (1 + g)) : ''; }
    for (const r of $$('.it[data-ag]', sbox)) { const v = F.ag[r.dataset.ag]?.s || 0; $('.aq', r).value = v ? fmi(Math.round(v * (1 + g) / 1000) * 1000) : ''; }
    planTot(); toast(`${monthName(b)} faktiga +${Math.round(g * 100)}% qo'shildi`);
  });
}
async function planCopy(btn) {
  const b = $('#pl_base').value;
  await busy(btn, async () => {
    const p = await q(sb.from('plans').select('*').eq('month', b).maybeSingle());
    if (!p) return toast(`${monthName(b)} uchun reja yo'q`, 1);
    for (const r of $$('.it[data-p]', sbox)) $('.q', r).value = p.items?.[r.dataset.p] || '';
    for (const r of $$('.it[data-ag]', sbox)) { const v = p.agents?.[r.dataset.ag]; $('.aq', r).value = v ? fmi(v) : ''; }
    if (p.bep != null && $('#pl_bep')) $('#pl_bep').value = fmi(p.bep);
    planTot(); toast(`${monthName(b)} rejasidan nusxa olindi`);
  });
}
async function planSave(btn) {
  const items = {}, agents = {};
  for (const r of $$('.it[data-p]', sbox)) { const v = num($('.q', r).value); if (v < 0) return toast("Reja manfiy bo'lishi mumkin emas", 1); if (v) items[r.dataset.p] = v; }
  for (const r of $$('.it[data-ag]', sbox)) { const v = num($('.aq', r).value); if (v < 0) return toast("Reja manfiy bo'lishi mumkin emas", 1); if (v) agents[r.dataset.ag] = v; }
  if (!Object.keys(items).length) return toast('Kamida bitta mahsulot rejasini kiriting', 1);
  const row = { items, agents, note: $('#pl_note').value.trim() || null };
  if ($('#pl_bep')) row.bep = num($('#pl_bep').value); // only the owner sets the break-even target
  await busy(btn, () => write('plan', { id: S.month, p: row, old: S.was }, async () => { closeSheet(); toast(`${monthName(S.month)} rejasi saqlandi`); await saved('plan'); render(); }));
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const plL = (o, nm) => { const l = Object.entries(o || {}).filter(x => +x[1]).map(([k, v]) => [k, +v]).sort((a, b) => a[0] < b[0] ? -1 : 1); return [l, `${l.length} ta ${nm}, jami ${fm(sum(l, x => x[1]))}`]; };
writes({
  // a plan of a month is one, and is saved whole: over the one this person saw, never over another's
  plan: { step: 1, make: 1, on: 1, t: 'Oylik reja', tbl: 'plans', key: 'month', lists: ['plan'], cond: ['updated_at'], row: w => ({ month: w.id, ...w.p }), txt: x => monthName(x.month), of: id => monthName(id),
    see: x => ({ Mahsulotlar: plL(x.items, 'mahsulot'), Agentlar: plL(x.agents, 'agent'), BEP: 'bep' in x ? [+x.bep || 0, fm(+x.bep || 0)] : undefined, Izoh: x.note || '' }), open: () => planSheet() },
});
buttons({
  // plan
  plEdit: () => planSheet(),
  plCalc: (id, b) => planCalc(b),
  plCopy: (id, b) => planCopy(b),
  plSave: (id, b) => planSave(b),
  plSplit() { const rows = $$('.it[data-ag]', sbox), t = planTot(); if (!t) return toast('Avval mahsulotlar rejasini kiriting', 1); for (const r of rows) $('.aq', r).value = fmi(Math.round(t / rows.length / 1000) * 1000); },
});
loaders({
  plan: async () => {
    if (isBoss()) {
      const n = NET.n, m = S.month, [p, was] = await Promise.all([q(sb.from('plans').select('*').eq('month', m).maybeSingle()),
        q(sb.from('plans').select('*').lt('month', m).order('month', { ascending: false }).limit(1).maybeSingle())]);
      if (m !== S.month || !newer('plan', n)) return; D.plan = p; D.prevPlan = was; MO.plan = m;
    } else if (S.role === 'agent') D.target = +(await q(sb.rpc('my_target', { m: S.month }))) || 0;
  },
});

export { planSum, planTot };
