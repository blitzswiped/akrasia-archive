import {S,db,connect,load,row,title,isLive,groupKey,requireAdmin,checked,RELEASE} from './store.js';
import {$,$$,esc,icon,ib,btn,link,dialog,close,fail,prefs,go,refresh,blank,hydrate,toast,playable,listenable} from './ui.js';
import {P,commands,start,stop,sync,expanded,media} from './player.js';
import {pages,catalog,results} from './exhibition.js';
import {studio,tools,setupStudio} from './studio.js';
import {live,roomActions,enter,leave} from './live.js';
const main=$('#main'),modal=$('#modal');
const path=()=>location.hash.slice(1).split('/').map(x=>{try{return decodeURIComponent(x)}catch{return ''}});
const links=[['songs','songs'],['eras','eras'],['timeline','timeline'],['live','live'],['notes','notes'],['gallery','photos']];
const initial=new URLSearchParams(location.search);
let previous='',savedSearch=[],loading=false,again=false;
function mast(section){
 $('#mast').innerHTML=`<a class="brand" href="#home"><img alt="" src="mark.svg">akrasia / archive</a><nav aria-label="Archive">${links.map(([h,t])=>`<a href="#${h}" ${h===section?'aria-current="page"':''}>${t}</a>`).join('')}</nav><div class="tools">${S.admin?link('studio','studio','text'):''}${ib('search','Search')}${ib('menu','Menu')}</div>`;
 $('#screen').innerHTML=`<footer><small>akrasia / archive</small>${link('history','history')}${link('updates','archive log')}${btn('settings','settings')}${link('studio',S.admin?'studio':'sign in')}</footer>`
}
function menu(){
 dialog('archive',`<div class="menu">${[['home','home'],...links,['history','recently played'],['updates','archive log'],['studio',S.admin?'studio':'sign in']].map(([k,v])=>link(k,v)).join('')}${btn('settings','settings')}${S.user?btn('logout','sign out'):''}</div>`)
}
function settings(){
 dialog('listening',`<div class="form">${[['autoplay','Play the next recording'],['still','Reduce motion']].map(([k,t])=>`<label class="check"><input type="checkbox" data-pref="${k}" ${(k==='autoplay'?prefs(k)!==false:prefs(k))?'checked':''}>${t}</label>`).join('')}${btn('historyClear','Clear listening history','','text')}${S.user?btn('logout','Sign out','','text'):link('studio','Studio sign in →')}</div>`)
}
function auth(recover){
 return `<section class="auth"><h1>${recover?'new password':'studio'}</h1><p>${recover?'Choose a new password for the signed-in account.':'Sign in with your archive administrator account.'}</p><form class="form" id="auth">${recover?'':'<label>Email<input autocomplete="email" type="email" name="email" required></label>'}<label>Password<input type="password" name="password" minlength="8" autocomplete="${recover?'new-password':'current-password'}" required></label><button class="primary">${recover?'change password':'sign in'}</button>${recover||!RELEASE?'':btn('reset','Forgot password?','','text')}<p id="authError" role="alert"></p></form></section>`
}
function draw(navigate=false){
 if(!S.ready)return;
 const [section='home',id]=path(),k=section||'home';
 if(navigate){
  close();leave();main.focus({preventScroll:true});window.scrollTo(0,0)
 }
 if(k==='playing'&&!previous.startsWith('playing'))P.returnTo=previous||'home';
 previous=location.hash.slice(1)||'home';
 mast(k==='era'?'eras':k);
 document.body.classList.toggle('dark',['playing','live','gallery'].includes(k)||k==='item'&&(row(id)?.type==='image'||isLive(row(id))));
 if($('#transport').parentNode!==document.body)document.body.append($('#transport'));
 let html;
 if(k==='password'&&!RELEASE)html=blank('Account changes are disabled in this preview.',link('studio','return to studio'));
 else if(k==='songs')html=catalog(...(id?['','songs','tag/'+id]:savedSearch));
 else if(k==='playing')html=expanded(id);
 else if(k==='studio'||k==='password')html=k==='studio'&&S.admin?studio(id):auth(k==='password');
 else if(k==='live')html=live();
 else html=Object.hasOwn(pages,k)?pages[k](id):blank('Page unavailable.',link('home','return home'));
 main.innerHTML=html;
 document.title=(k==='home'?'':(k==='item'?title(row(id)):k)+' / ')+'akrasia / archive';
 if(k==='songs')filter();
 if(k==='studio'&&S.admin)setupStudio(id);
 if(k==='live')enter();
 if(k==='item'&&row(id)?.type==='text'&&!row(id).text_content&&row(id).storage_path)readFile(row(id));
 sync();hydrate()
}
async function readFile(r){
 const {mediaURL}=await import('./store.js');const p=$('.prose');
 try{const response=await fetch(await mediaURL(r));if(!response.ok)throw Error();p.textContent=await response.text()}catch{p.textContent=r.notes||'This text file could not be loaded.'}
}
function filter(){
 savedSearch=['q','kind','eraFilter','sort'].map(k=>$('#'+k).value);results();sync()
}
function options(id){
 const r=row(id);
 dialog(title(r),`<div class="menu">${link('item/'+id,'open details')}${listenable(r)?btn('play',P.id===id&&!media.paused?'pause':'listen',id)+btn('add','add to queue',id):playable(r)?'<p class="unavailable">This recording is unavailable.</p>':''}${btn('share','copy link',id)}${S.admin?btn('edit','edit',id)+(r.type==='audio'?btn('songStory','song description',id)+btn('unavailable',r.unavailable?'make available':'mark unavailable',id)+btn('revision','add version',id):'')+btn('remove','remove…',id):''}</div>`)
}
const actions={
 ...commands,...roomActions,close,menu,settings,more:options,
 historyClear(){prefs('history',[]);close();refresh();toast('History cleared')},
 async share(id){await navigator.clipboard.writeText(location.origin+location.pathname+'#item/'+encodeURIComponent(id));toast('Link copied')},
 catalog(){go('songs')},
 search(){savedSearch=['','all','','newest'];go('songs');setTimeout(()=>$('#q')?.focus(),60)},
 clear(){savedSearch=['','all','','newest'];go('songs')},
 year(id){document.getElementById('y'+id)?.scrollIntoView()},
 playEra(id){
  const used=new Set(),rows=S.rows.filter(r=>listenable(r)&&r._eras.some(e=>e.id===id)&&!used.has(groupKey(r))&&used.add(groupKey(r)));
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
  if(a.classList.contains('skip')){e.preventDefault();main.focus();return}
  close();if(a.hash===location.hash)draw(true);return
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
document.addEventListener('input',e=>{if(e.target.closest('.filters'))filter()});
document.addEventListener('change',e=>{
 if(e.target.dataset.pref){prefs(e.target.dataset.pref,e.target.checked);document.documentElement.classList.toggle('still',!!prefs('still'))}
});
document.addEventListener('keydown',e=>{
 if(modal.open||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.key==='/'&&S.ready){e.preventDefault();actions.search()}
 if(e.key===' '&&P.id&&!e.target.closest('button,a,summary')){e.preventDefault();commands.toggle()}
 if(e.key==='Escape'&&path()[0]==='playing')commands.collapse();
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
window.addEventListener('hashchange',()=>draw(true));
window.addEventListener('redraw',()=>draw());
window.addEventListener('identityclear',()=>{close();stop();leave();main.innerHTML='<div class="wait">checking access…</div>';mast('')});
async function boot(){
 if(loading){again=true;return}
 loading=true;
 try{
  if(db)await load();else await connect(boot);
  if(!location.hash&&initial.has('admin'))history.replaceState(null,'','#studio');
  if(S.ready)draw();else again=true
 }catch(e){
  main.innerHTML=blank('Could not open the archive. '+e.message,btn('retry','try again','','primary'))
 }finally{
  loading=false;
  if(again){again=false;boot()}
 }
}
document.documentElement.classList.toggle('still',!!prefs('still'));
window.addEventListener('load',boot,{once:true});
