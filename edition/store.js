import {SUPABASE_URL,SUPABASE_ANON_KEY,RELEASE} from './config.js';
export {RELEASE};
export const S={rows:[],eras:[],links:[],tags:[],meta:[],joins:[],folders:[],sources:[],reviews:[],plays:[],changes:[],premieres:[],private:[],room:{},errors:[],ready:false,admin:false,cap:{},preview:[],user:''};
const schema={rows:['archive_assets','id'],eras:['archive_eras','id'],links:['archive_asset_eras','asset_id,era_id'],tags:['archive_tags','id'],aliases:['archive_tag_aliases','alias_slug'],joins:['archive_asset_tags','asset_id,tag_id'],meta:['archive_audio_metadata','asset_id'],folders:['archive_folders','path'],sources:['archive_source_provenance','asset_id'],reviews:['archive_enrichment_suggestions','id'],plays:['play_counts','asset_key'],changes:['archive_changelog','id'],premieres:['live_premieres','id'],private:['private_live_items','id'],shows:['archive_live_state','room_id'],announcements:['live_announcements','id'],bans:['live_banned_tokens','user_token'],messages:['live_chat','id']};
export let db;
export function checked(r){if(r.error)throw Error(r.error.message);return r.data}
export const safe=url=>/^https:\/\/[^/\s]+\/|^blob:/.test(url||'')?url:'';
export function requireAdmin(){if(!S.admin||!S.user)throw Error('Sign in to the studio to make changes.')}
async function recentChanges(){
 return checked(await db.from('archive_changelog').select('*').order('happened_at',{ascending:false}).limit(200))
}
export async function all(table,order){
 const out=[];
 for(let i=0;;i+=500){
  let q=db.from(table).select('*');
  for(const col of order.split(','))q=q.order(col);
  const chunk=checked(await q.range(i,i+499));
  out.push(...chunk);
  if(chunk.length<500)return out;
 }
}
let generation=0,unsub;
export async function connect(onIdentity){
 if(!window.supabase)throw Error('Couldn’t load the archive connection. Check your network.');
 db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 let initial=true;
 unsub=db.auth.onAuthStateChange((event,session)=>{
  if(initial&&event==='INITIAL_SESSION'){initial=false;return}
  if(event==='PASSWORD_RECOVERY')location.hash='#password';
  if(event==='SIGNED_OUT'||event==='USER_UPDATED'||(event==='SIGNED_IN'&&session?.user.id!==S.user)){
   clearPrivate();setTimeout(onIdentity,0);
  }
 });
 return load()
}
function clearPrivate(){
 generation++; S.user='';S.admin=false;S.preview=[];S.ready=false;
 for(const key in schema)S[key]=[];
 S.room={};S.map=new Map();S.groups=new Map();
 for(const u of localURLs.values())URL.revokeObjectURL(u);
 localURLs.clear();signed.clear();S.songs=[];S.cap={};window.dispatchEvent(new Event('identityclear'));
}
export async function load(){
 const epoch=++generation;
 const session=checked(await db.auth.getSession())?.session;
 let admin=false;
 if(session){
  const verified=await db.auth.getUser();
  if(!verified.error&&verified.data?.user?.id===session.user.id){
   const result=await db.rpc('is_akrasia_admin');
   admin=!result.error&&result.data===true;
  }
 }
 if(epoch!==generation)return;
 S.admin=admin;S.user=admin?session.user.id:'';S.errors=[];S.preview=[];
 const keys=Object.keys(schema).filter(k=>admin||!['sources','reviews','private','messages','bans','shows'].includes(k));
 const requests=await Promise.allSettled(keys.map(k=>k==='changes'?recentChanges():all(...schema[k])));
 if(epoch!==generation)return;
 for(const k in schema)S[k]=[];
 for(const [i,r] of requests.entries()){
  const k=keys[i];S.cap[k]=r.status==='fulfilled';
  if(!S.cap[k]){if(k==='rows')throw r.reason;S.errors.push(k);continue}
  S[k]=r.value;
 }
 S.eras=S.eras.filter(e=>admin||e.visibility==='public');
 S.links=S.links.filter(l=>l.review_status==='confirmed');
 const room=await db.from('archive_live_state').select('*').eq('room_id','main').maybeSingle();
 if(epoch!==generation)return;
 S.room=room.data||{};
 if(admin){
  const probes=await Promise.all(['banner_style,banner_url,banner_storage_path','parent_era_id','notes','recording_id','unavailable'].map((c,i)=>db.from(i===3||i===4?'archive_assets':'archive_eras').select(c).limit(0)));
  if(epoch!==generation)return;
  ['banner','parent','notes','attachment','unavailable'].forEach((k,i)=>S.cap[k]=!probes[i].error);
  if(!RELEASE){
   const changes=await local('get',S.user);
   if(epoch!==generation)return;
   S.preview=changes||[];
   S.preview.forEach(apply);
  }
 }
 reindex();S.ready=true;
}
export const dateOf=r=>r?.asset_date||r?.created_at?.slice(0,10)||'';
export const num=r=>Number(String(r?.version||'').match(/\d+/)?.[0]||0);
export const title=r=>r?.world_title||r?.title||r?.filename||'untitled';
export const isLive=r=>['audio','video'].includes(r?.type)&&(/(^|\/)(live|performances?)(\/|$)/i.test(r.batch)||/^live\//i.test(r.storage_path)||/^live$/i.test(r.mood)||r._tags?.some(t=>/^(live performance|live recording)$/i.test(t)));
export const groupKey=r=>(isLive(r)?'live/':'')+(r.project_key||r.world_title||r.title?.replace(/\s+v\d+\s*$/i,'')||r.id).trim().toLowerCase();
export const group=r=>S.groups.get(groupKey(r))||[r];
export const row=id=>S.map?.get(id);
export function songStory(r){
 const values=[...new Set(group(r).map(x=>x.world_summary).filter(Boolean))];
 return values.length===1?values[0]:'';
}
export function versionNote(r){
 const story=songStory(r);
 return [r?.notes,r?.world_summary&&r.world_summary!==story?r.world_summary:''].filter(Boolean).join('\n\n');
}
export const withheld=r=>!!r?.unavailable;
export function reindex(){
 S.map=new Map(S.rows.map(r=>[r.id,r]));
 if(S.admin)for(const r of S.private)S.map.set(r.id,{...r,_private:true,_eras:[],_tags:[]});S.groups=new Map();
 const names=new Map(S.tags.map(t=>[t.id,t.name]));
 const synonyms=new Map();
 for(const a of S.aliases){
  const name=names.get(a.tag_id);if(!name)continue;
  if(!synonyms.has(name))synonyms.set(name,[]);synonyms.get(name).push(a.alias)
 }
 const joined=new Map();
 for(const a of S.joins){if(!joined.has(a.asset_id))joined.set(a.asset_id,[]);joined.get(a.asset_id).push(names.get(a.tag_id))}
 const eras=new Map(S.eras.map(e=>[e.id,e]));
 const links=new Map();
 for(const l of S.links){if(!links.has(l.asset_id))links.set(l.asset_id,[]);if(eras.has(l.era_id))links.get(l.asset_id).push(eras.get(l.era_id))}
 if(S.admin&&S.shows?.length)S.room=S.shows.find(x=>x.room_id==='main')||S.room;
 S.eras.sort((a,b)=>a.display_order-b.display_order||String(a.start_date).localeCompare(b.start_date));
 S.rows.sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)||dateOf(b).localeCompare(dateOf(a)));
 for(const r of S.rows){
  r._eras=links.get(r.id)||[];r._tags=joined.get(r.id)||[];
  r._search=[title(r),r.title,r.filename,r.batch,r.version,r.mood,r.world_summary,r.notes,r.text_content,r.synced_lyrics,dateOf(r),r.unavailable?'unavailable':'',...r._tags,...r._tags.flatMap(t=>synonyms.get(t)||[]),...r._eras.map(e=>e.name),...(r.credits||[]).map(c=>c.name+' '+c.role)].join(' ').toLowerCase();
  if(r.type!=='audio')continue;
  const key=groupKey(r);
  if(!S.groups.has(key))S.groups.set(key,[]);
  S.groups.get(key).push(r);
 }
 for(const g of S.groups.values())g.sort((a,b)=>num(b)-num(a)||dateOf(b).localeCompare(dateOf(a)));
 S.songs=[...S.groups.values()].map(g=>g[0]);
}
const localURLs=new Map(),signed=new Map();
async function local(method,key,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('akrasia-edition-preview',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('changes');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const conn=req.result,t=conn.transaction('changes',method==='get'?'readonly':'readwrite'),s=t.objectStore('changes');
   const result=method==='put'?s.put(value,key):s[method](key);
   t.oncomplete=()=>{conn.close();resolve(result.result)};
   t.onabort=()=>reject(t.error);
  };
 });
}
export async function mediaURL(r,kind='file',bucket='archive-assets'){
 if(!r)return '';
 if(r._private){requireAdmin();bucket='private-live-assets'}
 const path=r[kind==='file'?'storage_path':kind+'_storage_path'];
 const url=safe(r[kind+'_url']);
 if(url&&(!path||url.includes('.workers.dev/')||!url.includes('/storage/v1/')))return url;
 if(!path)return '';
 const key=bucket+'/'+path;
 if(path.startsWith('preview/')){
  if(!S.admin)return '';
  if(!localURLs.has(key)){const user=S.user,blob=await local('get',user+'/'+key);if(!blob||!S.admin||user!==S.user)return '';if(!localURLs.has(key))localURLs.set(key,URL.createObjectURL(blob))}
  return localURLs.get(key);
 }
 if(signed.get(key)?.until>Date.now())return signed.get(key).url;
 const value=checked(await db.storage.from(bucket).createSignedUrl(path,21600)).signedUrl;
 signed.set(key,{until:Date.now()+21000000,url:value});return value;
}
export async function upload(file,folder,bucket='archive-assets'){
 requireAdmin();
 if(!file?.size||file.size>524288000)throw Error('Choose a non-empty file under 500 MB.');
 const path=folder+'/'+crypto.randomUUID()+'.'+file.name.split('.').pop().toLowerCase().replace(/\W/g,'').slice(0,10);
 if(!RELEASE){await local('put',S.user+'/'+bucket+'/preview/'+path,file);return 'preview/'+path}
 checked(await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type}));return path;
}
function apply({key,values,remove}){
 const ids=schema[key][1].split(',');
 for(const item of values){
  const i=S[key].findIndex(r=>ids.every(id=>r[id]===item[id]));
  if(remove){if(i>=0)S[key].splice(i,1)}
  else if(i<0)S[key].push({...item});else Object.assign(S[key][i],item);
 }
}
export async function save(key,values,action='upsert'){
 requireAdmin();
 if(!S.cap[key])throw Error('This collection is unavailable. Reconnect before saving.');
 const [table,pk]=schema[key],ids=pk.split(',');
 values=(Array.isArray(values)?values:[values]).map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!k.startsWith('_'))));
 if(values.some(r=>ids.some(id=>!r[id])))throw Error('Missing record identity.');
 const remove=action==='delete',change={key,values,remove},epoch=generation;
 if(RELEASE){
  if(action==='insert'||action==='upsert'){
   const q=db.from(table);
   change.values=checked(await (action==='insert'?q.insert(values):q.upsert(values,{onConflict:pk})).select());
  }else{
   for(const v of values){
    requireAdmin();let q=remove?db.from(table).delete():db.from(table).update(Object.fromEntries(Object.entries(v).filter(([k])=>!ids.includes(k))));
    for(const id of ids)q=q.eq(id,v[id]);
    checked(await q.select(pk).single());
   }
  }
 }else{
  const next=[...S.preview,change];await local('put',S.user,next);
  if(epoch!==generation)throw Error('Session changed. Reopen the studio.');
  S.preview=next;
 }
 if(epoch===generation){apply(change);reindex()}
}
export async function stagedPreview(){
 requireAdmin();if(RELEASE)return {changes:[],files:[]};
 const changes=S.preview||[],files=[];
 const paths=new Set(changes.flatMap(c=>c.values.flatMap(v=>[v.storage_path,v.cover_storage_path,v.banner_storage_path].filter(x=>x?.startsWith('preview/')).map(x=>(c.key==='private'?'private-live-assets':'archive-assets')+'/'+x))));
 for(const path of paths){
  const blob=await local('get',S.user+'/'+path);
  if(!blob)continue;
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)});
  files.push({path,type:blob.type||'application/octet-stream',data});
 }
 return {savedAt:new Date().toISOString(),changes,files};
}
async function publishFile(path,bucket){
 const blob=await local('get',S.user+'/'+bucket+'/'+path);
 if(!blob)throw Error('A preview file is missing from this browser.');
 const dest=path.replace(/^preview\//,'');
 const sent=await db.storage.from(bucket).upload(dest,blob,{upsert:true,contentType:blob.type||'application/octet-stream'});
 if(sent.error)throw Error(sent.error.message);
 return dest;
}
export async function publishStaged(){
 requireAdmin();if(RELEASE)throw Error('This archive already saves directly.');
 if(!S.preview.length)throw Error('No staged changes on this browser.');
 const uploaded=new Map();
 for(const change of S.preview){
  const [table,pk]=schema[change.key],ids=pk.split(',');
  const bucket=change.key==='private'?'private-live-assets':'archive-assets';
  const values=[];
  for(const value of change.values){
   const next=Object.fromEntries(Object.entries(value).filter(([k])=>!k.startsWith('_')&&k!=='unavailable'));
   for(const field of ['storage_path','cover_storage_path','banner_storage_path']){
    const path=next[field];
    if(!path?.startsWith('preview/'))continue;
    if(!uploaded.has(path))uploaded.set(path,await publishFile(path,bucket));
    next[field]=uploaded.get(path);
   }
   values.push(next);
  }
  if(change.remove){
   for(const value of values){
    let q=db.from(table).delete();
    for(const id of ids)q=q.eq(id,value[id]);
    checked(await q.select(pk));
   }
   continue;
  }
  for(const value of values){
   let q=db.from(table).update(Object.fromEntries(Object.entries(value).filter(([k])=>!ids.includes(k))));
   for(const id of ids)q=q.eq(id,value[id]);
   const updated=await q.select(pk);
   if(updated.error)throw Error(updated.error.message);
   if(updated.data?.length)continue;
   if(change.key==='eras'&&!value.slug)value.slug=(value.name||'era').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+String(value.id).slice(0,5);
   checked(await db.from(table).insert(value).select(pk));
  }
 }
 return S.preview.length;
}
export async function resetPreview(){
 requireAdmin();if(RELEASE)return;
 const user=S.user,changes=S.preview;
 const paths=new Set(changes.flatMap(c=>c.values.flatMap(v=>[v.storage_path,v.cover_storage_path,v.banner_storage_path].filter(x=>x?.startsWith('preview/')).map(x=>user+'/'+(c.key==='private'?'private-live-assets':'archive-assets')+'/'+x))));
 await local('delete',user);
 await Promise.all([...paths].map(key=>local('delete',key)));
 for(const url of localURLs.values())URL.revokeObjectURL(url);localURLs.clear();await load();
}
