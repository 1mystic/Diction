/* Picture lookup: real, openly licensed photographs only.
   Order for each case: memory -> shipped list (data/images.json) -> links remembered in this browser (IndexedDB) -> live search.
   Live search: the first few query variants go to Wikimedia Commons at the same time (960 px thumbnails only), candidates are merged and ranked,
   the best three are fetched in parallel and the first to load wins. Openverse is only asked if Commons gave nothing acceptable, and backs off 15 min after a 429.
   Links are kept, so each case is searched once. A background queue (3 at a time) finds links ahead of time and warms the HTTP cache. */
import * as store from './store.js';
import { variants, merged, OV, CM, fromOpenverse, fromCommons, MIN_SCORE } from './imgscore.js';

const mem = new Map();      /* key -> link object, resolved in this session */
const memo = new Map();     /* key -> in-flight/finished lookup promise */
const bad = new Set();      /* keys whose stored link failed to load this session */
let manifest = null, manifestP = null;
const COOL = 'diction:ovcool';
const cooling = () => { try { return Date.now() < +localStorage.getItem(COOL); } catch (e) { return false; } };
const cool = (min) => { try { localStorage.setItem(COOL, String(Date.now() + min * 60000)); } catch (e) {} };
const hostPause = new Map(); /* host -> time until which we leave it alone (short pause for Commons) */
const hostOf = (u) => { try { return new URL(u).host; } catch (e) { return u; } };
const paused = (u) => (hostPause.get(hostOf(u)) || 0) > Date.now() || (/openverse/.test(u) && cooling());
const key = (c) => c.id || c.imageQuery;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function jget(url, ms = 3500) {
  if (paused(url)) { const e = new Error('paused'); e.rate = true; throw e; }
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, mode: 'cors' });
    if (r.status === 429) { const e = new Error('429'); e.rate = true; if (/openverse/.test(url)) cool(15); else hostPause.set(hostOf(url), Date.now() + 60e3); throw e; }
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}
export const preload = (src, ms = 9000) => new Promise((res, rej) => {
  const im = new Image(), t = setTimeout(() => { im.src = ''; rej(new Error('timeout')); }, ms);
  im.referrerPolicy = 'no-referrer'; im.onload = () => { clearTimeout(t); res(src); }; im.onerror = () => { clearTimeout(t); rej(new Error('load')); }; im.src = src;
});
/* put the bytes in the HTTP cache so the next display is instant */
const warmed = new Set(), hold = [];
export function warm(src) {
  if (!src || warmed.has(src) || typeof Image === 'undefined') return; warmed.add(src);
  try { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async'; im.src = src; hold.push(im); setTimeout(() => { const i = hold.indexOf(im); if (i >= 0) hold.splice(i, 1); }, 15000); } catch (e) {}
}
const loadManifest = () => manifestP || (manifestP = (async () => { try { const r = await fetch('data/images.json'); manifest = r.ok ? await r.json() : {}; } catch (e) { manifest = {}; } return manifest; })());
loadManifest();

/* first of the promises to succeed, or reject after ms */
const anyWithin = (ps, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); Promise.any(ps).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
async function firstThatLoads(list) {
  const top = list.slice(0, 3); if (!top.length) return null;
  try { return await anyWithin(top.map((x) => preload(x.c.src, 4000).then(() => x)), 4200); } catch (e) { return null; }
}
async function live(c) {
  let reached = false, hit = null;
  const qs = variants(c).slice(0, 3);
  const cm = await Promise.allSettled(qs.map((q) => jget(CM(q)).then((d) => [q, fromCommons(d)])));
  const lists = []; for (const r of cm) if (r.status === 'fulfilled') { reached = true; lists.push(r.value); }
  hit = await firstThatLoads(merged(lists, 25));
  if (!hit && !cooling()) {
    const l2 = [];   /* Openverse is rate-limited: one variant at a time, stop at the first 429 */
    for (const q of qs.slice(0, 2)) { try { l2.push([q, fromOpenverse(await jget(OV(q)))]); reached = true; } catch (e) { if (e.rate) break; } }
    hit = await firstThatLoads(merged(l2, 25));
  }
  const x = hit && hit.c;
  return { reached, r: hit ? { src: x.src, credit: x.credit, link: x.link, q: hit.q, s: Math.round(hit.s), w: x.tw || x.w, h: x.th || x.h } : null };
}

async function resolve(c, { force = false } = {}) {
  const k = key(c);
  const done = (v) => { mem.set(k, v); return v; };
  if (!force && mem.has(k)) return mem.get(k);
  const m = manifest || await loadManifest();
  /* known links are returned at once; their load is verified in the background and dropped if broken */
  const verify = (v) => preload(v.src).catch(() => { bad.add(k); mem.delete(k); memo.delete(k); store.blobDel('img:' + k); });
  if (!force && !bad.has(k) && m[k]) { verify(m[k]); return done(m[k]); }
  const saved = await store.blobGet('img:' + k);
  if (!force && !bad.has(k) && saved && saved.src) { verify(saved); return done(saved); }
  if (!force && saved && saved.miss && Date.now() - saved.t < 6 * 3600e3) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const { r, reached } = await live(c);
  if (r) { bad.delete(k); done(r); await store.blobSet('img:' + k, { ...r, t: Date.now() }); }
  else if (reached) await store.blobSet('img:' + k, { miss: true, t: Date.now() }); /* only remember a miss when the services answered */
  return r;
}
/* cached link right now, or null (never touches the network or IndexedDB) */
export function peek(c) {
  if (!c) return null; const k = key(c);
  if (mem.has(k)) return mem.get(k);
  if (manifest && manifest[k] && !bad.has(k)) return manifest[k];
  return null;
}
/* A slow lookup still resolves: after 15 s the caller gets null (and may peek() later) while the search carries on and stores its result. */
export function findImage(c, opts) {
  if (!c) return Promise.resolve(null);
  const k = key(c);
  if (opts && opts.force) memo.delete(k);
  else { const p = peek(c); if (p) return Promise.resolve(p); }
  if (!memo.has(k)) {
    const work = resolve(c, opts).catch(() => null);
    memo.set(k, Promise.race([work, sleep(15000).then(() => { if (memo.get(k) === guarded) memo.delete(k); return null; })]));
    const guarded = memo.get(k);
  }
  return memo.get(k);
}

/* ---- background queue: 3 at a time, 250 ms apart, newest prefetch first; a rate-limited host pauses itself ---- */
const queue = []; let active = 0, nextAt = 0; const stats = { done: 0, total: 0 }; let onProg = () => {};
const CONC = 3, GAP = 250;
export const queueStats = () => stats;
export const onProgress = (f) => { onProg = f; };
async function worker() {
  active++;
  while (queue.length) {
    const c = queue.shift(), k = key(c);
    let known = !!peek(c);
    if (!known) { const had = await store.blobGet('img:' + k); known = !!(had && (had.src || (had.miss && Date.now() - had.t < 6 * 3600e3))); }
    if (!known) { const wait = Math.max(0, nextAt - Date.now()); nextAt = Math.max(nextAt, Date.now()) + GAP; if (wait) await sleep(wait); }
    const r = await findImage(c); if (r && r.src) warm(r.src);
    stats.done++; onProg(stats);
  }
  if (--active === 0) { stats.done = 0; stats.total = 0; }
}
function pump() { while (active < CONC && queue.length) worker(); }
export function prefetch(cases) {
  const list = []; const seen = new Set();
  for (const c of cases || []) { if (!c || seen.has(key(c))) continue; seen.add(key(c)); list.push(c); }
  const rest = queue.filter((c) => !seen.has(key(c)));
  const fresh = list.filter((c) => !queue.some((q) => key(q) === key(c)));
  stats.total += fresh.length;
  queue.length = 0; queue.push(...list, ...rest);   /* the given cases go first, in the order given */
  for (const c of list) { const p = peek(c); if (p) warm(p.src); }
  pump();
}
export const stopQueue = () => { queue.length = 0; stats.total = stats.done; };
/* everything found so far, as the same JSON the prepare script writes (for data/images.json) */
export async function exportLinks() {
  const out = {};
  for (const k of await store.blobKeys('img:')) { const v = await store.blobGet(k); if (v && v.src) out[k.slice(4)] = { src: v.src, credit: v.credit, link: v.link, q: v.q, s: v.s, w: v.w, h: v.h }; }
  return out;
}
export const linkCount = async () => (await store.blobKeys('img:')).length;
