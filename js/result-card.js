// Generate the PNG before the click so clipboard.write keeps mobile user activation.
export async function createCard({scores,phases,issue,dateText,streak}) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1080;
  const ctx=canvas.getContext('2d');
  const bird=new Image();
  bird.src='assets/original-bird.png';
  const serif='"Newsreader", Georgia, serif', sans='"Inter", Arial, sans-serif';
  const paper='#fcf9f3', ink='#103e35', muted='#556860', white='#ffffff';
  await Promise.race([Promise.allSettled([bird.decode(),document.fonts.load('400 70px Newsreader'),document.fonts.load('500 26px Inter')]),new Promise(r=>setTimeout(r,1600))]);
  function box(x,y,w,h,r,col){
    ctx.fillStyle=col;ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
    ctx.fill();
  }
  function text(value,x,y,size,col=ink,face=serif,align='left',weight=400){
    ctx.fillStyle=col;ctx.font=weight+' '+size+'px '+face;ctx.textAlign=align;
    ctx.textBaseline='middle';ctx.fillText(value,x,y);
  }
  const total=scores.reduce((a,b)=>a+b,0);
  box(0,0,1080,1080,0,paper);
  if(bird.naturalWidth){ctx.save();ctx.globalCompositeOperation='multiply';ctx.drawImage(bird,62,51,112,69);ctx.restore()}
  text('Diction',bird.naturalWidth?186:66,94,67);
  text(issue,1014,88,31,ink,sans,'right',500);
  box(66,155,948,2,0,'#9caea4');
  text('The Daily Edition',66,239,76);
  text(dateText,68,306,30,muted,sans);
  box(66,362,948,236,28,'#094f42');
  text('TOTAL SCORE',110,421,23,'#c8e3cf',sans,'left',500);
  text(total,106,522,120,paper);
  text('/ 27',282,528,55,'#d6e9d8');
  box(544,410,2,139,0,'#699187');
  text('CURRENT STREAK',596,421,23,'#c8e3cf',sans,'left',500);
  text(streak+(streak===1?' day':' days'),593,521,70,paper);
  phases.forEach((phase,i)=>{
    const x=66+i*322,group=scores.slice(i*3,i*3+3);
    box(x,634,304,250,22,['#e3eeda','#ede7f6','#f7ebd1'][i]);
    text(phase,x+152,698,46,ink,serif,'center');
    group.forEach((points,j)=>{
      const left=x+44+76*j;
      box(left,741,64,64,12,['#ded6ca','#f4cf82','#7995b2','#136954'][points]);
      text(points,left+32,774,30,points===3?white:'#142e29',sans,'center',500);
    });
    text(group.reduce((a,b)=>a+b,0)+' / 9',x+152,845,26,muted,sans,'center',500);
  });
  box(66,935,948,2,0,'#9caea4');
  text('Nine rounds. One daily challenge.',66,994,34);
  text('Diction Games',1014,990,26,muted,sans,'right',500);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed')),'image/png'));
}
export function prepareResult(root,stats){
  const copy=root.querySelector('[data-game=share]'),save=root.querySelector('.dg-save-card'),
        status=root.querySelector('#dg-copied');
  let url,timer,closed=false;
  const available=window.isSecureContext&&navigator.clipboard?.write&&window.ClipboardItem&&
    (!ClipboardItem.supports||ClipboardItem.supports('image/png'));
  copy.disabled=true;
  copy.textContent='Preparing card…';
  createCard(stats).then(blob=>{
    if(closed)return;
    url=URL.createObjectURL(blob);
    save.href=url;save.download='Diction-'+stats.date+'.png';
    save.hidden=!available;
    copy.disabled=false;
    copy.textContent=available?'Copy result card':'Download result card';
    if(!available){copy.onclick=()=>save.click();return}
    const label=document.createElement('span');
    label.textContent=copy.textContent;
    copy.replaceChildren(label);
    copy.classList.add('dg-copy');
    status.classList.add('sr');
    function feedback(state,text,announcement){
      copy.dataset.feedback=state;
      label.textContent=text;
      status.textContent=announcement;
      timer=setTimeout(()=>{
        delete copy.dataset.feedback;
        label.textContent='Copy result card';
        status.textContent='';
      },state==='success'?2000:4000);
    }
    copy.onclick=async()=>{
      if(copy.disabled)return;
      clearTimeout(timer);
      copy.disabled=true;
      try{
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        if(!closed)feedback('success','✓ Copied','Result card copied to the clipboard.');
      }catch{
        if(!closed)feedback('error','Copy failed','Copy failed. Use Download PNG instead.');
      }finally{copy.disabled=false}
    };
  }).catch(()=>{
    if(closed)return;
    copy.textContent='Retry card';
    copy.disabled=false;
    status.textContent='Could not prepare the image.';
    copy.onclick=()=>location.reload();
  });
  return ()=>{closed=true;clearTimeout(timer);copy.onclick=null;if(url)URL.revokeObjectURL(url)};
}
