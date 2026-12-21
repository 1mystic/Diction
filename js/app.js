import {remind} from './edition.js';
import { $, $$, esc, sleep, today, addDays, reduced, shuffle, seeded, tokens, usesWord, fillers, LEVELS } from './util.js';
import * as store from './store.js';
import { initCore, align, schedule, coreMode } from './wasm.js';
import { findImage, prefetch, stopQueue, exportLinks, linkCount, onProgress, queueStats, peek } from './images.js';
import { enhance, refresh as refreshSel, close as closeSel } from './select.js';
import { initFit, scheduleFit } from './fit.js';
import { sfx } from './sound.js';
import * as tts from './tts.js';
import * as sp from './speech.js';
import { loadMeta, getDay, getCase, loadLexicon } from './curriculum.js';

const S = { pane: 0, settings: { ...store.DEFAULTS }, progress: { day: 1, completed: {}, words: 0, started: today() }, cards: {}, saved: {}, meta: null, day: 1, cases: [], steps: [], si: 0, done: 0, cur: {}, heard: null, rec: null, speakingNow: false, say: '', chosen: {}, spoke: 0, stats: {}, notes: {}, log: [], said: {} };
const stat = (c) => (S.stats[c.id] ||= { mistakes: 0, hint: false, spoke: 0 });
const A = {}; /* click actions */
const ICON = {
  listen: '<svg width="28" height="24" viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h5l8-6v20l-8-6H3z"/><path d="M20 8c2 3 2 7 0 10M24 5c4 5 4 11 0 16"/></svg>',
  mic: '<svg width="26" height="30" viewBox="0 0 30 34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="2" width="10" height="18" rx="5"/><path d="M4 16c0 7 5 11 11 11s11-4 11-11M15 27v5"/></svg>',
  arrow: '<svg width="30" height="22" viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h25M19 3l9 9-9 9"/></svg>',
  tick: '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',
};
const HS = [5, 5, 5, 10, 16, 22, 38, 64, 30, 38, 18, 10, 18, 30, 52, 66, 24, 14, 30, 22, 32, 14, 8, 5, 5, 5, 5, 5];
const save = {
  settings: () => store.set('settings', S.settings), progress: () => store.set('progress', S.progress),
  cards: () => store.set('cards', S.cards), saved: () => store.set('saved', S.saved), notes: () => store.set('notes', S.notes), log: () => store.set('log', S.log),
};
const announce = (t) => { $('#live').textContent = ''; setTimeout(() => ($('#live').textContent = t), 30); };
const accentName = () => (S.settings.accent === 'UK' ? 'British English' : 'Indian English');
const curStep = () => S.steps[S.si];
const curCase = () => curStep()?.c || null;
const ttsOpts = (slow = 1) => ({ accent: S.settings.accent, rate: S.settings.rate * slow, voice: S.settings.voice, engine: S.settings.engine, nvoice: S.settings.nvoice });
const trioOf = (c) => LEVELS.map(([k]) => c.words[k].w);
const cloze = (c, w) => esc(c.frame).replace('___', `<mark>${esc(w)}</mark>`);

/* ---------- boot ---------- */
async function boot() {
  const [st, pr, cd, sv, nt, lg] = await Promise.all([store.get('settings', {}), store.get('progress', null), store.get('cards', {}), store.get('saved', {}), store.get('notes', {}), store.get('log', [])]);
  S.notes = nt || {}; S.log = Array.isArray(lg) ? lg : [];
  S.settings = { ...store.DEFAULTS, ...st }; sfx.config({ on: S.settings.sound, vol: S.settings.vol }); if (pr) S.progress = { ...S.progress, ...pr }; S.cards = cd || {}; S.saved = sv || {};
  try {
    const old=JSON.parse(localStorage.diction2||'null');
    if(old && !await store.get('importedV4',false)){
      for(const [n,entry] of Object.entries(old.journal||{})){
        const id='original-'+n,c=await getCase(id);if(!c)continue;
        S.cards[id]??={title:c.title,trio:trioOf(c),chosen:LEVELS[entry.word][0],seen:1,due:new Date(entry.due*86400000).toISOString().slice(0,10),interval:2**entry.level};
        if(entry.example)S.notes[id]??=entry.example;
      }
      if(!pr){S.progress.words=Object.keys(S.cards).length*3;S.settings.accent=old.lang==='GB'?'UK':'IN';S.settings.sound=!old.quiet;S.settings.rate=old.speed}
      await Promise.all([save.cards(),save.notes(),save.progress(),save.settings()]);await store.set('importedV4',true)
    }
  }catch{}
  sp.speaking(on => {
    S.speakingNow = on;
    if (!on) resetReply();
    $('[data-act=listen]')?.classList.toggle('on', on);
  });
  await Promise.all([sp.initCaps(), initCore()]);
  { const s = $('#accentSel'); s.value = S.settings.accent; enhance(document.querySelector('.top')); document.documentElement.lang = S.settings.accent === 'UK' ? 'en-GB' : 'en-IN'; document.documentElement.classList.toggle('khints', !!S.settings.hints); }
  try { S.meta = await loadMeta(); } catch (e) { S.meta = null; }
  try { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  S.day = Math.min(S.progress.day, S.meta?.days || 1);
  sp.onWhisper(statusRefresh); tts.onTts(statusRefresh); onProgress(() => { const el = $('#pstat'); if (el) el.textContent = picText(); });
  initFit(); route(); remind();
}

/* ---------- panes ---------- */
function setPanes(caseHtml, wordsHtml) {
  S.pane++;
  $('#paneCase').innerHTML = caseHtml; $('#paneWords').innerHTML = wordsHtml;
  $$('#paneCase>*,#paneWords>*').forEach((el, i) => { el.classList.add('enter'); el.style.animationDelay = i * 40 + 'ms'; });
  const mic=$('#paneCase .microw'),fb=$('#fb')
  if(mic&&fb){
   fb.before(mic)
   if($('#miclabel'))$('#miclabel').textContent='Speak now'
   $('#heard').setAttribute('role','status')
   if(curStep()?.t==='say'){
     const go=$('#go');go.disabled=false;go.dataset.act=$('#mic').dataset.act
     $('span',go).textContent=go.dataset.act==='typed'?'Type your reply':'Say it aloud first'
   }
  }else mic?.remove()
  renderProgress(); renderSave(); scheduleFit(true);
}
function renderProgress() {
  $('#progress').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < S.done ? 'done' : i === S.done && S.steps.length ? 'now' : ''}"></i>`).join('');
  $('#progress').setAttribute('aria-label', `${S.done} of 5 cases complete today`);
}
function popSquare() { renderProgress(); const q = $$('#progress i.done').pop(); q && q.classList.add('pop'); sfx.play('step'); }
function renderSave() { const c = routeName() === 'practice' ? curCase() : null; const b = $('#saveBtn'); b.hidden = !c; b.setAttribute('aria-pressed', c && S.saved[c.id] ? 'true' : 'false'); }
function sing() { const a = $('#app'); a.classList.remove('sing'); void a.offsetWidth; a.classList.add('sing'); setTimeout(() => a.classList.remove('sing'), 1400); }
const HOME_PIC = { id: 'home', imageQuery: 'morning sunlight window desk', title: 'Good morning' }, DONE_PIC = { id: 'done', imageQuery: 'quiet garden bench morning', title: 'A garden bench' };
function fig(c) {
  return `<div class="fig" id="fig"><div class="ph"><span>Finding a picture…</span></div><img alt="Photograph for: ${esc(c.title)}" referrerpolicy="no-referrer"><div class="credit"></div></div>`;
}
async function photo(c) {
  const my = S.pane;
  const fallback=$('#fig img');if(fallback){fallback.src=c.id==='home'?'14.jpg':'1.jpg';fallback.classList.add('in');$('.ph').hidden=true}
  const r = await findImage(c); const el = $('#fig');
  if (!el || my !== S.pane) return;
  if(!r&&fallback)return; if (!r) { const sp_ = $('.ph span', el); sp_.innerHTML = 'No picture could be fetched right now. <button class="link" data-act="retrypic">Try again</button>'; $('.ph', el).style.animation = 'none'; return; }
  const img = $('img', el); img.onload = () => { img.classList.add('in'); $('.ph', el).hidden = true; const cr = $('.credit', el); cr.innerHTML = r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.credit)}</a>` : esc(r.credit); cr.classList.add('in'); };
  img.src = r.src;
}
A.retrypic = () => { const c = (routeName() !== 'practice' && S.heroCase) || curCase() || (S.steps.length ? null : HOME_PIC); const el = $('#fig'); if (!el) return; $('.ph', el).style.animation = ''; $('.ph span', el).textContent = 'Finding a picture…'; findImage(c || HOME_PIC, { force: true }).then(() => photo(c || HOME_PIC)); };
function micRow(label) {
  const mode = sp.listenMode(S.settings.recog);
  const bars = HS.map((h) => `<i style="height:${(h / 16).toFixed(3)}rem"></i>`).join('');
  if (mode === 'typed') return `<div class="microw"><button class="mic" data-act="typed" id="mic">${ICON.mic}<span>Type your answer</span></button></div>`;
  return `<div class="microw"><button class="mic" data-act="mic" id="mic" aria-pressed="false">${ICON.mic}<span id="miclabel">${label || 'Practise aloud'}</span></button><div class="wave idle" id="wave" aria-hidden="true">${bars}</div></div>`;
}
function casePane(st, { kicker, title, body, mic, listenText, showFig = true }) {
  const c = st.c; S.say = listenText || `${c.situation} ${c.question}`;
  return `<div class="row"><div class="kicker">${kicker}</div><button class="pill" data-act="listen">${ICON.listen}<span>Listen</span></button></div>
