import {S,row,title,isLive,dateOf,num,group,groupKey,safe,songStory,versionNote} from './store.js';
import {$,esc,icon,ib,btn,pad,art,play,blank,edit,head,tracks,link,date,option,playable,listenable,prefs,color,clamp,has,rich} from './ui.js';
import {lyrics,P} from './player.js';
export const notes=()=>S.rows.filter(r=>r.type==='text'||r.type==='note');
export const images=()=>S.rows.filter(r=>r.type==='image');
const recent=rows=>rows.slice().sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));

const back=(hash,text)=>`<a class="back" href="#${hash}">${icon('back',17)} ${esc(text)}</a>`;
const stamp=(label)=>`<small class="stamp">${esc(label)}</small>`;
const cta=(r,text)=>r&&listenable(r)?btn('play','Play '+title(r),r.id,'primary',icon('play',15)+esc(text))+(r.unavailable?'<p class="unavailable">Marked unavailable for visitors.</p>':''):r?.unavailable?'<p class="unavailable">This recording is unavailable.</p>':'';

export function gallery(rows=images()){
 return rows.length?`<div class="gallery">${rows.map((r,i)=>`<a href="#item/${esc(r.id)}">${art(r,'file','',r.notes||title(r))}<small>${pad(i+1)} / ${esc(title(r))}</small></a>`).join('')}</div>`:blank('No photographs have been added yet.')
}
export function notebook(rows=notes()){
 return rows.length?`<div class="notebook">${recent(rows).map(r=>`<a href="#item/${esc(r.id)}"><time>${date(dateOf(r))}</time><div><h2>${esc(title(r))}</h2><p>${rich((r.text_content||r.notes||'').slice(0,160),false)}</p></div>${icon('out')}</a>`).join('')}</div>`:blank('There are no notes here yet.')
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
 ${has(r,'file')?art(r,'file','photograph',r.notes||title(r)):blank('Image missing.')}<div class="caption"><h1>${esc(title(r))}</h1><time>${date(dateOf(r))}</time><p>${rich(r.notes)}</p>${contexts(r)}</div>${withLinks}</div>`;
 if(!playable(r))return `<article class="reader"><div class="spread">${back('notes','notebook')}${edit(r)}${neighbors(r,notes())}</div><time>${date(dateOf(r))}</time><h1>${esc(title(r))}</h1>
 <div class="prose">${rich(r.text_content||r.notes||'No text has been added.')}</div>${contexts(r)}${withLinks}</article>`;
 const live=isLive(r),takes=r.type==='audio'?group(r):[r],a=S.meta.find(x=>x.asset_id===r.id);
 const urls=['spotify','apple','soundcloud','youtube'].filter(k=>safe(r[k+'_url']));
 const story=songStory(r),note=versionNote(r);
 return `<section class="record"><div class="spread">${back(live?'live':'songs',live?'live':'songs')}${edit(r)}${ib('more','Recording options',r.id)}</div><div class="two">
 <div>${art(r)}</div><div>${stamp(live?'live performance':r.type==='video'?'film':'recording')}<h1>${esc(title(r))}</h1><small>${date(dateOf(r))} / ${esc(r.version)} ${r.mood?' · '+esc(r.mood):''}</small>
 <div class="actions">${cta(r,'play '+(r.version||'recording'))}${listenable(r)?btn('add','add to queue',r.id,'text',icon('plus',16)+' queue'):''}</div>
 ${story?`<p class="songStory">${rich(story)}</p>`:''}${note?`<p>${rich(note)}</p>`:''}
 ${contexts(r)} ${r._tags.map(t=>link('songs/'+encodeURIComponent(t),'#'+t,'text')).join(' ')}
 ${(r.credits||[]).map(c=>`<div class="credit"><strong>${esc(c.name)}</strong><small>${esc(c.role)}</small></div>`).join('')}
 ${a?`<small>${esc([a.estimated_bpm?Number(a.estimated_bpm).toFixed(1)+' bpm':'',a.estimated_musical_key,a.estimated_time_signature,a.duration_seconds?Math.round(a.duration_seconds)+' seconds':''].filter(Boolean).join(' / '))}</small>`:''}
 ${urls.map(k=>`<a href="${esc(r[k+'_url'])}" target="_blank" rel="noopener noreferrer" class="text">${k} ↗</a>`).join(' ')}</div></div>
 ${takes.length>1?head('versions')+`<div class="versionNotes">${takes.map(take=>`<article class="versionNote${take.id===r.id?' current':''}"><div class="spread">${playable(take)?play(take):''}<a href="#item/${esc(take.id)}"><strong>${esc(take.version||'take')}</strong><small>${date(dateOf(take))}</small></a>${S.admin?btn('edit','Edit '+esc(take.version||'take')+' notes',take.id,'text','edit notes')+btn('unavailable',take.unavailable?'make available':'mark unavailable',take.id,'text'):''}</div><p>${take.unavailable?'Unavailable. ':''}${rich(versionNote(take)||'No notes for this version.')}</p></article>`).join('')}</div>`:''}
 ${r.synced_lyrics?`<details><summary>lyrics</summary>${lyrics(r)}</details>`:''}${withLinks}</section>`
}

export function bannerStyle(s={}){
 s=s||{};
 return `--x:${clamp(s.x,0,100,50)}%;--y:${clamp(s.y,0,100,50)}%;--opacity:${clamp(s.opacity,0,1,1)};--height:${clamp(s.height,160,800,s.mode==='background'?670:380)}px;--blur:${clamp(s.blur,0,20,0)}px;--fade:${clamp(s.fade,0,1,0)};--fit:${s.fit==='contain'?'contain':'cover'}`
}
