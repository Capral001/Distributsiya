import { $, $$, esc, fmi, amt, sum, dFull, today, tkDay, addDays, RL, monthName, monthSel, S, D, HAS, M, VIEWS, buttons, writes, loaders, typing, moneyFields } from './base.js';
import { sb, sbox, isRahbar, sName, noTbl, q, write, wSum, wWho, wSome, newId, wMine, toast, ask, openSheet, closeSheet, afresh, shHead, busy, isClosed, closedNote, untold, dayFld, dayOk, MO, saved, ready, render } from './core.js';
import { delBtn, defBox, boxOpts, seeE, sumW, dfSum, boxAsk, fixW, issWhere, oyBox, oySays, oyAsk, oyOff } from './cash.js';
import { cent } from './stock.js';
import { staffSheet } from './staff.js';

/* ---------- salary (the owner) ----------
   A month as the base counts it (0040): what is earned (all) − what is taken (held) = what he gets (total); what he owed before + the fines and the deductions written by hand − what the
   owner has let go − what is taken = what he owes on (debt). A fine is put in «Farqlar» and is taken by itself; it is never typed here again.
   A month before that update (settings.fines_from), a base without it, and one that was taken back to before it: nothing is taken and nothing is owed, a minus is one of the bonuses */
const oyM = m => !!HAS.oy && m >= D.settings.fines_from, PAYF = ['base', 'by_pct', 'by_orders', 'bonus', 'adj', 'total', 'paid', 'held', 'debt', 'fine', 'kech', 'was_debt', 'sales', 'n', 'pct', 'per_order', 'days', 'mdays'];
function payOf(r) {
  const x = Object.fromEntries(PAYF.map(k => [k, +r?.[k] || 0])); x.all = cent(x.total + x.held); x.plus = cent(x.all - x.base - x.by_pct - x.by_orders - x.bonus); x.hand = cent(x.plus - x.adj);
  x.rest = cent(x.total - x.paid); x.due = cent(x.held + x.debt); return x;   // due: all that is to be taken, now and later: so much may be let go
}
const paySid = sid => payOf(D.sal.find(r => r.staff_id === sid)), pctK = v => String(+v).replace('.', ',');
// how a month will look: so much of what is owed let go, so much more paid. The same arithmetic as in the base (salary_all), and only for the words before the button is pressed
function payIf(x, { off = 0, pay = 0 } = {}) {
  const due = cent(x.due - off), held = Math.min(due, x.days ? Math.max(cent(x.all - x.paid - pay), 0) : 0); return { held, debt: cent(due - held), total: cent(x.all - held), rest: cent(x.all - held - x.paid - pay) };
}
const ruleOf = (sid, m = S.month) => D.srules.find(r => r.staff_id === sid && r.month <= m) || null; // D.srules is newest first
const daysT = x => x.mdays && x.days < x.mdays ? `${x.days} / ${x.mdays} kun` : '', bitsK = l => l.filter(b => b && b[1]).map(b => b[0]).join(' · ');
// what it is made of, in one small line
const plusT = x => bitsK([[`oklad ${dfSum(x.base)}${daysT(x) && x.days ? ` (${daysT(x)})` : ''}`, x.base], [`savdodan ${pctK(x.pct)}% ${dfSum(x.by_pct)}`, x.by_pct], [`${x.n} ta buyurtmadan ${dfSum(x.by_orders)}`, x.by_orders], [`reja bonusi ${dfSum(x.bonus)}`, x.bonus],
  [`${x.plus > 0 ? 'bonus' : 'jarima'} ${dfSum(x.plus)}`, x.plus], ["bu oy ish kuni yo'q", x.mdays && !x.days]]);
