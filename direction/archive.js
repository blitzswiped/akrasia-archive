import {S,db,connect,load,row,title,isLive,groupKey,requireAdmin,checked,RELEASE,songStory,versionNote,reindex,group} from './store.js';
import {$,$$,esc,icon,ib,btn,link,dialog,close,fail,prefs,go,refresh,blank,hydrate,toast,playable,listenable,rich} from './ui.js';

import * as ink from './engine.js';
import * as transport from './player.js';
import {mediaURL,dateOf} from './store.js';
import {pages} from './exhibition.js';
const {P,commands,start,stop,media}=transport;
import {studio,tools,setupStudio} from './studio.js';
import {live,roomActions,enter,leave} from './live.js';
const main=$('#main'),modal=$('#modal');
const path=()=>location.hash.slice(1).split('/').map(x=>{try{return decodeURIComponent(x)}catch{return ''}});
const links=[['songs','songs'],['eras','eras'],['timeline','timeline'],['live','live'],['notes','notes'],['gallery','photos']];
const initial=new URLSearchParams(location.search);
const homeKey='akrasia.ink.home.v1';
const testLink=()=>initial.has('test');
const listParam=key=>(initial.get(key)||'').split(',').map(x=>{try{return decodeURIComponent(x)}catch{return ''}}).filter(Boolean);
function savedHome(){try{return JSON.parse(localStorage.getItem(homeKey)||'[]').filter(Boolean).slice(0,4)}catch{return []}}
function applyTestVersion(){
 if(!testLink())return;
 const allow=new Set(listParam('songs')),see=new Set(listParam('see'));
 const songOpen=r=>group(r).some(x=>allow.has(x.id));
 S.rows=S.rows.filter(r=>{
  if(r._private)return false;
  if(r.type==='audio'&&!isLive(r))return songOpen(r);
  if(isLive(r)||r.type==='video')return see.has('live');
  if(r.type==='text')return see.has('notes')&&(!r.recording_id||allow.has(r.recording_id)||songOpen(row(r.recording_id)||{}));
  if(r.type==='image')return see.has('gallery')&&(!r.recording_id||allow.has(r.recording_id)||songOpen(row(r.recording_id)||{}));
  return false;
 });
 const kept=new Set(S.rows.map(r=>r.id));
 S.links=S.links.filter(l=>kept.has(l.asset_id));
 S.eras=S.eras.filter(e=>see.has('eras')&&S.links.some(l=>l.era_id===e.id));
 S.admin=false;S.user='';S.private=[];S.guest=true;
 reindex();
}

