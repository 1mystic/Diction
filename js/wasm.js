/* core.wasm: word alignment (read-aloud scoring) and SM-2 style scheduling. A JS twin runs if WebAssembly cannot load. */
let ex = null, mode = 'js';
export async function initCore() {
  try {
    const r = await fetch('wasm/core.wasm');
    const { instance } = await WebAssembly.instantiate(await r.arrayBuffer());
    ex = instance.exports; mode = 'wasm';
  } catch (e) { ex = null; mode = 'js'; }
  return mode;
}
export const coreMode = () => mode;
const intern = new Map();
const id = (w) => { if (!intern.has(w)) intern.set(w, intern.size + 1); return intern.get(w); };
export function align(refWords, hypWords) {
  const max = ex ? ex.max_tokens() : 400;
  const ref = refWords.slice(0, max), hyp = hypWords.slice(0, max);
  if (ex) {
    const mem = new Int32Array(ex.memory.buffer);
    ref.forEach((w, i) => { mem[ex.ref_ptr() / 4 + i] = id(w); });
    hyp.forEach((w, i) => { mem[ex.hyp_ptr() / 4 + i] = id(w); });
    const distance = ex.align(ref.length, hyp.length);
    const ops = Array.from(new Uint8Array(ex.memory.buffer, ex.ops_ptr(), ex.ops_len()));
    return { distance, ops, ref, hyp };
  }
  const n = ref.length, m = hyp.length, D = Array.from({ length: n + 1 }, (_, i) => Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) D[i][0] = i; for (let j = 0; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  let i = n, j = m; const out = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) { const same = ref[i - 1] === hyp[j - 1]; if (D[i][j] === D[i - 1][j - 1] + (same ? 0 : 1)) { out.push(same ? 0 : 1); i--; j--; continue; } }
    if (i > 0 && D[i][j] === D[i - 1][j] + 1) { out.push(2); i--; continue; }
    out.push(3); j--;
  }
  return { distance: D[n][m], ops: out.reverse(), ref, hyp };
}
/* card = {reps, interval, ease}; q 0..5 -> new card */
export function schedule(card, q) {
  const c = { reps: card?.reps || 0, interval: card?.interval || 0, ease: card?.ease || 250 };
  if (ex) {
    ex.sched(c.reps, c.interval, c.ease, q);
    const s = new Int32Array(ex.memory.buffer, ex.sched_ptr(), 3);
    return { reps: s[0], interval: s[1], ease: s[2] };
  }
  let { reps, interval, ease } = c;
  if (q < 3) { reps = 0; interval = 1; } else { reps++; interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.floor((interval * ease + 50) / 100); }
  ease += 10 - (5 - q) * (8 + (5 - q) * 2); if (ease < 130) ease = 130;
  return { reps, interval, ease };
}