<h1>${esc(title ?? c.title)}</h1>${showFig ? fig(c) : ''}${body ?? `<p class="sit">${esc(c.situation)}</p><p class="ask">${esc(c.question)}</p>`}${mic === false ? '' : micRow(mic)}`;
}
const kick = (n, t) => `<div class="kicker"><b>${n}</b>${t}</div>`;
const goBtn = (label, disabled = true, act = 'next') => `<button class="go" id="go" data-act="${act}" ${disabled ? 'disabled' : ''}><span>${label}</span>${ICON.arrow}</button>`;
function enableGo(label) { const g = $('#go'); if (!g) return; if(g.dataset.act==='mic'||g.dataset.act==='typed')g.dataset.act='next'; g.disabled = false; if (label) $('span', g).textContent = label; g.focus({ preventScroll: true }); }

/* ---------- home ---------- */
function home() {
  S.steps = []; S.si = 0; S.done = 0; const total = S.meta?.days || 0, d = S.day;
  const doneToday = Object.values(S.progress.completed).includes(today()) && d === S.progress.day;
  const due = Object.values(S.cards).filter((c) => c.due <= today()).length;
  const fakeC = HOME_PIC;
  if (!total) {
    setPanes(`<div class="kicker">DICTION</div><h1>Good morning</h1>${fig(fakeC)}<p class="sit">Fifteen quiet minutes, every day.</p>`,
      `${kick('!', 'ONE MOMENT')}<h2>The word packs are missing</h2><p class="sub">Open this folder through a web server (for example <i>python3 -m http.server</i>) so the day packs in <i>data/</i> can load.</p>`);
    photo(fakeC); return;
  }
  setPanes(`<div class="kicker">DAY ${d} OF ${total}</div><h1>A quiet fifteen minutes</h1>${fig(fakeC)}<p class="sit">Five situations, three words each, and a little speaking aloud. Your first few minutes are only for noticing what a word does.</p><p class="tip">Voice: ${esc(accentName())}. ${sp.listenMode(S.settings.recog) === 'typed' ? 'Typing replaces the microphone here.' : 'Your microphone is used only while you practise aloud.'}</p>`,
    `${kick('01', 'TODAY')}<h2>${doneToday ? 'Today is done' : 'Day ' + d}</h2>
<div class="sum"><div>Cases<small>5 situations</small></div><div>Word choice<small>then a spoken reply</small></div><div>Read aloud<small>with scoring</small></div><div>Thirty seconds<small>speaking freely</small></div><div>Revision<small>${due ? due + ' word set' + (due > 1 ? 's' : '') + ' due' : 'nothing due'}</small></div><div>Time<small>about 15 minutes</small></div></div>
<p class="note">${doneToday ? 'You have finished today. You can still practise ahead.' : 'Take your time. There is no clock except the one you set.'}</p>
${goBtn(doneToday ? 'Practise Day ' + d + ' anyway' : 'Begin', false, 'begin')}
<div class="row"><a class="link" href="#/journal">Journal</a><a class="link" href="#/settings">Settings</a></div>`);
  photo(fakeC); prefetchDay(S.day);
}
async function prefetchDay(d) { try { for (let i = 0; i < 3; i++) { const cs = await getDay(Math.min(d + i, S.meta?.days || d)); cs && prefetch(cs); } } catch (e) {} }
A.begin = async () => {
  const b = $('#go'); if (b) { b.disabled = true; $('span', b).textContent = 'Opening today…'; }
  try {
    S.cases = await getDay(S.day);
    if (!S.cases) throw new Error('no day');
    const due = Object.entries(S.cards).filter(([, c]) => c.due <= today()).sort((a, b) => a[1].due.localeCompare(b[1].due)).slice(0, S.day > 1 ? (S.settings.revs ?? 2) : 0);
    const revs = (await Promise.all(due.map(([id]) => getCase(id)))).filter(Boolean).filter((c) => !S.cases.some((x) => x.id === c.id));
    S.steps = []; S.done = 0; S.chosen = {}; S.spoke = 0; S.stats = {}; S.said = {}; S.t0 = Date.now();
    revs.forEach((c) => S.steps.push({ t: 'grid', c, rev: true }));
    S.cases.forEach((c, i) => { ['grid', 'reveal', 'say', 'transfer'].forEach((t) => S.steps.push({ t, c, n: i })); if (i === 2) S.steps.push({ t: 'para', c }); });
    S.steps.push({ t: 'read', c: S.cases[3] }, { t: 'talk', c: S.cases[1] }, { t: 'done' });
    prefetch(S.cases);
    show(0);
  } catch (e) { if (b) { b.disabled = false; $('span', b).textContent = 'Could not open the day. Try again'; } else toast('Could not open the day. Try again'); }
};

/* ---------- step runner ---------- */
function show(i) {
  sp.stopSpeaking(); if (S.rec) { S.rec.stop(); S.rec = null; }
  S.si = i; S.heard = null; const st = curStep(); S.cur = {};
  V[st.t](st);
  const c = curCase(); if (c && st.t !== 'done') { photo(c); const nx = S.steps.slice(i + 1).find((x) => x.c && x.c !== c); nx && prefetch([nx.c]); }
  window.scrollTo({ top: 0 });
  prepareReply();
}
A.next = () => show(S.si + 1);
const V = {};

/* 1 · word grid */
V.grid = (st) => {
  const c = st.c; const words = shuffle([...trioOf(c), ...c.distractors.map((d) => d.w)], seeded(c.id));
  S.cur = { picked: [], attempts: 0, mistakes: 0, hint: false, solved: false, words };
  const n = st.n != null ? st.n + 1 : 0;
  setPanes(casePane(st, { kicker: st.rev ? 'REVISIT · AN EARLIER CASE' : `CASE &nbsp; ${String(n).padStart(2, '0')} / 05`, mic: 'Practise aloud' }),
    `${kick(st.rev ? '↺' : '01', 'WORD CHOICE')}<h2>Find three words</h2><p class="sub">${esc(c.prompt)}</p>
<div class="grid" id="grid">${words.map((w, i) => `<button class="tile${w.length > 10 ? ' long' : ''}" data-act="tile" data-w="${esc(w)}" aria-pressed="false" aria-label="${esc(w)}, key ${i + 1}"><span>${esc(w)}</span><em class="kh" aria-hidden="true">${i + 1}</em>${ICON.tick}</button>`).join('')}</div>
<p class="note" id="gnote"></p>
<div class="levels" id="levels">${LEVELS.map(([, l]) => `<div><span>${l}</span><b class="ph">·</b></div>`).join('')}</div>
${goBtn('Pick three words that fit', true)}`);
};
A.tile = (b) => {
  const k = S.cur; if (k.solved) return;
  const w = b.dataset.w, i = k.picked.indexOf(w);
  if (i >= 0) { k.picked.splice(i, 1); sfx.play('untile'); } else if (k.picked.length < 3) { k.picked.push(w); sfx.play('tile', k.picked.length); } else return;
  $$('.tile').forEach((t) => t.setAttribute('aria-pressed', String(k.picked.includes(t.dataset.w))));
  $('#gnote').textContent = ''; $('#gnote').classList.remove('bad');
  if (k.picked.length === 3) evalGrid();
};
async function evalGrid() {
  const k = S.cur, c = curCase(), trio = trioOf(c);
  const right = k.picked.filter((w) => trio.includes(w));
  if (right.length === 3) return solveGrid(false);
  k.attempts++; k.mistakes++; stat(c).mistakes++; setTimeout(() => sfx.play(k.attempts >= 3 ? 'show' : 'no'), 120);
  const wrong = k.picked.filter((w) => !trio.includes(w));
  $$('.tile').forEach((t) => wrong.includes(t.dataset.w) && t.classList.add('shake'));
  const note = $('#gnote'); note.textContent = k.attempts >= 3 ? 'Here are the three. Notice how they differ.' : `${right.length} of 3 fit. Swap the others and try again.`; note.classList.add('bad'); announce(note.textContent);
  await sleep(550);
  if (k.attempts >= 3) { k.hint = true; stat(c).hint = true; k.picked = trio.slice(); return solveGrid(true); }
  k.picked = right; $$('.tile').forEach((t) => { t.classList.remove('shake'); t.setAttribute('aria-pressed', String(right.includes(t.dataset.w))); });
}
async function solveGrid(hinted) {
  const k = S.cur, c = curCase(); k.solved = true;
  $$('.tile').forEach((t) => { t.setAttribute('aria-pressed', String(k.picked.includes(t.dataset.w))); t.disabled = true; t.classList.remove('shake'); });
  const note = $('#gnote'); if (!hinted) { note.textContent = ''; note.classList.remove('bad'); sing(); sfx.play('ok'); }
  const lv = $$('#levels > div');
  for (let i = 0; i < 3; i++) { await sleep(reduced() ? 0 : 160); $('b', lv[i]).outerHTML = `<b class="fill">${esc(c.words[LEVELS[i][0]].w)}</b>`; }
  const st = curStep();
  if (st.rev) { enableGo('Continue'); finishCase(st, true); } else enableGo('Choose one to say');
  announce(`Everyday ${c.words.everyday.w}, common ${c.words.common.w}, less common ${c.words.rare.w}`);
}

/* 2 · reveal and choose one */
V.reveal = (st) => {
  const c = st.c; S.cur = { chosen: null };
  setPanes(casePane(st, { kicker: `CASE &nbsp; ${String(st.n + 1).padStart(2, '0')} / 05`, mic: 'Practise aloud' }),
    `${kick('02', 'THREE WAYS TO SAY IT')}<h2>Choose one to say</h2><p class="sub" style="font-style:italic">${esc(c.frame).replace('___', '<span style="border-bottom:2px solid var(--lav-d)">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>')}</p>
<div class="cards">${LEVELS.map(([k, l]) => { const x = c.words[k]; return `<button class="rcard" data-act="pick" data-k="${k}" aria-pressed="false"><span class="lv">${l}</span><span class="w">${esc(x.w)}</span><span class="chips meta"><span class="chip">${esc(x.formality)}</span></span><p>${esc(x.nuance)}</p><p class="ex">“${esc(x.example)}”</p></button>`; }).join('')}</div>
${goBtn('Choose a word', true)}`);
};
A.pick = (b) => {
  const c = curCase(), k = b.dataset.k; S.cur.chosen = k; S.chosen[c.id] = k;
  $$('.rcard').forEach((r) => r.setAttribute('aria-pressed', String(r === b)));
  sfx.play('pick'); enableGo('Say it aloud'); sp.speak(c.words[k].w, ttsOpts(1)); prepareReply();
};
const chosenWord = (c) => c.words[S.chosen[c.id] || 'common'].w;

function modelReply(c) {
  const w = chosenWord(c);
  return c.id==='agree-001'?c.modelReply.replace('agree with', w==='go along with'?w:w+' with'):c.modelReply;
}
function prepareReply() {
  const step = curStep();
  if (routeName() !== 'practice' || !step) return sp.warmSpeech('');
  if (step.t === 'read') return sp.warmSpeech(S.say, ttsOpts(.9));
  const next = S.steps.slice(S.si).find(x => x.t === 'say' || x.t === 'para');
  const text = next?.t === 'para' ? next.c.paraphrase.formal : next ? modelReply(next.c) : '';
  sp.warmSpeech(text, ttsOpts());
}

/* 3 · say it aloud */
V.say = (st) => {
  const c = st.c, w = chosenWord(c);
  setPanes(casePane(st, { kicker: `CASE &nbsp; ${String(st.n + 1).padStart(2, '0')} / 05`, mic: 'Practise aloud' }),
    `${kick('03', 'SAY IT ALOUD')}<p class="chosen-word">${esc(w)}</p><p class="sub">Answer the question aloud, using “${esc(w)}”.</p>
