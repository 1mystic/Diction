/* Diction's own sound set, synthesised live with Web Audio (no audio files).
   Palette: a soft glass-marimba and a small bird, all on one Indian pentatonic scale (Bhupali: S R G P D),
   so any order of sounds stays consonant. Each tile you pick rises one step up the scale, so three picks make a phrase. */
const SCALE = [0, 2, 4, 7, 9]; /* semitones */
const BASE = 261.63;           /* middle C */
const deg = (d) => BASE * 2 ** ((SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12);

let ctx = null, master = null, enabled = true, volume = 0.7;
function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC();
  master = chain(ctx);
  return ctx;
}
function chain(c) {
  const g = c.createGain(); g.gain.value = volume;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.003; comp.release.value = 0.18;
  const mk = c.createGain(); mk.gain.value = 2.2; g.connect(comp); comp.connect(mk); mk.connect(c.destination); return g;
}

/* ---- building blocks: each takes (context, output, startTime, ...) ---- */
function env(c, g, t, peak, a, d) { /* attack then exponential decay */
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function pluck(c, out, t, f, { gain = 0.22, decay = 0.55, bright = 1, pan = 0, tok = 0.5 } = {}) {
  const pn = c.createStereoPanner ? c.createStereoPanner() : null; if (pn) { pn.pan.value = pan; pn.connect(out); }
  const dest = pn || out;
  /* body: sine fundamental plus marimba/bell partials at inharmonic ratios, shorter-lived the higher they are */
  [[1, 1, 1], [2.01, 0.28 * bright, 0.5], [3.97, 0.1 * bright, 0.22], [5.93, 0.04 * bright, 0.12]].forEach(([r, k, dk]) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * r; o.connect(g); g.connect(dest);
    env(c, g, t, gain * k, 0.004, decay * dk); o.start(t); o.stop(t + 0.01 + decay * dk + 0.05);
  });
  /* the little wooden "tok" at the start */
  if (tok > 0) {
    const len = Math.floor(c.sampleRate * 0.03), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const s = c.createBufferSource(); s.buffer = b;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 5); bp.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = gain * tok * 0.7; s.connect(bp); bp.connect(g); g.connect(dest); s.start(t);
  }
}
function chirp(c, out, t, f0, f1, dur, { gain = 0.1, vib = 0 } = {}) { /* a small bird-like glide */
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 38; lg.gain.value = f1 * 0.03; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
  o.connect(g); g.connect(out);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.05);
}
function pad(c, out, t, freqs, dur, gain) { /* soft swell for finishes */
  freqs.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (i - 1) * 4;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp); lp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  });
}

