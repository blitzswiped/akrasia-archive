(()=>{
 const params=new URLSearchParams(location.search),admin=params.has('staff');
 const item=(id,title,type,day,extra={})=>({id,title,type,version:'v1',asset_date:day,credits:[],file_url:'https://fixture.test/'+id, ...extra});
 const rows=[
 item('one','come back','audio','2025-11-05',{project_key:'c',notes:'The first drum take stayed. The room still sounds close.'}),
 item('two','come back','audio','2026-03-22',{project_key:'c',version:'v2',notes:'I recorded the vocals again and left the *first drums*. See [[first light]].',synced_lyrics:'[0:00] The room went quiet\n[0:08] And then the lights came on',world_summary:'A song that started on the ride home and kept *changing*.',credits:[{name:'Angel',role:'vocals'}]}),
 item('three','in abundance','audio','2025-12-16'),
 item('four','meet me there','audio','2025-11-21'),
 item('five','closing time','audio','2025-10-12'),
 item('note','before the show','text','2026-03-21',{text_content:'The first thing I remember is the room going quiet.\n\nWe left the microphones on while we packed up. I kept the last minute of that recording.',recording_id:'two'}),
 item('photo','from the train','image','2026-03-20',{notes:'Looking west on the ride home.'}),item('photo2','nightfall','image','2026-03-20'),
 item('live','the rehearsal','audio','2026-05-06',{mood:'live'}),
 item('broken','lost tape','audio','2025-05-18',{file_url:''})];
 if(params.has('big'))for(let i=0;i<1001;i++)rows.push(item('track'+i,'Test song '+i,'audio','2024-04-02'));
 const tables={archive_assets:params.has('empty')?[]:rows,
 archive_eras:[{id:'era',visibility:'public',name:'first light',start_date:'2025-11-05',description:'Three songs started as voice memos on the ride home. The first versions still have the sound of the *train* in them. [[come back]]',accent_color:'#b13212',phases:[{id:'p1',title:'the ride home',start_date:'2025-11-05',body:'The first versions still have the train in them.'},{id:'p2',title:'the room again',start_date:'2026-03-01',body:'come back was recorded again, and the album started over.'}]},{id:'era2',name:'after hours',visibility:'public',start_date:'2026-03-01'},{id:'secret',name:'unreleased chapter',visibility:'private'}],
 archive_asset_eras:rows.slice(0,8).map(r=>({asset_id:r.id,era_id:'era',review_status:'confirmed'})),
 archive_enrichment_suggestions:[{id:'draft',asset_id:'three',kind:'lyrics',payload:{syncedText:'[0:00] Check the recording'},status:'pending'}]};
 const user={id:'qa-identity'};
 let signed=admin||params.has('denied'),cb;
 window.writes=[];
 const sdk={
 auth:{onAuthStateChange(fn){cb=fn},getSession:async()=>({data:{session:signed?{user}:null}}),getUser:async()=>({data:{user}}),signOut:async()=>{signed=false;cb('SIGNED_OUT');return {}}},
 rpc:async name=>({data:name==='is_akrasia_admin'?admin:[]}),
 from(table){
  return {select(field){this.field=field;return this},order(){return this},eq(){return this},range(a,b){return params.has('offline')&&table==='archive_assets'?{error:{message:'Connection failed'}}:{data:(tables[table]||[]).slice(a,b+1)}},maybeSingle(){return {data:null}},limit(n){if(!n)return {error:params.has('old')&&(this.field.includes('banner')||this.field.includes('unavailable'))?{message:'column missing'}:null};return {data:(tables[table]||[]).slice(0,n)}},insert(){window.writes.push(table);throw Error('unexpected insert')},update(){window.writes.push(table);throw Error('unexpected edit')},upsert(){window.writes.push(table);throw Error('unexpected upsert')},delete(){window.writes.push(table);throw Error('unexpected delete')}}
 }
 };
 window.supabase={createClient:()=>sdk}
})();