<aside class="usage-note"><strong>${esc(c.words[S.chosen[c.id] || 'common'].formality)}</strong><p>${esc(c.words[S.chosen[c.id] || 'common'].nuance)}</p></aside>
<div class="fb" id="fb"><h3>Your reply</h3><p class="heard" id="heard">${hint(`Start speaking, then select Stop. Your words will appear here.`)}</p><div id="fbx"></div></div>
<div class="row reply-actions say-actions"><button class="pill" data-act="model" data-say="${esc(modelReply(c))}" >${ICON.listen}<span>Hear a model reply</span></button><button class="link" data-act="skip">Skip speaking</button></div>
${goBtn('Say it first', true)}`);
};
const hint = (t) => `<span style="font-style:normal;color:var(--grey);font-size:1.25rem">${esc(t)}</span>`;
function metrics(h, words) {
  const toks = tokens(h.text), n = toks.length, wpm = h.ms > 1500 ? Math.round(n / (h.ms / 60000)) : 0, f = fillers(h.text);
  const used = words.filter((w) => usesWord(h.text, w));
  return { n, wpm, f, used };
}
const badges = (m, extra = []) => `<div class="badges">${extra.join('')}<span class="badge soft">${m.n} words</span>${m.wpm ? `<span class="badge soft">${m.wpm} wpm${m.wpm < 100 ? ' · a little slow' : m.wpm > 170 ? ' · a little fast' : ' · comfortable'}</span>` : ''}${m.f ? `<span class="badge warn">${m.f} filler${m.f > 1 ? 's' : ''}</span>` : ''}</div>`;
function playBack(h) { return h.url ? `<button class="link" data-act="play">▶ Hear yourself</button>` : ''; }
V.say.heard = (h) => {
  const c = curCase(), w = chosenWord(c), m = metrics(h, [w]), ok = m.used.length > 0;
  S.spoke++; stat(c).spoke++;
  if (h.text) S.said[c.id] = h.text;
  $('#heard').innerHTML = `“${esc(h.text || '…')}”`;
  $('#fbx').innerHTML = `${badges(m, [ok ? `<span class="badge">used “${esc(w)}”</span>` : `<span class="badge warn">“${esc(w)}” not heard</span>`])}<p class="tip">${ok ? 'Good. The word sat naturally inside a full sentence.' : 'Try once more and place the word inside your sentence.'}</p>${playBack(h)}`;
  enableGo('Another situation');
};
A.skip = () => { if(S.rec||S.busy)return; S.cur.skipped = true; enableGo(curStep().t==='say'?'Another situation':'Continue'); $('#heard').innerHTML = hint('Skipped. A spoken reply makes the word stay.'); };
let replyJob;
function resetReply() {
  if (!replyJob) return;
  const {button, label, timer} = replyJob;
  clearTimeout(timer);
  delete button.dataset.state;
  button.removeAttribute('aria-busy');
  button.removeAttribute('title');
  $('span',button).textContent = label;
  replyJob = null;
}
A.model = async button => {
  if (replyJob) return sp.stopSpeaking();
  const caption = $('span',button);
  const job = {button, label:caption.textContent};
  await sp.speak(button.dataset.say, {
    ...ttsOpts(), reply:true,
    onUnavailable() { job.failed = true; },
    onRequest() {
      replyJob = job;
      $('[data-act=listen]')?.classList.remove('on');
      button.dataset.state = 'waiting';
      button.setAttribute('aria-busy','true');
      button.title = 'Cancel playback';
      caption.textContent = 'Preparing reply…';
      announce('Preparing reply. Select again to cancel.');
      job.timer = setTimeout(() => {
        if (replyJob !== job) return;
        sp.stopSpeaking();
        toast('The voice took too long. Try again or choose a system voice in Settings.');
      }, 90000);
    },
    onStart() {
      if (job !== replyJob) return;
      clearTimeout(job.timer);
      button.dataset.state = 'playing';
      button.removeAttribute('aria-busy');
      button.title = caption.textContent = 'Stop reply';
    }
  });
  if (job.failed && button.isConnected) toast('No audio played. Check the voice in Settings.');
};

/* 4 · another situation */
V.transfer = (st) => {
  const c = st.c, k = S.chosen[c.id] || 'common', w = c.words[k].w;
  setPanes(casePane(st, { kicker: `CASE &nbsp; ${String(st.n + 1).padStart(2, '0')} / 05`, title: 'Another situation', showFig: false, mic: 'Practise aloud',
    body: `<p class="big-read">${esc(c.transferPrompts[k])}</p><p class="ask">Imagine that moment. What would you say, and why does “${esc(w)}” suit it?</p>`, listenText: `${c.transferPrompts[k]} Imagine that moment. What would you say?` }),
    `${kick('04', 'WHERE WOULD IT ARISE?')}<p class="chosen-word">${esc(w)}</p><p class="sub">Describe a new scene aloud and say your sentence in it.</p>
<div class="fb" id="fb"><h3>Your scene</h3><p class="heard" id="heard">${hint('Select Speak now and speak for about ten seconds.')}</p><div id="fbx"></div></div>
<div class="row"><span class="tip">Real situations make words stay.</span><button class="link" data-act="skip">Skip speaking</button></div>
${goBtn('Finish this case', true, 'endcase')}`);
};
V.transfer.heard = (h) => {
  const c = curCase(), w = c.words[S.chosen[c.id] || 'common'].w, m = metrics(h, [w]), ok = m.used.length > 0, long = m.n >= 8;
  S.spoke++; stat(c).spoke++;
  $('#heard').innerHTML = `“${esc(h.text || '…')}”`;
  $('#fbx').innerHTML = `${badges(m, [ok ? `<span class="badge">used “${esc(w)}”</span>` : `<span class="badge warn">“${esc(w)}” not heard</span>`])}<p class="tip">${ok && long ? 'A clear new scene, and the word fits it.' : !long ? 'Say a little more: set the scene, then the sentence.' : 'Work the word into your sentence once more.'}</p>${playBack(h)}`;
  enableGo('Finish this case');
};
A.endcase = () => { finishCase(curStep(), false); A.next(); };
function finishCase(st, isRev) {
  const c = st.c, k = stat(c); if (st.done) return; st.done = true; S.progress.activeDays??={};S.progress.activeDays[today()]=true;
  const q = Math.max(0, 5 - k.mistakes - (k.hint ? 2 : 0) - (isRev || k.spoke ? 0 : 1));
  const prev = S.cards[c.id]; const nx = schedule(prev, q);
  S.cards[c.id] = { ...nx, due: addDays(today(), nx.interval), seen: (prev?.seen || 0) + 1, title: c.title, idea: c.idea, trio: trioOf(c), chosen: S.chosen[c.id] || null, last: today(), said: S.said[c.id] || prev?.said || '' };
  if (!prev) S.progress.words += 3;
  if (!isRev) { S.done++; popSquare(); }
  save.cards(); save.progress();
}

/* 5 · paraphrase */
V.para = (st) => {
  const c = st.c, trio = trioOf(c).join(' · ');
  setPanes(casePane(st, { kicker: 'SAY IT BETTER', title: 'Same idea, finer words', mic: 'Practise aloud',
    body: `<p class="big-read">“${esc(c.paraphrase.plain)}”</p><p class="ask">Say this again more precisely. Try one of: ${esc(trio)}.</p>`, listenText: `${c.paraphrase.plain}. Say this again more precisely.` }),
    `${kick('05', 'PARAPHRASE')}<h2>Say it with polish</h2><p class="sub">Keep the meaning, change the register.</p>
<div class="fb" id="fb"><h3>Your version</h3><p class="heard" id="heard">${hint('Select Speak now, say your version, then press it again.')}</p><div id="fbx"></div></div>
<div class="row reply-actions"><button class="link" data-act="skip">Skip speaking</button><button class="pill" data-act="model" data-say="${esc(c.paraphrase.formal)}">${ICON.listen}<span>Hear a model version</span></button></div>
${goBtn('Continue', true)}`);
};
V.para.heard = (h) => {
  const c = curCase(), m = metrics(h, trioOf(c)); S.spoke++;
  const a = align(tokens(c.paraphrase.formal), tokens(h.text)), cover = Math.round((a.ops.filter((o) => o === 0).length / Math.max(1, a.ref.length)) * 100);
  $('#heard').innerHTML = `“${esc(h.text || '…')}”`;
  $('#fbx').innerHTML = `${badges(m, [m.used.length ? `<span class="badge">used “${esc(m.used[0])}”</span>` : '<span class="badge warn">no target word heard</span>', `<span class="badge soft">${cover}% close to the model</span>`])}<p class="heard" style="font-size:1.35rem;color:var(--grey)">Model: ${esc(c.paraphrase.formal)}</p>${playBack(h)}`;
  enableGo('Continue');
};

/* 6 · read aloud, scored with core.wasm */
V.read = (st) => {
  const c = st.c, keys = new Set(trioOf(c).map((w) => w.split(' ')[0].toLowerCase().replace(/(e|y)$/, '')));
  const html = c.readAloud.split(/\s+/).map((w) => { const t = tokens(w)[0] || ''; return keys.has(t.replace(/(e|y|ed|s|d)$/, '')) || keys.has(t) ? `<mark>${esc(w)}</mark>` : esc(w); }).join(' ');
  S.cur = { passage: c.readAloud };
  setPanes(casePane(st, { kicker: 'READ ALOUD', title: 'Read it naturally', mic: 'Practise aloud', body: `<p class="big-read">${html}</p><p class="tip">${esc(c.delivery)}</p>`, listenText: c.readAloud }),
    `${kick('06', 'DELIVERY')}<h2>Read it aloud</h2><p class="sub">A steady pace, short pauses at commas.</p>
