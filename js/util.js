export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function seeded(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* words */
export const tokens = (t) => String(t || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9'\s-]/g, ' ').split(/\s+/).filter(Boolean);
export function wordRegex(w) {
  const parts = w.toLowerCase().split(/\s+/);
  const first = parts[0];
  const stem = first.length > 4 ? first.replace(/(e|y)$/, '') : first;
  const rx = '\\b' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "\\w*" + parts.slice(1).map((p) => '\\s+(?:\\w+\\s+)?' + p).join('');
  return new RegExp(rx, 'i');
}
export const usesWord = (text, w) => wordRegex(w).test(String(text || '').replace(/[\u2018\u2019]/g, "'"));
const FILL = /\b(um+|uh+|erm+|er|hmm+|you know|i mean|basically|sort of|kind of)\b/gi;
export const fillers = (t) => (String(t || '').match(FILL) || []).length;
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const LEVELS = [['everyday', 'Everyday'], ['common', 'Common'], ['rare', 'Less common']];
