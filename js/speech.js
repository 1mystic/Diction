import clips from './clips.js';
let clipPlayer, preloaded;
/* Speech: speaking (on-device neural voice, else the system voice) and listening (record + on-device recogniser, browser recognition, dictation, or typing). */
import * as tts from './tts.js';
const cap = {};
export async function initCaps() {
  const use = window.claude && window.claude.use;
  if (!use) return cap;
  for (const k of ['tts', 'dictation']) { try { cap[k] = await Promise.race([use.call(window.claude, k), new Promise((r) => setTimeout(() => r(null), 2500))]); } catch (e) { cap[k] = null; } }
  return cap;
}
/* ---------- speaking ---------- */
let voices = [], onSpeak = () => {}, cur = 0;
export const speaking = (fn) => { onSpeak = fn; };
function loadVoices() { try { voices = speechSynthesis.getVoices(); } catch (e) { voices = []; } }
try { speechSynthesis.onvoiceschanged = loadVoices; loadVoices(); } catch (e) {}
export const voiceList = () => voices.filter(v=>/^en[-_](IN|GB)$/i.test(v.lang));
export function pickVoice(accent, name) {
  const all = voiceList().filter(v=>v.lang.toUpperCase().endsWith(accent==='UK'?'GB':'IN'));
  if (name) { const v = all.find((x) => x.name === name); if (v) return v; }
  const want = accent === 'UK' ? ['en-GB', 'en-IE', 'en-AU'] : ['en-IN'];
  for (const l of want) { const v = all.find((x) => x.lang.replace('_', '-').toLowerCase() === l.toLowerCase()); if (v) return v; }
  if (accent !== 'UK') { const v = all.find((x) => INDIAN_NAME.test(x.name)); if (v) return v; }
  return voiceList().find(v=>/GB$/i.test(v.lang))||null;
}
const INDIAN_NAME = /India|Hindi|Rishi|Heera|Ravi|Neerja|Prabhat|Veena/i;
/* true when the system has a voice that really matches the accent (UI can warn otherwise) */
export function systemHasAccent(accent) {
  const all = voiceList();
  if (accent === 'UK') return all.some((x) => /^en[-_](GB|IE)/i.test(x.lang));
  return all.some((x) => /^en[-_]IN/i.test(x.lang) || INDIAN_NAME.test(x.name));
}
export const canSpeak = () => !!cap.tts || ('speechSynthesis' in window) || tts.ttsState().ready;
let lastEngine = '';
export const engineUsed = () => lastEngine;
export function stopSpeaking() { cur++; if(clipPlayer){clipPlayer.pause();clipPlayer.onended?.();clipPlayer=null} try { tts.stopNeural(); } catch (e) {} try { cap.tts && cap.tts.stop(); } catch (e) {} try { speechSynthesis.cancel(); } catch (e) {} onSpeak(false); }
const systemSpeak = (text, accent, rate, voice, onStart) => new Promise((res) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(accent, voice); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = accent === 'UK' ? 'en-GB' : 'en-IN';
    u.onstart=()=>onStart?.('system'); u.rate = rate; u.onend = u.onerror = res; speechSynthesis.speak(u);
  } catch (e) { res(); }
});
export async function speak(text, { accent = 'IN', rate = 0.95, voice = '', engine = 'neural', onStart, nvoice = '', reply = false, onRequest, onUnavailable } = {}) {
  nvoice = (nvoice && tts.voiceAccent(nvoice) === (accent === 'UK' ? 'UK' : 'IN')) ? nvoice : tts.defaultVoiceFor(accent);
  const my = ++cur; stopSpeaking(); cur = my;
  onSpeak(true); onRequest?.();
  let started = false;
  const notify = onStart;
  onStart = source => { if (my === cur) { started = true; notify?.(source); } };
  try {
    const normal = text.trim().toLowerCase();
    const file = clips[accent + normal];
    const preferClip = accent === 'IN' || !tts.ttsState().ready ||
      (reply && nvoice === 'bf_emma' && !tts.hasAudio(text, nvoice, rate));
    if (file && (normal === 'concur' || (engine !== 'system' && preferClip))) {
      lastEngine = 'regional';
      await new Promise((resolve, reject) => {
        const a = clipPlayer = preloaded?.file === file ? preloaded.audio : new Audio(file);
        a.currentTime = 0;
        a.onplaying = () => onStart('clip');
        a.playbackRate = rate;
        a.onended = resolve;
        a.onerror = reject;
        a.play().catch(reject);
      });
    }else if (cap.tts) { lastEngine = 'host'; onStart?.('host'); await cap.tts.speak(text, { rate: Math.min(1.5, Math.max(0.7, rate)) }); }
    else {
      let done = false;
      if (accent==='UK' && engine !== 'system' && (reply || tts.ttsState().ready)) {
        try { await tts.speakNeural(text, { voice: nvoice, rate, onStart:()=>onStart?.('neural') }); done = true; lastEngine = 'natural'; } catch (e) { if (cur !== my) return; }
      }
      if (!done && cur === my) { lastEngine = 'system'; await systemSpeak(text, accent, rate, voice, onStart); }
    }
  } catch (e) {if(cur===my) await systemSpeak(text, accent, rate, voice, onStart)}
  if (cur === my) { if (!started) onUnavailable?.(); onSpeak(false); }
}
export function warmSpeech(text, {rate, nvoice, accent, engine} = {}) {
  const natural = text && engine !== 'system' && !cap.tts;
  const file = natural && clips[accent + text.trim().toLowerCase()];
  if (!file) preloaded = null;
  else if (file !== preloaded?.file && !navigator.connection?.saveData) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = file;
    preloaded = {file, audio};
  }
  tts.warm(natural && accent === 'UK' ? text : '', {voice:nvoice || 'bf_emma', rate});
}
/* ---------- listening ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let worker = null, wstate = { ready: false, loading: false, pct: 0, error: '', model: '' }, wls = [], jobs = new Map(), jid = 0;
export const whisperState = () => wstate; /* kept under this name for the settings sheet */
const wlisten = () => wls.forEach((f) => { try { f(); } catch (e) {} });
export const onWhisper = (fn) => { wls.push(fn); return ()=>{wls=wls.filter(f=>f!==fn)}; };
let asrMode;
export function loadWhisper(mode = 'fast') {
  if(worker && mode!==asrMode){
    worker.terminate();worker=null;
    for(const task of jobs.values())task.rej(new Error('Model changed'));
    jobs.clear();wstate={ready:false,loading:false,pct:0,error:'',model:''};
  }
  asrMode=mode;
  if (wstate.ready || wstate.loading) return;
  try {
    worker = new Worker('js/asr-worker.js', { type: 'module' });
  } catch (e) { wstate = { ...wstate, error: 'This browser cannot run the speech worker.' }; wlisten(); return; }
  wstate = { ready: false, loading: true, pct: 0, error: '', model: '' }; wlisten();
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') wstate.pct = m.pct;
    else if (m.type === 'ready') { wstate.ready = true; wstate.loading = false; wstate.pct = 100; wstate.model = m.model || ''; try { localStorage.setItem('diction:asrReady', '1'); } catch (x) {} }
    else if (m.type === 'error' && m.id === undefined) { wstate.loading = false; wstate.error = 'The speech model could not be fetched. Check your connection.'; }
    else if (m.type === 'result') { jobs.get(m.id)?.res(m); jobs.delete(m.id); }
    else if (m.type === 'error') { jobs.get(m.id)?.rej(new Error(m.message)); jobs.delete(m.id); }
    wlisten();
  };
  worker.onerror = () => { wstate.loading = false; wstate.error = 'The speech worker could not start.'; wlisten(); };
  worker.postMessage({ type: 'load', mode });
}
export const asrWasPrepared = () => { try { return localStorage.getItem('diction:asrReady') === '1'; } catch (e) { return false; } };
/* decode to 16 kHz mono, trim leading/trailing silence, level it, and keep it at least 1.2 s (the model needs a little audio) */
export function prepare(a, sr = 16000) {
  const w = Math.round(sr * 0.03), n = Math.floor(a.length / w); if (n < 4) return a;
  const rms = new Float32Array(n); let mx = 0;
  for (let i = 0; i < n; i++) { let t = 0; for (let j = i * w; j < (i + 1) * w; j++) t += a[j] * a[j]; rms[i] = Math.sqrt(t / w); if (rms[i] > mx) mx = rms[i]; }
  let out = a;
  if (mx > 0.004) {
    const thr = Math.max(0.006, mx * 0.07); let s = 0, e = n - 1; while (s < n && rms[s] < thr) s++; while (e > s && rms[e] < thr) e--;
    if (e > s) { s = Math.max(0, s - 8); e = Math.min(n - 1, e + 10); out = a.slice(s * w, (e + 1) * w); }
    let pk = 0; for (let i = 0; i < out.length; i++) { const v = Math.abs(out[i]); if (v > pk) pk = v; }
    if (pk > 0.005 && pk < 0.7) { const k = Math.min(8, 0.85 / pk); out = out.map((v) => v * k); }
  }
  const min = Math.round(sr * 1.2); if (out.length < min) { const p = new Float32Array(min); p.set(out, 0); out = p; }
  return out.length > sr * 90 ? out.slice(0, sr * 90) : out;
}
async function to16k(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close();
  return buf.getChannelData(0);
}
const whisperRun = async (blob) => {
  const t0 = performance.now(), audio = prepare(await to16k(blob)), prep = Math.round(performance.now() - t0), id = ++jid;
  return new Promise((res, rej) => { jobs.set(id, { res: (m) => res({ text: m.text, prep, ms: m.ms, model: m.model, secs: +(audio.length / 16000).toFixed(1) }), rej }); worker.postMessage({ type: 'run', id, audio }, [audio.buffer]); });
};
export function listenMode(setting = 'auto') {
  if (setting === 'typed') return 'typed';
  if (cap.dictation && setting !== 'whisper') return 'dictation';
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) return 'record';
  if (SR && setting !== 'whisper') return 'browser';
  return 'typed';
}
/* start listening; returns {stop():Promise<{text,ms,url}>} or throws {code} */
export async function startListening({ setting = 'auto', accent = 'IN', onLevel = () => {}, onText = () => {} } = {}) {
  const mode = listenMode(setting);
  let t0 = performance.now();
  if (mode==='typed')throw Error('No microphone');
  if (mode === 'dictation') {
    let finals = '';
    const d = cap.dictation;
    d.onFinal && d.onFinal(({ text }) => { finals += (finals ? ' ' : '') + text; onText(finals); });
    d.onPartial && d.onPartial(({ text }) => onText((finals + ' ' + text).trim()));
    await d.start();
    return { mode, async stop() { try { await d.stop(); } catch (e) {} return { text: finals.trim(), ms: performance.now() - t0, url: '' }; } };
  }
  if (mode === 'browser') {
    let final = '', sr = new SR(); sr.lang = accent === 'UK' ? 'en-GB' : 'en-IN'; sr.continuous = true; sr.interimResults = true;
    sr.onresult = (e) => { let f = '', i = ''; for (const r of e.results) (r.isFinal ? (f += r[0].transcript + ' ') : (i += r[0].transcript)); final = f; onText((f + i).trim()); };
    sr.start();
    return { mode, stop() { return new Promise((res) => { sr.onend = () => res({ text: final.trim(), ms: performance.now() - t0, url: '' }); try { sr.stop(); } catch (e) { res({ text: final.trim(), ms: 0, url: '' }); } }); } };
  }
  /* record */
  const ctx=new (window.AudioContext||window.webkitAudioContext)()
  ctx.resume().catch(()=>{})
  let stream
  try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
  t0=performance.now()
  let measured=false,peak=0,voiced=0,srDone=()=>{},srIssue=''
  const settled=new Promise(r=>srDone=r)
  const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize); let raf = 0, live = true;
  const loop = () => { if (!live) return; an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) { const d = (v - 128) / 128; s += d * d; } if(ctx.state==="running")measured=true;const rms=Math.sqrt(s/buf.length);peak=Math.max(peak,rms);if(rms>.004)voiced++;onLevel(rms); raf = requestAnimationFrame(loop); }; loop();
  const rec = new MediaRecorder(stream), chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start();
  let sr = null, srText = '';
  const useWhisper = wstate.ready && setting !== 'browser';
  if (SR && !useWhisper && setting!=='whisper') {
    try { sr = new SR(); sr.lang = accent === 'UK' ? 'en-GB' : 'en-IN'; sr.continuous = true; sr.interimResults = true;
      sr.onresult = (e) => { let f = '', i = ''; for (const r of e.results) (r.isFinal ? (f += r[0].transcript + ' ') : (i += r[0].transcript)); srText = (f+i).trim(); onText((f + i).trim()); };
      sr.onend=srDone;sr.onerror=e=>{srIssue=e.error;srDone()}; sr.start(); } catch (e) { sr = null; }
  }
  return { mode: useWhisper ? 'whisper' : 'record', stop() {
    return new Promise((res) => {
      rec.onstop = async () => {
        live = false; cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ctx.close();
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), url = URL.createObjectURL(blob), ms = performance.now() - t0;
        if(sr)await Promise.race([settled,new Promise(r=>setTimeout(r,900))])
        let text=srText.trim(),timing=null,issue=''
        if(ms<400)issue='That was very short. Speak a full sentence before stopping.'
        else if(!text&&measured&&(peak<.003||voiced<3))issue='Your voice was too quiet. Move closer or check your microphone input.'
        else if(!text && wstate.ready && setting!=='browser'){
         try{const r=await Promise.race([whisperRun(blob),new Promise((_,reject)=>setTimeout(reject,20000))]);text=r.text.trim();timing=r}
         catch{issue='The local recogniser could not process this clip. Try a shorter reply.'}
        }else if(!text&&wstate.loading)issue='The local recogniser is still loading. Wait for it to finish, then try again.'
        else if(!text&&(!sr||srIssue==='network'||srIssue==='not-allowed'))issue='Speech recognition is unavailable. Prepare the local recogniser in Settings or type your reply.'
        res({text,ms,url,blob,timing,issue})
      };
      try { sr && sr.stop(); } catch (e) {srDone()}
      try { rec.stop(); } catch (e) { rec.onstop(); }
    });
  } };
  }catch(e){stream?.getTracks().forEach(t=>t.stop());ctx.close();throw e}
}
