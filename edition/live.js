import {S,row,db,checked,save,RELEASE,requireAdmin,title,isLive,dateOf} from './store.js';
import {$,esc,btn,link,head,tracks,blank,icon,prefs,fail,refresh,toast,playable,go,date} from './ui.js';
import {P,start,media,stop} from './player.js';
let hosted=null,pending=Promise.resolve();
export function hostSet(keys=null){
 hosted=keys;
}
window.addEventListener('identityclear',()=>hostSet());
function publishPosition(){
 const set=hosted,key=P.id,index=set?.indexOf(key);
 if(!set||!S.admin||!S.room.is_live||index<0||!publicTrack(key)||P.pending)return;
 const state={room_id:'main',is_live:true,asset_key:key,title:title(row(key)),type:row(key).type,position:media.currentTime,playing:!media.paused,queue_index:index,updated_at:new Date().toISOString()};
 pending=pending.then(async()=>{if(hosted===set&&S.room.is_live&&S.admin)await save('shows',state,'update')}).catch(fail)
}
for(const event of ['playing','pause','seeked'])media.addEventListener(event,()=>setTimeout(publishPosition,100));
let interval,following='',audience=[],token=prefs('token')||crypto.randomUUID();
prefs('token',token);
const shows=()=>S.premieres.filter(x=>['scheduled','live'].includes(x.status)).sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
const past=()=>S.premieres.filter(x=>x.status==='ended').sort((a,b)=>b.starts_at.localeCompare(a.starts_at));
const setKeys=s=>(s.queue||[]).filter(x=>x.source!=='private'&&publicTrack(x.key)).map(x=>x.key);
const showTime=v=>esc(new Date(v).toLocaleString([], {dateStyle:'medium',timeStyle:'short'}));
const publicTrack=id=>{const r=row(id);return playable(r)&&!r._private?r:null};
export function live(program){
 const r=S.room,active=r.is_live&&publicTrack(r.asset_key);
 const performances=S.rows.filter(isLive).sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));
 return `<section class="venue">
 <div class="bill"><div><small class="stamp">${r.is_live?'on air':'performance archive'}</small><h1>live</h1><p>${r.is_live?esc(r.live_notes||r.title):'Recordings from the stage and the rehearsal room.'}</p>
 ${active?btn('follow',following?'leave broadcast':'join broadcast',active.id,'primary'):''}${S.admin?link('studio/shows','manage shows ↗','text'):''}</div>${program?program(active,performances):'<div class="lights" aria-hidden="true"></div>'}</div>
 ${r.countdown_target&&Date.parse(r.countdown_target)>Date.now()?`<p>Broadcast starts ${showTime(r.countdown_target)}</p>`:''}
 ${S.announcements.filter(a=>a.is_pinned).map(a=>`<p class="announce">${esc(a.message)}</p>`).join('')}
 ${shows().length?head('coming up')+shows().map(s=>`<article class="credit"><h3>${esc(s.title)}</h3><time>${showTime(s.starts_at)}</time>${S.admin?btn('show','edit',s.id,'text'):''}</article>`).join(''):''}
 ${r.is_live?`<details open><summary>audience</summary><div id="chat"></div><form id="talk"><input placeholder="Name" aria-label="Name" required maxlength="30" name="name" value="${esc(prefs('alias'))}"><input aria-label="Message" name="message" maxlength="320" required placeholder="Write a message"><button class="primary">${RELEASE?'send':'rehearse'}</button></form>${RELEASE?'':'<small>preview messages stay here</small>'}</details>`:''}
 ${past().length?head('past shows')+past().map(s=>`<details><summary>${esc(s.title)} · ${showTime(s.starts_at)}</summary>${setKeys(s).length?btn('replay','play set',s.id,'primary')+tracks(setKeys(s).map(row),true):blank('No public recording of this show is available.')}</details>`).join(''):''}
 ${head('past performances')}${performances.length?tracks(performances,true):blank('No performances have been catalogued yet.',link('songs','browse studio recordings →'))}</section>`
}
function chat(){
 if(!$('#chat'))return;
 const list=S.admin?S.messages:audience;
 $('#chat').innerHTML=list.filter(m=>!m.is_hidden).sort((a,b)=>String(a.created_at).localeCompare(b.created_at)).slice(-50).map(m=>`<p><strong>${esc(m.username)}</strong> ${esc(m.message)} ${S.admin?btn('hideChat','hide',m.id,'text')+btn('timeout','timeout',m.id,'text')+btn('ban','ban',m.id,'text'):''}</p>`).join('')
}
function join(){
 const state=S.room,r=publicTrack(state.asset_key);
 if(!r||!state.is_live){following='';return}
 const offset=Number(state.position||0)+(state.playing?Math.max(0,(Date.now()-Date.parse(state.updated_at))/1000):0);
 following=r.id;return start(r,[r.id],offset,!state.playing)
}
async function poll(){
 if(!$('#chat')&&!$('.venue'))return;
 if(!S.admin||RELEASE){
  const res=await db.from('archive_live_state').select('*').eq('room_id','main').maybeSingle();
  if(res.error||!$('.venue'))return;
  const old=S.room;S.room=res.data||{};
  if(following&&P.id!==following)following='';
  if(following&&!S.room.is_live){following='';stop()}
  if(following&&(old.updated_at!==S.room.updated_at)&&
   (S.room.asset_key!==old.asset_key||S.room.playing!==old.playing||Math.abs(Number(S.room.position)-media.currentTime)>4))await join();
  if(old.is_live!==S.room.is_live||old.asset_key!==S.room.asset_key)refresh()
 }
 if(!$('#chat'))return;
 if(!S.admin)audience=[...(checked(await db.rpc('public_live_chat_history'))||[]),...audience.filter(m=>m.local)];
 else if(RELEASE)S.messages=checked(await db.from('live_chat').select('*').order('created_at',{ascending:false}).limit(100));
 chat()
}
export function leave(){clearInterval(interval);following='';audience=[]}
export function enter(){
 clearInterval(interval);interval=setInterval(()=>poll().catch(fail),8000);
 if($('#talk')){
  chat();poll().catch(fail);
  $('#talk').onsubmit=async e=>{
   e.preventDefault();const f=e.currentTarget,fields=new FormData(f),username=fields.get('name').trim(),message=fields.get('message').trim();
   if(!username||!message)return;const b=$('button',f);b.disabled=true;
   try{
    if(RELEASE)checked(await db.rpc('post_live_chat',{p_username:username,p_message:message,p_token:token}));
    else (S.admin?S.messages:audience).push({local:true,username,message,id:crypto.randomUUID(),user_token:token,created_at:new Date().toISOString()});
    prefs('alias',username);f.elements.message.value='';chat();await poll()
   }catch(err){fail(err)}finally{b.disabled=false}
  }
 }
}
async function moderate(id,reason){
 requireAdmin();const m=S.messages.find(x=>x.id===id);if(!m)return;
 if(reason)await save('bans',{user_token:m.user_token,username:m.username,reason,expires_at:reason==='timeout'?new Date(Date.now()+300000).toISOString():null});
 await save('messages',{id,is_hidden:true},'update');chat()
}
export const roomActions={
 replay(id){const ids=setKeys(past().find(s=>s.id===id));if(ids.length)return start(row(ids[0]),ids)},
 follow(){if(following){following='';stop()}else join();refresh()},
 hideChat:id=>moderate(id),timeout:id=>moderate(id,'timeout'),ban:id=>moderate(id,'ban')
};