let previous='home',last='',loading=false,opened=false;
const label=k=>({gallery:'photos',history:'recent',updates:'log',password:'studio',missing:'archive',item:sectionFor(row(path()[1]))})[k]||k;
function sectionFor(r){
 if(!r)return 'archive';
 if(r.type==='image')return 'photos';
 if(!playable(r))return 'notes';
 return isLive(r)?'live':'songs'
}
function navigation(){
 const see=S.guest?new Set(listParam('see')):null;
 const open=links.filter(([key])=>!see||see.has(key));
 const routes=[['home','home'],...open,...(S.guest?[]:[['history','recently played'],['updates','archive log']])];
 if(S.guest&&see?.has('history'))routes.push(['history','recently played']);
 if(P.id)routes.splice(1,0,['playing','now playing']);
 ink.panel('akrasia / '+label(ink.ui.scene==='home'?'archive':ink.ui.scene),`<div class="routes">${routes.map(([key,name],i)=>`<a href="#${key}" ${path()[0]===key?'aria-current="page"':''}>${ink.micro(String(i+1).padStart(2,'0'))}<span>${name}</span>${ink.glyph('out',18)}</a>`).join('')}</div>
 <div class="options">${ink.btn('search','search songs')}${ink.btn('preferences','settings')}${S.guest?'<a href="'+esc(location.pathname+(initial.has('staff')?'?staff':''))+'">leave test version</a>':'<a href="#studio">'+(S.admin?'studio':'sign in')+'</a>'}</div>`,'map connectedMenu')
}
function before(target){
 const [section,id]=path(),k=section||'home';
 close();
 if(last!==target){
  if(last.split('/')[0]==='live'&&k!=='live')leave();
  if(k==='playing'&&!last.startsWith('playing'))previous=last||'home';
  if(k==='songs'&&id){
   ink.ui.search=id;ink.ui.filter='all';ink.browse.month='';ink.browse.view='index'
  }
  last=target
 }
 if(transport.index())void transport.covers().then(changed=>{if(changed)ink.refreshArt()});
 ink.ui.admin=S.admin;
 if(S.guest){
  const see=new Set(listParam('see'));
  const section=k==='era'?'eras':k==='item'?sectionFor(row(id)):k;
  const open=k==='home'||k==='playing'||(k==='item'&&row(id))||see.has(section)||(section==='songs'&&see.has('songs'));
  if(!open)return k==='item'?'missing':'home';
 }
 return k==='era'&&!id?'eras':(['home','songs','playing','live','password','studio'].includes(k)||Object.hasOwn(pages,k))?k:'missing'
}
function program(active,performances){
 const r=active||performances[0];
 if(!r)return `<div class="setList">${link('timeline','explore the timeline ↗','text')}</div>`;
 return `<div class="setList">${ink.micro((active?'on air':'latest performance')+'  /  '+dateOf(r))}
  <h2>${esc(title(r))}</h2>${r.notes?`<p>${rich(r.notes.slice(0,185),false)}</p>`:''}
  <div class="actions">${active?'':btn('play','play performance',r.id,'primary',icon('play',16)+' play performance')}${link('item/'+r.id,'view recording ↗','text')}</div>
 </div>`
}
function page(k){
 const id=path()[1];
 let html;
 if(k==='home'&&!ink.library.length)html=blank('No songs are available yet.',link('eras','explore eras'));
 else if(['home','songs','playing'].includes(k))return;
 else if(k==='password'&&!RELEASE)html=blank('Account changes are disabled in this preview.',link('studio','return to studio'));
 else if(k==='studio'||k==='password')html=k==='studio'&&S.admin?studio(id):auth(k==='password');
 else if(k==='live'){
  const films=S.rows.filter(r=>r.type==='video'&&!isLive(r));
  html=live(program)+(films.length?'<div class="rule"><h2>films</h2></div>'+films.map(r=>link('item/'+r.id,title(r),'text')).join(''):'')
 }
 else html=Object.hasOwn(pages,k)?pages[k](id):blank(S.guest?'This song is not in this test version.':'Page unavailable.',link('home','return home'));
 return `<div class="archivePage">${html}</div>`
}
function after(k){
 const id=path()[1];
 document.body.classList.toggle('secondaryPage',!!$('.archivePage'));
 if(S.guest){
  const see=new Set(listParam('see'));
  for(const a of $$('#mast nav a')){
   const href=a.getAttribute('href')||'';
   if(href==='#songs')a.hidden=!see.has('songs');
   if(href==='#era'||href==='#eras')a.hidden=!see.has('eras');
  }
 }
 if(k==='studio'&&S.admin)setupStudio(id);
 if(k==='live')enter();
 if(k==='item'&&row(id)?.type==='text'&&!row(id).text_content&&row(id).storage_path)readFile(row(id));
 if(k==='era'||k==='live'){
  const item=k==='live'?S.rows.filter(isLive).map(r=>transport.takeFor(r.id)?.item).find(x=>x?.cover):ink.library.find(x=>x.cover&&x.versions.some(v=>v.record._eras.some(e=>e.id===id)));
  document.body.classList.toggle('hasInk',!!item);
  if(item)ink.painting.show(ink.skin(item))
 }
 if(k==='item'&&row(id)?.type==='audio'&&group(row(id)).length>1){
  const versions=group(row(id));
  const actions=$('.record .actions');
  actions?.insertAdjacentHTML('beforeend',btn('compareVersions','compare versions',id,'text'));
  const controls=document.createElement('div');
  controls.className='evolution';controls.innerHTML=`<div>${[versions.at(-1),versions[0]].map((v,i)=>btn('play',i?'latest take':'first take',v.id,'listenSide',icon('play',17)+`<span>${i?'latest take':'first take'}<small>${esc(v.version)} / ${esc(dateOf(v))}</small></span>`)).join('')}</div>`;
  $('.record .two')?.after(controls)
 }
 if(k==='playing'&&P.id){
  if(id==='versions')ink.takes(ink.player.item);
  if(id==='queue')ink.drawer()
 }
 if(S.errors.length&&k==='studio'&&S.admin&& !$('.warning'))main.insertAdjacentHTML('afterbegin',`<p class="warning">Unavailable sections · ${esc(S.errors.join(', '))}</p>`);
 hydrate()
}
function panel(content){
 if(S.admin)return content;
 const t=document.createElement('template');t.innerHTML=content;
 for(const el of t.content.querySelectorAll('[data-cmd=edit],[data-cmd=studio],[data-cmd=unavailable],[data-cmd=addVersion],[data-cmd=remove],[data-cmd=songStory]'))el.remove();
 return t.innerHTML
}
const activeRecord=id=>ink.selected(ink.byId(id)).record;
ink.commands.songStory=id=>{try{requireAdmin();ink.modal.close();tools.songStory(activeRecord(id).id)}catch(e){fail(e)}};
ink.attach({
 ready:()=>opened&&S.ready,lookup:transport.lookup,info:transport.info,
 skin:(item,v)=>v.cover?{...item,cover:v.cover}:item,
 source:v=>mediaURL(v.record),autoplay:()=>prefs('autoplay')!==false,heard:transport.heard,
 tick:transport.tick,sync:transport.sync,before,page,after,previous:()=>previous,label,panel,
 permitted:cmd=>cmd==='studio'||((cmd==='edit'||cmd==='songStory'||cmd==='unavailable'||cmd==='addVersion'||cmd==='remove')&&S.admin),
 earlyName:()=>S.eras[0]?.name,
 related(text){
  const terms=text.trim().toLowerCase().split(/\s+/);
  const match=s=>terms.every(t=>s.toLowerCase().includes(t));
  const see=S.guest?new Set(listParam('see')):null;
  const others=[...(see&&!see.has('eras')?[]:S.eras.filter(e=>match([e.name,e.description,e.notes].join(' '))).map(e=>['era/'+e.id,e.name,'era'])),
    ...S.rows.filter(r=>(r.type!=='audio'||isLive(r))&&match(r._search)).map(r=>['item/'+r.id,title(r),sectionFor(r)])];
  if(!others.length)return '';
  return `<section class="relatedSearch">${ink.micro('elsewhere in the archive')}${others.map(([path,name,type])=>`<a href="#${esc(path)}"><span>${esc(name)}</span>${ink.micro(type)}${ink.glyph('out',18)}</a>`).join('')}</section>`
 },
 door(){
  if(S.guest&&!listParam('see').includes('eras'))return '';
  const era=S.eras[0];if(!era)return '';
  const first=ink.library.find(item=>item.versions.some(v=>v.record._eras.includes(era)));
  return `<a class="eraDoor" href="#era/${esc(era.id)}"><span>${ink.micro('chapter 01  /  '+(era.start_date||'eras'))}<strong>${esc(era.name)} ${ink.glyph('out',27)}</strong></span>${first?ink.cover(first):''}</a>`
 }
},{
 menu:navigation,
 preferences(){ink.modal.close();settings()},
 studio(){ink.modal.close();go('studio')},
 edit(id){try{requireAdmin();ink.modal.close();tools.edit(activeRecord(id).id)}catch(e){fail(e)}},
 unavailable(id){try{requireAdmin();ink.modal.close();tools.unavailable(row(id)?id:activeRecord(id).id)}catch(e){fail(e)}},
 addVersion(id){try{requireAdmin();ink.modal.close();tools.revision(activeRecord(id).id)}catch(e){fail(e)}},
 remove(id){try{requireAdmin();ink.modal.close();tools.remove(activeRecord(id).id)}catch(e){fail(e)}},
 details(id){ink.modal.close();go('item/'+encodeURIComponent(activeRecord(id).id))},
 notes(id){
  const r=activeRecord(id),story=songStory(r),note=versionNote(r);
  const linked=S.rows.filter(x=>x.recording_id===r.id&&!playable(x));
  ink.panel('song story',`${story?`<div class="songStory">${rich(story)}</div>`:'<p class="copy">No song description yet.</p>'}
   <p class="micro">${esc(r.version||'this version')}</p><div class="copy">${rich(note||'No notes for this version.')}</div>
   <div class="menu">${linked.map(x=>link('item/'+x.id,title(x))).join('')}${S.admin?ink.btn('songStory','edit song description',undefined,id)+ink.btn('edit','edit this version',undefined,id)+ink.btn('unavailable',r.unavailable?'make available':'mark unavailable',undefined,r.id)+ink.btn('addVersion','add version',undefined,id)+ink.btn('remove','remove this version',undefined,id):''}</div>`)
 }
});

