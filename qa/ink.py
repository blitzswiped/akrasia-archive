from before import *
from playwright.sync_api import expect
import time
proof=root/'local-proof'
url=(proof/'Akrasia-Ink.html').as_uri()
def check(b,w,h):
 phone=w<=680
 p=b.new_page(viewport={'width':w,'height':h},is_mobile=phone,has_touch=phone)
 p.set_default_timeout(4800)
 failures=[]
 p.on('pageerror',lambda e:failures.append(str(e)[:240]))
 p.on('console',lambda m:print(m.type,m.text[:200].encode('ascii','replace')) if m.type=='error' else None)
 L=p.locator
 def click(sel):L(sel).first.click()
 def action(cmd):click('[data-cmd='+cmd+']')
 def snap(name):
  p.wait_for_timeout(500)
  assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),(name,w,'overflow')
  p.screenshot(path=str(proof/('album-'+str(w)+'-'+name+'.jpg')),type='jpeg',quality=89)
  if failures:raise ValueError(failures)
 p.goto(url)
 print(w,'opened',p.title(),failures,flush=True)
 p.wait_for_timeout(1850);snap('home')
 expect(L('.printed')).to_have_count(4)
 click('.point1');action('listen')
 p.wait_for_timeout(1280)
 snap('player')
 print(w,'playing',p.evaluate("()=>{const a=document.querySelector('audio');return [a.currentTime,a.duration,a.paused,a.error?.code]}"),flush=True)
 before=L('#audio').evaluate('a=>a.currentTime')
 assert before>0 and L('audio').count()==1
 canvas=L('#paper canvas').element_handle()
 action('takes');snap('takes')
 click('[data-cmd=revision][data-key="7"]')
 p.wait_for_timeout(470)
 print('v7',p.evaluate("()=>{const a=document.querySelector('audio');return [a.currentTime,a.duration,a.paused,a.error?.code]}"),flush=True)
 assert L('#audio').evaluate('a=>!a.paused && !a.error && a.currentTime')>before
 assert canvas.evaluate('c=>c.isConnected')
 action('min')
 p.wait_for_timeout(310)
 click('nav [href="#songs"]');p.wait_for_timeout(985);snap('songs')
 click('[data-cmd=collection][data-key=index]');snap('index')
 click('[data-cmd=collection][data-key=calendar]');snap('month')
 L('#search').fill('unlock v7');snap('find')
 action('menu');snap('map')
 click('.routes [href="#era"]');p.wait_for_timeout(850);snap('era')
 click('#dock .now')
 action('edit');snap('edit')
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for w,h in [(1440,900),(390,844)]:
   check(b,w,h)
  b.close()
