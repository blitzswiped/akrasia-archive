"""Offline audit. Original JS, local demo rows, no Supabase requests."""
import pathlib,sys,os,re,threading,http.server,functools,json,subprocess
root=pathlib.Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root.parent/'.playwright-deps'),str(root.parent/'.deploy-runtime/qa-libs')]
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(root.parent/'.deploy-runtime/qa-browsers'))
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def server(directory):
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(directory)))
 threading.Thread(target=s.serve_forever,daemon=True).start()
 return 'http://127.0.0.1:'+str(s.server_port)
def shot(page,name):
 page.wait_for_timeout(450)
 page.screenshot(path=str(root/'local-proof'/(name+'.jpg')),type='jpeg',quality=77,animations='disabled')
if __name__=='__main__':
 d=root/'local-proof';d.mkdir(exist_ok=True)
 url=server(root)
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  p=b.new_page(viewport={'width':1280,'height':810})
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  p.add_init_script("localStorage.setItem('akrasia_cinematic_intro_seen_v3','1')")
  p.on('pageerror',lambda e:print(str(e)[:150]))
  p.goto(url)
  p.evaluate("""() => {for (let [i,type] of ['audio','audio','text','image','video'].entries()) createRowFromRecord({id:'fixture-'+i,type,title:['day one','day one','session notes','back cover','rehearsal'][i],version:'v'+(i+1),batch:'studio',asset_date:'2026-05-12',text_content:'A first draft.',file_url:'',credits:[]},true);updateCounts()}""")
  for name,cmd in [('home','void 0'),('songs',"openWorldsHub('worlds')"),('song',"openSongWorld(worldGroups().find(x=>x.audio.length).key)"),('eras',"openWorldsHub('eras')"),('history',"openWorldsHub('history')"),('settings','openSettings()'),('timeline','returnToArchive();toggleTimelineView()'),('live','returnToArchive();openLiveRoom()'),('organize','returnToArchive();isAdmin=true;syncAdminControls();document.body.classList.add("is-admin");toggleArchiveOrganizeMode(true)'),('admin','togglePanel(true)'),('import','showBandlabImportPanel()')]:
   try:
    p.evaluate(cmd);shot(p,'before-'+name);print(name,p.locator('body').inner_text()[:72].encode('ascii','ignore'))
   except Exception as e:print(name,str(e)[:110])
  p.set_viewport_size({'width':375,'height':812});shot(p,'before-mobile')
  b.close()
