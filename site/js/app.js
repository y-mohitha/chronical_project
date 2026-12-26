import { readFile, readDate, readNumber, readUnit, showDate, fyLabel, MAX_BYTES } from './read.js';
import { buildStory, each, money, words, cap, trim } from './story.js';
import { STATUSES, MEANING, REVIEW, doubted, people, personOf } from './validate.js';
import { cover, chapters, insights, margin } from './chronicle.js';
import { makeChart } from './chart.js';
import { sceneFor } from './scenes.js';
import * as move from './motion.js';
import { bigger } from './bigger.js';
import { makeBento } from './bento.js';
import { makeWelcome, wrongKind, LOST } from './welcome.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nb = (s) => esc(s).replace(/\d{4}-\d{2}(?!\d|-)/g, '<span class="nb">$&</span>');
const pc = (v, sign) => `${sign && v > 0 ? '+' : ''}${trim(v, 1).replace(/^-0$/, '0').replace('-', '−')}%`;
const KIND = { reported: 'Reported', calculated: 'Calculated', reading: 'Our reading', missing: 'Not available' };
const badge = (s) => `<span class="st st-${s.toLowerCase().replace(' ', '-')}">${s}</span>`;
const chip = (k) => `<span class="kind k-${k}">${KIND[k]}</span>`;
document.documentElement.classList.add('js');
const fit = (s) => { const n = Math.max(...String(s).split(' ').map((w) => w.length)); return n > 10 ? `style="font-size:calc(var(--fit) * ${(10.5 / n).toFixed(2)})"` : ''; }; // long amounts never break mid-word
const BRAND = document.querySelector('.wordmark').textContent; // the name lives in index.html
let S = null, aim = null, aimed, book = null, tell = null, scene = null, proof = [];
const state = { fy: null, compare: null, mode: 'story', metric: 'money' };
const prove = (title, recs, why = '') => (proof.push({ title, recs: (recs ?? []).filter(Boolean), why }), proof.length - 1);
const proofBtn = (title, recs, label = 'See the filing', why) => (recs?.filter(Boolean).length ? `<button class="textbtn" type="button" data-proof="${prove(title, recs, why)}">${label === 'See the filing' && recs.filter(Boolean).length > 1 ? 'See the filings' : label}</button>` : '');