function settings(){
 dialog('listening',`<div class="form">${[['autoplay','Play the next recording'],['still','Reduce motion']].map(([k,t])=>`<label class="check"><input type="checkbox" data-pref="${k}" ${(k==='autoplay'?prefs(k)!==false:prefs(k))?'checked':''}>${t}</label>`).join('')}${btn('historyClear','Clear listening history','','text')}${S.user?btn('logout','Sign out','','text'):link('studio','Studio sign in →')}</div>`)
}
function auth(recover){
 return `<section class="auth"><h1>${recover?'new password':'studio'}</h1><p>${recover?'Choose a new password for the signed-in account.':'Sign in with your archive administrator account.'}</p><form class="form" id="auth">${recover?'':'<label>Email<input autocomplete="email" type="email" name="email" required></label>'}<label>Password<input type="password" name="password" minlength="8" autocomplete="${recover?'new-password':'current-password'}" required></label><button class="primary">${recover?'change password':'sign in'}</button>${recover||!RELEASE?'':btn('reset','Forgot password?','','text')}<p id="authError" role="alert"></p></form></section>`
}

async function readFile(r){
 const {mediaURL}=await import('./store.js');const p=$('.prose');
 try{const response=await fetch(await mediaURL(r));if(!response.ok)throw Error();p.textContent=await response.text()}catch{p.textContent=r.notes||'This text file could not be loaded.'}
}

