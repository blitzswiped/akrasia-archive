import {S,db,checked,save,resetPreview,stagedPreview,publishStaged,requireAdmin,load,upload,RELEASE,row,title,isLive,group} from './store.js';
import {$,$$,esc,btn,ib,icon,dialog,link,close,refresh,toast,go,blank,playable,option,head,tracks} from './ui.js';
import {P,start,stop,media,commands} from './player.js';
import {editEra,editItem,proof,confirmChange,remove,markLine,addLinks,eraChoices,form,field,pick,slug,editSongStory,markSongUnavailable,chooseCover,pickCover,editPhase,removePhase,setEraCovers,useEraCover,fillEraCovers} from './editor.js';
import {hostSet} from './live.js';
import {importer,prepareImport,importTools} from './import.js';
const sections={library:'collection',eras:'eras',shows:'live',test:'test version',import:'import',review:'review',settings:'settings'};
const homeKey='akrasia.ink.home.v1';
const explore=[['songs','songs'],['eras','eras'],['timeline','timeline'],['live','live'],['notes','notes'],['gallery','photos'],['history','recently played']];
let filter='',selected=new Set();
window.addEventListener('identityclear',()=>{filter='';selected.clear()});
const action=(v,text,id='')=>btn(v,text,id,'text');
function library(){
 return `<div class="workspaceBar"><input type="search" id="find" aria-label="Find an entry" placeholder="Title, folder, date or credit" value="${esc(filter)}">${action('selectBatch','select results')}${action('bulk','organize selection')}${action('folder','new folder')}${action('tags','manage tags')}</div><p id="count"></p><div id="shelf"></div>`
}
const filtered=()=>S.rows.filter(x=>x._search.includes(filter.toLowerCase()));
function list(){
 const rows=filtered();
 $('#shelf').innerHTML=rows.map(r=>`<div class="workrow"><input name="select" aria-label="Select ${esc(title(r))}" type="checkbox" value="${esc(r.id)}" ${selected.has(r.id)?'checked':''}><a href="#item/${esc(r.id)}">${esc(title(r))}<small>${esc(r.batch&&r.batch!=='__root__'?r.batch:'archive')} / ${esc(r.type==='audio'?r.version:r.type)}</small></a>${ib('edit','Edit '+title(r),r.id)}${ib('more','Options for '+title(r),r.id)}</div>`).join('')||blank('No matching entries.');
 count()
}
function count(){$('#count').textContent=filtered().length+' entries · '+selected.size+' selected'}
export function setupStudio(tab){
 if($('#shelf')){
  list();$('#find').oninput=e=>{filter=e.target.value;list()};
  $('#shelf').onchange=e=>{const el=e.target;if(el.checked)selected.add(el.value);else selected.delete(el.value);count()}
 }
 if(tab==='test')bindTestSongs();
 if(tab==='import')prepareImport()
}
function eraList(){
 return `<h2>eras</h2>${action('newEra','new era')}${action('addEraSongs','add songs')}${S.eras.map(e=>`<div class="credit"><a href="#era/${esc(e.id)}">${esc(e.name)} <small>${esc(e.visibility)}</small></a><div>${action('addEraSongs','add songs',e.id)}${action('editEra','edit',e.id)}${action('removeEra','remove',e.id)}</div></div>`).join('')}<p>Add songs from an era page, or assign individual recordings from the collection or an entry’s editor.</p>`
}
const songTakes=r=>group(r).filter(x=>x.type==='audio'&&playable(x)&&!isLive(x));
function songsForEra(eraId){
 return S.songs.filter(r=>r.type==='audio'&&playable(r)&&!isLive(r)).map(r=>{
  const takes=songTakes(r),missing=takes.filter(x=>!S.links.some(l=>l.asset_id===x.id&&l.era_id===eraId));
  return {id:r.id,name:title(r),takes,missing,partial:missing.length>0&&missing.length<takes.length}
 }).filter(song=>song.missing.length).sort((a,b)=>a.name.localeCompare(b.name))
}
function songChoices(eraId){
 const songs=songsForEra(eraId);
 return songs.length?songs.map(song=>`<div class="eraSong" data-song="${esc(song.name.toLowerCase())}"><label class="check"><input type="checkbox" name="song" value="${esc(song.id)}"><span>${esc(song.name)}</span>${song.partial?'<small>some takes already linked</small>':''}</label><div class="eraTakes">${song.takes.map(take=>{
  const linked=S.links.some(l=>l.asset_id===take.id&&l.era_id===eraId);
  return `<label class="check"><input type="checkbox" name="take" value="${esc(take.id)}" data-song="${esc(song.id)}" ${linked?'disabled':''}><span>${esc(take.version||'take')}</span><small>${linked?'already in this era':esc(take.asset_date||'undated')}</small></label>`
 }).join('')}</div></div>`).join(''):'<p>Every song is already in this era.</p>'
}
function addEraSongs(eraId=''){
 requireAdmin();
 if(!S.eras.length)throw Error('Create an era first.');
 const chosen=S.eras.some(e=>e.id===eraId)?eraId:S.eras[0].id;
 const f=form('add songs',`
 ${eraId?'':pick('era','Era',eraChoices(),chosen,'required')}
 <label>Find a song<input id="eraSongFind" type="search" placeholder="Title" autocomplete="off"></label>
 <div id="eraSongList" class="eraSongList">${songChoices(chosen)}</div>
 <p>Choose a song to include every open take, or pick specific versions. A recording without artwork takes the era cover.</p>`,async(d,list)=>{
  const era=eraId||d.era;
  if(!S.eras.some(e=>e.id===era))throw Error('Choose an era.');
  const ids=[...list.querySelectorAll('input[name=take]:checked:not(:disabled)')].map(input=>input.value);
  if(!ids.length)throw Error('Choose at least one version.');
  if(ids.some(id=>!row(id)))throw Error('A selected version is no longer in the archive.');
  await addLinks(ids,era);return 'era/'+era
 },'add songs');
 const find=$('#eraSongFind',f),list=$('#eraSongList',f);
 const filter=()=>{
  const q=find.value.trim().toLowerCase();
  for(const song of $$('.eraSong',list))song.hidden=!!q&&!song.dataset.song.includes(q)
 };
 const syncSong=song=>{
  const takes=[...list.querySelectorAll(`input[name=take][data-song="${song.value}"]:not(:disabled)`)];
  song.checked=takes.length>0&&takes.every(input=>input.checked);
  song.indeterminate=takes.some(input=>input.checked)&&!song.checked
 };
 list.onchange=e=>{
  const input=e.target;
  if(input.name==='song'){
   for(const take of list.querySelectorAll(`input[name=take][data-song="${input.value}"]:not(:disabled)`))take.checked=input.checked;
   input.indeterminate=false
  }else if(input.name==='take'){
   const song=list.querySelector(`input[name=song][value="${input.dataset.song}"]`);
   if(song)syncSong(song)
  }
 };
 find.oninput=filter;
 find.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
 if(f.elements.era)f.elements.era.onchange=()=>{list.innerHTML=songChoices(f.elements.era.value);filter()}
}
function shows(){
 return `<h2>live desk</h2><p>Prepare an ordered set of archive recordings. Private rehearsals stay separate.</p>
 <div class="actions">${btn('show','schedule a show','','primary')}${action('create','add performance','live')}${action('announce','announcement')}${action('broadcast',S.room.is_live?'update broadcast':'start broadcast')}${S.room.is_live?action('endShow','end broadcast'):''}</div>
 ${S.premieres.map(s=>`<div class="credit"><div>${esc(s.title)}<br><small>${esc(s.status)}</small></div><div>${action('show','edit',s.id)}${action('rehearse','rehearse',s.id)}${action('runShow','start show',s.id)}</div></div>`).join('')}
 ${head('private rehearsal')}${action('private','upload private recording')}${S.private.map(r=>`<div class="credit">${esc(r.title)}<div>${action('audition','play / pause',r.id)}${action('private','edit',r.id)}${action('removePrivate','remove',r.id)}</div></div>`).join('')}
 ${head('audience')}${link('live','open room ↗')}${S.bans.map(r=>`<div class="credit">${esc(r.username)}${action('unban','restore chat',r.user_token)}</div>`).join('')}${S.announcements.map(r=>`<div class="credit">${esc(r.message)}${action('pin',r.is_pinned?'unpin':'pin',r.id)}</div>`).join('')}`
}
function tags(){
 dialog('tags',`<div class="menu">${action('tag','new tag')}${S.tags.map(t=>action('tag',t.name+' · '+t.category,t.id)).join('')}</div>`)
}
function tag(id){
 const existing=S.tags.find(t=>t.id===id)||{},aliases=S.aliases.filter(a=>a.tag_id===id);
 const categories='mood vibe genre subgenre lyrical-theme production-style vocal-style instrumentation listening-situation time-of-day weather-season energy narrative-tone completion-state release-state'.split(' ');
 form('tag details',field('name','Name',existing.name,'text','required maxlength="80"')+pick('category','Category',categories,existing.category)+
 pick('visibility','Visibility',['private','public','hidden'],existing.visibility)+field('description','Description',existing.description,'area')+
 (S.cap.aliases?field('aliases','Search aliases, separated by commas',aliases.map(a=>a.alias).join(', ')):''),async d=>{
  const key=id||crypto.randomUUID(),name=d.name.trim(),token=existing.slug||slug(name);
  if(S.tags.some(t=>t.slug===token&&t.id!==key))throw Error('A tag with this name already exists.');
  const add=[],keep=new Set();
  for(const alias of (d.aliases||'').split(',').map(x=>x.trim()).filter(Boolean)){
   const alias_slug=slug(alias);if(keep.has(alias_slug))continue;keep.add(alias_slug);
   if(S.aliases.some(a=>a.alias_slug===alias_slug&&a.tag_id!==key))throw Error('That alias is assigned to another tag.');
   if(!aliases.some(a=>a.alias_slug===alias_slug))add.push({alias_slug,alias,tag_id:key})
  }
  await save('tags',{id:key,name,slug:token,category:d.category,visibility:d.visibility,description:d.description},id?'update':'insert');
  const remove=aliases.filter(a=>!keep.has(a.alias_slug));
  if(add.length)await save('aliases',add,'insert');
  if(remove.length)await save('aliases',remove,'delete')
 })
}
function settings(){
 return `<h2>connection</h2><p>${RELEASE?'Archive writes enabled.':'Edits are stored on this browser for this account. Clearing site data removes them.'}</p>
 ${S.errors.length?`<p role="alert">Unavailable collections · ${esc(S.errors.join(', '))}</p>`:''}
 ${['rows','eras','banner','attachment','sources','reviews','private'].map(k=>`<div class="credit">${k}<small>${S.cap[k]?'available':'unavailable'}</small></div>`).join('')}
 ${RELEASE?action('password','change password'):''}${action('logout','sign out')}${RELEASE?'':action('publishPreview','save staged edits to the archive')+' '+action('exportPreview','download staged edits')+' '+action('discard','discard staged edits')}`
}
function testSongs(){
 const seen=new Set(),songs=[];
 for(const r of S.rows.filter(x=>x.type==='audio'&&!isLive(x)&&!x._private)){
  const key=group(r).map(x=>x.id).sort().join('|');
  if(seen.has(key))continue;
  seen.add(key);songs.push(r);
 }
 return songs.sort((a,b)=>title(a).localeCompare(title(b)));
}
function studioHome(){try{return JSON.parse(localStorage.getItem(homeKey)||'[]')}catch{return []}}
function songChecks(name,songs,on){
 return songs.map(r=>`<label class="check" data-song="${esc(title(r).toLowerCase())}"><input type="checkbox" name="${name}" value="${esc(r.id)}" ${on(r)?'checked':''}><span>${esc(title(r))}${name==='song'?`<small>${group(r).length} version${group(r).length===1?'':'s'}</small>`:''}</span></label>`).join('')||'<p>No songs yet.</p>'
}
function filterTestList(findId,listId){
 const find=$('#'+findId),list=$('#'+listId);if(!find||!list)return;
 const q=find.value.trim().toLowerCase();
 for(const row of $$('label.check',list))row.hidden=!!q&&!row.dataset.song.includes(q)
}
function bindTestSongs(){
 for(const [findId,listId] of [['testSongFind','testSongList'],['testHomeFind','testHomeList']]){
  const find=$('#'+findId);if(!find)continue;
  find.oninput=()=>filterTestList(findId,listId);
  find.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
 }
}
function setVisibleSongs(name,on){
 for(const input of $$('#testVersion [name='+name+']'))if(!input.closest('label').hidden)input.checked=on
}
function testVersion(){
 const songs=testSongs(),home=new Set(studioHome());
 return `<h2>test version</h2><p>Choose the songs and places someone can open, then copy a link. The link only includes recordings already visible in the archive.</p>
 <form class="form" id="testVersion">
 <fieldset><legend>songs they can hear</legend>
 <label>Find a song<input id="testSongFind" type="search" placeholder="Title" autocomplete="off"></label>
 <div class="actions">${btn('selectTest','select','','text')}${btn('deselectTest','deselect','','text')}</div>
 <div class="eraSongList" id="testSongList">${songChecks('song',songs,()=>true)}</div></fieldset>
 <fieldset><legend>what they can explore</legend>${explore.map(([k,n])=>`<label class="check"><input type="checkbox" name="see" value="${k}" ${k==='songs'||k==='eras'?'checked':''}>${n}</label>`).join('')}</fieldset>
 <fieldset><legend>home page songs</legend><p>Pick up to four. These also become the home page on this browser.</p>
 <label>Find a song<input id="testHomeFind" type="search" placeholder="Title" autocomplete="off"></label>
 <div class="eraSongList" id="testHomeList">${songChecks('home',songs,r=>home.has(r.id))}</div></fieldset>
 <div class="actions">${btn('saveHome','save home songs','','text')}${btn('copyTest','copy test link','','primary')}${btn('openTest','open test version','','text')}</div>
 </form>`
}
function chosen(name){return $$('#testVersion [name='+name+']:checked').map(x=>x.value)}
function testHref(){
 const songs=chosen('song'),see=chosen('see'),home=chosen('home');
 if(!songs.length)throw Error('Choose at least one song.');
 if(home.length>4)throw Error('Choose up to four home page songs.');
 if(home.some(id=>!songs.includes(id)))throw Error('Home page songs need to be in the songs they can hear.');
 const q=new URLSearchParams({test:'1',songs:songs.join(','),see:see.join(','),home:(home.length?home:songs.slice(0,4)).join(',')});
 return location.origin+location.pathname+'?'+q+'#home';
}
function reviews(){
 const list=S.reviews.filter(x=>!['accepted','rejected'].includes(x.status));
 return `<h2>private drafts</h2><p>Listen before accepting a suggestion. Check each value against the recording.</p>${list.map(x=>`<div class="credit"><div>${esc(title(row(x.asset_id)))}<br><small>${esc(x.kind)} · ${esc(x.status)}</small></div>${action('review','review',x.id)}</div>`).join('')||blank('No drafts waiting for review.')}`
}
export function studio(tab){
 requireAdmin();if(!Object.hasOwn(sections,tab))tab='library';
 return `<section class="studio"><div class="spread"><h1>studio</h1>${btn('newEntry','create','','primary',icon('plus',18)+' create')}</div>
 <p class="stamp">${RELEASE?'archive connected':'preview · edits stay on this device'}</p>
 <div class="workspace"><aside>${Object.entries(sections).map(([k,n])=>link('studio/'+k,n,k===tab?'on':'')).join('')}</aside><section>${({library,eras:eraList,shows,test:testVersion,import:importer,review:reviews,settings})[tab]()}</section></div></section>`
}
function organize(){
 const ids=[...selected].filter(row);if(!ids.length)throw Error('Select at least one entry.');
 form('organize '+ids.length+' entries',field('batch','Move to folder')+field('mood','Set mood')+pick('era','Add to era',[['','Leave unchanged'],...eraChoices()])+field('order','Starting position in selected order','','number')+'<p>Blank fields stay unchanged.</p>',async d=>{
  if(d.batch.trim()||d.mood.trim()||d.order)await save('rows',ids.map((id,i)=>({id,...(d.batch.trim()?{batch:d.batch.trim()}:{}),...(d.mood.trim()?{mood:d.mood.trim()}:{}),...(d.order?{sort_order:+d.order+i}:{})})),'update');
  if(d.era)await addLinks(ids,d.era);selected.clear()
 })
}
function queueEditor(id){
 const s=S.premieres.find(s=>s.id===id)||{},keys=(s.queue||[]).map(x=>x.key);
 if(s.queue?.some(x=>x.source==='private'||!playable(row(x.key))||row(x.key)._private))throw Error('This legacy show contains a private or unavailable item. Its set list is preserved.');
 const at=s.starts_at?new Date(s.starts_at):new Date(Date.now()+3600000);
 const f=form('show details',field('title','Title',s.title,'text','required')+field('starts','Start in your time zone',new Date(+at-at.getTimezoneOffset()*60000).toISOString().slice(0,16),'datetime-local','required')+pick('status','Schedule',['scheduled','live','ended','cancelled'],s.status)+pick('entry','Add to set',S.rows.filter(playable).map(r=>[r.id,title(r)+' · '+r.version]))+'<button type="button" id="enqueue">add recording</button><div id="setlist"></div>',async d=>{
  if(!keys.length||keys.some(k=>!row(k)||row(k)._private)||keys.length>200)throw Error('Choose 1–200 available public recordings.');
  const queue=keys.map(key=>({key,title:title(row(key)),type:row(key).type,source:'archive'}));
  await save('premieres',{id:id||crypto.randomUUID(),title:d.title,starts_at:new Date(d.starts).toISOString(),status:d.status,queue,queue_length:queue.length},id?'update':'insert')
 });
 const render=()=>{$('#setlist').innerHTML=keys.map((key,i)=>`<div class="credit">${esc(title(row(key)))} <button type="button" data-index="${i}">remove</button></div>`).join('')};
 render();$('#enqueue').onclick=()=>{keys.push(f.elements.entry.value);render()};
 $('#setlist').onclick=e=>{if(e.target.dataset.index){keys.splice(+e.target.dataset.index,1);render()}}
}
function review(key){
 const x=S.reviews.find(x=>x.id===key),r=row(x.asset_id),p=x.payload;
 if(!r)throw Error('The original recording is unavailable.');
 const items=p.items||p.tags||p.suggestions||[];
 let body=x.kind==='lyrics'?field('lyrics','Timed lyrics',p.syncedText||p.synced_text||p.text,'area')+(r.synced_lyrics?'<label class="check"><input type="checkbox" name="replace">Replace existing lyrics</label>':''):
 x.kind==='era'?pick('era','Era',eraChoices())+pick('rel','Relationship',['secondary','primary']):
 x.kind==='tags'?field('tags','Tags separated by commas',items.map(t=>t.name||t.value||t).join(', ')):
 Object.entries(p).filter(([,v])=>v!=null&&typeof v!=='object').map(([k,v])=>field('meta_'+esc(k),k,v,typeof v==='number'?'number':'text','step="any"')).join('');
 form('review '+x.kind,action('audition','play / pause',r.id)+`<details><summary>evidence</summary><pre>${esc(JSON.stringify({evidence:x.evidence,source:p},null,2))}</pre></details>`+body+pick('decision','Decision',['draft','reject','accept'])+field('note','Review note',x.review_note),async d=>{
  const status={draft:'draft',reject:'rejected',accept:'accepted'}[d.decision],params={p_suggestion_id:key};
  let args={},payload={...p};
  if(x.kind==='lyrics'){
   payload.syncedText=d.lyrics;args={p_synced_text:d.lyrics,p_replace_existing:!!d.replace};
   if(status==='accepted'&&(!d.lyrics.trim()||r.synced_lyrics&&!d.replace))throw Error('Check the lyrics and confirm replacement.')
  }else if(x.kind==='tags'){
   payload.items=d.tags.split(',').map(t=>t.trim()).filter(Boolean).map(name=>({...items.find(t=>t.name===name),name,category:items.find(t=>t.name===name)?.category||'vibe'}));args={p_tags:payload.items}
  }else if(x.kind==='era'){payload.era_id=d.era;args={p_era_id:d.era,p_relationship:d.rel}}
  else{for(const k in p)if('meta_'+k in d)payload[k]=typeof p[k]==='number'?+d['meta_'+k]:d['meta_'+k];args={p_values:payload}}
  if(status==='accepted'&&x.status==='stale')throw Error('This analysis is stale. Recheck the source first.');
  if(RELEASE){
   checked(status==='accepted'?await db.rpc('accept_archive_'+x.kind,{...params,...args}):await db.rpc('review_archive_enrichment',{...params,p_status:status,p_payload:payload,p_note:d.note}));await load()
  }else{
   if(status==='accepted'){
    if(x.kind==='lyrics')await save('rows',{id:r.id,synced_lyrics:d.lyrics},'update');
    if(x.kind==='era')await addLinks([r.id],d.era);
    if(x.kind==='audio_metadata')await save('meta',{asset_id:r.id,...Object.fromEntries(Object.entries(payload).map(([k,v])=>[k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase()),v]))});
    if(x.kind==='tags')for(const item of payload.items){
     let tag=S.tags.find(t=>t.slug===slug(item.name));if(!tag){tag={...item,slug:slug(item.name),id:crypto.randomUUID()};await save('tags',tag)}
     await save('joins',{asset_id:r.id,tag_id:tag.id})
    }
   }
   await save('reviews',{id:key,payload,status,review_note:d.note},'update')
  }
 })
}
export const tools={
 ...importTools,tags,tag,proof,markLine,edit:id=>editItem(id),create:type=>editItem('',type),revision:id=>editItem('','audio',row(id)),newEra:()=>editEra(''),editEra,addEraSongs,songStory:id=>editSongStory(id),unavailable:id=>markSongUnavailable(id),
 chooseCover,pickCover,editPhase,removePhase,setEraCovers,useEraCover,fillEraCovers,
 newEntry(){dialog('create',`<div class="menu">${[['audio','recording'],['text','note'],['image','photograph'],['live','performance'],['video','film']].map(([t,label])=>action('create',label,t)).join('')}${action('newEra','era')}${link('studio/import','BandLab import')}</div>`)},
 remove:id=>remove(id),removeEra:id=>remove(id,'eras'),removePrivate:id=>remove(id,'private'),
 discard:()=>confirmChange('discard preview','Remove staged changes from this browser? Shared archive records stay intact.',async()=>{stop();await resetPreview();return 'studio'},'discard'),
 publishPreview:()=>confirmChange('save to the archive','Write the staged edits from this browser into the shared archive? Visitors will see public changes.',async()=>{await publishStaged();return 'studio/settings'},'save to the archive','Saved to the archive'),
 async exportPreview(){
  const staged=await stagedPreview();
  let home=[];try{home=JSON.parse(localStorage.getItem(homeKey)||'[]')}catch{}
  const blob=new Blob([JSON.stringify({...staged,home})],{type:'application/json'});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='akrasia-preview-edits.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  toast(staged.changes.length?staged.changes.length+' staged changes downloaded':'No staged changes on this browser');
 },
 password:()=>go('password'),review,bulk:organize,
 selectTest(){setVisibleSongs('song',true)},
 deselectTest(){setVisibleSongs('song',false)},
 saveHome(){const home=chosen('home');if(home.length>4)throw Error('Choose up to four home page songs.');localStorage.setItem(homeKey,JSON.stringify(home));refresh();toast(home.length?'Home page songs saved on this browser':'Home page songs cleared')},
 async copyTest(){const href=testHref();try{await navigator.clipboard.writeText(href);toast('Test link copied')}catch{dialog('test link',`<p class="copy">${esc(href)}</p><p>Copy this link and send it.</p>`)}},
 openTest(){location.href=testHref()},
 folder:()=>form('new folder',field('path','Folder path','','text','required'),d=>save('folders',{path:d.path.trim()},'insert')),
 selectBatch(){const rows=filtered(),all=rows.every(r=>selected.has(r.id));for(const r of rows)all?selected.delete(r.id):selected.add(r.id);list()},
 show:queueEditor,
 rehearse(id){const keys=S.premieres.find(s=>s.id===id).queue.map(x=>x.key).filter(k=>playable(row(k))&&!row(k)._private);if(!keys.length)throw Error('No available recordings.');return start(row(keys[0]),keys)},
 audition(id){return P.id===id?commands.toggle():start(row(id),[id])},
 private(id){
  const r=row(id)||{};form('private rehearsal',field('title','Title',r.title,'text','required')+field('notes','Private notes',r.notes,'area')+(id?'':field('file','Recording','','file','accept="audio/*,video/*" required')),async d=>{
   const x={id:id||crypto.randomUUID(),title:d.title,notes:d.notes};if(!id){x.type=d.file.type.split('/')[0];x.storage_path=await upload(d.file,'rehearsals','private-live-assets')}
   await save('private',x,id?'update':'insert')
  })
 },
 broadcast(){
  const r=row(P.id);if(!r||r._private)throw Error('Play a public recording first.');
  confirmChange('broadcast current recording','Share the current position of “'+title(r)+'” with the room? Use update after changing tracks.',async()=>{
   if(P.id!==r.id)throw Error('The track changed. Try again.');
   hostSet();await save('shows',{room_id:'main',is_live:true,asset_key:r.id,title:title(r),type:r.type,position:media.currentTime,playing:!media.paused,updated_at:new Date().toISOString()});return 'live'
  },'broadcast')
 },
 runShow(id){
  const s=S.premieres.find(s=>s.id===id),keys=s.queue.map(x=>x.key);
  if(!keys.length||s.queue.some(x=>x.source==='private'||!playable(row(x.key))||row(x.key)._private))throw Error('This set needs public recordings.');
  confirmChange('begin show','Begin “'+s.title+'” with '+keys.length+' public recordings?',async()=>{
   const r=row(keys[0]);await start(r,keys);
   if(P.error||P.id!==r.id||media.paused)throw Error('Check playback before broadcasting.');
   const now=new Date().toISOString();
   await save('shows',{room_id:'main',is_live:true,asset_key:r.id,type:r.type,title:title(r),live_notes:s.title,position:media.currentTime,playing:true,queue:s.queue,queue_index:0,queue_length:keys.length,updated_at:now});
   hostSet(keys);await save('premieres',{id,status:'live'},'update');return 'live'
  },'begin show')
 },
 endShow:()=>confirmChange('end broadcast','Stop the public broadcast?',async()=>{
  hostSet();await save('shows',{room_id:'main',is_live:false,playing:false,updated_at:new Date().toISOString()});
  const active=S.premieres.find(x=>x.status==='live'&&x.title===S.room.live_notes);
  if(active)await save('premieres',{id:active.id,status:'ended'},'update')
 }),
 announce:()=>form('announcement',field('message','Room message','','text','required'),d=>save('announcements',{id:crypto.randomUUID(),message:d.message,is_pinned:true},'insert')),
 pin:id=>save('announcements',{id,is_pinned:!S.announcements.find(a=>a.id===id).is_pinned},'update').then(refresh),
 unban:user_token=>save('bans',{user_token},'delete').then(refresh)
};