<div class="fb" id="fb"><h3>Your reading</h3><p class="heard" id="heard">${hint('Select Speak now, read the passage, then press it again.')}</p><div id="fbx"></div></div>
<div class="row"><span class="tip">Scored by a small WebAssembly core${coreMode() === 'wasm' ? '' : ' (JS fallback)'}</span><button class="link" data-act="skip">Skip speaking</button></div>
${goBtn('Continue', true)}`);
};
V.read.heard = (h) => {
  const c = curCase(), ref = tokens(S.cur.passage), hyp = tokens(h.text), a = align(ref, hyp); S.spoke++;
  const ok = a.ops.filter((o) => o === 0).length, acc = Math.round((ok / Math.max(1, ref.length)) * 100), wpm = h.ms > 1500 ? Math.round(hyp.length / (h.ms / 60000)) : 0;
  let ri = 0; const st = []; for (const o of a.ops) { if (o === 3) continue; st[ri++] = o; }
  let ti = 0; const marked = S.cur.passage.split(/\s+/).map((w) => { const n = tokens(w).length; if (!n) return esc(w); const o = st.slice(ti, ti + n); ti += n; const cls = o.every((x) => x === 0) ? 'ok' : o.includes(1) ? 'sub' : 'miss'; return `<span class="tok ${cls}">${esc(w)}</span>`; }).join(' ');
  const extra = a.ops.filter((o) => o === 3).length;
  $('#heard').innerHTML = marked;
  $('#fbx').innerHTML = `<div class="badges"><span class="badge">${acc}% of words matched</span>${wpm ? `<span class="badge soft">${wpm} wpm${wpm < 100 ? ' · slow' : wpm > 170 ? ' · fast' : ' · comfortable'}</span>` : ''}${extra ? `<span class="badge soft">${extra} extra word${extra > 1 ? 's' : ''}</span>` : ''}</div><p class="tip">Lilac marks words that were missed; rose marks words that sounded different.${acc >= 90 ? ' A clean reading.' : ' Read the lilac words slowly once, then go again.'}</p>${playBack(h)}`;
  enableGo('Continue');
};

/* 7 · thirty seconds */
V.talk = (st) => {
  const words = S.cases.map((c) => chosenWord(c)).filter(Boolean); S.cur = { words: shuffle(words, seeded(S.day)).slice(0, 3), left: 30 };
  const c = st.c;
  setPanes(casePane(st, { kicker: 'THIRTY SECONDS', title: 'Tell it in your own words', mic: 'Begin speaking', body: `<p class="sit">Speak for half a minute about “${esc(c.title)}”: what happened, what you said, and what you would say another time.</p><p class="ask">Try to use: ${S.cur.words.map(esc).join(' · ')}.</p>`, listenText: `Speak for half a minute about ${c.title}. Try to use ${S.cur.words.join(', ')}.` }),
    `${kick('07', 'SPONTANEOUS SPEAKING')}<h2>Thirty seconds</h2>
<div class="timer"><svg viewBox="0 0 150 150" role="img" aria-label="Timer"><circle cx="75" cy="75" r="66" fill="none" stroke="#E4DFD3" stroke-width="5"/><circle class="t" id="ring" cx="75" cy="75" r="66" stroke-dasharray="415" stroke-dashoffset="0"/><text id="secs" x="75" y="88" text-anchor="middle">30</text></svg></div>
<div class="words-list" id="wl">${S.cur.words.map((w) => `<span data-w="${esc(w)}">${esc(w)}</span>`).join('')}</div>
<div class="fb" id="fb"><h3>What you said</h3><p class="heard" id="heard">${hint('The timer starts when you begin. Press the button again to stop early.')}</p><div id="fbx"></div></div>
${goBtn('Finish', true)}`);
};
function startTimer() {
  clearInterval(S.timer); let left = 30; $('#secs').textContent = left; $('#ring').style.strokeDashoffset = 0;
  S.timer = setInterval(() => { left--; if (left > 0 && left <= 3) sfx.play('tick'); if ($('#secs')) { $('#secs').textContent = Math.max(0, left); $('#ring').style.strokeDashoffset = String(415 * (1 - left / 30)); } if (left <= 0) { clearInterval(S.timer); if (S.rec) stopRec(); } }, 1000);
}
V.talk.heard = (h) => {
  clearInterval(S.timer); const m = metrics(h, S.cur.words); S.spoke++;
  $$('#wl span').forEach((s) => s.classList.toggle('used', usesWord(h.text, s.dataset.w)));
  $('#heard').innerHTML = `“${esc(h.text || '…')}”`;
  $('#fbx').innerHTML = `${badges(m, [`<span class="badge">${m.used.length} of ${S.cur.words.length} words used</span>`])}<p class="tip">${m.n < 40 ? 'Try to fill the full half minute; one more detail usually does it.' : 'A good length. Notice where you paused.'}</p>${playBack(h)}`;
  enableGo('Finish');
};

/* 8 · done */
V.done = () => {
  const d = S.day; const doneNow = S.progress.completed[d] !== today();
  const ahead = Object.values(S.progress.completed).includes(today()) && S.progress.completed[d] !== today();
  S.progress.completed[d] = today(); if (S.progress.day <= d) S.progress.day = d + 1; save.progress();
  if (doneNow) { S.log.push({ date: today(), day: d, words: S.cases.map((c) => chosenWord(c)), spoke: S.spoke, mistakes: Object.values(S.stats).reduce((a, x) => a + (x.mistakes || 0), 0), minutes: S.t0 ? Math.max(1, Math.round((Date.now() - S.t0) / 60000)) : 0, ahead }); S.log = S.log.slice(-400); save.log(); }
  const due = Object.values(S.cards).filter((c) => c.due <= addDays(today(), 1)).length;
  S.done = 5; renderProgress();
  const rows = S.cases.map((c) => { const k = S.chosen[c.id] || 'common'; return `<div><span>${LEVELS.map(([l]) => l === k ? `<b style="font-weight:500">${esc(c.words[l].w)}</b>` : `<span style="color:var(--grey)">${esc(c.words[l].w)}</span>`).join(' · ')}</span><small>${esc(c.title)}</small></div>`; }).join('');
  setPanes(`<div class="kicker">DAY ${d} COMPLETE</div><h1>That is today’s practice</h1>${fig(DONE_PIC)}<p class="sit">Your words are kept for revision. A few will return in the coming days, so they settle in.</p>`,
    `${kick('✓', 'TODAY’S WORDS')}<h2>Well said</h2><div class="sum" style="grid-template-columns:1fr">${rows}</div>
