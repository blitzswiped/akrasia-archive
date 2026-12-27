import {S,title,mediaURL,isLive,group,dateOf} from './store.js';
export const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>Array.from(p.querySelectorAll(s));
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad=x=>String(x).padStart(2,'0');
export const clamp=(n,min,max,fallback)=>n!=null&&Number.isFinite(+n)?Math.min(max,Math.max(min,+n)):fallback;
export const color=x=>/^#[a-f\d]{6}$/i.test(x)?x:'#ee4922';
export function date(x,short=false){
 if(!x)return 'undated';
 const d=new Date(String(x).slice(0,10)+'T12:00:00');
 return isNaN(d)?'undated':d.toLocaleDateString('en-US',{month:short?'short':'long',day:'numeric',year:'numeric'})
}
const paths={
 play:'M6 3L21 12 6 21Z',pause:'M5 4H10V20H5ZM14 4H19V20H14Z',next:'M4 4L17 12 4 20ZM17 4H20V20H17Z',prev:'M20 4L7 12 20 20ZM4 4H7V20H4Z',
 arrow:'M3 12H21M14 5L21 12 14 19',back:'M21 12H3M10 5L3 12 10 19',up:'M6 15L12 9 18 15',down:'M6 9L12 15 18 9',out:'M5 19L19 5M6 5H19V18',
 search:'M17.2 10.3a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15L21 21',menu:'M2 8H22M2 16H22',close:'M5 5L19 19M19 5L5 19',plus:'M4 12H20M12 4V20',
 queue:'M3 6H21M3 12H21M3 18H14',edit:'M4 16L16 4Q17 3 18 4L20 6Q21 7 20 8L8 20L3 21ZM14 6L18 10',
 more:'M4 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2M12 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2M20 11a1 1 0 1 1 0 2a1 1 0 1 1 0-2',
 sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
 loop:'M3 13V10Q3 6 7 6H20M16 2L20 6 16 10M21 11V14Q21 18 17 18H4M8 14L4 18 8 22',
 shuffle:'M3 6C11 6 13 18 21 18M3 18Q7 18 10 14M14 10Q18 6 21 6M18 3L21 6 18 9M18 15L21 18 18 21'
};
export const icon=(name,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','pause','next','prev'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[name]}"/></svg>`;
export const btn=(doIt,label,id='',cls='',html=esc(label))=>`<button type="button" data-do="${doIt}" data-id="${esc(id)}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${html}</button>`;
export const ib=(action,label,id='',name=action,cls='')=>btn(action,label,id,'ib '+cls,icon(name));
export const link=(hash,text,cls='')=>`<a href="#${esc(hash)}" class="${cls}">${esc(text)}</a>`;
export const edit=(r,kind='edit')=>S.admin?btn(kind,'Edit',r.id,'text',icon('edit',16)+' edit'):'';
export const head=(label,dest,text='see all')=>`<div class="rule"><h2>${esc(label)}</h2>${dest?`<a href="#${esc(dest)}">${esc(text)} ${icon('arrow',17)}</a>`:''}</div>`;
export const blank=(msg,action='')=>`<div class="blank">${esc(msg)} ${action}</div>`;
export const option=(id,label,value)=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`;
export const has=(r,k='cover')=>!!(r?.[k+'_url']||r?.[k==='file'?'storage_path':k+'_storage_path']);
export function art(r,kind='cover',cls='',alt=''){
 if(!r)return '';
 const seed=[...title(r)].reduce((a,c)=>(a*31+c.codePointAt(0))%104729,0);
 return `<div class="art print${seed%6} ${cls}" style="--angle:${seed%150}deg"><i></i>${has(r,kind)?`<img loading="lazy" alt="${esc(alt)}" data-art="${esc(r.id)}" data-kind="${kind}">`:''}</div>`;
}
const observer=new IntersectionObserver(entries=>entries.forEach(({target:img,isIntersecting})=>{
 if(!isIntersecting)return;
 observer.unobserve(img);
 const key=img.dataset.art,r=S.map.get(key)||S.eras.find(e=>e.id===key);
 const failed=()=>{if(img.isConnected){img.parentElement.classList.add('lost');img.remove()}};
 img.onerror=failed;img.onload=()=>img.classList.add('ready');
 mediaURL(r,img.dataset.kind).then(url=>{if(url)img.src=url;else failed()}).catch(failed)
}),{rootMargin:'120px'});
export function hydrate(){
 observer.disconnect();$$('img[data-art]:not([src])').forEach(img=>observer.observe(img))
}
const findLink=name=>{
 const q=String(name||'').trim().toLowerCase();
 if(!q)return null;
 const era=S.eras.find(e=>e.name.toLowerCase()===q);
 if(era)return ['#era/'+era.id,era.name];
 const version=q.match(/^(.*)\s+(v?\d+)$/);
 const takes=version?S.rows.filter(r=>(title(r).toLowerCase()===version[1].trim()||(r.title||'').toLowerCase()===version[1].trim())&&String(r.version||'').toLowerCase().replace(/^v/,'')===version[2].replace(/^v/,'')):[];
 const take=takes[0]||S.rows.find(r=>(r.title||'').toLowerCase()===q||title(r).toLowerCase()===q);
 return take?['#item/'+take.id,title(take)+(takes[0]&&take.version?' '+take.version:'')]:null
};
export function rich(text,links=true){
 let html=esc(text||'');
 html=html.replace(/\[\[([^\]\n]+)\]\]/g,(all,name)=>{
  const hit=findLink(name);
  if(!hit)return all;
  return links?`<a href="${hit[0]}">${esc(hit[1])}</a>`:esc(hit[1])
 });
 html=html.replace(/\[([^\]\n]+)\]\((#[\w/-]+|https:\/\/[^)\s]+)\)/g,(all,label,href)=>links?`<a href="${href}">${label}</a>`:label);
 html=html.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
 return html.replace(/\n/g,'<br>')
}
export const playable=r=>['audio','video'].includes(r?.type);
export const listenable=r=>playable(r)&&(!r.unavailable||S.admin);
export const play=(r,cls='')=>listenable(r)?btn('play','Play '+title(r),r.id,'ib play '+cls,icon('play',16)):playable(r)?`<small class="unavailable">unavailable</small>`:'';
export function tracks(rows,versions=false){
 return rows.length?`<div class="tracks">${rows.map((r,i)=>{
 const n=versions?0:group(r).length;
 const state=r.unavailable?'unavailable':versions?r.version:isLive(r)?'live':n>1?n+' versions':r.type==='audio'?'recording':r.type;
 return `<article class="track" data-row="${esc(r.id)}"><small>${pad(i+1)}</small>${playable(r)?play(r):''}<a href="#item/${esc(r.id)}">${art(r,r.type==='image'?'file':'cover')}<span><strong>${esc(title(r))}</strong><em>${esc(r._eras[0]?.name||r.mood||date(dateOf(r),true))}</em></span></a><small>${esc(state)}</small><time>${date(dateOf(r),true)}</time>${ib('more','Options for '+title(r),r.id)}</article>`
 }).join('')}</div>`:blank('No entries here yet.');
}
let timer;
export function toast(message){
 clearTimeout(timer);$('#notice').textContent=message;timer=setTimeout(()=>$('#notice').textContent='',4500)
}
export const close=()=>$('#modal').close();
export function dialog(label,html,cls=''){
 const d=$('#modal');d.className=cls;
 d.innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${esc(label)}</h2>${ib('close','Close')}</div>${html}<p id="problem" role="alert"></p>`;
 if(!d.open)d.showModal();
 d.scrollTop=0;hydrate();$('[autofocus]',d)?.focus()
}
export function fail(err){
 const msg=err?.message||String(err);
 if($('#modal').open){$('#problem').textContent=msg;$('#problem').scrollIntoView({block:'nearest'})}else toast(msg)
}
export function prefs(key,value){
 try{if(value!==undefined)localStorage.setItem('aa/'+key,JSON.stringify(value));return JSON.parse(localStorage.getItem('aa/'+key))}catch{return null}
}
export function go(path){if(location.hash==='#'+path)refresh();else location.hash=path}
export function refresh(){window.dispatchEvent(new Event('redraw'))}
