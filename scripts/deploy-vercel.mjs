import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const linkedProject = path.join(root, '.vercel', 'project.json');
if (!existsSync(linkedProject)) throw new Error('Link this archive to its Vercel project first.');

function run(command, args, cwd, shell = false) {
  const result = spawnSync(command, args, { cwd, shell, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(process.execPath, ['scripts/validate-structure.mjs'], root);
const releaseRoot = path.join(root, '.deploy-runtime');
mkdirSync(releaseRoot, { recursive: true });
const release = mkdtempSync(path.join(releaseRoot, 'release-'));
mkdirSync(path.join(release, '.vercel'));
mkdirSync(path.join(release, 'scripts'));
cpSync(linkedProject, path.join(release, '.vercel', 'project.json'));
for (const entry of ['index.html', 'AKRASIA_GUIDELINES.html', 'AKRASIA_PLAYGROUND.html',
  'assets', 'scripts/build-deploy.mjs', 'vercel.json']) {
  cpSync(path.join(root, entry), path.join(release, entry), { recursive: true });
}

const args = ['deploy', '--yes'];
if (process.argv.includes('--production')) args.push('--prod');
if (process.argv.includes('--debug')) args.push('--debug');
const localCli = path.join(root, '.deploy-runtime/vercel-cli/node_modules/vercel/dist/vc.js');
if (existsSync(localCli)) run(process.execPath, [localCli, ...args], release);
else run('vercel', args, release, process.platform === 'win32');
