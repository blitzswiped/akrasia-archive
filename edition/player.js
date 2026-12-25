import {S,db,RELEASE,row,group,title,mediaURL,dateOf} from './store.js';
import {$,$$,esc,pad,date,icon,btn,ib,art,edit,link,hydrate,playable,listenable,prefs,toast,fail,go,refresh,blank} from './ui.js';
export const media=$('#media');
export const P={id:null,queue:[],ticket:0,error:'',loop:false,returnTo:'home',pending:false};
const clock=t=>Number.isFinite(t)?Math.floor(t/60)+':'+pad(Math.floor(t%60)):'0:00';
const current=()=>row(P.id);
const toggle=()=>ib('toggle',media.paused?'Play':'Pause','',media.paused?'play':'pause','switch');
const controls=()=>`<div class="controls">${ib('prev','Previous recording')}${toggle()}${ib('next','Next recording')}</div>`;
const meter=()=>`<div class="meter"><small class="elapsed">0:00</small><input aria-label="Seek" type="range" min="0" max="1000" class="seek" value="0"><small class="duration">0:00</small></div>`;
export function stop(){
 P.ticket++;P.id=null;P.queue=[];P.pending=false;P.error='';media.pause();media.removeAttribute('src');media.load();sync();
}
export async function start(r,queue,at=0,paused=false){
 if(!playable(r))throw Error('This entry has no audio.');
 if(!listenable(r))throw Error('This recording is unavailable.');
 const token=++P.ticket;
 media.pause();media.removeAttribute('src');media.load();
 P.queue=[...new Set([r.id,...(queue||P.queue)].filter(id=>listenable(row(id))))];
 if(queue?.includes(r.id))P.queue=[...new Set(queue.filter(id=>listenable(row(id))))];
 P.id=r.id;P.pending=true;P.error='';render();
 try{
  const url=await mediaURL(r);
  if(token!==P.ticket)return;
  if(!url)throw Error('No recording attached.');
  media.src=url;
  if(at>0){
   const seek=()=>{if(token===P.ticket)media.currentTime=Number.isFinite(media.duration)&&at>=media.duration?0:at};
   if(media.readyState>=1)seek();else media.addEventListener('loadedmetadata',seek,{once:true})
  }
  if(!paused)await media.play();
  if(token!==P.ticket)return;
  P.pending=false;
  if(!paused){
   prefs('history',[r.id,...(prefs('history')||[]).filter(k=>k!==r.id)].slice(0,100));
   if(RELEASE)void db.rpc('increment_play_count',{p_key:r.id}).then(()=>{});
  }
  sync()
 }catch(e){
  if(token!==P.ticket||e.name==='AbortError')return;
  P.pending=false;
  P.error=e.name==='NotAllowedError'?'Press play to start.':'Recording unavailable. Try again.';
  toast(P.error);render()
 }
}
function render(){
 if(location.hash.startsWith('#playing'))refresh();
 sync()
}
function step(n,auto=false){
 const pos=P.queue.indexOf(P.id)+n;
 if(auto&&(pos>=P.queue.length||prefs('autoplay')===false)){sync();return}
 if(!auto&&n<0&&media.currentTime>4){media.currentTime=0;return}
 const r=row(P.queue[(pos+P.queue.length)%P.queue.length]);
 if(r)return start(r,P.queue)
}
export function sync(){
 const r=current(),deck=$('#deck'),focus=deck.contains(document.activeElement)?document.activeElement.dataset.do:null,full=location.hash.startsWith('#playing')&&!!r;
 document.body.classList.toggle('docked',!!r&&!full);
 document.body.classList.toggle('listening',!!r&&!media.paused);
 deck.hidden=!r||full;$('#transport').hidden=!r||r.type!=='video'||!full;
 if(deck.hidden)deck.innerHTML='';
 else deck.innerHTML=`<a href="#playing">${art(r)}<span><strong>${esc(title(r))}</strong><em>${esc(P.error|| (P.pending?'loading…':r.version||'now playing'))}</em></span></a>${controls()}${meter()}<a href="#playing/queue" aria-label="Play queue">${icon('queue')}</a>${ib('expand','Open player','','up')}${ib('stop','Stop and close','','close')}`;
 const stage=$('#stage');
 if(!$('#transport').hidden&&stage)stage.append($('#transport'));
 else if($('#transport').parentElement!==document.body)document.body.append($('#transport'));
 $$('[data-do="toggle"]').forEach(el=>{el.innerHTML=icon(media.paused?'play':'pause');el.title=media.paused?'Play':'Pause';el.setAttribute('aria-label',el.title)});
 if(focus&&!deck.hidden)$(`[data-do="${focus}"]`,deck)?.focus({preventScroll:true});
 $$('[data-do="compare"]').forEach(el=>{el.setAttribute('aria-pressed',String(el.dataset.id===P.id));$('svg',el).outerHTML=icon(el.dataset.id===P.id&&!media.paused?'pause':'play',18)});
 $$('[data-do="play"]').forEach(el=>{
  const active=el.dataset.id===P.id&&!media.paused;
  if(el.dataset.active===String(active))return;
  el.dataset.active=String(active);
  const glyph=el.querySelector(':scope > svg:not(.marker)');
  if(glyph)glyph.outerHTML=icon(active?'pause':'play',+glyph.getAttribute('width')||16);
  const name=title(row(el.dataset.id));el.setAttribute('aria-label',(active?'Pause ':'Play ')+name);
  el.title=el.getAttribute('aria-label');
  if(el.querySelector('b'))el.querySelector('b').textContent=active?'pause':P.id===el.dataset.id?'resume':'start listening';
 });
 if($('#audioState'))$('#audioState').textContent=P.error||(P.pending?'loading…':'');
 tick();hydrate()
}
function tick(){
 const t=media.currentTime,d=media.duration;
 $$('.seek').forEach(x=>{x.value=d?1000*t/d:0;x.style.setProperty('--fill',x.value/10+'%');x.setAttribute('aria-valuetext',clock(t)+' of '+clock(d))});
 $$('.elapsed').forEach(x=>x.textContent=clock(t));$$('.duration').forEach(x=>x.textContent=clock(d));
 const lines=location.hash.startsWith('#item/')&&location.hash!=='#item/'+P.id?[]:$$('[data-time]'),active=lines.filter(l=>+l.dataset.time<=t).at(-1);
 if(active&&!active.classList.contains('now')&&Date.now()>lastScroll+2500&&$('#lines')?.scrollHeight>$('#lines')?.clientHeight){
  $('#lines').scrollTo({top:active.offsetTop-$('#lines').clientHeight*.32,behavior:'smooth'})
 }
 lines.forEach(x=>x.classList.toggle('now',x.dataset.time===active?.dataset.time))
}
let lastScroll=0;
for(const event of ['wheel','touchstart'])document.addEventListener(event,()=>lastScroll=Date.now(),{passive:true});
media.ontimeupdate=media.ondurationchange=tick;
media.onplaying=media.onpause=media.onvolumechange=sync;
media.onended=()=>{if(!P.loop)step(1,true)};
media.onerror=()=>{if(P.id&&media.error){P.pending=false;P.error='Playback failed. Retry or choose a version.';sync()}};
document.addEventListener('input',e=>{
 if(e.target.matches('.seek')&&Number.isFinite(media.duration))media.currentTime=media.duration*Number(e.target.value)/1000;
 if(e.target.matches('#volume')){media.volume=+e.target.value;media.muted=false}
});
export function lyrics(r){
 const html=(r.synced_lyrics||'').split('\n').map(l=>{
  const time=l.match(/^\s*\[(\d+):([\d.]+)\]/);
  const text=esc(l.replace(/\[(?:\d+:[\d.]+|(?:word|lane|glow|speed|style):[^\]]+)\]/gi,'').trim());
  if(!text)return '';
  const t=time?60*Number(time[1])+Number(time[2]):null;
  return t!==null?`<button data-do="cue" data-id="${esc(r.id)}" data-time="${t}">${text}</button>`:`<p>${text}</p>`
 }).join('');
 return html?`<div id="lines">${html}</div>`:blank('Lyrics haven’t been added to this version.',edit(r))
}
export function expanded(tab){
 const r=current();
 if(!r)return blank('Choose a recording to begin.',link('songs','browse songs →'));
 const panels=['listen','lyrics','versions','queue'];tab=panels.includes(tab)?tab:'listen';
 const rows=tab==='queue'?P.queue.map(row).filter(Boolean):group(r);
 const list=rows.map((n,i)=>`<div class="qrow ${n===r?'selected':''}">${btn(tab==='queue'?'queued':'switchVersion',title(n),n.id,'',`<small>${tab==='queue'?pad(i+1):esc(n.version)}</small>${esc(tab==='queue'?title(n):date(dateOf(n),true))}`)}${tab==='queue'?ib('raise','Move up',n.id,'up')+ib('lower','Move down',n.id,'down')+(n!==r?ib('drop','Remove',n.id,'close'):''):''}</div>`).join('');
 return `<section class="player"><div class="spread">${btn('collapse','Minimize','','text',icon('down')+' minimize')}<small>now playing</small>${edit(r)||ib('more','Track options',r.id)}</div><div class="two">
 <div id="stage">${r.type==='video'?'':art(r)}</div>
 <div class="liner"><div class="tabs">${panels.map(t=>link('playing/'+t,t,tab===t?'on':'')).join('')}</div>
 ${tab==='listen'?`<small>${esc(r.version)} / ${date(dateOf(r))}</small><h1>${esc(title(r))}</h1><p>${esc((r.credits||[]).map(c=>c.name).join(' · ')||'angel')}</p>${link('item/'+r.id,'recording details ↗','text')}`:`<h2>${esc(title(r))}</h2>${tab==='lyrics'?lyrics(r):`<div class="queue">${tab==='versions'?'<p>Switch takes at the current position.</p>':ib('shuffle','Shuffle queue')}${list}</div>`}`}
 <div class="playFoot"><span id="audioState" role="status"></span>${meter()}<div class="spread">${ib('loop',P.loop?'Turn off repeat':'Repeat track','','loop',P.loop?'on':'')}${controls()}<label class="volume">${ib('mute','Toggle sound','',media.muted?'mute':'sound')}<input id="volume" type="range" min="0" max="1" step=".01" value="${media.volume}" aria-label="Volume"></label></div></div>
 </div></div></section>`
}
export const commands={
 compare(id){
  if(id===P.id)return commands.toggle();
  const takes=group(row(id));return start(row(id),[takes.at(-1).id,takes[0].id],takes.includes(current())?media.currentTime:0)
 },
 play(id){
  if(id===P.id)return commands.toggle();
  const ids=$$('[data-row]').map(x=>x.dataset.row);
  const r=row(id);return start(r,ids.includes(id)?ids:[id])
 },
 toggle(){if(!P.id)return;if(P.pending&&media.paused){stop();return}if(P.error)return start(current(),P.queue);if(!media.paused)media.pause();else return media.play().catch(fail)},
 prev:()=>step(-1),next:()=>step(1),stop,expand:()=>go('playing'),collapse:()=>go(P.returnTo||'home'),
 loop(){media.loop=P.loop=!P.loop;render()},mute(){media.muted=!media.muted;render()},
 add(id){if(!P.id)return start(row(id),[id],0,true);if(!P.queue.includes(id))P.queue.push(id);toast('In the queue');render()},
 queued:id=>start(row(id),P.queue),
 switchVersion:id=>start(row(id),P.queue.map(k=>k===P.id?id:k),media.currentTime,media.paused),
 cue(id,el){if(id!==P.id)return start(row(id),[id],+el.dataset.time);media.currentTime=+el.dataset.time;return media.play()},
 raise:id=>move(id,-1),lower:id=>move(id,1),drop(id){P.queue=P.queue.filter(k=>k!==id);render()},
 shuffle(){for(let i=P.queue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[P.queue[i],P.queue[j]]=[P.queue[j],P.queue[i]]}render()}
};
function move(id,n){
 const i=P.queue.indexOf(id),j=i+n;if(i<0||!P.queue[j])return;
 [P.queue[i],P.queue[j]]=[P.queue[j],P.queue[i]];render()
}