/* ---- the sounds ---- */
const SOUNDS = {
  /* picking a tile: rises up the scale with each pick (n = 1, 2, 3) */
  tile: (c, o, t, n = 1) => pluck(c, o, t, deg(5 + [2, 3, 4][Math.min(2, Math.max(0, n - 1))]), { gain: 0.2, decay: 0.42, pan: (n - 2) * 0.25 }),
  /* un-picking: lower, dry and soft */
  untile: (c, o, t) => pluck(c, o, t, deg(3), { gain: 0.1, decay: 0.16, bright: 0.2, tok: 0.8 }),
  /* all three right: a bright rising run that settles on a long bell */
  ok: (c, o, t) => { [0, 2, 3, 5].forEach((d, i) => pluck(c, o, t + i * 0.075, deg(5 + d), { gain: 0.2, decay: i === 3 ? 1.1 : 0.45, bright: 1.2, pan: -0.2 + i * 0.13 })); chirp(c, o, t + 0.3, 2100, 3100, 0.09, { gain: 0.035, vib: 1 }); },
  /* not quite: two soft falling notes, a gentle "hmm", never a buzzer */
  // A falling fourth followed by a quiet upward answer.
  retry: (c, o, t) => {
    pluck(c,o,t,deg(5),{gain:.17,decay:.24,bright:.45,tok:.18});
    pluck(c,o,t+.105,deg(3),{gain:.15,decay:.28,bright:.28,tok:.12});
    pluck(c,o,t+.235,deg(4),{gain:.085,decay:.42,bright:.5,tok:.06});
  },
  no: (c, o, t) => { pluck(c, o, t, deg(5 + 3) * 0.94, { gain: 0.14, decay: 0.3, bright: 0.25, tok: 0.2 }); pluck(c, o, t + 0.12, deg(5 + 1) * 0.94, { gain: 0.12, decay: 0.42, bright: 0.2, tok: 0.1 }); },
  /* the three are revealed after help */
  show: (c, o, t) => { [1, 3, 4].forEach((d, i) => pluck(c, o, t + i * 0.1, deg(5 + d), { gain: 0.15, decay: 0.5, bright: 0.6 })); },
  /* choosing one of the three ways to say it */
  pick: (c, o, t) => { pluck(c, o, t, deg(5 + 3), { gain: 0.17, decay: 0.5 }); pluck(c, o, t + 0.06, deg(10), { gain: 0.09, decay: 0.5, bright: 0.6, tok: 0 }); },
  /* microphone on / off: a little rising or falling bird call */
  micOn: (c, o, t) => { chirp(c, o, t, 880, 1320, 0.13, { gain: 0.11 }); chirp(c, o, t + 0.12, 1320, 1760, 0.1, { gain: 0.09 }); },
  micOff: (c, o, t) => { chirp(c, o, t, 1500, 1000, 0.12, { gain: 0.1 }); pluck(c, o, t + 0.1, deg(5), { gain: 0.1, decay: 0.3, tok: 0.2 }); },
  /* the answer came back */
  heard: (c, o, t) => { pluck(c, o, t, deg(5 + 2), { gain: 0.14, decay: 0.36 }); pluck(c, o, t + 0.09, deg(5 + 4), { gain: 0.14, decay: 0.7, bright: 0.8 }); },
  /* continue buttons */
  next: (c, o, t) => pluck(c, o, t, deg(2), { gain: 0.16, decay: 0.28, bright: 0.4, tok: 0.8 }),
  /* a progress square fills */
  step: (c, o, t) => { pluck(c, o, t, deg(5 + 5), { gain: 0.13, decay: 0.9, bright: 1.4, tok: 0.1 }); pluck(c, o, t + 0.09, deg(5 + 7), { gain: 0.1, decay: 1, bright: 1.4, tok: 0 }); },
  /* the day is finished: a short raga-like phrase and a warm chord */
  done: (c, o, t) => { [0, 1, 2, 3, 4, 5, 7].forEach((d, i) => pluck(c, o, t + i * 0.12, deg(5 + d), { gain: 0.17, decay: i === 6 ? 1.6 : 0.55, bright: 1.1, pan: Math.sin(i) * 0.3 })); pad(c, o, t + 0.7, [deg(5), deg(7), deg(10)], 2.2, 0.05); chirp(c, o, t + 1.1, 2200, 3300, 0.12, { gain: 0.03, vib: 1 }); },
  /* the Listen button */
  listen: (c, o, t) => { pluck(c, o, t, deg(5 + 2), { gain: 0.1, decay: 0.2, bright: 0.4 }); },
  /* a quiet tick for the timer's last seconds */
  tick: (c, o, t) => pluck(c, o, t, deg(5 + 4), { gain: 0.07, decay: 0.12, bright: 0.2, tok: 1 }),
};

export const sfx = {
  names: Object.keys(SOUNDS),
  config({ on = enabled, vol = volume } = {}) { enabled = !!on; volume = Math.min(1, Math.max(0, vol)); if (master) master.gain.value = volume; },
  unlock() { ensure(); },
  play(name, ...args) {
    if (!enabled || !SOUNDS[name]) return;
    try { const c = ensure(); if (!c) return; SOUNDS[name](c, master, c.currentTime + 0.005, ...args); } catch (e) {}
  },
  /* for tests: render a sound offline and return its samples */
  async render(name, args = [], seconds = 3) {
    const c = new OfflineAudioContext(1, 44100 * seconds, 44100), out = chain(c);
    SOUNDS[name](c, out, 0.01, ...args);
    return (await c.startRendering()).getChannelData(0);
  },
};
