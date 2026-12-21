import {loadWhisper} from './speech.js';
import {esc as e,shuffle,seeded} from './util.js';
import {sfx} from './sound.js';
import {names,phases,dayKey,load,save,number,serial,streak,squares} from './edition.js';
import {impostor,missing,lines} from './daily-words.js';
import {editor,smith,compass} from './daily-craft.js';
import {diplomat,alibi,eloquence} from './daily-finale.js';
import {mountSpeech} from './daily-speech.js';

const sets=[impostor,missing,lines,editor,smith,diplomat,alibi,eloquence,compass];
const roman=['I','II','III'],levels=['Easy','Intermediate','Advanced'];
const prompts=['Which word does not belong?','Which idea connects all three situations?','What do they really mean?','Select the part that needs correcting.','Use the tiles to shorten this sentence without losing its meaning.','Choose a reply that serves your goal.','Whose account contradicts the facts?','You have a minute to work all three words into your reply.','Follow three clues to a hidden word.'];
const pad=n=>String(n).padStart(2,'0');
const sum=s=>s.reduce((a,b)=>a+b,0);
const button=(action,text,style='secondary',props='')=>`<button type="button" class="dg-${style}" data-game="${action}" ${props}>${text}</button>`;
const paragraph=t=>`<p class="dg-text">${e(t)}</p>`;
const quote=t=>`<blockquote>“${e(t)}”</blockquote>`;
const label=t=>`<div class="dg-label">${e(t)}</div>`;
const arrow='<svg width="22" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 9h21m-8-7 8 7-8 7"/></svg>';
const paths=['M3 10Q16 1 29 10Q16 26 3 10ZM12 11a4 4 0 1 0 8 0a4 4 0 1 0-8 0M16 0v3M5 2l3 3m19-3-3 3','M4 23l2-7L22 0l5 5-16 16-7 2ZM6 16l5 5M18 4l5 5M16 23h13','M14 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22M9 17l3-7 7-3-3 7-7 3Z'];
const icon=i=>`<svg width="32" height="26" viewBox="0 -1 32 26" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
export function puzzles(date){
  const n=number(date)-1;
  return sets.map((bank,i)=>{
    const cycle=Math.floor(n/bank.length),slot=n-cycle*bank.length;
    return (cycle===0?bank:shuffle(bank,seeded(i+'-'+cycle)))[slot];
  });
}
function solution(i,p){
  switch(i){
    case 0:case 2:return [p.choices[p.answer],p.why];
    case 1:return [p.answer,p.why];
    case 3:return [p.parts.map((x,j)=>j===p.error?p.choices[p.answer]:x).join(''),p.why];
    case 4:return [p.solution,p.why];
    case 5:case 8:return [p.steps.map(x=>x.choices[x.answer]).join(i===8?' → ':' '),p.steps.map(x=>x.why).join(' ')];
    case 6:return [p.statements[p.answer].name,p.why];
    case 7:return ['One possible reply',p.example];
  }
}
export function mount(root,settings){
  let date=dayKey(),s=load(date),bank=puzzles(date),clean,disposed=false,persisted=true;
  let view=s.done?'play':s.scores.length===9?'result':s.begun?'play':'cover';
  const store=()=>{persisted=save(date,s)};
  const score=()=>sum(s.scores);
  const dateText=new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const issue='Edition № '+serial(date);
  function render(html,top=true){
    clean?.();clean=null;
    root.innerHTML=`<main class="dg wrap">${!persisted?'<p role="alert">Browser storage is unavailable. Progress will last for this session only.</p>':''}
      <div class="dg-rule"><span>${dateText}</span><span>${issue}</span></div>${html}</main>`;
    if(top){window.scrollTo(0,0);root.querySelector('h1')?.focus({preventScroll:true})}
  }
  function list(){
    const n=s.scores.length;
    return '<div class="dg-chapters">'+phases.map((title,i)=>`<section class="dg-ch ch${i}">${label('Phase '+roman[i]+' · '+levels[i])}
      <h2>${title}${icon(i)}</h2>${names.slice(3*i,3*i+3).map((name,j)=>{
      const k=3*i+j;return `<div class="dg-entry ${k===n?'current':''}"><small>${pad(k+1)}</small><span>${name}</span>${k<n?'<b>'+s.scores[k]+'/3</b>':k===n?arrow:''}</div>`}).join('')}</section>`).join('')+'</div>';
  }
  function cover(){
    view='cover';
    const n=s.scores.length;
    render(`<div class="dg-mast"><div><h1 tabindex="-1">The Daily Edition</h1><p>Nine language games in three phases. Each round is worth three points.</p></div>${button('start',(s.begun?'Resume':'Begin')+' challenge '+arrow,'primary')}</div>
    ${list()}<div class="dg-meta"><span>${n}/9 complete &nbsp; · &nbsp; ${score()}/27 points</span><span>${streak(date)} day streak &nbsp; · &nbsp; New edition at midnight IST</span></div>
    <details><summary>How to play</summary><p>Play in order. Every wrong attempt costs a point. After three misses, read the solution and carry on. In Eloquence, earn a point for each target word you use, by voice or in writing.</p><p>You can pause between rounds. Scores stay in this browser, separate from Practice and Journal. Leave a page during a recording and the recording will be discarded.</p></details>`);
  }
  function frame(i,content,footer,top=true){
    const phase=Math.floor(i/3);
    render(`<div class="dg-desk ch${phase}"><aside>
      ${button('cover','All games','back')}
      ${label('Phase '+roman[phase]+' · '+levels[phase])}<h2>${phases[phase]} ${icon(phase)}</h2>
      ${names.slice(phase*3,phase*3+3).map((name,j)=>`<div class="dg-entry ${phase*3+j===i?'current':''}"><small>${pad(phase*3+j+1)}</small><span>${name}</span><b>${s.scores[phase*3+j]!=null?s.scores[phase*3+j]+'/3':''}</b></div>`).join('')}
      <div class="dg-running">${squares(s.scores,i)}<span>${score()} / 27 points</span></div></aside>
      <section class="dg-play">${label('Round '+pad(i+1)+' / 09')}<h1 tabindex="-1">${names[i]}</h1>${content}${footer}</section></div>`,top);
  }
  function complete(points,feedback=''){
    if(disposed||s.done)return;
    s.scores.push(points);s.feedback=feedback;s.done=true;s.confirm=false;store();
    if(s.mistakes<3)sfx.play(s.scores.length===9?'done':points?'ok':'show');
    review();
  }
  function review(){
    view='play';
    const i=s.scores.length-1,[answer,why]=solution(i,bank[i]),pt=s.scores[i];
    const next=i===8?'See results':i%3===2?'Begin phase '+roman[(i+1)/3]:'Next game';
    frame(i,`<div class="dg-answer">${label((pt===3?'Excellent':pt?'Round complete':'Solution')+' · '+pt+'/3')}${paragraph(answer)}<p>${e(why)}</p>${s.feedback?'<p>'+e(s.feedback)+'</p>':''}</div>`,
      `<div class="dg-actions">${button('next',next+' '+arrow,'primary')}</div>`);
  }
  function data(){
    const i=s.scores.length,p=bank[i],k=s.step;
    switch(i){
      case 1:return {...p,answer:p.choices.indexOf(p.answer)};
      case 3:return k?p:{choices:p.parts,answer:p.error};
      case 5:case 8:return p.steps[k];
      case 6:return k?{choices:p.reasons,answer:p.reason}:{choices:p.statements.map(t=>t.name),answer:p.answer};
      default:return p;
    }
  }
  const words=p=>p.solution.replace(/\.$/,'').split(/\s+/);
  const tiles=p=>shuffle([...words(p),...p.extras],seeded(date));
  function play(top=true){
    view='play';
    if(s.done)return review();
    const i=s.scores.length,k=s.step,p=bank[i],q=data();
    let body='',prompt=prompts[i],controls='';
    const opts=(choices,cls='')=>`<div class="dg-options ${cls}">${choices.map((t,j)=>button('choose',e(t),'option',`data-value="${j}" ${s.wrong.includes(j)?'disabled':''}`)).join('')}</div>`;
    if(i===1)body='<ol class="dg-clues">'+p.clues.map(t=>'<li>'+e(t)+'</li>').join('')+'</ol>';
    if(i===2){body=paragraph(p.context)+quote(p.quote);prompt=p.prompt}
    if(i===3&&k){body=paragraph(p.parts.map((t,j)=>j===p.error?' ____ ':t).join(''));prompt='Which correction fits the gap?'}
    if(i===4){
      const a=tiles(p),count=words(p).length;
      body=quote(p.original);
      controls=`<div class="dg-meta"><span>${s.tiles.length} / ${count} words</span>${button('reset','Clear','back')}</div>
      <div class="dg-build" aria-label="Your sentence">${s.tiles.map((t,j)=>button('remove',e(a[t]),'chip',`data-value="${j}" aria-label="Remove ${e(a[t])}"`)).join('')||'<span>Tap words below to build your sentence.</span>'}</div>
      <div class="dg-bank">${a.map((t,j)=>button('tile',e(t),'chip',`data-value="${j}" ${s.tiles.includes(j)||s.tiles.length>=count?'disabled':''}`)).join('')}</div>
      ${button('check','Check sentence','primary',s.tiles.length===count?'':'disabled')}`;
    }
    if(i===5){body=paragraph(p.context)+quote(q.quote);prompt='Exchange '+(k+1)+' of 2 · '+prompts[i]}
    if(i===6){
      body=label(p.title)+paragraph(p.context)+'<div class="dg-testimony">'+p.statements.map((t,j)=>`<p><b>${e(t.name)}</b> “${e(t.quote)}”</p>`).join('')+'</div>';
      if(k)prompt='What gives '+p.statements[p.answer].name+' away?';
    }
    if(i===7){body=paragraph(p.prompt);controls='<div id="dg-speech"></div>'}
    if(i===8){
      const chain=[p.start,...p.steps.slice(0,k).map(x=>x.choices[x.answer]),...Array(3-k).fill('?')];
      body='<div class="dg-path">'+chain.map(t=>'<span>'+e(t)+'</span>').join(arrow)+'</div>'+paragraph(q.hint);
      prompt=k===0?prompts[i]:'Step '+(k+1)+' of 3 · Choose the next word.';
      if(k===2&&!s.compassOptions){
        const target=q.choices[q.answer];
        prompt='Find the final word. It starts with '+target[0].toUpperCase()+' and has '+target.replace(/[^a-z]/gi,'').length+' letters.';
        controls='<form id="dg-guess"><input aria-label="Final word" autocomplete="off" maxlength="60" placeholder="Your guess" required><button class="dg-primary">Check word</button></form>'+button('options','Show three choices','back');
      }
    }
    if(!controls)controls=opts(q.choices,i===3&&!k?'dg-segments':[0,1,3,8].includes(i)?'dg-short':'');
    const note=s.message?'<p class="dg-note" role="status">'+e(s.message)+'</p>':'';
    const foot=i===7?'':`<div class="dg-bottom"><span>${3-s.mistakes} of 3 points available</span>${s.confirm?button('reveal','Reveal for 0 points','back')+button('stay','Keep playing','back'):button('ask','Show answer','back')}</div>`;
    frame(i,body+'<p class="dg-prompt">'+e(prompt)+'</p>'+controls+note,foot,top);
    const guess=root.querySelector('#dg-guess');
    if(i===8&&k===2&&!s.compassOptions)guess.onsubmit=event=>{
      event.preventDefault();
      const value=guess.querySelector('input').value.trim().toLowerCase();
      if(!value)return;
      const match=q.choices.findIndex(t=>t.toLowerCase()===value);
      if(match===-1){s.compassOptions=true;attempt(false,match);return}
      attempt(match===q.answer,match);
    };
    if(i===7)clean=mountSpeech(root.querySelector('#dg-speech'),p,settings,complete);
  }
  function attempt(correct,j){
    const i=s.scores.length,p=bank[i];
    s.confirm=false;
    if(correct){
      const count=p.steps?.length||([3,6].includes(i)?2:1);
      if(s.step+1===count)return complete(3-s.mistakes);
      s.message=p.steps?.[s.step].why||'Correct. Now choose the best explanation.';
      if(i===3)s.message='You found the error. Choose the replacement.';
      s.step++;s.wrong=[];s.compassOptions=false;sfx.play('step');
    }else{
      sfx.play('retry');
      if(++s.mistakes===3)return complete(0);
      if(i!==4)s.wrong.push(j);if(i===8)s.compassOptions=true;
      s.message=i===4?'Try a different order. The sentence begins with “'+words(p)[0]+'”.':'Try again. One point deducted.';
    }
    store();play(false);
  }
  const shareText=()=>['Diction · '+issue,...phases.map((name,i)=>s.scores.slice(i*3,i*3+3).map(pt=>['⬜','🟨','🟦','🟩'][pt]).join('')+'  '+name),score()+'/27 · '+streak(date)+' day streak',location.href.split('#')[0]+'#/games'].join('\n');
  function result(){
    view='result';
    render(`<div class="dg-mast"><div><h1 tabindex="-1">Edition complete</h1><p>${score()} of 27 points · ${streak(date)} day streak</p></div>
     <div>${button('share','Copy result','primary')}<div role="status" id="dg-copied"></div></div></div>
     ${list()}<p class="dg-prompt">Your next edition arrives at midnight IST.</p>
     <details><summary>Review the answers</summary>${bank.map((p,i)=>{const [a,b]=solution(i,p);return '<section class="dg-review">'+label(names[i])+paragraph(a)+'<p>'+e(b)+'</p></section>'}).join('')}</details>
     <div class="dg-actions"><a class="dg-secondary" href="#/">Back home</a></div>`);
  }
  function click(event){
    const b=event.target.closest('[data-game]');if(!b||b.disabled||disposed)return;
    const action=b.dataset.game,j=Number(b.dataset.value),i=s.scores.length;
    if(dayKey()!==date){location.reload();return}
    switch(action){
      case 'cover':return cover();
      case 'start':
        s.begun=true;store();sfx.play('next');
        return play();
      case 'next':
        if(!s.done)return;
        Object.assign(s,{done:false,confirm:false,step:0,mistakes:0,wrong:[],tiles:[],message:'',feedback:''});
        store();sfx.play('next');return i===9?result():play();
      case 'choose':return attempt(j===data().answer,j);
      case 'options':s.compassOptions=true;break;
      case 'ask':s.confirm=true;break;
      case 'stay':s.confirm=false;break;
      case 'reveal':return complete(0);
      case 'check':return attempt(s.tiles.map(j=>tiles(bank[i])[j]).join(' ')===words(bank[i]).join(' '));
      case 'reset':s.tiles=[];break;
      case 'tile':s.tiles.push(j);break;
      case 'remove':s.tiles.splice(j,1);break;
      case 'share':{
        const area=root.querySelector('#dg-copied');
        const fallback=()=>{area.innerHTML='<textarea rows="6" readonly aria-label="Copy this result">'+e(shareText())+'</textarea>';area.querySelector('textarea').select()};
        if(!navigator.clipboard)return fallback();
        navigator.clipboard.writeText(shareText()).then(()=>area.textContent='Copied without spoilers',fallback);
        return;
      }
    }
    sfx.play(action==='tile'?'tile':'untile');s.message='';store();play(false);
  }
  function refresh(){if(document.visibilityState==='visible'&&dayKey()!==date)location.reload()}
  document.addEventListener('visibilitychange',refresh);
  root.addEventListener('click',click);
  if(settings.auto&&settings.recog!=='typed'&&s.scores.length<8&&!navigator.connection?.saveData)loadWhisper(settings.asr);
  if(view==='cover')cover();else if(view==='result')result();else play();
  return ()=>{disposed=true;clean?.();root.removeEventListener('click',click);document.removeEventListener('visibilitychange',refresh)};
}
