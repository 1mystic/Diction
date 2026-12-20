/* On-device neural voice: Kokoro-82M (ONNX, quantised) through ONNX Runtime Web (WebAssembly), in a worker.
   kokoro.web.js is a self-contained browser build. The model (~90 MB) is fetched once from the Hugging Face hub and kept in the browser cache.
   Speech is produced sentence by sentence and posted as soon as each sentence is ready, so playback starts after the first one. */
const LIB = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts = null, loading = null, jobs = [], running = false;
const cancelled = new Set();
const post = (m, tr) => self.postMessage(m, tr || []);


async function load() {
  if (tts) return post({ type: 'ready' });
  if (loading) return loading;
  loading = (async () => {
    const lib = await import(LIB);
    const files = {};
    tts = await lib.KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.file) { files[p.file] = { l: p.loaded || 0, t: p.total || 0 }; const L = Object.values(files); const t = L.reduce((a, b) => a + b.t, 0), l = L.reduce((a, b) => a + b.l, 0); if (t) post({ type: 'progress', pct: Math.min(99, Math.round((100 * l) / t)) }); }
      },
    });
    post({ type: 'ready', voices: Object.keys(tts.voices || {}) });
  })().catch((e) => { loading = null; post({ type: 'error', message: String((e && e.message) || e) }); });
  return loading;
}

/* split into sentences so the first one can play while the rest are made */
const sentences = (t) => (String(t).replace(/\s+/g, ' ').trim().match(/[^.!?;:]+[.!?;:]*["')\]]*\s*/g) || [t]).map((s) => s.trim()).filter(Boolean);
function chunkify(parts) { /* merge very short sentences, split very long ones at commas */
  const out = [];
  for (let s of parts) {
    while (s.length > 260) { const i = s.lastIndexOf(',', 240); const cut = i > 60 ? i + 1 : 240; out.push(s.slice(0, cut).trim()); s = s.slice(cut).trim(); }
    if (out.length && out[out.length - 1].length < 28) out[out.length - 1] += ' ' + s; else out.push(s);
  }
  return out;
}

async function run(job) {
  const { id, text, voice, speed } = job;
  try {
    if (!tts) throw new Error('voice not loaded');
    const parts = chunkify(sentences(text)); let n = 0;
    for (const part of parts) {
      if (cancelled.has(id)) break;
      const t0 = performance.now();
      const a = await tts.generate(part, { voice, speed });
      const audio = a.audio; /* Float32Array at 24 kHz */
      post({ type: 'chunk', id, audio, sr: a.sampling_rate, text: part, ms: Math.round(performance.now() - t0), last: ++n === parts.length }, [audio.buffer]);
    }
    post({ type: 'end', id, cancelled: cancelled.has(id) });
  } catch (e) { post({ type: 'fail', id, message: String((e && e.message) || e) }); }
  cancelled.delete(id);
}
async function pump() {
  if (running) return; running = true;
  while (jobs.length) await run(jobs.shift());
  running = false;
}

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'load') load();
  else if (m.type === 'say') { m.prio ? jobs.unshift(m) : jobs.push(m); pump(); }
  else if (m.type === 'stop') { cancelled.add(m.id); jobs = jobs.filter((j) => j.id !== m.id); }
  else if (m.type === 'stopall') { jobs.forEach((j) => cancelled.add(j.id)); jobs = []; }
};
