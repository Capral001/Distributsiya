import { $, esc, today, dFull, opts, S, D, HAS, M, VIEWS, buttons, writes, loaders, typing, changing } from './base.js';
import { sb, forFile, isBoss, sName, cName, errText, noTbl, q, all, write, wPick, wDay, toast, ask, openSheet, closeSheet, shHead, busy, fileSheet, saved, ready, render } from './core.js';
import { shopPick } from './clients.js';
// equipment standing at a shop, on its card
function eqOfShop(cid, give) {
  const l = D.equip.filter(e => e.client_id === cid && e.state !== 'off'); if (!l.length && !give) return '';
  return `<div class="fld"><span>Jihozlar</span><div>${l.length ? '' : '<span class="mut">Berilmagan</span>'}${l.map(e => `${isBoss() ? `<a href="#jihoz" data-a="eqOpen" data-id="${esc(e.id)}">` : ''}<b>${esc(e.name)}</b>${isBoss() ? '</a>' : ''}${e.serial ? ` <small>№ ${esc(e.serial)}</small>` : ''} <span class="bdg ${EQS[e.state][0]}">${EQS[e.state][1]}</span>${e.since ? ` <small class="mut">${dFull(e.since)} dan</small>` : ''}`).join('<br>')}${give ? ` <button class="btn sm" data-a="eqGive" data-id="${esc(cid)}">Jihoz berish</button>` : ''}</div></div>`;
}
/* ---------- equipment given to shops (stage 9) ---------- */
const EQS = { ok: ['ok', 'Soz'], broken: ['bad', 'Buzilgan'], lost: ['bad', "Yo'qolgan"], off: ['', 'Hisobdan chiqarilgan'] };
const eqWhere = e => e.client_id ? cName(e.client_id) : 'Omborda';
S.f.eq = { q: '', where: '', st: '' };
VIEWS.jihoz = {
  need: 'eq',
  html() {
    const f = S.f.eq, ql = f.q.trim().toLowerCase(), live = D.equip.filter(e => e.state !== 'off');
    const l = D.equip.filter(e => (!f.where || (f.where === 'wh' ? !e.client_id : !!e.client_id)) && (f.st ? e.state === f.st : e.state !== 'off')
      && (!ql || [e.name, e.serial, eqWhere(e)].some(v => (v || '').toLowerCase().includes(ql))));
    const bad = live.filter(e => e.state === 'broken' || e.state === 'lost').length;
    return `<div class="vh"><h1>Jihozlar</h1><button class="btn" data-a="eqXls">Excel'ga</button><button class="btn pri" data-a="eqNew">+ Jihoz</button></div>
      <section class="kpis"><div class="kpi"><span>Do'konlarda</span><b class="acc">${live.filter(e => e.client_id).length}</b><small>${new Set(live.filter(e => e.client_id).map(e => e.client_id)).size} ta do'konda</small></div>
      <div class="kpi"><span>Omborda</span><b>${live.filter(e => !e.client_id).length}</b></div><div class="kpi"><span>Buzilgan yoki yo'qolgan</span><b class="${bad ? 'red' : ''}">${bad}</b></div></section>
      <div class="tools"><input type="search" id="eq_q" value="${esc(f.q)}" placeholder="Nomi, seriya raqami yoki do'kon" aria-label="Qidirish">
        <select id="eq_w" aria-label="Qayerda">${opts([['shop', "Do'konlarda"], ['wh', 'Omborda']], f.where, 'Hamma joyda')}</select>
        <select id="eq_st" aria-label="Holat">${opts(Object.entries(EQS).map(([k, v]) => [k, v[1]]), f.st, "Hisobdagilar (hammasi)")}</select></div>
      ${l.length ? `<table class="stack"><thead><tr><th>Jihoz</th><th>Seriya raqami</th><th>Qayerda</th><th>Qachondan</th><th>Holat</th></tr></thead><tbody>
      ${l.map(e => `<tr class="click" data-a="eqOpen" data-id="${esc(e.id)}"><td><b>${esc(e.name)}</b>${e.note ? `<br><small class="mut">${esc(e.note)}</small>` : ''}</td><td>${esc(e.serial || '—')}</td><td>${esc(eqWhere(e))}</td><td>${e.since ? dFull(e.since) : '—'}</td><td><span class="bdg ${EQS[e.state][0]}">${EQS[e.state][1]}</span></td></tr>`).join('')}</tbody></table>`
      : `<p class="empty">${D.equip.length ? 'Topilmadi' : "Hali jihoz yozilmagan: «+ Jihoz» bilan qo'shing yoki do'kon kartasida «Jihoz berish»ni bosing"}</p>`}
      <p class="mut" style="font-size:13px">Do'konlarga berilgan muzlatkich, kuler, stellaj va boshqa jihozlar: qaysi biri qayerda, qachondan va holati. Har bir ko'chirish tarixda qoladi. Agent va dostavshik do'kon kartasida shu do'kondagi jihozlarni ko'radi.</p>`;
  },
};
// one sheet for a new piece of equipment (cid: given straight to that shop) and for an existing one: its data, a move, its history
function eqSheet(id, cid = '') {
  if (id && !ready(() => eqSheet(id, cid), isBoss() ? ['eq'] : [], [], null, ['eq'])) return;
  const e = id ? D.equip.find(x => x.id === id) : { name: '', serial: '', state: 'ok', note: '', client_id: cid || null }; if (!e) return;
  const where = e.client_id ? [[e.client_id, cName(e.client_id)]] : [];
  openSheet(`${shHead(id ? e.name : 'Yangi jihoz')}<div class="sh-b">
    <div class="row2"><label class="fld"><span>Nomi</span><input id="eq_n" value="${esc(e.name)}" placeholder="masalan: Muzlatkich Ake 300 L"></label><label class="fld"><span>Seriya raqami</span><input id="eq_s" value="${esc(e.serial || '')}"></label></div>
    <div class="row2"><label class="fld"><span>Holati</span><select id="eq_state">${opts(Object.entries(EQS).map(([k, v]) => [k, v[1]]), e.state)}</select></label><label class="fld"><span>Izoh</span><input id="eq_note" value="${esc(e.note || '')}"></label></div>
    ${id ? `<p style="margin:0">Hozir: <b>${esc(eqWhere(e))}</b>${e.since ? `, ${dFull(e.since)} dan` : ''}</p>
      <div class="fld"><span>Ko'chirish</span><input id="eq_cq" placeholder="Do'kon nomi, manzil yoki telefon bo'yicha qidirish"${e.client_id ? '' : ''}>
        <select id="eq_c">${opts(e.client_id ? [['-', 'Omborga qaytarish']] : [], '', e.client_id ? 'Qayerga — tanlang' : "Do'konni qidiring")}</select></div>
      <div class="row2"><label class="fld"><span>Sana</span><input type="date" id="eq_d" value="${today()}" max="${today()}"></label><label class="fld"><span>Ko'chirish izohi</span><input id="eq_mn" placeholder="masalan: do'kon yopildi"></label></div>
      <div><button class="btn" data-a="eqMove" data-id="${esc(id)}">Ko'chirish</button></div>
      <div class="fld"><span>Tarix</span><div id="eq_hist" class="mut">Yuklanmoqda…</div></div>`
    : `<div class="fld"><span>Qayerda</span><input id="eq_cq" placeholder="Do'kon nomi bo'yicha qidirish (bo'sh — omborda)"><select id="eq_c">${opts(where, e.client_id || '', 'Omborda')}</select></div>
      <label class="fld"><span>Qachondan</span><input type="date" id="eq_d" value="${today()}" max="${today()}"></label>`}</div>
    <div class="sh-f">${id && S.role === 'rahbar' ? `<button class="btn danger" data-a="eqDel" data-id="${esc(id)}">O'chirish</button>` : ''}<span class="tot"></span><button class="btn" data-a="close">Bekor</button><button class="btn pri" data-a="eqSave" data-id="${esc(id || '')}">Saqlash</button></div>`);
  if (id) { S.was = e; eqHist(id); }
}
async function eqHist(id) {
  try {
    const l = await q(sb.from('equipment_moves').select('*').eq('equipment_id', id).order('date', { ascending: false }).order('created_at', { ascending: false }));
    const box = $('#eq_hist'); if (!box) return;
    const st = k => EQS[k]?.[1] || k || '';
    box.innerHTML = l.length ? `<table class="stack"><thead><tr><th>Sana</th><th>Qayerdan</th><th>Qayerga</th><th>Holat</th><th>Izoh</th><th>Kim</th></tr></thead><tbody>${l.map(m => `<tr><td>${dFull(m.date)}</td><td>${m.from_client ? esc(cName(m.from_client)) : 'Ombor'}</td><td>${m.to_client ? esc(cName(m.to_client)) : 'Ombor'}</td><td>${esc(st(m.state))}</td><td>${esc(m.note || '')}</td><td>${m.created_by ? esc(sName(m.created_by)) : '—'}</td></tr>`).join('')}</tbody></table>` : "Yozuv yo'q";
  } catch (e) { const box = $('#eq_hist'); if (box) box.textContent = errText(e); }
}
async function eqXls(btn) {
  await busy(btn, async () => {
    const { xlsx } = await import('./xlsx.js'); await forFile('eq', 'clients', 'staff');
    const rows = [['Jihoz', 'Seriya raqami', 'Qayerda', 'Agent', 'Qachondan', 'Holat', 'Izoh'], ...D.equip.map(e => { const c = e.client_id ? M.clients.get(e.client_id) : null; return [e.name, e.serial || '', eqWhere(e), c?.agent_id ? sName(c.agent_id) : '', e.since ? dFull(e.since) : '', EQS[e.state][1], e.note || '']; })];
    fileSheet(await xlsx([{ name: 'Jihozlar', rows }]), `Jihozlar_${today()}.xlsx`);
  });
}

/* ---------- the section's own kinds of writing, buttons, loaders and fields (base.js) ---------- */
const eqT = e => [e.name, e.serial && '№ ' + e.serial].filter(Boolean).join(', '), eqS = x => ({ Nomi: x.name, 'Seriya raqami': (x.serial || '').trim(), Holati: [x.state, EQS[x.state]?.[1]], Izoh: x.note || '' });
// where it stands now, and the words of its last move
const eqL = x => [...(x.equipment_moves || [])].sort((a, b) => a.created_at < b.created_at ? 1 : -1)[0];
const eqW = { t: 'Jihoz', tbl: 'equipment', rpc: 'equipment_save', lists: ['eq'], txt: eqT, see: x => ({ ...eqS(x), Qayerda: [x.client_id || '', x.client_id ? cName(x.client_id) : 'omborda'], Qachondan: wDay('since' in x ? x.since : x.date) }), open: id => eqSheet(id) };
writes({
  equip: { ...eqW, old: 'eqnew' },
  eqnew: { ...eqW, guess: 1 },   // what dist-v38 sent and does not know the fate of; to be taken away in the next version
  eqfix: { step: 1, t: "Jihozni o'zgartirish", tbl: 'equipment', rpc: 'equipment_save', arg: (w, old) => ({ p: { ...w.p, was: wPick(old, 'name serial state note') } }), lists: ['eq'], txt: eqT, see: eqS, open: id => eqSheet(id) },
  eqmove: { step: 1, t: "Jihozni ko'chirish", tbl: 'equipment', sel: '*, equipment_moves(*)', rpc: 'equipment_move_was', arg: (w, old) => ({ eid: w.id, ...w.p, was: wPick(old, 'client_id since') }), lists: ['eq'], txt: eqT, at: x => eqL(x)?.created_at, who: x => eqL(x)?.created_by,
    see: x => 'cid' in x ? { Qayerda: [x.cid || '', x.cid ? cName(x.cid) : 'omborda'], Sana: wDay(x.d), Izoh: x.note || '' } : { Qayerda: [x.client_id || '', x.client_id ? cName(x.client_id) : 'omborda'], Sana: wDay(x.since), Izoh: x.equipment_moves ? eqL(x)?.note || '' : undefined }, open: id => eqSheet(id) },
  eqdel: { step: 1, gone: 1, t: "Jihozni o'chirish", tbl: 'equipment', rpc: 'equipment_delete', arg: w => ({ eid: w.id }), lists: ['eq'], of: [() => D.equip, eqT] },
});
buttons({
  eqNew: () => eqSheet(''),
  eqGive: id => eqSheet('', id),
  eqOpen: id => eqSheet(id),
  eqXls: (id, b) => eqXls(b),
  eqSave: (id, b) => busy(b, async () => {
    const name = $('#eq_n').value.trim(); if (!name) return toast('Jihoz nomini yozing', 1);
    const p = { id: id || null, name, serial: $('#eq_s').value.trim() || null, state: $('#eq_state').value, note: $('#eq_note').value.trim() || null };
    if (!id) { p.client_id = $('#eq_c').value || null; p.date = $('#eq_d').value || null; }
    await write(id ? 'eqfix' : 'equip', { ...(id ? { id, old: S.was } : {}), c: p.client_id, p }, async () => { closeSheet(); toast(id ? 'Saqlandi' : "Jihoz qo'shildi"); await saved('eq'); render(); });
  }),
  eqMove: (id, b) => busy(b, async () => {
    const v = $('#eq_c').value; if (!v) return toast(D.equip.find(e => e.id === id)?.client_id ? "Qayerga ko'chirishni tanlang" : "Do'konni qidirib tanlang", 1);
    await write('eqmove', { id, c: v === '-' ? '' : v, p: { cid: v === '-' ? null : v, d: $('#eq_d').value || today(), note: $('#eq_mn').value.trim() || null }, old: S.was, ok: "Ko'chirildi" });
  }),
  eqDel: (id, b) => busy(b, async () => { const e = D.equip.find(x => x.id === id); if (!(await ask(`«${e?.name}» va uning tarixi o'chirilsinmi? Do'konda bo'lsa, «Ko'chirish» yoki holatini «Hisobdan chiqarilgan» qilish ma'qulroq.`))) return; await write('eqdel', { id, ok: "O'chirildi" }); }),
});
loaders({
  // equipment at shops (stage 9): every worker sees it, the office writes it
  eq: async () => {
    try { D.equip = await all(() => sb.from('equipment').select('*').order('created_at').order('id')); HAS.eq = true; }
    catch (e) { if (!noTbl(e)) throw e; console.warn('eq', e); D.equip = []; HAS.eq = false; }
  },
});
typing({
  '#eq_cq': t => { const e = D.equip.find(x => x.id === $('#sheet [data-a="eqSave"]')?.dataset.id); shopPick(t, $('#eq_c'), e ? 'Qayerga — tanlang' : 'Omborda', e?.client_id ? [['-', 'Omborga qaytarish']] : []); },
  '#eq_q': t => { S.f.eq.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(); const i = $('#eq_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); },
});
changing({
  '#eq_w, #eq_st': t => { S.f.eq[t.id === 'eq_w' ? 'where' : 'st'] = t.value; render(); },
});

export { eqOfShop, EQS, eqWhere };
