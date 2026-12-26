// Turns the text of a filings file into { company, records } or a plain-language error. No DOM here.
export const MAX_BYTES = 5e6;

// Finds where JSON stops being valid, the same way in every browser.
export function findJsonError(src) {
  let i = 0;
  const bad = () => { throw i; };
  const ws = () => { while (/[\s\uFEFF]/.test(src[i] ?? 'x')) i++; };
  const re = (r) => { r.lastIndex = i; const m = r.exec(src); if (!m) bad(); i += m[0].length; };
  const str = () => re(/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y);
  const list = (close, item) => {
    i++; ws();
    if (src[i] === close) { i++; return; }
    for (;;) { item(); ws(); if (src[i] === ',') { i++; ws(); } else if (src[i] === close) { i++; return; } else bad(); }
  };
  const value = () => {
    ws();
    const c = src[i];
    if (c === '{') list('}', () => { ws(); str(); ws(); if (src[i] !== ':') bad(); i++; value(); });
    else if (c === '[') list(']', value);
    else if (c === '"') str();
    else re(/true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y);
  };
  try { value(); ws(); if (i < src.length) bad(); return null; }
  catch (e) { if (typeof e !== 'number') return { line: 1, text: '' }; }
  const lines = src.split(/\r?\n/);
  let line = src.slice(0, i).split('\n').length;
  return { line, text: (lines[line - 1] ?? '').trim().slice(0, 120), atEnd: src.slice(i).trim() === '' };
}

export function readFile(text) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  if (!src.trim()) return fail('This file is empty', 'There is nothing in it to read. Choose a filings file that ends in .json.', undefined, 'empty');
  if (src.length > MAX_BYTES) return fail('This file is too big', 'We can read files up to 5 MB. Try exporting one company at a time.');
  let data;
  try { data = JSON.parse(src); } catch {
    const at = findJsonError(src);
    if (!/^\s*[[{]/.test(src)) return fail('This isn’t a filings file', 'We can only read .json files. PDFs, spreadsheets and pictures won’t open here.', undefined, 'unsupported');
    if (!at || at.atEnd) return fail('This file is cut short', 'It stops before the end, so part of it may not have downloaded. Export it again and reopen it.');
    return fail(`We can’t read past line ${at.line}`, 'A comma, quote or bracket is missing on this line or the one above it. Fix that and open the file again.', at.text);
  }
  const rows = Array.isArray(data) ? data : data?.filings;
  if (!Array.isArray(rows)) return fail('We can’t find any filings in this file', 'It should have a list called “filings”. Check that you exported the filings and not a summary.');
  const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return { ok: true, company: str(data.company) ?? 'Unnamed company', unnamed: !str(data.company), industry: str(data.industry), note: str(data.note), rows };
}
const fail = (title, body, snippet, kind = 'invalid') => ({ ok: false, kind, title, body, snippet });

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const showDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

export function readDate(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let y, m, d, odd = false, unsure = false, x;
  if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(s))) [, y, m, d] = x;
  else if ((x = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s))) { [, y, m, d] = x; odd = true; }
  else if ((x = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) { [, d, m, y] = x; odd = true; unsure = +d <= 12 && d !== m; }
  else return null;
  const t = new Date(Date.UTC(+y, +m - 1, +d));
  if (+y < 1850 || t.getUTCFullYear() !== +y || t.getUTCMonth() !== +m - 1 || t.getUTCDate() !== +d) return null;
  return { iso: t.toISOString().slice(0, 10), odd, unsure };
}

export const fyLabel = (start) => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
export const fyOfDate = (iso) => { const [y, m] = iso.split('-').map(Number); return m >= 4 ? y : y - 1; };
export function readFY(v) {
  const m = /^\s*(?:FY\s*)?(\d{4})\s*[-/–]\s*(\d{2}|\d{4})\s*$/i.exec(v ?? '');
  if (!m) return null;
  const s = +m[1], e = m[2].length === 2 ? +m[2] : +m[2] % 100;
  return s >= 1850 && s <= 2200 && (s + 1) % 100 === e ? s : null;
}
const UNITS = { rupee: 1, rupees: 1, inr: 1, rs: 1, thousand: 1e3, thousands: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, million: 1e6, millions: 1e6, crore: 1e7, crores: 1e7 };
export const readUnit = (u) => (typeof u === 'string' && UNITS[u.trim().toLowerCase()]) || null;
export function readNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/^\((.+)\)$/, '-$1').replace('−', '-'); // accountants write a loss in brackets
  if (/^-?[\d,]*\.?\d+$/.test(s)) return Number(s.replace(/,/g, ''));
  return null;
}
