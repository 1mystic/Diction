/* On-device neural voice: Kokoro-82M (ONNX, quantised) through ONNX Runtime Web (WebAssembly), in a worker.
   kokoro.web.js is a self-contained browser build. The model (~90 MB) is fetched once from the Hugging Face hub and kept in the browser cache.
   Speech is produced sentence by sentence and posted as soon as each sentence is ready, so playback starts after the first one. */
const LIB = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts = null, loading = null, jobs = [], running = false;
const post = (m, tr) => self.postMessage(m, tr || []);


async function load() {
  if (tts) return post({ type: 'ready' });
  if (loading) return loading;
  loading = (async () => {
    const lib = await import(LIB);
    const files = {};
    let lastPct;
    tts = await lib.KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => {
        if (p.status !== 'progress' || !p.file) return;
        files[p.file] = {loaded:p.loaded || 0, total:p.total || 0};
        const entries = Object.values(files);
        const total = entries.reduce((sum, f) => sum + f.total, 0);
        const loaded = entries.reduce((sum, f) => sum + f.loaded, 0);
        const known = entries.every(f => f.total > 0 && f.loaded <= f.total);
        const pct = known ? Math.min(99, Math.round(100 * loaded / total)) : null;
        if (pct !== lastPct) post({type:'progress', pct});
        lastPct = pct;
      },
    });
    post({ type: 'ready', voices: Object.keys(tts.voices || {}) });
  })().catch((e) => { loading = null; post({ type: 'error', message: String((e && e.message) || e) }); });
  return loading;
}

/* split into sentences so the first one can play while the rest are made */
const sentences = (t) => (String(t).replace(/\s+/g, ' ').trim().match(/[^.!?;:]+[.!?;:]*["')\]]*\s*/g) || [t]).map((s) => s.trim()).filter(Boolean);
function chunkify(parts) {
  const out = [];
  for (let s of parts) {
    while (s.length > 85) {
      const comma = s.lastIndexOf(',', Math.min(80, s.length - 20));
      if (comma < 24 && s.length <= 180) break;
      const cut = comma >= 24 ? comma + 1 : s.lastIndexOf(' ', 140);
      if (cut < 1) break;
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    out.push(s);
  }
  return out;
}

/* Yield between phrases so playback can take priority over speculative work. */
let current;
async function pump() {
  if (running) return;
  running = true;
  while (jobs.length) {
    const job = current = jobs.shift();
    const {id,voice,speed} = job;
    try {
      const part = job.parts.shift();
      const {audio,sampling_rate:sr} = await tts.generate(part, {voice,speed});
      if (!job.cancelled) {
        post({type:'chunk',id,audio,sr}, [audio.buffer]);
        if (!job.parts.length) post({type:'end',id});
        else if (job.prio) jobs.unshift(job);
        else jobs.push(job);
      }
    } catch (e) { post({type:'fail',id,message:String(e)}); }
    current = null;
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  running = false;
}
self.onmessage = ({data:m}) => {
  if (m.type === 'load') return load();
  if (m.type === 'say') {
    m.parts = chunkify(sentences(m.text));
    m.prio ? jobs.unshift(m) : jobs.push(m);
    return pump();
  }
  if (m.type === 'promote') {
    const job = current?.id === m.id ? current : jobs.find(j => j.id === m.id);
    if (!job) return;
    job.prio = true;
    if (job !== current) jobs = [job, ...jobs.filter(j => j !== job)];
  }
  if (m.type === 'stop') {
    if (current?.id === m.id) current.cancelled = true;
    jobs = jobs.filter(j => j.id !== m.id);
  }
};
