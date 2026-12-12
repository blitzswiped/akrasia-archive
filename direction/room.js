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
const logo=`<svg width="38" height="32" viewBox="0 0 42 32" fill="currentColor" aria-hidden="true"><path d="M0 29 14 3H21L7 29ZM11 29 25 3H32L18 29ZM22 29 30 14 38 29Z"/></svg>`;
const btn=(cmd,label,html=esc(label),key='',cls='')=>`<button type="button" data-cmd="${cmd}" data-key="${esc(key)}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${html}</button>`;
const ib=(cmd,label,icon,key='',size=21,cls='')=>btn(cmd,label,glyph(icon,size),key,'icon '+cls);
const micro=t=>`<span class="micro">${esc(t)}</span>`;
const dots=`<span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
const A=$('#audio'),main=$('#main'),modal=$('#dialog'),dock=$('#dock');
const library=JSON.parse($('#data').textContent),names=['unlock','ucla','a train let me down','how much?','saving','pressed'];
const byId=id=>library.find(item=>item.id===id);
const originalName=name=>library.find(x=>x.name.toLowerCase()===name);
const selection=names.map(originalName).filter(Boolean);
const eraItems=['a train let me down','come back'].map(originalName).filter(Boolean);
const total=library.reduce((a,x)=>x.versions.length+a,0);
const selectionIDs=selection.map(x=>x.id);
const ui={scene:'home',focus:0,previous:'home',panel:'',search:'',filter:'all',order:'recent',limit:40,admin:false};
const player={item:null,v:null,list:[],ticket:0,error:'',pending:false};
const setting='akrasia.ink.proof.v1';
function prefs(){try{return JSON.parse(localStorage.getItem(setting)||'{}')}catch{return {}}}
const drafts=prefs();
const proof=item=>drafts[item.id]||{};
const title=item=>proof(item).title||item.name;
const skin=item=>proof(item).art?{...item,cover:proof(item).art}:item;
const dateRange=item=>[item.versions.at(-1).date,item.versions[0].date].filter(Boolean);
const current=()=>selection[ui.focus];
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
 return `<span class="cover ${cls}">${pic?`<img alt="" src="${pic}" draggable="false"/>`:`<svg viewBox="0 0 100 100" aria-hidden="true">${bars.filter((_,i)=>i%5===0).map((y,i)=>`<path d="M${6+i*2} ${50-y/3}v${y*2/3}" stroke="currentColor"/>`).join('')}</svg>`}</span>`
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
function mast(){
 const nav=[['home','home'],['songs','songs'],['era','eras']];
 $('#mast').innerHTML=`<a class="brand" href="#home">${logo}<span>akrasia <em>/</em> archive</span></a><nav aria-label="archive">${nav.map(([k,t])=>`<a href="#${k}" ${ui.scene===k?'aria-current="page"':''}>${t}</a>`).join('')}</nav>
 <div class="tools">${ui.admin?btn('studio','leave editor','studio · on','','under'):''}${ib('search','search songs','search','',22)}${ib('menu','menu','menu','',24)}</div>`
}
function home(){
 const item=current(),v=selected(item);
 return `<section class="entrance">
 <div class="feature" key="${item.id}">
 <div class="kicker">${dots} ${micro('angel’s music archive')}</div>
 ${headline(title(item))}
 <div class="byline">${when(newest(item).date,false)}<i></i>${btn('takes',versions(item),versions(item)+' '+glyph('down',15),item.id,'under')}${ui.admin?ib('edit','edit recording','edit',item.id,17):''}</div>
 <div class="needle">${listen(item)}${wave(item)}<span class="time" data-duration>${clock(v.duration)}</span></div>
 </div>
 <div class="strip">
 <div class="stripHead"><span>selected recordings</span><span class="index">${pad(ui.focus+1)} <b>/</b> ${pad(selection.length)}</span></div>
 <div class="stripInner"><div class="covers">${selection.map((x,i)=>btn('focus',title(x),cover(x),i,x===item?'chosen':'')).join('')}</div>
 <div class="arrows">${ib('prior','previous selection','left')}${ib('advance','next selection','right')}</div></div></div>
 <a class="browse" href="#songs">browse all songs ${glyph('out',19)}</a>
 </section>`
}
function filtered(){
 const terms=ui.search.toLowerCase().trim().split(/\s+/);
 const list=library.filter(x=>terms.every(w=>[x.name,title(x),proof(x).credits??x.credits,proof(x).context||'',...dateRange(x)].join(' ').toLowerCase().includes(w)));
 return list.filter(x=>ui.filter==='all'||ui.filter==='art'&&skin(x).cover||ui.filter==='takes'&&x.versions.length>1||ui.filter==='early'&&eraItems.includes(x)).sort((a,b)=>{
  if(ui.order==='name')return title(a).localeCompare(title(b));
  if(ui.order==='takes')return b.versions.length-a.versions.length;
  if(ui.order==='first')return a.versions.at(-1).date.localeCompare(b.versions.at(-1).date);
  return newest(b).date.localeCompare(newest(a).date)
 })
}
function row(item,i,rev){
 const v=rev||selected(item),action=rev?'revision':'open';
 return `<article class="row ${player.item===item&&(!rev||player.v===rev)?'active':''}">
 <small>${rev?'v'+v.n:pad(i+1)}</small>${rev?'':cover(item)}
 ${btn(action,rev?'switch to version '+v.n:title(item),rev?`<strong>${when(v.date)}</strong>`:`<strong>${esc(title(item))}</strong><span>${when(v.date)}<span class="mobileCount"> · ${versions(item)}</span></span>`,rev?v.n:item.id,'rowTitle')}
 ${rev?'':btn('takes',versions(item),versions(item)+glyph('down',14),item.id,'count')}
 <span class="time">${clock(v.duration)}</span>
 ${rev?ib('revision','switch to v'+v.n,v===player.v?'disc':'right',v.n,18):listen(item,'minor')}
 ${rev?'':ib('more','options for '+title(item),'more',item.id,19)}</article>`
}
function results(){
 const list=filtered(),rows=list.slice(0,ui.limit);
 $('#result').innerHTML=(list.length?rows.map((x,i)=>row(x,i)).join('')+(list.length>ui.limit?btn('load','more recordings','show more '+glyph('down',16),'','moreRows'): ''):empty('No recordings match those filters.',btn('clear','clear filters')));
 $('#matches').textContent=list.length+' of '+library.length+' songs';
}
function songs(){
 return `<section class="catalog">
 <div class="sectionHead"><div>${micro('angel / '+total.toLocaleString('en-US')+' recordings')}<h1>songs</h1></div>
 <label class="query">${glyph('search',23)}<input id="search" aria-label="search songs" type="search" placeholder="search songs" autocomplete="off" value="${esc(ui.search)}"></label></div>
 <div class="filters"><div>${[['all','all songs'],['art','with artwork'],['takes','multiple versions'],['early','before akrasia']].map(([k,t])=>btn('filter',t,t,k,ui.filter===k?'under selected':'under')).join('')}</div>
 <select id="order" aria-label="song order">${[['recent','recent first'],['first','earliest drafts'],['name','a to z'],['takes','most versions']].map(([k,t])=>`<option value="${k}" ${k===ui.order?'selected':''}>${t}</option>`).join('')}</select></div>
 <div id="matches" role="status" class="micro"></div><div id="result"></div></section>`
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
function playing(){
 const item=player.item;
 if(!item)return empty('Choose a recording to listen.',`<a href="#songs">browse songs ${glyph('right',18)}</a>`);
 const v=player.v;
 return `<section class="listening"><div class="playerTop">${btn('min','minimize',glyph('down',23)+' minimize','','under')}${micro('now playing')}${ib('edit','edit this recording','edit',item.id,18)}</div>
 <div class="controls">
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
 if(Number.isFinite(A.duration))$$('[data-duration]').forEach(el=>{if(el.closest('#dock,.listening')||current()===player.item)el.textContent=clock(A.duration)});
 const active=$$('[data-cue]').filter(b=>+b.dataset.cue<=t).at(-1);
 $$('[data-cue]').forEach(b=>b.classList.toggle('current',b===active))
}
function state(){
 document.body.classList.toggle('running',!A.paused);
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
 return $('.controls .start')||$('.feature .start[data-key="'+player.item.id+'"]')||$('#dock .start')
}
function render(){
 const target=location.hash.slice(1)||'home';
 if(target==='playing'&&ui.scene!=='playing')ui.lastScroll=scrollY;
 const scene=['home','songs','playing','era'].includes(target)?target:'home';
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
 const subject=scene==='playing'?player.item:scene==='era'?eraItems[0]:current();
 if(subject&&scene!=='songs')painting.show(skin(subject));
 main.innerHTML=({home,songs,era,playing})[scene]();
 if(scene==='songs')results();
 document.title=(scene==='home'?'':(scene==='playing'&&player.item?title(player.item):scene)+' / ')+'akrasia / archive';
 updateDock();state();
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
function setFeature(i){
 ui.focus=(i+selection.length)%selection.length;
 const el=document.activeElement?.closest('.covers,.arrows');
 if(ui.scene!=='home')return;
 main.classList.remove('enter','transfer');
 painting.show(skin(current()));
 const k=document.activeElement?.dataset.cmd;
 main.innerHTML=home();state();
 if(!still())$('.feature').animate([{transform:'translateY(13px)',opacity:.2},{transform:'translateY(0)',opacity:1}],{duration:360,easing:'ease-out'});
 if(el)$(k==='focus'?'.chosen':`[data-cmd="${k}"]`)?.focus({preventScroll:true})
}
function navigatePlayer(){
 if(ui.scene!=='playing')visit('playing');
}
function start(item,v=newest(item),{queue,at=0,paused=false,open=true}={}){
 const ticket=++player.ticket;
 const swap=player.item===item;
 A.pause();player.item=item;player.v=v;player.pending=true;player.error='';
 if(queue)player.list=[...new Set(queue)];
 if(!player.list.includes(item.id))player.list.unshift(item.id);
 A.src=v.ref;
 const seek=()=>{if(player.ticket===ticket&&at>0)A.currentTime=at<A.duration?at:0};
 A.addEventListener('loadedmetadata',seek,{once:true});
 if(!paused)A.play().catch(err=>{
  if(player.ticket!==ticket||err.name==='AbortError')return;
  player.pending=false;state();status(err.name==='NotAllowedError'?'Press play to resume.':'This file could not be opened. Choose another take.')
 });else{A.load();player.pending=false}
 if(modal.open)modal.close();
 if(open&&ui.scene!=='playing')navigatePlayer();
 else if(ui.scene==='playing'){
  if(!swap)painting.show(skin(item));
  const persist=$('.controls'),focus=document.activeElement?.dataset.cmd;
  if(persist){
   const next=document.createElement('div');next.innerHTML=playing();
   main.classList.remove('enter','transfer');
   $('.playerTop [data-cmd=edit]').dataset.key=item.id;
   document.title=title(item)+' / akrasia / archive';
   persist.replaceWith($('.controls',next));
   state();
   if(!still())$(swap?'.progress':'.controls').animate([{transform:'translateY(9px)',opacity:.36},{transform:'translateY(0)',opacity:1}],{duration:280});
   if(focus)$(`.controls [data-cmd="${focus}"]`)?.focus({preventScroll:true})
  }else render()
 }else refreshSelection()
}
function refreshSelection(){
 if(ui.scene==='home'){
  const tmp=document.createElement('div');tmp.innerHTML=home();
  $('.feature').replaceWith($('.feature',tmp))
 }
 if(ui.scene==='songs')results();
 updateDock();state()
}
function stop(){
 ++player.ticket;A.pause();A.removeAttribute('src');A.load();
 player.item=player.v=null;player.pending=false;player.list=[];refreshSelection()
}
function step(n,auto=false){
 const q=player.list,i=q.indexOf(player.item?.id)+n;
 if(!q.length||auto&&i>=q.length)return;
 const next=byId(q[(i+q.length)%q.length]);
 start(next,newest(next),{open:false})
}
A.addEventListener('playing',()=>{player.pending=false;state()});
A.addEventListener('pause',state);
A.addEventListener('timeupdate',tick);A.addEventListener('durationchange',tick);
A.addEventListener('ended',()=>step(1,true));
A.addEventListener('error',()=>{if(A.getAttribute('src')){player.pending=false;state();status('Recording unavailable. Try another version.')}});
function toggle(){
 if(!player.item)return;
 if(A.paused)A.play().catch(()=>status('Cannot play this take. Try a different version.'));
 else A.pause()
}
function playItem(item,autoplay=true){
 if(player.item===item){if(autoplay)toggle();else navigatePlayer();return}
 const q=ui.scene==='songs'?filtered().map(x=>x.id):ui.scene==='era'?eraItems.map(x=>x.id):selectionIDs;
 start(item,selected(item),{queue:q,paused:!autoplay,open:true})
}
function panel(label,content,mode=''){
 const was=modal.open;
 modal.className=mode;
 modal.innerHTML=`<div class="panelTop"><h2 id="dialogTitle">${esc(label)}</h2>${ib('close','close','cross')}</div><div class="panelBody">${content}</div>`;
 if(!was)modal.showModal();
 modal.scrollTop=0;
 $('.panelTop button',modal).focus({preventScroll:true})
}
function takes(item){
 ui.panel=item.id;
 const v=selected(item);
 panel('versions',`<h3>${esc(title(item))}</h3><p class="hint">Choose a take to hear the same moment in another recording.</p>
 <div class="takes">${item.versions.map((x,i)=>`<button type="button" data-cmd="revision" data-key="${x.n}" aria-label="version ${x.n}" ${v===x?'aria-current="true"':''}><span>v${x.n}</span><span>${when(x.date)}</span><small>${clock(x.duration)}</small>${v===x?dots:glyph('right',17)}</button>`).join('')}</div>`);
 const chosen=$('[aria-current]',modal);
 if(chosen&&chosen.offsetTop>modal.clientHeight*.7)chosen.scrollIntoView({block:'center'})
}
function details(item){
 const d=proof(item);
 panel('recording details',`<div class="identity">${cover(item)}<div><h3>${esc(title(item))}</h3>${micro(versions(item))}</div></div>
 <dl><dt>artist</dt><dd>angel</dd><dt>first take</dt><dd>${when(item.versions.at(-1).date)}</dd><dt>latest</dt><dd>${when(newest(item).date)}</dd>${d.credits||item.credits?`<dt>credits</dt><dd>${esc(d.credits??item.credits)}</dd>`:''}</dl>
 ${d.context?`<p class="copy">${esc(d.context)}</p>`:''}
 <div class="menu">${btn('takes','versions','versions '+glyph('right',17),item.id)}${btn('edit','edit recording','edit recording '+glyph('edit',17),item.id)}${eraItems.includes(item)?'<a href="#era">before akrasia ↗</a>':''}</div>`)
}
function drawer(){
 panel('queue',player.list.map((id,i)=>`<div class="queueRow ${player.item.id===id?'active':''}">${btn('queued',title(byId(id)),cover(byId(id))+`<span>${esc(title(byId(id)))}</span>`,id)}${i?ib('raise','move up','up',id,18):''}${player.item.id!==id?ib('drop','remove from queue','cross',id,17):dots}</div>`).join(''))
}
function more(item){
 panel(title(item),`<div class="menu">${btn('open','open recording',undefined,item.id)}${btn('takes','versions',undefined,item.id)}${btn('add','add to queue',undefined,item.id)}${btn('edit','edit recording',undefined,item.id)}</div>`)
}
function menu(){
 panel('akrasia / archive',`<div class="menu"><a href="#home">home</a><a href="#songs">songs</a><a href="#era">eras</a>${player.item?'<a href="#playing">now playing</a>':''}${btn('studio',ui.admin?'leave studio preview':'studio preview')}${btn('motion',still()?'motion reduced':'reduce motion')}</div><p class="hint">Angel’s collection of songs, sketches and revisions. This direction study reads your local backup. Editing only changes your browser preview.</p>`)
}
function lines(item){
 const content=proof(item).lyrics||'';
 panel('lyrics',content?`<div class="lyrics">${content.split('\n').map(l=>{
  const m=l.match(/^\[(\d+):([\d.]+)\]\s*(.*)/);
  return m?`<button type="button" data-cmd="cue" data-cue="${60*+m[1]+Number(m[2])}">${esc(m[3])}</button>`:`<p>${esc(l)}</p>`
 }).join('')}</div>`:empty('Lyrics are unavailable in this backup.',btn('edit','add draft lyrics','add draft lyrics',item.id)));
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
 listen:id=>playItem(byId(id)),open:id=>playItem(byId(id),false),
 focus:i=>setFeature(+i),advance:()=>setFeature(ui.focus+1),prior:()=>setFeature(ui.focus-1),
 search(){ui.search='';ui.filter='all';visit('songs');setTimeout(()=>$('#search')?.focus(),40)},
 clear(){ui.filter='all';ui.search='';render()},filter(k){ui.filter=k;ui.limit=40;render()},
 load(){ui.limit+=40;results();state()},menu,close(){modal.close()},
 takes:id=>takes(byId(id)),more:id=>more(byId(id)),edit:id=>editor(byId(id)),details:id=>details(byId(id)),
 notes(id){const item=byId(id);panel('recording notes',`<div class="copy">${esc(proof(item).context||'No recording notes in the local backup.')}</div>${btn('edit','edit notes','edit notes '+glyph('edit',16),id,'under')}`)},
 lyrics:id=>lines(byId(id)),
 art(id){const item=byId(id);panel(title(item),cover(item,'fullArt')+micro(skin(item).cover?'cover artwork':'audio envelope'),'artwork')},
 cue(id,el){if(!Number.isFinite(+el.dataset.cue))return;A.currentTime=+el.dataset.cue;A.play().catch(()=>status('Unable to play this take.'))},
 discard(id){panel('discard this draft?',`<p>The original title, cover and notes will return. Your audio stays intact.</p><div class="saveBar">${btn('edit','cancel',undefined,id)}${btn('reset','discard',undefined,id,'save')}</div>`)},
 reset(id){delete drafts[id];localStorage.setItem(setting,JSON.stringify(drafts));modal.close();render();status('draft discarded')},
 studio(){ui.admin=!ui.admin;modal.close();mast();if(ui.admin)editor(player.item&&ui.scene==='playing'?player.item:ui.scene==='era'?eraItems[0]:current());else render()},
 motion(){if(osMotion.matches){modal.close();return status('Motion is reduced by your device settings.')}document.documentElement.classList.toggle('still');painting.settle();modal.close();status(still()?'motion reduced':'motion enabled')},
 first:id=>start(byId(id),byId(id).versions.at(-1),{queue:eraItems.map(x=>x.id)}),
 eraTake(key){const [id,n]=key.split(':'),item=byId(id);start(item,item.versions.find(v=>v.n===+n),{queue:eraItems.map(x=>x.id)})},
 scroll(){$('#eraItems').scrollIntoView({behavior:still()?'instant':'smooth'})},
 revision(n){const item=byId(ui.panel),v=item.versions.find(x=>x.n===+n),same=player.item===item;
  if(same&&player.v===v){modal.close();return navigatePlayer()}
  start(item,v,{at:same?A.currentTime:0,paused:same?A.paused:false,queue:same?player.list:ui.scene==='home'?selectionIDs:ui.scene==='songs'?filtered().map(x=>x.id):eraItems.map(x=>x.id)})
 },
 min:()=>visit(ui.previous),expand:navigatePlayer,prev:()=>step(-1),next:()=>step(1),stop,
 loop(id,el){A.loop=!A.loop;el.classList.toggle('lit',A.loop);el.setAttribute('aria-pressed',A.loop);status(A.loop?'repeat on':'repeat off')},
 mute(id,el){A.muted=!A.muted;el.innerHTML=glyph(A.muted?'mute':'sound',19)},
 queue:drawer,queued(id){start(byId(id),selected(byId(id)),{queue:player.list})},
 add(id){modal.close();if(!player.item)start(byId(id),newest(byId(id)),{queue:[id],paused:true,open:false});else if(!player.list.includes(id))player.list.push(id);status('in queue')},
 raise(id){const q=player.list,i=q.indexOf(id);if(i>0)[q[i-1],q[i]]=[q[i],q[i-1]];drawer()},
 drop(id){player.list=player.list.filter(x=>x!==id);drawer()}
};
document.addEventListener('click',e=>{
 const link=e.target.closest('a'),el=e.target.closest('[data-cmd]');
 if(link){if(link.classList.contains('skip')){e.preventDefault();main.focus();return}if(modal.open)modal.close();if(link.hash&&link.hash.startsWith('#')&&!e.metaKey&&!e.ctrlKey){e.preventDefault();visit(link.hash.slice(1))}return}
 if(!el)return;
 const cmd=el.dataset.cmd;
 if(Object.hasOwn(commands,cmd))commands[cmd](el.dataset.key,el)
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='search'){ui.search=el.value;ui.limit=40;results();state()}
 if(el.id==='order'){ui.order=el.value;results();state()}
 if(el.classList.contains('scrub')){
  const item=byId(el.closest('.wave').dataset.track),v=selected(item),t=+el.value/1000;
  if(player.item!==item)start(item,v,{at:t*v.duration,queue:selectionIDs});
  else if(Number.isFinite(A.duration))A.currentTime=t*A.duration
 }
});
document.addEventListener('keydown',e=>{
 if(modal.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.key==='/'){e.preventDefault();commands.search()}
 if(e.key===' '&&!e.target.closest('a,button,summary')){e.preventDefault();if(player.item)toggle();else if(ui.scene==='home')playItem(current())}
 if(e.key==='Escape'&&ui.scene==='playing')commands.min();
 if(ui.scene==='home'&&['ArrowRight','ArrowLeft'].includes(e.key))setFeature(ui.focus+(e.key==='ArrowRight'?1:-1))
});
let touch;
document.addEventListener('touchstart',e=>{touch=ui.scene==='home'&&!e.target.closest('input,button,a,dialog')?e.touches[0]:null},{passive:true});
document.addEventListener('touchend',e=>{
 if(!touch)return;const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)setFeature(ui.focus+(dx>0?-1:1));touch=null
});
history.scrollRestoration='manual';
window.addEventListener('hashchange',render);
window.addEventListener('pagehide',()=>A.pause());
render();
