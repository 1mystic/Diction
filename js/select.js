/* Custom dropdowns. A native <select> stays in the page (hidden) and holds the value, so existing
   'change' handlers keep working; this draws a styled button and listbox over it.
   Keyboard: Enter/Space/ArrowDown opens, arrows move, Home/End, type-ahead, Enter picks, Escape closes. */
import { sfx } from './sound.js';
let open = null;
const chev = '<svg class="chev" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>';
const tick = '<svg class="ok" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
let uid = 0;
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function enhance(root = document) {
  root.querySelectorAll('select:not([data-plain])').forEach((sel) => {
    if (sel.dataset.enh) return refresh(sel);
    sel.dataset.enh = '1';
    const id = 'sel' + ++uid, wrap = document.createElement('div');
    wrap.className = 'sel' + (sel.dataset.variant ? ' sel-' + sel.dataset.variant : '');
    wrap.innerHTML = `<button type="button" class="sel-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}"><span class="sel-val"></span>${chev}</button><ul class="sel-list" role="listbox" id="${id}" tabindex="-1" hidden></ul>`;
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel); sel.hidden = true; sel.tabIndex = -1;
    const btn = wrap.querySelector('.sel-btn');
    const lab = sel.getAttribute('aria-label') || (sel.id && root.querySelector?.(`label[for="${sel.id}"]`)?.textContent) || '';
    if (lab) btn.setAttribute('aria-label', lab.trim());
    if (sel.id) { const l = document.querySelector(`label[for="${sel.id}"]`); l && l.addEventListener('click', (e) => { e.preventDefault(); btn.focus(); }); }
    btn.addEventListener('click', () => (open === wrap ? close() : show(wrap)));
    btn.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(wrap); } });
    const list = wrap.querySelector('.sel-list');
    list.addEventListener('click', (e) => { const li = e.target.closest('li[data-v]'); if (li) pick(wrap, li.dataset.v); });
    list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-v]'); li && focusLi(wrap, li); });
    list.addEventListener('keydown', (e) => keys(wrap, e));
    sel.addEventListener('change', () => paint(wrap));
    refresh(sel);
  });
}
export function refresh(sel) { const wrap = sel.closest('.sel'); if (!wrap) return; build(wrap); paint(wrap); }
function build(wrap) {
  const sel = wrap.querySelector('select'), list = wrap.querySelector('.sel-list');
  let html = '';
  for (const node of sel.children) {
    if (node.tagName === 'OPTGROUP') { html += `<li class="grp" role="presentation">${escH(node.label)}</li>`; for (const o of node.children) html += item(o); }
    else html += item(node);
  }
  list.innerHTML = html;
}
const item = (o) => `<li role="option" data-v="${escH(o.value)}" id="${'o' + ++uid}"${o.disabled ? ' aria-disabled="true"' : ''}><span class="t">${escH(o.textContent)}${o.dataset.hint ? `<small>${escH(o.dataset.hint)}</small>` : ''}</span>${tick}</li>`;
function paint(wrap) {
  const sel = wrap.querySelector('select'), o = sel.options[sel.selectedIndex];
  wrap.querySelector('.sel-val').innerHTML = o ? `<span class="long">${escH(o.textContent)}</span>${o.dataset.short ? `<span class="short">${escH(o.dataset.short)}</span>` : ''}` : '';
  wrap.querySelectorAll('li[data-v]').forEach((li) => li.setAttribute('aria-selected', String(li.dataset.v === sel.value)));
}
function show(wrap) {
  close(); open = wrap; build(wrap); paint(wrap);
  const btn = wrap.querySelector('.sel-btn'), list = wrap.querySelector('.sel-list');
  list.hidden = false; btn.setAttribute('aria-expanded', 'true'); wrap.classList.add('open');
  /* open upwards if there is no room below */
  const r = btn.getBoundingClientRect(); list.classList.toggle('up', r.bottom + Math.min(list.scrollHeight, 320) > innerHeight - 8 && r.top > innerHeight / 2);
  const cur = list.querySelector('li[aria-selected=true]') || list.querySelector('li[data-v]');
  focusLi(wrap, cur); list.focus({ preventScroll: true }); cur && cur.scrollIntoView({ block: 'nearest' });
  try { sfx.play('untile'); } catch (e) {}
}
export function close() {
  if (!open) return; const w = open; open = null;
  w.querySelector('.sel-list').hidden = true; w.classList.remove('open');
  const b = w.querySelector('.sel-btn'); b.setAttribute('aria-expanded', 'false');
}
function focusLi(wrap, li) {
  if (!li) return; wrap.querySelectorAll('li.f').forEach((x) => x.classList.remove('f')); li.classList.add('f');
  wrap.querySelector('.sel-list').setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' });
}
function pick(wrap, v) {
  const sel = wrap.querySelector('select'); const changed = sel.value !== v; sel.value = v; paint(wrap); close();
  wrap.querySelector('.sel-btn').focus({ preventScroll: true });
  if (changed) { try { sfx.play('pick'); } catch (e) {} sel.dispatchEvent(new Event('change', { bubbles: true })); }
}
let typed = '', typedT = 0;
function keys(wrap, e) {
  const items = [...wrap.querySelectorAll('li[data-v]:not([aria-disabled])')], cur = wrap.querySelector('li.f'), i = items.indexOf(cur);
  const go = (n) => { e.preventDefault(); focusLi(wrap, items[Math.max(0, Math.min(items.length - 1, n))]); };
  if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(items.length - 1);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cur && pick(wrap, cur.dataset.v); }
  else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); wrap.querySelector('.sel-btn').focus(); }
  else if (e.key.length === 1) { clearTimeout(typedT); typed += e.key.toLowerCase(); typedT = setTimeout(() => (typed = ''), 600); const m = items.find((li) => li.textContent.toLowerCase().startsWith(typed)); m && focusLi(wrap, m); }
}
document.addEventListener('pointerdown', (e) => { if (open && !open.contains(e.target)) close(); });
window.addEventListener('resize', close);
