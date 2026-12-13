const $=(q,p=document)=>p.querySelector(q), $$=(q,p=document)=>Array.from(p.querySelectorAll(q));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const clock=n=>Math.floor((n||0)/60)+':'+pad(Math.floor((n||0)%60));
const when=(d,day=true)=>d?new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:day?'numeric':undefined,year:'numeric'}).toLowerCase():'undated';
const icons={
 play:'M6 3L21 12L6 21Z',pause:'M5 4H10V20H5ZM14 4H19V20H14Z',prev:'M4 4H6V20H4ZM20 4L7 12 20 20Z',next:'M18 4H20V20H18ZM4 4L17 12 4 20Z',
 right:'M3 12H21M14 5L21 12 14 19',left:'M21 12H3M10 5L3 12 10 19',out:'M5 19L19 5M6 5H19V18',
 up:'M6 15L12 9 18 15',down:'M6 9L12 15 18 9',cross:'M5 5L19 19M19 5L5 19',
 search:'M17.1 10.1A7 7 0 1 1 3.1 10.1A7 7 0 1 1 17.1 10.1M15.5 15.5L21 21',menu:'M2 8H22M2 16H22',
 more:'M4 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2M12 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2M20 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2',
 edit:'M4 16L16 4Q17 3 18 4L20 6Q21 7 20 8L8 20L3 21ZM14 6L18 10',
 queue:'M3 6H20M3 12H20M3 18H14',plus:'M4 12H20M12 4V20',sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
 mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
 loop:'M3 13V10Q3 6 7 6H20M16 2L20 6 16 10M21 11V14Q21 18 17 18H4M8 14L4 18 8 22',
 disc:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M14.5 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M6 11Q7 7 11 6M13 18Q17 17 18 13'
};
const glyph=(k,w=21)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="${['play','pause','next','prev'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><path d="${icons[k]}"/></svg>`;
const btn=(cmd,label,html=esc(label),key='',cls='')=>`<button type="button" data-cmd="${cmd}" data-key="${esc(key)}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${html}</button>`;
const ib=(cmd,label,icon,key='',size=21,cls='')=>btn(cmd,label,glyph(icon,size),key,'icon '+cls);
const micro=t=>`<span class="micro">${esc(t)}</span>`;
const dots=`<span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
const A=$('#audio'),main=$('#main'),modal=$('#dialog'),dock=$('#dock');
const connected=$('#data').hasAttribute('data-connected');
let archive;
const library=JSON.parse($('#data').textContent),names=['unlock','ucla','a train let me down','how much?','saving','pressed'];
const byId=id=>archive?.lookup(id)||library.find(item=>item.id===id);
const originalName=name=>library.find(x=>x.name.toLowerCase()===name);
const selection=names.map(originalName).filter(Boolean);
const eraItems=['a train let me down','come back'].map(originalName).filter(Boolean);
let total=library.reduce((a,x)=>x.versions.length+a,0);
const selectionIDs=selection.map(x=>x.id);
const ui={scene:'home',previous:'home',panel:'',search:'',filter:'all',order:'recent',limit:40,admin:false};
const player={item:null,v:null,list:[],ticket:0,error:'',pending:false};
const setting='akrasia.ink.proof.v1';
function prefs(){try{return JSON.parse(localStorage.getItem(setting)||'{}')}catch{return {}}}
const drafts=connected?{}:prefs();
const proof=item=>archive?archive.info(selected(item)):drafts[item.id]||{};
const title=item=>proof(item).title||item.name;
const skin=item=>archive?archive.skin(item,selected(item)):proof(item).art?{...item,cover:proof(item).art}:item;
const dateRange=item=>[item.versions.at(-1).date,item.versions[0].date].filter(Boolean);
const current=()=>selection[0]||prints[0];
const newest=item=>item.versions[0];
const selected=item=>player.item===item?player.v:newest(item);
const versions=item=>item.versions.length+' version'+(item.versions.length===1?'':'s');
const isPlaying=item=>player.item===item&&!A.paused;
let noticeTimer,routeToken=0;
function status(t){clearTimeout(noticeTimer);$('#status').textContent=t;noticeTimer=setTimeout(()=>$('#status').textContent='',3600)}
const empty=(text,inner='')=>`<div class="empty"><p>${esc(text)}</p>${inner}</div>`;
function cover(item,cls=''){
 const pic=skin(item).cover;
 const bars=selected(item).peaks;
 return `<span class="cover ${cls}" data-work="${esc(item.id)}">${pic?`<img alt="" src="${esc(pic)}" draggable="false"/>`:`<svg viewBox="0 0 100 100" aria-hidden="true">${bars.filter((_,i)=>i%5===0).map((y,i)=>`<path d="M${6+i*2} ${50-y/3}v${y*2/3}" stroke="currentColor"/>`).join('')}</svg>`}</span>`
}
function headline(text,tag='h1'){
 const n=Math.max(1,Math.min(2.65,Math.max(...text.split(' ').map(t=>t.length/7),text.length/15)));
 return `<${tag} class="display" style="--length:${n}"><span>${esc(text)}</span></${tag}>`
}
const listen=(item,cls='')=>ib('listen',(isPlaying(item)?'pause ':'play ')+title(item),isPlaying(item)?'pause':'play',item.id,cls==='minor'?16:25,'start '+cls);
function wave(item){
 const v=selected(item),count=116;
 let d='';
 for(let i=0;i<count;i++){
  const h=v.peaks.length?Math.max(1,Math.round(v.peaks[Math.floor(i*v.peaks.length/count)]*.275)):1;
  d+=`M${i*4+2} ${30-h}v${2*h}`
 }
 const path=`<svg viewBox="0 0 464 60" preserveAspectRatio="none" aria-hidden="true"><path stroke="currentColor" stroke-width="2.1" d="${d}"/></svg>`;
 return `<div class="wave" data-track="${item.id}">${path}<span>${path}</span><input type="range" class="scrub" aria-label="seek in ${esc(title(item))}" min="0" max="1000" value="0"></div>`
}
function era(){
 const a=eraItems[0],b=eraItems[1];
 return `<article class="chapter">
 <div class="eraLead">
 <div>${micro('chapter 01   /   apr 28 — may 07, 2026')}
 <h1>before<br>akrasia</h1>
 <p>“${esc(a.name)}” and “${esc(b.name)}” both began here, before the idea for the album akrasia.</p>
 <div class="chapterActions">${btn('first','listen to the first draft',glyph('play',15)+' hear the first draft',a.id,'under')}${btn('scroll','explore recordings','recordings '+glyph('down',16),'','under')}</div>
 </div>
 </div>
 <section class="eraItems" id="eraItems"><div class="spread">${micro('first sessions')}${micro('02 songs')}</div>
 ${eraItems.map((item,i)=>{
  const first=item.versions.at(-1),last=newest(item),initial=item.versions.filter(v=>v.date&&v.date<='2026-05-07');
  return `<section class="session"><div>${btn('open',title(item),cover(item),item.id,'sessionArt')}</div><div>
  ${micro('first take   /   '+when(first.date))}
  <h2>${esc(title(item))}</h2>
  <p>${initial.length} ${initial.length===1?'take':'takes'} in this chapter. ${versions(item)} through ${when(last.date)}.</p>
  <div class="sessions">${initial.map(v=>btn('eraTake','play v'+v.n,`<span>v${v.n}</span>`,item.id+':'+v.n)).join('')}</div>
  ${btn('takes','all versions','explore all versions '+glyph('out',16),item.id,'under')}${ui.admin?ib('edit','edit recording','edit',item.id,17):''}</div></section>`
 }).join('')}</section></article>`
}
const artKey='akrasia.cover.preference.v1';
let artMode='';
try{artMode=localStorage.getItem(artKey)||''}catch{}
function artSwitch(item){
 if(!skin(item).cover)return micro('now playing');
 return `<div class="artSwitch" role="group" aria-label="artwork view">${btn('viewArt','original',undefined,'original')}<span aria-hidden="true">/</span>${btn('viewArt','ink',undefined,'ink')}</div>`
}
function sleeve(item){
 const src=skin(item).cover;
 return src?`<div class="sleeve">${btn('art','enlarge original artwork',`<img alt="${esc(title(item))} cover" src="${esc(src)}" draggable="false">`,item.id)}</div>`:''
}
function syncArtwork(){
 const art=$('.sleeve'),show=!!art&&(artMode==='original'||artMode!=='ink'&&player.heard);
 document.body.classList.toggle('showOriginal',!!show);
 if(!art)return;
 art.inert=!show;
 for(const b of $$('.artSwitch button'))b.setAttribute('aria-pressed',String((b.dataset.key==='original')===!!show))
}
function playing(){
 const item=player.item;
 if(!item)return empty('Choose a recording to listen.',`<a href="#songs">browse songs ${glyph('right',18)}</a>`);
 const v=player.v;
 return `<section class="listening"><div class="playerTop">${btn('min','minimize',glyph('down',23)+' minimize','','under')}${artSwitch(item)}${!connected||ui.admin?ib('edit','edit this recording','edit',item.id,18):''}</div>
 ${sleeve(item)}<div class="controls">
 <div class="kicker">${dots}${micro('angel   /   '+when(v.date))}</div>
 ${headline(title(item))}
 <div class="spread">
 ${btn('takes','choose version','v'+v.n+' <span>of '+item.versions[0].n+'</span> '+glyph('down',19),item.id,'revSelect')}
 ${btn('details','recording details','recording details '+glyph('out',16),item.id,'under')}
 </div>
 <div class="progress">${wave(item)}<div class="spread"><span class="time" data-elapsed>0:00</span><span class="time" data-duration>${clock(v.duration)}</span></div></div>
 <div class="transport">${ib('loop','repeat recording','loop','',20,A.loop?'lit':'')}<div>${ib('prev','previous song','prev','',23)}${listen(item)}${ib('next','next song','next','',23)}</div>${ib('queue','queue','queue','',23)}</div>
 <div class="secondary">${btn('lyrics','lyrics','lyrics',item.id,'under')}${btn('notes','notes','notes',item.id,'under')}${btn('art','original artwork','artwork',item.id,'under')}${ib('mute','toggle sound',A.muted?'mute':'sound','',19)}</div>
 </div></section>`
}
function updateDock(){
 const item=player.item;
 dock.hidden=!item||ui.scene==='playing';
 document.body.classList.toggle('docked',!dock.hidden);
 if(dock.hidden){dock.replaceChildren();return}
 dock.innerHTML=`<a class="now" href="#playing">${cover(item)}<span><strong>${esc(title(item))}</strong>${micro('angel  /  v'+player.v.n)}</span></a>
 <div class="transport">${ib('prev','previous song','prev','',17)}${listen(item,'minor')}${ib('next','next song','next','',17)}</div>
 <div class="needle"><span data-elapsed class="time"></span>${wave(item)}<span data-duration class="time">${clock(player.v.duration)}</span></div>
 <div class="miniTools">${ib('queue','queue','queue')}${ib('expand','open player','up')}${ib('stop','stop and close','cross','',19)}</div>`
}
function tick(){
 const t=A.currentTime||0,v=player.v;
 for(const x of $$('.wave')){
  const same=player.item?.id===x.dataset.track;
  const percentage=same?t/(A.duration||v.duration||1):0;
  x.style.setProperty('--played',100*percentage+'%');
  const input=$('input',x);
  input.value=1000*percentage;input.setAttribute('aria-valuetext',clock(same?t:0))
 }
 $$('[data-elapsed]').forEach(el=>el.textContent=clock(t));
 if(Number.isFinite(A.duration))$$('[data-duration]').forEach(el=>el.textContent=clock(A.duration));
 if(player.item&&!A.paused&&!still()){
  const amp=v.peaks[Math.floor(v.peaks.length*t/(A.duration||v.duration||1))]||0;
  $('#paper').style.setProperty('--intensity',amp/100)
 }
 archive?.tick(t);
 const active=$$('[data-cue]').filter(b=>+b.dataset.cue<=t).at(-1);
 $$('[data-cue]').forEach(b=>b.classList.toggle('current',b===active))
}
function state(){
 document.body.classList.toggle('running',!A.paused);
 syncPigment();syncArtwork();archive?.sync();
 $$('[data-cmd=sample]').forEach(el=>{
  const [item,v]=splitKey(el.dataset.key);
  const active=isPlaying(item)&&player.v===v;
  if(!el.dataset.original)el.dataset.original=el.getAttribute('aria-label');
  const name=el.dataset.original.replace(/^play /,active?'pause ':'play ');
  el.setAttribute('aria-label',name);el.title=name;
  el.classList.toggle('audition',active);
  const icon=$('svg',el);
  if(icon)icon.outerHTML=glyph(active?'pause':'play',16)
 });
 $$('[data-cmd=listen]').forEach(el=>{
  const item=byId(el.dataset.key),active=isPlaying(item);
  const busy=player.pending&&player.item===item;
  el.classList.toggle('busy',busy);
  const label=(active?'pause ':'play ')+title(item);el.title=label;el.setAttribute('aria-label',label);
  el.innerHTML=glyph(active?'pause':'play',el.classList.contains('minor')?16:25)
 });tick()
}
function visit(scene){
 if(location.hash==='#'+scene)render();
 else{history.pushState(null,'','#'+scene);render()}
}
// Carry the same play control between listening, the entrance and the dock.
function playControl(){
 if(!player.item)return null;
 return $('.controls .start')||$('#dock .start')||$('.row[data-item="'+player.item.id+'"] .start')
}
function render(){
 const target=location.hash.slice(1)||'home';
 if(target==='playing'&&ui.scene!=='playing')ui.lastScroll=scrollY;
 if(archive&&!archive.ready())return;
 const scene=archive?archive.before(target):['home','songs','playing','era'].includes(target)?target:'home';
 if(scene!==ui.scene&&ui.scene!=='playing')ui.previous=ui.scene;
 const changed=scene!==ui.scene||!main.firstChild;
 const resume=ui.scene==='playing'&&scene===ui.previous&&changed;
 const transfer=changed&&!still()&&((ui.scene==='playing')!==(scene==='playing'));
 const origin=transfer&&playControl()?.getBoundingClientRect();
 ui.scene=scene;
 if(modal.open)modal.close();
 const id=++routeToken;
 document.body.dataset.scene=scene;
 mast();
 mural.emphasize(-1);
 if(scene==='home')mural.mount(prints.map(skin));
 else if(scene==='playing'&&player.item)painting.show(skin(player.item));
 else if(!connected&&scene==='era')painting.show(skin(eraItems[0]));
 main.innerHTML=archive?.page(scene)??({home,songs,era,playing})[scene]();
 if(scene==='songs')results();
 document.title=(scene==='playing'&&player.item?title(player.item)+' · ':'')+signatureText();
 updateDock();state();
 archive?.after(scene);
 if(changed){
  window.scrollTo(0,resume&&scene!=='home'?ui.lastScroll||0:0);main.focus({preventScroll:true});
  main.classList.remove('enter','transfer');void main.offsetHeight;
  const next=origin&&playControl();
  if(next&&origin.bottom>0&&origin.top<innerHeight){
   main.classList.add('transfer');
   const dest=next.getBoundingClientRect(),dx=origin.x-dest.x+(origin.width-dest.width)/2,dy=origin.y-dest.y+(origin.height-dest.height)/2;
   next.animate([{transform:`translate(${dx}px,${dy}px) scale(${origin.width/dest.width})`},{transform:'none'}],{duration:675,easing:'cubic-bezier(.22,.87,.22,1)'})
  }
  main.classList.add('enter');setTimeout(()=>{if(id===routeToken)main.classList.remove('enter','transfer')},900)
 }else main.classList.remove('enter','transfer');
}
function stepPrint(n){
 const markers=$$('.point');
 if(!markers.length)return;
 const active=markers.indexOf(document.activeElement);
 const i=active<0?n>0?0:markers.length-1:(active+n+markers.length)%markers.length;
 markers[i].focus({preventScroll:true});mural.emphasize(i)
}
function compare(n){
 browse.pair=(browse.pair+n+pairs.length)%pairs.length;
 const box=$('#comparison');
 box.innerHTML=pairView();
 const item=chosenPair();
 browse.routes[0]=item.id;
 painting.show(skin(item));state();
 if(!still())box.animate([{opacity:.4,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:350});
 $(n<0?'[data-cmd=pairPrev]':'[data-cmd=pairNext]',box).focus({preventScroll:true})
}
function routeQueue(){
 return ui.scene==='songs'?browse.routes:ui.scene==='era'?eraItems.map(x=>x.id):[...new Set([...selectionIDs,...prints.map(x=>x.id)])]
}
function playVersion(k,inspect=false,compareHere=false){
 const [item,v]=splitKey(k),same=item===player.item;
 if(same&&player.v===v){
  if(inspect)navigatePlayer();
  else {toggle();if(!compareHere&&ui.scene!=='playing'&&!A.paused)navigatePlayer()}
  return
 }
 start(item,v,{queue:routeQueue(),at:same?A.currentTime:0,paused:inspect,open:!compareHere})
}
function navigatePlayer(){
 if(ui.scene!=='playing')visit('playing');
}
async function start(item,v=newest(item),{queue,at=0,paused=false,open=true}={}){
 const ticket=++player.ticket;
 const swap=player.item===item;
 if(!swap)player.heard=false;
 A.pause();player.item=item;player.v=v;player.pending=true;player.error='';
 if(queue){
  if(queue!==player.list){
   player.takes=new Map();
   if(ui.scene==='songs'&&(browse.month||criteria().rev!==null))for(const id of queue)player.takes.set(id,matchesFor(byId(id))[0])
  }
  player.list=[...new Set(queue)]
 }
 if(!player.list.includes(item.id))player.list.unshift(item.id);
 A.removeAttribute('src');
 if(archive)A.load();
 if(modal.open)modal.close();
 if(open&&ui.scene!=='playing')navigatePlayer();
 else if(ui.scene==='playing'){
  if(!swap||archive)painting.show(skin(item));else if(!still())$('#paper').animate([{filter:'brightness(1)'},{filter:'brightness(1.18)',offset:.32},{filter:'brightness(1)'}],{duration:750});
  const persist=$('.controls'),focus=document.activeElement?.dataset.cmd;
  if(persist){
   const next=document.createElement('div');next.innerHTML=playing();
   main.classList.remove('enter','transfer');
   if(!swap||archive){
    $('.playerTop').replaceWith($('.playerTop',next));
    $('.sleeve')?.remove();
    const art=$('.sleeve',next);
    if(art)persist.before(art)
   }
   document.title=title(item)+' · '+signatureText();
   persist.replaceWith($('.controls',next));
   state();
   if(!still())$(swap?'.progress':'.controls').animate([{transform:'translateY(9px)',opacity:.36},{transform:'translateY(0)',opacity:1}],{duration:280});
   if(focus)$(`.controls [data-cmd="${focus}"]`)?.focus({preventScroll:true})
  }else render()
 }else refreshSelection();
 try{
  const ref=archive?await archive.source(v):v.ref;
  if(ticket!==player.ticket)return;
  if(!ref)throw Error('Missing file');
  A.src=ref;
  if(at>0)A.addEventListener('loadedmetadata',()=>{if(player.ticket===ticket)A.currentTime=at<A.duration?at:0},{once:true});
  if(paused){A.load();player.pending=false;state()}
  else await A.play()
 }catch(err){
  if(player.ticket!==ticket||err.name==='AbortError')return;
  player.pending=false;player.error=err.name==='NotAllowedError'?'Press play to resume.':'This file could not be opened. Choose another take.';
  status(player.error);state()
 }
}
function refreshSelection(){
 if(ui.scene==='songs'&&!$('.compare'))results();
 updateDock();state()
}
function stop(){
 ++player.ticket;A.pause();A.removeAttribute('src');A.load();
 player.item=player.v=null;player.pending=false;player.list=[];refreshSelection()
}
function step(n,auto=false){
 const q=player.list,i=q.indexOf(player.item?.id)+n;
 if(!q.length||auto&&(i>=q.length||archive?.autoplay()===false))return;
 const next=byId(q[(i+q.length)%q.length]);
 start(next,player.takes?.get(next.id)||newest(next),{open:false})
}
A.addEventListener('playing',()=>{player.pending=false;player.heard=true;heard();archive?.heard(player.v);state()});
A.addEventListener('pause',state);
A.addEventListener('timeupdate',tick);A.addEventListener('durationchange',tick);
A.addEventListener('ended',()=>step(1,true));
A.addEventListener('error',()=>{if(A.getAttribute('src')){player.pending=false;player.error='Recording unavailable.';state();status('Recording unavailable. Try another version.')}});
function toggle(){
 if(!player.item)return;
 if(A.paused&&(!A.getAttribute('src')||A.error))return start(player.item,player.v,{open:false});
 if(A.paused)A.play().catch(()=>status('Cannot play this take. Try a different version.'));
 else A.pause()
}
function playItem(item,autoplay=true){
 if(player.item===item){if(autoplay)toggle();else navigatePlayer();return}
 const q=routeQueue();
 start(item,selected(item),{queue:q,paused:!autoplay,open:true})
}
function panel(label,content,mode=''){
 if(archive)content=archive.panel(content);
 const was=modal.open;
 modal.className=mode;
 modal.innerHTML=`<div class="panelTop"><h2 id="${connected?'inkDialogTitle':'dialogTitle'}">${esc(label)}</h2>${ib('close','close','cross')}</div><div class="panelBody">${content}</div>`;
 syncPigment();
 if(!was)modal.showModal();
 modal.scrollTop=0;
 $('.panelTop button',modal).focus({preventScroll:true})
}
function takes(item,list=item.versions){
 ui.panel=item.id;
 const v=selected(item);
 panel('versions',`<h3>${esc(title(item))}</h3><p class="hint">Choose a take to hear the same moment in another recording.</p>
 ${list===item.versions?'':btn('takes','show all versions','all '+versions(item)+' '+glyph('right',16),item.id,'under')}<div class="takes">${list.map((x,i)=>`<button type="button" data-cmd="revision" data-key="${x.n}" aria-label="version ${x.n}" ${v===x?'aria-current="true"':''}><span>v${x.n}</span><span>${when(x.date)}</span><small>${clock(x.duration)}</small>${v===x?dots:glyph('right',17)}</button>`).join('')}</div>`);
 const chosen=$('[aria-current]',modal);
 if(chosen&&chosen.offsetTop>modal.clientHeight*.7)chosen.scrollIntoView({block:'center'})
}
function details(item){
 const d=proof(item);
 panel('recording details',`<div class="identity">${cover(item)}<div><h3>${esc(title(item))}</h3>${micro(versions(item))}</div></div>
 <dl><dt>artist</dt><dd>angel</dd><dt>first take</dt><dd>${when(item.versions.at(-1).date)}</dd><dt>latest</dt><dd>${when(newest(item).date)}</dd>${d.credits||item.credits?`<dt>credits</dt><dd>${esc(d.credits??item.credits)}</dd>`:''}</dl>
 ${d.context?`<p class="copy">${esc(d.context)}</p>`:''}
 <div class="menu">${btn('takes','versions','versions '+glyph('right',17),item.id)}${btn('edit','edit recording','edit recording '+glyph('edit',17),item.id)}${!connected&&eraItems.includes(item)?'<a href="#era">before akrasia ↗</a>':''}</div>`)
}
function drawer(){
 panel('queue',player.list.map((id,i)=>`<div class="queueRow ${player.item.id===id?'active':''}">${btn('queued',title(byId(id)),cover(byId(id))+`<span>${esc(title(byId(id)))}</span>`,id)}${i?ib('raise','move up','up',id,18):''}${player.item.id!==id?ib('drop','remove from queue','cross',id,17):dots}</div>`).join(''))
}
function more(item){
 panel(title(item),`<div class="menu">${browse.month&&ui.scene==='songs'?btn('monthVersions','versions in '+monthName(browse.month,true),undefined,item.id):''}${btn('open','open recording',undefined,item.id)}${btn('takes','versions',undefined,item.id)}${btn('add','add to queue',undefined,item.id)}${btn('edit','edit recording',undefined,item.id)}</div>`)
}
function menu(){
 const doors=[['home','home'],['songs','songs'],['era','eras']];
 if(player.item)doors.push(['playing','now playing']);
 panel(signatureText(),`<div class="routes">${doors.map(([k,t],i)=>`<a href="#${k}" ${ui.scene===k?'aria-current="page"':''}>${micro(pad(i+1))} <span>${t}</span>${glyph('out',21)}</a>`).join('')}</div>
 <div class="options">${btn('search','search songs',glyph('search',18)+' search songs')}${btn('studio',ui.admin?'leave studio preview':'studio preview')}${btn('motion',still()?'motion reduced':'reduce motion')}</div>`,'map');
}
function lines(item){
 const content=proof(item).lyrics||'';
 panel('lyrics',content?`<div class="lyrics">${content.split('\n').map(l=>{
  const m=l.match(/^\[(\d+):([\d.]+)\]\s*(.*)/);
  return m?`<button type="button" data-cmd="cue" data-cue="${60*+m[1]+Number(m[2])}">${esc(m[3])}</button>`:`<p>${esc(l)}</p>`
 }).join('')}</div>`:empty(connected?'No lyrics for this recording.':'Lyrics are unavailable in this backup.',btn('edit','add draft lyrics','add draft lyrics',item.id)));
 tick()
}
function editor(item){
 const d=proof(item);
 const form=`<form id="editor"><p class="hint">Studio preview · changes stay in this browser.</p>
 <div class="editorHero">${cover(item,'artPreview')}<div>${micro('recording / '+versions(item))}<h3>${esc(title(item))}</h3><label class="choose">choose artwork<input type="file" accept="image/png,image/jpeg,image/webp" name="art"></label></div></div>
 <label>title<input name="title" maxlength="120" required value="${esc(title(item))}"></label>
 <label>credits<input name="credits" maxlength="600" placeholder="name, role" value="${esc(d.credits??item.credits)}"></label>
 <label>recording notes<textarea name="context" rows="4" maxlength="8000" placeholder="what changed in the studio?">${esc(d.context)}</textarea></label>
 <details><summary>lyrics</summary><label>plain text or [mm:ss] lines<textarea name="lyrics" rows="6" maxlength="40000">${esc(d.lyrics)}</textarea></label></details>
 <p id="error" role="alert"></p><div class="saveBar">${drafts[item.id]?btn('discard','discard draft',undefined,item.id,'under'):btn('close','cancel',undefined,'','under')}<button class="save">save preview</button></div></form>`;
 panel('edit recording',form,'editor');
 const f=$('#editor'),out=$('#error');
 let art=d.art||'',valid=true;
 f.elements.title.oninput=()=>$('.editorHero h3').textContent=f.elements.title.value||item.name;
 f.elements.art.onchange=async()=>{
  const file=f.elements.art.files[0];if(!file)return;
  out.textContent='';valid=false;
  try{
   if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>1500000)throw Error('Choose a JPG, PNG or WebP under 1.5 MB.');
   const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read that file.'));reader.readAsDataURL(file)});
   const img=new Image();img.src=value;await img.decode();art=value;
   $('.artPreview',f).replaceChildren(img);valid=true
  }catch(e){out.textContent=e.message}
 };
 f.onsubmit=e=>{
  e.preventDefault();const {title,credits,context,lyrics}=Object.fromEntries(new FormData(f));
  if(!title.trim()||!valid){out.textContent='Check the title and artwork before saving.';return}
  const data={title:title.trim(),credits,context,lyrics,art};
  try{localStorage.setItem(setting,JSON.stringify({...drafts,[item.id]:data}))}catch{out.textContent='There is no room to save this draft. Try smaller artwork or allow site storage.';return}
  drafts[item.id]=data;modal.close();render();status('saved to this browser')
 }
}
const commands={
 viewArt(mode){
  artMode=mode;
  try{localStorage.setItem(artKey,mode)}catch{}
  syncArtwork()
 },
 listen:id=>playItem(byId(id)),open:id=>playItem(byId(id),false),
 collection:view=>navigateCollection(view,view==='calendar'?[...calendar.keys()].sort().at(-1):''),
 month(k){browse.year=k.slice(0,4);navigateCollection('calendar',k)},
 monthVersions:id=>takes(byId(id),calendar.get(browse.month).items.get(id)),
 sample:(key,el)=>playVersion(key,false,el.classList.contains('choice')),inspect:key=>playVersion(key,true),
 pairNext:()=>compare(1),pairPrev:()=>compare(-1),
 forget(){browse.recent=[];try{localStorage.removeItem(historyKey)}catch{}results();state()},
 search(){navigateCollection('discover');$('#search').focus({preventScroll:true})},
 clear(){ui.filter='all';ui.search='';ui.limit=32;browse.group='';$('#search').value='';results();state();$('#search').focus()},
 filter(k){ui.filter=k;ui.limit=32;browse.group='';results();state();$('[data-cmd=filter][data-key="'+k+'"]').focus({preventScroll:true})},
 letter(k){browse.group=k;ui.limit=32;results();state();$('[data-cmd=letter][data-key="'+k+'"]').focus({preventScroll:true})},
 load(){const i=ui.limit;ui.limit+=32;results();state();$$('.rowTitle')[i]?.focus({preventScroll:true})},menu,close(){modal.close()},
 takes:id=>takes(byId(id)),more:id=>more(byId(id)),edit:id=>editor(byId(id)),details:id=>details(byId(id)),
 notes(id){const item=byId(id);panel('recording notes',`<div class="copy">${esc(proof(item).context||'No recording notes in the local backup.')}</div>${btn('edit','edit notes','edit notes '+glyph('edit',16),id,'under')}`)},
 lyrics:id=>lines(byId(id)),
 art(id){const item=byId(id);panel(title(item),cover(item,'fullArt')+micro(skin(item).cover?'cover artwork':'audio envelope'),'artwork')},
 cue(id,el){if(!Number.isFinite(+el.dataset.cue))return;A.currentTime=+el.dataset.cue;A.play().catch(()=>status('Unable to play this take.'))},
 discard(id){panel('discard this draft?',`<p>The original title, cover and notes will return. Your audio stays intact.</p><div class="saveBar">${btn('edit','cancel',undefined,id)}${btn('reset','discard',undefined,id,'save')}</div>`)},
 reset(id){delete drafts[id];localStorage.setItem(setting,JSON.stringify(drafts));modal.close();render();status('draft discarded')},
 studio(){ui.admin=!ui.admin;modal.close();mast();if(ui.admin)editor(player.item&&ui.scene==='playing'?player.item:ui.scene==='era'?eraItems[0]:ui.scene==='songs'?chosenPair():current());else render()},
 motion(){if(osMotion.matches){modal.close();return status('Motion is reduced by your device settings.')}document.documentElement.classList.toggle('still');painting.settle();modal.close();status(still()?'motion reduced':'motion enabled')},
 first:id=>start(byId(id),byId(id).versions.at(-1),{queue:eraItems.map(x=>x.id)}),
 eraTake(key){const [id,n]=key.split(':'),item=byId(id);start(item,item.versions.find(v=>v.n===+n),{queue:eraItems.map(x=>x.id)})},
 scroll(){$('#eraItems').scrollIntoView({behavior:still()?'instant':'smooth'})},
 revision(n){const item=byId(ui.panel),v=item.versions.find(x=>x.n===+n),same=player.item===item;
  if(same&&player.v===v){modal.close();return navigatePlayer()}
  start(item,v,{at:same?A.currentTime:0,paused:same?A.paused:false,queue:same?player.list:routeQueue()})
 },
 min:()=>visit(archive?.previous()||ui.previous),expand:navigatePlayer,prev:()=>step(-1),next:()=>step(1),stop,
 loop(id,el){A.loop=!A.loop;el.classList.toggle('lit',A.loop);el.setAttribute('aria-pressed',A.loop);status(A.loop?'repeat on':'repeat off')},
 mute(id,el){A.muted=!A.muted;el.innerHTML=glyph(A.muted?'mute':'sound',19)},
 queue:drawer,queued(id){start(byId(id),player.takes?.get(id)||selected(byId(id)),{queue:player.list})},
 add(id){modal.close();if(!player.item)start(byId(id),newest(byId(id)),{queue:[id],paused:true,open:false});else if(!player.list.includes(id))player.list.push(id);status('in queue')},
 raise(id){const q=player.list,i=q.indexOf(id);if(i>0)[q[i-1],q[i]]=[q[i],q[i-1]];drawer()},
 drop(id){player.list=player.list.filter(x=>x!==id);drawer()}
};
document.addEventListener('click',e=>{
 const link=e.target.closest('a'),el=e.target.closest('[data-cmd]');
 if(connected&&(e.defaultPrevented||!archive?.ready()||link?.target||link?.closest('#modal,.archivePage')))return;
 if(link){if(link.classList.contains('skip')){e.preventDefault();main.focus();return}if(modal.open)modal.close();if(link.hash&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(link.hash==='#songs')navigateCollection();else visit(link.hash.slice(1))}return}
 if(!el)return;
 const cmd=el.dataset.cmd;
 if(connected&&['discard','reset','studio','edit'].includes(cmd)&&!archive.permitted(cmd))return;
 if(Object.hasOwn(commands,cmd))commands[cmd](el.dataset.key,el)
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(connected&&el.closest('#modal,.archivePage'))return;
 if(el.id==='search'){
  if(!ui.search&&el.value){browse.month='';browse.view='discover';ui.filter='all';ui.order='recent'}
  ui.search=el.value;ui.limit=32;browse.group='';results();state()
 }
 if(el.id==='order'){ui.order=el.value;ui.limit=32;results();state();$('#order').focus({preventScroll:true})}
 if(el.id==='year'){browse.year=el.value;if(ui.scene==='home')render();else commands.month([...calendar.keys()].filter(m=>m.startsWith(browse.year)).sort().at(-1))}
 if(el.classList.contains('scrub')){
  const item=byId(el.closest('.wave').dataset.track),v=selected(item),t=+el.value/1000;
  if(player.item!==item)start(item,v,{at:t*v.duration,queue:selectionIDs});
  else if(Number.isFinite(A.duration))A.currentTime=t*A.duration
 }
});
document.addEventListener('keydown',e=>{
 if(e.target.id==='search'&&e.key==='Enter'&&ui.search.trim()){
  e.preventDefault();$('#result .rowTitle')?.click();return
 }
 if(connected&&(!archive?.ready()||$('#modal').open))return;
 if(modal.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.key==='/'){e.preventDefault();commands.search()}
 if(e.key===' '&&!e.target.closest('a,button,summary')&&player.item){e.preventDefault();toggle()}
 if(e.key==='Escape'&&ui.scene==='playing')commands.min();
 if(ui.scene==='home'&&['ArrowRight','ArrowLeft'].includes(e.key))stepPrint(e.key==='ArrowRight'?1:-1)
});
let touch;
document.addEventListener('touchstart',e=>{touch=ui.scene==='home'&&!e.target.closest('input,button,a,dialog')?e.touches[0]:null},{passive:true});
document.addEventListener('touchend',e=>{
 if(!touch)return;const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)stepPrint(dx>0?-1:1);touch=null
});
if(!connected)prepareCollection();
bindReactions();
history.scrollRestoration='manual';
window.addEventListener('hashchange',()=>{if(!connected||archive?.ready())render()});
window.addEventListener('pagehide',()=>A.pause());
if(!connected)render();
