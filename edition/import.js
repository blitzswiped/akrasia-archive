import {S,requireAdmin,RELEASE,save,safe,row,db,checked,num,upload} from './store.js';
import {$,$$,esc,btn} from './ui.js';
import {slug} from './editor.js';
const origin='https://akrasia-media.angelyzyy.workers.dev',upper=x=>String(x||'').trim().toUpperCase();
const read=async f=>JSON.parse((await f.text()).replace(/^\uFEFF/,''));
let plan=[],cancel=false,running=false;
const path=f=>f.webkitRelativePath||f.name;
export function importer(){
 return `<h2>BandLab</h2><p>Choose the backup folder containing the project manifests and R2 catalog. Existing recordings stay in place.</p><label class="fileDrop">choose backup folder<input type="file" id="backup" webkitdirectory multiple></label><div id="scan" role="status"></div><div id="plan"></div>`
}
export function prepareImport(){
 const picker=$('#backup');if(!picker)return;
 picker.disabled=running;
 picker.onchange=async()=>{
  picker.disabled=true;plan=[];$('#plan').innerHTML='';
  try{
   requireAdmin();if(!S.cap.sources)throw Error('Source history unavailable. Import blocked to avoid duplicates.');
   $('#scan').textContent='Reading manifests…';const result=await scan([...picker.files]);requireAdmin();
   if(!picker.isConnected)return;
   plan=result;report()
  }catch(e){$('#scan').textContent=e.message}finally{picker.disabled=false}
 }
}
export async function scan(files){
 const map=new Map(files.map(f=>[path(f).toLowerCase(),f])),catalog=new Map(),seen=new Map(),hashes=new Set(),urls=new Set();
 const covers=await fetch('covers.json').then(r=>r.json()).then(x=>new Map(x.projects.filter(y=>y.verified).map(y=>[y.projectId,y.coverUrl]))).catch(()=>new Map());
 for(const f of files.filter(f=>f.name==='akrasia_r2_catalog.json')){
  for(const x of (await read(f)).objects)catalog.set(x.projectId+'/'+x.revisionId,x)
 }
 for(const s of S.sources){
  if(s.source_kind!=='bandlab')continue;
  const k=s.source_revision_id;seen.set(k,seen.has(k)?null:s);
  if(s.source_sha256)hashes.add(upper(s.source_sha256))
 }
 for(const r of S.rows)if(r.file_url)urls.add(r.file_url);
 const result=[],ids=new Set();
 for(const f of files.filter(f=>f.name.toLowerCase()==='manifest.json')){
  const p=await read(f);if(!p.bandLabProjectId||!Array.isArray(p.revisions))continue;
  const folder=path(f).slice(0,-f.name.length).toLowerCase(),pid=p.bandLabProjectId;
  let coverURL=covers.get(pid);
  if(!coverURL&&covers.size&&crypto.subtle){
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pid));
   coverURL=covers.get(Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join(''))
  }
  const sibling=name=>map.get(folder+String(name).toLowerCase());
  const analysis=sibling('akrasia-analysis.json'),draft=analysis?await read(analysis):null;
  for(const r of p.revisions){
   const id=r.revisionId,file=sibling(r.finalFilename),sha=upper(r.sha256),c=catalog.get(pid+'/'+id),old=seen.get(id),version='v'+num({version:r.revisionNumber});
   const name=(p.projectTitle||r.projectTitle||c?.projectTitle||'').trim();
   let status='new',reason='';
   const block=msg=>{status='skipped';reason=msg};
   if(!id||!name||!file?.size||!/^([A-F0-9]{64})$/.test(sha)||version==='v0')block('Incomplete source');
   else if(ids.has(id))block('Duplicate in backup');
   else if(seen.has(id)){
    if(!old||old.source_project_id!==pid||upper(old.source_sha256)!==sha||!row(old.asset_id))block('Revision or hash conflict');
    else status='unchanged'
   }else if(hashes.has(sha)||urls.has(c?.mediaUrl))block('Existing media, check source');
   else if(S.rows.some(x=>x.type==='audio'&&[x.title,x.world_title].some(t=>t?.toLowerCase()===name.toLowerCase())&&num(x)===num({version})))block('Same title and version');
   else if(!c||!['uploaded','skipped'].includes(c.status)||upper(c.sha256)!==sha||Number(c.size)!==file.size||!c.mediaUrl?.startsWith(origin+'/audio/bandlab/'))block('No matching verified R2 object');
   ids.add(id);if(status==='new')hashes.add(sha);
   const a=draft?.projectId===pid?draft.revisions?.find(x=>x.revisionId===id&&upper(x.sourceSha256)===sha):null;
   const values=a?[['lyrics',a.lyrics],['tags',a.tagSuggestions],['audio_metadata',a.audioMetadata],['era',a.eraEvidence]].filter(([,v])=>v&&Object.keys(v).length):[];
   const suggestions=values.map(([kind,payload])=>({kind,payload:Array.isArray(payload)?{items:payload}:payload,cache_key:(id+'-'+kind+'-'+(a.cache?.fingerprint||sha)).slice(0,180)})).filter(x=>!S.reviews.some(y=>y.cache_key===x.cache_key));
   result.push({name,id,sha,pid,r,p,c,file,version,old,status,reason,suggestions,cover:sibling(p.coverFilename),coverURL:safe(p.coverUrl||coverURL)})
  }
 }
 if(!result.length)throw Error('No BandLab manifests found. Choose the folder above the project folders.');
 return result
}
function report(){
 const projects=new Map();
 for(const x of plan){if(!projects.has(x.pid))projects.set(x.pid,[]);projects.get(x.pid).push(x)}
 const count=(list,k)=>list.filter(x=>x.status===k).length,matched=plan.filter(x=>x.status!=='skipped'&&x.suggestions.length).length;
 $('#scan').textContent=`${projects.size} projects · ${plan.length} versions · ${count(plan,'new')} new · ${count(plan,'unchanged')} unchanged · ${count(plan,'skipped')} skipped · ${(plan.reduce((a,b)=>a+(b.file?.size||0),0)/1e9).toFixed(2)} GB`;
 $('#plan').innerHTML=`<p>${matched?matched+' versions have matched analysis.':'No matching analysis files. Audio import works independently.'}</p>
 <div class="actions">${btn('selectProjects','select none','','text')}${btn('syncBackup',RELEASE?'import selected':'stage selected','','primary')}${btn('cancelBackup','stop after file','','text')}</div>
 <output id="outcome"></output>${[...projects].map(([id,list])=>`<div class="project"><input aria-label="Include ${esc(list[0].name)}" name="project" type="checkbox" value="${esc(id)}" checked><details><summary>${esc(list[0].name)} · ${count(list,'new')} new / ${list.length}</summary>${list.map(x=>`<p>${esc(x.version)} · ${esc(x.reason||x.status)}</p>`).join('')}</details></div>`).join('')}`
}
async function runItem(x,covers){
 let asset_id=x.old?.asset_id;
 if(x.status==='new'){
  if(S.sources.some(s=>s.source_revision_id===x.id||upper(s.source_sha256)===x.sha)||S.rows.some(r=>r.file_url===x.c.mediaUrl))throw Error('Already linked. Rescan the backup.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await x.file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  if(upper(digest)!==x.sha)throw Error('File hash changed.');
  requireAdmin();
  if(RELEASE&&checked(await db.from('archive_source_provenance').select('asset_id').eq('source_revision_id',x.id).maybeSingle()))throw Error('Already linked. Rescan.');
  const related=S.sources.find(s=>s.source_project_id===x.pid),prior=row(related?.asset_id);
  const credits=(x.p.collaborators||[]).map(c=>({name:typeof c==='string'?c:c.name||c.username,role:c.role||'collaborator'})).filter(c=>c.name);
  const asset={id:crypto.randomUUID(),title:x.name,version:x.version,filename:x.file.name,type:'audio',batch:prior?.batch||'bandlab/'+x.name,project_key:prior?.project_key||slug(x.name),asset_date:x.r.revisionDateTime?.slice(0,10)||null,notes:[x.p.notes,x.r.notes].filter(Boolean).join('\n'),file_url:x.c.mediaUrl,credits,cover_url:x.coverURL};
  if(!asset.cover_url&&x.cover?.size&&x.cover.type.startsWith('image/')){
   if(!covers.has(x.pid))covers.set(x.pid,await upload(x.cover,'bandlab-covers'));
   asset.cover_storage_path=covers.get(x.pid)
  }
  await save('rows',asset,'insert');asset_id=asset.id;
  try{
   await save('sources',{asset_id,source_kind:'bandlab',source_project_id:x.pid,source_revision_id:x.id,source_sha256:x.sha,source_url:safe(x.r.trackUrl||x.p.sourceUrl),source_metadata:{projectTitle:x.name,revisionNumber:x.r.revisionNumber,revisionLabel:x.r.revisionLabel}},'insert')
  }catch(e){throw Error('Recording saved as '+asset_id+'. Source link failed. Review before continuing. '+e.message)}
  x.status='unchanged';x.old={asset_id}
 }
 if(x.suggestions.length){
  await save('reviews',x.suggestions.map(y=>({...y,id:crypto.randomUUID(),asset_id,source_revision_id:x.id,source_sha256:x.sha,status:'pending'})),'insert');x.suggestions=[]
 }
}
export const importTools={
 selectProjects(id,el){const boxes=$$('input[name=project]'),all=boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=!all);el.textContent=all?'select all':'select none'},
 cancelBackup(){cancel=true},
 async syncBackup(id,b){
  requireAdmin();if(running)return;
  const selected=new Set($$('input[name=project]:checked').map(x=>x.value)),work=plan.filter(x=>selected.has(x.pid)&&(x.status==='new'||x.status==='unchanged'&&x.suggestions.length));
  if(!work.length)throw Error('No new verified files or analysis in this selection.');
  const out=$('#outcome');running=true;cancel=false;b.disabled=true;$('#backup').disabled=true;
  const covers=new Map();let done=0;
  try{
   for(const x of work){
    if(cancel||!out.isConnected)break;
    out.textContent=`${done} of ${work.length} · checking ${x.name} ${x.version}`;
    await runItem(x,covers);done++
   }
   if(out.isConnected){report();$('#outcome').textContent=`${done} of ${work.length} saved. ${cancel?'Stopped.':''}`}
  }catch(e){out.textContent=`Stopped after ${done} of ${work.length}. ${e.message}`}
  finally{running=false;b.disabled=false;if($('#backup'))$('#backup').disabled=false}
 }
};
window.addEventListener('identityclear',()=>{cancel=true;plan=[]})
