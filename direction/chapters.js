import {S,title,row,groupKey,group,isLive,dateOf} from './store.js';
import {esc,icon,btn,pad,art,play,blank,head,tracks,link,date,playable,prefs,color,has,edit} from './ui.js';
import {gallery,notebook,item,bannerStyle} from './entries.js';
export {bannerStyle};
const intro=(name,info='',extra='')=>`<div class="pageHead"><h1>${esc(name)}</h1><p>${esc(info)}</p>${extra}</div>`;
const span=e=>[...new Set([e.start_date,e.end_date].filter(Boolean).map(x=>date(x)))].join(' – ');
const byDate=(a,b)=>dateOf(a).localeCompare(dateOf(b));
const members=e=>S.rows.filter(r=>r._eras.includes(e)).sort(byDate);
const indexLabel=e=>'chapter '+pad(S.eras.indexOf(e)+1);
const coverFor=(e,rows)=>has(e,'banner')?[e,'banner']:has(e)?[e,'cover']:rows.find(x=>x.type==='image'&&has(x,'file'))?[rows.find(x=>x.type==='image'&&has(x,'file')),'file']:[rows.find(r=>has(r)),'cover'];
function eraRows(list){
 if(!list.length)return blank('No eras are on display yet.',link('timeline','follow the sessions'));
 return `<div class="chapters">${list.map(e=>{
  const rows=members(e),[source,kind]=coverFor(e,rows);
  const n=rows.filter(playable).length;
  return `<a href="#era/${esc(e.id)}">${source?art(source,kind):`<span class="noPlate" aria-hidden="true">${pad(S.eras.indexOf(e)+1)}</span>`}
    <div><small>${indexLabel(e)}${span(e)?' / '+span(e):''}</small><h2>${esc(e.name)}</h2>
    ${n?`<small>${n} recording${n===1?'':'s'}</small>`:''}</div>${icon('out',26)}</a>`
 }).join('')}</div>`
}
function era(e){
 if(!e)return blank('This era is unavailable.',link('eras','all eras'));
 const rows=members(e),music=rows.filter(playable);
 const other=S.eras.filter(x=>x.parent_era_id===e.id||e.parent_era_id===x.id);
 const next=S.eras[S.eras.indexOf(e)+1];
 const people=[...new Set(music.flatMap(r=>r.credits?.map(c=>c.name)||[]))].filter(Boolean);
 const [source,kind]=coverFor(e,rows);
 const posters=rows.filter(r=>r.type==='image'),writing=rows.filter(r=>['note','text'].includes(r.type));
 const groups=new Map();
 for(const r of music){
  const key=r.type==='audio'?groupKey(r):r.id;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r)
 }
 const featured=[...groups.values()].sort((a,b)=>b.length-a.length)[0];
 const hero=has(e,'banner')||has(e);
 const description=[e.description,e.notes].filter(Boolean);
 return `<section class="exhibit" style="--tint:${color(e.accent_color)}">
  <div class="spread">${link('eras','← all eras','back')}<div class="actions">${S.admin?btn('addEraSongs','Add songs to '+e.name,e.id,'text','add songs'):''}${edit(e,'editEra')}</div></div>
  <div class="banner ${hero?(e.banner_style?.mode==='background'?'backdrop':''):'inferred'}" style="${bannerStyle(e.banner_style)}">
    ${hero?art(source,kind):''}<div><small>${indexLabel(e)}${span(e)?' / '+span(e):''}</small><h1>${esc(e.name)}</h1></div>
  </div>
  <div class="context"><div>${music.length?btn('playEra','play this era',e.id,'primary',icon('play',16)+' listen to this era'):''}
   ${music.length?`<small>${groups.size} works / ${music.length} recordings</small>`:''}</div>
   <div>${description.map(t=>`<p>${esc(t)}</p>`).join('')}${people.length?`<small>with ${esc(people.join(', '))}</small>`:''}</div></div>
  ${featured?.length>1?`<section class="evolution">${head('how it changed','item/'+featured.at(-1).id,title(featured.at(-1)))}
    <div>${[featured[0],featured.at(-1)].map((t,i)=>btn('play',(i?'last':'first')+' in this era',t.id,'listenSide',icon('play',20)+`<span>${i?'last':'first'} in this era<small>${date(dateOf(t))} / ${esc(t.version)}</small></span>`)).join('')}</div></section>`:''}
  ${music.length?head('recordings')+tracks([...groups.values()].map(g=>g.at(-1))):''}
  ${writing.length?head('from the notebook')+notebook(writing):''}
  ${posters.length?head('photographs')+gallery(posters):''}
  ${!rows.length?blank('No entries have been linked yet.',S.admin?btn('addEraSongs','Add songs to '+e.name,e.id,'text','add songs'):''):''}
  ${other.length?head('connected eras')+eraRows(other):''}${next?head('next chapter','era/'+next.id,next.name):''}
 </section>`
}
export function timeline(){
 const years=new Map();
 const events=[...S.rows.map(r=>({at:dateOf(r),r})),...S.eras.map(e=>({at:e.start_date||'',e}))].sort((a,b)=>(a.at||'z').localeCompare(b.at||'z'));
 for(const event of events){
  const year=event.at?.slice(0,4)||'undated';
  if(!years.has(year))years.set(year,new Map());
  const days=years.get(year);if(!days.has(event.at))days.set(event.at,[]);
  days.get(event.at).push(event)
 }
 return intro('timeline','Follow the sessions, from the earliest surviving drafts onward.')+`<div class="journal"><aside>${[...years.keys()].map(y=>btn('year',y,y,'text')).join('')}</aside><div>${[...years].map(([year,days])=>`<section id="y${esc(year)}"><h2>${esc(year)}</h2>${[...days].map(([day,events])=>{
  const rows=events.map(e=>e.r).filter(Boolean),eras=events.map(e=>e.e).filter(Boolean);
  const all=new Map();for(const r of rows)all.set(r.type==='audio'?groupKey(r):r.id,r);
  return `<div class="day"><time>${date(day)}</time>${eras.length?eraRows(eras):''}${[...all.values()].map(r=>{
   const takes=group(r),old=takes.at(-1),n=rows.filter(x=>takes.includes(x)).length;
   const info=r.type!=='audio'?r.type:isLive(r)?'live performance':n>1?n+' takes in one day':takes.length===1?'recording':old===r?'first take':takes[0]===r?'latest take':r.version;
   return `<div class="moment"><a href="#item/${esc(r.id)}"><small>${esc(info)}</small><h3>${esc(title(r))}</h3>${r.notes?`<p>${esc(r.notes.slice(0,170))}</p>`:''}</a>${playable(r)?play(r):''}${r.type==='image'?art(r,'file'):''}</div>`
  }).join('')}</div>`
 }).join('')}</section>`).join('')||blank('No dated entries yet.')}</div></div>`
}

export const pages={
 eras:()=>intro('eras','',S.admin?`<div class="actions">${btn('newEra','new era','','primary')}${btn('addEraSongs','add songs','','text')}</div>`:'')+eraRows(S.eras),
 notes:()=>intro('notebook','',S.admin?btn('create','write a note','text','primary'):'')+notebook(),
 gallery:()=>intro('photographs','',S.admin?btn('create','add image','image','primary'):'')+gallery(),
 history:()=>intro('recently played','On this device.',btn('historyClear','clear history','','text'))+tracks((prefs('history')||[]).map(row).filter(Boolean),true),
 timeline,item:id=>item(row(id)),era:id=>era(S.eras.find(e=>e.id===id)),
 updates:()=>intro('archive log')+S.changes.slice().sort((a,b)=>b.happened_at.localeCompare(a.happened_at)).slice(0,200).map(x=>`<div class="credit"><time>${date(x.happened_at,true)}</time>${row(x.asset_id)?link('item/'+x.asset_id,x.title):esc(x.title)}<small>${esc(x.action)}</small></div>`).join('')
};
