import { readFile, showDate, fyLabel, MAX_BYTES } from './read.js';
import { buildStory, money, words, cap } from './story.js';
import { stageMotion, sectionMotion, stopMotion } from './motion.js';
import { sceneFor } from './scenes.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const WINDOW = 12;
let story = null, first = 0, at = 0, stage = null;

/* Opening files */
const dialog = $('open');
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { showError(null); dialog.showModal(); }));
$('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
$('state').addEventListener('click', (e) => { if (e.target.closest('[data-again]')) { showError(null); dialog.showModal(); } const f = e.target.closest('[data-file]'); if (f) openSample(f.dataset.file); });
dialog.querySelectorAll('[data-file]').forEach((b) => b.addEventListener('click', () => openSample(b.dataset.file)));
$('file').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
const drop = $('drop');
for (const t of ['dragenter', 'dragover']) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); });
for (const t of ['dragleave', 'drop']) drop.addEventListener(t, () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });

function showError(err) {
  const box = $('open-error');
  box.hidden = !err;
  box.innerHTML = err ? `<strong>${esc(err.title)}</strong>${esc(err.body)}${err.snippet ? `<q>${esc(err.snippet)}</q>` : ''}${story ? ' Your last company is still open.' : ''}` : '';
  if (err) { if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; }
}
async function openFile(f) {
  if (!f) return;
  if (f.size > MAX_BYTES) return showError({ title: 'This file is too big', body: 'We can read files up to 5 MB. Try exporting one company at a time.' });
  let text; try { text = await f.text(); } catch { return showError({ title: 'We couldn’t open that file', body: 'It may have moved or been deleted. Choose it again.' }); }
  if (load(text)) history.replaceState(null, '', location.pathname);
}
async function openSample(name) {
  let text;
  try { const r = await fetch(`data/${name}.json`); if (!r.ok) throw 0; text = await r.text(); }
  catch { return fallback({ title: 'We couldn’t load this company', body: 'Check your connection and try again, or open a file from your device.' }); }
  if (load(text)) history.replaceState(null, '', `?company=${encodeURIComponent(name)}`);
}
function fallback(err) { if (story) return showError(err); blank(err.title, err.body); }
function load(text) {
  const file = readFile(text);
  if (!file.ok) { fallback(file); return false; }
  story = buildStory(file);
  if (dialog.open) dialog.close();
  render(); return true;
}
function blank(title, body, extra = '') {
  stopMotion(); $('report').hidden = true; $('state').hidden = false;
  $('state').innerHTML = `<h1>${esc(title)}</h1><p>${esc(body)}</p>${extra}<p class="actions"><button class="btn btn-main" type="button" data-again>Open another file</button><button class="textbtn" type="button" data-file="tarangini-packaging">See an example company</button></p>`;
}

/* Drawing the report */
function render() {
  const s = story;
  document.title = `${s.company}: story from its filings | FileSure`;
  $('footnote').textContent = `${s.note ? `${s.note} ` : ''}Financial years run April to March. Events are placed by the date they were filed, which can be later than the date they happened.`;
  scrollTo({ top: 0, behavior: 'instant' });
  if (!s.years.length) {
    const list = s.left.length ? `<div class="left"><h3>Entries we couldn’t use</h3><ul>${s.left.slice(0, 20).map(leftRow).join('')}</ul></div>` : '';
    return s.left.length ? blank(`We couldn’t use any of ${s.company}’s filings`, 'Every entry in the file has something wrong with it.', list)
      : blank(`${s.company} has no filings yet`, 'The file names the company but lists no filings. New companies usually file their first accounts after their first financial year ends.');
  }
  $('state').hidden = true; $('report').hidden = false;
  $('company').textContent = s.company;
  $('headline').textContent = s.headline;
  $('summary').textContent = s.summary;
  document.body.classList.toggle('long', s.company.length > 70);
  const link = $('tochecks');
  link.textContent = s.open ? `${cap(words(s.open))} ${s.open === 1 ? 'thing' : 'things'} to check first` : s.left.length ? 'See what we left out' : 'See how we read the filings';
  first = Math.max(0, s.years.length - WINDOW); at = 0;
  drawStage(); drawScene(); drawKeeps(); drawPeople(); drawChecks(); drawRecord();
  sectionMotion();
}
const view = () => story.years.slice(first, first + WINDOW);
const MARK = { incorporation: 'Set up', 'share allotment': 'Shares issued', 'loan registered': 'Loan taken', 'loan repaid': 'Loan repaid', 'director joined': 'Board change', 'director left': 'Board change' };
const compact = (v) => money(v).replace('\u00a0crore', '\u00a0cr');