function options(id){
 const r=row(id);
 dialog(title(r),`<div class="menu">${link('item/'+id,'open details')}${listenable(r)?btn('play',P.id===id&&!media.paused?'pause':'listen',id)+btn('add','add to queue',id):playable(r)?'<p class="unavailable">This recording is unavailable.</p>':''}${btn('share','copy link',id)}${r.unavailable&&S.admin?'<p class="unavailable">Marked unavailable for visitors.</p>':''}${S.admin?btn('edit','edit',id)+(r.type==='audio'?btn('songStory','song description',id)+btn('unavailable',r.unavailable?'make this version available':'mark this version unavailable',id)+btn('revision','add version',id):'')+btn('remove','remove…',id):''}</div>`)
}
const actions={

 ...commands,...roomActions,close,settings,more:options,
 compareVersions(id){const entry=transport.takeFor(id);if(entry)ink.takes(entry.item)},
 historyClear(){prefs('history',[]);ink.browse.recent=[];try{localStorage.removeItem(ink.historyKey)}catch{}close();refresh();toast('History cleared')},
 async share(id){await navigator.clipboard.writeText(location.origin+location.pathname+'#item/'+encodeURIComponent(id));toast('Link copied')},

 catalog(){go('songs')},search(){ink.commands.search()},clear(){ink.commands.clear()},
 year(id){document.getElementById('y'+id)?.scrollIntoView()},
 playEra(id){
  const byProject=new Map();
  const ordered=S.rows.filter(r=>listenable(r)&&r._eras.some(e=>e.id===id)).sort((a,b)=>dateOf(a).localeCompare(dateOf(b)));
  for(const r of ordered)byProject.set(r.type==='audio'?groupKey(r):r.id,r);
  const rows=[...byProject.values()];
  if(rows.length)return start(rows[0],rows.map(r=>r.id))
 },
 async logout(){stop();checked(await db.auth.signOut());go('home')},
 async reset(){
  if(!RELEASE)throw Error('Account changes disabled in preview.');const email=$('[name=email]');if(!email.reportValidity())return;
  checked(await db.auth.resetPasswordForEmail(email.value,{redirectTo:location.origin+'/?recover=1'}));toast('Check your email for a recovery link.')
 },
 retry(){if(!window.supabase)return location.reload();return boot()}
};
document.addEventListener('click',async e=>{
 const a=e.target.closest('a'),b=e.target.closest('[data-do]');

 if(a){
  if(a.target||e.defaultPrevented)return;
  close();
  if(a.hash===location.hash){e.preventDefault();ink.render()}
  return
 }
 if(!b||b.disabled)return;
 const {do:act,id}=b.dataset;
 try{
  if(modal.open&&b.closest('.menu'))close();
  if(Object.hasOwn(actions,act)){
   const result=await actions[act](id,b);
   if(act==='play'&&row(id)?.type==='video'&&!modal.open)go('playing');
   return result
  }
  requireAdmin();if(Object.hasOwn(tools,act))await tools[act](id,b)
 }catch(err){fail(err)}
});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='auth')return;
 e.preventDefault();const f=e.target,b=$('button',f);b.disabled=true;
 try{
  const fields=Object.fromEntries(new FormData(f));
  if(fields.email){
   checked(await db.auth.signInWithPassword(fields));await boot();
   if(!S.admin)throw Error('This account does not have studio access.')
  }else{if(!RELEASE)throw Error('Account changes disabled in preview.');checked(await db.auth.updateUser(fields));go('studio')}
 }catch(err){const out=$('#authError');if(out)out.textContent=err.message;else fail(err)}
 finally{b.disabled=false}
});