<div class="sum"><div>Spoken replies<small>${S.spoke}</small></div><div>Words met so far<small>${S.progress.words}</small></div><div>Revision tomorrow<small>${due}</small></div><div>Next<small>Day ${Math.min(S.progress.day, S.meta.days)}</small></div></div>
${goBtn('Finish', false, 'finish')}<button class="link" data-act="ahead">Practise the next day now</button>`);
  S.say = ''; sing(); setTimeout(() => sfx.play('done'), 250); photo(DONE_PIC); prefetchDay(Math.min(S.progress.day, S.meta.days));
};
A.finish = () => { S.day = Math.min(S.progress.day, S.meta.days); S.steps = []; go(''); };
A.ahead = () => { S.day = Math.min(S.progress.day, S.meta.days); S.steps = []; home(); };

/* ---------- listening ---------- */
A.mic = async () => {
  if(S.busy)return
  if(S.settings.recog==='typed'){A.typed();$('#typed')?.focus();return}
  if (S.rec) return stopRec();
  S.busy=true;$('#heard').textContent='Opening microphone…';$('#fbx').replaceChildren()
  const pane=S.pane
  const b = $('#mic'); sp.stopSpeaking();
  try {
    const ring = new Array(HS.length).fill(0); S.levels = ring;
    const capture = await sp.startListening({ setting: S.settings.recog, accent: S.settings.accent, onLevel: (v) => { ring.shift(); ring.push(v); drawWave(ring); }, onText: (t) => { const el = $('#heard'); if (el && S.rec) el.textContent = '“' + t + '”'; } });
    if(pane!==S.pane){capture.stop();return}
    S.rec=capture
    $('#heard').textContent='Listening…'
    if(curStep().t==='say'){$('#go').dataset.act='mic';$('#go span').textContent='Stop and check'}
    else $('#go').disabled=true
    b.classList.add('rec'); b.setAttribute('aria-pressed', 'true'); $('#miclabel').textContent = 'Stop recording'; $('#wave').classList.remove('idle');
    if (curStep().t === 'talk') startTimer();
    if (!S.rec.mode || S.rec.mode === 'dictation') $('#wave')?.classList.remove('idle');
    if (S.rec.mode === 'dictation' || S.rec.mode === 'browser') idleWave();
  } catch (e) {
    S.rec=null;if(pane!==S.pane)return
    $('#heard').textContent=e.name==='NotAllowedError'?'Microphone access is blocked. Allow it in the browser’s site settings and retry.':'No available microphone. Check your input device or type instead.'
    A.typed()
  }finally{S.busy=false}
}
function idleWave() { /* no level data: gentle breathing */ let t = 0; clearInterval(S.breath); S.breath = setInterval(() => { if (!S.rec) return clearInterval(S.breath); t++; $$('#wave i').forEach((e, i) => (e.style.height = (5 + Math.abs(Math.sin((t + i) / 3)) * 30 * Math.abs(Math.sin(i / 4))) / 16 + 'rem')); }, 120); }
function drawWave(r) {
  $('#mic')?.style.setProperty('--mic-level',Math.min(1,r.at(-1)*10).toFixed(2));
  $$('#wave i').forEach((e, i) => (e.style.height = Math.min(66, 5 + r[i] * 420) / 16 + 'rem')); }
async function stopRec() {
  const b = $('#mic'); clearInterval(S.timer); clearInterval(S.breath); sfx.play('micOff');
  b.classList.remove('rec'); b.style.removeProperty('--mic-level'); b.setAttribute('aria-pressed', 'false'); $('#miclabel').textContent = 'Working it out…'; $('#wave')?.classList.add('idle');
  const pane=S.pane,r=S.rec;S.rec=null;S.busy=true
  const go=$('#go');go.disabled=true
  $('#heard').textContent='Checking your recording…'
  let h
  try{h=await r.stop()}catch{h={text:'',issue:'Recording failed. Check your input device and try again.'}}finally{S.busy=false}
  if(pane!==S.pane)return
  if(curStep().t==='say')go.disabled=false
  $('#miclabel').textContent='Try again'
  if(curStep().t==='say')$('#go span').textContent='Say it again'
  if(!h.text?.trim()){
    S.heard=h
    $('#heard').textContent=h.issue||'I couldn’t make out the words. Try a complete sentence in a quieter place.'
    $('#fbx').innerHTML=playBack(h)+' <button class="link" data-act="typed">Type instead</button>'
    return
  }
  gotHeard(h)
}
function gotHeard(h) { S.heard = h; if (h.timing) S.lastAsr = h.timing; sfx.play('heard'); const st = curStep(); (V[st.t].heard || (() => {}))(h); }
A.typed = () => {
  const fb = $('#fb'); if (!fb || $('#typed')) return;
  fb.insertAdjacentHTML('beforeend', '<textarea id="typed" aria-label="Type your answer" placeholder="Type your reply here"></textarea><div class="btnrow"><button class="pill" data-act="usetyped">Use this answer</button></div>');
  $('#typed').focus();
};
A.usetyped = () => { const t = $('#typed').value.trim(); if (!t) return; $('#typed').closest('.fb').querySelectorAll('#typed, .btnrow').forEach((e) => e.remove()); gotHeard({ text: t, ms: 0, url: '' }); };
A.play = () => { if (S.heard?.url) { const a = new Audio(S.heard.url); a.play().catch(() => {}); } };
A.listen = () => { if (S.speakingNow && !replyJob) return sp.stopSpeaking(); sfx.play('listen'); S.say && sp.speak(S.say, ttsOpts(curStep()?.t === 'read' ? 0.9 : 1)); };

/* ---------- small sheets (confirmations, shortcuts) ---------- */
const sheet = $('#sheet');
function openSheet(html) { sheet.innerHTML = `<div class="in">${html}</div>`; if (!sheet.open) sheet.showModal(); enhance(sheet); }
A.close = () => sheet.close();
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
A.keys = () => openSheet(`<div class="keyboard-head"><h2>Keyboard</h2>
<button class="icon-btn" type="button" data-act="close" aria-label="Close keyboard shortcuts" title="Close" autofocus><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><div class="sum" style="grid-template-columns:1fr">
<div>Pick a word in the grid<small>1 – 9</small></div><div>Choose one of three<small>1 – 3</small></div><div>Continue<small>Enter</small></div><div>Practise aloud, start or stop<small>M</small></div><div>Listen to the case<small>L</small></div><div>Stop speaking, close menus<small>Esc</small></div><div>Open the journal<small>J</small></div><div>This list<small>?</small></div></div>`);

/* ---------- pages and routing ---------- */
const page = $('#page');
const routeName = () => (location.hash.replace(/^#\/?/, '').split(/[?/]/)[0] || '').toLowerCase();
const go = (r) => { if (routeName() === r) route(); else location.hash = '#/' + r; };
function setMode(name) {
  const paged = name !== 'practice';
  document.documentElement.classList.toggle('paged', paged);
  document.documentElement.dataset.view = name || 'landing';
  $('.panes').hidden = paged; page.hidden = !paged;
  $$('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === name ? 'page' : 'false'));
  renderSave(); scheduleFit(true);
}
let leaveGames;
function route() {
  leaveGames?.();leaveGames=null;
  document.querySelector('.dg-remind')?.close();
  cancelSample();
  const r = routeName(); closeSel();
  if (S.rec && r !== 'practice') { S.rec.stop(); S.rec = null; }
  if (r !== 'practice') { sp.stopSpeaking(); sp.warmSpeech(''); clearInterval(S.timer); }
  if (r === 'practice') { setMode('practice'); if (S.steps.length && curStep() && curStep().t !== 'done') show(S.si); else { home(); if (S.autoBegin) { S.autoBegin = false; A.begin(); } } return; }
  if(r==='games'){
    setMode('games');const token=++S.pane;
    pageIn('<div class="wrap">Opening the daily edition…</div>');
    import('./games.js').then(({mount})=>{
      if(S.pane===token)leaveGames=mount(page,S.settings);
    }).catch(err=>{console.error(err);if(S.pane===token)pageIn('<div class="wrap">The games could not load. Please refresh when connected.</div>')});
    return;
  }
  setMode(r === 'journal' || r === 'settings' ? r : 'landing');
  S.pane++;
  (r === 'journal' ? journalPage : r === 'settings' ? settingsPage : landing)();
  window.scrollTo({ top: 0 }); page.focus?.({ preventScroll: true });
}
window.addEventListener('hashchange', route);
const pageIn = (html) => { page.innerHTML = html; enhance(page); $$('.reveal', page).forEach((el, i) => { el.style.animationDelay = Math.min(i, 8) * 60 + 'ms'; }); };

/* streak: consecutive days, ending today or yesterday, with a finished day */
function streak() {
  const days = new Set([...Object.values(S.progress.completed), ...S.log.map((l) => l.date)]);
  let n = 0, d = today(); if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
const dueCount = () => Object.values(S.cards).filter((c) => c.due <= today()).length;
const learnt = () => Object.values(S.cards).filter((c) => (c.interval || 0) >= 21).length;
function weekDots() {
  const days = new Set([...Object.values(S.progress.completed), ...S.log.map((l) => l.date)]); const out = [];
  for (let i = 6; i >= 0; i--) { const d = addDays(today(), -i), dt = new Date(d + 'T12:00:00'); out.push(`<li class="${days.has(d) ? 'on' : S.progress.activeDays?.[d]?'partial':''}${i === 0 ? ' today' : ''}" title="${dt.toDateString()} · ${days.has(d)?'Complete':S.progress.activeDays?.[d]?'In progress':'No cases yet'}"><i></i><span>${dt.toLocaleDateString('en-GB', { weekday: 'narrow' })}</span></li>`); }
  return `<ol class="week" aria-label="This week">${out.join('')}</ol>`;
}

/* ---- landing ---- */
async function landing() {
  const total = S.meta?.days || 0, d = S.day, doneToday = Object.values(S.progress.completed).includes(today()) && d === S.progress.day;
  const due = dueCount(), st = streak();
  pageIn(`<div class="wrap">
<section class="hero">
  <div class="hero-copy">
    <h1 class="display reveal">The right word.<br><em>Said with ease.</em></h1>
    <p class="lead reveal">Read a real situation. Find the three words that fit, from everyday to rare. Then say what you mean, aloud, and hear how it sounded.</p>
    <div class="cta reveal"><a class="btn-ghost" href="#/games">Daily challenge</a><button class="btn-pri" data-act="start">${doneToday ? 'Practise ahead' : d > 1 ? 'Continue · Day ' + d : 'Begin Day 1'}</button></div>
    <ul class="stats reveal"><li><b>${st}</b><span>day streak</span></li><li><b>${S.progress.words}</b><span>words met</span></li><li><b>${due}</b><span>due for revision</span></li><li><b>${total ? d : '–'}<small>/${total || '–'}</small></b><span>days</span></li></ul>
  </div>
  <a class="hero-card reveal" href="#/practice" data-act="start" id="heroCard" aria-label="Start today's practice">
    <div class="fig" id="fig"><div class="ph"><span>Finding a picture…</span></div><img src="1.jpg" class="in" fetchpriority="high" alt="" referrerpolicy="no-referrer"><div class="credit"></div></div>
    <div class="hc-body"><div class="kicker">Today · case 01</div><h2 id="hcTitle">${total ? '…' : 'Open through a web server'}</h2><p id="hcAsk">${total ? '' : 'Run python3 serve.py in the app folder so the day packs can load.'}</p></div>
  </a>
</section>
<section class="band reveal">
  <div class="wod" id="wod"><div class="kicker">Word of the day</div><p class="tip">Loading…</p></div>
  <div class="week-card"><div class="kicker">Your week</div>${weekDots()}<div class="legend">Green · complete &nbsp; Gold · started &nbsp; Lilac · today</div><p class="tip">${st ? `${st} day${st > 1 ? 's' : ''} in a row. Keep the thread going.` : 'Finish today’s five cases to start a streak.'}</p><p class="tip">${learnt()} word sets learnt for good · ${Object.keys(S.cards).length} cases met</p></div>
</section>
<section class="how">
  <h2 class="h-sec reveal">How fifteen minutes goes</h2>
  <ol class="steps4">
    <li class="reveal"><b>01</b><h3>Notice</h3><p>A situation from work or home, with a photograph. Find the three words that fit among nine.</p></li>
    <li class="reveal"><b>02</b><h3>Choose</h3><p>See the everyday, common and less common word side by side, with nuance and an example.</p></li>
    <li class="reveal"><b>03</b><h3>Say it</h3><p>Answer aloud. Check your transcript for the word, pace and fillers.</p></li>
    <li class="reveal"><b>04</b><h3>Keep it</h3><p>Words return on a spaced schedule and live in your journal with your own sentences.</p></li>
  </ol>
</section>
<section class="feats">
  <div class="reveal"><h3>Indian and British English</h3><p>Choose British or Indian English for speaking practice. No slang, no buzzwords.</p></div>
  <div class="reveal"><h3>A voice on your device</h3><p>Listen to regional readings and practise with a local speech recogniser.</p></div>
  <div class="reveal"><h3>${total || 171} days of practice</h3><p>${S.meta?.cases || 855} situations across agreement, candour, clarity, praise, time and more.</p></div>
  <div class="reveal"><h3>Private by design</h3><p>Your journal is stored locally. Choose on-device recognition to keep speech on your device.</p></div>
</section>
<footer class="foot"><span>Diction</span><span>Photography from Unsplash, Wikimedia Commons and Openverse.</span><button class="link" data-act="keys">Keyboard shortcuts</button></footer>
</div>`);
  if (!total) return;
  const my = S.pane;
  try {
    const cs = await getDay(d); if (my !== S.pane || !cs) return; const c = cs[0]; S.heroCase = c;
    $('#hcTitle').textContent = c.title; $('#hcAsk').textContent = c.question;
    photo(c);
    const w = c.words.rare, wod = $('#wod');
    wod.innerHTML = `<div class="kicker">Word of the day</div><div class="wod-w"><span>${esc(w.w)}</span><button class="pill sm" data-act="sayw" data-w="${esc(w.w)}" aria-label="Hear ${esc(w.w)}">${ICON.listen}</button></div><p class="wod-meta">${esc(w.pos || '')}${w.formality ? ' · ' + esc(w.formality) : ''}</p><p>${esc(w.nuance)}</p><p class="ex">“${esc(w.example)}”</p>`;
    prefetchDay(d);
  } catch (e) {}
}
A.start = (b, e) => { e && e.preventDefault(); if (routeName() !== 'practice') { S.autoBegin = true; go('practice'); } else A.begin(); };
A.sayw = (b) => sp.speak(b.dataset.w, ttsOpts(0.9));

/* ---- journal ---- */
const J = { tab: 'words', q: '', f: 'all', sort: 'recent' };
const relDay = (iso) => { if (!iso) return ''; const n = Math.round((new Date(iso + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5); return n < 0 ? `${-n} day${n < -1 ? 's' : ''} overdue` : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : n > 120 ? 'well learnt' : `due in ${n} days`; };
const fmtDate = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
async function journalPage() {
  const my = S.pane;
  pageIn(`<div class="wrap narrow-top">
