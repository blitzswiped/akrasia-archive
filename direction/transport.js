// Resolve archive rows to the Ink player. A take belongs to a song, while
// performances and video have independent positions in the queue.
import {S,group,title,num,dateOf,isLive,mediaURL,safe,row} from './store.js';
import {playable,listenable,esc,blank,edit,icon,prefs} from './ui.js';
import {songStory,versionNote} from './store.js';
import * as ink from './engine.js';
export const media=ink.media;
const p=ink.player;
const byRow=new Map(),projects=new Map();
let indexed;
export const P={
 get id(){return p.v?.record.id},
 get pending(){return p.pending},
 get error(){return p.error},
 get queue(){return p.list.map(id=>p.takes?.get(id)?.record.id||projects.get(id)?.versions[0].record.id).filter(Boolean)},
 set queue(ids){p.list=ids.map(id=>byRow.get(id)?.item.id).filter(Boolean)}
};
export const lookup=id=>projects.get(id);
export const takeFor=id=>byRow.get(id);
export const stop=ink.stop;
export function reset(){indexed=null;byRow.clear();projects.clear();ink.clearView()}
export function index(){
 if(indexed===S.map)return false;
 indexed=S.map;
 const old=P.id,queued=P.queue,wasHeard=p.heard;
 byRow.clear();projects.clear();
 const meta=new Map(S.meta.map(m=>[m.asset_id,m]));
 const songs=[],early=[],first=S.eras[0];
 for(const r of S.map.values()){
  if(!playable(r)||byRow.has(r.id))continue;
  const isSong=r.type==='audio'&&!isLive(r)&&!r._private;
  const rows=isSong?group(r):[r],last=rows[0];
  const item={id:encodeURIComponent(rows.at(-1).id),name:title(last),cover:'',versions:[],search:rows.map(x=>x._search||'').join(' ')};
  const used=new Set();
  for(const record of rows){
   // Keep storage identity independent of the public revision label.
   const n=num(record)||null;
   const key=!n||used.has(n)?'r'+encodeURIComponent(record.id):String(n);
   const label=String(record.version||'').trim()||'take';
   used.add(n);
   const m=meta.get(record.id);
   const peaks=m?.waveform_peaks||m?.peaks;
   const v={record,n,key,label,date:dateOf(record).slice(0,10),duration:Number(m?.duration_seconds||record.duration_seconds)||0,
    peaks:Array.isArray(peaks)?peaks.map(x=>Math.max(0,Math.min(100,Number(x)||0))):[],cover:safe(record.cover_url)};
   item.versions.push(v);
   if(!item.cover&&v.cover)item.cover=v.cover;
   byRow.set(record.id,{item,v})
  }
  projects.set(item.id,item);
  if(isSong){songs.push(item);if(first&&rows.some(x=>x._eras.includes(first)))early.push(item)}
 }
 ink.indexSongs(songs,early);
 if(old){
  const next=byRow.get(old);
  if(!next)stop();
  else{
   p.item=next.item;p.v=next.v;p.heard=wasHeard;
   P.queue=queued;p.takes=new Map(queued.map(id=>byRow.get(id)).filter(Boolean).map(({item,v})=>[item.id,v]));
   if(!p.list.includes(p.item.id))p.list.push(p.item.id)
  }
 }
 return true
}
// Only sign assets a visitor can already see. Resolve each shared storage path once.
export async function covers(){
 const token=indexed,files=new Map();
 for(const {item,v} of byRow.values()){
  const path=v.record.cover_storage_path;
  if(!path||v.cover&&!v.cover.includes('/storage/v1/'))continue;
  if(!files.has(path))files.set(path,[]);
  files.get(path).push({item,v})
 }
 let changed=false;
 const tasks=[...files.values()];
 async function worker(){
  while(tasks.length&&indexed===token){
   const list=tasks.shift();
   try{
    const src=await mediaURL(list[0].v.record,'cover');
    if(!src||token!==indexed)continue;
    for(const {item,v} of list){v.cover=src;if(!item.cover||item.versions[0]===v)item.cover=src}
    changed=true
   }catch{/* Retain the print or title when a cover is unavailable. */}
  }
 }
 await Promise.all(Array.from({length:4},worker));
 if(changed&&token===indexed)return true
 return false
}
export function info(v){
 const r=v.record;
 const story=songStory(r),note=versionNote(r);
 return {credits:(r.credits||[]).map(c=>[c.name,c.role].filter(Boolean).join(' / ')).join(', '),
  story,note,context:[story,note].filter(Boolean).join('\n\n'),lyrics:(r.synced_lyrics||'').replace(/\[(?:lane|word|glow|speed|style):[^\]]+\]/gi,'')}
}
export async function start(r,queue=[r?.id],at=0,paused=false,open=false){
 if(index())void covers().then(changed=>{if(changed)ink.refreshArt()});
 const target=byRow.get(r?.id);
 if(!target)throw Error('This entry has no recording.');
 if(!listenable(r))throw Error('This recording is unavailable.');
 const takes=queue.map(id=>byRow.get(id)).filter(x=>x&&listenable(x.v.record));
 const playing=ink.start(target.item,target.v,{queue:takes.map(x=>x.item.id),at,paused,open});
 p.takes=new Map(takes.map(x=>[x.item.id,x.v]));
 return playing
}
// Keep the actual media element outside every route. A layout-only slot
// reserves space for a film, so minimizing never detaches a playing video.
const transport=document.getElementById('transport');
let videoSlot;
function placeVideo(){
 if(!videoSlot?.isConnected)return;
 const box=videoSlot.getBoundingClientRect();
 Object.assign(transport.style,{top:box.top+scrollY+'px',left:box.left+scrollX+'px',width:box.width+'px',height:box.height+'px'})
}
const layout=new ResizeObserver(placeVideo);
window.addEventListener('resize',placeVideo);
export function sync(){
 const stage=document.querySelector('.listening');
 const show=!!stage&&p.v?.record.type==='video';
 transport.hidden=!show;
 if(!show||stage!==videoSlot?.parentNode){
  layout.disconnect();videoSlot?.remove();videoSlot=null;
  if(show){
   videoSlot=document.createElement('div');videoSlot.className='videoSlot';stage.prepend(videoSlot);
   layout.observe(videoSlot);layout.observe(stage);placeVideo()
  }
 }
 document.querySelectorAll('[data-do=play]').forEach(b=>{
  const r=row(b.dataset.id);if(!r)return;
  const active=r.id===P.id&&!media.paused;
  const glyph=b.querySelector('svg');
  if(glyph&&b.dataset.active!==String(active))glyph.outerHTML=icon(active?'pause':'play',16);
  b.dataset.active=String(active);
  b.setAttribute('aria-label',(active?'Pause ':'Play ')+title(r));
  if(b.querySelector('b'))b.querySelector('b').textContent=active?'pause':r.id===P.id?'resume':'start listening'
 })
}
export function lyrics(r){
 const lines=info({record:r}).lyrics.split('\n').map(line=>{
  const tag=line.match(/^\s*\[(\d+):([\d.]+)\]/);
  const text=esc(line.slice(tag?.[0].length||0).trim());
  if(!text)return '';
  return tag?`<button data-do="cue" data-id="${esc(r.id)}" data-time="${Number(tag[1])*60+Number(tag[2])}">${text}</button>`:`<p>${text}</p>`
 }).join('');
 return lines?`<div id="lines">${lines}</div>`:blank('No lyrics for this version.',edit(r))
}
export function tick(t){
 const lines=[...document.querySelectorAll('#lines [data-time]')];
 const current=lines.filter(b=>b.dataset.id===P.id&&Number(b.dataset.time)<=t).at(-1);
 for(const b of lines)b.classList.toggle('current',b===current)
}
export const commands={
 toggle:ink.toggle,
 play(id){
  if(!listenable(row(id)))throw Error('This recording is unavailable.');
  if(id===P.id){if(row(id).type==='video'&&ink.ui.scene!=='playing')return ink.visit('playing');return ink.toggle()}
  return start(row(id),[id],0,false,row(id)?.type==='video')
 },
 add(id){
  if(!listenable(row(id)))throw Error('This recording is unavailable.');
  const x=byRow.get(id);if(!x)return;
  ink.commands.add(x.item.id);
  if(!p.takes)p.takes=new Map();
  p.takes.set(x.item.id,x.v)
 },
 cue(id,b){const t=+b.dataset.time;if(!Number.isFinite(t))return;if(id!==P.id)return start(row(id),[id],t);media.currentTime=t;return media.play()}
};
export function heard(v){
 if(!v||v.record._private)return;
 const key=v.record.id;
 prefs('history',[key,...(prefs('history')||[]).filter(id=>id!==key)].slice(0,100))
}
