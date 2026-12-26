// All movement lives here. Without GSAP, or with reduced motion on, every function leaves the finished page in place.
import { each, money } from './story.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const G = () => window.gsap, ST = () => window.ScrollTrigger;
export const moving = () => !!(G() && ST() && !calm.matches);
export const smooth = () => (calm.matches ? 'auto' : 'smooth');
let live = [];
const keep = (t) => (live.push(t), t);
export function clear() { live.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); }); live = []; }
export const refresh = () => ST()?.refresh();

function mask(el) {
  if (!el || el.dataset.masked) return el?.querySelectorAll('.w > span') ?? [];
  el.dataset.masked = 1; el.innerHTML = el.textContent.split(' ').map((w) => `<span class="w"><span>${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span></span>`).join(' ');
  return el.querySelectorAll('.w > span');
}
const running = new WeakMap();
export const settle = (el) => { running.get(el)?.kill(); running.delete(el); };
const count = (els, delay = 0) => els.forEach((el) => { const end = +el.dataset.v, o = { v: 0 }, last = el.textContent; running.set(el, G().to(o, { v: end, duration: 1.1, delay, ease: 'power3.out', onUpdate: () => { el.textContent = el.dataset.f === 'rs' ? each(o.v) : el.matches('.squeeze') ? money(o.v).replace(/\u00a0/g, ' ') : money(o.v); }, onComplete: () => { el.textContent = last; } })); keep(running.get(el)); });

/** The cover: the headline rises, then each year's strip of the photograph grows to its revenue. */
export function coverMotion(root, shape) {
  const lit = root.querySelector('.lit'); if (lit) lit.style.clipPath = shape(() => 1);
  if (!moving() || scrollY > 200) return;
  const g = G();
  keep(g.from(mask(root.querySelector('h1')), { yPercent: 112, duration: 0.9, ease: 'expo.out', stagger: 0.07 }));
  keep(g.from(root.querySelectorAll('[data-rise]'), { opacity: 0, y: 14, duration: 0.6, ease: 'power2.out', stagger: 0.09, delay: 0.35, clearProps: 'all' }));
  if (lit) {
    const n = +root.dataset.n, p = Array(n).fill(0), t = { k: 0 };
    lit.style.clipPath = shape(() => 0);
    const total = 1.7, each = 0.75, ease = g.parseEase('expo.out');
    keep(g.to(t, { k: total, duration: total, ease: 'none', delay: 0.25, onUpdate: () => { for (let i = 0; i < n; i++) p[i] = ease(Math.min(1, Math.max(0, (t.k - (i / n) * (total - each)) / each))); lit.style.clipPath = shape((i) => p[i]); } }));
    keep(g.from(root.querySelectorAll('.flag'), { opacity: 0, duration: 0.5, stagger: 0.12, delay: 1.5, clearProps: 'opacity' }));
    keep(g.to(root.querySelectorAll('.photo img'), { yPercent: 5, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true } }));
  }
  count([...root.querySelectorAll('[data-v]')], 0.6);
}

/** Tells the page which year is being read. Runs with reduced motion too: it moves nothing itself. */
export function watchBeats(beats, line, onYear) {
  if (!ST()) return;
  ST().config({ ignoreMobileResize: true });
  // A year runs from its chapter's heading to the next year, so the photographs in between never leave the chart a year behind
  const from = beats.map((b) => { const c = b.closest('.chapter'); return c?.querySelector('.beat') === b ? c : b; }), end = beats.length - 1;
  beats.forEach((b, i) => { const on = () => onYear(+b.dataset.fy); live.push(ST().create({ trigger: from[i], endTrigger: from[i + 1] ?? b, start: () => `top ${line()}px`, end: () => `${i < end ? 'top' : 'bottom'} ${line()}px`, onToggle: (s) => s.isActive && on(), onLeaveBack: () => i || on(), onLeave: () => i < end || on() })); });
}

export function chartMotion(svg) {
  if (!moving()) return;
  const g = G(), box = svg.parentElement, tl = g.timeline({ scrollTrigger: { trigger: box, start: 'top 80%', once: true } }); live.push(tl);
  tl.fromTo(svg.querySelectorAll('.line'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.35, clearProps: 'strokeDasharray,strokeDashoffset' })
    .from(svg.querySelectorAll('.area'), { opacity: 0, duration: 0.6, clearProps: 'opacity' }, '-=0.5')
    .from(svg.querySelectorAll('.pro'), { attr: { height: 0, y: (i, el) => +el.dataset.z }, duration: 0.6, ease: 'expo.out', stagger: { amount: 0.4 } }, 0.3);
}
export function redraw(svg) { if (moving()) G().from(svg.querySelectorAll('.pro'), { attr: { height: 0, y: (i, el) => +el.dataset.z }, duration: 0.5, ease: 'expo.out', stagger: { amount: 0.2 } }); }
export function swap(el) { if (moving()) G().fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'all' }); }

