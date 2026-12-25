"""Loopback-only review servers. No project files outside the two builds are served."""
from pathlib import Path
import sys,webbrowser,http.server,threading,functools,io,struct,wave,math,shutil,subprocess,os,urllib.request
root=Path(__file__).resolve().parents[1]
real=root/'dist'
sample=root/'.preview-build'/'listening-sample'
def build_demo(real=real,sample=sample,ink=False):
 sample.mkdir(exist_ok=True,parents=True)
 for f in real.iterdir():
  if f.name not in ('config.js','covers.json','index.html') and f.is_file():shutil.copyfile(f,sample/f.name)
 (sample/'config.js').write_text("export const RELEASE=false,SUPABASE_URL='',SUPABASE_ANON_KEY='';")
 (sample/'covers.json').write_text('{"projects":[]}')
 page=(real/'index.html').read_text('utf8').replace('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2','fixture.js')
 page=page.replace('https://cdn.jsdelivr.net','').replace("connect-src 'self' https://*.supabase.co wss://*.supabase.co https://akrasia-media.angelyzyy.workers.dev","connect-src 'self'").replace('https: blob:', 'blob:')
 page=page.replace('<body>',"""<body><div style="display:flex;justify-content:center;gap:14px;background:#272621;color:white;font-size:14px;padding:8px;flex-wrap:wrap">Sample archive · test audio <a href="/?staff#studio" style="text-decoration:underline">try studio</a><a href="/" style="text-decoration:underline">visitor view</a></div>""")
 (sample/'index.html').write_text(page,'utf8')
 fake=(root/'qa/fake.js').read_text('utf8').replace("'https://fixture.test/'+id","""location.origin+'/'+(id.startsWith('photo')?id+'.svg':['one','two'].includes(id)?id+'.wav':'three.wav')""")
 if ink:
  page=page.replace('<title>akrasia / archive</title>','<title>Akrasia · sample studio</title>')
  page=page.replace('<body data-scene="home">','<body data-scene="home"><div class="sample">sample archive · test audio · edits stay on this device</div>')
  (sample/'index.html').write_text(page,'utf8')
  fake=fake.replace("version:'v2'", "version:'v2',cover_url:location.origin+'/photo.svg'").replace("item('three','in abundance','audio','2025-12-16')","item('three','in abundance','audio','2025-12-16',{cover_url:location.origin+'/photo2.svg'})").replace("{id:'era',visibility:'public',name:'first light'","{id:'era',visibility:'public',cover_url:location.origin+'/photo.svg',name:'first light'")
  with (sample/'page.css').open('a',encoding='utf8') as css:
   css.write('.sample{font:12px/1.3 monospace;text-align:center;background:#eee;color:#111;padding:6px}')
 (sample/'fixture.js').write_text(fake,'utf8')
 store=(sample/'store.js').read_text('utf8')
 (sample/'store.js').write_text(store.replace('export const safe=url=>',"""export const safe=url=>String(url).startsWith(location.origin+'/')||"""),'utf8')
 for j,name in enumerate(['photo','photo2']):
  (sample/(name+'.svg')).write_text(f"""<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="700"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#15213C"/><stop offset="1" stop-color="{'#fc8b51' if j else '#c3bac4'}"/></linearGradient></defs><path fill="url(#a)" d="M0 0H1100V700H0Z"/><circle cx="{370+310*j}" cy="390" r="84" fill="#ffedbf"/><path fill="#252833" d="M0 460L500 422 1100 539V700H0Z"/><path fill="#181922" d="M0 540L800 462 1100 504V700H0Z"/><path stroke="#101115" stroke-width="8" fill="none" d="M0 240Q320 320 800 218L1100 260M799 170V700M750 208H850"/></svg>""")
 for j,name in enumerate(['one','two','three']):
  dest=sample/(name+'.wav')
  if dest.exists():continue
  rate=12000
  with wave.open(str(dest),'wb') as out:
   out.setparams((1,2,rate,0,'NONE',''))
   for midi in ([57,60,64,67,65,64,60,55],[57,60,64,69,67,64,62,55],[52,55,59,62,60,59,55,50])[j]*5:
    freq=2*math.pi*440*2**((midi-69)/12)
    buf=bytearray()
    for n in range(rate//2):
     t=n/rate
     env=min(t*34,1,(.5-t)*12)*math.exp(-5*t)
     x=math.sin(freq*t)+.32*math.sin(freq*t*1.5)+.16*math.sin(freq*t*2.01)
     if j:x+=.57*math.sin(freq*t*.5)
     buf.extend(struct.pack('<h',int(x*5600*env)))
    out.writeframes(buf)
class Review(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def list_directory(self):self.send_error(404)
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Content-Type-Options','nosniff')
  super().end_headers()
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.wav':'audio/wav'}
if __name__=='__main__':
 if not (real/'main.js').exists():subprocess.run(['node','scripts/build-edition.mjs'],cwd=root,check=True)
 if 'RELEASE = false' not in (real/'config.js').read_text('utf8'):raise SystemExit('Build preview mode before launching.')
 build_demo()
 servers=[]
 for port,d in [(4173,real),(4174,sample)]:
  server=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Review,directory=str(d)))
  servers.append(server)
  threading.Thread(target=server.serve_forever,daemon=True).start()
 print('Archive preview http://127.0.0.1:4173/  |  Sample http://127.0.0.1:4174/',flush=True)
 if '--open' in sys.argv:webbrowser.open('http://127.0.0.1:4173/')
 threading.Event().wait()
