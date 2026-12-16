// The Sales Doctor shop list ("Клиенты → Экспорт → Версия 3") -> shops for the import_clients() function.
// Columns are found by their header, so their order does not matter. Balances are never read or sent.
const norm = s => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const COLS = {
  ext: ['ид клиента', 'id клиента'], name: ['название клиента', 'наименование клиента'], firm: ['название фирмы', 'юридическое название'],
  cat: ['категория клиента'], addr: ['адрес'], terr: ['территория'], land: ['ориентир'], phone: ['телефон'], contact: ['контактное лицо'],
  inn: ['инн'], code: ['код клиента'], status: ['статус'], agent: ['агент'], days: ['дни посишения', 'дни посещения'],
  drv: ['название экспедитора', 'экспедитор'], lat: ['широта'], lng: ['долгота'], channel: ['каналь сбыта', 'канал сбыта'], ctype: ['тип клиента'],
  pinfl: ['пинфл'], contract: ['договор №', 'договор'], account: ['р/с', 'расчетный счет', 'расчётный счёт'], bank: ['банк'], mfo: ['мфо'],
  oked: ['окэд', 'оквэд'], vat: ['регистрационный код плательщика ндс', 'ндс'], agent2: ['агент 2'], days2: ['дни посишения 2', 'дни посещения 2', 'дни 2'],
};
// a day by its first two letters: Russian short and full names, Uzbek names in Latin and Cyrillic letters
const RU_DAYS = { пн: 1, по: 1, вт: 2, ср: 3, чт: 4, че: 4, пт: 5, пя: 5, сб: 6, су: 6, вс: 7, во: 7, du: 1, se: 2, ch: 3, pa: 4, ju: 5, sh: 6, ya: 7,
  ду: 1, се: 2, чо: 3, па: 4, жу: 5, ша: 6, як: 7 };
// Sales Doctor's own Russian category names, in Uzbek like the rest of the app; other names stay as they are
const CAT_UZ = { 'розница': 'Chakana savdo', 'супермаркеты': 'Supermarket', 'супермаркет': 'Supermarket', 'оптовая торговля': 'Ulgurji savdo', 'опт': 'Ulgurji savdo' };
const catName = s => CAT_UZ[norm(s)] || s;

// the header row: the first of the top rows that names the shop id and the shop name
export function findHeader(rows) {
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const h = (rows[r] || []).map(norm), ix = {};
    for (const [k, names] of Object.entries(COLS)) { const i = h.findIndex(x => names.includes(x)); if (i >= 0) ix[k] = i; }
    if (ix.ext != null && ix.name != null) return { row: r, ix };
  }
  return null;
}
// "99891 957 22 72" -> "+998919572272"; several numbers in one cell stay several
export function phoneUz(s) {
  return String(s ?? '').split(/[,;/]+/).map(p => { const d = p.replace(/\D/g, ''); return d.length === 12 && d.startsWith('998') ? '+' + d : d.length === 9 ? '+998' + d : p.trim(); })
    .filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ');
}
// "1,3,5", "Пн, Ср", "Душанба" or a range "Пн-Пт" -> [1, 3, 5] (1 = Monday ... 7 = Sunday)
const dayOf = t => /^[1-7]$/.test(t) ? +t : RU_DAYS[t.slice(0, 2)] || 0;
export function daysOf(s) {
  const out = new Set(), v = norm(s);
  for (const [, a, b] of v.matchAll(/([0-9a-zа-яё]+)\s*[-–—]\s*([0-9a-zа-яё]+)/g)) {
    const x = dayOf(a), y = dayOf(b);
    if (x && y) for (let d = x, i = 0; i < 7; d = d % 7 + 1, i++) { out.add(d); if (d === y) break; }
  }
  for (const t of v.split(/[^0-9a-zа-яё]+/)) { const d = dayOf(t); if (d) out.add(d); }
  return [...out].sort((a, b) => a - b);
}
const coord = (s, lo, hi) => { const v = parseFloat(String(s ?? '').replace(',', '.')); return Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 1e6) / 1e6 : null; };
// a key that ignores case, spaces, apostrophes and the x/h, e/i spelling differences: "Yangi Hayot" = "Yangihayot"
export const nameKey = s => norm(s).replace(/[^a-zа-яё0-9]/g, '').replace(/x/g, 'h').replace(/e/g, 'i');

