// All movement lives here. Without GSAP, or with reduced motion on, every function leaves the finished page in place.
import { money } from './story.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const G = () => window.gsap, ST = () => window.ScrollTrigger;
const moving = () => G() && ST() && !calm.matches;
let pin = null, sections = [], onResize = null;

export function stopMotion() { pin?.kill(); pin = null; sections.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); }); sections = []; if (onResize) removeEventListener('resize', onResize); onResize = null; }

/** Pins the stage and turns scroll distance into years. Falls back to tapping when the story would not fit the screen. */
export function stageMotion({ track, stage, count, onYear, tallest }) {
  pin?.kill(); pin = null; if (onResize) removeEventListener('resize', onResize);
  track.classList.remove('pinned'); track.style.height = ''; onYear(0, false);
  if (moving()) G().from(track.querySelectorAll('.rise'), { scaleY: 0, duration: 0.8, ease: 'expo.out', stagger: 0.03, clearProps: 'transform' });
  const lay = () => {
    pin?.kill(); pin = null; track.classList.remove('pinned'); track.style.height = '';
    if (!moving() || count < 2) return;
    const panel = stage.querySelector('.panel'), told = stage.querySelector('.told'), chart = stage.querySelector('.chart');
    told.style.minHeight = `${tallest()}px`; // every year gets the same room, so the chart never jumps
    const need = panel.offsetHeight + stage.querySelector('.legend').offsetHeight + parseFloat(getComputedStyle(chart).minHeight) + 40;
    if (need > innerHeight) { told.style.minHeight = ''; return; }
    track.classList.add('pinned');
    track.style.height = `calc(100svh + ${(count - 1) * 42}vh)`;
    ST().config({ ignoreMobileResize: true });
    pin = ST().create({ trigger: track, start: 'top top', end: 'bottom bottom', onUpdate: (s) => onYear(Math.round(s.progress * (count - 1)), s.progress > 0.01 && s.progress < 0.995) });
  };
  lay();
  let w = innerWidth, h = innerHeight, timer;
  onResize = () => { if (innerWidth === w && Math.abs(innerHeight - h) < 120) return; w = innerWidth; h = innerHeight; clearTimeout(timer); timer = setTimeout(() => { lay(); ST()?.refresh(); }, 150); };
  addEventListener('resize', onResize);
  document.fonts?.ready.then(() => { if (!scrollY) { lay(); ST()?.refresh(); } });
  return { goTo(i, always) {
    if (!pin) return false;
    const p = Math.max(i / (count - 1), 0.012);
    if (!always && Math.abs(pin.progress - p) < 0.002) return true;
    scrollTo({ top: pin.start + p * (pin.end - pin.start), behavior: 'smooth' }); return true;
  } };
}

/** The white slab slides to the year; its story settles in and its figures count across from the last year. */
export function yearMotion({ slab, told, i, from, animate }) {
  const g = G();
  if (!g) { slab.style.transform = `translateX(${i * 100}%)`; return; }
  const go = animate && moving();
  g.to(slab, { xPercent: i * 100, duration: go ? 0.45 : 0, ease: 'power3.out', overwrite: true });
  if (!go) return;
  g.fromTo(told.children, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: 0.04, clearProps: 'transform,opacity' });
  told.querySelectorAll('[data-v]').forEach((el, k) => {
    const end = +el.dataset.v, start = from ? Math.abs((k ? from.pro : from.rev) ?? 0) : 0, o = { v: start };
    g.to(o, { v: end, duration: 0.5, ease: 'power2.out', onUpdate: () => { el.textContent = money(o.v); }, onComplete: () => { el.textContent = money(end); } });
  });
}
export function barTo(el, s) { if (moving()) G().to(el, { '--s': +s, duration: 0.5, ease: 'expo.out' }); else el.style.setProperty('--s', s); }

/** Bars below the stage draw once as they arrive; the scene drifts gently. */
export function sectionMotion() {
  sections.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); }); sections = [];
  if (!moving()) return;
  const draw = (sel, box) => { const els = document.querySelectorAll(sel); if (els.length) sections.push(G().from(els, { scaleX: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: box, start: 'top 75%', once: true } })); };
  draw('.rates i', '.rates'); draw('.lane2 i', '.life');
  const pic = document.querySelector('.scene-frame > *');
  if (pic) sections.push(G().fromTo(pic, { yPercent: 0 }, { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.scene-frame', start: 'top bottom', end: 'bottom top', scrub: true } }));
  ST().refresh();
}
