/* Client for the on-device neural voice (js/tts-worker.js): playback, gapless sentence queue, cache of what was spoken. */
import * as store from './store.js';
export const NEURAL_VOICES = [['regional','Indian English · regional audio','IN'],
  ['bf_emma', 'Emma (British, female)', 'UK'], ['bf_isabella', 'Isabella (British, female)', 'UK'], ['bm_george', 'George (British, male)', 'UK'], ['bm_lewis', 'Lewis (British, male)', 'UK'], ['bf_alice', 'Alice (British, female)', 'UK'], ['bm_fable', 'Fable (British, male)', 'UK']];
export const voicesFor = (accent) => NEURAL_VOICES.filter((v) => v[2] === (accent === 'UK' ? 'UK' : 'IN'));
export const defaultVoiceFor = (accent) => (accent === 'UK' ? 'bf_emma' : 'regional');
export const voiceAccent = (name) => (NEURAL_VOICES.find((v) => v[0] === name) || [])[2] || '';
let worker = null, st = { ready: false, loading: false, pct: 0, error: '' }, ls = [], jid = 0, active = null, pctx = null, gain = null;
const pending = new Map();
const emit = () => ls.forEach((f) => { try { f(st); } catch (e) {} });
export const ttsState = () => st;
export const onTts = (f) => { ls.push(f); return () => (ls = ls.filter((x) => x !== f)); };

export function loadTts() {
  if (st.ready || st.loading) return;
  try { worker = new Worker('js/tts-worker.js', { type: 'module' }); } catch (e) { st = { ...st, error: 'This browser cannot run the voice worker.' }; emit(); return; }
  st = { ready: false, loading: true, pct: 0, error: '' }; emit();
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') { st.pct = m.pct; emit(); }
    else if (m.type === 'ready') { st.ready = true; st.loading = false; st.pct = 100; emit(); try { localStorage.setItem('diction:ttsReady', '1'); } catch (x) {} }
    else if (m.type === 'error') { st.loading = false; st.error = 'The natural voice could not be fetched. The system voice is used instead.'; emit(); }
    else { const p = pending.get(m.id); if (p) (p[m.type] || (() => {}))(m); }
  };
  worker.onerror = () => { st.ready=false; for(const task of pending.values())task.fail({message:'Voice unavailable'}); st.loading = false; st.error = 'The voice worker could not start. The system voice is used instead.'; emit(); };
  worker.postMessage({ type: 'load' });
}
export const wasPrepared = () => { try { return localStorage.getItem('diction:ttsReady') === '1'; } catch (e) { return false; } };

export function unlockVoice(){try{ctx()}catch{}}
function ctx() {
  if (!pctx) { const AC = window.AudioContext || window.webkitAudioContext; pctx = new AC(); gain = pctx.createGain(); gain.gain.value = 1; gain.connect(pctx.destination); }
  if (pctx.state === 'suspended') pctx.resume().catch(() => {});
  return pctx;
}
/* ---- cache (IndexedDB, newest 70 utterances) ---- */
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const ckey = (text, voice, speed) => `tts:${voice}:${speed}:${hash(text)}:${text.length}`;
const i16 = (f) => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); o[i] = v < 0 ? v * 32768 : v * 32767; } return o; };
const f32 = (p) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i++) o[i] = p[i] / 32768; return o; };
async function remember(key, chunks) {
  await store.blobSet(key, { t: Date.now(), chunks });
  const keys = await store.blobKeys('tts:'); if (keys.length <= 70) return;
  const all = await Promise.all(keys.map(async (k) => [k, (await store.blobGet(k))?.t || 0]));
  all.sort((a, b) => a[1] - b[1]).slice(0, keys.length - 70).forEach(([k]) => store.blobDel(k));
}
export const speed = (r) => Math.round(Math.min(1.3, Math.max(0.6, r)) * 20) / 20;

function schedule(c, state, audio, sr) {
  const b = c.createBuffer(1, audio.length, sr); b.copyToChannel(audio, 0);
  const src = c.createBufferSource(); src.buffer = b; src.connect(gain);
  const at = Math.max(state.t, c.currentTime + 0.03); src.start(at); state.t = at + b.duration; state.srcs.add(src);
  src.onended = () => { state.srcs.delete(src); if (state.allIn && !state.srcs.size) state.finish(); };
  if (!state.started) { state.started = true; state.onStart && state.onStart(); }
}
/* Speak text. Resolves when playback ends or is stopped; rejects if the voice cannot be used, so the caller may fall back. */
export function speakNeural(text, { voice = 'regional', rate = 1, onStart } = {}) {
  stopNeural();
  const id = ++jid, sp = speed(rate), key = ckey(text, voice, sp);
  return new Promise(async (resolve, reject) => {
    const c = ctx();
    const state = { id, t: c.currentTime + 0.06, srcs: new Set(), allIn: false, started: false, done: false, onStart,
      finish(err) { if (state.done) return; state.done = true; pending.delete(id); if (active === state) active = null; err ? reject(err) : resolve(); },
      stop() { state.srcs.forEach((s) => { try { s.onended = null; s.stop(); } catch (e) {} }); state.srcs.clear(); try { worker && worker.postMessage({ type: 'stop', id }); } catch (e) {} state.finish(); } };
    active = state;
    const hit = await store.blobGet(key);
    if (state.done) return;
    if (hit && hit.chunks) { hit.chunks.forEach((k) => schedule(c, state, f32(k.pcm), k.sr)); state.allIn = true; if (!state.srcs.size) state.finish(); return; }
    if (!st.ready) return state.finish(new Error('natural voice not ready'));
    const got = [];
    pending.set(id, {
      chunk: (m) => { if (state.done) return; got.push({ pcm: i16(m.audio), sr: m.sr }); schedule(c, state, m.audio, m.sr); },
      end: (m) => { state.allIn = true; if (!m.cancelled && got.length) remember(key, got); if (!state.srcs.size) state.finish(); },
      fail: (m) => state.finish(new Error(m.message || 'voice failed')),
    });
    worker.postMessage({ type: 'say', id, text, voice, speed: sp, prio: true });
  });
}
export function stopNeural() { if (active) active.stop(); }
/* synthesise ahead of time into the cache without playing */
export async function warm(text, { voice = 'regional', rate = 1 } = {}) {
  if (!st.ready || !text) return;
  const sp = speed(rate), key = ckey(text, voice, sp);
  if (await store.blobGet(key)) return;
  const id = ++jid, got = [];
  await new Promise((res) => {
    pending.set(id, { chunk: (m) => got.push({ pcm: i16(m.audio), sr: m.sr }), end: (m) => { pending.delete(id); if (!m.cancelled && got.length) remember(key, got); res(); }, fail: () => { pending.delete(id); res(); } });
    worker.postMessage({ type: 'say', id, text, voice, speed: sp, prio: false });
  });
}
