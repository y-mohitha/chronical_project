// The welcome page, and every way a visitor can arrive without a story to read. It keeps nothing: a file lives in the open tab only.
import { buildStory } from './story.js';
import { readFile } from './read.js';
import { cover } from './chronicle.js';
import { sceneFor } from './scenes.js';
import * as move from './motion.js';

const HEADLINE = 'Every company has a story waiting to be told.';
const NAMED = { pdf: 'a PDF', csv: 'a spreadsheet', xls: 'a spreadsheet', xlsx: 'a spreadsheet', ods: 'a spreadsheet', doc: 'a Word document', docx: 'a Word document', ppt: 'a presentation', pptx: 'a presentation', zip: 'a zip file', xml: 'an XML file', xbrl: 'an XBRL file', html: 'a web page', png: 'a picture', jpg: 'a picture', jpeg: 'a picture', webp: 'a picture', gif: 'a picture' };
const extOf = (name) => /\.([a-z0-9]{1,5})$/i.exec(name ?? '')?.[1].toLowerCase() ?? '';

/** What we can tell from a file's name alone, before opening it. */
export function wrongKind(name) {
  const ext = extOf(name); if (!NAMED[ext]) return null;
  return { kind: 'unsupported', ext, title: `This is ${NAMED[ext]}`, body: 'Chronicle reads .json filings files only. Export the filings as JSON, or fill in the sample file with your figures.' };
}
/* While a file is still in the air the browser tells us its type, not its name */
function inTheAir(items) {
  const files = [...items ?? []].filter((i) => i.kind === 'file'); if (!files.length) return null;
  if (files.length > 1) return { ok: false, say: 'One file at a time, please' };
  const t = files[0].type; if (!t || /json|text\/plain/.test(t)) return { ok: true, say: 'Let go to open it' };
  const what = /pdf/.test(t) ? 'a PDF' : /^image/.test(t) ? 'a picture' : /sheet|excel|csv/.test(t) ? 'a spreadsheet' : /word/.test(t) ? 'a Word document' : /zip/.test(t) ? 'a zip file' : 'another kind of file';
  return { ok: false, say: `This is ${what}. We need .json` };
}

/* What the sheet says in each state */
const FIRST = { kind: 'first', title: 'Drop a filings file here', body: 'One company’s filings, as a .json file up to 5 MB.', action: 'Choose a file' };
export const LOST = { kind: 'lost', title: 'Your file closed when the page reloaded', body: 'We never keep a copy, so there is nothing to bring back. Open the same file again to carry on.', action: 'Open it again' };
const MARK = {
  first: '<path class="go" d="M32 50V30M23 39l9-9 9 9"/>',
  lost: '<path class="go" d="M42 34a12 12 0 1 0 2 9M43 26v9h-9"/>',
  invalid: '<path d="M20 30h13M20 38h6M38 38h6M20 46h24"/><path class="hurt" d="M29 34l6 8M35 34l-6 8"/>',
  empty: '<path class="faint" d="M20 30h24M20 38h24M20 46h15"/>',
  link: '<path d="M27 43l10-10M25 38l-3 3a6 6 0 0 0 8 8l3-3M39 40l3-3a6 6 0 0 0-8-8l-3 3"/>',
  done: '<path class="go" d="M22 40l8 8 14-17"/>',
};
const mark = (kind, ext) => `<svg class="sheet-mark" viewBox="0 0 64 72" aria-hidden="true"><path class="page-edge" d="M10 4h30l14 14v50H10z"/><path class="page-edge" d="M40 4v14h14"/>${kind === 'unsupported' ? `<text x="32" y="47" text-anchor="middle">${ext ? `.${ext}` : '?'}</text>` : MARK[kind] ?? MARK.invalid}</svg>`;

