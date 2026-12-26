// "The Bigger Picture": draws the five closing cards, the revenue plot inside one of them, and the panel a card opens into.
import { money } from './story.js';
import { margin } from './chronicle.js';
import { sayGap } from './validate.js';
import * as move from './motion.js';

const OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-6 6"/><path d="M10 19H5v-5M5 19l6-6"/></svg>';
const isMoney = (t) => t.startsWith('₹');

export function makeBento({ panel, esc, nb, chip, proofBtn, records, pc }) {
  let cards = [], S = null, now = 0, watcher = null;
  const inner = panel.querySelector('.insight-in');
  const cardOf = (i) => document.querySelector(`.bt[data-card="${i}"] .bt-card`);
  const figure = (c, cls) => `<p class="${cls} ${isMoney(c.figure) ? (c.figure.length > 13 ? 'long' : '') : 'words'}" ${c.value != null && cls === 'bt-fig' ? `data-v="${c.value}"` : ''}>${nb(c.figure)}</p>`;
  const say = (c) => (c.say ? `<p class="bt-say">${nb(c.say)}</p>` : '');
  const line = (c) => `<p class="bt-line">${nb(c.line)}</p>`;

  const draw = {
    // Every year up to the best one, to scale: profits stand on the zero line, losses hang from it.
    rise(c) {
      const v = c.run.map((y) => y.pro ?? 0), hi = Math.max(...v, 0), lo = Math.min(...v, 0), all = hi - lo, end = c.run.length - 1;
      const near = Math.max(0, ...v.slice(0, Math.max(3, Math.ceil(v.length / 4)))); // the first label clears the columns beside it
      const bar = (y, i) => { const h = (Math.abs(y.pro ?? 0) / all) * 100, up = y.pro > 0; return `<span class="${y.pro == null ? 'none' : up ? (i === end ? 'top' : '') : 'below'}">${y.pro ? `<i style="${up ? `bottom:${(-lo / all) * 100}%` : `top:${(hi / all) * 100}%`};height:${h}%"></i>` : ''}${i === 0 || i === end ? `<b style="bottom:calc(${((-lo + (i === end ? hi : near)) / all) * 100}% + 8px)">${y.label}</b>` : ''}</span>`; };
      return `${figure(c, 'bt-fig')}<div>${say(c)}${line(c)}</div>${hi ? `<div class="stand" aria-hidden="true" style="--zero:${(-lo / all) * 100}%">${c.run.map(bar).join('')}</div>` : ''}`;
    },
    // The fall itself: the neighbouring years that lead into it, against a true zero.
    fall(c) {
      if (!c.run.length) return `<div></div>${figure(c, 'bt-fig')}${say(c)}${line(c)}`;
      const v = c.run.map((y) => y[c.measure]), hi = Math.max(0, ...v), lo = Math.min(0, ...v), Y = (n) => 14 + ((hi - n) / (hi - lo || 1)) * 72, X = (i) => (v.length === 1 ? 50 : 8 + (i / (v.length - 1)) * 84), d = v.map((n, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(n)}`).join('');
      const shape = v.length === 1 ? `<path class="wash" d="M42 ${Y(0)}H58V${Y(v[0])}H42Z"/>` : `<path class="wash" d="${d}L${X(v.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z"/><path class="draw" pathLength="1" d="${d}"/>`;
      return `<div class="plunge" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><line class="zero" x1="0" x2="100" y1="${Y(0)}" y2="${Y(0)}"/>${shape}</svg><b style="left:${X(v.length - 1)}%;top:${Y(v.at(-1))}%"></b><span style="right:var(--space-md);top:calc(${Y(0)}% - 18px)">₹0</span>${v.length > 1 ? `<span style="left:${X(0)}%;bottom:0">${c.run[0].label}</span>` : ''}<span style="right:${v.length > 1 ? 100 - X(v.length - 1) : 46}%;bottom:0">${c.run.at(-1).label}</span></div>${figure(c, 'bt-fig')}${say(c)}${line(c)}`;
    },
    trend(c) {
      return `${figure(c, 'bt-fig')}${say(c)}${line(c)}${c.run.length ? `<div class="plot-box"><div class="plot" role="slider" tabindex="0" aria-label="Revenue by year" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="${c.run.length - 1}"><svg aria-hidden="true"></svg></div><p class="plot-key">${c.run.some((y) => y.missing) ? `<span><i></i>No accepted accounts, left blank</span>` : ''}</p></div>` : ''}`;
    },
    // One page for each year of accounts. Blank pages are years we don't have, and the last is everything since.
    edge(c) {
      const p = c.pages ?? [], n = p.length;
      return `<div class="pages" style="--n:${n || 1}" aria-hidden="true">${p.map((y, i) => `<span class="page ${y.rev == null ? 'blank-page' : ''}" style="--i:${i}">${y.label}</span>`).join('')}<span class="page blank-page" style="--i:${n || 1}">Since then</span></div>${figure(c, 'bt-fig')}${say(c)}${line(c)}`;
    },
    ask(c) {
      return `<div class="ask-words"><div>${figure(c, 'bt-fig')}${line(c)}</div>${c.evidence ? proofBtn(c.figure, c.evidence, 'Inspect the filing evidence', c.why) : ''}</div>${c.pair ? `<dl class="pair ${c.kind === 'reading' ? 'read' : ''} ${c.pair.some(([, x]) => x.length > 12) ? 'tall' : ''}">${c.pair.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${nb(v)}</dd></div>`).join('')}</dl>` : ''}`;
    },
  };
  function html(list) {
    cards = list;
    return `<div class="bigger" id="bigger"><div class="bigger-head"><h2>The Bigger Picture</h2><p>Five insights that define the company’s journey.</p></div><ul class="bento">${cards.map((c, i) => `<li class="bt t-${c.id}" data-card="${i}"><article class="bt-card"><h3><button class="bt-open" type="button" data-insight="${i}" aria-haspopup="dialog">${c.title}${OPEN}</button></h3>${draw[c.id](c)}</article></li>`).join('')}</ul></div>`;
  }

  /* The revenue plot: true zero, no line across a missing year, one tab stop */
  function start(story) {
    S = story; watcher?.disconnect();
    const c = cards.find((x) => x.id === 'trend'), box = document.querySelector('.plot'); if (!box) return;
    const card = box.closest('.bt-card'), svg = box.firstElementChild, fig = card.querySelector('.bt-fig'), label = card.querySelector('.bt-say'), ys = c.run, end = ys.length - 1;
    let at = end, X, Y, size = 0;
    const text = (y) => (y.rev == null ? `${sayGap(y)}, ${y.label}` : `Revenue in ${y.label}${y.growth == null ? '' : `, ${pc(y.growth, true)} on the year before`}`);
    function paint() {
      const W = box.clientWidth, H = box.clientHeight, n = ys.length, top = 26, foot = 24, max = Math.max(...ys.map((y) => y.rev ?? 0)) || 1, step = W / n; if (!W) return; size = W;
      X = (i) => step * (i + 0.5); Y = (v) => H - foot - (v / max) * (H - foot - top);
      const runs = []; ys.forEach((y, i) => { if (y.rev == null) return; const r = runs.at(-1); if (r?.at(-1) === i - 1) r.push(i); else runs.push([i]); });
      const every = Math.ceil(n / Math.max(2, Math.floor(W / 66))), d = (r) => r.map((i, k) => `${k ? 'L' : 'M'}${X(i)} ${Y(ys[i].rev)}`).join('');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<line class="grid" x1="0" x2="${W}" y1="${Y(max)}" y2="${Y(max)}"/><text x="0" y="${Y(max) - 8}">${money(max)}</text>${ys.map((y, i) => (y.rev == null ? `<rect class="gap" x="${X(i) - step * 0.36}" width="${step * 0.72}" y="${top + 6}" height="${H - foot - top - 6}"/>` : '')).join('')}${runs.map((r) => (r.length > 1 ? `<path class="wash" d="${d(r)}L${X(r.at(-1))} ${Y(0)}L${X(r[0])} ${Y(0)}Z"/><path class="draw" pathLength="1" d="${d(r)}"/>` : '')).join('')}<line class="zero" x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/>${ys.map((y, i) => (y.rev == null ? '' : `<circle class="pt" cx="${X(i)}" cy="${Y(y.rev)}" r="${step < 26 ? 3 : 5.5}"/>`)).join('')}${ys.map((y, i) => ((end - i) % every ? '' : `<text x="${X(i)}" y="${H - 4}" text-anchor="middle">${y.label}</text>`)).join('')}<g class="sel"></g>`;
      mark();
    }
    function mark() { const y = ys[at]; svg.querySelector('.sel').innerHTML = `<line class="cursor" x1="${X(at)}" x2="${X(at)}" y1="${y.rev == null ? 32 : Y(y.rev)}" y2="${Y(0)}"/>${y.rev == null ? '' : `<circle class="on" cx="${X(at)}" cy="${Y(y.rev)}" r="8"/>`}`; box.setAttribute('aria-valuenow', at); box.setAttribute('aria-valuetext', `${y.rev == null ? '' : `${money(y.rev)}. `}${text(y)}`); }
    function pick(i) { i = Math.max(0, Math.min(end, i)); if (i === at) return; at = i; const y = ys[i]; move.settle(fig); fig.classList.toggle('words', y.rev == null); fig.classList.toggle('long', y.rev != null && money(y.rev).length > 13); fig.textContent = y.rev == null ? y.status ?? 'Left blank' : money(y.rev); label.innerHTML = nb(text(y)); mark(); }
    const near = (e) => pick(Math.floor(((e.clientX - box.getBoundingClientRect().left) / box.clientWidth) * ys.length));
    box.addEventListener('pointermove', near); box.addEventListener('pointerdown', near);
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && document.activeElement !== box) pick(end); });
    box.addEventListener('blur', () => pick(end));
    box.addEventListener('keydown', (e) => { const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: end }[e.key]; if (to != null) { e.preventDefault(); pick(to); } });
    paint(); watcher = new ResizeObserver(() => { if (box.clientWidth !== size) paint(); }); watcher.observe(box);
  }

  /* The panel */
  const part = (title, body) => (body ? `<section data-in><h3>${title}</h3>${body}</section>` : '');
  function table(c) { return `<div class="scroller" tabindex="0" role="region" aria-label="Revenue by year"><table class="num"><thead><tr><th scope="col">Year</th><th scope="col">Revenue</th><th scope="col">Growth</th><th scope="col">Margin</th></tr></thead><tbody>${[...c.run].reverse().map((y) => `<tr><th scope="row">${y.label}</th>${y.rev == null ? `<td>${y.status ?? 'None'}</td><td></td><td></td>` : `<td>${money(y.rev)}</td><td>${y.growth == null ? '' : pc(y.growth, true)}</td><td>${margin(y) == null ? '' : pc(margin(y))}</td>`}</tr>`).join('')}</tbody></table></div>`; }
  function fill(i) {
    const c = cards[now = i], prev = cards[i - 1], next = cards[i + 1];
    panel.className = `insight t-${c.id}`;
    const filed = c.recs.slice(0, 40).map((r, k) => `<details class="filed" ${k === 0 ? 'open' : ''}><summary>${esc((r.form ?? 'Entry').slice(0, 60))}${r.raw?.financial_year ? `, ${esc(String(r.raw.financial_year).slice(0, 20))}` : ''}<span>${esc(r.name.slice(0, 40))}</span></summary>${records([r])}</details>`).join('');
    inner.innerHTML = `<div class="insight-lead"><h2 id="insight-title" tabindex="-1" data-in>${c.title}</h2>${figure(c, 'insight-fig')}<div data-in>${say(c)}${line(c)}${c.why ? `<p class="bt-line">${nb(c.why)}</p>` : ''}${chip(c.kind)}</div></div>
    <div class="insight-body" tabindex="0" role="region" aria-label="Details">${part({ rise: 'What went well', fall: 'What went wrong', trend: 'The trend so far', edge: 'What we can’t tell', ask: 'What to ask the company' }[c.id], c.points.length ? `<ul class="points">${c.points.map((p) => `<li><p>${nb(p.text)}</p><p class="f-foot">${chip(p.kind)}${proofBtn(p.text, p.recs)}</p></li>`).join('')}</ul>` : '')}
    ${part('The figures', c.table ? table(c) : (c.pair || c.figures.length ? `<dl class="facts">${[...(c.pair ?? []), ...c.figures].map(([k, v]) => `<div><dt>${nb(k)}</dt><dd>${nb(v)}</dd></div>`).join('')}</dl>` : ''))}
    ${part('How we worked it out', c.sums.length ? `<ul class="sums">${c.sums.map(([k, how, v]) => `<li>${nb(k)}<span>${nb(how)}</span><b>${nb(v)}</b></li>`).join('')}</ul>` : '')}
    ${part('The original filings', filed)}
    ${part('Keep in mind', c.limits.length ? `<ul class="notes">${c.limits.map((t) => `<li>${nb(t)}</li>`).join('')}</ul>` : '')}</div>
    <div class="insight-nav" data-in><button class="btn btn-quiet" type="button" data-step="-1" ${prev ? '' : 'disabled'}>Previous</button><button class="btn btn-quiet" type="button" data-step="1" ${next ? '' : 'disabled'}>Next</button><button class="btn btn-quiet" type="button" data-shut>Close</button></div>`;
    inner.scrollTop = 0;
  }
  const hide = () => { document.querySelectorAll('.bt-card.away').forEach((x) => x.classList.remove('away')); };
  function open(i) { fill(i); panel.showModal(); panel.querySelector('h2').focus({ preventScroll: true }); move.openPanel(panel, cardOf(i)); cardOf(i).classList.add('away'); }
  let leaving = false;
  function shut() { if (leaving || !panel.open) return; leaving = true; panel.classList.add('leaving'); move.closePanel(panel, cardOf(now), () => panel.close()); }
  panel.addEventListener('close', () => { leaving = false; panel.classList.remove('leaving'); hide(); document.querySelector(`[data-insight="${now}"]`)?.focus({ preventScroll: true }); });
  panel.addEventListener('cancel', (e) => { if (e.target === panel) { e.preventDefault(); shut(); } });
  panel.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]');
    if (e.target === panel || e.target.closest('[data-shut]')) shut();
    else if (s) { hide(); fill(now + +s.dataset.step); cardOf(now).classList.add('away'); cardOf(now).scrollIntoView({ block: 'center', behavior: 'instant' }); panel.querySelector('h2').focus({ preventScroll: true }); move.swap(inner); }
  });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-insight]'); if (b) open(+b.dataset.insight); });
  return { html, start };
}