function drawStage() {
  const ys = view(), figs = ys.filter((y) => y.rev != null), max = Math.max(...figs.map((y) => y.rev), 0) || 1;
  const gain = Math.max(...figs.map((y) => y.pro), 0), loss = Math.max(...figs.map((y) => -y.pro), 0), span = gain + loss || 1;
  const zero = (gain / span) * 100;
  const track = $('track');
  track.classList.toggle('nofigs', !figs.length);
  $('legend').innerHTML = `<span class="key" style="--k:var(--color-accent)">Revenue</span><span class="key" style="--k:var(--color-ink)">Profit</span>${loss ? '<span class="key" style="--k:var(--color-loss)">Loss</span>' : ''}${ys.some((y) => y.was) ? '<span class="key striped">Our reading</span>' : ''}<span class="note">Profit bars have their own scale</span>${story.years.length > WINDOW ? `<button class="textbtn" type="button" data-shift="-1" ${first === 0 ? 'disabled' : ''}>Earlier years</button><button class="textbtn" type="button" data-shift="1" ${first + WINDOW >= story.years.length ? 'disabled' : ''}>Later years</button>` : ''}`;
  $('legend').querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => {
    first = Math.min(Math.max(0, first + b.dataset.shift * WINDOW), story.years.length - WINDOW); at = 0; drawStage();
  }));
  const chart = $('chart');
  chart.style.setProperty('--n', ys.length); chart.style.setProperty('--zero', `${zero}%`); chart.style.setProperty('--split', '26%');
  chart.innerHTML = `<div class="slab" aria-hidden="true"></div>${ys.map((y, i) => {
    const h = y.rev == null ? 45 : (y.rev / max) * 88;
    const marks = [...new Set(y.events.map((e) => MARK[e.form]).filter(Boolean))].slice(0, 2).join(', ');
    const label = `${y.label}. ${y.title}. ${y.rev == null ? 'No accounts' : `Revenue ${money(y.rev)}, ${y.pro < 0 ? `loss ${money(-y.pro)}` : `profit ${money(y.pro)}`}`}`;
    return `<button class="col" type="button" data-i="${i}" aria-label="${esc(label)}"><span class="up" style="--h:${h}%">${y.rev != null ? `<span class="bar rise ${y.was ? 'striped' : ''}" style="height:${h}%"></span><span class="val num">${compact(y.rev)}</span>` : y.missing ? `<span class="bar none"></span><span class="val">${y.unread ? 'Unreadable' : 'Not filed'}</span>` : ''}</span><span class="dn">${y.pro ? `<span class="bar rise ${y.pro > 0 ? 'gain' : 'lost'}" style="height:${(Math.abs(y.pro) / span) * 100}%"></span>` : ''}</span><span class="under"><span class="yr"><span class="long">${y.label}</span><span class="short">’${y.label.slice(-2)}</span></span><span class="marks">${marks}</span></span></button>`;
  }).join('')}`;
  $('panel').innerHTML = `<div class="told"></div><div class="steps"><button class="btn btn-quiet" type="button" data-step="-1">Previous year</button><button class="btn btn-main" type="button" data-step="1">Next year</button><span></span></div>`;
  chart.querySelectorAll('.col').forEach((c) => c.addEventListener('click', () => choose(+c.dataset.i)));
  $('panel').querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => choose(at + +b.dataset.step)));
  showYear(0, false);
  stage = stageMotion({ track, stage: $('stage'), count: ys.length, onYear: (i, started) => { if (i !== at) showYear(i, true); fade(started); }, tallest });
}
function choose(i) {
  i = Math.min(Math.max(0, i), view().length - 1);
  $('panel').querySelector('.told').setAttribute('aria-live', 'polite');
  if (!stage?.goTo(i)) showYear(i, true);
}
$('chart').addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
  const c = $('chart').querySelectorAll('.col')[+document.activeElement.dataset.i + d]; if (!c) return;
  e.preventDefault(); c.focus({ preventScroll: true }); choose(+c.dataset.i);
});
$('start').addEventListener('click', () => { if (!stage?.goTo(0, true)) $('stage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });

const fade = (started) => $('chart').querySelectorAll('.col').forEach((c, i) => c.classList.toggle('ahead', started && i > at));
function yearHTML(y) {
  const tag = y.tags.find((t) => t.level === 'check') ?? y.tags[0];
  return `<div><p class="when">${y.label}</p><h2>${esc(y.title)}</h2><p class="line">${esc(y.text)}</p>${tag ? `<p class="tag ${tag.level}"><a href="#checks">${esc(tag.text)}</a></p>` : ''}</div>
  <ul class="happen">${y.events.slice(0, 3).map((e) => `<li><time datetime="${e.date}">${showDate(e.date)}</time>${esc(e.text)}</li>`).join('')}${y.events.length > 3 ? `<li>And ${words(y.events.length - 3)} more</li>` : ''}</ul>
  <dl class="figs">${y.rev == null ? '' : `<div><dt>Revenue</dt><dd class="num" data-v="${y.rev}">${money(y.rev)}</dd></div><div><dt>${y.pro < 0 ? 'Loss' : 'Profit'}</dt><dd class="num" data-v="${Math.abs(y.pro)}">${money(Math.abs(y.pro))}</dd></div>`}</dl>`;
}
function showYear(i, animate) {
  const ys = view(), y = ys[i], told = $('panel').querySelector('.told'), was = ys[at];
  at = i;
  told.innerHTML = yearHTML(y);
  $('chart').querySelectorAll('.col').forEach((c, k) => { c.classList.toggle('now', k === i); c.setAttribute('aria-current', k === i ? 'true' : 'false'); });
  const [prev, next] = $('panel').querySelectorAll('[data-step]');
  prev.disabled = i === 0; next.disabled = i === ys.length - 1;
  $('panel').querySelector('.steps span').textContent = `Year ${i + 1} of ${ys.length}`;
  import('./motion.js').then((m) => m.yearMotion({ slab: $('chart').querySelector('.slab'), told, i, from: was, animate }));
}
/** Height of the tallest year in the panel, so the pin can tell whether it fits. */
function tallest() {
  const told = $('panel').querySelector('.told'), keep = told.innerHTML; let h = 0;
  for (const y of view()) { told.innerHTML = yearHTML(y); h = Math.max(h, told.scrollHeight); }
  told.innerHTML = keep;
  return h;
}

function drawScene() {
  const box = $('scene'), s = sceneFor(story);
  box.hidden = !s; box.innerHTML = '';
  if (!s) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.innerHTML = `<div class="scene-frame">${s.video && !calm ? `<video src="${s.video}" poster="${s.src}" autoplay muted loop playsinline></video>` : `<img src="${s.src}" alt="${esc(s.alt)}" loading="lazy" width="1680" height="720">`}</div><figcaption>Illustrative picture made with AI. It does not show ${esc(story.company)}, its people or its premises.</figcaption>`;
}

function drawKeeps() {
  const k = story.keeps; $('keeps').hidden = !k; if (!k) return;
  const ys = view().filter((y) => y.rev > 0 || y.missing), vals = ys.map((y) => (y.rev > 0 ? (y.pro / y.rev) * 100 : null));
  const hi = Math.max(...vals.filter((v) => v != null), 0), lo = Math.max(...vals.filter((v) => v != null).map((v) => -v), 0), span = hi + lo || 1, z = (lo / span) * 100;
  $('keeps').firstElementChild.innerHTML = `<div><h2>${esc(k.headline)}</h2><p class="say">${esc(k.text)}</p></div><ul class="rates num" style="--z:${z}%" aria-label="Profit kept from every ₹100 of revenue, by year">${ys.map((y, i) => {
    const v = vals[i], w = (Math.abs(v) / span) * 100;
    return `<li><span>${y.label}</span><span class="lane">${v == null ? '<span class="blankyear">No accounts</span>' : `<i class="${v < 0 ? 'lost' : ''}" style="left:${v < 0 ? z - w : z}%;width:${w}%"></i>`}</span><span class="v">${v == null ? '' : `${v < 0 ? '−' : ''}₹${Math.abs(v).toFixed(1)}`}</span></li>`;
  }).join('')}</ul>`;
}

function drawPeople() {
  const s = story, box = $('people'), shares = s.funding.filter((e) => e.form === 'share allotment');
  box.hidden = !(s.board.length + s.loans.length + shares.length); if (box.hidden) return;
  const now = s.board.filter((p) => !p.to), start = s.board[0]?.from, stay = now.filter((p) => p.from === start).length;
  const head = !s.board.length ? 'The money it raised and borrowed' : !now.length ? 'No directors on record today' : stay === now.length ? `${cap(words(now.length))} ${now.length === 1 ? 'director' : 'directors'} on record, there from the start` : `${cap(words(now.length))} ${now.length === 1 ? 'director' : 'directors'} on record, ${words(stay)} there from the start`;
  const t = (d) => new Date(d).getTime(), a = Date.UTC(story.years[0].fy, 3, 1), b = Math.max(t(s.end), Date.UTC(s.years.at(-1).fy + 1, 2, 31)), x = (d) => ((t(d) - a) / (b - a)) * 100;
  const row = (name, sub, from, to, cls = '') => { const l = Math.max(0, from ? x(from) : 0); return `<li class="who"><div><strong>${esc(name)}</strong><span class="sub">${esc(sub)}</span></div><div class="lane2" aria-hidden="true"><i class="${cls}" style="left:${l}%;${cls === 'point' ? '' : `width:${Math.max(0.5, (to ? x(to) : 100) - l)}%`}"></i></div></li>`; };
  const y0 = s.years[0].fy, y1 = s.years.at(-1).fy + 1, step = Math.max(1, Math.ceil((y1 - y0) / 4)), ticks = []; for (let y = y0 + 1; y <= y1; y += step) ticks.push(y);
  box.innerHTML = `<h2>${esc(head)}</h2><ul class="life">${s.board.slice(0, 12).map((p) => row(p.name, `Director${p.from ? ` from ${showDate(p.from)}` : ''}${p.to ? ` to ${showDate(p.to)}` : ''}`, p.from, p.to)).join('')}${shares.slice(-6).map((e) => row(e.text.replace(/^.*raise /, 'Raised '), `New shares, ${showDate(e.date)}`, e.date, null, 'point')).join('')}${s.loans.slice(-6).map((l) => row(`${l.amount ? money(l.amount) : 'Unstated'} loan`, `${l.lender}, ${l.unclear ? 'repaid, date unclear' : l.to ? `repaid ${showDate(l.to)}` : 'no repayment on file'}`, l.from, l.to, `loan ${l.unclear ? 'unclear' : ''}`)).join('')}</ul><div class="scale num" aria-hidden="true"><div>${ticks.filter((y) => x(`${y}-01-01`) < 95).map((y) => `<span style="left:${x(`${y}-01-01`)}%">${y}</span>`).join('')}</div></div>`;
}

const leftRow = (r) => `<li><b>${esc(r.name.slice(0, 60))}${r.form ? `, ${esc(r.form.slice(0, 60))}` : ''}</b><span>${esc(r.why)}</span></li>`;
function drawChecks() {
  const s = story, ask = s.checks.filter((c) => c.level === 'check'), done = s.checks.filter((c) => c.level !== 'check');
  const swap = (c) => `<dl class="swap"><div><dt>In the filings</dt><dd class="num">${c.strike ? `<s>${esc(c.filed)}</s>` : esc(c.filed)}</dd></div><div><dt>On this page</dt><dd class="num">${esc(c.shown)}</dd></div></dl>`;
  $('checks').firstElementChild.innerHTML = `<h2>${ask.length ? `${cap(words(ask.length))} ${ask.length === 1 ? 'thing' : 'things'} to check before you rely on this` : 'Nothing here needs checking'}</h2>
  <p class="say">${ask.length ? 'We found these in the filings themselves. Ask the company, or look at the original forms.' : 'The filings agree with each other. This is how we read them.'}</p>
  ${s.left.length ? `<div class="left"><h3>We left out ${words(s.left.length)} of ${s.records.length} entries</h3><ul>${s.left.slice(0, 20).map(leftRow).join('')}${s.left.length > 20 ? `<li>And ${s.left.length - 20} more, listed below</li>` : ''}</ul></div>` : ''}
  <div class="asks">${ask.map((c) => `<article class="ask"><h3>${esc(c.title)}</h3><div>${swap(c)}<p class="why">${esc(c.why)}</p>${c.compare ? tryIt(c) : ''}</div></article>`).join('')}</div>
  ${done.length ? `<div class="sorted"><h3>${cap(words(done.length))} we have already dealt with</h3>${done.map((c) => `<details><summary><b>${esc(c.title)}</b><span>${esc(c.shown)}</span></summary><p>In the filings: ${esc(c.filed)}. ${esc(c.why)}</p></details>`).join('')}</div>` : ''}`;
  $('checks').querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    const mid = seg.parentElement.querySelector('.mid'), filed = b.dataset.see === 'filed';
    import('./motion.js').then((m) => m.barTo(mid, filed ? mid.dataset.filed : mid.dataset.ours));
    seg.parentElement.querySelector('.midv').textContent = filed ? mid.dataset.filedText : mid.dataset.oursText;
  }));
}
function tryIt(c) {
  const max = Math.max(...c.compare.map((y) => Math.max(y.rev, y.was ?? 0)));
  return `<div class="try"><div class="trio num">${c.compare.map((y) => `<div><span class="well"><i ${y.was != null ? `class="mid" data-filed="${y.was / max}" data-ours="${y.rev / max}" data-filed-text="${compact(y.was)}" data-ours-text="${compact(y.rev)}"` : ''} style="--s:${y.rev / max}"></i></span><span>${y.y}<br><span class="${y.was != null ? 'midv' : ''}">${compact(y.rev)}</span></span></div>`).join('')}</div><div class="seg" role="group" aria-label="Compare the two readings"><button type="button" data-see="filed" aria-pressed="false">As filed</button><button type="button" data-see="ours" aria-pressed="true">Our reading</button></div></div>`;
}

