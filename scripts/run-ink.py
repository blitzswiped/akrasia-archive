"""Start physically separate loopback previews. The sample never receives a service key."""
from pathlib import Path
import functools,http.server,subprocess,sys,threading,webbrowser,runpy,urllib.request
root=Path(__file__).resolve().parents[1]
config=runpy.run_path(str(root/'scripts'/'run-preview.py'))
base=root/'.preview-build'
real,sample=base/'ink',base/'ink-sample'
if '--build' in sys.argv or not (real/'engine.js').is_file():
 subprocess.run(['node','scripts/build-edition.mjs','--ink'],cwd=root,check=True)
if 'RELEASE = false' not in (real/'config.js').read_text('utf8'):
 raise SystemExit('Expected a read-only preview.')
config['build_demo'](real,sample,True)
if '--prepare' in sys.argv:raise SystemExit(0)
servers=[]
for port,folder in [(4191,real),(4192,sample)]:
 url=f'http://127.0.0.1:{port}/'
 try:
  with urllib.request.urlopen(url,timeout=1) as response:
   if response.read()!=(folder/'index.html').read_bytes():raise SystemExit(f'Port {port} is occupied.')
  print(url+'  (already running)',flush=True)
  continue
 except OSError:pass
 try:
  s=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(config['Review'],directory=str(folder)))
 except OSError:
  with urllib.request.urlopen(url,timeout=3) as response:
   if response.read()!=(folder/'index.html').read_bytes():raise SystemExit(f'Port {port} is occupied.')
 else:
  servers.append(s)
  threading.Thread(target=s.serve_forever,daemon=True).start()
 print(url+('?staff#studio  (fictional test archive)' if port==4192 else '  (connected preview)'),flush=True)
if '--open' in sys.argv:webbrowser.open('http://127.0.0.1:4191/')
if servers:threading.Event().wait()