document.addEventListener('change',e=>{
 if(e.target.dataset.pref){prefs(e.target.dataset.pref,e.target.checked);document.documentElement.classList.toggle('still',!!prefs('still'));ink.painting.settle()}
});
document.addEventListener('keydown',e=>{

 if(modal.open||ink.modal.open||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.key==='ArrowLeft')$('.neighbors a:first-child')?.click();
 if(e.key==='ArrowRight')$('.neighbors a:last-child')?.click()
});
let touch;
main.addEventListener('touchstart',e=>{touch=e.target.closest('.photograph')?e.touches[0]:null},{passive:true});
main.addEventListener('touchend',e=>{
 if(!touch)return;
 const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y)*1.5)$(x>0?'.neighbors a:first-child':'.neighbors a:last-child')?.click();touch=null
});

window.addEventListener('redraw',()=>{if(!opened)return;ink.showHome(testLink()?(listParam('home').length?listParam('home'):listParam('songs')):savedHome());ink.render()});
window.addEventListener('identityclear',()=>{
 opened=false;previous='home';last='';close();modal.replaceChildren();leave();transport.reset()
});
async function boot(){
 if(loading)return;loading=true;
 try{
  if(db)await load();else await connect(boot);
  applyTestVersion();
  ink.setHome(testLink()? (listParam('home').length?listParam('home'):listParam('songs')) : savedHome());
  if(!location.hash&&initial.has('admin'))history.replaceState(null,'','#studio');

  if(!S.ready)return;
  opened=true;ink.render();
 }catch(e){
  main.innerHTML=blank('Could not open the archive. '+e.message,btn('retry','try again','','primary'))
 }finally{loading=false}
}
document.documentElement.classList.toggle('still',!!prefs('still'));
window.addEventListener('load',boot,{once:true});
