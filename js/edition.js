import {esc,addDays} from './util.js';
export const names=['The Impostor','The Missing Thought','Between the Lines','The Editor','Wordsmith','The Diplomat','The Alibi','Eloquence','Semantic Compass'];
export const phases=['Notice','Refine','Reason'];
export const dayKey=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export const number=date=>Math.round((Date.parse(date)-Date.UTC(2026,11,21))/86400000)+1;
export const serial=date=>String(number(date)).padStart(3,'0');
const memory={};
export function load(date){
  const key='diction.games.1.'+date;
  try{const data=JSON.parse(localStorage.getItem(key)); if(data?.scores)return data}catch{}
  return memory[key]||{scores:[],mistakes:0,step:0,wrong:[],tiles:[],begun:false};
}
export function save(date,state){
  const key='diction.games.1.'+date;
  memory[key]=state;
  try{localStorage.setItem(key,JSON.stringify(state));return true}catch{return false}
}
export function streak(date){
  let d=load(date).scores.length===9?date:addDays(date,-1),n=0;
  while(load(d).scores.length===9){n++;d=addDays(d,-1)}
  return n;
}
export const squares=(scores,current=-1)=>'<span class="dg-squares" aria-hidden="true">'+names.map((_,i)=>'<i class="'+(scores[i]!=null?'dg-p'+scores[i]:current===i?'dg-here':'')+'"></i>').join('')+'</span>';
export function remind(){
  const date=dayKey(),s=load(date),n=s.scores.length;
  if(document.visibilityState==='hidden'){document.addEventListener('visibilitychange',remind,{once:true});return}
  if(n===9||location.hash&&!['#/','#'].includes(location.hash))return;
  try{if(localStorage.getItem('diction.games.reminded')===date)return}catch{}
  const el=document.createElement('dialog');
  el.className='dg-remind';el.setAttribute('aria-labelledby','dg-invite');
  el.innerHTML=`<button class="dg-close" aria-label="Close reminder">×</button>
  <div class="dg-label">Daily edition &nbsp; № ${serial(date)}</div>
  <h2 id="dg-invite">${s.begun?'Finish today’s challenge':'Today’s game challenge'}</h2>
  ${squares(s.scores,n)}
  <p>${s.begun? n+' of 9 complete. Next up is '+esc(names[n])+'.':'Nine short games, from spotting an odd word to solving a mystery and finding a hidden word.'}</p>
  <div class="dg-actions"><button class="dg-secondary">Maybe later</button>
<a class="dg-primary" href="#/games">${s.begun?'Resume challenge':'Play today’s edition'}</a></div>`;
  document.body.append(el);
  el.onclick=e=>{if(e.target===el||e.target.closest('button,a'))el.close()};
  el.onclose=()=>{
    el.remove();
    try{localStorage.setItem('diction.games.reminded',date)}catch{}
  };
  el.showModal();
}
