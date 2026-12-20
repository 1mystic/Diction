/* Keeps the whole interface inside the viewport on any screen: TV, desktop, laptop, tablet, phone.
   Everything is sized in rem; this picks the largest root size at which no pane overflows, so nothing needs scrolling. */
const root = document.documentElement;
const MIN = 7, MAX = 22; /* capped so very large monitors and TVs are not over-zoomed; the layout centres instead */
let cur = 16, raf = 0, grow = true;

const els = () => ({ app: document.getElementById('app'), panes: document.querySelector('.panes'), top: document.querySelector('.top'), list: [...document.querySelectorAll('.pane')] });
/* A pane overflows when its last child ends below its box. Offsets are used, not scrollHeight, because the entrance animations move
   children by a few pixels with transforms and transforms count towards scrollHeight but not offsetTop. */
function paneOver(p) {
  const cs = getComputedStyle(p), pb = parseFloat(cs.paddingBottom) || 0, pr = parseFloat(cs.paddingRight) || 0;
  const pr0 = p.getBoundingClientRect(); const k = pr0.height / (p.offsetHeight || 1) || 1;
  let bottom = 0, right = 0;
  for (const c of p.children) { const r = c.getBoundingClientRect(); bottom = Math.max(bottom, c.offsetTop + c.offsetHeight); right = Math.max(right, c.offsetLeft + c.offsetWidth); }
  return bottom + pb > p.clientHeight + 2.5 || right > p.clientWidth - pr + 2.5;
}
export function report() {
  const { app, panes, top, list } = els(); const o = (e) => !!e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  return { app: o(app), panes: o(panes), top: o(top), list: list.map(paneOver) };
}
export function overflows() {
  const r = report(); return r.app || r.panes || r.top || r.list.some(Boolean);
}
const set = (px) => { cur = px; root.style.setProperty('--b', px.toFixed(2) + 'px'); };
export const baseSize = () => cur;

export function fit(allowGrow = true) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const portrait = vw / vh < 1.05 || vw < 780;
  root.classList.toggle('portrait', portrait);
  /* scrolling pages (landing, journal, settings) use a steady comfortable size, no overflow search */
  if (root.classList.contains('paged')) { const b = portrait ? Math.min(16, Math.max(13, vw / 26)) : Math.min(18, Math.max(14, Math.min(vw / 92, vh / 52))); set(b); return b; }
  /* upper bound from the design size: 16px at 1440x920 (landscape) or 27 rem wide (portrait) */
  const hi = Math.max(MIN, Math.min(MAX, portrait ? Math.min(vw / 26, vh / 46) : Math.min(vw / 90, vh / 57.5)));
  let start = allowGrow ? hi : Math.min(cur, hi);
  set(start);
  if (!overflows()) return start;
  let lo = MIN, up = start;
  set(lo);
  if (overflows()) return lo; /* last resort: panes scroll inside themselves */
  for (let i = 0; i < 9; i++) { const mid = (lo + up) / 2; set(mid); if (overflows()) up = mid; else lo = mid; }
  set(lo);
  return lo;
}
export function scheduleFit(allowGrow = false) {
  grow = grow || allowGrow;
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; const g = grow; grow = false; fit(g); });
}
export function initFit() {
  fit(true);
  addEventListener('resize', () => scheduleFit(true));
  addEventListener('orientationchange', () => setTimeout(() => scheduleFit(true), 150));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => scheduleFit(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scheduleFit(true));
  /* content changes inside a view (feedback appearing) may only shrink the text, so it does not jump back and forth */
  const mo = new MutationObserver(() => scheduleFit(false));
  const watch = () => document.querySelectorAll('.pane').forEach((p) => mo.observe(p, { childList: true, subtree: true, characterData: true }));
  watch();
}
