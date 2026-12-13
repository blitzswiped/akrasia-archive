// A persistent print of the selected work. Only the small wet edge is updated per frame.
const osMotion=matchMedia('(prefers-reduced-motion: reduce)');
const still=()=>osMotion.matches||document.documentElement.classList.contains('still');
const makeCanvas=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const limit=x=>Math.max(0,Math.min(1,x));
function ease(x){x=limit(x);return x*x*(3-2*x)}
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function fibre(seed){
 const next=rng(seed),map=Float32Array.from({length:65536},()=>next()-.5);
 return (x,y)=>{
  const x0=Math.floor(x),y0=Math.floor(y),i=x0&255,j=y0&255,k=(i+1)&255,l=(j+1)&255;
  const u=ease(x-x0),v=ease(y-y0);
  return (map[i+j*256]*(1-u)+map[k+j*256]*u)*(1-v)+(map[i+l*256]*(1-u)+map[k+l*256]*u)*v
 }
}
function grain(){
 const c=makeCanvas(220),ctx=c.getContext('2d'),frame=ctx.createImageData(220,220),next=rng(23);
 for(let i=0;i<frame.data.length;i+=4){
  frame.data[i]=frame.data[i+1]=frame.data[i+2]=next()*255;frame.data[i+3]=255
 }
 ctx.putImageData(frame,0,0);
 document.getElementById('grain').style.backgroundImage='url('+c.toDataURL()+')'
}
grain();
const painting=(()=>{
 const paper=document.getElementById('paper');
 const cache=new Map();
 let signature='',ticket=0,frame=0,commit=null;
 // Precompute a rough paper boundary at three spatial scales. The envelope creates
 // a different edge for every master, including recordings without a sleeve.
 function relief(item){
  const n=420,noise=fibre(item.id.split('').reduce((h,s)=>Math.imul(h^s.charCodeAt(0),16777619),17)),random=rng(75041);
  const wet=new Float32Array(n*n),bleed=new Float32Array(n*n),displace=new Float32Array(n*n);
  const peaks=item.versions[0].peaks;
  for(let i=0;i<n*n;i++){
   const x=(i%n)/n-.5,y=Math.floor(i/n)/n-.5;
   const a=noise(x*5+30,y*5+100),b=noise(x*10+a*2,y*11+a*2),c=noise(x*24+b,y*28+a);
   const d=noise(x*60+b*3,y*60+c*3),e=noise(x*118+d*3,y*144+c*6);
   const edges=a*.13+b*.105+c*.068+d*.039+e*.027+(random()-.5)*.015;
   const radius=Math.sqrt(x*x*1.1+y*y*.95);
   const sound=(peaks[Math.floor((.5+x)*peaks.length)]||0)/100;
   const ink=.376-radius+edges-.092*x+.031*sound;
   bleed[i]=ease((ink+.01)/.128)+.24*ease((ink+.093)/.08)+.12*ease((ink+.13)/.033);
   displace[i]=edges*ease((.24-ink)/.18);
   wet[i]=Math.hypot(x+.055,y+.045)*1.65+edges*1.32+.085*Math.sin(12*x+9*y)*c-.05*sound;
  }
  return {n,wet,bleed,displace}
 }
 function print(item,img){
  const reliefMap=relief(item);
  const {n,wet,bleed,displace}=reliefMap;
  const w=innerWidth<620?840:1220,src=makeCanvas(w),ctx=src.getContext('2d',{willReadFrequently:true});
  const random=rng(7822);
  if(img){
   ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,w)
  }else{
   ctx.fillStyle='#060606';ctx.fillRect(0,0,w,w);
   const peaks=item.versions[0].peaks;
   if(!peaks.length){
    ctx.fillStyle='#dadada';ctx.textAlign='center';ctx.font='bold '+Math.round(w*.19)+'px Akrasia, sans-serif';
    ctx.fillText(title(item),w*.5,w*.56,w*.7)
   }
   for(let i=0;i<w;i++){
    const v=peaks[Math.floor(i/w*peaks.length)]||0;
    ctx.fillStyle='rgba(245,245,245,'+(.1+random()*.65)+')';
    const h=w*v*.0035;
    ctx.fillRect(i,w*.5-h,1,h*2)
   }
  }
  const ref=ctx.getImageData(0,0,w,w).data,output=ctx.createImageData(w,w),dst=output.data;
  const bins=new Uint32Array(256);
  for(let i=0;i<ref.length;i+=32)bins[Math.round(.299*ref[i]+.587*ref[i+1]+.114*ref[i+2])]++;
  let count=0,white=0;
  while(count<w*w*.116&&white<255)count+=bins[white++];
  const contrast=img?Math.min(1.52,222/Math.max(white-12,1)):1;
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
   const x=i/w,y=j/w;
   const map=Math.floor(y*n)*n+Math.floor(x*n);
   const v=displace[map],far=Math.max(Math.abs(x-.5),Math.abs(y-.5));
   const xx=(.5+(x-.5)*1.21+v*.52),yy=(.5+(y-.5)*1.21+v*.23);
   const u=Math.floor((w-1)*(1-Math.abs(1-Math.abs(xx)))),t=Math.floor((w-1)*(1-Math.abs(1-Math.abs(yy))));
   const p=4*(u+w*t),q=4*(j*w+i);
   const tone=ref[p]*.299+ref[p+1]*.587+ref[p+2]*.114;
   const fog=bleed[map];
   const density=Math.min(1,fog)*ease((.498-far)/.116);
   // A thin deposit along capillary boundaries and the fine silver of a photographic print.
   const edge=Math.max(0,1-Math.abs(fog-.322)*31)*.20;
   const grain=(random()+random()-1)*(22+tone*.27);
   const l=7+(Math.max(0,(tone-12)*contrast)+grain)*density+edge*(tone*.56+16)*density;
   for(let channel=0;channel<3;channel++)dst[q+channel]=l+(ref[p+channel]-tone)*density;
   dst[q+3]=255;
  }
  ctx.putImageData(output,0,0);
  return {src,wet,n,w}
 }
 function imprint(){
  const box=document.querySelector('.pairArt .cover'),art=paper.lastElementChild;
  if(!box||!art)return;
  let copy=box.querySelector('canvas');
  if(!copy){copy=makeCanvas(620);box.replaceChildren(copy)}
  const ctx=copy.getContext('2d');
  ctx.globalCompositeOperation='copy';ctx.drawImage(art,0,0,620,620)
 }
 async function show(item){
  paper.dataset.work=item.id;
  const key=item.id+'|'+(item.cover||'').length+'|'+(item.cover||'').slice(-65);
  if(key===signature)return imprint();
  signature=key;
  const epoch=++ticket;
  cancelAnimationFrame(frame);commit=null;
  const existing=paper.lastElementChild;
  let img;
  if(!cache.has(key)){
   if(item.cover){img=new Image();if(/^https:/.test(item.cover))img.crossOrigin='anonymous';img.src=item.cover;try{await img.decode()}catch{img=null}}
   if(epoch!==ticket)return;
   await new Promise(resolve=>requestAnimationFrame(resolve));
   if(epoch!==ticket)return;
   cache.set(key,print(item,img));
   if(cache.size>3)cache.delete(cache.keys().next().value)
  }
  if(epoch!==ticket)return;
  const {src,wet,n,w}=cache.get(key),canvas=makeCanvas(w),output=canvas.getContext('2d');
  canvas.dataset.work=item.id;
  if(existing)paper.replaceChildren(existing,canvas);else paper.append(canvas);
  const mask=makeCanvas(n),overlay=mask.getContext('2d'),pixels=overlay.createImageData(n,n);
  const finish=()=>{
   if(epoch!==ticket)return;
   cancelAnimationFrame(frame);
   output.globalCompositeOperation='source-over';output.drawImage(src,0,0);
   paper.replaceChildren(canvas);paper.dataset.ready=item.id;commit=null;imprint()
  };
  commit=finish;
  if(still()||document.hidden)return finish();
  const start=performance.now(),duration=existing?800:1490;
  function animate(now){
   if(epoch!==ticket)return;
   const t=limit((now-start)/duration);
   if(t>=1||still()||document.hidden)return finish();
   const radius=(1-Math.pow(1-t,2.32))*1.33-.09;
   for(let k=0;k<wet.length;k++){
    const d=(radius-wet[k])/.31;
    pixels.data[k*4+3]=Math.min(255,216*ease(d)+39*ease(3*d+1.1))
   }
   overlay.putImageData(pixels,0,0);
   output.globalCompositeOperation='source-over';output.drawImage(src,0,0);
   output.globalCompositeOperation='destination-in';output.drawImage(mask,0,0,w,w);imprint();
   frame=requestAnimationFrame(animate)
  }
  animate(start)
 }
 function settle(){if(still()||document.hidden)commit?.()}
 document.addEventListener('visibilitychange',settle);osMotion.addEventListener('change',settle);
 return {show,settle,clear(){ticket++;cancelAnimationFrame(frame);signature='';cache.clear();commit=null;paper.replaceChildren()}}
})();
