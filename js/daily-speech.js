import { listenMode, startListening, stopSpeaking, whisperState, onWhisper, loadWhisper } from './speech.js';
import { esc, tokens, usesWord } from './util.js';

const LIMIT = 60_000;

export function mountSpeech(root, puzzle, settings, finish) {
  const setting = ['typed', 'auto', 'browser'].includes(settings?.recog) ? settings.recog : 'whisper';
  const mode = listenMode(setting);
  const local = setting === 'whisper';
  let canRecord = mode !== 'typed' && (!local || whisperState().ready);
  const initialHint = canRecord
    ? (local ? '' : 'Automatic recognition may send speech to a speech service.')
    : (setting === 'typed' ? 'Typing is selected in Settings.'
      : local && mode === 'record' ? 'Prepare the on-device speech recogniser in Settings to record here.'
      : 'Recording is unavailable on this device.');

  root.innerHTML = `
    <style>
      .dg-speech { display: grid; gap: 1rem; }
      .dg-speech [hidden] { display: none !important; }
      .dg-speech p { margin: 0; }
      .dg-speech-words { display: flex; flex-wrap: wrap; gap: .45rem; padding: 0; margin: .4rem 0 0; list-style: none; }
      .dg-speech-word { display: flex; gap: .4em; align-items: baseline; border: 1px solid var(--hair); border-radius: 1.1rem; padding: .25rem .65rem; }
      .dg-speech-word[data-used="true"] { background: #e5ecdf; border-color: #92a38a; color: #29422e; }
      .dg-speech-mark { font: 500 .72rem var(--sans); }
      .dg-speech-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
      .dg-speech-actions:has(> [hidden]):not(:has(> :not([hidden]))) { display: none; }
      .dg-speech-recording { display: grid; grid-template-columns: auto minmax(5rem, 12rem); gap: .35rem 1rem; align-items: center; }
      .dg-speech-clock { font: 600 1.15rem var(--sans); font-variant-numeric: tabular-nums; }
      .dg-speech-volume { display: grid; gap: .2rem; font-size: .8rem; }
      .dg-speech-level { width: 100%; accent-color: var(--sage); }
      .dg-speech-live { grid-column: 1 / -1; max-height: 7rem; overflow: auto; overflow-wrap: anywhere; }
      .dg-speech-hint, .dg-speech-status { font-size: .9rem; }
      .dg-speech-status:empty { position: absolute; }
      .dg-speech-review { display: grid; gap: .4rem; }
      .dg-speech-review textarea { width: 100%; min-height: 7rem; padding: .65rem .75rem; background: transparent; color: var(--ink); border: 1px solid var(--hair); border-radius: .45rem; font: inherit; resize: vertical; }
      .dg-speech-review textarea:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
    </style>
    <div class="dg-speech">
      <div>
        <p>Try to use all three words.</p>
        <ul class="dg-speech-words" aria-label="Target words">
          ${puzzle.words.map(word => `<li class="dg-speech-word">${esc(word)}<span class="dg-speech-mark" hidden>✓ used</span></li>`).join('')}
        </ul>
      </div>
      <div class="dg-speech-actions">
        <button class="dg-secondary" type="button" data-ds="type"${canRecord ? '' : ' hidden'}>Type instead</button>
        <button class="dg-primary" type="button" data-ds="record"${canRecord ? '' : ' hidden'}>Record</button>
        <button class="dg-primary" type="button" data-ds="stop" hidden>Stop recording</button>
      </div>
      <p class="dg-speech-hint" data-ds="hint"${initialHint ? '' : ' hidden'}>${esc(initialHint)}</p>
      <div class="dg-speech-recording" data-ds="recording" hidden>
        <span class="dg-speech-clock" data-ds="clock" role="timer" aria-label="Time remaining">1:00</span>
        <label class="dg-speech-volume" data-ds="volume" hidden>
          Mic level <progress class="dg-speech-level" data-ds="level" max="1" value="0"></progress>
        </label>
        <p class="dg-speech-live" data-ds="live"></p>
      </div>
      <p class="dg-speech-status" data-ds="status" role="status"></p>
      <div class="dg-speech-review" data-ds="review"${canRecord ? ' hidden' : ''}>
        <label><span data-ds="label">Your reply</span>
          <textarea data-ds="input" rows="4" spellcheck="true"></textarea>
        </label>
        <div class="dg-speech-actions">
          <button class="dg-primary" type="button" data-ds="submit" disabled>Submit reply</button>
        </div>
      </div>
    </div>`;

  const get = name => root.querySelector(`[data-ds="${name}"]`);
  const record = get('record');
  const type = get('type');
  const stop = get('stop');
  const status = get('status');
  const review = get('review');
  const input = get('input');
  const submit = get('submit');
  const recording = get('recording');
  const clock = get('clock');
  const level = get('level');
  const volume = get('volume');
  const live = get('live');
  const hint = get('hint');
  const wordItems = [...root.querySelectorAll('.dg-speech-word')];

  let disposed = false;
  let opening = false;
  let capture;
  let generation = 0;
  let timer;
  let started;
  let heard = '';
  let pace = 0;

  function checkWords(text) {
    let points = 0;
    wordItems.forEach((item, i) => {
      const used = usesWord(text, puzzle.words[i]);
      item.dataset.used = String(used);
      item.lastElementChild.hidden = !used;
      if (used) points++;
    });
    return points;
  }

  function updateReply() {
    submit.disabled = !input.value.trim();
    return checkWords(input.value);
  }

  function showReply(text, message, transcript = false) {
    recording.hidden = true;
    stop.hidden = true;
    type.hidden = true;
    hint.hidden = true;
    record.hidden = !canRecord;
    record.disabled = opening;
    record.textContent = transcript || message ? 'Try recording again' : 'Record';
    status.textContent = message;
    get('label').textContent = transcript ? 'Review your transcript' : 'Your reply';
    input.value = text;
    review.hidden = false;
    updateReply();
    input.focus();
  }

  async function release(session) {
    const result = await session.stop();
    if (result.url) URL.revokeObjectURL(result.url);
    return result;
  }

  async function stopRecording() {
    if (!capture) return;
    const session = capture;
    capture = undefined;
    const attempt = generation;
    const elapsed = Math.min(LIMIT, performance.now() - started);
    clearInterval(timer);
    stop.hidden = true;
    recording.hidden = true;
    type.hidden = false;
    status.textContent = 'Transcribing your reply…';
    try {
      const result = await release(session);
      if (disposed || attempt !== generation) return;
      const text = result.text?.trim() || heard;
      const words = tokens(text).length;
      pace = words && elapsed > 1500 ? Math.round(words * 60_000 / elapsed) : 0;
      if (text) {
        showReply(text, 'Check the transcript and edit it if needed.', true);
      } else {
        showReply('', result.issue || 'No words came through. Try again or type your reply.');
      }
    } catch {
      if (!disposed && attempt === generation) {
        showReply('', 'The recording could not be transcribed. Try again or type your reply.');
      }
    }
  }

  function updateClock() {
    const seconds = Math.max(0, Math.ceil((LIMIT - (performance.now() - started)) / 1000));
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (!seconds) void stopRecording();
  }

  record.onclick = async () => {
    if (disposed || opening || capture) return;
    const attempt = ++generation;
    const previousReply = input.value;
    const previousPace = pace;
    opening = true;
    pace = 0;
    heard = '';
    live.textContent = '';
    level.value = 0;
    volume.hidden = true;
    review.hidden = true;
    record.disabled = true;
    type.hidden = false;
    checkWords('');
    status.textContent = 'Opening microphone…';
    stopSpeaking();
    try {
      const session = await startListening({
        setting,
        accent: settings?.accent ?? 'UK',
        onLevel(rms) {
          if (disposed || attempt !== generation) return;
          volume.hidden = false;
          level.value = Math.min(1, rms * 10);
        },
        onText(text) {
          if (disposed || attempt !== generation) return;
          heard = text.trim();
          live.textContent = heard;
          checkWords(heard);
        },
      });
      if (disposed || attempt !== generation) {
        await release(session);
        return;
      }
      capture = session;
      record.hidden = true;
      type.hidden = true;
      stop.hidden = false;
      hint.hidden = true;
      recording.hidden = false;
      status.textContent = 'Recording. Speak for up to one minute.';
      started = performance.now();
      updateClock();
      timer = setInterval(updateClock, 150);
      stop.focus();
    } catch (error) {
      if (disposed || attempt !== generation) return;
      pace = previousPace;
      const message = error.name === 'NotAllowedError' || error.name === 'SecurityError'
        ? 'Microphone access is blocked. Type your reply or allow access in your browser and try again.'
        : 'The microphone could not start. Check your input device or type your reply.';
      showReply(previousReply, message, Boolean(previousPace));
    } finally {
      opening = false;
      record.disabled = false;
    }
  };

  let off;
  if(local && !canRecord && mode==='record'){
    const prepare=document.createElement('button');
    prepare.className='dg-secondary';
    prepare.type='button';
    prepare.onclick=()=>loadWhisper(settings.asr);
    hint.after(prepare);
    const refresh=state=>{
      if(disposed)return;
      if(state.ready){
        canRecord=true;record.hidden=false;hint.hidden=true;prepare.remove();off?.();
        status.textContent='Your microphone is ready to use. You can also finish typing.';return;
      }
      prepare.disabled=state.loading;
      prepare.textContent=state.loading?'Loading recogniser… '+state.pct+'%':'Prepare speech recogniser';
      hint.hidden=false;
      hint.textContent=state.error||'You can type while the speech recogniser loads.';
    };
    off=onWhisper(refresh);refresh(whisperState());
  }
  stop.onclick = stopRecording;
  type.onclick = () => {
    generation++;
    pace = 0;
    const text = heard || input.value;
    showReply(text, '', Boolean(heard));
  };
  input.oninput = updateReply;
  submit.onclick = () => {
    if (disposed || !input.value.trim()) return;
    const points = checkWords(input.value);
    const feedback = `You used ${points} of ${puzzle.words.length} target words.`
      + (pace ? ` Estimated speaking pace: ${pace} words per minute.` : '');
    submit.disabled = true;
    input.value = '';
    heard = '';
    live.textContent = '';
    finish(points, feedback);
  };

  return () => {
    disposed = true;off?.();
    generation++;
    clearInterval(timer);
    input.value = '';
    heard = '';
    live.textContent = '';
    if (capture) {
      void release(capture).catch(() => {});
      capture = undefined;
    }
  };
}