function drawRecord() {
  const s = story, LIMIT = 300;
  $('record').innerHTML = `<h2>Every year in one table</h2><table class="num"><thead><tr><th scope="col">Year</th><th scope="col">Revenue</th><th scope="col">Change</th><th scope="col">Profit</th></tr></thead><tbody>${[...s.years].reverse().map((y) => `<tr><th scope="row">${y.label}</th>${y.rev == null ? `<td>${y.unread ? 'Unreadable' : y.missing ? 'Not filed' : 'None'}</td><td></td><td></td>` : `<td>${money(y.rev)}${y.was ? `<small>Filed as ${money(y.was.rev)}</small>` : ''}</td><td>${y.growth == null ? '' : `${y.growth > 0 ? '+' : y.growth < 0 ? '−' : ''}${Math.abs(y.growth)}%`}</td><td>${y.pro < 0 ? `<span class="lossy">${money(y.pro)}</span>` : money(y.pro)}</td>`}</tr>`).join('')}</tbody></table>
  <details class="raw"><summary>See all ${s.records.length} entries as we received them</summary><div class="scroller" tabindex="0" role="region" aria-label="All entries"><table><thead><tr><th scope="col">Number</th><th scope="col">Form</th><th scope="col">Date as written</th><th scope="col">Year</th><th scope="col">What we did</th></tr></thead><tbody>${s.records.slice(0, LIMIT).map((r) => `<tr><td>${esc(r.name.slice(0, 60))}</td><td>${esc((r.form ?? '').slice(0, 60))}</td><td>${esc(String(r.raw?.filed ?? '').slice(0, 30))}</td><td>${r.fy != null ? fyLabel(r.fy) : ''}</td><td>${r.status}</td></tr>`).join('')}</tbody></table>${s.records.length > LIMIT ? `<p>Showing the first ${LIMIT}.</p>` : ''}</div></details>`;
}

const asked = new URLSearchParams(location.search).get('company');
openSample(/^[a-z-]+(\/[a-z-]+)?$/.test(asked ?? '') ? asked : 'tarangini-packaging');
