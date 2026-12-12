import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const output = path.resolve(root, 'dist');
const expectedOutput = path.join(path.resolve(root), 'dist');

if (output !== expectedOutput) {
  throw new Error(`Refusing to clean unexpected output path: ${output}`);
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
const pages = ['index.html', 'AKRASIA_GUIDELINES.html', 'AKRASIA_PLAYGROUND.html'];
for (const page of pages) fs.copyFileSync(path.join(root, page), path.join(output, page));
fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true });

const index = path.join(output, 'index.html');
let html = fs.readFileSync(index, 'utf8');
const introAvailable = ['desktop','mobile'].every(layout =>
  fs.existsSync(path.join(output, 'assets', 'video', `akrasia-intro-${layout}.mp4`))
);
if (!introAvailable) {
  html = html.replace('<html lang="en">', '<html lang="en" data-intro-unavailable>');
  fs.writeFileSync(index, html);
}
const references = [...html.matchAll(/(?:src|href)=["'](assets\/(?:js|css)\/[^"']+)["']/g)]
  .map(match => match[1]);
const referencePaths = references.map(reference => new URL(reference,'https://akrasia.local/').pathname.replace(/^\/+/,''));
const missing = [...referencePaths, 'assets/css/playground.css', 'assets/js/playground.js']
  .filter(relativePath => !fs.existsSync(path.join(output, relativePath)));

if (missing.length) {
  throw new Error(`Deployment is missing referenced assets: ${missing.join(', ')}`);
}

const files = [];
for (const directory of ['assets/css', 'assets/js']) {
  for (const file of fs.readdirSync(path.join(output, directory))) {
    files.push(`${directory}/${file}`);
  }
}

console.log(JSON.stringify({
  output,
  files: files.length + pages.length,
  stylesheets: referencePaths.filter(reference => reference.endsWith('.css')).length,
  scripts: referencePaths.filter(reference => reference.endsWith('.js')).length,
  missing
}, null, 2));
