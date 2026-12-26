// A separate, read-only build. Never walk the local proof, private backup or repository root.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function buildInk(root,out){
 const read=(name)=>fs.readFileSync(path.join(root,name),'utf8');
 const emit=(name,s)=>fs.writeFileSync(path.join(out,name),s);
 for(const name of ['store.js','editor.js','studio.js','import.js','ui.js','live.js','entries.js','type.woff2','OFL.txt']){
  fs.copyFileSync(path.join(root,'edition',name),path.join(out,name))
 }
 const known=JSON.parse(read('assets/data/bandlab-covers.json')).projects;
 emit('covers.json',JSON.stringify({projects:known.filter(x=>x.verified&&x.projectId&&x.coverKind==='song').map(x=>({
  verified:true,projectId:createHash('sha256').update(x.projectId).digest('hex'),coverUrl:x.coverUrl
 }))}));
 const engine=['wash','mural','reactions','discovery','room','engine'].map(n=>read('direction/'+n+'.js')).join('\n');
 emit('engine.js',engine);
 emit('exhibition.js',read('direction/chapters.js'));
 emit('main.js',read('direction/archive.js'));
 emit('player.js',read('direction/transport.js'));
 const layout=read('direction/index.html');
 const policy=read('edition/index.html').match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)[0];
 const html=layout.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,policy)
  .replace(/<style>.*?<\/style>/,'<link rel="stylesheet" href="page.css">')
  .replace('tabindex="-1"></main>','tabindex="-1"><div class="empty" role="status">opening the archive…</div></main>')
  .replace('aria-labelledby="dialogTitle"','aria-labelledby="inkDialogTitle"')
  .replace(/<audio.*?<\/audio>/,'<dialog id="modal" aria-labelledby="dialogTitle"></dialog><div id="notice" role="status"></div><div id="transport" hidden><video id="audio" playsinline preload="metadata"></video></div>')
  .replace(/<script id="data"[\s\S]*?<\/body>/,`<script id="data" type="application/json" data-connected>[]</script>
<script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script type="module" src="main.js"></script>
<noscript>Enable JavaScript to browse and listen.</noscript></body>`);
 emit('index.html',html);
 const core=['space','collection','songs','reactions'].map(n=>read('direction/'+n+'.css')).join('\n').replace('TYPE_FILE','type.woff2');
 const sections=read('edition/page.css').replace(/^@font-face[^\n]*/,'')+'\n'+read('edition/studio.css');
 emit('page.css',core+'\n@scope (.archivePage, #modal) {\n'+sections+'\n}\n'+read('direction/archive.css')+'\n'+read('direction/glass.css'));
}