<div class="page-head reveal"><div><div class="kicker">Your words</div><h1 class="ptitle">Vocabulary journal</h1></div><div class="head-actions"><button class="btn-ghost sm" data-act="jcsv">Export CSV</button><button class="btn-pri sm" data-act="start">Practise today</button></div></div>
<div class="tabs reveal" role="tablist"><button role="tab" data-act="jtab" data-t="words" aria-selected="${J.tab === 'words'}">Words</button><button role="tab" data-act="jtab" data-t="log" aria-selected="${J.tab === 'log'}">Practice log</button></div>
<div id="jbody"><p class="tip">Opening your journal…</p></div></div>`);
  const ids = [...new Set([...Object.keys(S.cards), ...Object.keys(S.saved)])];
  const cases = await Promise.all(ids.map((id) => getCase(id).catch(() => null)));
  if (my !== S.pane) return;
  S.jcases = Object.fromEntries(ids.map((id, i) => [id, cases[i]]));
  J.tab === 'log' ? jLog() : jWords();
}
function jEntries() {
  return Object.keys(S.jcases || {}).map((id) => {
    const c = S.jcases[id], card = S.cards[id] || {}, sv = S.saved[id];
    const k = card.chosen || 'common', w = c ? c.words[k] : null;
    return { id, c, card, saved: !!sv, k, word: w?.w || (card.trio || sv?.trio || [])[1] || '', w, title: c?.title || card.title || sv?.title || '', last: card.last || '', due: card.due || '' };
  }).filter((e) => e.word);
}
function jWords() {
  const all = jEntries(), body = $('#jbody'); if (!body) return;
  if (!all.length) { body.innerHTML = `<div class="empty reveal"><svg viewBox="0 0 34 38" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h20v30l-10-8-10 8z"/></svg><h2>Your first word awaits</h2><p>Finish a case and its words, meanings and your own spoken sentence are kept here.</p><button class="btn-ghost" data-act="start">Begin a case</button></div>`; return; }
  body.innerHTML = `<div class="filters reveal"><label class="search"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/></svg><input type="search" id="jq" placeholder="Search words, cases or examples" value="${esc(J.q)}" aria-label="Search the journal"></label>
<select id="jf" aria-label="Show"><option value="all">All entries</option><option value="saved">Saved</option><option value="due">Due for revision</option><option value="learnt">Learnt</option><option value="noted">With my notes</option></select>
<select id="js" aria-label="Sort by"><option value="recent">Most recent</option><option value="az">A to Z</option><option value="due">Review date</option></select></div>
<p class="count" id="jcount"></p><div class="jgrid" id="jlist"></div>`;
  $('#jf').value = J.f; $('#js').value = J.sort; enhance(body);
  $('#jq').addEventListener('input', (e) => { J.q = e.target.value; jRender(); });
  $('#jf').addEventListener('change', (e) => { J.f = e.target.value; jRender(); });
  $('#js').addEventListener('change', (e) => { J.sort = e.target.value; jRender(); });
  jRender();
}
function jRender() {
  const q = J.q.trim().toLowerCase(), t = today();
  let list = jEntries().filter((e) => {
    if (J.f === 'saved' && !e.saved) return false; if (J.f === 'due' && !(e.due && e.due <= t)) return false;
    if (J.f === 'learnt' && !((e.card.interval || 0) >= 21)) return false; if (J.f === 'noted' && !S.notes[e.id]) return false;
    if (!q) return true;
    const hay = [e.title, e.c?.situation, ...(e.c ? LEVELS.map(([k]) => e.c.words[k].w + ' ' + e.c.words[k].example) : e.card.trio || []), S.notes[e.id] || '', e.card.said || ''].join(' ').toLowerCase();
    return hay.includes(q);
  });
  list.sort(J.sort === 'az' ? (a, b) => a.word.localeCompare(b.word) : J.sort === 'due' ? (a, b) => (a.due || '9').localeCompare(b.due || '9') : (a, b) => (b.last || '').localeCompare(a.last || '') || (b.due || '').localeCompare(a.due || ''));
  $('#jcount').textContent = `${list.length} of ${jEntries().length} entries`;
  $('#jlist').innerHTML = list.map((e) => {
    const c = e.c, lv = LEVELS.find(([k]) => k === e.k)?.[1] || '';
    const trio = c ? LEVELS.map(([k, l]) => `<button class="tw${k === e.k ? ' on' : ''}" data-act="sayw" data-w="${esc(c.words[k].w)}" title="${l} · hear it">${esc(c.words[k].w)}</button>`).join('') : '';
    return `<article class="entry" data-id="${esc(e.id)}">
<header><div><span class="lv">${esc(lv)}</span><h3>${esc(e.word)}</h3></div><div class="eacts"><button class="icon-btn sm" data-act="sayw" data-w="${esc(e.word)}" aria-label="Hear ${esc(e.word)}">${ICON.listen}</button><button class="icon-btn sm" data-act="jsave" aria-pressed="${e.saved}" aria-label="Save" title="${e.saved ? 'Saved' : 'Save'}"><svg viewBox="0 0 34 38" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h20v30l-10-8-10 8z"/></svg></button></div></header>
${c ? `<p class="nu">${esc(e.w.nuance)}</p><p class="ex">“${esc(e.w.example)}”</p>` : ''}
<div class="trio">${trio}</div><div class="reflection">
${e.card.said ? `<p class="said"><span>You said</span>“${esc(e.card.said)}”</p>` : ''}
<textarea class="jnote" data-id="${esc(e.id)}" rows="1" placeholder="Add a note or your own sentence" aria-label="Note for ${esc(e.word)}">${esc(S.notes[e.id] || '')}</textarea></div>
<footer><span>${esc(e.title)}</span><span>${e.due ? esc(relDay(e.due)) : 'saved'}${e.card.seen > 1 ? ' · seen ' + e.card.seen + '×' : ''}</span></footer></article>`;
  }).join('') || '<p class="tip">Nothing matches.</p>';
  $$('#jlist .jnote').forEach((ta) => { const fit_ = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight+2) + 'px'; }; fit_(); ta.addEventListener('input', () => { fit_(); const v = ta.value.trim(); if (v) S.notes[ta.dataset.id] = v; else delete S.notes[ta.dataset.id]; clearTimeout(S.noteT); S.noteT = setTimeout(save.notes, 400); }); });
}
A.jtab = (b) => { J.tab = b.dataset.t; $$('.tabs [role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); sfx.play('untile'); J.tab === 'log' ? jLog() : jWords(); };
A.jsave = (b) => { const id = b.closest('.entry').dataset.id, c = S.jcases[id]; if (S.saved[id]) delete S.saved[id]; else S.saved[id] = { id, title: c?.title, idea: c?.idea, trio: c ? trioOf(c) : S.cards[id]?.trio }; save.saved(); b.setAttribute('aria-pressed', String(!!S.saved[id])); sfx.play(S.saved[id] ? 'pick' : 'untile'); };
function jLog() {
  const body = $('#jbody'); if (!body) return;
  const done = Object.entries(S.progress.completed).map(([day, date]) => ({ day: +day, date }));
  const rows = [...S.log].reverse();
  const extra = done.filter((d) => !S.log.some((l) => l.day === d.day && l.date === d.date)).map((d) => ({ ...d, words: [] }));
  const all = [...rows, ...extra].sort((a, b) => b.date.localeCompare(a.date) || b.day - a.day);
  if (!all.length) { body.innerHTML = `<div class="empty reveal"><h2>No sessions yet</h2><p>Each finished day is logged here: the words you chose, how much you spoke and how long it took.</p><button class="btn-ghost" data-act="start">Begin today</button></div>`; return; }
  const mins = all.reduce((a, l) => a + (l.minutes || 0), 0), spoke = all.reduce((a, l) => a + (l.spoke || 0), 0);
  body.innerHTML = `<ul class="stats reveal"><li><b>${all.length}</b><span>sessions</span></li><li><b>${streak()}</b><span>day streak</span></li><li><b>${spoke}</b><span>spoken replies</span></li><li><b>${mins}</b><span>minutes</span></li></ul>
<ol class="log">${all.map((l) => `<li class="reveal"><time>${esc(fmtDate(l.date))}</time><div><h3>Day ${l.day}${l.ahead ? ' <small>practised ahead</small>' : ''}</h3>${l.words?.length ? `<p class="lw">${l.words.map((w) => `<span>${esc(w)}</span>`).join('')}</p>` : ''}<p class="tip">${[l.minutes ? l.minutes + ' min' : '', l.spoke != null ? l.spoke + ' spoken replies' : '', l.mistakes != null ? (l.mistakes ? l.mistakes + ' grid retries' : 'no grid retries') : ''].filter(Boolean).join(' · ') || 'Finished'}</p></div></li>`).join('')}</ol>`;
}
A.jcsv = () => {
  const rows = [['word', 'level', 'everyday', 'common', 'less common', 'case', 'nuance', 'example', 'you said', 'note', 'next review', 'saved']];
  for (const e of jEntries()) { const c = e.c; rows.push([e.word, e.k, ...(c ? LEVELS.map(([k]) => c.words[k].w) : ['', '', '']), e.title, e.w?.nuance || '', e.w?.example || '', e.card.said || '', S.notes[e.id] || '', e.due, e.saved ? 'yes' : '']); }
  download('diction-journal.csv', rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
};
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ---- settings ---- */
const SEC = [['voice', 'Voice'], ['listen', 'Listening'], ['sound', 'Sound'], ['pics', 'Pictures'], ['practice', 'Practice'], ['data', 'Your data']];
const tog = (id, label, hint) => `<label class="tog"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" id="${id}" role="switch"><i aria-hidden="true"></i></label>`;
const field = (label, ctl, hint) => `<div class="field"><div class="fl"><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</div><div class="fc">${ctl}</div></div>`;
function nvoiceOptions() { return tts.voicesFor(S.settings.accent).map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join(''); }
function settingsPage() {
  cancelSample();
  const v = sp.voiceList(), host = window.claude && window.claude.use, sysOk = sp.systemHasAccent ? sp.systemHasAccent(S.settings.accent) : true;
  pageIn(`<div class="wrap narrow-top settings-wrap">
<div class="page-head reveal"><div><div class="kicker">Preferences</div><h1 class="ptitle">Settings</h1></div><div class="head-actions"><a class="btn-ghost sm" href="#/">Done</a></div></div>
<div class="set-grid">
<nav class="set-nav reveal" aria-label="Settings sections">${SEC.map(([id, n]) => `<a href="#/settings" data-act="jump" data-to="sec-${id}">${n}</a>`).join('')}</nav>
<div class="set-main">
<section class="card reveal" id="sec-voice"><h2>Voice</h2>
${field('Accent', `<select id="s-accent"><option value="IN" data-hint="Spelling, voice and examples">Indian English</option><option value="UK" data-hint="Spelling, voice and examples">British English</option></select>`)}
${field('Voice engine', `<select id="s-engine"><option value="neural" data-hint="Neural voice that runs in this browser">Regional audio and local voices</option><option value="system" data-hint="The voice your operating system provides">System voice</option></select>`)}
${field('Natural voice', `<select id="s-nvoice">${nvoiceOptions()}</select>`, S.settings.accent === 'IN' ? 'Regional clips and your installed Indian English voice' : 'British neural voices')}
${field('Speaking pace', `<div class="range"><input id="s-rate" type="range" min="0.7" max="1.2" step="0.05" value="${S.settings.rate}" aria-label="Speaking pace"><output id="s-rv">${S.settings.rate.toFixed(2)}×</output></div>`)}
<div class="status" id="tstat">${ttsText()}</div><div class="bar" id="tbar"><i style="width:${tts.ttsState().pct || 0}%"></i></div>
<div class="btnrow voice-actions"><button class="btn pri" data-act="loadt">Prepare natural voice</button><button class="btn sample-btn" data-act="testv" data-state="idle" aria-describedby="sample-info"><span class="sample-symbol" aria-hidden="true"></span><span class="sample-label">Hear a sample</span><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 5l10 10M15 5 5 15"/></svg></button></div><p class="sample-info" id="sample-info" role="status" aria-live="polite"></p>
${field('System voice', `<select id="s-voice"><option value="">Automatic</option>${v.map((x) => `<option value="${esc(x.name)}" data-hint="${esc(x.lang)}">${esc(x.name)}</option>`).join('')}</select>`, sysOk ? 'Used until the natural voice is ready' : `This device has no ${S.settings.accent === 'IN' ? 'Indian' : 'British'} English system voice, so keep the natural voice on`)}
</section>
<section class="card reveal" id="sec-listen"><h2>Listening</h2>
${field('How replies are heard', `<select id="s-recog"><option value="auto" data-hint="Browser fallback may send audio to its speech service">Automatic</option><option value="whisper" data-hint="Private, nothing leaves the device">On-device model only</option><option value="typed" data-hint="No microphone">Typing only</option></select>`)}
${field('Recogniser', `<select id="s-asr"><option value="fast" data-hint="Quickest, about 30 MB">Fast</option><option value="accurate" data-hint="Larger, slower, more exact">More accurate</option></select>`)}
<div class="status" id="wstat"></div><div class="bar" id="wbar"><i style="width:${sp.whisperState().pct || 0}%"></i></div>
${host ? '<p class="tip">In this hosted view speech is turned into text by the page host. The on-device models run in the downloaded version.</p>' : '<div class="btnrow"><button class="btn pri" data-act="loadw">Prepare speech recogniser</button></div>'}
${tog('s-auto', 'Prepare speech models automatically', 'Downloads up to 120 MB after the first tap')}
</section>
<section class="card reveal" id="sec-sound"><h2>Sound</h2>
${tog('s-sound', 'Gentle interface sounds', 'Soft marimba and birdsong cues for taps, answers and progress')}
${field('Volume', `<div class="range"><input id="s-vol" type="range" min="0" max="1" step="0.05" value="${S.settings.vol}" aria-label="Volume"><output id="s-vv">${Math.round(S.settings.vol * 100)}%</output></div>`)}
</section>
<section class="card reveal" id="sec-pics"><h2>Pictures</h2>
<div class="status" id="pstat">${picText()}</div>
<div class="btnrow"><button class="btn" data-act="picsall">Find all pictures now</button><button class="btn" data-act="picsexport">Download picture list</button></div>
<p class="tip">Save the list as <i>data/images.json</i> in the app folder to ship every picture link with the app.</p>
</section>
<section class="card reveal" id="sec-practice"><h2>Practice</h2>
${field('Revision per day', `<select id="s-revs"><option value="0">None</option><option value="2">Two earlier cases</option><option value="4">Four earlier cases</option></select>`, 'Cases due for review, shown before today’s five')}
${tog('s-hints', 'Show keyboard hints on tiles', 'Small numbers 1–9 on the word grid')}
<div class="btnrow"><button class="btn" data-act="keys">Keyboard shortcuts</button></div>
</section>
<section class="card reveal" id="sec-data"><h2>Your data</h2>
<div class="data-row">
  <div class="fl"><b>Backup and restore</b><small id="backup-note">Your data stays in this browser. Save a copy before switching devices.</small></div>
  <div class="data-actions">
    <button class="btn" data-act="backup" aria-describedby="backup-note">Download backup</button>
    <button class="btn" data-act="restore">Restore from file</button>
    <input type="file" id="s-restore" accept="application/json" hidden>
  </div>
</div>
<div class="data-row">
  <div class="fl"><b>Reset practice</b><small id="reset-note">Clears your progress, journal and saved words. Your settings stay the same.</small></div>
  <button class="btn danger" data-act="reset" aria-describedby="reset-note">Start again from Day 1</button>
</div>
</section>
</div></div></div>`);
  const set = (k, v) => { if(['voice','engine','nvoice','rate'].includes(k))cancelSample(); S.settings[k] = v; save.settings(); };
  $('#s-accent').value = S.settings.accent; $('#s-voice').value = S.settings.voice; $('#s-recog').value = S.settings.recog; $('#s-engine').value = S.settings.engine; $('#s-asr').value = S.settings.asr; $('#s-revs').value = String(S.settings.revs ?? 2);
  const nv = tts.voicesFor(S.settings.accent).map(([id]) => id); $('#s-nvoice').value = nv.includes(S.settings.nvoice) ? S.settings.nvoice : tts.defaultVoiceFor(S.settings.accent);
  $('#s-sound').checked = !!S.settings.sound; $('#s-auto').checked = !!S.settings.auto; $('#s-hints').checked = !!S.settings.hints;
  if(S.settings.accent==='IN'){$('[data-act=loadt]').hidden=true;$('#tbar').hidden=true}
  enhance(page); statusRefresh();
  $('#s-accent').onchange = (e) => { setAccent(e.target.value); settingsPage(); };
  $('#s-voice').onchange = (e) => set('voice', e.target.value);
  $('#s-engine').onchange = (e) => set('engine', e.target.value);
  $('#s-nvoice').onchange = (e) => { set('nvoice', e.target.value); A.testv(); };
  $('#s-rate').oninput = (e) => { set('rate', +e.target.value); $('#s-rv').textContent = (+e.target.value).toFixed(2) + '×'; };
  $('#s-recog').onchange = (e) => set('recog', e.target.value);
  $('#s-asr').onchange = (e) => { set('asr', e.target.value); sp.loadWhisper(e.target.value); };
  $('#s-revs').onchange = (e) => set('revs', +e.target.value);
  $('#s-sound').onchange = (e) => { set('sound', e.target.checked); sfx.config({ on: S.settings.sound }); sfx.unlock(); sfx.play('ok'); };
  $('#s-vol').oninput = (e) => { set('vol', +e.target.value); sfx.config({ vol: S.settings.vol }); $('#s-vv').textContent = Math.round(S.settings.vol * 100) + '%'; };
  $('#s-vol').onchange = () => sfx.play('tile', 2);
  $('#s-auto').onchange = (e) => set('auto', e.target.checked);
  $('#s-hints').onchange = (e) => { set('hints', e.target.checked); document.documentElement.classList.toggle('khints', e.target.checked); };
  $('#s-restore').onchange = restore;
  linkCount().then((n) => { S.links = n; const el = $('#pstat'); if (el) el.textContent = picText(); });
}
A.jump = (b, e) => { e.preventDefault(); const t = document.getElementById(b.dataset.to); t && t.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); };
const voiceProgress = t => t.pct > 0 ? ' ' + t.pct + '%' : '';
const ttsText = () => { const t = tts.ttsState(); return t.ready ? 'The natural voice is ready and runs on this device.' : t.loading ? `Fetching the natural voice…${voiceProgress(t)}` : t.error || 'The natural voice is not prepared yet, so the system voice is used for now.'; };
const picText = () => { const q = queueStats(); return `${S.links ?? 0} picture links stored in this browser.${q.total ? ` Finding pictures… ${q.done} of ${q.total}.` : ''}`; };
const statusRefresh = () => {
  const a = $('#wstat'), b = $('#tstat'), w = sp.whisperState(), t = tts.ttsState();
  if (a) a.textContent = `${whisperText(w)}${S.lastAsr ? ` Last answer: ${S.lastAsr.secs}s of speech understood in ${((S.lastAsr.prep + S.lastAsr.ms) / 1000).toFixed(1)}s.` : ''}`;
  if(b)b.textContent=S.settings.accent==='IN'?'Use an en-IN system voice for text beyond the regional clips.':ttsText();
  const tb = $('#tbar i'), wb = $('#wbar i'); if (tb) { tb.style.width = (t.ready ? 100 : t.pct || 0) + '%'; tb.parentNode.classList.toggle('on', !!(t.loading || t.ready)); } if (wb) { wb.style.width = (w.ready ? 100 : w.pct || 0) + '%'; wb.parentNode.classList.toggle('on', !!(w.loading || w.ready)); }
  for(const [act,state,label] of [['loadw',w,'speech recogniser'],['loadt',t,'natural voice']]){
    const button=$('[data-act='+act+']');if(!button)continue;
    button.disabled=state.loading||state.ready;
    button.setAttribute('aria-busy',String(state.loading));
    if(act==='loadt'&&state.loading){
      button.textContent=state.pct>=99?'Starting voice engine':state.pct?'Voice model · '+state.pct+'%':'Loading voice…';
      continue;
    }
    button.textContent=state.loading?(state.pct>=99?'Starting model…':'Loading… '+state.pct+'%'):state.ready?'Ready':(state.error?'Retry ':'Prepare ')+label;
  }
  statusToast();
};
const whisperText = (w) => (w.ready ? `The on-device speech recogniser is ready${w.model ? ' (' + w.model + ')' : ''}.` : w.loading ? `Fetching the speech recogniser… ${w.pct}%` : w.error || 'The on-device speech recogniser is not prepared yet.');
A.loadw = () => sp.loadWhisper(S.settings.asr);
A.loadt = () => { tts.loadTts(); statusRefresh(); };
let sample=null;
function sampleState(button,state,label){
  button.dataset.state=state;
  const waiting=state==='waiting';
  button.setAttribute('aria-busy',String(waiting));
  button.setAttribute('aria-label',waiting?'Cancel sample preparation':label);
  button.querySelector('.sample-label').textContent=label;
}
function cancelSample(message=''){
  if(!sample)return;
  const job=sample;sample=null;
  job.off?.();clearTimeout(job.timer);sp.stopSpeaking();
  sampleState(job.button,'idle','Hear a sample');
  job.info.textContent=message;
}
A.testv = () => {
  if(sample){cancelSample();return}
  const button=$('[data-act=testv]'),info=$('#sample-info'),opts=ttsOpts();
  const neural=opts.accent==='UK' && opts.engine!=='system';
  const job=sample={button,info};
  const wait=(label,message)=>{
    sampleState(button,'waiting',label);
    if(info.textContent!==message)info.textContent=message;
  };
  const play=async()=>{
    if(job!==sample)return;
    job.off?.();clearTimeout(job.timer);
    wait('Preparing sample','Playback starts automatically. Select × to cancel.');
    job.timer=setTimeout(()=>cancelSample('The voice took too long to respond. Please try again.'),90000);
    let started=false, fallback=false;
    opts.onStart=(source)=>{
      if(job!==sample)return;
      started=true;fallback=neural && source==='system';
      sampleState(button,'playing','Stop sample');
      info.textContent=fallback?'Playing the system voice because the selected model is unavailable.':'Playing sample…';
    };
    try{await sp.speak('Good morning. Shall we begin with a few well chosen words?',opts)}
    finally{if(job===sample)cancelSample(!started?'No audio played. Try another voice or check your sound settings.':fallback?'The sample used the system voice.':'')}
  };
  if(!neural||tts.ttsState().ready)return play();
  tts.unlockVoice();
  const update=state=>{
    if(job!==sample)return;
    if(state.ready||state.error)return play();
    wait('Preparing sample','Playback starts automatically. Select × to cancel.');
  };
  job.timer=setTimeout(()=>cancelSample('The model is taking longer than expected. Try again once it is ready.'),120000);
  job.off=tts.onTts(update);
  if(tts.ttsState().loading)update(tts.ttsState());else tts.loadTts();
};

A.picsall = async () => {
  const total = S.meta?.days || 0; let all = [];
  for (let d = 1; d <= total; d++) { const cs = await getDay(d); if (cs) all = all.concat(cs); }
  all.push(DONE_PIC); prefetch(all); toast('Finding pictures in the background. You can keep practising.');
};
A.picsexport = async () => {
  const mine = await exportLinks(); let base = {}; try { const r = await fetch('data/images.json'); if (r.ok) base = await r.json(); } catch (e) {}
  download('images.json', JSON.stringify({ ...base, ...mine }), 'application/json'); toast('Put this file in the data folder of the app to ship the picture links');
};
A.backup = () => download(`diction-backup-${today()}.json`, JSON.stringify({ app: 'diction', v: 2, settings: S.settings, progress: S.progress, cards: S.cards, saved: S.saved, notes: S.notes, log: S.log }), 'application/json');
A.restore = () => $('#s-restore').click();
async function restore(e) {
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (d.app !== 'diction' && !d.progress) throw 0;
    if (d.progress) S.progress = { ...S.progress, ...d.progress }; S.cards = d.cards || S.cards; S.saved = d.saved || S.saved; S.notes = d.notes || S.notes; S.log = d.log || S.log; if (d.settings) S.settings = { ...S.settings, ...d.settings };
    save.progress(); save.cards(); save.saved(); save.notes(); save.log(); save.settings(); S.day = Math.min(S.progress.day, S.meta?.days || 1); toast('Your backup has been restored'); sfx.play('ok'); settingsPage();
  } catch (x) { toast('That file is not a Diction backup'); sfx.play('no'); }
}
/* a quiet status line for background downloads */
let toastT = 0;
function toast(t, ms = 3200) { const el = $('#toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); }
function statusToast() {
  const w = sp.whisperState(), t = tts.ttsState();
  if (w.loading || t.loading) toast(w.loading ? `Preparing the speech recogniser… ${w.pct}%` : `Preparing the natural voice…${voiceProgress(t)}`, 60000);
  else if ($('#toast')?.textContent.startsWith('Preparing the ')) {
    if(w.ready) toast(t.ready?'Voice and speech recognition are ready':'Speech recognition is ready',1800);
    else if(w.error) toast('Speech recognition could not load. Try again in Settings.');
    else if(t.ready) toast('The voice is ready',1800);
    else $('#toast').classList.remove('on');
  }
}
/* The voice should not wait for a separate recognition download. */
function autoPrepare() {
  if (!S.settings.auto || (window.claude && window.claude.use)) return;
  const c = navigator.connection; if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return;

  const wantAsr = S.settings.recog !== 'typed' && 'Worker' in window, wantTts = S.settings.accent==='UK' && S.settings.engine !== 'system' && 'Worker' in window;
  if (wantTts && !tts.ttsState().error) tts.loadTts();
  if (wantAsr && !S.prepStarted) {
    S.prepStarted = true;
    sp.loadWhisper(S.settings.asr);
  }
}
A.reset = (b) => {
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to erase progress'; return; }
  S.progress = { day: 1, completed: {}, words: 0, started: today() }; S.cards = {}; S.saved = {}; S.notes = {}; S.log = []; save.progress(); save.cards(); save.saved(); save.notes(); save.log(); S.day = 1; S.steps = []; toast('Progress cleared'); go('');
};
function setAccent(v) {
  sp.stopSpeaking();
  S.settings.accent = v; if (tts.voiceAccent && tts.voiceAccent(S.settings.nvoice) !== v) S.settings.nvoice = tts.defaultVoiceFor(v);
  save.settings(); const s = $('#accentSel'); if (s && s.value !== v) { s.value = v; refreshSel(s); }
  if (routeName() === 'practice') { if (v === 'UK') autoPrepare(); prepareReply(); }
  document.documentElement.lang = v === 'UK' ? 'en-GB' : 'en-IN';
}

/* ---------- header and global events ---------- */
document.addEventListener('click', (e) => {
  sfx.unlock(); if(routeName()!=='games'&&!e.target.closest('.dg-remind,[href="#/games"]'))autoPrepare();
  const b = e.target.closest('[data-act]'); if((S.rec||S.busy)&&b&&['model','listen','skip','typed','usetyped'].includes(b.dataset.act))return; if (b && A[b.dataset.act]) { if (b.classList.contains('go') || ['begin', 'finish', 'ahead', 'start'].includes(b.dataset.act)) sfx.play('next'); A[b.dataset.act](b, e); return; }
  const a = e.target.closest('a[href^="#/"]'); if (a) sfx.play('untile');
});
$('#accentSel').addEventListener('change', (e) => { setAccent(e.target.value); sfx.play('pick'); if (!page.hidden && routeName() === '') landing(); else if (!page.hidden && routeName() === 'settings') settingsPage(); });
$('#libBtn').addEventListener('click', () => go('journal'));
$('#setBtn').addEventListener('click', () => go('settings'));
$('#brand').addEventListener('click', (e) => {
  e.preventDefault();
  if (routeName() === 'practice' && S.steps.length && curStep() && curStep().t !== 'done') return openSheet('<h2>Leave today’s practice?</h2><p class="sub">Your finished cases are kept, and you can come back to where you were.</p><div class="btnrow"><button class="btn" data-act="close">Stay</button><button class="btn pri" data-act="leave">Leave</button></div>');
  A.leave();
});
A.leave = () => { if (sheet.open) sheet.close(); if (S.rec) { S.rec.stop(); S.rec = null; } clearInterval(S.timer); sp.stopSpeaking(); go(''); };
$('#saveBtn').addEventListener('click', () => { const c = curCase(); if (!c) return; if (S.saved[c.id]) delete S.saved[c.id]; else S.saved[c.id] = { id: c.id, title: c.title, idea: c.idea, trio: trioOf(c) }; save.saved(); renderSave(); sfx.play(S.saved[c.id] ? 'pick' : 'untile'); announce(S.saved[c.id] ? 'Saved to your journal' : 'Removed from your journal'); });
document.addEventListener('keydown', (e) => {
  if (e.target.matches('textarea,input,select,[role=listbox]') || sheet.open || document.querySelector('.dg-remind[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { cancelSample(); closeSel(); sp.stopSpeaking(); }
  if (e.key === '?') return A.keys();
  if (e.key === 'j' || e.key === 'J') return go('journal');
  if (routeName() !== 'practice') return;
  const st = S.steps.length && curStep();
  if ((e.key === 'm' || e.key === 'M') && $('#mic')) return $('#mic').click();
  if ((e.key === 'l' || e.key === 'L') && $('[data-act=listen]')) return $('[data-act=listen]').click();
  if (st && st.t === 'grid' && /^[1-9]$/.test(e.key)) $$('.tile')[+e.key - 1]?.click();
  if (st && st.t === 'reveal' && /^[1-3]$/.test(e.key)) $$('.rcard')[+e.key - 1]?.click();
  if (e.key === 'Enter' && $('#go') && !$('#go').disabled && document.activeElement?.tagName !== 'BUTTON') $('#go').click();
});
boot();
