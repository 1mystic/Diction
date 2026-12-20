/* Persistence: IndexedDB with localStorage and in-memory fallbacks. Never throws. */
const DB = 'diction-v1', ST = 'kv', BL = 'blobs';
let dbp = null; const mem = {};
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 2);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST); if (!d.objectStoreNames.contains(BL)) d.createObjectStore(BL); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  return dbp;
}
export async function get(key, fallback) {
  try {
    const db = await open();
    if (db) {
      const v = await new Promise((res) => { const q = db.transaction(ST).objectStore(ST).get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); });
      if (v !== undefined) return v;
    }
  } catch (e) {}
  try { const s = localStorage.getItem('diction:' + key); if (s) return JSON.parse(s); } catch (e) {}
  return key in mem ? mem[key] : fallback;
}
export async function set(key, value) {
  mem[key] = value;
  try { localStorage.setItem('diction:' + key, JSON.stringify(value)); } catch (e) {}
  try {
    const db = await open();
    if (db) await new Promise((res) => { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(value, key); tx.oncomplete = res; tx.onerror = res; tx.onabort = res; });
  } catch (e) {}
}
/* Large binary or structured values (cached speech, picture links). IndexedDB only, never localStorage. */
export async function blobGet(key) {
  try { const db = await open(); if (!db) return undefined; return await new Promise((res) => { const q = db.transaction(BL).objectStore(BL).get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); } catch (e) { return undefined; }
}
export async function blobSet(key, value) {
  try { const db = await open(); if (!db) return false; return await new Promise((res) => { const tx = db.transaction(BL, 'readwrite'); tx.objectStore(BL).put(value, key); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false); }); } catch (e) { return false; }
}
export async function blobDel(key) {
  try { const db = await open(); if (!db) return; await new Promise((res) => { const tx = db.transaction(BL, 'readwrite'); tx.objectStore(BL).delete(key); tx.oncomplete = tx.onerror = tx.onabort = res; }); } catch (e) {}
}
export async function blobKeys(prefix = '') {
  try { const db = await open(); if (!db) return []; return await new Promise((res) => { const q = db.transaction(BL).objectStore(BL).getAllKeys(); q.onsuccess = () => res(q.result.filter((k) => String(k).startsWith(prefix))); q.onerror = () => res([]); }); } catch (e) { return []; }
}
export const DEFAULTS = { accent: 'UK', rate: 0.95, voice: '', recog: 'whisper', whisper: 'tiny.en', name: '', sound: true, vol: 0.7, engine: 'neural', nvoice: 'bf_emma', asr: 'fast', auto: true };