const minusT = x => bitsK([[`oldingi qarz ${dfSum(x.was_debt)}`, x.was_debt > 0], [`oldin ortiqcha ushlangani ${dfSum(x.was_debt)}`, x.was_debt < 0], [`jarima ${dfSum(x.fine)}`, x.fine], [`qo'lda ${dfSum(x.hand)}`, x.hand], [`kechilgani ${dfSum(-x.kech)}`, x.kech]]);
const small = t => t ? `<br><small class="mut">${esc(t)}</small>` : '';
const finesOf = sid => D.sfine.filter(x => x.fine_staff === sid), fineT = x => `${dFull(x.date)} · ${issWhere(x)}`;
VIEWS.ishhaqi = {
  need: 'sal', anew: () => untold(['sal']).join(' '),   // (what another phone let go, and the days of work it wrote: nobody tells of them)
  html() {
    // the salary of this month has not come: «—», not nought
    const m = S.month, kn = MO.sal === m, on = oyM(m), shut = isClosed(m), f = v => kn ? dfSum(v) : '—', R = new Map(D.sal.map(r => [r.staff_id, payOf(r)])), z = payOf(null), of = s => R.get(s.id) || z;
    const ppl = D.staff.filter(s => s.role !== 'rahbar' && (s.active || ['total', 'paid', 'held', 'debt'].some(k => of(s)[k]))), T = k => cent(sum(ppl, s => of(s)[k])), adj = D.sadj, kc = on ? kechOf(m) : [];
    return `<div class="vh"><h1>Ish haqi</h1>${monthSel()}</div>${closedNote(m)}
      <section class="kpis"><div class="kpi"><span>${on ? "Qo'lga tegadi" : 'Hisoblandi'} · ${monthName(m)}</span><b>${f(T('total'))}</b>${on && T('held') ? `<small>hisoblandi ${f(T('all'))}, ushlandi ${f(T('held'))}</small>` : ''}</div><div class="kpi"><span>To'landi</span><b>${f(T('paid'))}</b></div>
        <div class="kpi"><span>Qoldi (to'lanadi)</span><b class="${T('rest') > 0.5 ? 'red' : ''}">${f(T('rest'))}</b></div>${on && T('debt') ? `<div class="kpi"><span>Keyingi oyga qarz</span><b>${f(T('debt'))}</b><small>shu oy ushlashga yetmagan</small></div>` : ''}</section>
      <p class="mut" style="margin:0 0 10px">Qatorni bossangiz — nimadan iboratligi${on ? ', jarimalari va qarzdan kechish' : ''}.</p>
      <div class="scroll"><table class="stack sal"><thead><tr><th>Xodim</th><th class="n">Hisoblandi</th>${on ? '<th class="n">Ushlandi</th><th class="n">Qo\'lga tegadi</th>' : ''}<th class="n">To'landi</th><th class="n">Qoldi</th>${on ? '<th class="n">Keyingi oyga qarz</th>' : ''}</tr></thead><tbody>
      ${ppl.map(s => { const x = of(s), ru = ruleOf(s.id);
        return `<tr class="click" data-a="salCard" data-id="${esc(s.id)}"><td class="s-who"><div><b>${esc(s.name)}</b><br><small class="mut">${esc(RL[s.role])}${s.active ? '' : ' · arxivda'}${!ru ? ' · qoida yo\'q' : ru.basis && ru.basis !== s.role ? ` · <span class="red">qoida «${esc(RL[ru.basis] || 'boshqa')}» uchun yozilgan: yangi qoida kiriting</span>` : ''}</small></div>
          <div class="tools">${shut ? '' : `<button class="btn sm" data-a="salRule" data-id="${esc(s.id)}">Qoida</button><button class="btn sm" data-a="salAdj" data-id="${esc(s.id)}">${on ? 'Bonus / ushlanma' : 'Bonus / jarima'}</button>`}<button class="btn sm pri" data-a="salPay" data-id="${esc(s.id)}">To'lash</button></div></td>
        <td class="n"><b>${f(x.all)}</b>${kn ? small(plusT(x)) : ''}</td>${on ? `<td class="n">${x.held || !kn ? `<b class="${x.held > 0 ? 'red' : ''}">${f(x.held)}</b>` : '—'}${kn ? small(minusT(x)) : ''}</td><td class="n s-net"><b>${f(x.total)}</b></td>` : ''}
        <td class="n">${f(x.paid)}</td><td class="n"><b class="${x.rest > 0.5 ? 'red' : ''}">${f(x.rest)}</b>${kn && x.rest < -0.5 ? small("ortiqcha to'langan") : ''}</td>${on ? `<td class="n">${x.debt || !kn ? `<b>${f(x.debt)}</b>` : '—'}</td>` : ''}</tr>`; }).join('')}</tbody>
      <tfoot><tr><td>Jami</td><td class="n">${f(T('all'))}</td>${on ? `<td class="n">${f(T('held'))}</td><td class="n">${f(T('total'))}</td>` : ''}<td class="n">${f(T('paid'))}</td><td class="n">${f(T('rest'))}</td>${on ? `<td class="n">${f(T('debt'))}</td>` : ''}</tr></tfoot></table></div>
      <p class="mut" style="font-size:13px">${on ? "Hisoblandi − ushlandi = qo'lga tegadi. «Farqlar»da yozilgan jarima shu yerda o'zi ushlanadi, qayta yozilmaydi; shu oy sig'magani keyingi oyga qarz bo'lib o'tadi. " : ''}Savdodan %: agentga o'z sof savdosidan (qaytarishlar ayirilgan), dostavshikka o'zi yetkazgan buyurtmalar summasidan. Reja bonusi: agent oylik rejasini bajarsa. Qoida o'zgarsa, shu oydan boshlab qo'llanadi; oldingi oylar o'z qoidasi bilan qoladi. «To'lash» xarajat bo'lib kassadan chiqadi va «Foyda»da «Ish haqi» qatoriga tushadi.</p>
      ${adj.length ? `<section class="sec"><h2>${on ? 'Bonus va ushlanmalar' : 'Bonus va jarimalar'} · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Xodim</th><th>Sabab</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${adj.map(a => `<tr><td>${esc(sName(a.staff_id))}</td><td>${esc(a.note)}</td><td class="n ${+a.amount < 0 ? 'red' : 'grn'}">${+a.amount > 0 ? '+' : ''}${dfSum(a.amount)}</td><td>${shut || a.orqaga ? '' : delBtn('salAdjDel', a.id)}</td></tr>`).join('')}</tbody></table></section>` : ''}
      ${kc.length ? `<section class="sec"><h2>Qarzdan kechilgan · ${monthName(m)}</h2><table class="stack"><thead><tr><th>Xodim</th><th>Sababi</th><th>Kim, qachon</th><th class="n">Summa</th><th></th></tr></thead><tbody>
      ${kc.map(k => `<tr><td>${esc(sName(k.staff_id))}</td><td>${esc(k.note)}</td><td>${k.created_by ? esc(sName(k.created_by)) + ', ' : ''}${dFull(tkDay(k.created_at))}</td><td class="n">${dfSum(k.amount)}</td><td>${shut ? '' : `<button class="btn sm danger" data-a="kechDel" data-id="${esc(k.id)}">Qaytarish</button>`}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  },
};
// one person's month, line by line. From here a debt is let go: in a month that is not closed, and only while no later month has counted the same debt (closed since, or some of it let go there): what
// this month shows as owed is more then than may still be let go
const kechOf = m => D.skech.filter(k => k.month === m), kechMay = x => oyM(S.month) && !isClosed(S.month) && S.month <= today().slice(0, 7) && x.due > 0.004;
const kechLate = sid => D.skech.some(k => k.staff_id === sid && k.month > S.month) || [...D.closed.keys()].some(m => m > S.month), kechAt = () => `Qarzdan ${monthName(today().slice(0, 7))}da kechiladi: keyingi oylar bu qarzni hisobga olib bo'lgan.`;
function salCard(sid) {
  if (!ready(() => salCard(sid), ['sal'], [], null, ['boxes'])) return;
  const m = S.month, s = M.staff.get(sid), x = paySid(sid), on = oyM(m), shut = isClosed(m), own = D.sadj.filter(a => a.staff_id === sid), kc = kechOf(m).filter(k => k.staff_id === sid), up = own.filter(a => !on || +a.amount > 0), dn = own.filter(a => on && +a.amount < 0);
  const ln = (t, v, o = {}) => `<tr${o.b ? ' class="b"' : ''}><td>${t}${o.s ? `<br><small class="mut">${esc(o.s)}</small>` : ''}${o.h || ''}</td><td class="n${o.c ? ' ' + o.c : ''}">${dfSum(v)}</td></tr>`, day = daysT(x);
  const wh = !on ? '' : x.debt > 0 && !x.days ? "Bu oy ish kuni yo'q: hech narsa ushlanmaydi. Qarz siz kechmaguningizcha turadi." : x.debt > 0 ? `Shu oygi ish haqi ${x.paid ? "(to'langanidan keyin qolgani) " : ''}hammasini ushlashga yetmaydi: qolgani keyingi oyga qarz.` : '';
  openSheet(`${shHead(`${s.name} · ${monthName(m)}`)}<div class="sh-b"><table class="pnl sal1"><tbody>
    ${x.base || day ? ln('Oklad', x.base, { s: day && (x.days ? `${day} uchun` : "bu oy ish kuni yo'q"), h: HAS.oy && s.role !== 'rahbar' ? `<br><button class="btn sm" data-a="sEdit" data-id="${esc(sid)}" style="margin-top:4px">Ish kunlari</button>` : '' }) : ''}${x.by_pct ? ln(`Savdodan ${pctK(x.pct)}%`, x.by_pct, { s: `${dfSum(x.sales)} so'mdan` }) : ''}${x.by_orders ? ln('Buyurtmalardan', x.by_orders, { s: `${x.n} ta × ${dfSum(x.per_order)}` }) : ''}${x.bonus ? ln('Reja bonusi', x.bonus) : ''}
    ${up.map(a => ln(+a.amount > 0 ? 'Bonus' : 'Jarima', +a.amount, { s: a.note, c: +a.amount < 0 ? 'red' : '' })).join('')}${ln('Hisoblandi', x.all, { b: 1 })}
    ${on && (x.due || x.kech || x.held || x.was_debt || finesOf(sid).length || dn.length) ? `${x.was_debt ? ln(x.was_debt > 0 ? 'Oldingi oylardan qarz' : 'Oldin ortiqcha ushlangani', x.was_debt) : ''}
    ${finesOf(sid).map(f => ln(`Jarima: ${esc(fineT(f))}`, +f.fine, { s: f.fine_note, h: `<br><button class="btn sm" data-a="isOpen" data-id="${esc(f.id)}" style="margin-top:4px">Farqni ochish</button>` })).join('')}${dn.map(a => ln("Qo'lda ushlanma", -a.amount, { s: a.note })).join('')}
    ${kc.map(k => ln('Kechilgan', -k.amount, { s: k.note })).join('')}${ln('Jami ushlanadigan', x.due, { b: 1 })}
    ${ln(shut ? 'Shu oy ushlandi' : 'Shu oy ushlanadi', x.held, { c: x.held > 0 ? 'red' : '' })}${ln('Keyingi oyga qarz', x.debt)}` : ''}
    ${on ? ln("Qo'lga tegadi", x.total, { b: 1, s: x.held ? 'hisoblandi − ushlandi' : '' }) : ''}${ln("To'landi", x.paid)}${ln('Qoldi', x.rest, { b: 1, c: x.rest > 0.5 ? 'red' : '', s: x.rest < -0.5 ? "ortiqcha to'langan" : '' })}</tbody></table>
    ${wh ? `<p class="note" style="margin:0">${wh}</p>` : ''}${kechMay(x) && kechLate(sid) ? `<p class="mut" style="margin:0">${kechAt()}</p>` : ''}${HAS.oy && !on ? '<p class="mut" style="margin:0">Yangilanishdan oldingi oy: «Farqlar»dagi jarimalar bu yerda o\'zi ushlanmagan.</p>' : ''}</div>
    <div class="sh-f"><span class="tot"></span>${kechMay(x) && !kechLate(sid) ? `<button class="btn" data-a="kech" data-id="${esc(sid)}">Qarzdan kechish</button>` : ''}${shut ? '' : `<button class="btn" data-a="salAdj" data-id="${esc(sid)}">${on ? 'Bonus / ushlanma' : 'Bonus / jarima'}</button>`}<button class="btn pri" data-a="salPay" data-id="${esc(sid)}">To'lash</button></div>`);
}
function salRuleSheet(sid) {
  if (!ready(() => salRuleSheet(sid), ['sal'])) return;   // without the rules the fixed salary would be shown (and written) as nought
  const s = M.staff.get(sid), r = ruleOf(sid) || { base: 0, pct: 0, per_order: 0, plan_bonus: 0 }, v = x => +x ? fmi(x) : '';
  openSheet(`${shHead(`Ish haqi qoidasi: ${s.name}`)}<div class="sh-b">
    <p class="mut" style="margin:0">${monthName(S.month)}dan boshlab qo'llanadi${ruleOf(sid) && ruleOf(sid).month !== S.month ? ` (hozirgi qoida ${monthName(ruleOf(sid).month)}dan)` : ''}. Kerak bo'lmagan qatorni bo'sh qoldiring.</p>
    <label class="fld"><span>Oklad (har oy), so'm</span><input id="sr_b" inputmode="numeric" value="${v(r.base)}">${HAS.oy ? '<small class="mut">Oy to\'liq ishlanmasa, ish kunlariga qarab hisoblanadi</small>' : ''}</label>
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
// a bonus, or a deduction by hand: which of the two is chosen by the person, nothing is chosen for them. The fines of the month stand in the window: they are not typed again
function salAdjSheet(sid) {
  if (!ready(() => salAdjSheet(sid), ['sal'], [], null, ['boxes'])) return;
  const on = oyM(S.month), fs = on ? finesOf(sid) : [], [t, minus] = on ? ['Bonus / ushlanma', 'Ushlanma: ayiriladi'] : ['Bonus / jarima', 'Jarima: ayiriladi'];
  openSheet(`${shHead(`${t}: ${sName(sid)}`)}<div class="sh-b"><p class="mut" style="margin:0">${monthName(S.month)} ish haqi uchun.</p>
    ${fs.length ? `<div class="note"><b>Bu jarimalar o'zi ushlanadi, bu yerda qayta yozilmaydi:</b>${fs.map(f => `<br>${esc(fineT(f))} — <b>${dfSum(f.fine)}</b> so'm`).join('')}</div>` : ''}
    <div class="fld"><span>Turi</span><div class="seg" id="sa_k" data-kind="" role="group" aria-label="Turi"><button type="button" data-a="saKind" data-id="1">Bonus: qo'shiladi</button><button type="button" data-a="saKind" data-id="-1">${minus}</button></div></div>
    <label class="fld"><span>Summa, so'm</span><input id="sa_a" inputmode="numeric"></label><label class="fld"><span>Sabab</span><input id="sa_n" maxlength="300"></label>${oyBox}</div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salAdjSave" data-id="${esc(sid)}">Saqlash</button></div>`);
}
async function salAdjSave(sid, btn, apart) {
  const k = +$('#sa_k').dataset.kind, v = amt($('#sa_a').value), note = $('#sa_n').value.trim(), a = v * k;
  if (!k) { $('#sa_k button').focus(); return toast(`Avval tanlang: bonusmi yoki ${oyM(S.month) ? 'ushlanma' : 'jarima'}`, 1); } if (!(v > 0)) return toast('Summani yozing', 1); if (!note) return toast('Sababini yozing', 1);
  oyOff(); await busy(btn, async () => { try {
    await write('saladj', { c: sid, s: a, p: { staff_id: sid, month: S.month, amount: a, note, ...(apart ? { apart: true } : {}) } }, async () => { closeSheet(); toast('Saqlandi'); await saved('sal'); render(); });
  } catch (e) { oyAsk(sid, 'salAdjApart', "O'sha: yozilmasin", 'Boshqa: bu ham ushlansin'); throw e; } });
}
// the salary is paid after what is taken from it. More than is left may be given (an advance): what will not be taken then is said before the button is pressed
function salPaySheet(sid) {
  if (!ready(() => salPaySheet(sid), ['sal'], ['boxes'])) return;
  const x = paySid(sid), rest = Math.floor(x.rest);
  openSheet(`${shHead(`Ish haqi to'lash: ${sName(sid)}`)}<div class="sh-b"><p class="note" style="margin:0">${monthName(S.month)}: hisoblandi <b>${dfSum(x.all)}</b>${x.held ? ` − ushlandi <b>${dfSum(x.held)}</b> = qo'lga tegadi <b>${dfSum(x.total)}</b>` : ''} so'm. To'langan ${dfSum(x.paid)}, qoldi <b>${dfSum(x.rest)}</b> so'm.${x.held ? small(minusT(x)) : ''}</p>
    <div class="row2"><label class="fld"><span>Summa, so'm</span><input id="spy_a" inputmode="numeric" value="${rest > 0 ? fmi(rest) : ''}"></label>${dayFld('spy_d')}</div><div class="note" id="spy_say" role="status" hidden></div>
    ${D.boxes.length ? `<label class="fld"><span>Qaysi kassadan</span><select id="spy_box">${boxOpts('', `${defBox('cash')?.name || 'Asosiy kassa'}`)}</select></label>` : ''}
    <label class="fld"><span>Izoh</span><input id="spy_n" placeholder="Masalan: avans"></label></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="salPaySave" data-id="${esc(sid)}">To'lash</button></div>`); S.payX = x; paySay();
}
function paySay() {
  const el = $('#spy_say'), x = S.payX, a = amt($('#spy_a').value); if (!el || !x) return;
  const over = a > 0 ? cent(a - Math.max(x.rest, 0)) : 0, y = oyM(S.month) && !isClosed(S.month) ? payIf(x, { pay: a }) : x, move = over > 0.004 ? Math.max(cent(x.held - y.held), 0) : 0, extra = cent(over - move);
  el.hidden = !(over > 0.004); if (el.hidden) return;
  el.innerHTML = `Qoldiqdan <b>${dfSum(over)}</b> so'm ko'p.${move > 0.004 ? ` Shundan <b>${dfSum(move)}</b> so'm hozir ushlanmaydi va keyingi oyga qarz bo'lib o'tadi (qarzi jami ${dfSum(y.debt)}).` : ''}${extra > 0.004 ? ` ${move > 0.004 ? 'Yana ' : ''}<b>${dfSum(extra)}</b> so'm hali hisoblanmagan: oy oxirigacha hisoblanmasa, keyingi oyga o'zi o'tmaydi.` : ''}`;
}
async function salPaySave(sid, btn) {
  const a = amt($('#spy_a').value); if (!(a > 0)) return toast('Summani kiriting', 1);
  const cat = D.ecats.find(c => /ish haqi/i.test(c.name))?.name || 'Ish haqi', date = dayOk('#spy_d'); if (!date) return;
  const p = { category: cat, amount: a, date, staff_id: sid, salary_month: S.month, note: $('#spy_n').value.trim() || `${sName(sid)}: ${monthName(S.month)} ish haqi`, ...(D.boxes.length ? { cashbox_id: $('#spy_box').value || null } : {}) };
  await busy(btn, async () => { if (await boxAsk('salpay', 'expenses', p)) await write('salpay', { c: sid, s: a, p }, async () => {
    closeSheet(); toast(`To'landi: ${sName(sid)}, ${dfSum(a)} so'm`); await saved('sal', 'exps', 'boxrep', 'rep'); render(); }); });
}
// what is owed is let go, with a reason. Also what would be taken in this very month: then he gets more, and both numbers stand in the window before it is written
function kechSheet(sid) {
  if (!ready(() => kechSheet(sid), ['sal'])) return; const x = paySid(sid), m = S.month;
  if (!kechMay(x)) return toast(`${sName(sid)}: ${monthName(m)}da kechadigan qarz yo'q`, 1); if (kechLate(sid)) return toast(kechAt(), 1);
  openSheet(`${shHead(`Qarzdan kechish: ${sName(sid)}`)}<div class="sh-b"><p class="note" style="margin:0">${monthName(m)}: qarzi <b>${dfSum(x.due)}</b> so'm${minusT(x) ? ` (${esc(minusT(x))})` : ''}.${x.held > 0 ? ` Shundan <b>${dfSum(x.held)}</b> shu oygi ish haqidan ushlanadi${x.debt ? `, <b>${dfSum(x.debt)}</b> keyingi oyga o'tadi` : ''}.` : ` Shu oy hech narsa ushlanmaydi, hammasi keyingi oyga o'tadi.`}</p>
    <label class="fld"><span>Qanchasidan kechasiz, so'm</span><input id="kc_a" inputmode="numeric"></label><div class="tools" style="margin:0"><button class="btn sm" type="button" data-a="kechAll">Hammasidan: ${dfSum(x.due)} so'm</button></div>
    <label class="fld"><span>Sababi</span><textarea id="kc_n" rows="2" maxlength="300" placeholder="Masalan: aybi yo'q ekan"></textarea></label><div id="kc_say" role="status"></div>
    <p class="mut" style="margin:0;font-size:13px">Jarima va ushlanma yozuvlari o'z joyida qoladi, faqat shu summa ushlanmaydi. Xato bo'lsa, oy yopilguncha «Ish haqi»da qaytarasiz.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="kechSave" data-id="${esc(sid)}">Kechish</button></div>`); S.kc = x; kechSay();
}
function kechSay() {
  const el = $('#kc_say'), x = S.kc, a = amt($('#kc_a').value); if (!el || !x) return; if (!(a > 0)) { el.innerHTML = ''; return; }
  if (a > x.due + 0.004) { el.innerHTML = `<p class="red" style="margin:0">Qarzi ${dfSum(x.due)} so'm: undan ko'pidan kechib bo'lmaydi.</p>`; return; }
  const y = payIf(x, { off: a }), n = (was, now) => cent(was - now) ? `<s>${dfSum(was)}</s> → <b>${dfSum(now)}</b>` : `<b>${dfSum(now)}</b> (o'zgarmaydi)`;
  el.innerHTML = `<div class="note"><b>Kechilgach:</b><br>qo'lga tegadi: ${n(x.total, y.total)} so'm<br>keyingi oyga qarz: ${n(x.debt, y.debt)} so'm</div>`;
}
// the base compares the debt this window showed with what is owed now: two windows let go of the same 200 000 once, not twice (salary_kechim.seen; asked once whether it has it)
async function kechSaw(x) {
  if (HAS.kseen == null) { const r = await sb.from('salary_kechim').select('seen').limit(1); if (!r.error || noTbl(r.error)) HAS.kseen = !r.error; }
  return HAS.kseen === false ? {} : { seen: x.due };
}
async function kechSave(sid, btn) {
  const x = S.kc, a = amt($('#kc_a').value), note = $('#kc_n').value.trim(); if (!(a > 0)) { $('#kc_a').focus(); return toast('Qanchasidan kechishni yozing', 1); }
  if (a > x.due + 0.004) { $('#kc_a').focus(); return toast(`Qarzi ${dfSum(x.due)} so'm: undan ko'pidan kechib bo'lmaydi`, 1); } if (note.length < 3) { $('#kc_n').focus(); return toast('Sababini yozing', 1); }
  await busy(btn, async () => { try {
    await write('kechim', { c: sid, s: a, p: { staff_id: sid, month: S.month, amount: a, note }, saw: await kechSaw(x) }, async () => { closeSheet(); toast(`Kechildi: ${sName(sid)}, ${dfSum(a)} so'm`); await saved('sal'); render(); });
  } catch (e) {   // some of it is gone meanwhile (another window, another phone): what is owed now is shown, and it waits for one more press
    if (/ qarzi .+ (?:undan ko'pidan kechib bo'lmaydi|so'm edi, endi )/.test(e?.message || '')) { const r = await afresh(['sal'], x.due, () => paySid(sid).due, () => kechSheet(sid)); if (r) { kechSay(); e.message = `Qarzi shu orada o'zgardi: ${dfSum(r.was)} edi, endi ${dfSum(r.now)} so'm. Hech narsa yozilmadi: ko'rib chiqib, yana bosing.`; } }
    throw e;
  } });
}
// what an agent or a driver sees of his own month: how much he gets, what is taken and for what, what is owed on
function salMine() {
  const r = D.sal.find(y => y.staff_id === S.me.id), x = payOf(r), on = oyM(S.month), t = minusT(x); if (!r || !['total', 'held', 'debt', 'paid'].some(k => x[k])) return '';
  return `<div class="kpi"><span>Ish haqim (taxminiy)</span><b class="acc">${dfSum(x.total)}</b><small>To'langan ${dfSum(x.paid)} · qoldi ${dfSum(x.rest)}</small>${daysT(x) ? `<small>Oklad ${daysT(x)} uchun</small>` : ''}
    ${on && x.held ? `<small>Hisoblandi ${dfSum(x.all)}, ushlandi <b class="${x.held > 0 ? 'red' : ''}">${dfSum(x.held)}</b></small>` : ''}${on && t ? `<small>Ushlanadigani: ${esc(t)}</small>` : ''}${on && x.debt ? `<small>Keyingi oyga qarz: <b>${dfSum(x.debt)}</b> so'm</small>` : ''}</div>`;
}

/* ---------- the days of work (0040) ----------
   A span: from which day (none — from the very beginning) till the last one, which is paid too (none — works). No span at all — every month is counted whole. The base opens and closes them itself: a new card, the archive,
   back from it. The office sees them in the card, the owner puts them right with a reason. They are in no list of the program: they are read for one person, when the card or the window of the archive is opened */
const wdGet = async sid => (await q(sb.from('staff_work').select('*').eq('staff_id', sid))).sort((a, b) => (a.d1 || '') < (b.d1 || '') ? -1 : 1);
const wdNo = w => !!w.d2 && w.d2 < w.d1, wdKey = w => [w.d2 || '9', wdNo(w) ? 0 : 1, w.d1 || ''].join('|'), wdLast = l => l.reduce((m, w) => !m || wdKey(w) > wdKey(m) ? w : m, null);   // the open one, or else the last (as the base takes it: staff_work_row)
const wdT = w => wdNo(w) ? `${dFull(w.d1)} dan kutilgan edi, ishga chiqmadi` : w.d2 ? `${w.d1 ? dFull(w.d1) : 'boshidan'} – ${dFull(w.d2)}` : !w.d1 ? 'boshidan ishlayapti' : w.d1 > today() ? `${dFull(w.d1)} dan ishga chiqadi` : `${dFull(w.d1)} dan ishlayapti`;
const wdOf = s => HAS.oy && s && s.role !== 'rahbar', wdBlock = s => wdOf(s) ? `<div class="fld"><span>Ish kunlari</span><div id="s_wk" class="mut">O'qilmoqda…</div></div>` : '', cardNow = () => JSON.stringify($$('input, select', sbox).map(i => i.value));
async function wdFill(s) {
  S.card = cardNow(); const el = $('#s_wk', sbox); if (!el) return; let l = null; try { l = await wdGet(s.id); } catch (e) { } if (!el.isConnected) return;
  if (!l) { el.innerHTML = `<span class="red">O'qilmadi: aloqa qaytgach kartani qayta oching.</span>`; return; }
  S.wd = l; el.className = ''; const b = (id, t) => isRahbar() ? ` <button class="btn sm" type="button" data-a="wdEdit" data-id="${esc(`${s.id}|${id}`)}">${t}</button>` : '';
  el.innerHTML = `${l.map(w => `<p style="margin:0 0 6px"><b>${wdT(w)}</b>${b(w.id, 'Tuzatish')}</p>`).join('') || `<p style="margin:0 0 6px">Yozilmagan: oklad har oy to'liq hisoblanadi.${b('', 'Yozish')}</p>`}${l.length ? `<small class="mut">Oklad shu kunlarga qarab hisoblanadi, oxirgi kun ham to'lanadi.${isRahbar() ? '' : " Xato bo'lsa, rahbar tuzatadi."}</small>` : ''}`;
}
function wdSheet(key) {
  const [sid, wid] = key.split('|'), s = M.staff.get(sid), w = wid ? S.wd?.find(x => x.id === wid) : { d1: null, d2: null }; if (!s || !w) return;
  if (S.card !== cardNow()) return toast("Kartada saqlanmagan o'zgarish bor: avval uni saqlang, keyin ish kunlarini tuzating", 1);
  const end = wid ? !!w.d2 : !s.active;
  openSheet(`${shHead(`Ish kunlari: ${s.name}`)}<div class="sh-b"><p class="note" style="margin:0">Hozir: <b>${wid ? wdT(w) : "yozilmagan, oklad har oy to'liq hisoblanadi"}</b></p>
    <div class="row2"><label class="fld"><span>Ishga kelgan kuni</span><input type="date" id="wd_1" value="${esc(w.d1 || '')}" min="2000-01-01" max="${addDays(today(), 60)}"><small class="mut">Bo'sh — boshidan ishlaydi</small></label>
      ${end ? `<label class="fld"><span>Oxirgi ish kuni</span><input type="date" id="wd_2" value="${esc(w.d2 || '')}" min="2000-01-01" max="${today()}"><small class="mut">Shu kun ham to'lanadi</small></label>` : '<div class="fld"><span>Oxirgi ish kuni</span><p class="mut" style="margin:0">Hozir ishlayapti: arxivga olishda yoziladi</p></div>'}</div>
    <div id="wd_say" role="status"></div>
    <label class="fld"><span>Nega tuzatilyapti</span><textarea id="wd_n" rows="2" maxlength="300" placeholder="Masalan: 5-dekabrdan ishlagan, karta keyin ochilgan"></textarea></label>
    <p class="mut" style="margin:0;font-size:13px">Oklad shu kunlarga qarab qayta hisoblanadi. Yopilgan oyning ish haqi o'zgarmaydi: uni o'zgartiradigan kun yozilmaydi, avval oy qayta ochiladi.</p></div>
    <div class="sh-f"><span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="wdSave" data-id="${esc(key)}">Saqlash</button></div>`); S.was = w;
}
const wdRead = () => ({ d1: $('#wd_1').value || null, d2: $('#wd_2')?.value || null });
function wdSay() { const el = $('#wd_say'), n = wdRead(), w = S.was; if (el) el.innerHTML = n.d1 === (w.d1 || null) && n.d2 === (w.d2 || null) || $('#wd_2') && !n.d2 ? '' : `<p class="note" style="margin:0">Bo'ladi: <b>${wdT(n)}</b></p>`; }
async function wdSave(key, btn) {
  const [sid, wid] = key.split('|'), w = S.was, n = wdRead(), reason = $('#wd_n').value.trim(), kind = wid ? 'workfix' : 'worknew', id = wid || sid, no = (i, t) => { $(i).focus(); toast(t, 1); };
  if ($('#wd_1').validity.badInput) return no('#wd_1', "Ishga kelgan kunini to'liq yozing"); if ($('#wd_2') && !n.d2) return no('#wd_2', 'Oxirgi ish kunini yozing');
  // (sent before and not answered yet: it may be what stands there now)
  if (n.d1 === (w.d1 || null) && n.d2 === (w.d2 || null) && !S.wr?.[kind]?.sent && !wMine(e => e.id === `${kind}:${id}`).length) return no('#wd_1', "Hech narsa o'zgartirilmadi");
  if (reason.length < 3) return no('#wd_n', "Nega tuzatilayotganini yozing");
  const x = { id, c: sid, p: { staff_id: sid, ...n, reason }, old: { d1: w.d1 || null, d2: w.d2 || null } }, end = async (y, row, was) => { closeSheet(); if (!was) toast(`Ish kunlari yozildi: ${sName(sid)}, ${wdT(n)}`); await saved('sal'); render(); staffSheet(sid); };
  await busy(btn, () => wid ? write('workfix', x, end) : write('worknew', x, end));
}
// the window of the archive: the last day is asked and nothing stands there beforehand — every day is money. Who was only awaited and has not come yet is not asked
const wdMin = () => isRahbar() ? '2000-01-01' : addDays(today(), -3);
const lastFld = s => wdOf(s) ? `<div class="fld" id="ar_w"><span>Oxirgi ish kuni (shu kun ham to'lanadi) <b class="red">*</b></span><div class="tools" style="margin:0"><input type="date" id="ar_d" aria-label="Oxirgi ish kuni" min="${wdMin()}" max="${today()}"><button class="btn sm" type="button" data-a="arToday">Bugun</button></div><small class="mut">Oklad shu kungacha hisoblanadi.${isRahbar() ? '' : ' Bugun yoki 3 kungacha oldin: undan eskisini rahbar yozadi.'}</small></div>` : '';
function lastFill(s) {
  const el = $('#ar_w', sbox); S.arW = null; if (!el) return;
  S.arW = wdGet(s.id).then(l => { const w = wdLast(l); if (!el.isConnected || !w || w.d2) return; if (w.d1 > today()) el.innerHTML = `<p class="note" style="margin:0">Hali ishga chiqmagan (${dFull(w.d1)} dan kutilgan): ish haqi hisoblanmaydi.</p>`; else if (w.d1 > $('#ar_d').min) $('#ar_d').min = w.d1; }).catch(() => { });
}
// undefined — there is nothing to send; null — it may not be written, and it is said why
async function lastDay() {
  await S.arW; const i = $('#ar_d'); if (!i) return; const v = i.value, no = t => { i.focus(); toast(t, 1); return null; };
  return !v ? no("Oxirgi ish kunini yozing: oklad shu kungacha hisoblanadi") : v > today() ? no("Oxirgi ish kuni bugundan keyin bo'lishi mumkin emas") : v < wdMin() ? no(`Bu kun 3 kundan eski (${dFull(v)}): uni faqat rahbar yozadi`) : v < i.min ? no(`Oxirgi ish kuni ishga kelgan kunidan (${dFull(i.min)}) oldin bo'lishi mumkin emas`) : v;
}
// back from the archive: what becomes of the pay, by the days that are there (the base does it: staff_work_row)
async function backSay(s) {
  if (!wdOf(s)) return ''; const w = wdLast(await wdGet(s.id));
  return !w ? " Ish kunlari yozilmagan: oklad har oy to'liq hisoblanadi." : !w.d2 ? '' : w.d2 >= today() ? ' Bugun arxivga olingan edi: ish haqi uzilmaydi.' : ` Ish haqi bugundan yana hisoblanadi (oxirgi ish kuni ${dFull(w.d2)} edi).`;
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const seeK = x => ({ 'Ishga kelgan kuni': [x.d1 || '', x.d1 ? dFull(x.d1) : 'boshidan'], 'Oxirgi ish kuni': [x.d2 || '', x.d2 ? dFull(x.d2) : 'ishlayapti'] }), workP = (w, id) => ({ p: { rid: newId(), staff_id: w.c || w.p.staff_id, ...(id ? { id } : {}), d1: w.p.d1, d2: w.p.d2, reason: w.p.reason } });
const goSal = () => { if (S.view !== 'ishhaqi') location.hash = 'ishhaqi'; }, seeA = x => ({ Kim: wWho(x.staff_id), Oy: x.month, Summa: sumW(x.amount), Sabab: x.note || '' }), adjT = x => `${sName(x.staff_id)}, ${wSum(x.amount)}`;
writes({
  // a rule of a month is one: over the one this person saw, never over another's
  salrule: { step: 1, make: 1, on: 1, t: 'Ish haqi qoidasi', lists: ['sal'], ops: ['insert salary_rules', 'update salary_rules'], look: id => sb.from('salary_rules').select('*').eq('staff_id', id.split('|')[0]).eq('month', id.split('|')[1]).maybeSingle(), who: () => null,
    see: x => ({ Oklad: sumW(x.base), Foiz: +x.pct, 'Har buyurtma': sumW(x.per_order), 'Reja bonusi': sumW(x.plan_bonus) }), txt: x => `${sName(x.staff_id)}, ${monthName(x.month)}`, open: id => { if (S.month === id.split('|')[1]) salRuleSheet(id.split('|')[0]); },
    send: (k, w, old) => { const [staff_id, month] = w.id.split('|'), row = { ...w.p, updated_at: new Date().toISOString() }; if (!old) return k.from('salary_rules').insert({ staff_id, month, ...row });
      let b = k.from('salary_rules').update(row).eq('staff_id', staff_id).eq('month', month); for (const c of Object.keys(w.p)) b = b.eq(c, old[c]); return wSome(b.select('month')); } },
  saladjdel: { step: 1, gone: 1, t: "Bonus yoki ushlanmani o'chirish", tbl: 'salary_adj', lists: ['sal'], of: [() => D.sadj, adjT] },
  saladj: { t: 'Bonus yoki ushlanma', tbl: 'salary_adj', lists: ['sal'], txt: adjT, see: seeA, says: e => oySays(e), open: goSal, fix: "Ish haqi sahifasida uni o'chirib, to'g'risini yozing." },
  salpay: { t: "Ish haqi to'lovi", tbl: 'expenses', lists: ['sal', 'exps', 'boxrep', 'rep'], txt: adjT, see: x => seeE(x), open: goSal, fix: "Kassa xarajatlarida uni o'chirib, to'g'risini yozing." },
  kechim: { t: 'Qarzdan kechish', tbl: 'salary_kechim', lists: ['sal'], txt: adjT, see: seeA, open: goSal, fix: "Ish haqi sahifasida uni qaytarib, to'g'risini yozing." },
  // the days of work: a span that is there, and the first one of a person who has none
  workfix: { ...fixW('staff_work', seeK), t: 'Ish kunlarini tuzatish', rpc: 'staff_work_save', lists: ['sal'], txt: x => sName(x.staff_id), open: (id, x) => staffSheet(x.staff_id), arg: (w, old) => { const a = workP(w, w.id); a.p.was = { d1: old.d1, d2: old.d2 }; return a; } },
  worknew: { step: 1, make: 1, on: 1, t: 'Ish kunlari', tbl: 'staff_work', rpc: 'staff_work_save', lists: ['sal'], txt: x => sName(x.staff_id), see: x => ({ ...seeK(x), Sababi: x.reason ?? x.why }), at: x => x.created_at, who: x => x.created_by, open: sid => staffSheet(sid),
    look: sid => sb.from('staff_work').select('*').eq('staff_id', sid).limit(1).maybeSingle(), arg: w => { const a = workP(w); a.p.was = { d1: null, d2: null }; return a; } },
  kechimdel: { step: 1, gone: 1, doc: 1, t: 'Kechilgan qarzni qaytarish', tbl: 'salary_kechim', lists: ['sal'], of: [() => D.skech, adjT] },
});
const fPri = () => $('.sh-f .btn.pri', sbox);
buttons({
  salCard: id => salCard(id),
  salRule: id => salRuleSheet(id),
  salRuleSave: (id, b) => salRuleSave(id, b),
  salAdj: id => salAdjSheet(id),
  saKind: (id, b) => { const g = b.closest('.seg'); g.dataset.kind = id; $$('button', g).forEach(y => y.classList.toggle('on', y === b)); oyOff(); },
  salAdjSave: (id, b) => salAdjSave(id, b),
  salAdjApart: id => salAdjSave(id, fPri(), true),
  salAdjDel: (id, b) => busy(b, async () => { const x = D.sadj.find(y => y.id === id); if (!(await ask(`${x ? `${sName(x.staff_id)}: ${+x.amount < 0 ? oyM(x.month) ? 'ushlanma' : 'jarima' : 'bonus'} ${dfSum(Math.abs(x.amount))} so'm (${x.note}) ` : 'Yozuv '}o'chirilsinmi?`))) return; await write('saladjdel', { id, c: x?.staff_id, s: x?.amount, ok: "O'chirildi" }); }),
  wdEdit: k => wdSheet(k),
  wdSave: (k, b) => wdSave(k, b),
  arToday: () => { $('#ar_d').value = today(); },
  salPay: id => salPaySheet(id),
  salPaySave: (id, b) => salPaySave(id, b),
  kech: id => kechSheet(id),
  kechAll: () => { $('#kc_a').value = String(S.kc.due); kechSay(); $('#kc_n').focus(); },
  kechSave: (id, b) => kechSave(id, b),
  kechDel: (id, b) => busy(b, async () => { const x = D.skech.find(y => y.id === id); if (!x) return;
    const why = await ask(`${sName(x.staff_id)}: kechilgan ${dfSum(x.amount)} so'm qaytarilsinmi? Bu summa yana uning qarzi bo'ladi va ish haqidan ushlanadi.`, 1); if (!why) return; await write('kechimdel', { id, c: x.staff_id, s: x.amount, p: { why }, ok: 'Qaytarildi: summa yana ushlanadi' }); }),
});
loaders({
  // salary: the owner everyone's with the rules, the month's bonuses, its fines and what was let go in it and later (0040: a base without them is asked once, till its settings have come); others their own month
  sal: async () => {
    const m = S.month, own = S.role === 'rahbar', no = p => q(p).catch(e => { if (!noTbl(e)) throw e; return []; });
    try {
      const [l, ru, ad, fi, ke] = await Promise.all([q(sb.rpc('salary_report', { m })), ...(own ? [q(sb.from('salary_rules').select('*').order('month', { ascending: false })), q(sb.from('salary_adj').select('*').eq('month', m).order('created_at'))] : []),
        ...(own && HAS.oy !== false ? [no(sb.from('cash_issues').select('*').eq('fine_month', m).order('date').order('id')), no(sb.from('salary_kechim').select('*').gte('month', m).order('created_at'))] : [])]);
      if (m !== S.month) return;
      D.sal = l; if (own) { D.srules = ru; D.sadj = ad; D.sfine = fi || []; D.skech = ke || []; } MO.sal = m; HAS.sal = own;
    } catch (e) {
      const none = noTbl(e); if (none || MO.sal !== m) { D.sal = []; D.sadj = []; D.sfine = []; D.skech = []; }   // the rules are of every month: they stay
      if (!none) throw e; D.srules = []; MO.sal = m; HAS.sal = false;
    }
  },
});
typing({
  '#sa_a': () => oyOff(),
  '#spy_a': () => paySay(),
  '#kc_a': () => kechSay(),
  '#wd_1, #wd_2': () => wdSay(),
});
moneyFields('#spy_a, #sa_a, #kc_a');

export { salMine, oyM, payOf, wdBlock, wdFill, wdLast, lastFld, lastFill, lastDay, backSay };
