/* Loads the 180-day plan: data/meta.json, data/index.json and 30-day packs. */
let meta = null, index = null; const packs = new Map();
const j = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
export async function loadMeta() { return (meta ||= await j('data/meta.json')); }
export async function loadPack(n) { if (!packs.has(n)) packs.set(n, j(`data/pack-${n}.json`)); return packs.get(n); }
export async function getDay(d) { const pk = await loadPack(Math.ceil(d / 30)); return pk.days[(d - 1) % 30] || null; }
export async function getCase(id) { index ||= await j('data/index.json'); const e = index[id]; if (!e) return null; const pk = await loadPack(e[0]); return pk.days[e[1]][e[2]]; }
export async function loadLexicon() { return j('data/lexicon.json'); }
