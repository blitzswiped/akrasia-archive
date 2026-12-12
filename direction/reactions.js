// A quiet impression of the source in the margin of the index. The transport
// and the listening print never change when someone is only looking around.
function bindReactions(){
 const echo=makeCanvas(390),ctx=echo.getContext('2d');
 echo.id='echo';$('#environment').append(echo);
 let target=null,pending=0,seq=0,scrollFrame=0;
 const clear=()=>{
  ++seq;clearTimeout(pending);target=null;
  mural.emphasize(-1);
  echo.classList.remove('visible');
  const measure=$('#measure');
  if(measure)measure.textContent=scaleLabel()
 };
 const wash=async(item,epoch)=>{
  const pic=skin(item).cover;
  const n=echo.width;
  if(pic){
   const img=new Image();img.src=pic;
   try{await img.decode()}catch{return}
   if(seq!==epoch)return;
   ctx.drawImage(img,0,0,n,n)
  }else{
   ctx.clearRect(0,0,n,n);ctx.fillStyle='white';
   const levels=newest(item).peaks;
   for(let x=0;x<levels.length;x++)ctx.fillRect(x*n/levels.length,n*.5-levels[x]*1.2,1,levels[x]*2.4)
  }
  const next=rng(239),noise=fibre(211),im=ctx.getImageData(0,0,n,n);
  const p=im.data;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/n,y=j/n,k=(j*n+i)*4;
   const v=p[k]*.3+p[k+1]*.59+p[k+2]*.11;
   const bleed=.46-Math.hypot(x-.5,y-.5)+.14*noise(x*6,y*7)+.042*noise(x*45,y*55);
   const d=ease(bleed/.23)*ease(Math.min(x,1-x,y,1-y)*14);
   const l=v+(next()-.5)*64;
   p[k]=p[k+1]=p[k+2]=l;p[k+3]=p[k+3]*d
  }
  ctx.putImageData(im,0,0);
  echo.classList.add('visible')
 };
 const highlight=e=>{
  if(modal.open)return;
  const el=e.target.closest('.point,.month,.row');
  if(el===target)return;
  clear();if(!el)return;
  target=el;
  if(el.classList.contains('point')){
   mural.emphasize(prints.findIndex(it=>it.id===el.dataset.key));return
  }
  let item;
  if(el.classList.contains('month')){
   const k=el.dataset.key,record=calendar.get(k);
   const count=record.items.size;
   const measure=$('#measure');
   if(measure)measure.textContent=monthName(k)+'   /   '+count+(count===1?' song':' songs')+'   /   '+number(record.count)+' recordings';
   const index=prints.findIndex(song=>record.items.has(song.id));
   if(index>=0){mural.emphasize(index);return}
   item=[...record.items.keys()].map(byId).find(x=>skin(x).cover)
  }else item=byId(el.dataset.item);
  if(!item||still())return;
  const rect=el.getBoundingClientRect();
  echo.style.top=el.classList.contains('month')?'42%':rect.y+rect.height/2+'px';
  const id=seq;
  pending=setTimeout(()=>wash(item,id),110)
 };
 document.addEventListener('focusin',highlight);
 document.addEventListener('pointerover',highlight);
 document.addEventListener('pointerdown',highlight);
 document.addEventListener('pointerout',e=>{if(target&&!target.contains(e.relatedTarget))clear()});
 document.addEventListener('focusout',e=>{if(target&&!target.contains(e.relatedTarget))clear()});
 document.addEventListener('click',clear);
 window.addEventListener('hashchange',clear);
 window.addEventListener('scroll',()=>{
  if(target?.classList.contains('row'))clear();
  if(scrollFrame||still())return;
  scrollFrame=requestAnimationFrame(()=>{
   scrollFrame=0;
   document.body.style.setProperty('--passage',Math.max(-40,-scrollY*.045)+'px')
  })
 },{passive:true});
}
