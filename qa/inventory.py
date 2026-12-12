from pathlib import Path
import re
p=Path('docs');p.mkdir(exist_ok=True)
lines=['# Source control register','Baseline 93b2614. All template surfaces below are retired from the new build. See the interface ledger for destinations. This is a static inventory. A handler here is not evidence of a successful live test.']
for f in [Path('index.html'),*sorted(Path('assets/js').glob('*.js'))]:
 s=f.read_text(encoding='utf8')
 lines+=['','## '+str(f).replace('\\','/')]
 for name,pattern in [('Element identifiers',r'\bid="([\w-]+)"'),('Actions',r'\bon\w+="(?:return\s+)?([\w.]+)\('),('Dialogs and prompts',r'\b((?:alert|prompt|confirm|showModal)\([^\n]{0,75})'),('Controllers',r'\bfunction (\w+)\(')]:
  found=sorted(set(re.findall(pattern,s)))
  if found:lines+=['','### '+name+' ('+str(len(found))+')','',' · '.join(chr(96)+x.replace(chr(96),"'")+chr(96) for x in found)]
(p/'legacy-controls.md').write_text('\n'.join(lines),encoding='utf8')