/* Contour lines around the sheet: closed loops from a few sine waves, the same on every visit */
function contours() {
  const out = [], CX = 600, CY = 420;
  for (let k = 0; k < 15; k++) {
    const r = 190 + k * 42, bend = 0.05 + k * 0.007, pts = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, d = r * (1 + bend * Math.sin(2 * a + 0.6 + k * 0.09) + bend * 0.75 * Math.sin(3 * a - 1.1 + k * 0.16) + bend * 0.35 * Math.sin(5 * a + k * 0.21)); pts.push([CX + Math.cos(a) * d * 1.12, CY + Math.sin(a) * d]); }
    const at = (i) => pts[(i + 40) % 40], f = (n) => n.toFixed(1); let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < 40; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; }
    out.push(`<path pathLength="1" style="--k:${k}" d="${d}Z"/>`);
  }
  return `<div class="contours" aria-hidden="true"><svg viewBox="0 0 1200 840">${out.join('')}</svg></div>`;
}

export function makeWelcome({ root, esc, img, badge, statuses, samples, openFile }) {
  let drawn = false, busy = false;
  const q = (s) => root.querySelector(s);

  function sheet(st) {
    const bad = !['first', 'lost'].includes(st.kind);
    q('.hero-w').dataset.state = st.kind;
    const say = q('#w-say'); say.setAttribute('role', bad ? 'alert' : 'status');
    say.innerHTML = `${mark(st.kind, st.ext)}<h2>${esc(st.title)}</h2><p>${esc(st.body)}</p>${st.snippet ? `<code>${esc(st.snippet)}</code>` : ''}${st.list ? `<details class="w-list"><summary>See what is wrong with each entry</summary>${st.list}</details>` : ''}`;
    q('.sheet-btn').textContent = st.action ?? 'Choose another file';
    q('.sheet-alt').hidden = st.kind === 'first';
    busy = false; q('.sheet').classList.remove('busy');
  }

  function draw() {
    root.innerHTML = `<div class="hero-w">${contours()}<div class="container hero-in">
      <div class="hero-words"><h1>${HEADLINE}</h1><p class="lede" data-rise>Open a company’s filings and Chronicle tells you what happened, year by year.</p>
        <p class="private" data-rise>Your file is read inside this browser tab. It is never uploaded or saved, so it closes when you reload the page.</p></div>
      <div class="sheet"><input type="file" id="w-file" accept=".json,application/json" aria-label="Choose a filings file" aria-describedby="w-say"><div id="w-say"></div><p class="sheet-foot"><span class="btn btn-main sheet-btn" aria-hidden="true"></span></p><p class="sheet-alt" hidden><a href="data/sample-filings.json" download="sample-filings.json">Download a sample file</a></p></div>
    </div></div>
    <section class="container w-samples" aria-labelledby="w-samples-t"><div class="w-head"><h2 id="w-samples-t">Read a finished story</h2><p>Both companies are made up, so you can look around freely.</p></div><div class="w-cards">${samples.map((n) => `<article class="w-card" data-sample="${n}"></article>`).join('')}</div><p class="w-credit"></p></section>
    <section class="container w-how" aria-labelledby="w-how-t"><h2 id="w-how-t">How Chronicle works</h2><ol>
      <li><h3>Open a filings file</h3><p>One company’s accounts, share issues, loans and directors, in a .json file.</p><p><a href="data/sample-filings.json" download="sample-filings.json">Download a sample file</a></p></li>
      <li><h3>Every year gets a verdict</h3><p>Copies, conflicts and wrong units are caught before any figure is used.</p><p class="w-badges">${statuses.map(badge).join(' ')}</p></li>
      <li><h3>Read it, then check it</h3><p>Follow the chart, open the filing behind any figure, and save the report as a PDF.</p></li></ol></section>`;
    wire(); fill(); drawn = true;
  }

  function wire() {
    const s = q('.sheet'), hero = q('.hero-w'), input = q('#w-file');
    input.addEventListener('change', () => { const f = input.files[0]; if (f) take(f); input.value = ''; });
    let depth = 0; const calm = () => { depth = 0; delete hero.dataset.air; q('.sheet-btn').textContent = q('.sheet-btn').dataset.was ?? q('.sheet-btn').textContent; delete q('.sheet-btn').dataset.was; };
    root.addEventListener('dragenter', (e) => { const a = inTheAir(e.dataTransfer?.items); if (!a) return; e.preventDefault(); if (depth++ === 0) { q('.sheet-btn').dataset.was ??= q('.sheet-btn').textContent; } hero.dataset.air = a.ok ? 'yes' : 'no'; q('.sheet-btn').textContent = a.say; });
    root.addEventListener('dragover', (e) => { if (hero.dataset.air) e.preventDefault(); });
    root.addEventListener('dragleave', () => { if (hero.dataset.air && --depth <= 0) calm(); });
    root.addEventListener('drop', (e) => { e.preventDefault(); calm(); const l = e.dataTransfer.files; if (l.length > 1) return sheet({ kind: 'invalid', title: 'That was more than one file', body: 'Each story is about one company. Drop one filings file at a time.' }); if (l[0]) take(l[0]); });
    hero.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = hero.getBoundingClientRect(); hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); });
  }

  async function take(f) {
    if (busy) return; busy = true; q('.sheet').classList.add('busy');
    try { await openFile(f); } finally { busy = false; q('.sheet')?.classList.remove('busy'); }
  }

  /** A short receipt of what was found, then the story. */
  function found(name, n, then) {
    q('.hero-w').dataset.state = 'done';
    q('#w-say').setAttribute('role', 'status');
    q('#w-say').innerHTML = `${mark('done')}<h2>${n} ${n === 1 ? 'filing' : 'filings'} found</h2><p>${esc(name)} is a readable filings file.</p>`;
    q('.sheet-btn').textContent = 'Opening the story'; q('.sheet-alt').hidden = true;
    return new Promise((ok) => setTimeout(() => ok(then()), move.moving() ? 700 : 250));
  }

  /* Each sample card is told by the same code as the full story, so the words and the bars always match the file */
  async function fill() {
    const credits = new Map();
    await Promise.all(samples.map(async (n) => {
      const box = q(`[data-sample="${n}"]`), title = n.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      let s = null; try { const r = await fetch(`data/${n}.json`); const f = readFile(await r.text()); if (f.ok) s = buildStory(f); } catch { /* the card still opens, and that will say what is wrong */ }
      const pic = sceneFor(s ?? { company: title }).hero, w = s?.withFigures ?? [], top = Math.max(...w.map((y) => y.rev), 0), ys = s?.years ?? [], N = ys.length;
      const cut = (h) => `polygon(${ys.map((y, i) => { const a = ((i + 0.05) / N) * 100, z = ((i + 0.95) / N) * 100, t = h(y); return `${a}% 100%,${a}% ${t}%,${z}% ${t}%,${z}% 100%`; }).join(',')})`;
      const strips = top ? `style="--cut:${cut((y) => 100 - ((y.rev ?? 0) / top) * 92)};--whole:polygon(${ys.map((y, i) => `${(i / N) * 100}% 100%,${(i / N) * 100}% 0%,${((i + 1) / N) * 100}% 0%,${((i + 1) / N) * 100}% 100%`).join(',')})"` : '';
      credits.set(pic.credit.url, pic.credit);
      box.innerHTML = `<div class="w-pic"><div class="w-dim" aria-hidden="true">${img({ ...pic, alt: '' }, '(max-width: 60rem) 100vw, 50vw')}</div><div class="w-lit" ${strips}>${img(pic, '(max-width: 60rem) 100vw, 50vw')}</div></div>
        <h3><button type="button" data-file="${n}">${esc((s?.company ?? title).replace(/ Private Limited$/, ''))}</button></h3><p>${s ? esc(cover(s).line) : 'A made-up company.'}</p>${N ? `<p class="w-span">${ys[0].label} to ${ys.at(-1).label}, one strip of the picture for each year’s revenue</p>` : ''}`;
    }));
    q('.w-credit').innerHTML = `The photographs show the trade, not these companies. By ${[...credits.values()].map((c) => `<a href="${c.url}">${esc(c.by)}</a> (<a href="${c.licUrl}">${c.lic}</a>)`).join(' and ')}, through Wikimedia Commons.`;
  }

  return {
    show(st = FIRST) { const fresh = !drawn || root.hidden; if (!drawn) draw(); root.hidden = false; sheet(st); if (fresh) move.coverMotion(q('.hero-w'), () => ''); },
    found,
    get on() { return drawn && !root.hidden; },
  };
}