/* Opening files */
const opener = $('open'), drawer = $('evidence');
const askFile = () => { shut(); showError(null); opener.showModal(); };
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-open]')) askFile();
  else if (t.closest('[data-close]')) t.closest('dialog').close();
  else if (t.closest('[data-file]')) openSample(t.closest('[data-file]').dataset.file);
  else if (t.closest('[data-proof]')) showProof(proof[+t.closest('[data-proof]').dataset.proof]);
  else if (t.closest('[data-report]')) download(t.closest('[data-report]'));
  else if (t.closest('[data-fold]')) fold(t.closest('[data-fold]'));
  else if (t.closest('[data-go]')) { leave(location.href); if (state.mode !== 'story') setMode('story'); pick(+t.closest('[data-go]').dataset.go); }
  else if (t.closest('[data-see-margin]')) { keptMargins(t.closest('[data-see-margin]')); }
  else if (t.closest('[data-explore]')) { leave(location.href); setMode('explore', true); }
  else if (t.closest('a[href^="#"]')) { const to = document.querySelector(t.closest('a').hash); if (to) { e.preventDefault(); shut(); if (to.id !== 'main') leave(t.closest('a').hash); goTo(to); } }
});
for (const d of [opener, drawer]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
function goTo(el, instant) {
  const fold1 = el.classList.contains('fold') && el.querySelector('[data-fold]');
  goal = fold1 ? { id: el.id, t: performance.now() } : null;
  if (fold1) { if (el.hidden) $('numbers').querySelector('[data-filter=""]')?.click(); if (!el.classList.contains('open')) fold(fold1, true); }
  scrollTo({ top: el.id === 'main' ? 0 : el.getBoundingClientRect().top + scrollY - $('bar').offsetHeight - (fold1 ? 24 : -1), behavior: instant ? 'instant' : move.smooth() });
  if (fold1) return fold1.focus({ preventScroll: true });
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1; el.focus({ preventScroll: true });
}

/* Back, Forward and links: every jump is a step in the history, and each step remembers its place */
history.scrollRestoration = 'manual';
const SAMPLES = ['tarangini-packaging', 'coral-bay-logistics'], texts = new Map(); // files opened from the device are kept only in this tab's memory
let at = null, saver, goal = null; // goal: the finding a link is taking the reader to
const here = () => ({ co: at, y: scrollY, mode: state.mode, metric: state.metric, fy: state.fy, compare: state.compare });
const address = () => `${location.pathname}${at && !at.startsWith('file:') ? `?company=${encodeURIComponent(at)}` : ''}`;
function save() {
  clearTimeout(saver); if (!at) return;
  const now = document.querySelector('.links a[aria-current]')?.hash ?? '';
  if (goal) { const y = document.getElementById(goal.id)?.getBoundingClientRect().top; if (performance.now() - goal.t > 3000 && !(y > 0 && y < innerHeight)) goal = null; }
  history.replaceState(here(), '', $('report').hidden ? address() : address() + (goal ? `#${goal.id}` : now));
}
function leave(url) { save(); goal = null; history.pushState(here(), '', url); }
const saveSoon = () => { clearTimeout(saver); saver = setTimeout(save, 200); };
addEventListener('pagehide', save);
async function arrive(s) {
  clearTimeout(saver); goal = null; opener.close(); drawer.close(); $('insight').close(); shut();
  const asked = new URLSearchParams(location.search).get('company'), co = s?.co ?? asked;
  if (!co) { at = S = null; return blank(); }
  if (co !== at || !S) {
    if (co.startsWith('file:')) { if (texts.has(co)) await load(texts.get(co), co); else { at = co; S = null; blank(LOST); } }
    else await openSample(co, 'arrive');
  }
  if (!S?.years.length) return;
  if (s) { Object.assign(state, { fy: s.fy ?? state.fy, compare: s.compare, metric: s.metric }); setMode(s.mode); chart.set({ metric: state.metric }); }
  const to = !s && location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  requestAnimationFrame(() => requestAnimationFrame(() => { if (s) scrollTo({ top: s.y, behavior: 'instant' }); else if (to) goTo(to, true); }));
}
// The name in the bar always leads to a clean welcome, even from a page that remembers a lost file
document.querySelector('.wordmark').addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); save(); if (at) history.pushState(null, '', location.pathname); arrive(null); scrollTo({ top: 0, behavior: 'instant' }); });
addEventListener('popstate', (e) => arrive(e.state));
$('file').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
const drop = $('drop');
for (const t of ['dragenter', 'dragover']) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); });
for (const t of ['dragleave', 'drop']) drop.addEventListener(t, () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });
function showError(err) {
  const box = $('open-error'); box.hidden = !err;
  box.innerHTML = err ? `<strong>${esc(err.title)}</strong><p>${esc(err.body)}</p>${err.snippet ? `<code>${esc(err.snippet)}</code>` : ''}${err.list ?? ''}${S ? '<p>Your last company is still open.</p>' : ''}` : '';
  if (err) { if (!opener.open) opener.showModal(); opener.scrollTop = 0; }
}
async function openFile(f) {
  if (!f) return;
  const odd = wrongKind(f.name); if (odd) return fallback(odd);
  if (f.size > MAX_BYTES) return fallback({ kind: 'invalid', title: 'This file is too big', body: 'We can read files up to 5 MB. Try exporting one company at a time.' });
  let text; try { text = await f.text(); } catch { return fallback({ kind: 'invalid', title: 'We couldn’t open that file', body: 'It may have moved or been deleted. Choose it again.' }); }
  save(); const co = `file:${Date.now()}`; if (await load(text, co, f.name)) { texts.set(co, text); history.pushState(here(), '', address()); }
}
async function openSample(name, how = 'push') {
  const lost = (err) => { if (how === 'push' && S) return showError(err); at = name; S = null; blank({ kind: 'link', ...err }); };
  const none = { title: 'There’s no company at this link', body: 'The link may be mistyped or out of date. Open your own filings file, or read one of our examples.' };
  if (!/^[a-z-]+(\/[a-z-]+)?$/.test(name)) return lost(none);
  let text;
  try { const r = await fetch(`data/${name}.json`); if (r.status === 404) return lost(none); if (!r.ok) throw 0; text = await r.text(); }
  catch { return lost({ title: 'We couldn’t load this company', body: 'Check your connection and try again, or open a file from your device.' }); }
  if (how === 'push') save();
  if (await load(text, name)) { if (how === 'push') history.pushState(here(), '', address()); } else if (how !== 'push') at = name;
}
function fallback(err) { if (S) showError(err); else blank(err); }
async function load(text, co, name) {
  let file = readFile(text), story;
  if (!file.ok) { if (file.kind === 'unsupported' && /\.json$/i.test(name)) file = { ...file, kind: 'invalid', title: 'This isn’t valid JSON', body: 'The name ends in .json, but what’s inside is something else. Export the filings again and open the new file.' }; fallback(file); return false; }
  const was = [S, at];
  try {
    story = buildStory(file); story.unnamed = file.unnamed;
    if (!story.years.length) { fallback(nothingIn(story)); return false; }
    if (welcome.on && name) { opener.close(); await welcome.found(name, story.records.length, () => {}); }
    S = story; at = co; opener.close(); render(); return true;
  } catch (e) { // never leave a half-drawn page: go back to the last company and say what happened
    console.error(e); [S, at] = was; if (S) render();
    fallback({ kind: 'invalid', title: 'We couldn’t make a story from this file', body: 'We can open it, but something in it is written in a way we don’t understand. Compare it with the sample file.' }); return false;
  }
}
/* A file we can read, with nothing in it to tell */
function nothingIn(s) {
  if (s.left.length) return { kind: 'invalid', title: `We couldn’t use any of ${s.unnamed ? 'these' : `${s.company}’s`} filings`, body: 'Every entry in the file has something wrong with it.', list: `<ul>${s.left.slice(0, 20).map(leftRow).join('')}</ul>` };
  return { kind: 'empty', ...(s.unnamed ? { title: 'This file has no filings in it', body: 'We found the list, but it’s empty. Check that you exported the filings too.' } : { title: `${s.company} has no filings yet`, body: 'The file names the company but lists no filings. New companies usually file their first accounts after their first financial year ends.' }) };
}
const img = (p, sizes, eager) => `<img src="${p.src}" srcset="${p.small} ${Math.round(p.w / 2)}w, ${p.src} ${p.w}w" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" style="object-position:${p.pos}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
const welcome = makeWelcome({ root: $('state'), esc, img, badge, statuses: STATUSES, samples: SAMPLES, openFile });
function blank(state) {
  move.clear(); opener.close(); $('report').hidden = true; document.body.classList.add('is-blank');
  welcome.show(state); if (!S) { $('switch-name').textContent = 'Open a company'; document.title = BRAND; }
}

/* The whole page, from one story */
const chart = makeChart($('chart'), { onPick: (fy) => pick(fy) });
const leftRow = (r) => `<li><b>${esc(r.name.slice(0, 60))}${r.form ? `, ${esc(r.form.slice(0, 60))}` : ''}</b><span>${badge(r.status)} ${esc(r.why)}</span></li>`;
function render() {
  document.title = `${S.company} | ${BRAND}`;
  $('switch-name').textContent = S.company; proof = []; move.clear(); shut();
  scene = sceneFor(S);
  scrollTo({ top: 0, behavior: 'instant' });
  $('state').hidden = true; $('report').hidden = false; document.body.classList.remove('is-blank');
  book = chapters(S); tell = insights(S);
  Object.assign(state, { fy: S.years[0].fy, compare: null, metric: 'money', mode: 'story' });
  drawCover(); drawStory(); drawKept(); drawPeople(); drawNumbers(); drawToday(); drawFoot();
  setMode('story'); chart.load(S); set({}); tidy();
  $('open-count').textContent = S.open || ''; $('open-count').hidden = !S.open;
  requestAnimationFrame(() => { move.chartMotion(chart.svg); watch(); move.pageMotion(); });
}

function drawCover() {
  const c = cover(S), w = S.withFigures, b = w.at(-1), n = S.years.length, top = Math.max(...w.map((y) => y.rev), 0), h = (y) => (y.rev && top ? (y.rev / top) * 86 : 0), m = b && margin(b), dates = S.records.filter((r) => r.date && !r.bad).map((r) => r.date).sort();
  const gap = n > 24 ? 0.04 : 0.055;
  const shape = (p) => `polygon(0% 100%,${S.years.map((y, i) => { const a = ((i + gap) / n) * 100, z = ((i + 1 - gap) / n) * 100, t = 100 - h(y) * p(i); return `${a}% 100%,${a}% ${t}%,${z}% ${t}%,${z}% 100%`; }).join(',')},100% 100%)`;
  const worst = w.filter((y) => y.pro < 0).slice(1).reduce((x, y) => (!x || y.pro < x.pro ? y : x), null), miss = S.years.find((y) => y.status === REVIEW) ?? S.years.find((y) => y.missing);
  // near an edge a label leans inward by its own width, so it can never run off the picture
  const flag = (y, text, cls = '') => { const i = S.years.indexOf(y), p = ((i + 0.5) / n) * 100, lean = p > 80 || p < 20 ? `translate:${-p}% 0;` : ''; return `<span class="flag ${cls} ${i > n - 1.5 ? 'end' : i === 0 ? 'start' : ''}" style="left:${p}%;${i > n - 1.5 || i === 0 ? '' : lean}bottom:${h(y)}%">${text}</span>`; };
  const every = Math.ceil(n / 12), clear = (y) => [w[0], b].every((o) => Math.abs(S.years.indexOf(y) - S.years.indexOf(o)) / n > 0.16);
  $('cover').dataset.n = n;
  $('cover').innerHTML = `<div class="cover-text"><h1 ${fit(c.headline)}>${esc(c.headline)}</h1><p class="lede" data-rise>${esc(c.line)}</p>
    <p class="acts" data-rise><a class="btn btn-main" href="#story">Explore the journey</a><a class="btn btn-line" href="#numbers">${S.open ? `Check ${words(S.open)} ${S.open === 1 ? 'problem' : 'problems'}` : 'How we read the data'}</a></p>
    ${b ? `<dl class="snap" data-rise><div><dt>Revenue, <span class="nb">${b.label}</span></dt><dd data-v="${b.rev}">${money(b.rev)}</dd></div><div><dt>${b.pro < 0 ? 'Loss' : 'Profit'}</dt><dd class="${b.pro < 0 ? 'neg' : ''}" data-v="${Math.abs(b.pro)}">${money(Math.abs(b.pro))}</dd></div>${m == null ? '' : `<div><dt>${m < 0 ? 'Lost' : 'Kept'} from each ₹100</dt><dd class="${m < 0 ? 'neg' : ''}" data-f="rs" data-v="${Math.abs(m)}">${each(m)}</dd></div>`}</dl>` : ''}
    <p class="intro" data-rise>${at.startsWith('file:') ? 'This story comes from your own file, which stays on your device.' : `This is a made-up example. ${BRAND} can tell the same story from <button class="textbtn" type="button" data-open>your own filings</button>.`}</p></div>
  <figure class="cover-pic"><div class="photo"><div class="dim" aria-hidden="true">${img(scene.hero, '(max-width: 60rem) 100vw, 60vw', true)}</div>${top ? `<div class="lit">${img(scene.hero, '(max-width: 60rem) 100vw, 60vw', true)}</div>${w[0] !== b ? flag(w[0], money(w[0].rev), 'plain') : ''}${flag(b, money(b.rev), 'plain')}${worst && clear(worst) ? flag(worst, `Loss of ${money(-worst.pro)}`, 'bad') : ''}${miss && (n < 12 || clear(miss)) ? flag(miss, miss.status, 'miss') : ''}` : ''}</div>
    ${top ? `<div class="cover-years" aria-hidden="true">${S.years.map((y, i) => `<span>${i % every || (every > 1 && i > n - 3) ? '' : `<b>${y.label}</b><i>’${y.label.slice(-2)}</i>`}</span>`).join('')}</div>` : ''}
    <figcaption>${top ? 'Each strip of the photograph is one year’s revenue. ' : ''}Illustrative picture, not this company. ${!dates.length ? 'The filings have no date we can read' : showDate(dates[0]).slice(-8) === showDate(dates.at(-1)).slice(-8) ? `Filed in ${showDate(dates[0]).slice(-8)}` : `Filings from ${showDate(dates[0]).slice(-8)} to ${showDate(dates.at(-1)).slice(-8)}`}.</figcaption></figure>
  <a class="down" href="#story" aria-label="Go to the story"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6"/></svg></a>`;
  tidy(); move.coverMotion($('cover'), shape);
}

