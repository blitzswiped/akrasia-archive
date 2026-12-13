// Each print has a dry core and a translucent second impression along its wet edge.
// Build once from the four actual covers. Touch and keyboard can also bring one forward.
const mural=(()=>{
 const wall=document.querySelector('#mural');
 const sheets=[],areas=[];
 let mounted='',run=0,focus=-1,originX=.5,originY=.5,frame=0;
 const makeup=[
  // centre of the print, elliptical reach, contrast, black point, pigment
  [.48,.54,.48,.36,1.44,26,1.0],
  [.53,.48,.45,.5,1.13,10,1],
  [.54,.42,.52,.31,1.12,49,.71],
  [.47,.55,.43,.42,1.38,35,1.0]
 ];
 function pigment(image,slot){
  const size=innerWidth>850?880:610;
  const sheet=makeCanvas(size),c=sheet.getContext('2d',{willReadFrequently:true});
  const [ox,oy,rx,ry,gain,black,power]=makeup[slot];
  c.imageSmoothingQuality='high';
  c.drawImage(image,0,0,size,size);
  const raw=c.getImageData(0,0,size,size).data,base=c.createImageData(size,size),edge=c.createImageData(size,size);
  const seed=1351+slot,noise=fibre(seed),random=rng(seed);
  const m=224,map=new Float32Array(m*m),wet=new Float32Array(m*m);
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
   const x=i/m,y=j/m,a=noise(x*4,y*5),b=noise(x*10+2*a,y*14+a),d=noise(x*30+4*b,y*35+b);
   const ripple=noise(x*78+d*4,y*76+d*4);
   const k=i+j*m;
   map[k]=a*.4+b*.23+d*.125+ripple*.068;
   wet[k]=Math.hypot((x-ox)/rx,(y-oy)/ry)+map[k]*.78
  }
  const body=base.data,rim=edge.data;
  const area=areas[slot]=new Uint8Array(96*96);
  for(let i=0;i<size*size;i++){
   const x=i%size,y=(i-x)/size,u=x/size,v=y/size;
   const k=Math.floor(u*m)+Math.floor(v*m)*m;
   const radius=wet[k]+.031*(random()-.5),fade=ease((radius-.47)/.48);
   const dx=Math.round(map[k]*fade*size*.10),dy=Math.round(map[k]*fade*size*.18);
   const p=4*(Math.max(0,Math.min(x+dx,size-1))+size*Math.max(0,Math.min(y+dy,size-1)));
   const light=raw[p]*.29+raw[p+1]*.59+raw[p+2]*.12;
   const tone=(light-black)*gain;
   const grit=(random()+random()-1)*(19+Math.max(0,tone)*.36);
   const cut=ease(Math.min(x,y,size-x,size-y)/(.096*size));
   const pool=ease((1.04-radius)/.53)*.85+ease((.94-radius)/.055)*.15;
   const paint=Math.max(0,tone+grit)*power;
   const trace=Math.max(0,1-Math.abs(radius-.915)*46)+.53*Math.max(0,1-Math.abs(radius-1.075)*74);
   const j=i*4;
   // Preserve the cover's chroma beneath the monochrome print.
   for(let channel=0;channel<3;channel++)body[j+channel]=paint+(raw[p+channel]-light)*power;
   body[j+3]=255*pool*cut;
   area[Math.floor(v*96)*96+Math.floor(u*96)]=body[j+3];
   for(let channel=0;channel<3;channel++)rim[j+channel]=Math.max(0,body[j+channel]+27+grit)+trace*65;
   rim[j+3]=255*cut*ease((1.22-radius)/.28)*fade*(.55+trace*.28)
  }
  c.putImageData(base,0,0);
  const stain=makeCanvas(size);
  stain.getContext('2d').putImageData(edge,0,0);
  return {sheet,stain,wet,m,size}
 }
 function develop(el,img,i,animate){
  const {sheet,stain,wet,m,size}=pigment(img,i);
  const proof=makeCanvas(size),ctx=proof.getContext('2d'),mask=makeCanvas(m),a=mask.getContext('2d'),alpha=a.createImageData(m,m);
  el.replaceChildren(stain,proof);
  const start=performance.now()+[150,0,240,340][i];
  const draw=now=>{
   if(!el.isConnected)return;
   const t=animate&&!still()&&!document.hidden?limit((now-start)/1580):1;
   if(t>0&&t<1){
    const r=(1-Math.pow(1-t,2.7))*1.72-.12;
    for(let n=0;n<wet.length;n++)alpha.data[n*4+3]=255*ease((r-wet[n])/.38);
    a.putImageData(alpha,0,0);
    ctx.globalCompositeOperation='copy';ctx.drawImage(sheet,0,0);
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0,size,size)
   }
   if(t<1){requestAnimationFrame(draw);return}
   el.replaceChildren(stain,sheet);el.classList.add('printed')
  };
  draw(performance.now())
 }
 async function mount(items){
  const key=items.map(x=>x.id+':'+x.cover.length+':'+x.cover.slice(-55)).join('|');
  if(mounted===key)return;
  const first=!mounted;mounted=key;
  const gen=++run;
  wall.replaceChildren();sheets.length=0;areas.length=0;
  for(const [i,item] of items.entries()){
   const el=document.createElement('div');
   el.className='print print'+i;el.dataset.work=item.id;
   sheets.push(el);wall.append(el);
   const fallback=()=>{
    if(gen!==run)return;
    const page=makeCanvas(480),ctx=page.getContext('2d');
    ctx.fillStyle='#111';ctx.fillRect(0,0,480,480);
    ctx.fillStyle='#ddd';ctx.textAlign='center';ctx.font='bold 112px Akrasia, sans-serif';
    ctx.fillText(title(item),240,265,390);
    develop(el,page,i,first)
   };
   if(!item.cover){fallback();continue}
   const img=new Image();if(/^https:/.test(item.cover))img.crossOrigin='anonymous';img.src=item.cover;
   img.decode().then(()=>requestAnimationFrame(()=>{
    if(gen===run)develop(el,img,i,first)
   })).catch(fallback)
  }
 }
 function emphasize(i){
  if(focus===i)return;
  focus=i;
  wall.classList.toggle('inspecting',i>=0);
  sheets.forEach((el,j)=>el.classList.toggle('litPrint',i===j))
 }
 // Match the irregular print edges, including overlaps, without reading canvas pixels on each move.
 function hit(x,y){
  for(const i of [3,1,0,2]){
   if(!areas[i])continue;
   const box=sheets[i].getBoundingClientRect();
   const u=Math.floor((x-box.left)*96/box.width),v=Math.floor((y-box.top)*96/box.height);
   if(u>=0&&u<96&&v>=0&&v<96&&areas[i][v*96+u]>52)return i
  }
  return -1
 }
 function drift(event){
  if(still()||document.hidden||modal.open||ui.scene!=='home')return;
  originX=event.clientX/innerWidth-.5;originY=event.clientY/innerHeight-.5;
  if(!frame)frame=requestAnimationFrame(()=>{
   frame=0;
   for(const [i,el] of sheets.entries()){
    const offset=[-17,12,-9,19][i];
    el.style.setProperty('--mx',originX*offset+'px');el.style.setProperty('--my',originY*offset+'px')
   }
  })
 }
 document.addEventListener('pointermove',drift,{passive:true});
 document.addEventListener('pointerdown',drift,{passive:true});
 return {mount,emphasize,hit}
})();
