// The chart: revenue as a line, profit as bars, each with its own labelled axis, a real zero and true proportions.
import { money, trim } from './story.js';
import { margin } from './chronicle.js';
import { REVIEW, sayGap } from './validate.js';

const short = (v) => money(v).replace(/crore/g, 'cr').replace(/lakh/g, 'L');
const pc = (v) => `${trim(v, 1).replace(/^-0$/, '0').replace('-', '−')}%`;
function ticks(lo, hi, n) {
  const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.999), out = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step * 0.999; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
  return out;
}
let charts = 0;
export function makeChart(box, { onPick }) {
  const hatch = `hatch${charts++}`;
  let S, o = { fy: null, compare: null, metric: 'money' }, geo = null, size = '';
  box.innerHTML = '<svg role="img"></svg><div class="tip" hidden></div>';
  const svg = box.firstChild, tip = box.lastChild;

  function draw(room = 0) {
    if (!S) return;
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    size = `${W}x${H}`;
    const ys = S.years, n = ys.length, w = S.withFigures, L = Math.max(W < 520 ? 44 : 66, Math.min(room, W * 0.34)), R = 8, bw = (W - L - R) / n, x = (i) => L + bw * (i + 0.5);
    const one = o.metric === 'margin', roomy = bw > 62, tight = bw < 34, small = H < 270, tallAt = (k, px) => { const v = ys.map((y) => y[k] ?? 0), m = Math.max(...v); return m > 0 && v.slice(0, Math.ceil(px / bw) + 1).some((q) => q > m * 0.72); }, top = (small ? 24 : 30) + (o.metric !== 'margin' && tallAt('rev', 60) ? 22 : 0), foot = small && box.nextElementSibling?.matches('.years:not(.long)') ? 6 : 24, f = W < 520 || bw < 78 ? short : money;
    const beside = (i, s) => Math.min(Math.max(x(i), L + s.length * 4), W - R - s.length * 4); // keep a figure off the axis and inside the frame
    let g = '', pts = '', labels = '';
    let need = 0, said = ''; // the axis takes the room its longest label asks for
    const row = (t, y, label, zero, text = label === said ? '' : label) => (said = label, need = Math.max(need, text.length * 6.8 + 12), `<line class="${zero ? 'zero' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="tick" x="${L - 8}" y="${y + 4}" text-anchor="end">${text}</text>`);
    const gaps = ys.map((y, i) => (y.missing ? `<rect class="gap ${y.status === REVIEW ? 'held' : ''}" style="fill:url(#${hatch})" x="${L + bw * i + 3}" y="${top - 6}" width="${bw - 6}" height="${H - top - foot + 6}" rx="4"/>${bw > 30 ? `<text class="gap-label" transform="translate(${x(i) + 4} ${top + (one ? 0.5 : 0.3) * (H - top - foot)}) rotate(-90)" text-anchor="middle">${y.status}</text>` : ''}` : '')).join('');
    if (one) {
      const m = ys.map(margin), have = m.filter((v) => v != null), T = ticks(Math.min(0, ...have), Math.max(0, ...have), 5), lo = T[0], hi = T.at(-1), bot = H - foot - 14, Y = (v) => bot - ((v - lo) / (hi - lo || 1)) * (bot - top);
      g += T.map((t) => row(t, Y(t), pc(t), t === 0)).join('');
      m.forEach((v, i) => { if (v == null) return; const h = Math.max(1, Math.abs(Y(v) - Y(0))); pts += `<rect class="pro ${v < 0 ? 'lost' : ''}" data-i="${i}" x="${x(i) - Math.min(26, bw * 0.3)}" width="${Math.min(52, bw * 0.6)}" y="${v < 0 ? Y(0) : Y(v)}" height="${h}" data-z="${Y(0)}"/>`; labels += `<text class="lab ${v < 0 ? 'neg' : ''} ${bw > 40 ? '' : 'only'}" data-i="${i}" x="${x(i)}" y="${v < 0 ? Y(v) + 16 : Y(v) - 7}" text-anchor="middle">${pc(v)}</text>`; });
    } else {
      const gapH = (small ? 35 : 40) + (tallAt('pro', 250) ? 14 : 0), inner = H - top - foot - gapH, rh = inner * 0.66, ph = inner - rh - 14;
      const rt = ticks(0, Math.max(...w.map((y) => y.rev), 0) || 1, rh > 170 ? 5 : 3), Y = (v) => top + rh - (v / rt.at(-1)) * rh;
      const lo = Math.min(0, ...w.map((y) => y.pro)), hi = Math.max(0, ...w.map((y) => y.pro)), pt = ticks(lo, hi || (lo ? 0 : 1), ph > 110 ? 3 : ph > 56 ? 2 : 1), pTop = top + rh + gapH, P = (v) => pTop + ((pt.at(-1) - v) / (pt.at(-1) - pt[0] || 1)) * ph;
      g += rt.map((t) => row(t, Y(t), f(t), t === 0)).join('') + pt.map((t) => row(t, P(t), (t === 0 ? ph / (pt.length - 1) < 13 : ph < 18 && pt.length > 1) ? '' : f(t), t === 0)).join('');
      labels += `<text class="axis" x="${L}" y="14">Revenue</text><text class="axis" x="${L}" y="${pTop - gapH + (small ? 21 : 26)}">Profit and loss, on its own scale</text>`;
      const runs = []; ys.forEach((y, i) => { if (y.rev == null) return; const r = runs.at(-1); r && r.at(-1) === i - 1 ? r.push(i) : runs.push([i]); });
      for (const r of runs) { const d = r.map((i, k) => `${k ? 'L' : 'M'}${x(i)} ${Y(ys[i].rev)}`).join(''); if (r.length > 1) pts += `<path class="area" d="${d}L${x(r.at(-1))} ${Y(0)}L${x(r[0])} ${Y(0)}Z"/><path class="line" pathLength="1" d="${d}"/>`; }
      ys.forEach((y, i) => {
        if (y.rev == null) return;
        pts += `<circle class="dot" data-i="${i}" cx="${x(i)}" cy="${Y(y.rev)}" r="${tight ? 3 : 5}"/>`;
        const nx = ys[i + 1]?.rev, climbs = roomy && i && nx != null && Y(y.rev) - Y(nx) > 24;
        labels += `<text class="lab ${roomy ? '' : 'only'}" data-i="${i}" x="${climbs ? x(i) + 10 : beside(i, f(y.rev))}" y="${Y(y.rev) - 13}" text-anchor="${climbs ? 'end' : 'middle'}">${f(y.rev)}</text>`;
        if (y.pro) { const h = Math.max(1.5, Math.abs(P(y.pro) - P(0))); pts += `<rect class="pro ${y.pro < 0 ? 'lost' : ''}" data-i="${i}" x="${x(i) - Math.min(26, bw * 0.3)}" width="${Math.min(52, bw * 0.6)}" y="${y.pro < 0 ? P(0) : P(y.pro)}" height="${h}" data-z="${P(0)}"/>`; }
        labels += `<text class="lab ${y.pro < 0 ? 'neg' : ''} ${roomy ? '' : 'only'}" data-i="${i}" x="${beside(i, f(y.pro))}" y="${y.pro < 0 ? P(y.pro) + 15 : P(y.pro) - 6}" text-anchor="middle">${f(y.pro)}</text>`;
      });
    }
    const every = Math.ceil(n / Math.max(3, Math.floor((W - L) / (bw > 56 ? 56 : 34))));
    const names = ys.map((y, i) => (i % every ? '' : `<text class="year" data-i="${i}" x="${x(i)}" y="${H - 5}" text-anchor="middle">${bw > 56 ? y.label : `’${y.label.slice(-2)}`}</text>`)).join('');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-label', `${one ? 'Profit margin' : 'Revenue and profit'} from ${ys[0].label} to ${ys.at(-1).label}. The full figures are in the table further down.`);
    svg.innerHTML = `<defs><pattern id="${hatch}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="hatch" x1="0" y1="0" x2="0" y2="7"/></pattern></defs><rect class="band other" width="${bw - 4}" height="${H}" rx="5"/><rect class="band" width="${bw - 4}" height="${H}" rx="5"/>${g}${gaps}${pts}${labels}${names}`;
    if (!room && need > L) return draw(need);
    box.parentElement.style.setProperty('--chart-axis', `${L}px`);
    geo = { L, R, bw, W, H }; box.dispatchEvent(new CustomEvent('geo', { detail: geo })); mark();
  }
  function mark() {
    if (!geo) return;
    const at = S.years.findIndex((y) => y.fy === o.fy), other = S.years.findIndex((y) => y.fy === o.compare);
    const [b2, b1] = svg.querySelectorAll('.band');
    const put = (b, i) => { b.style.opacity = i < 0 ? 0 : 1; if (i >= 0) b.style.transform = `translateX(${geo.L + geo.bw * i + 2}px)`; };
    put(b1, at); put(b2, other);
    const labs = [...svg.querySelectorAll('.lab')]; labs.forEach((e) => e.classList.remove('hush'));
    svg.querySelectorAll('[data-i]').forEach((e) => { e.classList.toggle('on', +e.dataset.i === at); e.classList.toggle('also', +e.dataset.i === other && (!e.matches('.lab') || Math.abs(at - other) * geo.bw > 76)); });
    // Where two figures would touch, the year being read wins, then the later one
    const kept = []; labs.filter((e) => !e.matches('.only:not(.on):not(.also)')).map((e) => ({ e, b: e.getBBox(), on: e.matches('.on') ? 2 : e.matches('.also') ? 1 : 0 })).sort((p, q) => q.on - p.on || q.e.dataset.i - p.e.dataset.i).forEach((l) => {
      const hit = kept.some((k) => l.b.x < k.b.x + k.b.width + 3 && k.b.x < l.b.x + l.b.width + 3 && l.b.y < k.b.y + k.b.height - 3 && k.b.y < l.b.y + l.b.height - 3);
      hit ? l.e.classList.add('hush') : kept.push(l);
    });
  }
  const index = (e) => { const r = box.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geo.L) / geo.bw); return i >= 0 && i < S.years.length ? i : -1; };
  function hint(e) {
    if (!geo) return; const i = index(e); if (i < 0) { tip.hidden = true; return; }
    const y = S.years[i], m = margin(y);
    tip.innerHTML = `<strong>${y.label}</strong>${y.rev == null ? `<span>${y.status ? `<b>${y.status}</b> ` : ''}${sayGap(y)}</span>` : `<dl><div><dt>Revenue</dt><dd>${money(y.rev)}</dd></div><div><dt>${y.pro < 0 ? 'Loss' : 'Profit'}</dt><dd>${money(Math.abs(y.pro))}</dd></div><div><dt>Growth</dt><dd>${y.growth == null ? 'Not known' : pc(y.growth)}</dd></div><div><dt>Margin</dt><dd>${m == null ? 'Not known' : pc(m)}</dd></div></dl>${y.status === 'Revised' ? '<span>From the revised accounts</span>' : ''}`}`;
    tip.hidden = false; const cx = geo.L + geo.bw * (i + 0.5), tw = tip.offsetWidth, right = cx + geo.bw / 2 + 8 + tw < geo.W;
    tip.style.transform = `translate(${right ? cx + geo.bw / 2 + 6 : Math.max(0, cx - geo.bw / 2 - 6 - tw)}px, 34px)`;
  }
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hint(e); });
  box.addEventListener('pointerleave', () => { tip.hidden = true; });
  box.addEventListener('click', (e) => { const i = geo ? index(e) : -1; if (i >= 0) { onPick(S.years[i].fy); hint(e); } });
  new ResizeObserver(() => { if (`${box.clientWidth}x${box.clientHeight}` !== size) draw(); }).observe(box);
  return { load(s) { S = s; tip.hidden = true; draw(); }, set(p) { const re = p.metric && p.metric !== o.metric; Object.assign(o, p); re ? draw() : mark(); }, hide() { tip.hidden = true; }, svg };
}
