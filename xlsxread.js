// Reads the first sheet of an .xlsx file into rows of cell text, with no library: an .xlsx is a zip of XML files,
// and the browser itself can inflate them (DecompressionStream).
const td = new TextDecoder();

async function unzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("Bu Excel (.xlsx) fayl emas");
  const files = new Map(), n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error('Fayl buzilgan');
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files.set(td.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/^\/+/, ''), { method, size, off });
    p += 46 + nl + xl + cl;
  }
  return async name => {
    const f = files.get(name); if (!f) return null;
    const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(s, s + f.size);
    if (f.method === 0) return td.decode(data);
    if (f.method !== 8) throw new Error("Faylni o'qib bo'lmadi (siqish usuli " + f.method + ')');
    let z; try { z = new DecompressionStream('deflate-raw'); } catch (e) { throw new Error("Bu brauzer Excel faylni o'qiy olmaydi. Yangi Chrome, Edge yoki Safari'da oching."); }   // (none at all, or one that does not know this kind)
    return td.decode(await new Response(new Blob([data]).stream().pipeThrough(z)).arrayBuffer());
  };
}

const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el, name) => [...el.getElementsByTagNameNS('*', name)];
// "AB12" -> 27 (0-based column)
const col = ref => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
// a shared or inline string: all its text runs, without phonetic hints
const text = el => kids(el, 't').filter(t => t.parentElement?.localName !== 'rPh').map(t => t.textContent).join('');

export async function readXlsx(buf) {
  const get = await unzip(buf);
  let path = 'xl/worksheets/sheet1.xml';
  const wb = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = kids(xml(wb), 'sheet')[0], rid = first && (first.getAttribute('r:id') || [...first.attributes].find(a => a.localName === 'id')?.value);
    const rel = rid && kids(xml(rels), 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) { const t = rel.getAttribute('Target'); path = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
  }
  const sheet = await get(path); if (!sheet) throw new Error("Faylda jadval topilmadi");
  const ssx = await get('xl/sharedStrings.xml'), ss = ssx ? kids(xml(ssx), 'si').map(text) : [];
  const doc = xml(sheet); if (doc.getElementsByTagName('parsererror').length) throw new Error('Fayl buzilgan');
  const rows = [];
  for (const r of kids(doc, 'row')) {
    const out = []; let next = 0;
    for (const c of kids(r, 'c')) {
      const ref = c.getAttribute('r'), i = ref ? col(ref) : next; next = i + 1;
      const t = c.getAttribute('t'), v = kids(c, 'v')[0]?.textContent ?? '';
      let val;
      if (t === 's') val = ss[+v] ?? '';
      else if (t === 'inlineStr') val = text(c);
      else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else if (t === 'str' || t === 'e' || t === 'd') val = v;
      else val = /e/i.test(v) && Number.isFinite(+v) ? String(+v) : v; // a long number written as 9.98E11
      out[i] = val.trim();
    }
    const ri = +r.getAttribute('r') - 1;
    rows[Number.isInteger(ri) && ri >= 0 ? ri : rows.length] = Array.from(out, x => x ?? '');
  }
  return Array.from(rows, x => x ?? []);
}
