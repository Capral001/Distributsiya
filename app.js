import CFG from './config.js';
import { $, $$, fm, amt, qn, opts, DEV, S, D, M } from './base.js';
import { sb, sbox, cAddr, ask, closeSheet, track, load, boot, start, render } from './core.js';
import { CF, shopPick, hsLoad, impRead } from './clients.js';
import { ckList, debtOf, clistHtml, recalc } from './orders.js';
import { retSheet, rHint } from './returns.js';
import { wkS, wkSet, wkDaysSheet } from './routes.js';
import { cnList, cnTot, mvDiff, isRes } from './cash.js';
import { qbSheet, qbCalc, cntWhere } from './stock.js';
import './equip.js';
import './staff.js';
import { pmKind, pmEx, grForm, grShops } from './promos.js';
import { planTot } from './plan.js';
import { H, hTables, EF, efTables } from './reports.js';
import './settings.js';
import { A } from './actions.js';
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.id ?? '', b, e); } });
// under a money field: how much was understood («= 500 000 so'm»), so a slip is seen before it is saved
const MONEY = '#pc, #pt, #pk, #p_amt, #cl_amt, #e_amt, #h_amt, #pr_price, #pr_cost, #mv_amt, #sp_amt, #spy_a, #sa_a';
function sumHint(t) {
  const v = t.value.trim(), a = amt(v); let h = t.parentElement.querySelector('.sumh');
  if (!h) { h = document.createElement('small'); h.style.cssText = 'display:block;font-size:12px;margin-top:2px'; t.after(h); }
  h.className = 'sumh ' + (v !== '' && !Number.isFinite(a) ? 'red' : 'mut');
  h.textContent = v === '' ? '' : Number.isFinite(a) ? `= ${fm(a)} so'm` : "Summani to'g'ri yozing: 500000 yoki 500 000";
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches?.(MONEY)) sumHint(t);
  if (t.id === 'ck_q' && S.ck) { S.ck.q = t.value; ckList(); }
  else if (t.id === 'o_cq' && S.od) { S.od.pick = t.value; $('#o_clist').innerHTML = clistHtml(); }
  else if (t.matches('.acr input')) qbCalc();   // taking in a van: what is missing, as it is typed
  else if (t.classList.contains('cnt_o')) cntWhere();
  else if (t.classList.contains('cq')) { // a stock count: the difference as it is typed
    const el = $('.cd', t.closest('.it')), v = t.value.trim(), d = v === '' ? 0 : qn(v) - +t.dataset.h;
    el.className = 'cd ' + (d < 0 ? 'red' : d > 0 ? 'grn' : ''); el.textContent = v === '' || !Number.isFinite(d) ? '' : Math.abs(d) < 0.001 ? '· farq yo\'q' : `· ${d > 0 ? '+' : '−'}${fm(Math.abs(d))}`;
  }
  else if (t.id === 'mv_real') mvDiff();
  else if (t.id === 'is_ex' || t.id === 'is_ac') isRes();
  else if (t.matches('.it .q, .it .pr, .it .bq, #o_disc, #pc, #pt, #pk')) $('#pl_tot') ? planTot() : recalc();
  else if (t.id === 'gr_cq') grShops();
  else if (t.id === 'cn_q') cnList();
  else if (t.classList.contains('cn_a') && S.cn) { S.cn.amt.set(t.dataset.id, amt(t.value)); cnTot(); }   // a collection's sum, as it is typed
  else if (/^pm_(step|gq|mg|pct|mq|mp)$/.test(t.id)) pmEx();
  else if (t.id === 't_cq') { // a task's shop: pick from the shops whose name or address match
    const s = t.value.trim().toLowerCase(), sel = $('#t_c'), cur = sel.value;
    const l = s.length < 2 ? [] : D.clients.filter(c => c.active !== false && `${c.name} ${c.address || ''} ${c.phone || ''}`.toLowerCase().includes(s)).slice(0, 40);
    const keep = cur && !l.some(c => c.id === cur) && M.clients.get(cur) ? [M.clients.get(cur)] : [];
    sel.innerHTML = opts([...keep, ...l].map(c => [c.id, `${c.name}${cAddr(c) ? ' · ' + cAddr(c) : ''}`]), cur, l.length && !cur ? `Topildi: ${l.length} ta — tanlang` : "Do'konsiz");
  }
  else if (t.id === 'o_q') { S.f.o.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#o_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'mg_q') shopPick(t, $('#mg_c'), 'Avval qidiring');
  else if (t.id === 'eq_cq') { const e = D.equip.find(x => x.id === $('#sheet [data-a="eqSave"]')?.dataset.id); shopPick(t, $('#eq_c'), e ? 'Qayerga — tanlang' : 'Omborda', e?.client_id ? [['-', 'Omborga qaytarish']] : []); }
  else if (t.id === 'eq_q') { S.f.eq.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#eq_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'y_q') { S.f.y.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'yaqin') return; render(); const i = $('#y_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'wk_q') { wkS().q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { if (S.view !== 'hafta') return; render(); const i = $('#wk_q'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250); }
  else if (t.id === 'c_q') { S.f.c.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#c_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'v_date' && t.value) { S.f.v.date = t.value; await load('visits', 'locs'); render(); }
  else if (t.id === 'v_st') { S.f.v.st = t.value; render(); }
  else if (t.id === 'wk_a') { const w = wkS(); if (w.saving) { t.value = w.aid; return; } if (w.edit.size && !await ask("Saqlanmagan o'zgarishlar bekor qilinadi. Boshqa agentga o'tilsinmi?")) { t.value = w.aid; return; } Object.assign(w, { aid: t.value, edit: new Map(), res: null, day: 0 }); S.wkView = null; render(); }
  else if (t.classList.contains('wk_d')) { wkS().days = $$('.wk_d').filter(x => x.checked).map(x => +x.value); render(); }
  else if (t.id === 'wk_keep') wkS().keep = t.checked;
  else if (t.classList.contains('wk_sel')) { const id = t.dataset.id; if (wkS().saving) return render(); if (t.value === 'x') { render(); wkDaysSheet(id); } else if (/^[1-7]$/.test(t.value)) { wkSet(id, [+t.value]); render(); } }
  else if (t.id === 'hs_per' && S.hs) { S.hs.per = t.value; hsLoad(); }
  else if (t.id === 'eq_w' || t.id === 'eq_st') { S.f.eq[t.id === 'eq_w' ? 'where' : 'st'] = t.value; render(); }
  else if ((t.id === 'o_from' || t.id === 'o_to') && t.value) { S.f.o[t.id.slice(2)] = t.value; S.f.o.r = ''; await load('orders'); render(); }
  else if (t.id === 'o_fst' || t.id === 'o_fag' || t.id === 'o_fdr') { S.f.o[t.id.slice(3)] = t.value; render(); }
  else if (t.id === 't_fst' || t.id === 't_fwho') { S.f.t[t.id.slice(3)] = t.value; render(); }
  else if ((t.id === 'h_from' || t.id === 'h_to') && t.value) { S.f.h[t.id.slice(2)] = t.value; S.f.h.r = ''; render(); }
  else if (t.id === 'qb_dr') qbSheet(t.value);
  else if (t.id === 'h_ag') { S.f.h.ag = t.value; render(); }
  else if ((t.id === 'np_from' || t.id === 'np_to') && t.value) { S.f.np[t.id.slice(3)] = t.value; S.f.np.r = ''; render(); }
  else if (t.id === 'np_p') { S.f.np.pid = t.value; render(); }
  else if (t.id === 'np_rev') { S.f.np.rev = t.checked; render(); }
  else if (t.id === 'h_rs') { S.f.h.rs = t.value; render(); }
  else if (t.id === 'h_sleep') { S.f.h.sleep = +t.value || 30; render(); }
  else if (t.id === 'h_icd') { S.f.h.icd = t.value; render(); }
  else if (t.classList.contains('cn_c') && S.cn) { t.checked ? S.cn.sel.add(t.value) : S.cn.sel.delete(t.value); t.closest('.cnr')?.classList.toggle('on', t.checked); cnTot(); }
  else if (t.id === 'is_fm' || t.id === 'is_fb' || t.id === 'is_fw2') { S.f.is[{ is_fm: 'm', is_fb: 'box', is_fw2: 'who' }[t.id]] = t.value; render(); }
  else if (t.id === 'a_date' && t.value) { S.f.a.date = t.value; await load('orders'); render(); }
  else if (t.id === 'k_m') { S.month = t.value; await load('pays', 'exps', 'hands', 'rep', 'plan', 'boxrep', 'moves', 'pnl', 'kpi', 'sal'); render(); }
  else if (CF[t.id]) { S.f.c[CF[t.id]] = t.value; render(); }
  else if (t.id === 'q_m') { S.f.q.m = t.value; load('rets').then(render); }
  else if (t.id === 'r_oid' && t.value) retSheet('', { order_id: t.value });
  else if (t.id === 'd_np') { const x = $('#d_npo'); if (x) { x.hidden = t.value !== 'Boshqa'; if (!x.hidden) x.focus(); } }
  // a driver picked for a «Yangi» order confirms it; cleared again (before «Saqlash»), it is «Yangi» again
  else if (t.id === 'o_dr' && $('#o_st')) { const st = $('#o_st'); if (t.value && st.value === 'new') { st.value = 'confirmed'; st.dataset.auto = '1'; } else if (!t.value && st.dataset.auto && st.value === 'confirmed') { st.value = 'new'; delete st.dataset.auto; } }
  else if (t.classList.contains('oc')) { const r = t.closest('.it'); if (r) r.dataset.opt = t.checked ? '1' : '0'; recalc(); }
  else if (t.classList.contains('o_pf') || t.id === 'o_date') recalc();
  else if (t.id === 'o_bm') { $('.items', sbox)?.classList.toggle('bm', t.checked); recalc(); }
  else if (t.id === 's_role') { const f = $('#s_svf'); if (f) f.hidden = t.value !== 'agent'; }
  else if (t.id === 'pm_kind') pmKind();
  else if (t.id === 'pm_gp' || t.classList.contains('pm_p') || t.classList.contains('pm_pt')) pmEx();
  else if (t.id === 'gr_st' || t.id === 'gr_kind') grForm();
  else if (t.classList.contains('gr_c')) { t.checked ? S.gs.sel.add(t.value) : S.gs.sel.delete(t.value); grShops(); }
  else if (t.id === 'gr_all') { S.gs.all = t.checked; grShops(); }
  else if ((t.id === 'pr_d1' || t.id === 'pr_d2') && t.value) { S.f.pr[t.id.slice(3)] = t.value; S.prv = null; render(); }
  else if (t.id === 'r_kind') { $('#r_hint').textContent = rHint(t.value); const rs = $('#r_restock'); if (rs) rs.checked = t.value === 'return'; }
  else if (t.id === 'imp_f' && t.files[0]) impRead(t.files[0]);
  else if (t.id === 'ck_res' && S.ck) S.ck.res = t.value;
  else if (t.id === 'ck_note' && S.ck) S.ck.note = t.value;
});

if ('serviceWorker' in navigator && !DEV && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
boot();
// test mode only: switch user without reloading (a reload rebuilds the in-browser database)
if (DEV) window.__app = { S, D, M, A, load, get sb() { return sb; }, get H() { return H; }, get EF() { return EF; }, hTables, efTables, debtOf,
  async login(l, pw = '123456') { closeSheet(); track.stop(); $('#gps').hidden = true; const { data, error } = await sb.auth.signInWithPassword({ email: `${l}@${CFG.loginDomain}`, password: pw }); if (error) throw error; S.sel.clear(); await start(data.user); } };