/* Figures of any length stay inside their boxes, and labels on the photograph never sit on each other */
function tidy(root = document) {
  const BOX = '.snap, .figs, .today-fig, .bt-card, .pair, .insight-lead', FIGS = '.snap dd, .figs dd, .huge, .bt-fig, .pair dd, .insight-fig';
  const boxes = new Map(), end = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; };
  for (const e of root.querySelectorAll(FIGS)) { if (!e.offsetParent) continue; const b = e.closest(BOX); boxes.set(b, [...(boxes.get(b) ?? []), e]); }
  for (const [box, figs] of boxes) {
    figs.forEach((e) => { e.dataset.size ??= e.style.fontSize; e.style.fontSize = e.dataset.size; e.classList.remove('squeeze'); });
    const inside = (c) => c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight) + 1, cell = (e) => (box.matches('.pair, .snap') ? Math.min(inside(e.parentElement), inside(box)) : inside(box));
    const over = () => figs.some((e) => end(e) > cell(e));
    if (!over()) continue;
    const long = figs.filter((e) => e.textContent.length > 11), was = long.map((e) => parseFloat(getComputedStyle(e).fontSize)); long.forEach((e) => { e.classList.add('squeeze'); if (!e.children.length) e.textContent = e.textContent.replace(/\u00a0/g, ' '); });
    for (let k = 0.92; k > 0.4 && over(); k -= 0.08) long.forEach((e, i) => { e.style.fontSize = `${Math.max(13, was[i] * k)}px`; });
  }
  const kept = []; [...root.querySelectorAll('.flag')].map((e) => [e, e.matches('.end') ? 0 : e.matches('.plain') ? 1 : e.matches('.bad') ? 2 : 3]).sort((a, b) => a[1] - b[1]).forEach(([e]) => {
    e.hidden = false; const pad = 6, b = e.getBoundingClientRect();
    if (b.width && kept.some((k) => b.left < k.right + pad && k.left < b.right + pad && b.top < k.bottom && k.top < b.bottom)) e.hidden = true; else if (b.width) kept.push(b);
  });
}
let tidying; addEventListener('resize', () => { clearTimeout(tidying); tidying = setTimeout(tidy, 120); }); const settle = () => { chart.set({}); tidy(); }; document.fonts?.ready.then(settle); document.fonts?.addEventListener?.('loadingdone', settle);

