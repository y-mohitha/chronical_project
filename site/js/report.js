// Builds the PDF in the browser from the same story the page shows. Loaded only when someone asks for it.
import { money, words, cap, trim } from './story.js';
import { showDate } from './read.js';
import { margin } from './chronicle.js';
import { REVIEW, MEANING, STATUSES, doubted } from './validate.js';
import { HINDI, LETTERS, addHindi, letters } from './hindi.js';

const NAVY = '#101d35', BLUE = '#4169a8', SKY = '#bdd5f0', ICE = '#eef3fa', ORCHID = '#9854ad', LIT = '#d9a4e8', INK = '#101d35', TEXT = '#3b475c', MUTED = '#586478', RULE = '#cfd8e5', LOSS = '#b8331f', WHITE = '#fffffe';
const KIND = { reported: 'Reported', calculated: 'Calculated', reading: 'Our reading', missing: 'Not available' };
const W = 210, H = 297, M = 20, CW = W - 2 * M;
const has = new RegExp(`[^\\u0020-\\u017f\\u2013\\u2014\\u2018\\u2019\\u201c\\u201d\\u2026\\u20b9\\u2212${LETTERS}]`, 'g');
const t = (s) => String(s ?? '').replace(/[\n\t]+/g, ' ').replace(has, '?');
const pc = (v) => `${trim(v, 1).replace(/^-0$/, '0').replace('-', '−')}%`;
let library, fonts;
const script = () => (library ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { library = null; no(new Error('jsPDF did not load')); }; document.head.append(s); }));
async function bytes(name) { const r = await fetch(`fonts/report/${name}.ttf`); if (!r.ok) throw new Error(`${name} did not load`); return r.arrayBuffer(); }
const base64 = (buffer) => { const b = new Uint8Array(buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const font = async (name) => base64(await bytes(name));

/** The cover picture: one strip of the photograph per year, as tall as that year's revenue. */
async function coverPicture(S, pic) {
  const i = new Image(); i.src = pic.src; await i.decode();
  const c = document.createElement('canvas'); c.width = 1260; c.height = 960; const g = c.getContext('2d'), n = S.years.length, top = Math.max(...S.withFigures.map((y) => y.rev), 0);
  const k = Math.max(c.width / i.naturalWidth, c.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k, put = () => g.drawImage(i, (c.width - w) / 2, (c.height - h) / 2, w, h);
  g.fillStyle = NAVY; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = top ? 0.2 : 0.8; put(); g.globalAlpha = 1;
  g.beginPath(); S.years.forEach((y, j) => { if (y.rev && top) { const bh = (y.rev / top) * c.height * 0.94; g.rect(((j + 0.05) / n) * c.width, c.height - bh, (0.9 / n) * c.width, bh); } }); g.clip(); put();
  return c.toDataURL('image/jpeg', 0.82);
}
const nice = (v, n) => { const r = v / n, p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= r * 0.999); };

export async function makeReport({ brand, S, book, tell, cover, scene }) {
  const JsPDF = await script(); fonts ??= Promise.all(['display', 'text', 'strong'].map(font)); let files; try { files = await fonts; } catch (e) { fonts = null; throw e; }
  const d = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
  ['display', 'text', 'strong'].forEach((n, i) => { d.addFileToVFS(`${n}.ttf`, files[i]); d.addFont(`${n}.ttf`, n, 'normal'); });
  if (HINDI.test(JSON.stringify([S.company, S.industry, S.note, S.records.map((r) => r.raw)]))) await addHindi(d, bytes, base64);
  d.setProperties({ title: HINDI.test(S.company) ? `Company report: ${brand}` : `${t(S.company)}: ${brand}`, author: brand, subject: 'A company report made from its filings' });
  let y = 0;
  const set = (f, size, color) => { d.setFont(f, 'normal'); d.setFontSize(size); d.setTextColor(color); };
  const lh = (size, k = 1.4) => size * 0.3528 * k;
  const page = () => { d.addPage(); y = M; };
  const need = (h) => { if (y + h > H - 20) page(); };
  const write = (s, { f = 'text', size = 10, color = TEXT, x = M, w = CW, k = 1.4, after = 0 } = {}) => { set(f, size, color); for (const l of d.splitTextToSize(t(s), w)) { need(lh(size, k)); set(f, size, color); d.text(l, x, y + lh(size) * 0.72); y += lh(size, k); } y += after; };
  const tall = (s, size, w, f = 'text', k = 1.4) => { set(f, size, TEXT); return d.splitTextToSize(t(s), w).length * lh(size, k); };
  const title = (s) => { page(); write(s, { f: 'display', size: 30, color: INK, k: 1.08, after: 7, w: CW }); };
  const rule = (c = RULE) => { d.setDrawColor(c); d.setLineWidth(0.2); d.line(M, y, W - M, y); };
  const src = (recs) => { const n = (recs ?? []).filter(Boolean).map((r) => r.name); return n.length ? `Source: ${n.slice(0, 8).join(', ')}${n.length > 8 ? ` and ${n.length - 8} more` : ''}` : ''; };
  const w = S.withFigures, a = w[0], b = w.at(-1), dates = S.records.filter((r) => r.date && !r.bad).map((r) => r.date).sort();

  const tiny = (v) => (Math.abs(v) >= 1e12 ? money(v).replace(/crore/g, 'cr').replace(/lakh/g, 'L') : money(v));
  // Cover
  d.setFillColor(NAVY); d.rect(0, 0, W, H, 'F');
  set('strong', 13, LIT); d.text(brand, M, 24);
  set('text', 10, SKY); d.text('Company report', W - M, 24, { align: 'right' });
  set('display', 46, WHITE); const hl = d.splitTextToSize(t(cover.headline), CW).slice(0, 4); d.text(hl, M, 52, { lineHeightFactor: 1.02 });
  let cy = 52 + hl.length * 16.6; set('strong', 12, WHITE); const nm = d.splitTextToSize(t(S.company), CW).slice(0, 4); d.text(nm, M, cy + 2, { lineHeightFactor: 1.35 }); cy += nm.length * 5.8;
  set('text', 11, SKY); d.text(dates.length ? `Filings from ${showDate(dates[0])} to ${showDate(dates.at(-1))}` : 'The filings have no date we can read', M, cy + 3);
  const top = Math.max(cy + 14, 128), ph = H - 40 - top;
  try { d.addImage(await coverPicture(S, scene.hero), 'JPEG', 0, H - 32 - ph, W, ph); } catch { d.setFillColor(BLUE); w.forEach((v) => { const i = S.years.indexOf(v), bh = (v.rev / Math.max(...w.map((q) => q.rev), 1)) * ph; d.rect((W / S.years.length) * (i + 0.05), H - 32 - bh, (W / S.years.length) * 0.9, bh, 'F'); }); }
  const every = Math.ceil(S.years.length / 10); set('text', 8, SKY); S.years.forEach((v, i) => { if (i % every === 0) d.text(v.label, Math.max(9, (W / S.years.length) * (i + 0.5)), H - 27, { align: 'center' }); });
  set('text', 7.5, SKY); d.text(`${w.length ? 'Each strip of the photograph is one year’s revenue. ' : ''}Illustrative picture, not this company.`, M, H - 14); d.text(`Made on ${showDate(S.today)}`, W - M, H - 14, { align: 'right' });

  // Overview and summary
  title('The company in one minute');
  write(cover.line, { f: 'display', size: 17, color: INK, k: 1.3, after: 5 });
  if (S.summary) write(S.summary, { size: 11, k: 1.55, after: 7 });
  if (b) {
    const m = margin(b), cells = [[`Revenue, ${b.label}`, money(b.rev), INK], [b.pro < 0 ? 'Loss' : 'Profit', money(Math.abs(b.pro)), b.pro < 0 ? LOSS : INK], ...(m == null ? [] : [['Profit margin', pc(m), m < 0 ? LOSS : INK]])];
    d.setFillColor(ICE); d.rect(M, y, CW, 27, 'F'); cells.forEach(([l, v, c], i) => { const x = M + 6 + (i * (CW - 6)) / 3; set('text', 8.5, MUTED); d.text(l, x, y + 9); let z = 16; set('strong', z, c); while (z > 7 && d.getTextWidth(v) > 52) set('strong', (z -= 0.5), c); d.text(v, x, y + 18.5); }); y += 37;
  }
  const now = S.board.filter((p) => !p.to).map((p) => p.name);
  for (const [k, v] of [['Name', S.company], ['Industry', S.industry ?? 'Not stated in the file'], ['Filings used', `${S.usedCount} of ${S.records.length}`], ['Accounts used', w.length ? `${w.length} of ${S.years.length} years, ${a.label} to ${b.label}` : doubted(S) ? 'None we can confirm' : 'None'], ['Directors today', now.join(', ') || 'None on record'], ['To check', S.open ? `${cap(words(S.open))} ${S.open === 1 ? 'finding' : 'findings'}, explained later in this report` : 'Nothing']]) {
    const h = Math.max(9, tall(v, 10, CW - 48) + 4); need(h); rule(); set('strong', 9.5, INK); d.text(k, M, y + 6); set('text', 10, TEXT); d.text(d.splitTextToSize(t(v), CW - 48), M + 48, y + 6, { lineHeightFactor: 1.4 }); y += h;
  }
  rule();
  if (w.length) {
    if (S.years.length <= 11) { y += 9; need(20 + S.years.length * 8.4); write('Every year in figures', { f: 'display', size: 16, color: INK, after: 2 }); } else title('Every year in figures');
    const cols = [M, 76, 101, 135, 160, W - M], head = () => { set('strong', 8.5, MUTED); ['Year', 'Revenue', 'Growth', 'Profit', 'Margin', 'Status'].forEach((h, i) => d.text(h, i ? cols[i] : M, y + 4, { align: i ? 'right' : 'left' })); y += 7; }; head();
    for (const v of S.years) { if (y + 9 > H - 20) { page(); head(); } rule(); const m = margin(v); set('strong', 9.5, INK); d.text(v.label, M, y + 6); if (v.rev == null) { set('text', 9.5, MUTED); d.text('Left blank', cols[1], y + 6, { align: 'right' }); } else { set('text', 9.5, TEXT); d.text(tiny(v.rev), cols[1], y + 6, { align: 'right' }); d.text(v.growth == null ? 'Not known' : pc(v.growth).replace(/crore/g, 'cr').replace(/lakh/g, 'L'), cols[2], y + 6, { align: 'right' }); set('text', 9.5, v.pro < 0 ? LOSS : TEXT); d.text(tiny(v.pro), cols[3], y + 6, { align: 'right' }); d.text(m == null ? 'Not known' : pc(m).replace(/crore/g, 'cr').replace(/lakh/g, 'L'), cols[4], y + 6, { align: 'right' }); } if (v.status) { set('strong', 8.5, v.status === REVIEW ? LOSS : v.rev == null ? MUTED : INK); d.text(v.status, cols[5], y + 6, { align: 'right' }); } y += 8.4; }
    rule(); y += 2; if (S.years.some((v) => v.missing)) write('Only Accepted and Revised years count towards growth, margins and conclusions. The others are explained under Behind the Numbers.', { size: 8.5, color: MUTED });
  }

  // Figures
  if (w.length) {
    title('Revenue and profit');
    const L = M + 22, R = W - M, bw = (R - L) / S.years.length, x = (i) => L + bw * (i + 0.5), wide = bw > 14.5;
    const axis = (lo, hi, y0, h, n) => { const s = nice(hi - lo || 1, n), A = Math.floor(lo / s + 1e-9) * s, B = Math.ceil(hi / s - 1e-9) * s || s, Y = (v) => y0 + h - ((v - A) / (B - A)) * h; for (let v = A; v <= B + s / 1e3; v += s) { const z = Math.abs(v) < s / 1e3; d.setDrawColor(z ? INK : RULE); d.setLineWidth(z ? 0.4 : 0.15); d.line(L, Y(v), R, Y(v)); set('text', 7, MUTED); d.text(tiny(z ? 0 : v), L - 2, Y(v) + 1, { align: 'right' }); } return Y; };
    const gap = (y0, h) => S.years.forEach((v, i) => { if (v.missing) { d.setFillColor(ICE); d.rect(L + bw * i + 0.6, y0, bw - 1.2, h, 'F'); if (bw > 7) { set('text', 7, MUTED); d.text(v.status, x(i) + 1, y0 + h / 2 + 9, { angle: 90 }); } } });
    write('Revenue', { f: 'strong', size: 10, color: INK, after: 3 }); let y0 = y; gap(y0, 78); let Y = axis(0, Math.max(...w.map((v) => v.rev), 1), y0, 78, 4);
    d.setDrawColor(BLUE); d.setLineWidth(0.8); S.years.forEach((v, i) => { const q = S.years[i + 1]; if (v.rev != null && q?.rev != null) d.line(x(i), Y(v.rev), x(i + 1), Y(q.rev)); });
    S.years.forEach((v, i) => { if (v.rev == null) return; d.setFillColor(BLUE); d.circle(x(i), Y(v.rev), wide ? 1.3 : 0.8, 'F'); if (wide) { const q = S.years[i + 1]?.rev, up = i && q != null && Y(v.rev) - Y(q) > 5; set('strong', 7, INK); d.text(tiny(v.rev), up ? x(i) + 1.5 : x(i), Y(v.rev) - 3, { align: up ? 'right' : 'center' }); } });
    y = y0 + 88; write('Profit and loss, on its own scale', { f: 'strong', size: 10, color: INK, after: 3 }); y0 = y; gap(y0, 52); Y = axis(Math.min(0, ...w.map((v) => v.pro)), Math.max(0, ...w.map((v) => v.pro)), y0, 52, 3);
    S.years.forEach((v, i) => { if (!v.pro) return; const p = Y(v.pro), z = Y(0); d.setFillColor(v.pro < 0 ? LOSS : ORCHID); d.rect(x(i) - bw * 0.3, Math.min(p, z), bw * 0.6, Math.abs(p - z), 'F'); if (wide) { set('strong', 7, v.pro < 0 ? LOSS : INK); d.text(tiny(v.pro), x(i), v.pro < 0 ? p + 3.4 : p - 1.4, { align: 'center' }); } });
    set('text', 7.5, MUTED); const st = Math.ceil(9 / bw); S.years.forEach((v, i) => { if (i % st === 0) d.text(bw > 13 ? v.label : `’${v.label.slice(-2)}`, x(i), y0 + 60, { align: 'center' }); }); y = y0 + 68;
  }

  // Timeline
  title('Year by year');
  for (const v of S.years) {
    const chapter = book.whole && book.list.find((c) => c.years[0] === v), ev = v.events.slice(0, 8), x = M + 34, cw = CW - 34;
    if (chapter) { need(26); y += 0.5; write(chapter.name, { f: 'display', size: 14, color: INK, k: 1.2, after: 1 }); }
    need(tall(v.title, 10.5, cw, 'strong') + tall(v.text, 9.5, cw) + Math.min(ev.length, 2) * 5 + 8); rule(); y += 2.6;
    set('strong', 10.5, v.missing || v.pro < 0 ? LOSS : BLUE); d.text(v.label, M, y + 3.7);
    write(v.title, { f: 'strong', size: 10.5, color: INK, x, w: cw }); write(v.text, { size: 9.5, x, w: cw, after: 1 });
    for (const e of ev) { need(5); set('text', 8, MUTED); d.text(showDate(e.date), x, y + 3); write(e.text, { size: 8.5, x: x + 24, w: cw - 24 }); }
    if (v.events.length > 8) write(`And ${v.events.length - 8} more.`, { size: 8.5, x: x + 24, w: cw - 24 }); y += 2.2;
  }

  // Findings
  title('Behind the Numbers');
  write(S.checks.length || S.left.length ? 'What looked wrong in the filings, and what we did about it.' : 'The filings agree with each other, so every figure is accepted.', { size: 11, after: 4 });
  for (const k of STATUSES) { const n = S.years.filter((v) => v.status === k).length; if (n) write(`${k}, ${n} ${n === 1 ? 'year' : 'years'}. ${MEANING[k]}`, { size: 9.5, color: INK }); } y += 5;
  for (const c of S.checks) {
    const s = src(c.recs); need(tall(c.title, 13, 130, 'display') + tall(c.why, 9.5, CW) + 22); rule(INK); y += 4; const y1 = y;
    write(c.title, { f: 'display', size: 13, color: INK, w: 130, k: 1.25, after: 1 }); set('strong', 8.5, c.level === 'check' ? LOSS : BLUE); d.text(c.status, W - M, y1 + 4, { align: 'right' });
    write(`In the filings: ${c.filed}. In this report: ${c.shown}.`, { f: 'strong', size: 9, color: INK, after: 0.5 }); write(c.why, { size: 9.5 }); if (c.sets) for (const r of c.sets) write(`${r.name}, ${r.date ? `filed ${showDate(r.date)}` : 'no clear date'}: ${r.rev == null ? r.why : `${money(r.rev)} revenue, ${money(r.pro)} profit or loss`}. ${r.status}.`, { size: 9, color: INK, x: M + 4, w: CW - 4 }); if (c.settle) write(`To settle this: ${c.settle}`, { size: 9.5 }); if (s) write(s, { size: 8, color: MUTED }); y += 3.2;
  }
  if (S.left.length) { need(24); rule(INK); y += 4; write(`Entries set aside: ${S.left.length}`, { f: 'display', size: 13, color: INK, after: 1 }); for (const r of S.left.slice(0, 40)) write(`${r.name}${r.form ? `, ${r.form}` : ''}: ${r.why}. ${r.status}.`, { size: 9 }); }

  // Insights
  title('Where the Company Stands Today');
  for (const [name, list] of [['What went well', tell.well], ['What went wrong', tell.badly], ['The trend so far', tell.trend], ['What we can’t tell', tell.limits], ['What to ask the company', tell.ask]]) {
    if (!list.length) continue; need(28); rule(INK); y += 4; write(name, { f: 'display', size: 15, color: INK, after: 1.5 });
    for (const i of list) { need(tall(i.text, 10, CW) + 6); write(i.text, { size: 10, color: INK }); write([KIND[i.kind], src(i.recs)].filter(Boolean).join('. '), { size: 8, color: MUTED, after: 0.5 }); } y += 1.5;
  }

  // Sources
  title('Sources and limits');
  write(`${S.note ? `${S.note} ` : ''}This report was made only from the filings listed here. Reported figures are copied from a filing. Calculated figures are worked out from filings. Our reading marks a judgement, with its reason. Years under review, excluded or unavailable take no part in any figure. Nothing missing has been filled in. Financial years run April to March, and events are placed by the date they were filed. This is not financial or legal advice.`, { size: 9.5, k: 1.5, after: 5 });
  const cols = [M, M + 34, M + 92, M + 128], head = () => { set('strong', 8.5, MUTED); ['Filing', 'Form', 'Filed', 'Status'].forEach((h, i) => d.text(h, cols[i], y + 4)); y += 6.5; }; need(20); head();
  const fit = (s, mm) => { const l = d.splitTextToSize(t(s) || ' ', mm); return l.length > 1 ? `${letters(l[0]).slice(0, -1).join('')}…` : l[0]; };
  for (const r of S.records.slice(0, 400)) { if (y + 6 > H - 20) { page(); head(); } rule(); set('text', 8.5, TEXT); d.text(fit(r.name, 32), cols[0], y + 4.2); d.text(fit(r.form ?? '', 56), cols[1], y + 4.2); d.text(r.date ? showDate(r.date) : 'No clear date', cols[2], y + 4.2); d.text(r.status, cols[3], y + 4.2); y += 6; }
  rule(); y += 4; if (S.records.length > 400) write(`And ${S.records.length - 400} more.`, { size: 8.5 });
  write(`Cover photograph by ${scene.hero.credit.by}, ${scene.hero.credit.lic}, through Wikimedia Commons. Cropped and toned.`, { size: 8, color: MUTED });

  const n = d.getNumberOfPages(); for (let i = 2; i <= n; i++) { d.setPage(i); set('strong', 8, ORCHID); d.text(brand, M, H - 12); set('text', 8, MUTED); d.text(d.splitTextToSize(t(S.company), 120)[0], M + 20, H - 12); d.text(`${i} of ${n}`, W - M, H - 12, { align: 'right' }); }
  const name = `${t(S.company).toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'company'}-chronicle.pdf`;
  d.save(name); return name;
}
