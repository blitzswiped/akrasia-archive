import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist');
if(fs.existsSync(out)&&fs.lstatSync(out).isSymbolicLink())throw Error('dist must be local');
fs.rmSync(out,{recursive:true,force:true});
fs.cpSync(path.join(root,'edition'),out,{recursive:true});
const original=fs.readFileSync(path.join(root,'assets/js/core.js'),'utf8');
const config=['SUPABASE_URL','SUPABASE_ANON_KEY'].map(key=>{
 const line=original.match(new RegExp("const "+key+" = '[^']+';"))?.[0];
 if(!line) throw Error('Missing '+key);
 return 'export '+line;
});
const release=process.env.VERCEL_ENV==='production' && process.env.AKRASIA_ENABLE_WRITES==='approved';
fs.writeFileSync(path.join(out,'config.js'),config.join('\n')+'\nexport const RELEASE = '+release+';\n');
fs.copyFileSync(path.join(root,'assets/data/bandlab-covers.json'),path.join(out,'covers.json'));
for (const file of ['main.js','store.js','player.js','studio.js','page.css','type.woff2','index.html'])fs.accessSync(path.join(out,file));
console.log('Edition built. '+(release?'Production data adapter':'Preview • local edits only'));
