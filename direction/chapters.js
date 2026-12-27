import {S,title,row,groupKey,dateOf} from './store.js';
import {esc,icon,btn,pad,art,play,blank,head,tracks,link,date,playable,prefs,color,has,edit,rich} from './ui.js';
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
const phasesOf=e=>(Array.isArray(e.phases)?e.phases:[]).filter(p=>p&&p.title).slice().sort((a,b)=>String(a.start_date||'').localeCompare(String(b.start_date||'')));
function phaseFor(phases,day){
 let hit=null;
 for(const phase of phases)if(!phase.start_date||phase.start_date<=day)hit=phase;
 return hit
}
function eraWork(rows){
 const groups=new Map();
 for(const r of rows){
  const key=r.type==='audio'?groupKey(r):r.id;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r)
 }
 return [...groups.values()].map(takes=>{
  takes.sort(byDate);
  const song=takes.at(-1),cover=takes.find(t=>has(t))||song;
  return `<article class="eraWork">
   <a class="eraPlate" href="#item/${esc(song.id)}" aria-label="${esc(title(song))}">${art(cover)}</a>
   <div>
    <small>${takes.length} version${takes.length===1?'':'s'}${song._eras[0]?' / '+esc(song._eras[0].name):''}</small>
    <h3><a href="#item/${esc(song.id)}">${esc(title(song))}</a></h3>
    <div class="eraTakes">${takes.map(take=>`<div class="eraTake">${S.admin?`<label class="eraPick"><input type="checkbox" name="eraPick" value="${esc(take.id)}" aria-label="Select ${esc(title(take))} ${esc(take.version||'take')}"></label>`:''}${playable(take)?play(take):''}<a href="#item/${esc(take.id)}"><strong>${esc(take.version||'take')}</strong><small>${date(dateOf(take))}</small></a>${take.notes?`<p>${rich(take.notes)}</p>`:''}</div>`).join('')}</div>
   </div>
  </article>`
 }).join('')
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
 const featured=[...groups.values()].sort((a,b)=>b.length-a.length)[0]?.slice().sort(byDate);
 const hero=has(e,'banner')||has(e);
 const description=[e.description,e.notes].filter(Boolean);
 const phases=phasesOf(e);
 const sections=phases.length?[{id:'',title:'',body:'',start_date:''},...phases]:[{id:'',title:'',body:''}];
 const body=sections.map((phase,i)=>{
  const mine=music.filter(r=>{
   const day=String(dateOf(r)||'').slice(0,10);
   if(!phases.length)return true;
   const hit=phaseFor(phases,day);
   return phase.id?hit?.id===phase.id:!hit
  });
  if(phase.id&&!mine.length&&!phase.body)return '';
  const songs=eraWork(mine);
  if(!phase.id)return songs?(phases.length?`<section class="eraPhase earlier"><header><small>before the first phase</small></header><div class="eraWorks">${songs}</div></section>`:`<div class="eraWorks">${songs}</div>`):'';
  return `<section class="eraPhase"><header><small>phase ${pad(i)}${phase.start_date?' / '+date(phase.start_date):''}</small><h2>${esc(phase.title)}</h2>${phase.body?`<div class="rich">${rich(phase.body)}</div>`:''}${S.admin?`<div class="actions">${btn('editPhase','Edit '+phase.title,e.id+'/'+phase.id,'text','edit phase')}${btn('removePhase','Remove '+phase.title,e.id+'/'+phase.id,'text','remove')}</div>`:''}</header>${songs?`<div class="eraWorks">${songs}</div>`:'<p class="quiet">No versions fall in this phase yet.</p>'}</section>`
 }).join('');
 return `<section class="exhibit eraView" style="--tint:${color(e.accent_color)}">
  <div class="spread">${link('eras','← all eras','back')}<div class="actions">${S.admin?btn('addEraSongs','Add songs to '+e.name,e.id,'text','add songs')+btn('chooseCover','choose era cover','era:'+e.id+':cover:page','text')+(has(e)?btn('fillEraCovers','give songs without a cover the era cover',e.id,'text','fill empty covers'):'')+btn('editPhase','add a phase',e.id,'text','add phase'):''}${edit(e,'editEra')}</div></div>
  <div class="banner ${hero?(e.banner_style?.mode==='background'?'backdrop':''):'inferred'}" style="${bannerStyle(e.banner_style)}">
    ${hero?art(source,kind):''}<div><small>${indexLabel(e)}${span(e)?' / '+span(e):''}</small><h1>${esc(e.name)}</h1></div>
  </div>
  <div class="eraStory"><div>${music.length?btn('playEra','play this era',e.id,'primary',icon('play',16)+' listen to this era'):''}
   ${music.length?`<small>${groups.size} works / ${music.length} recordings</small>`:''}</div>
   <div>${description.map(t=>`<div class="rich">${rich(t)}</div>`).join('')}${people.length?`<small>with ${esc(people.join(', '))}</small>`:''}</div></div>
  ${featured?.length>1?`<section class="evolution">${head('how it changed','item/'+featured.at(-1).id,title(featured.at(-1)))}
    <div>${[featured[0],featured.at(-1)].map((t,i)=>btn('play',(i?'last':'first')+' in this era',t.id,'listenSide',icon('play',20)+`<span>${i?'last':'first'} in this era<small>${date(dateOf(t))} / ${esc(t.version)}</small></span>`)).join('')}</div></section>`:''}
  ${S.admin&&music.length?`<div class="eraTools"><p>Select versions to give them their own cover.</p><div class="actions">${btn('setEraCovers','choose a cover for the selected versions',e.id,'text','set cover for selected')}${has(e)?btn('useEraCover','use the era cover for the selected versions',e.id,'text','use era cover for selected'):''}</div></div>`:''}
  ${body}
  ${writing.length?head('from the notebook')+notebook(writing):''}
  ${posters.length?head('photographs')+gallery(posters):''}
  ${!rows.length?blank('No entries have been linked yet.',S.admin?btn('addEraSongs','Add songs to '+e.name,e.id,'text','add songs'):''):''}
  ${other.length?head('connected eras')+eraRows(other):''}${next?head('next chapter','era/'+next.id,next.name):''}
 </section>`
}
export function timeline(){
 const years=new Map();
 const seen=new Set();
 const events=[...S.rows.map(r=>({at:dateOf(r),r})),...S.eras.map(e=>({at:e.start_date||'',e}))].sort((a,b)=>(a.at||'z').localeCompare(b.at||'z')||(a.e? -1:1));
 for(const event of events){
  const year=event.at?.slice(0,4)||'undated';
  if(!years.has(year))years.set(year,[]);
  years.get(year).push(event)
 }
 const passage=year=>{
  const items=years.get(year),blocks=[];
  for(const event of items){
   if(event.e){blocks.push(`<a class="passageEra" href="#era/${esc(event.e.id)}">${has(event.e)?art(event.e):''}<span><small>${date(event.at)}</small><strong>${esc(event.e.name)}</strong></span></a>`);continue}
   const r=event.r,key=r.type==='audio'?groupKey(r):r.id;
   if(seen.has(key))continue;
   seen.add(key);
   if(r.type==='text'||r.type==='note'){blocks.push(`<p class="passageLater"><time>${date(event.at)}</time><a href="#item/${esc(r.id)}">${esc(title(r))}</a></p>`);continue}
   blocks.push(`<article class="passageSong"><a href="#item/${esc(r.id)}" aria-label="${esc(title(r))}">${r.type==='image'?art(r,'file'):playable(r)||has(r)?art(r):''}</a><a href="#item/${esc(r.id)}"><small>${date(event.at)}${r._eras[0]?' / '+esc(r._eras[0].name):''}</small><strong>${esc(title(r))}</strong></a>${playable(r)?play(r):''}</article>`)
  }
  return blocks.join('')
 };
 return `<div class="passagePage"><header class="pageHead"><h1>timeline</h1><p>The years, the chapters, and the songs as they arrived.</p></header><div class="passage"><aside>${[...years.keys()].map(y=>btn('year',y,y,'text')).join('')}</aside><div>${[...years.keys()].map(year=>`<section id="y${esc(year)}"><h2>${esc(year)}</h2>${passage(year)}</section>`).join('')||blank('No dated entries yet.')}</div></div></div>`
}

export const pages={
 eras:()=>intro('eras','',S.admin?`<div class="actions">${btn('newEra','new era','','primary')}${btn('addEraSongs','add songs','','text')}</div>`:'')+eraRows(S.eras),
 notes:()=>intro('notebook','',S.admin?btn('create','write a note','text','primary'):'')+notebook(),
 gallery:()=>intro('photographs','',S.admin?btn('create','add image','image','primary'):'')+gallery(),
 history:()=>intro('recently played','On this device.',btn('historyClear','clear history','','text'))+tracks((prefs('history')||[]).map(row).filter(Boolean),true),
 timeline,item:id=>item(row(id)),era:id=>era(S.eras.find(e=>e.id===id)),
 updates:()=>intro('archive log')+S.changes.slice().sort((a,b)=>b.happened_at.localeCompare(a.happened_at)).slice(0,200).map(x=>`<div class="credit"><time>${date(x.happened_at,true)}</time>${row(x.asset_id)?link('item/'+x.asset_id,x.title):esc(x.title)}<small>${esc(x.action)}</small></div>`).join('')
};
