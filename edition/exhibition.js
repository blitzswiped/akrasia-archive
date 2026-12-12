import {S,row,title,isLive,dateOf,num,group,groupKey,safe} from './store.js';
import {$,esc,icon,ib,btn,pad,art,play,blank,edit,head,tracks,link,date,option,playable,prefs,color,clamp,has} from './ui.js';
import {lyrics,P} from './player.js';
export const notes=()=>S.rows.filter(r=>r.type==='text'||r.type==='note');
export const images=()=>S.rows.filter(r=>r.type==='image');
const recent=rows=>rows.slice().sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));
export const songs=()=>S.songs.filter(r=>!isLive(r));
const films=()=>S.rows.filter(r=>r.type==='video'&&!isLive(r));
const range=e=>[...new Set([e.start_date?.slice(0,4),e.end_date?.slice(0,4)].filter(Boolean))].join(' — ')||'undated';
const number=(n,word)=>n+' '+word+(n===1?'':'s');
const intro=(name,info='',extra='')=>`<div class="pageHead"><h1>${esc(name)}</h1><p>${esc(info)}</p>${extra}</div>`;
const back=(hash,text)=>`<a class="back" href="#${hash}">${icon('back',17)} ${esc(text)}</a>`;
const stamp=(label)=>`<small class="stamp">${esc(label)}</small>`;
const cta=(r,text)=>r?btn('play','Play '+title(r),r.id,'primary',icon('play',15)+esc(text)):'';
function firstAndLast(r){
 if(!r||group(r).length<2)return '';
 const takes=group(r),early=takes.at(-1),latest=takes[0];
 const side=(item,label)=>btn('compare',label,item.id,'take',icon('play',18)+`<span>${label}<small>${esc(item.version)} / ${date(dateOf(item),true)}</small></span>`);
 return `<section class="comparison"><div>${art(latest)}</div><div>${stamp('first and latest')}<h2>${esc(title(latest))}</h2><p>${takes.length} versions. Switch between these two at the same point in the song.</p><div>${side(early,'first take')}${side(latest,'latest take')}</div>${link('item/'+latest.id,'all versions ↗','text')}</div></section>`
}
function disc(r){
 return `<div class="display"><button type="button" class="case" data-do="${r?'play':'catalog'}" data-id="${esc(r?.id)}" aria-label="${r?'Listen to '+esc(title(r)):'Browse songs'}">
 <span class="hinge"></span><span class="tray"><span class="disc">
 <span class="chrome"></span><span class="glass"></span>
 <svg viewBox="0 0 400 400" class="marker" aria-hidden="true">
 <defs><filter id="ink"><feTurbulence baseFrequency=".48" numOctaves="3" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale="4"/></filter></defs>
 <g transform="rotate(-11 200 200)" stroke-linecap="round" fill="none" stroke="#1a1716" stroke-width="6" filter="url(#ink)">
 <path d="M104 93C98 75 64 123 79 123C87 123 106 95 107 92Q91 140 122 104M121 123Q129 91 145 53Q139 79 126 106Q154 78 158 86Q155 93 131 105Q149 130 157 112L169 83L162 111Q177 84 190 86L185 95M216 93C211 79 177 127 196 118Q208 113 220 90Q204 137 239 103M259 84Q231 92 243 101C257 111 249 118 231 122M273 89C251 137 282 108 287 99M278 76L280 72M305 92C297 80 268 125 287 120Q299 114 310 90Q294 143 334 106"/>
 <path d="M110 145Q210 118 316 134L289 139" stroke-width="3.4"/></g>
 <g fill="#23201f" text-anchor="middle" font-weight="800" font-family="monospace"><text x="199" y="312" font-size="10" letter-spacing="1">A K R A S I A</text><text x="199" y="324" font-size="7">ARCHIVE / AUDIO</text><text x="199" y="349" font-size="9">AA — 01</text></g>
 </svg><span class="hub"></span></span><span class="clip"></span></span><span class="sticker"><span>vol. 01</span><svg viewBox="0 0 54 54" aria-hidden="true"><path d="M27 0V54M0 27H54M8 8L46 46M46 8L8 46" stroke="currentColor" stroke-width="6"/></svg></span></button></div>`
}
function picks(){
 const all=recent(songs()),first=all.find(r=>/^(a train let me down|comeback)$/i.test(title(r)))||all.find(r=>r.synced_lyrics&&has(r,'file'))||all.find(r=>has(r,'file'));
 return [...new Set([first,...S.eras.map(e=>all.find(r=>r._eras.includes(e))),...all.filter(r=>r.world_summary||r.synced_lyrics),...all].filter(Boolean))].slice(0,6)
}
export function home(){
 const list=picks(),r=list[0];
 return `<section class="cover"><div class="foreword">${stamp('a personal music archive')}<h1>akrasia<span class="slash"> /</span><br>archive</h1>
 <p>Angel’s music, from first takes to final mixes.<br>Hear how each song changed along the way.</p>
 <div class="actions">${r?btn('play','Play '+title(r),r.id,'primary',icon('play',16)+'<b>start listening</b>'):''}<a href="#eras">explore eras ${icon('arrow',18)}</a></div></div>
 ${disc(r)}</section>
 <section class="rotation">${head('in rotation','songs','all songs')}${tracks(list)}</section>${firstAndLast(list.find(x=>group(x).length>1))}
 ${S.eras.length?head('through the years','eras','all eras')+eraRows(S.eras.slice(0,3)):''}
 <div class="twin">${head('notebook','notes','read')}${head('photographs','gallery','view')}</div>`
}
export function catalog(query='',kind='songs',match='',sort='newest'){
 const types={songs:'songs',revisions:'all versions',live:'live',notes:'notes',gallery:'images',films:'films',all:'everything'};
 return `${intro('songs',number(songs().length,'song')+' / '+number(S.rows.filter(r=>r.type==='audio').length,'recording'))}
 <div class="filters"><label>${icon('search')}<input id="q" placeholder="Search the archive" aria-label="Search the archive" value="${esc(query)}" type="search"></label>
 <select id="kind" aria-label="Show">${Object.entries(types).map(([v,t])=>option(v,t,kind)).join('')}</select>
 <select id="eraFilter" aria-label="Era or tag">${option('','all eras & tags',match)}${S.eras.map(e=>option(e.id,e.name,match)).join('')}${S.tags.map(t=>option('tag/'+t.name,'#'+t.name,match)).join('')}</select>
 <select id="sort" aria-label="Order">${['newest','oldest','a to z','most versions','archive order'].map(x=>option(x,x,sort)).join('')}</select></div><section id="results"></section>`
}
export function results(){
 const q=$('#q').value.toLowerCase().trim(),kind=$('#kind').value,m=$('#eraFilter').value,sort=$('#sort').value;
 const matches=r=>q.split(/\s+/).every(w=>r._search.includes(w))&&(!m||r._eras.some(e=>e.id===m)||r._tags.includes(m.slice(4)));
 const sel={songs:songs(),revisions:S.rows.filter(r=>r.type==='audio'),live:S.rows.filter(isLive),notes:notes(),gallery:images(),films:films(),all:S.rows};
 const rows=sel[kind].filter(r=>kind==='songs'?group(r).some(matches):matches(r));
 if(sort!=='archive order')rows.sort((a,b)=>sort==='a to z'?title(a).localeCompare(title(b)):sort==='most versions'?group(b).length-group(a).length:dateOf(b).localeCompare(dateOf(a))*(sort==='newest'?1:-1));
 $('#results').innerHTML=`<div class="spread resultCount"><small role="status">${number(rows.length,'result')}</small>${btn('clear','clear filters','','text')}</div>`+(rows.length?(kind==='gallery'?gallery(rows):kind==='notes'?notebook(rows):tracks(rows,kind==='revisions'||kind==='all')):blank('Nothing matches those filters.',btn('clear','Show everything','','text')));
}
export function gallery(rows=images()){
 return rows.length?`<div class="gallery">${rows.map((r,i)=>`<a href="#item/${esc(r.id)}">${art(r,'file','',r.notes||title(r))}<small>${pad(i+1)} / ${esc(title(r))}</small></a>`).join('')}</div>`:blank('No photographs have been added yet.')
}
export function notebook(rows=notes()){
 return rows.length?`<div class="notebook">${recent(rows).map(r=>`<a href="#item/${esc(r.id)}"><time>${date(dateOf(r))}</time><div><h2>${esc(title(r))}</h2><p>${esc((r.text_content||r.notes||'').slice(0,160))}</p></div>${icon('out')}</a>`).join('')}</div>`:blank('There are no notes here yet.')
}
const related=r=>S.rows.filter(x=>x!==r&&(x.recording_id===r.id||r.recording_id===x.id||r.project_key&&x.project_key===r.project_key&&x.type!==r.type));
const contexts=r=>r._eras.map(e=>link('era/'+e.id,e.name+' ↗','text')).join(' ');
const neighbors=(r,rows)=>{
 const i=rows.indexOf(r);
 return rows.length>1?`<div class="neighbors">${[[-1,'back','Previous'],[1,'arrow','Next']].map(([n,g,l],j)=>`${j?'<small>'+pad(i+1)+' / '+pad(rows.length)+'</small>':''}<a class="ib" href="#item/${esc(rows[(i+n+rows.length)%rows.length].id)}" aria-label="${l}">${icon(g)}</a>`).join('')}</div>`:''
};
export function item(r){
 if(!r)return blank('This item is unavailable.',link('songs','browse songs'));
 const extra=related(r),withLinks=extra.length?head('related')+tracks(extra):'';
 if(r.type==='image')return `<div class="viewer"><div class="spread">${back('gallery','photographs')}${edit(r)}${neighbors(r,images())}</div>
 ${has(r,'file')?art(r,'file','photograph',r.notes||title(r)):blank('Image missing.')}<div class="caption"><h1>${esc(title(r))}</h1><time>${date(dateOf(r))}</time><p>${esc(r.notes)}</p>${contexts(r)}</div>${withLinks}</div>`;
 if(!playable(r))return `<article class="reader"><div class="spread">${back('notes','notebook')}${edit(r)}${neighbors(r,notes())}</div><time>${date(dateOf(r))}</time><h1>${esc(title(r))}</h1>
 <div class="prose">${esc(r.text_content||r.notes||'No text has been added.')}</div>${contexts(r)}${withLinks}</article>`;
 const live=isLive(r),takes=r.type==='audio'?group(r):[r],a=S.meta.find(x=>x.asset_id===r.id);
 const urls=['spotify','apple','soundcloud','youtube'].filter(k=>safe(r[k+'_url']));
 return `<section class="record"><div class="spread">${back(live?'live':'songs',live?'live':'songs')}${edit(r)}${ib('more','Recording options',r.id)}</div><div class="two">
 <div>${art(r)}</div><div>${stamp(live?'live performance':r.type==='video'?'film':'recording')}<h1>${esc(title(r))}</h1><small>${date(dateOf(r))} / ${esc(r.version)} ${r.mood?' · '+esc(r.mood):''}</small>
 <div class="actions">${cta(r,'play '+(r.version||'recording'))}${btn('add','add to queue',r.id,'text',icon('plus',16)+' queue')}</div>
 <p>${esc(r.world_summary||r.notes)}</p>${r.world_summary&&r.notes&&r.notes!==r.world_summary?`<p>${esc(r.notes)}</p>`:''}
 ${contexts(r)} ${r._tags.map(t=>link('songs/'+encodeURIComponent(t),'#'+t,'text')).join(' ')}
 ${(r.credits||[]).map(c=>`<div class="credit"><strong>${esc(c.name)}</strong><small>${esc(c.role)}</small></div>`).join('')}
 ${a?`<small>${esc([a.estimated_bpm?Number(a.estimated_bpm).toFixed(1)+' bpm':'',a.estimated_musical_key,a.estimated_time_signature,a.duration_seconds?Math.round(a.duration_seconds)+' seconds':''].filter(Boolean).join(' / '))}</small>`:''}
 ${urls.map(k=>`<a href="${esc(r[k+'_url'])}" target="_blank" rel="noopener noreferrer" class="text">${k} ↗</a>`).join(' ')}</div></div>
 ${takes.length>1?head('recording history',P.id&&takes.includes(row(P.id))?'playing/versions':'','compare takes')+tracks(takes,true):''}
 ${r.synced_lyrics?`<details><summary>lyrics</summary>${lyrics(r)}</details>`:''}${withLinks}</section>`
}
function eraRows(eras){
 return eras.length?`<div class="chapters">${eras.map((e,i)=>`<a href="#era/${esc(e.id)}" style="--tint:${color(e.accent_color)}">${art({...e,title:e.name},has(e,'banner')?'banner':'cover')}<div><small>chapter ${pad(i+1)} / ${range(e)}</small><h2>${esc(e.name)}</h2></div>${icon('out',30)}</a>`).join('')}</div>`:blank('No public eras yet.',link('timeline','visit the timeline →'))
}
export function bannerStyle(s={}){
 s=s||{};
 return `--x:${clamp(s.x,0,100,50)}%;--y:${clamp(s.y,0,100,50)}%;--opacity:${clamp(s.opacity,0,1,1)};--height:${clamp(s.height,160,800,s.mode==='background'?670:380)}px;--blur:${clamp(s.blur,0,20,0)}px;--fade:${clamp(s.fade,0,1,0)};--fit:${s.fit==='contain'?'contain':'cover'}`
}
export function era(e){
 if(!e)return blank('This era is unavailable.',link('eras','all eras'));
 const i=S.eras.indexOf(e),next=S.eras[i+1],rows=S.rows.filter(r=>r._eras.includes(e));
 const music=recent(rows.filter(playable)),heads=Array.from(new Map(music.slice().reverse().map(r=>[r.type==='audio'?groupKey(r):r.id,r])).values()).reverse();
 const related=S.eras.filter(x=>x.parent_era_id===e.id||e.parent_era_id===x.id);
 const people=[...new Set(music.flatMap(r=>r.credits?.map(c=>c.name)||[]))].filter(Boolean);
 return `<section class="exhibit" style="--tint:${color(e.accent_color)}"><div class="spread">${back('eras','all eras')}${edit(e,'editEra')}</div>
 <div class="banner ${e.banner_style?.mode==='background'?'backdrop':''}" style="${bannerStyle(e.banner_style)}">${art({...e,title:e.name},has(e,'banner')?'banner':'cover')}<div><small>chapter ${pad(i+1)} / ${range(e)}</small><h1>${esc(e.name)}</h1></div></div>
 <div class="context"><div>${has(e)?art(e):''}${heads.length?btn('playEra','play this era',e.id,'primary',icon('play',16)+' listen to this era'):''}</div><div><p>${esc(e.description)}</p>${e.notes?`<p>${esc(e.notes)}</p>`:''}${people.length?`<small>with ${esc(people.join(', '))}</small>`:''}</div></div>
 ${music.length?head('recordings')+tracks(heads):blank('No linked recordings yet.')}
 ${rows.some(r=>r.type==='image')?head('contact sheet')+gallery(rows.filter(r=>r.type==='image')):''}
 ${rows.some(r=>r.type==='text'||r.type==='note')?head('from the notebook')+notebook(rows.filter(r=>r.type==='text'||r.type==='note')):''}
 ${related.length?head('connected eras')+eraRows(related):''}${next?head('next chapter','era/'+next.id,next.name):''}</section>`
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
 home,eras:()=>intro('eras','Chapters in the archive.',S.admin?btn('newEra','new era','','primary'):'')+eraRows(S.eras),
 notes:()=>intro('notebook','',S.admin?btn('create','write a note','text','primary'):'')+notebook(),
 gallery:()=>intro('photographs','',S.admin?btn('create','add image','image','primary'):'')+gallery(),
 history:()=>intro('recently played','On this device.')+tracks((prefs('history')||[]).map(row).filter(Boolean),true),
 timeline,item:id=>item(row(id)),era:id=>era(S.eras.find(e=>e.id===id)),
 updates:()=>intro('archive log')+S.changes.slice().sort((a,b)=>b.happened_at.localeCompare(a.happened_at)).slice(0,200).map(x=>`<div class="credit"><time>${date(x.happened_at,true)}</time>${row(x.asset_id)?link('item/'+x.asset_id,x.title):esc(x.title)}<small>${esc(x.action)}</small></div>`).join('')
};
