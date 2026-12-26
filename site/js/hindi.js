// Hindi (and Marathi, Nepali and Sanskrit, which share its letters) in the PDF.
// jsPDF places one letter at a time, which breaks joined letters and vowel signs, so the browser draws each Hindi stretch
// at print quality and the real text goes invisibly behind it, for searching and copying.
export const LETTERS = '\\u0900-\\u097f\\u200c\\u200d';
export const HINDI = /[\u0900-\u097f]/;
const RUNS = new RegExp(`[${LETTERS}](?:[${LETTERS} ]*[${LETTERS}])?|[^${LETTERS}]+`, 'g');
const MM = 25.4 / 72, NAMES = ['display', 'text', 'strong'];
const whole = globalThis.Intl?.Segmenter ? new Intl.Segmenter('hi', { granularity: 'grapheme' }) : null;
/** Letters with their vowel signs still attached, so a cut never lands inside one. */
export const letters = (s) => (whole ? [...whole.segment(s)].map((g) => g.segment) : s.match(/\P{M}\p{M}*/gu) ?? [...s]);
export const runs = (s) => s.match(RUNS) ?? [];

/** Break text to a width: at spaces first, inside a word only when the word alone is too long. */
export function wrap(s, w, wide) {
  const out = []; let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word; if (wide(next) <= w) { line = next; continue; }
    if (line) out.push(line); line = '';
    for (const g of wide(word) <= w ? [word] : letters(word)) { if (line && wide(line + g) > w) { out.push(line); line = ''; } line += g; }
  }
  return [...out, line];
}

/** Teach one jsPDF document to measure, wrap and draw Hindi. Text without Hindi takes the usual path, untouched. */
export async function addHindi(d, load, base64) {
  const files = await Promise.all(NAMES.map((n) => load(`${n}-hindi`)));
  await Promise.all(NAMES.map(async (n, i) => { const f = await new FontFace(`report-${n}-hindi`, files[i]).load(); document.fonts.add(f); d.addFileToVFS(`${n}-hindi.ttf`, base64(files[i])); d.addFont(`${n}-hindi.ttf`, `${n}-hindi`, 'normal'); }));
  const text = d.text.bind(d), split = d.splitTextToSize.bind(d), c = document.createElement('canvas'), g = c.getContext('2d'), drawn = new Map();
  const face = () => d.getFont().fontName, css = (n, px) => `${px}px "report-${n}-hindi"`;
  const one = (s) => { if (!HINDI.test(s)) return d.getTextWidth(s); g.font = css(face(), 100); return (g.measureText(s).width / 100) * d.getFontSize() * MM; };
  const wide = (s) => runs(s).reduce((a, r) => a + one(r), 0);
  const picture = (s, n, size, color) => {
    const key = [n, size, color, s].join('|'); if (drawn.has(key)) return drawn.get(key);
    const px = Math.min(180, Math.max(64, size * 7)); g.font = css(n, px); const m = g.measureText(s), pad = 4, L = Math.ceil(m.actualBoundingBoxLeft) + pad, up = Math.ceil(m.actualBoundingBoxAscent) + pad;
    c.width = L + Math.ceil(m.actualBoundingBoxRight) + pad; c.height = up + Math.ceil(m.actualBoundingBoxDescent) + pad; g.font = css(n, px); g.fillStyle = color; g.fillText(s, L, up);
    const k = (size * MM) / px, p = { data: c.toDataURL('image/png'), x: L * k, y: up * k, w: c.width * k, h: c.height * k, key: `hindi-${drawn.size}` }; drawn.set(key, p); return p;
  };
  const line = (s, x, y, o) => {
    if (!HINDI.test(s)) return text(s, x, y, o);
    const n = face(), size = d.getFontSize(), color = d.getTextColor(); let at = x - (o?.align === 'right' ? wide(s) : o?.align === 'center' ? wide(s) / 2 : 0);
    for (const r of runs(s)) {
      const w = one(r);
      if (HINDI.test(r)) { const p = picture(r, n, size, color); d.setFont(`${n}-hindi`, 'normal'); text(r, at, y, { renderingMode: 'invisible' }); d.setFont(n, 'normal'); d.addImage(p.data, 'PNG', at - p.x, y - p.y, p.w, p.h, p.key, 'FAST'); } else text(r, at, y);
      at += w;
    }
    return d;
  };
  d.splitTextToSize = (s, w, o) => (HINDI.test(s) ? wrap(String(s), w, wide) : split(s, w, o));
  d.text = (s, x, y, o) => { const all = [s].flat(); if (!all.some((l) => HINDI.test(l))) return text(s, x, y, o); all.forEach((l, i) => line(l, x, y + i * d.getFontSize() * MM * (o?.lineHeightFactor ?? 1.15), o)); return d; };
}