/* Story and Explore: one state, one chart */
const TONE = { beginning: 'ice', early: 'ice', setback: 'night', gap: 'paper', recovery: 'sky', expansion: 'sky', steady: 'ice', latest: 'paper', quiet: 'ice', after: 'paper', events: 'ice' };
function drawStory() {
  $('story-title').textContent = book.title;
  $('contents').innerHTML = book.list.length > 1 ? book.list.map((c) => `<li><button type="button" data-go="${c.years[0].fy}"><b>${c.name}</b><span>${c.span}</span></button></li>`).join('') : '';
  const grow = book.list.findIndex((c) => c.kind === 'expansion'), pics = { 0: scene.detail, [grow]: scene.band && scene.close };
  const loss = S.withFigures.some((y) => y.pro < 0);
  $('stage').classList.toggle('bare', !S.withFigures.length);
  $('legend').innerHTML = `<span class="key rev">Revenue</span><span class="key pro">Profit</span>${loss ? '<span class="key los">Loss</span>' : ''}`;
  $('chapters').innerHTML = book.list.map((c, k) => `<article class="chapter" data-tone="${TONE[c.kind]}"><header><h3>${c.name}</h3><p>${c.span}${c.more ? `, ${words(c.years.length)} years` : ''}</p></header>
    ${pics[k] ? `<figure class="cut ${k ? 'tall' : ''}" data-drift>${img(pics[k], '(max-width: 60rem) 90vw, 30vw')}<figcaption>Illustrative picture</figcaption></figure>` : ''}
    ${c.show.map((y) => beat(y, c.show.length > 1 || c.years.length > 1, c.kind)).join('')}</article>`).join('') + (S.withFigures.length > 1 ? '<p class="to-explore"><button class="btn btn-quiet" type="button" data-explore>Compare any two years</button></p>' : '');
  const long = S.years.length > 14;
  $('years').className = `years ${long ? 'long' : ''}`;
  $('years').innerHTML = long ? `<button class="btn btn-quiet" type="button" data-step="-1">Previous</button><label><span class="vh">Year</span><select id="year-pick">${S.years.map((y) => `<option value="${y.fy}">${y.label}</option>`).join('')}</select></label><button class="btn btn-quiet" type="button" data-step="1">Next</button>`
    : S.years.map((y) => `<button type="button" data-fy="${y.fy}" aria-label="${y.label}: ${esc(y.title)}"><span class="full">${y.label}</span><span class="tiny">’${y.label.slice(-2)}</span></button>`).join('');
  $('year-pick')?.addEventListener('change', (e) => pick(+e.target.value));
}
const findingId = (id) => `finding-${id.replace(/[^\w-]/g, '-')}`;
function beat(y, named, kind) {
  const tag = y.tags.find((t) => t.level === 'check') ?? y.tags[0], m = margin(y), lead = kind === 'setback' && y.pro < 0 || kind === 'recovery' ? 1 : 0;
  const key = !['early', 'expansion', 'steady', 'quiet', 'after'].includes(kind); // key years get the large figure, the rest one row
  return `<section class="beat" data-fy="${y.fy}"><h4>${named ? `<span>${y.label}</span> ` : ''}${esc(y.title)}</h4>${y.missing ? badge(y.status) : ''}<p>${nb(y.text)}</p>
    ${y.rev == null ? '' : `<dl class="figs"><div class="${lead || !key ? '' : 'lead'}"><dt>Revenue</dt><dd>${money(y.rev)}</dd></div><div class="${lead ? 'lead' : ''}"><dt>${y.pro < 0 ? 'Loss' : 'Profit'}</dt><dd class="${y.pro < 0 ? 'neg' : ''}">${money(Math.abs(y.pro))}</dd></div>${m == null ? '' : `<div><dt>Margin</dt><dd class="${m < 0 ? 'neg' : ''}">${pc(m)}</dd></div>`}</dl>`}
    ${y.events.length ? `<ul class="events">${y.events.slice(0, 3).map((e) => `<li><time datetime="${e.date}">${showDate(e.date)}</time><span>${esc(e.text)}</span></li>`).join('')}${y.events.length > 3 ? `<li><span>And ${words(y.events.length - 3)} more</span></li>` : ''}</ul>` : ''}
    <p class="beat-foot">${tag ? `<a class="tag ${tag.level} ${y.rev == null ? 'off' : ''}" href="#${tag.ref ? findingId(tag.ref) : 'numbers'}">${esc(tag.text)}</a>` : ''}${proofBtn(`Filings for ${y.label}`, y.filings)}</p></section>`;
}
const line = () => { const s = $('stage'); if (innerWidth > 960 || getComputedStyle(s).position === 'static') return innerHeight * 0.5; const under = s.offsetHeight + parseFloat(getComputedStyle(s).top); return under + (innerHeight - under) * 0.3; };
// On small screens the switch and legend scroll away, so only the chart and its years stay with the reader.
new ResizeObserver(() => $('stage').style.setProperty('--tuck', `${$('stage').firstElementChild.offsetHeight + 8}px`)).observe($('stage').firstElementChild);
function watch() { move.watchBeats([...document.querySelectorAll('.beat')], line, (fy) => { if (aim === fy) aim = null; if (state.mode === 'story' && aim == null) set({ fy }); }); }
function pick(fy) {
  const el = state.mode === 'story' && document.querySelector(`.beat[data-fy="${fy}"]`);
  if (el) { aim = fy; clearTimeout(aimed); aimed = setTimeout(() => { aim = null; }, 1200); }
  if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - line() + Math.min(60, el.offsetHeight / 3), behavior: move.smooth() });
  set({ fy });
}
function set(p) {
  const was = { ...state }; Object.assign(state, p);
  if (state.fy !== was.fy || state.mode !== was.mode) chart.hide();
  if (state.compare === state.fy) state.compare = null;
  chart.set({ fy: state.fy, compare: state.mode === 'explore' ? state.compare : null, metric: state.metric });
  if (state.metric !== was.metric) move.redraw(chart.svg);
  document.querySelectorAll('#years [data-fy]').forEach((b) => b.setAttribute('aria-current', +b.dataset.fy === state.fy ? 'true' : 'false'));
  const sel = $('year-pick'); if (sel) sel.value = state.fy;
  document.querySelectorAll('.beat').forEach((b) => b.classList.toggle('on', +b.dataset.fy === state.fy));
  const ch = document.querySelector(`.beat[data-fy="${state.fy}"]`)?.closest('.chapter');
  $('story').dataset.tone = state.mode === 'explore' ? 'paper' : ch?.dataset.tone ?? 'ice';
  if (state.mode === 'explore') drawExplore(was.fy !== state.fy || was.compare !== state.compare);
}
$('years').addEventListener('click', (e) => { const b = e.target.closest('[data-fy]'), s = e.target.closest('[data-step]'); if (b) pick(+b.dataset.fy); else if (s) step(+s.dataset.step); });
$('years').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], b = e.target.closest('[data-fy]'); if (!d || !b) return; const to = d > 0 ? b.nextElementSibling : b.previousElementSibling; if (to) { e.preventDefault(); to.focus({ preventScroll: true }); pick(+to.dataset.fy); } });
function step(d) { const y = S.years[S.years.findIndex((y) => y.fy === state.fy) + d]; if (y) pick(y.fy); }
document.querySelectorAll('.stage-bar [data-mode]').forEach((b) => b.addEventListener('click', () => { if (state.mode === b.dataset.mode) return; leave(location.href); setMode(b.dataset.mode, true); }));
function setMode(mode, jump) {
  state.mode = mode; const box = $('story'); box.dataset.mode = mode;
  document.querySelectorAll('.stage-bar [data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $('chapters').hidden = mode !== 'story'; $('explore').hidden = mode !== 'explore';
  if (mode === 'story') state.metric = 'money'; else if (jump && S.withFigures.length > 1 && S.years.find((y) => y.fy === state.fy)?.rev == null) state.fy = S.withFigures.at(-1).fy;
  set({}); move.refresh();
  if (jump) { scrollTo({ top: $('stage').parentElement.getBoundingClientRect().top + scrollY - $('bar').offsetHeight, behavior: 'instant' }); if (mode === 'explore') move.swap($('explore')); }
}
function drawExplore(soft) {
  const y = S.years.find((x) => x.fy === state.fy), c = S.years.find((x) => x.fy === state.compare), i = S.years.indexOf(y), m = margin(y), cm = c && margin(c);
  const free = (s) => s.replace(/\u00a0/g, ' '), cell = (v, f = money) => (v == null ? '<span class="na">Not available</span>' : `<span class="${v < 0 ? 'neg' : ''}">${free(f(v))}</span>`);
  const diff = (a, b, points) => (a == null || b == null ? '<span class="na">Can’t compare</span>' : points ? `${a - b > 0 ? '+' : a - b < 0 ? '−' : ''}${trim(Math.abs(a - b), 1)} points` : b > 0 && a > 0 ? pc((a / b - 1) * 100, true) : `${a >= b ? '+' : '−'}${money(Math.abs(a - b))}`);
  const kind = y.rev == null ? 'missing' : y.was ? 'reading' : 'reported';
  const rows = [['Revenue', y.rev, c?.rev, kind], ['Profit', y.pro, c?.pro, kind], ['Growth in revenue', y.growth ?? null, c?.growth ?? null, y.growth == null ? 'missing' : 'calculated', (v) => pc(v)], ['Profit margin', m, cm, m == null ? 'missing' : 'calculated', (v) => pc(v)]];
  $('explore').innerHTML = `<div class="ex-head"><h3>${y.label}</h3>${y.status ? badge(y.status) : ''}<div class="ex-step"><button class="btn btn-quiet" type="button" data-ex="-1" ${i ? '' : 'disabled'}>Previous</button><button class="btn btn-quiet" type="button" data-ex="1" ${i < S.years.length - 1 ? '' : 'disabled'}>Next</button></div></div>
  <p class="ex-say">${esc(y.title)}. ${esc(y.text)}</p>
  <div class="ex-tools"><label>Compare with <select id="compare"><option value="">No other year</option>${S.withFigures.filter((x) => x !== y).map((x) => `<option value="${x.fy}" ${x === c ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
  <div class="seg" role="group" aria-label="What the chart shows"><button type="button" data-metric="money" aria-pressed="${state.metric === 'money'}">Revenue and profit</button><button type="button" data-metric="margin" aria-pressed="${state.metric === 'margin'}">Margin</button></div></div>
  <table class="ex-table ${c ? 'two' : ''}"><thead><tr><th scope="col"><span class="vh">Measure</span></th><th scope="col">${y.label}</th>${c ? `<th scope="col">${c.label}</th><th scope="col">Change</th>` : '<th scope="col">Where it comes from</th>'}</tr></thead><tbody>${rows.map(([t, a, b, k, f]) => `<tr><th scope="row">${t}</th><td>${cell(a, f)}</td>${c ? `<td>${cell(b, f)}</td><td>${free(diff(a, b, !!f))}</td>` : `<td>${chip(k)}</td>`}</tr>`).join('')}</tbody></table>
  ${y.events.length ? `<h4>Filed that year</h4><ul class="events">${y.events.map((e) => `<li><time datetime="${e.date}">${showDate(e.date)}</time><button class="textbtn" type="button" data-proof="${prove(e.text, [e.rec])}">${esc(e.text)}</button></li>`).join('')}</ul>` : ''}
  <p>${proofBtn(`Filings for ${y.label}`, y.filings, 'See the original filings')}</p>`;
  if (soft) move.swap($('explore').querySelector('.ex-table'));
}
$('explore').addEventListener('click', (e) => { const s = e.target.closest('[data-ex]'), m = e.target.closest('[data-metric]'); if (s) { const d = s.dataset.ex; step(+d); const again = $('explore').querySelector(`[data-ex="${d}"]`); (again.disabled ? $('explore').querySelector('[data-ex]:not(:disabled)') : again)?.focus({ preventScroll: true }); } if (m) { set({ metric: m.dataset.metric }); $('explore').querySelector(`[data-metric="${m.dataset.metric}"]`).focus({ preventScroll: true }); } });
$('explore').addEventListener('change', (e) => { if (e.target.id === 'compare') { set({ compare: e.target.value ? +e.target.value : null }); $('compare').focus({ preventScroll: true }); } });

function drawKept() {
  const k = S.keeps, box = $('kept'); box.hidden = !k; if (!k) return;
  const last = k.list.at(-1), v = last.value, part = Math.min(100, Math.abs(v)), y = S.years.find((x) => x.fy === last.fy);
  box.innerHTML = `${scene.band ? `<div class="kept-pic" data-drift aria-hidden="true">${img({ ...scene.band, alt: '' }, '100vw')}</div>` : ''}<div class="container kept-in"><h2>${esc(k.headline)}</h2>
  <div class="hundred ${v < 0 ? 'loss' : ''}"><div class="track"><i style="width:${part}%"></i></div><div class="ends"><span><b>${v < 0 ? 'Lost' : 'Kept as profit'}</b> ${each(v)}</span><span>${v < 0 ? `Spent ${each(100 - v)} for every ₹100 earned` : `<b>Costs</b> ₹${(100 - v).toFixed(1)}`}</span></div></div>
  <p>${esc(k.text)}</p><p class="kept-foot">${S.withFigures.length > 1 ? '<button class="textbtn" type="button" data-see-margin aria-expanded="false" aria-controls="kept-more">See every year’s margin</button>' : ''}${proofBtn(`Accounts for ${last.label}`, [y.rec], 'See the filing', `Margin is profit divided by revenue: ${money(y.pro)} of ${money(y.rev)}.`)}</p><div class="kept-more" id="kept-more" hidden><div class="chart"></div></div></div>`;
}
function keptMargins(b) {
  const box = $('kept-more'), on = box.hidden; box.hidden = !on; b.setAttribute('aria-expanded', on); b.textContent = on ? 'Hide every year’s margin' : 'See every year’s margin';
  if (on && !box.dataset.drawn) { box.dataset.drawn = 1; const c = makeChart(box.firstElementChild, { onPick() {} }); c.set({ metric: 'margin', fy: S.withFigures.at(-1).fy }); c.load(S); move.redraw(c.svg); }
  move.refresh();
}

function drawPeople() {
  const box = $('people'), shares = S.funding.filter((e) => e.form === 'share allotment');
  const none = !(S.board.length + S.loans.length + shares.length); box.hidden = none; document.querySelector('.links [href="#people"]').hidden = none; if (none) return;
  const now = S.board.filter((p) => !p.to), start = S.board[0]?.from, stay = now.filter((p) => p.from === start).length;
  const head = !S.board.length ? 'The money it raised and borrowed' : !now.length ? 'No directors on record today' : stay === now.length ? `${cap(words(now.length))} ${now.length === 1 ? 'director' : 'directors'}, there from the start` : `${cap(words(now.length))} ${now.length === 1 ? 'director' : 'directors'}, ${words(stay)} there from the start`;
  const t = (d) => new Date(d).getTime(), a = Date.UTC(S.years[0].fy, 3, 1), b = Math.max(t(S.end), Date.UTC(S.years.at(-1).fy + 1, 2, 31)), x = (d) => ((t(d) - a) / (b - a)) * 100;
  const row = (name, sub, from, to, cls, recs) => { const l = Math.max(0, from ? x(from) : 0); return `<li><div><strong>${esc(name)}</strong><span>${esc(sub)}</span></div><div class="lane" aria-hidden="true"><i class="${cls}" style="left:${l}%;${cls === 'point' ? '' : `width:${Math.max(0.6, (to ? x(to) : 100) - l)}%`}"></i></div>${recs ? proofBtn(name, recs, 'Filing') : ''}</li>`; };
  const who = (n) => S.records.filter((r) => !r.bad && (personOf(r.raw) === n || people(r.raw).includes(n)));
  const y0 = S.years[0].fy, y1 = S.years.at(-1).fy + 1, st = Math.max(1, Math.ceil((y1 - y0) / 5)), marks = []; for (let y = y0 + 1; y <= y1; y += st) if (x(`${y}-01-01`) < 95) marks.push(y);
  box.innerHTML = `<h2>${esc(head)}</h2><div class="life"><div class="ruler num" aria-hidden="true"><div>${marks.map((y) => `<span style="left:${x(`${y}-01-01`)}%">${y}</span>`).join('')}</div></div><ul>${S.board.slice(0, 12).map((p) => row(p.name, `Director${p.from ? ` from ${showDate(p.from)}` : ''}${p.to ? ` to ${showDate(p.to)}` : ''}`, p.from, p.to, p.to ? 'past' : '', who(p.name))).join('')}${shares.slice(-6).map((e) => row(e.text.replace(/^.*raise /, 'Raised '), `New shares, ${showDate(e.date)}`, e.date, null, 'point', [e.rec])).join('')}${S.loans.slice(-6).map((l) => row(`${l.amount ? money(l.amount) : 'Unstated'} loan`, `${l.lender}, ${l.unclear ? 'repaid, date unclear' : l.to ? `repaid ${showDate(l.to)}` : 'no repayment on file'}`, l.from, l.to, `loan ${l.unclear ? 'unclear' : ''}`, [l.rec, l.end])).join('')}</ul></div>`;
}

let ids = 0;
const folded = (head, body, cls = '', open = false, name = '') => { const id = `f${ids++}`; return `<div ${name ? `id="${name}"` : ''} class="fold ${cls} ${open ? 'open' : ''}"><h3><button type="button" data-fold aria-expanded="${open}" aria-controls="${id}">${head}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg></button></h3><div class="fold-body" id="${id}"><div>${body}</div></div></div>`; };
function fold(b, travelling) { const f = b.closest('.fold'), on = !f.classList.contains('open'); f.classList.toggle('open', on); b.setAttribute('aria-expanded', on); if (travelling && 'onscrollend' in window) addEventListener('scrollend', () => setTimeout(move.refresh, 450), { once: true }); else setTimeout(move.refresh, travelling ? 2000 : 450); } // a refresh would cut a smooth scroll short

function drawNumbers() {
  const credits = [...new Map([scene.hero, scene.band, scene.detail, scene.close].filter(Boolean).map((p) => [p.credit.url, p])).values()];
  const about = `<dl class="kinds"><div><dt>${chip('reported')}</dt><dd>Copied from a filing</dd></div><div><dt>${chip('calculated')}</dt><dd>Worked out from filings</dd></div><div><dt>${chip('reading')}</dt><dd>Our judgement, explained</dd></div><div><dt>${chip('missing')}</dt><dd>Left blank, never guessed</dd></div></dl><p>${S.note ? `${esc(S.note)} ` : ''}Financial years run April to March. Events are placed by the date they were filed, which can be later than the date they happened.</p><p>The photographs show the trade, not this company. They are cropped and toned, by ${credits.map((p) => `<a href="${p.credit.url}">${esc(p.credit.by)}</a> (<a href="${p.credit.licUrl}">${p.credit.lic}</a>)`).join(', ')}, through Wikimedia Commons.</p>`;
  const ask = S.checks.filter((c) => c.level === 'check').length, done = S.checks.length - ask, LIMIT = 300, judged = S.years.filter((y) => y.status);
  const kindOf = (c) => (/^(gap|orphan|returns|part)/.test(c.id) ? 'missing' : /^(dup|clash|conflict|revision|twice|jump|board)/.test(c.id) ? 'reported' : /^units/.test(c.id) ? 'calculated' : 'reading');
  const item = (c, k) => folded(`<span class="f-title">${nb(c.title)}</span>${badge(c.status)}`, `<dl class="swap"><div><dt>In the filings</dt><dd>${c.strike ? `<s>${esc(c.filed)}</s>` : esc(c.filed)}</dd></div><div><dt>On this page</dt><dd>${esc(c.shown)}</dd></div></dl><p>${esc(c.why)}</p>${filedSets(c)}${c.compare ? tryIt(c) : ''}${c.settle ? `<p><b>To settle this:</b> ${esc(c.settle)}</p>` : ''}<p class="f-foot">${chip(kindOf(c))}${proofBtn(c.title, c.recs, 'See the filing', c.why)}</p>`, c.level, k === 0, findingId(c.id));
  $('numbers').firstElementChild.innerHTML = `<div class="numbers-side"><h2>Behind the Numbers</h2>
    <p>${ask ? `${cap(words(ask))} ${ask === 1 ? 'thing needs' : 'things need'} checking before you rely on this.` : 'Nothing here needs checking.'}${done ? ` We dealt with ${words(done)} ${done === 1 ? 'other' : 'others'}.` : ''}</p>
    ${judged.length ? `<h3 class="led-head">How we judged each year of accounts</h3><dl class="ledger">${STATUSES.map((k) => [k, judged.filter((y) => y.status === k)]).filter(([, l]) => l.length).map(([k, l]) => `<div><dt>${badge(k)}<b>${l.length} ${l.length === 1 ? 'year' : 'years'}</b></dt><dd>${MEANING[k]}</dd></div>`).join('')}</dl>` : ''}</div>
  <div class="numbers-list">${S.checks.length > 1 && ask && done ? `<div class="seg filter" role="group" aria-label="Which findings to show"><button type="button" data-filter="" aria-pressed="true">All</button><button type="button" data-filter="check" aria-pressed="false">To check</button><button type="button" data-filter="settled" aria-pressed="false">Dealt with</button></div>` : ''}
    ${S.checks.map(item).join('') || '<p class="calm">The filings agree with each other, so every figure is accepted.</p>'}
    ${S.left.length ? `<div class="left"><h3>We set aside ${words(S.left.length)} of ${S.records.length} entries</h3><ul>${S.left.slice(0, 20).map(leftRow).join('')}${S.left.length > 20 ? `<li><span>And ${S.left.length - 20} more, listed below</span></li>` : ''}</ul></div>` : ''}
    <div class="full">${folded('<span class="f-title">Every year in one table</span>', `<div class="scroller" tabindex="0" role="region" aria-label="Every year"><table class="num"><thead><tr><th scope="col">Year</th><th scope="col">Status</th><th scope="col">Revenue</th><th scope="col">Growth</th><th scope="col">Profit</th><th scope="col">Margin</th></tr></thead><tbody>${[...S.years].reverse().map((y) => { const m = margin(y); return `<tr><th scope="row">${y.label}</th><td>${y.status ? badge(y.status) : ''}</td>${y.rev == null ? `<td>${y.status ? 'Left blank' : 'None'}</td><td></td><td></td><td></td>` : `<td>${money(y.rev)}</td><td>${y.growth == null ? '' : pc(y.growth, true)}</td><td class="${y.pro < 0 ? 'neg' : ''}">${money(y.pro)}</td><td class="${m < 0 ? 'neg' : ''}">${m == null ? '' : pc(m)}</td>`}</tr>`; }).join('')}</tbody></table></div>`)}
    ${folded(`<span class="f-title">All ${S.records.length} filings as we received them</span>`, `<div class="scroller" tabindex="0" role="region" aria-label="All filings"><table class="raw"><thead><tr><th scope="col">Number</th><th scope="col">Form</th><th scope="col">Date as written</th><th scope="col">Status</th></tr></thead><tbody>${S.records.slice(0, LIMIT).map((r) => `<tr><td><button class="textbtn" type="button" data-proof="${prove(`Filing ${r.name.slice(0, 60)}`.replace('Filing Filing', 'Filing'), [r])}">${esc(r.name.slice(0, 40))}</button></td><td>${esc((r.form ?? '').slice(0, 40))}</td><td>${esc(String(r.raw?.filed ?? '').slice(0, 30))}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table>${S.records.length > LIMIT ? `<p>Showing the first ${LIMIT}.</p>` : ''}</div>`)}
    ${folded('<span class="f-title">About the labels, dates and photographs</span>', about, 'about')}</div></div>`;
}
$('numbers').addEventListener('click', (e) => {
  const f = e.target.closest('[data-filter]'), see = e.target.closest('[data-see]');
  if (f) { f.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === f)); $('numbers').querySelectorAll('.numbers-list > .fold').forEach((x) => { x.hidden = !!f.dataset.filter && !x.classList.contains(f.dataset.filter); }); move.refresh(); }
  if (see) { const box = see.closest('.try'), mid = box.querySelector('.mid'), filed = see.dataset.see === 'filed'; see.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === see)); move.barTo(mid, filed ? mid.dataset.filed : mid.dataset.ours); box.querySelector('.midv').textContent = filed ? mid.dataset.filedText : mid.dataset.oursText; }
});
/* Every set of accounts filed for the year in question, exactly as written and as we read it */
function filedSets(c) {
  const recs = /^(conflict|revision|unit|doubt|part|twice)/.test(c.id) ? S.records.filter((r) => r.kind === 'accounts' && r.fy === c.fy) : c.recs.filter((r) => r.kind === 'accounts');
  if (!recs.length || /^(units|dates|dup)/.test(c.id)) return '';
  const as = (v) => (v == null ? 'blank' : (typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 24)), cell = (r, n, raw) => `<td>${n == null ? 'None' : money(n)}<small>${esc(as(raw))} ${typeof r.raw.unit === 'string' ? esc(r.raw.unit.slice(0, 14)) : ''}</small></td>`;
  const order = [...recs].sort((a, b) => a.bad - b.bad || (a.date ?? '').localeCompare(b.date ?? ''));
  return `<div class="scroller sets" tabindex="0" role="region" aria-label="Accounts filed for this finding"><table class="num"><thead><tr><th scope="col">Filing</th><th scope="col">Revenue<small>and as written</small></th><th scope="col">Profit<small>and as written</small></th><th scope="col">Status</th></tr></thead><tbody>${order.slice(0, 20).map((r) => `<tr><th scope="row"><button class="textbtn" type="button" data-proof="${prove(`Filing ${r.name.slice(0, 60)}`, [r])}">${esc(r.name.slice(0, 24))}</button><small>${r.date ? showDate(r.date) : 'No clear date'}</small></th>${cell(r, r.rev, r.raw.revenue)}${cell(r, r.pro, r.raw.profit)}<td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>`;
}
function tryIt(c) {
  const max = Math.max(...c.compare.map((y) => Math.max(y.rev, y.alt ?? 0)));
  return `<div class="try"><div class="trio num">${c.compare.map((y) => `<div><span class="well"><i ${y.alt != null ? `class="mid" data-filed="${y.rev / max}" data-ours="${y.alt / max}" data-filed-text="${money(y.rev)}" data-ours-text="${money(y.alt)}"` : ''} style="--s:${y.rev / max}"></i></span><span>${y.y}</span><span class="${y.alt != null ? 'midv' : ''}">${money(y.rev)}</span></div>`).join('')}</div><div class="seg" role="group" aria-label="Compare the two readings"><button type="button" data-see="filed" aria-pressed="true">As filed</button><button type="button" data-see="ours" aria-pressed="false">If it meant ${c.alt.unit}</button></div></div>`;
}

function drawToday() {
  const b = S.withFigures.at(-1), box = $('today');
  box.innerHTML = `<h2>Where the Company Stands Today</h2>
  <div class="today-top"><div class="today-fig">${b ? `<p class="huge num" ${fit(money(b.rev))} data-v="${b.rev}">${money(b.rev)}</p><p class="today-say">Revenue in the year to March ${b.fy + 1}, with ${b.pro < 0 ? `a loss of ${money(-b.pro)}` : b.pro ? `${money(b.pro)} left as profit` : 'neither profit nor loss'}.</p>` : `<p class="today-say">${doubted(S) ? 'None of the accounts on file can be confirmed' : 'There are no accounts on file'}, so we can’t say how the business is doing.</p>`}</div>
  ${scene.hero ? `<figure class="today-pic"><div data-drift>${img(scene.close ?? scene.hero, '(max-width: 60rem) 100vw, 46vw')}</div><figcaption>Illustrative picture, not this company</figcaption></figure>` : ''}</div>
  ${bento.html(bigger(S, tell))}`;
  bento.start(S);
}
const bento = makeBento({ panel: $('insight'), esc, nb, chip, proofBtn, records: (recs) => records(recs), pc });

/* The last line: the company's years stand on the footer, then where this all came from */
function drawFoot() {
  const w = S.withFigures, top = Math.max(...w.map((y) => y.rev), 0), dates = S.records.filter((r) => r.date && !r.bad).map((r) => r.date).sort();
  $('foot').innerHTML = `${top ? `<div class="skyline container" aria-hidden="true">${S.years.map((y) => `<i style="--s:${(y.rev ?? 0) / top}"></i>`).join('')}</div>` : ''}<div class="foot-ground"><div class="container foot-in">
    <p class="foot-name">${esc(S.company)}</p>
    <div class="foot-notes"><p>Told from ${words(S.usedCount)} ${S.usedCount === 1 ? 'filing' : 'filings'}${dates.length ? `, ${dates[0] === dates.at(-1) ? `dated ${showDate(dates[0])}` : `dated ${showDate(dates[0])} to ${showDate(dates.at(-1))}`}` : ''}.${top ? ` Each column above is one year’s revenue${S.years.some((y) => y.missing) ? ', and a gap is a year with no accepted accounts' : ''}.` : ''}</p>
    <p>${at.startsWith('file:') ? 'Your file was read on this device and never uploaded.' : 'This company and its figures are made up.'} Nothing here is financial advice.</p></div>
    <p class="foot-end"><span>${BRAND}</span><a href="#main">Back to the top</a></p></div></div>`;
}

/* The original records behind a statement */
function showProof(p) {
  if (!p) return;
  $('evidence-title').textContent = p.title;
  $('evidence-body').innerHTML = `${p.why ? `<p>${esc(p.why)}</p>` : ''}${records(p.recs)}`;
  drawer.showModal(); drawer.scrollTop = 0;
}
function records(recs) {
  const val = (v) => (v == null ? 'Not given' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'number' ? v.toLocaleString('en-IN') : String(v));
  return recs.slice(0, 24).map((r) => `<article><header><h3>${esc((r.form ?? 'Entry').slice(0, 60))}</h3>${badge(r.status)}</header><dl>${r.raw && typeof r.raw === 'object' ? fields(r.raw, val) : `<div><dt>Entry</dt><dd>${esc(val(r.raw).slice(0, 300))}</dd></div>`}</dl><p>${r.why ? esc(r.why) : r.rev != null ? readAs(r) : ''}</p>${r.raw && typeof r.raw === 'object' ? `<details class="help"><summary>Exactly as received</summary><pre>${esc(JSON.stringify(r.raw, null, 1).slice(0, 3000))}</pre></details>` : ''}</article>`).join('');
}
const FIELD = { id: 'Filing number', filed: 'Filed on', financial_year: 'Financial year', capital_inr: 'Starting capital', shares: 'New shares', raised_inr: 'Money raised', amount_inr: 'Amount', name: 'Director' };
function fields(raw, val) {
  const unit = readUnit(raw.unit), rs = (v, by) => { const n = readNumber(v); return n == null || !by ? null : money(n * by); };
  return Object.entries(raw).filter(([k]) => k !== 'form' && !(k === 'unit' && unit)).slice(0, 20).map(([k, v]) => {
    let label = FIELD[k] ?? cap(k.replace(/_/g, ' ')), text = null;
    if (k === 'filed') { const d = readDate(v); if (d) text = showDate(d.iso) + (d.odd ? ` (written ${v})` : ''); }
    else if (k === 'revenue' || k === 'profit') { text = rs(v, unit); if (k === 'profit' && readNumber(v) < 0 && text) { label = 'Loss'; text = rs(-readNumber(v), unit); } }
    else if (k.endsWith('_inr')) text = rs(v, 1);
    return `<div><dt>${esc(label)}</dt><dd>${esc((text ?? val(v)).slice(0, 300))}</dd></div>`;
  }).join('');
}
function readAs(r) { return S.years.some((x) => x.rec === r) ? `${chip('reported')} On this page: ${money(r.rev)} revenue, ${money(Math.abs(r.pro))} ${r.pro < 0 ? 'loss' : 'profit'}.` : ''; }

/* Report, navigation */
async function download(b) {
  if (!S?.years.length) { toast('Open a company with filings first.'); return; }
  const was = b.textContent; b.disabled = true; b.textContent = 'Making the PDF';
  try { const { makeReport } = await import('./report.js'); const name = await makeReport({ brand: BRAND, S, book, tell, cover: cover(S), scene }); toast(`Saved ${name}`); }
  catch (e) { console.error(e); toast('We couldn’t make the PDF. Try again.'); }
  b.disabled = false; b.textContent = was;
}
let hush; function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(hush); hush = setTimeout(() => $('toast').classList.remove('on'), 4000); }
function shut() { $('bar').classList.remove('open'); $('menu').setAttribute('aria-expanded', 'false'); }
$('menu').addEventListener('click', () => $('menu').setAttribute('aria-expanded', $('bar').classList.toggle('open')));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('bar').classList.contains('open')) { shut(); $('menu').focus(); } });
const links = [...document.querySelectorAll('.links a')];
let due = false;
function where() {
  due = false; const max = document.documentElement.scrollHeight - innerHeight; $('progress').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  let on = null; for (const a of links) { const t = document.querySelector(a.hash); if (t && !t.hidden && t.getBoundingClientRect().top < innerHeight * 0.4) on = a; }
  for (const a of links) a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  $('bar').classList.toggle('deep', scrollY > 40);
}
addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(where); } saveSoon(); }, { passive: true });

arrive(history.state);
