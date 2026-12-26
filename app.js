import CFG from './config.js';
import { $, fm, amt, DEV, S, D, M, A, TYPED, CHANGED, MONEY } from './base.js';
import { sb, closeSheet, track, debtOf, load, boot, start, guard, ALL, NET, theMap } from './core.js';
import './clients.js';
import './orders.js';
import './returns.js';
import './routes.js';
import './cash.js';
import './stock.js';
import './sanoq.js';
import './equip.js';
import './staff.js';
import './oylik.js';
import './promos.js';
import './plan.js';
import { H, hTables, EF, efTables } from './reports.js';
import './settings.js';
// every button is pressed through the guard of the map (core.js): a window that looks at a list it has not named is found. S.next is what ready() gave to the window that opens now
for (const [k, f] of Object.entries(A)) A[k] = (...a) => { S.pressed = k; S.next = null; return guard(k, () => f(...a)); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.id ?? '', b, e); } });
// under a money field: how much was understood («= 500 000 so'm»), so a slip is seen before it is saved
function sumHint(t) {
  const v = t.value.trim(), a = amt(v); let h = t.parentElement.querySelector('.sumh');
  if (!h) { h = document.createElement('small'); h.style.cssText = 'display:block;font-size:12px;margin-top:2px'; t.after(h); }
  h.className = 'sumh ' + (v !== '' && !Number.isFinite(a) ? 'red' : 'mut');
  h.textContent = v === '' ? '' : Number.isFinite(a) ? `= ${fm(a)} so'm` : "Summani to'g'ri yozing: 500000 yoki 500 000";
}
// a field works by the selector its section gave it (base.js: typing, changing)
const fieldOf = (l, t) => Object.keys(l).find(k => t.matches?.(k));
document.addEventListener('input', e => { const t = e.target; if (t.matches?.(Object.keys(MONEY).join(', '))) sumHint(t); TYPED[fieldOf(TYPED, t)]?.(t); });
document.addEventListener('change', async e => { const t = e.target; return CHANGED[fieldOf(CHANGED, t)]?.(t); });

if ('serviceWorker' in navigator && !DEV && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
boot();
// test mode only: switch user without reloading (a reload rebuilds the in-browser database)
if (DEV) window.__app = { S, D, M, A, load, ALL, NET, map: theMap, get sb() { return window.__sb; }, get H() { return H; }, get EF() { return EF; }, hTables, efTables, debtOf,
  async login(l, pw = '123456') { closeSheet(); track.stop(); $('#gps').hidden = true; const { data, error } = await sb.auth.signInWithPassword({ email: `${l}@${CFG.loginDomain}`, password: pw }); if (error) throw error; S.sel.clear(); await start(data.user); } };
