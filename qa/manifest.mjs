import fs from 'node:fs';
import path from 'node:path';
const dir=process.env.AKRASIA_BACKUP;
if(!dir)throw Error('Set AKRASIA_BACKUP to the backup root for a read-only scan.');
const files=[];
function collect(folder){
 for(const f of fs.readdirSync(folder,{withFileTypes:true})){
  if(f.isSymbolicLink())continue;
  const filename=path.join(folder,f.name);
  if(f.isDirectory())collect(filename);
  else if(f.isFile()){
   const webkitRelativePath=path.relative(dir,filename).replaceAll('\\','/');
   files.push({name:f.name,webkitRelativePath,size:fs.statSync(filename).size,text:async()=>{
    if(!/^(manifest|akrasia-analysis|akrasia_r2_catalog)\.json$/i.test(f.name))throw Error('Unexpected read');
    return fs.readFileSync(filename,'utf8')
   }})
  }
 }
}
collect(dir);
const source=fs.readFileSync('edition/import.js','utf8');
const read=source.slice(source.indexOf('const origin='),source.indexOf('export function importer'));
const scan=source.slice(source.indexOf('export async function scan'),source.indexOf('function report')).replace('export ','');
const run=new Function('S','fetch','num','safe','row',read+scan+';return scan;')({sources:[],reviews:[],rows:[]},async()=>({json:()=>({projects:[]})}),r=>Number(String(r.version).match(/\d+/)?.[0]||0),x=>x,()=>null);
const out=await run(files);
const reasons={};for(const r of out){const key=r.reason||'catalog match';reasons[key]=(reasons[key]||0)+1}
console.log({files:files.length,projects:new Set(out.map(r=>r.pid)).size,versions:out.length,analysis:out.filter(r=>r.suggestions.length).length,reasons});