/** Each large heading rises once; bars draw from their own start; photographs drift. */
export function pageMotion() {
  if (!moving()) return;
  const g = G();
  document.querySelectorAll('#report h2').forEach((h) => { const w = mask(h); keep(g.from(w, { yPercent: 112, duration: 0.8, ease: 'expo.out', stagger: 0.045, scrollTrigger: { trigger: h, start: 'top 88%', once: true } })); });
  const draw = (sel, box, x) => { const els = document.querySelectorAll(sel); if (els.length) keep(g.from(els, { scaleX: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07, clearProps: 'transform', scrollTrigger: { trigger: box, start: 'top 78%', once: true } })); };
  draw('.life i', '.life'); draw('.hundred i', '.hundred');
  document.querySelectorAll('[data-drift] img').forEach((i) => keep(g.fromTo(i, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: i.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } })));
  const big = document.querySelector('.today [data-v]'); if (big) ST().create({ trigger: big, start: 'top 85%', once: true, onEnter: () => count([big]) });
  bentoMotion();
  ST().refresh();
}

/** The closing cards arrive in reading order. Each then draws its own data once. */
function bentoMotion() {
  const g = G(), cards = [...document.querySelectorAll('.bt')]; if (!cards.length) return;
  cards.forEach((c, i) => {
    const side = cards[i - 1] && Math.abs(cards[i - 1].offsetTop - c.offsetTop) < 40 ? 0.12 : 0, q = (s) => c.querySelectorAll(s);
    const tl = g.timeline({ delay: side, scrollTrigger: { trigger: c, start: 'top 86%', once: true } }); live.push(tl);
    tl.from(c, { opacity: 0, y: 36, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity' });
    if (q('.stand i').length) tl.from(q('.stand i'), { scaleY: 0, duration: 0.7, ease: 'expo.out', stagger: { amount: 0.4 }, clearProps: 'transform' }, 0.25);
    if (q('.draw').length) tl.fromTo(q('.draw'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.25, clearProps: 'strokeDasharray,strokeDashoffset' }, 0.2);
    if (q('.wash').length) tl.from(q('.wash'), { opacity: 0, duration: 0.6, clearProps: 'opacity' }, '-=0.4');
    if (q('.page').length) tl.from(q('.page'), { opacity: 0, x: -18, duration: 0.5, ease: 'expo.out', stagger: 0.07, clearProps: 'transform,opacity' }, 0.25);
    if (q('[data-v]').length) tl.add(() => count([...q('[data-v]')]), 0.1);
  });
}
const still = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
/** A card becomes its panel: the coloured ground stretches from one to the other and the figure travels with it. */
export function openPanel(panel, card, done) {
  if (!moving()) return done?.();
  const g = G(), sheet = panel.querySelector('.insight-sheet'), fig = panel.querySelector('.insight-fig'), small = card.querySelector('.bt-fig'), a = still(card), z = still(panel);
  g.killTweensOf([sheet, fig]);
  g.fromTo(sheet, { x: a.x - z.x, y: a.y - z.y, scaleX: a.w / z.w, scaleY: a.h / z.h, transformOrigin: '0 0' }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.6, ease: 'expo.out', clearProps: 'all', onComplete: done });
  g.fromTo(panel.querySelectorAll('[data-in]'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.04, delay: 0.26, clearProps: 'all' });
  if (fig && small) { const f = still(fig), s = still(small), k = parseFloat(getComputedStyle(small).fontSize) / parseFloat(getComputedStyle(fig).fontSize); g.fromTo(fig, { x: s.x - f.x, y: s.y - f.y, scale: k, transformOrigin: '0 0' }, { x: 0, y: 0, scale: 1, duration: 0.6, ease: 'expo.out', clearProps: 'all' }); }
}
export function closePanel(panel, card, done) {
  if (!moving()) return done();
  const g = G(), sheet = panel.querySelector('.insight-sheet'), a = still(card), z = still(panel);
  g.to(panel.querySelector('.insight-in'), { opacity: 0, duration: 0.14, ease: 'none' });
  g.fromTo(sheet, { x: 0, y: 0, scaleX: 1, scaleY: 1, transformOrigin: '0 0' }, { x: a.x - z.x, y: a.y - z.y, scaleX: a.w / z.w, scaleY: a.h / z.h, duration: 0.38, ease: 'power3.inOut', delay: 0.06, onComplete: () => { done(); g.set([sheet, panel.querySelector('.insight-in')], { clearProps: 'all' }); } });
}
export function barTo(el, s) { if (moving()) G().to(el, { '--s': +s, duration: 0.5, ease: 'expo.out' }); else el.style.setProperty('--s', s); }
