import {S,save,upload,mediaURL,RELEASE,row,groupKey,title,group,num,requireAdmin,songStory,isLive} from './store.js';
import {$,$$,esc,btn,ib,option,dialog,toast,close,refresh,fail,go,blank,color,art} from './ui.js';
import {title as songTitle} from './store.js';
import {media,P,start,stop} from './player.js';
import {bannerStyle} from './exhibition.js';
export const field=(name,label,value='',type='text',props='')=>`<label>${esc(label)}${type==='area'?`<textarea rows="5" name="${name}" ${props}>${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" ${props}>`}</label>`;
export const pick=(name,label,choices,value='',props='')=>`<label>${esc(label)}<select name="${name}" ${props}>${choices.map(x=>Array.isArray(x)?option(...x,value):option(x,x,value)).join('')}</select></label>`;
const file=(name,label,accept,required=false)=>field(name,label,'','file',`accept="${accept}" ${required?'required':''}`);
const artTypes='image/png,image/jpeg,image/gif,image/webp,image/avif';
const artInput=(kind,label,r)=>`${file(kind,label,artTypes)}${field(kind+'_url',label+' URL',r[kind+'_url'],'url','pattern="https://.+"')}${r[kind+'_storage_path']||r[kind+'_url']?`<label class="check"><input type="checkbox" name="remove_${kind}">Unlink current ${kind}</label>`:''}`;
const area=(label,body,open=false)=>`<details ${open?'open':''}><summary>${esc(label)}</summary><div class="form">${body}</div></details>`;
export const slug=t=>t.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||crypto.randomUUID();
export function form(name,body,submit,label='save changes',saved=''){
 requireAdmin();dialog(name,`<form class="form" id="editor">${body}<div class="commit"><small>${RELEASE?'archive':'local preview'}</small>${btn('proof','preview','','text')}<button class="primary">${esc(label)}</button></div></form>`,'wide');
 const f=$('#editor');f.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);
 f.onsubmit=async e=>{
  e.preventDefault();const b=$('.primary',f),d=new FormData(f);if(b.disabled)return;
  b.disabled=true;$('#problem').textContent='';
  try{
   requireAdmin();for(const x of $$('[required]:not([type=file])',f))if(!x.value.trim())throw Error('Fill in '+x.name+'.');
   const dest=await submit(Object.fromEntries(d),f,d);
   if(f.isConnected)close();if(dest)go(dest);else refresh();
   toast(saved||(RELEASE?'Saved':'Saved to this browser preview'))
  }catch(err){fail(err)}finally{b.disabled=false}
 };return f
}
export function proof(){
 const f=$('#editor');if(!f.reportValidity())return;
 if($('#proof')){$('#proof').remove();return}
 const d=new FormData(f),rows=[...d.entries()].map(([k,v])=>[k,typeof v==='string'?v:v.name]).filter(([k,v])=>v&&k!=='password');
 f.insertAdjacentHTML('beforebegin',`<div id="proof"><h3>${esc(d.get('title')||d.get('name')||'review changes')}</h3>${rows.map(([k,v])=>`<p><small>${esc(k.replaceAll('_',' '))}</small><br>${esc(v)}</p>`).join('')}${btn('proof','back to editing','','text')}</div>`);
 $('#modal').scrollTop=0
}
export function confirmChange(title,copy,run,label='confirm',saved=''){
 form(title,`<p>${esc(copy)}</p>`,run,label,saved);$('[data-do=proof]').remove()
}
async function artwork(data,d,r,k,folder){
 const url=d[k+'_url'].trim(),path=k+'_storage_path';
 if(d[k]?.size){
  if(!artTypes.split(',').includes(d[k].type))throw Error('Choose a JPEG, GIF, PNG, WebP or AVIF.');
  data[path]=await upload(d[k],folder);data[k+'_url']=''
 }else if(d['remove_'+k]||url!==(r[k+'_url']||'')){
  data[path]='';data[k+'_url']=d['remove_'+k]?'':url
 }
}
const id=()=>crypto.randomUUID();
const list=r=>[r.id,title(r)+' · '+(r.version||r.type)];
export const eraChoices=()=>S.eras.map(e=>[e.id,e.name]);
export const linkRecord=(asset_id,era_id,relationship='secondary')=>({asset_id,era_id,relationship,review_status:'confirmed',source:'manual'});
export async function addLinks(ids,era){
 const links=ids.filter(a=>!S.links.some(l=>l.asset_id===a&&l.era_id===era)).map(a=>linkRecord(a,era,S.links.some(l=>l.asset_id===a&&l.relationship==='primary')?'secondary':'primary'));
 if(links.length)await save('links',links,'insert');
 await applyEraCover(ids,era)
}
async function applyEraCover(ids,eraId){
 const era=S.eras.find(e=>e.id===eraId);
 if(!era||!(era.cover_url||era.cover_storage_path))return;
 const updates=ids.map(row).filter(r=>r&&!r.cover_url&&!r.cover_storage_path).map(r=>({id:r.id,cover_url:era.cover_url||'',cover_storage_path:era.cover_storage_path||''}));
 if(updates.length)await save('rows',updates,'update')
}
export async function shareSongStory(id,summary){
 const r=row(id);if(!r)throw Error('That song is no longer in the archive.');
 if(summary.length>4000)throw Error('Song description exceeds 4000 characters.');
 const takes=group(r).filter(x=>x.type==='audio');
 await save('rows',takes.map(x=>({id:x.id,world_summary:summary})),'update')
}
export function editSongStory(id){
 const r=row(id);if(!r)throw Error('That song is no longer in the archive.');
 form('song description',field('world_summary','Song description',songStory(r)||r.world_summary||'','area','maxlength="4000"')+'<p>This description belongs to the song. Each version keeps its own notes. Use *italic*, **bold**, and [[song or era name]] for a link.</p>',async d=>{
  await shareSongStory(r.id,d.world_summary)
 },'save description')
}
export function markSongUnavailable(id){
 const r=row(id);if(!r)throw Error('That song is no longer in the archive.');
 if(!S.cap.unavailable&&RELEASE)throw Error('Run supabase-unavailable.sql before marking songs unavailable.');
 const next=!r.unavailable,name=(r.version?r.version+' of ':'')+title(r);
 confirmChange(next?'mark unavailable':'make available',next?'Visitors will still see “'+name+'”, and the archive will not play this version.':'“'+name+'” can be played again.',async()=>{
  await save('rows',{id:r.id,unavailable:next},'update')
 },next?'mark unavailable':'make available')
}
function attachProof(f,name,r,update){
 let temp,seq=0;
 async function show(){
  const ticket=++seq,blob=f.elements[name].files[0];
  if(temp)URL.revokeObjectURL(temp);
  const url=blob?(temp=URL.createObjectURL(blob)):f.elements[name+'_url'].value||await mediaURL(r,name);
  if(!f.isConnected||ticket!==seq)return;
  const img=$('#'+name+'Preview',f);
  if(url)img.src=url;else img.removeAttribute('src');
  if(update)update()
 }
 for(const key of [name,name+'_url'])f.elements[key].onchange=()=>show().catch(fail);
 show().catch(fail);$('#modal').addEventListener('close',()=>{if(temp)URL.revokeObjectURL(temp)},{once:true})
}
export function editEra(key){
 const e=S.eras.find(x=>x.id===key)||{},s=e.banner_style||{},cap=S.cap;
 const style=()=>pick('mode','Placement',['strip','background'],s.mode)+pick('fit','Fit',['cover','contain'],s.fit)+
 [['x','Horizontal position',0,100,50],['y','Vertical position',0,100,50],['height','Height',160,800,380],['opacity','Opacity',.05,1,1],['fade','Fade',0,1,0],['blur','Blur',0,20,0]].map(([k,l,min,max,f])=>field(k,l,s[k]??f,'range',`min="${min}" max="${max}" step="${max===1?.01:1}"`)).join('');
 const f=form(key?'edit era':'new era',`
 ${field('name','Era name',e.name,'text','required maxlength="120"')}${field('description','Story',e.description,'area')}<p class="hint">Use *italic*, **bold**, and [[song or era name]] for a link.</p>
 <div class="pair">${field('start_date','From',e.start_date,'date')}${field('end_date','Until',e.end_date,'date')}</div>
 ${cap.notes?field('notes','Exhibition notes',e.notes,'area'):''}
 ${cap.banner?area('banner',`<div class="bannerProof"><img id="bannerPreview" alt=""></div>${artInput('banner','Banner or animated GIF',e)}${key?btn('chooseCover','choose banner from the library','era:'+key+':banner','text'):''}<div class="pair">${style()}</div>`):'<p class="warning">Banner settings are unavailable on this database. Other fields can still be saved.</p>'}
 ${area('cover and color',`<img id="coverPreview" class="proofArt" alt="">${artInput('cover','Cover',e)}${key?btn('chooseCover','choose cover from the library','era:'+key+':cover','text'):''}${field('accent_color','Accent',color(e.accent_color),'color')}`)}
 ${field('display_order','Position',e.display_order??S.eras.length,'number','required')}${cap.parent?pick('parent_era_id','Part of',[['','Standalone'],...eraChoices().filter(([v])=>v!==key)],e.parent_era_id):''}
 ${pick('visibility','Visibility',['private','public'],e.visibility||'private')}
 <p>Hiding an era leaves independently public recordings visible.</p>`,async d=>{
  if(d.end_date&&d.start_date&&d.end_date<d.start_date)throw Error('The end date comes before the start.');
  const data={id:key||id(),name:d.name.trim(),description:d.description,start_date:d.start_date||null,end_date:d.end_date||null,accent_color:d.accent_color,visibility:d.visibility,display_order:+d.display_order};
  if(!key)data.slug=slug(data.name)+'-'+data.id.slice(0,5);
  if(cap.parent){
   data.parent_era_id=d.parent_era_id||null;
   const seen=new Set([key]);let parent=d.parent_era_id;
   while(parent){if(seen.has(parent))throw Error('An era cannot contain itself.');seen.add(parent);parent=S.eras.find(a=>a.id===parent)?.parent_era_id}
  }
  if(cap.notes)data.notes=d.notes;
  if(cap.phases||!RELEASE)data.phases=Array.isArray(e.phases)?e.phases:[];
  if(cap.banner){data.banner_style=readStyle();await artwork(data,d,e,'banner','era-banners')}
  await artwork(data,d,e,'cover','era-covers');
  await save('eras',data,key?'update':'insert');return 'era/'+data.id
 });
 function readStyle(){
  const d=Object.fromEntries(new FormData(f));
  return {...s,mode:d.mode,fit:d.fit,...Object.fromEntries(['x','y','height','opacity','fade','blur'].map(k=>[k,+d[k]]))}
 }
 attachProof(f,'cover',e);
 if(cap.banner){
  const update=()=>{$('.bannerProof',f).style.cssText=bannerStyle(readStyle())+';--tint:'+color(f.elements.accent_color.value)};
  attachProof(f,'banner',e,update);f.oninput=update;update()
 }
}
export function editItem(key,type='audio',parent){
 const original=row(key)||{},r=parent?{title:parent.title,world_title:parent.world_title,world_summary:songStory(parent),project_key:parent.project_key||groupKey(parent),version:'v'+(num(group(parent)[0])+1),batch:parent.batch,mood:parent.mood,credits:parent.credits}:original;
 const performance=type==='live';type=r.type||(performance?'audio':type);
 const text=type==='text',image=type==='image',sound=!text&&!image;
 const meta=S.meta.find(m=>m.asset_id===key)||{};
 const soundFields=`<div class="pair">${field('version','Version',r.version||'v1','text','required')}${field('mood','Mood',r.mood||(performance?'live':'raw'))}</div>
 ${area('artwork',`<img class="proofArt" id="coverPreview" alt="">${artInput('cover','Artwork',r)}${key?btn('chooseCover','choose from the library','row:'+key+':editor','text'):''}${key&&(r._eras||[]).some(era=>era.cover_storage_path||era.cover_url)?btn('useEraCover','use the era cover',key,'text'):''}`)}
 ${area('lyrics',`<p>One line at a time. Place the cursor on a line and mark the playhead.</p>${field('synced_lyrics','Lyrics with optional [mm:ss.xx] times',r.synced_lyrics,'area','rows="12"')}${key?btn('audition','play / pause',key,'text')+btn('markLine','stamp line',key,'text'):''}`)}
 ${area('credits and streaming',field('credits','One per line, name | role',(r.credits||[]).map(c=>c.name+' | '+(c.role||'')).join('\n'),'area')+['spotify','apple','youtube','soundcloud'].map(k=>field(k+'_url',k,r[k+'_url'],'url','pattern="https://.+"')).join(''))}
 ${S.cap.meta?area('tempo and key',field('estimated_bpm','Tempo in BPM',meta.estimated_bpm,'number','min="20" max="400" step=".001"')+field('estimated_musical_key','Key',meta.estimated_musical_key,'text','maxlength="40"')+field('estimated_time_signature','Time signature',meta.estimated_time_signature,'text','maxlength="20"')):''}
 ${area('recording details',field('world_title','Shared song name',r.world_title)+field('project_key','Group versions under this key',r.project_key)+(S.cap.unavailable||!RELEASE?`<label class="check"><input type="checkbox" name="unavailable" ${r.unavailable?'checked':''}>Mark this version unavailable</label>`:''))}`;
 const f=form(parent?'add a version':(key?'edit ':'new ')+(performance?'performance':({text:'note',image:'photograph',video:'film',audio:'recording'}[type]||type)),`
 ${field('title','Title',r.title,'text','required maxlength="120"')}
 ${text?field('text_content','Note',r.text_content,'area','required'):key?'':file('asset',image?'Photograph':'Recording',image?artTypes:performance?'audio/*,video/*':type+'/*',true)}
 <div class="pair">${field('asset_date','Date',r.asset_date,'date')}${field('asset_time','Time',r.asset_time,'time','step="1"')}</div>
 ${field('notes',image?'Caption':sound?'Version notes':'Context',r.notes,'area')}<p class="hint">Use *italic*, **bold**, and [[song or era name]] for a link.</p>
 ${sound?field('world_summary','Song description',songStory(r)||r.world_summary||'','area','maxlength="4000"')+'<p>This description belongs to the song. Each version keeps its own notes. Use *italic*, **bold**, and [[song or era name]] for a link.</p>':''}
 ${sound?soundFields:capRecording(r)}
 ${area('organization',field('batch','Folder',r.batch||(performance?'live':'__root__'),'text','required list="folders"')+`<datalist id="folders">${[...new Set([...S.folders.map(x=>x.path),...S.rows.map(x=>x.batch)])].map(x=>option(x,x)).join('')}</datalist>`+field('sort_order','Archive position',r.sort_order||0,'number')+pick('asset_role','Role',['version','visual','note','artifact'],r.asset_role||(text?'note':image?'visual':'version')))}
 ${S.cap.tags&&S.cap.joins&&S.tags.length?area('tags',S.tags.map(t=>`<label class="check"><input type="checkbox" name="tag" value="${esc(t.id)}" ${r._tags?.includes(t.name)?'checked':''}>${esc(t.name)}</label>`).join('')):''}
 ${S.cap.links?`<fieldset><legend>Eras</legend>${S.eras.map(e=>`<label class="check"><input type="checkbox" name="era" value="${esc(e.id)}" ${(r._eras||parent?._eras||[]).includes(e)?'checked':''}>${esc(e.name)}</label>`).join('')}</fieldset>`:''}`,async(d,f,fd)=>{
  const data={id:key||id(),title:d.title.trim(),asset_date:d.asset_date||null,asset_time:d.asset_time||null,notes:d.notes,batch:d.batch.trim(),asset_role:d.asset_role,sort_order:+d.sort_order||0,type};
  if(text)data.text_content=d.text_content;
  if(!sound&&S.cap.attachment)data.recording_id=d.recording_id||null;
  if(sound){
   for(const [k,n] of Object.entries({version:24,mood:32,world_title:120,project_key:100,synced_lyrics:40000,notes:12000}))if((d[k]||'').length>n)throw Error(k.replaceAll('_',' ')+' exceeds '+n+' characters.');
   for(const k of ['version','mood','world_title','project_key','synced_lyrics','spotify_url','apple_url','youtube_url','soundcloud_url'])data[k]=d[k];
   data.credits=d.credits.split('\n').filter(x=>x.trim()).map((line,i)=>{const [name,...role]=line.split('|');return {...(r.credits?.[i]||{}),name:name.trim(),role:role.join('|').trim()}});
   if(!key&&S.rows.some(x=>x.type===type&&groupKey(x)===groupKey(data)&&num(x)===num(data)))throw Error('This version already exists. Change the version or group key.');
  }
  if(d.notes.length>12000||data.credits?.length>80)throw Error('Maximum 12,000 characters of context and 80 credits.');
  if(!key&&!text){
   const kind=d.asset.type.split('/')[0];
   if(kind!==type&&!(performance&&kind==='video'))throw Error('The file does not match this entry type.');
   data.type=kind;data.filename=d.asset.name;data.size_label=(d.asset.size/1048576).toFixed(2)+' MB';
   data.storage_path=await upload(d.asset,performance?'live':'archive');
  }
  if(sound)await artwork(data,d,r,'cover','covers');
  await save('rows',data,key?'update':'insert');
  if(sound)await shareSongStory(data.id,d.world_summary||'');
  if(sound&&(S.cap.unavailable||!RELEASE)&&!!row(data.id)?.unavailable!==!!d.unavailable)await save('rows',{id:data.id,unavailable:!!d.unavailable},'update');
  try{
   if(sound&&S.cap.meta){
    const values={estimated_bpm:d.estimated_bpm?+d.estimated_bpm:null,estimated_musical_key:d.estimated_musical_key||null,estimated_time_signature:d.estimated_time_signature||null};
    const diff=Object.fromEntries(Object.entries(values).filter(([k,v])=>String(v??'')!==String(meta[k]??'')));
    if(Object.keys(diff).length)await save('meta',{asset_id:data.id,...diff},meta.asset_id?'update':'insert')
   }
   if(S.cap.tags&&S.cap.joins&&S.tags.length){
    const ids=fd.getAll('tag'),current=S.joins.filter(j=>j.asset_id===data.id);
    const add=ids.filter(k=>!current.some(j=>j.tag_id===k)).map(tag_id=>({asset_id:data.id,tag_id,source:'manual'}));
    const drop=current.filter(j=>!ids.includes(j.tag_id)&&S.tags.some(t=>t.id===j.tag_id));
    if(add.length)await save('joins',add,'insert');
    if(drop.length)await save('joins',drop,'delete')
   }
   if(S.cap.links&&S.cap.eras){
    const ids=fd.getAll('era');
    for(const era of ids)await addLinks([data.id],era);
    const remove=S.links.filter(l=>l.asset_id===data.id&&!ids.includes(l.era_id)&&S.eras.some(e=>e.id===l.era_id));
    if(remove.length)await save('links',remove,'delete')
   }
  }catch(e){close();go('item/'+data.id);throw Error('Entry saved. Reopen to check metadata, tags and era links. '+e.message)}
  return 'item/'+data.id
 });
 if(sound)attachProof(f,'cover',r)
}
function capRecording(r){return S.cap.attachment?pick('recording_id','Linked recording',[['','None'],...S.rows.filter(x=>x.type==='audio').map(list)],r.recording_id):''}
export function markLine(key){
 if(P.id!==key)throw Error('Play this recording first.');
 const x=$('[name=synced_lyrics]'),a=x.value.lastIndexOf('\n',x.selectionStart-1)+1,t=media.currentTime;
 const tag='['+Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')+'] ';
 x.value=x.value.slice(0,a)+tag+x.value.slice(a).replace(/^\[[\d:.]+\]\s*/,'');
 let pos=x.value.indexOf('\n',a)+1||x.value.length;x.focus();x.setSelectionRange(pos,pos)
}
let coverPick=null;
function coverChoices(){
 const out=[],seen=new Set();
 for(const era of S.eras){
  if(era.cover_storage_path||era.cover_url)out.push({key:'era:'+era.id,label:era.name,record:era,kind:'cover'});
  if(era.banner_storage_path||era.banner_url)out.push({key:'banner:'+era.id,label:era.name+' banner',record:era,kind:'banner'});
 }
 for(const item of S.rows){
  const path=item.cover_storage_path||item.cover_url;
  if(!path||seen.has(path))continue;
  seen.add(path);
  out.push({key:'row:'+item.id,label:songTitle(item)+(item.version?' '+item.version:''),record:item,kind:'cover'});
 }
 return out
}
export function chooseCover(spec){
 requireAdmin();
 if(typeof spec==='string'){
  const parts=spec.split(':');
  spec=parts[0]==='era'?{kind:'era',id:parts[1],field:parts[2]||'cover',from:parts[3]||''}:{kind:'rows',id:parts[1],ids:[parts[1]],from:parts[2]||''};
 }
 coverPick=spec;
 const choices=coverChoices();
 dialog('choose a cover',`<label>Find a cover<input type="search" id="coverFind" placeholder="Song or era"></label><div class="coverLibrary">${choices.map(choice=>`<button type="button" class="coverChoice" data-do="pickCover" data-id="${esc(choice.key)}">${art(choice.record,choice.kind)}<span>${esc(choice.label)}</span></button>`).join('')||'<p>No covers are in the library yet.</p>'}</div>`);
 const find=$('#coverFind');
 find.oninput=()=>{const q=find.value.trim().toLowerCase();for(const button of $$('.coverChoice'))button.hidden=q&&!button.textContent.toLowerCase().includes(q)};
}
export async function pickCover(key){
 requireAdmin();
 const choice=coverChoices().find(item=>item.key===key);
 if(!choice||!coverPick)throw Error('That cover is no longer in the library.');
 const path=choice.record[choice.kind+'_storage_path']||'',url=choice.record[choice.kind+'_url']||'';
 if(coverPick.kind==='era'){
  const era=S.eras.find(item=>item.id===coverPick.id);if(!era)throw Error('That era is no longer in the archive.');
  const field=coverPick.field==='banner'?'banner':'cover';
  await save('eras',{id:era.id,[field+'_storage_path']:path,[field+'_url']:url},'update');
 }else{
  const ids=coverPick.ids||[coverPick.id];
  await save('rows',ids.map(id=>({id,cover_storage_path:path,cover_url:url})),'update');
 }
 const again=coverPick;coverPick=null;close();refresh();toast(RELEASE?'Cover saved':'Cover saved to this browser preview');
 if(again.kind==='era'&&again.from!=='page')editEra(again.id);
 else if(again.from==='editor')editItem(again.id)
}
function chosenVersions(){
 return $$('input[name=eraPick]:checked').map(input=>input.value)
}
export function setEraCovers(eraId){
 requireAdmin();
 const ids=chosenVersions();
 if(!ids.length)throw Error('Select the versions that should take this cover.');
 chooseCover({kind:'rows',ids,eraId})
}
export async function useEraCover(id){
 requireAdmin();
 const era=S.eras.find(item=>item.id===id);
 const source=era||row(id)?._eras?.find(item=>item.cover_storage_path||item.cover_url);
 if(!source||!(source.cover_storage_path||source.cover_url))throw Error('This era has no cover yet.');
 const ids=era?chosenVersions():[id];
 if(era&&!ids.length)throw Error('Select the versions that should use the era cover.');
 await save('rows',ids.map(version=>({id:version,cover_storage_path:source.cover_storage_path||'',cover_url:source.cover_url||''})),'update');
 close();refresh();toast(RELEASE?'Cover saved':'Cover saved to this browser preview')
}
export async function fillEraCovers(eraId){
 requireAdmin();
 const era=S.eras.find(item=>item.id===eraId);
 if(!era||!(era.cover_storage_path||era.cover_url))throw Error('This era has no cover yet.');
 const updates=S.rows.filter(item=>item._eras.some(link=>link.id===eraId)&&!item.cover_url&&!item.cover_storage_path).map(item=>({id:item.id,cover_storage_path:era.cover_storage_path||'',cover_url:era.cover_url||''}));
 if(!updates.length)throw Error('Every version in this era already has a cover.');
 await save('rows',updates,'update');
 refresh();toast(updates.length+' versions now use the era cover')
}
export function editPhase(spec,phaseId=''){
 const [eraId,fromSpec]=String(spec||'').split('/');
 phaseId=phaseId||fromSpec||'';
 const era=S.eras.find(item=>item.id===eraId);if(!era)throw Error('That era is no longer in the archive.');
 if(!S.cap.phases&&RELEASE)throw Error('Run supabase-era-phases.sql before adding phases.');
 const phases=Array.isArray(era.phases)?era.phases:[],phase=phases.find(item=>item.id===phaseId)||{};
 form(phaseId?'edit phase':'new phase',`${field('title','Phase',phase.title,'text','required maxlength="80"')}${field('start_date','Starts',phase.start_date||era.start_date||'','date','required')}${field('body','What happened',phase.body,'area')}<p class="hint">Versions dated on or after this day, until the next phase, sit under this divider.</p>`,async d=>{
  const next={id:phaseId||crypto.randomUUID(),title:d.title.trim(),start_date:d.start_date,body:d.body};
  const list=[...phases.filter(item=>item.id!==phaseId),next].sort((a,b)=>String(a.start_date).localeCompare(String(b.start_date)));
  await save('eras',{id:era.id,phases:list},'update');
  return 'era/'+era.id
 },'save phase')
}
export function removePhase(spec){
 const [eraId,phaseId]=String(spec||'').split('/');
 const era=S.eras.find(item=>item.id===eraId);if(!era)throw Error('That era is no longer in the archive.');
 const phase=(Array.isArray(era.phases)?era.phases:[]).find(item=>item.id===phaseId);
 confirmChange('remove phase','Remove “'+(phase?.title||'this phase')+'”? The songs stay in the era.',async()=>{
  const phases=(Array.isArray(era.phases)?era.phases:[]).filter(item=>item.id!==phaseId);
  await save('eras',{id:era.id,phases},'update');
  return 'era/'+era.id
 },'remove phase')
}
export function remove(key,kind='rows'){
 const r=kind==='rows'?row(key):S[kind].find(x=>x.id===key);
 confirmChange('remove entry','Remove “'+(r.name||title(r))+'”'+(RELEASE?' and linked metadata from the archive? This cannot be undone.':' from this preview?')+' Stored media files will remain.',async()=>{
  if(P.id===key)stop();else P.queue=P.queue.filter(k=>k!==key);await save(kind,{id:key},'delete');return 'studio'
 },'remove')
}
