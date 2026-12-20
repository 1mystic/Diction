/* On-device speech recognition in a worker, via ONNX Runtime Web (WebAssembly).
   Default model: Moonshine Tiny, whose cost grows with the length of the clip. Whisper always pads every clip to 30 seconds,
   which is why a 5-second answer took as long as a 30-second one. Whisper Tiny is kept only as a fallback.
   The model is downloaded once and kept in the browser cache. */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/+esm';
env.allowLocalModels = false;
try { if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(4, (self.navigator.hardwareConcurrency || 4) >> 1)); } catch (e) {}
const CANDIDATES = {
  fast: [
    { id: 'onnx-community/moonshine-tiny-ONNX', opts: { dtype: 'q8' }, kind: 'moonshine' },
    { id: 'onnx-community/moonshine-tiny-ONNX', opts: { dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' } }, kind: 'moonshine' },
    { id: 'Xenova/whisper-tiny.en', opts: {}, kind: 'whisper' },
  ],
  accurate: [
    { id: 'onnx-community/moonshine-base-ONNX', opts: { dtype: 'q8' }, kind: 'moonshine' },
    { id: 'Xenova/whisper-base.en', opts: {}, kind: 'whisper' },
    { id: 'Xenova/whisper-tiny.en', opts: {}, kind: 'whisper' },
  ],
};
let asr = null, kind = '', name = '', loading = null;
async function load(mode) {
  if (asr) return self.postMessage({ type: 'ready', model: name });
  if (loading) return loading;
  loading = (async () => {
    let last = '';
    for (const c of CANDIDATES[mode] || CANDIDATES.fast) {
      try {
        const files = {};
        asr = await pipeline('automatic-speech-recognition', c.id, { ...c.opts, device: 'wasm', progress_callback: (p) => {
          if (p.status === 'progress' && p.file) { files[p.file] = { l: p.loaded || 0, t: p.total || 0 }; const L = Object.values(files), t = L.reduce((a, b) => a + b.t, 0), l = L.reduce((a, b) => a + b.l, 0); if (t) self.postMessage({ type: 'progress', pct: Math.min(99, Math.round((100 * l) / t)) }); }
        } });
        kind = c.kind; name = c.id.split('/')[1];
        await asr(new Float32Array(16000 * 2), kind === 'whisper' ? {} : {}); /* warm-up: compiles the graph so the first real answer is quick */
        return self.postMessage({ type: 'ready', model: name });
      } catch (e) { last = String((e && e.message) || e); asr = null; }
    }
    loading = null;
    self.postMessage({ type: 'error', message: last || 'no speech model could be loaded' });
  })();
  return loading;
}
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') await load(m.mode);
    else if (m.type === 'run') {
      if (!asr) throw new Error('model not loaded');
      const t0 = performance.now();
      const out = kind === 'whisper' ? await asr(m.audio, {}) : await asr(m.audio);
      self.postMessage({ type: 'result', id: m.id, text: (out.text || '').trim(), ms: Math.round(performance.now() - t0), model: name });
    }
  } catch (err) { self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) }); }
};