// rows of the sheet -> { shops, skipped } ; every shop: the fields of import_clients plus the Sales Doctor names to map
export function parseShops(rows) {
  const h = findHeader(rows);
  if (!h) throw new Error("Bu fayl Sales Doctor'ning mijozlar ro'yxatiga o'xshamaydi: «ИД клиента» va «Название клиента» ustunlari topilmadi. Sales Doctor'da «Экспорт → Версия 3» ni tanlang.");
  const g = (r, k) => h.ix[k] == null ? '' : String(r[h.ix[k]] ?? '').trim();
  const byId = new Map(); let skipped = 0, n = 0;
  for (const r of rows.slice(h.row + 1)) {
    const ext = g(r, 'ext'), name = g(r, 'name') || g(r, 'firm');
    if (!ext || !name) { if (r.some(x => String(x ?? '').trim())) skipped++; continue; }
    n++;
    const firm = g(r, 'firm'), lat = coord(g(r, 'lat'), 37, 46), lng = coord(g(r, 'lng'), 55, 74), ok = lat != null && lng != null;
    const req = {}; for (const k of ['pinfl', 'contract', 'account', 'bank', 'mfo', 'oked', 'vat', 'channel', 'code']) { const v = g(r, k); if (v && v !== '0') req[k] = v; }
    const inn = g(r, 'inn');
    byId.set(ext, {
      ext_id: ext, name, firm: norm(firm) === norm(name) ? '' : firm, category: catName(g(r, 'cat')), address: g(r, 'addr'), terr: g(r, 'terr'), landmark: g(r, 'land'),
      phone: phoneUz(g(r, 'phone')), contact: g(r, 'contact'), inn: inn === '0' ? '' : inn, ctype: g(r, 'ctype'), req,
      active: h.ix.status == null ? null : !/неактив|архив|заблок|удал|nofaol/.test(norm(g(r, 'status'))), // null: the file does not say
      sdAgent: g(r, 'agent'), days: daysOf(g(r, 'days')), sdAgent2: g(r, 'agent2'), days2: daysOf(g(r, 'days2')), sdDriver: g(r, 'drv'),
      lat: ok ? lat : null, lng: ok ? lng : null,
    });
  }
  // a shop listed twice keeps its last row
  return { shops: [...byId.values()], skipped, dup: n - byId.size };
}

// a Sales Doctor person -> a person here, when exactly one name fits ("Sultonov Bahodir" -> "Bahodir")
export function matchPerson(sdName, people) {
  const toks = s => norm(s).split(/[^a-zа-яё']+/).map(t => t.replace(/'/g, '')).filter(t => t.length >= 3);
  const a = toks(sdName); if (!a.length) return '';
  const hits = people.filter(p => { const b = toks(p.name); return b.length && (b.every(t => a.includes(t)) || a.every(t => b.includes(t))); });
  return hits.length === 1 ? hits[0].id : '';
}
// a Sales Doctor territory -> a territory already listed here, or itself as a new one
export function matchTerritory(sdName, names) {
  const k = nameKey(sdName); return names.find(n => nameKey(n) === k) || sdName;
}
// a shop and the chosen mappings -> one row for import_clients
export function toRow(s, map) {
  return { ext_id: s.ext_id, name: s.name, firm: s.firm, category: s.category, district: s.terr ? (map.terr.get(s.terr) ?? s.terr) : '', address: s.address, landmark: s.landmark,
    phone: s.phone, contact: s.contact, inn: s.inn, ctype: s.ctype, req: s.req, active: s.active,
    agent_id: map.agent.get(s.sdAgent) || null, sd_agent: s.sdAgent || null, visit_days: s.days,
    agent2_id: map.agent.get(s.sdAgent2) || null, sd_agent2: s.sdAgent2 || null, visit_days2: s.days2,
    driver_id: map.driver.get(s.sdDriver) || null, lat: s.lat, lng: s.lng };
}
