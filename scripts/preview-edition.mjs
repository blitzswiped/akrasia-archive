import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const cli=path.join(root,'../.deploy-runtime/vercel-cli/node_modules/vercel/dist/vc.js');
const link=path.join(root,'../.vercel/project.json');
const project=JSON.parse(fs.readFileSync(link,'utf8').replace(/^\uFEFF/,''));
if(project.projectName!=='akrasia-archive'||!fs.existsSync(cli))throw Error('Expected the archive Vercel project and local Vercel CLI.');
const temp=path.join(root,'.preview-build');
fs.mkdirSync(temp,{recursive:true});
const out=fs.mkdtempSync(path.join(temp,'edition-'));
for (const src of ['edition','scripts/build-edition.mjs','assets/js/core.js','assets/data/bandlab-covers.json','vercel.json']){
 const dest=path.join(out,src);
 fs.mkdirSync(path.dirname(dest),{recursive:true});fs.cpSync(path.join(root,src),dest,{recursive:true})
}
fs.mkdirSync(path.join(out,'.vercel'));
fs.copyFileSync(link,path.join(out,'.vercel/project.json'));
const res=spawnSync(process.execPath,[cli,'deploy','--yes','--target=preview'],{stdio:'inherit',cwd:out,timeout:150000});
if(res.error)throw res.error;
process.exitCode=res.status??1;
