"""Verify cover transitions with real local recordings in a disposable browser."""
from ink import *
from PIL import Image
from io import BytesIO

def verify(browser,w,h):
 p=browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce' if w<360 else 'no-preference')
 p.set_default_timeout(6000)
 problems=[]
 p.on('pageerror',lambda err:problems.append(str(err)))
 L=p.locator
 def click(sel):L(sel).first.click()
 def view(mode):
  expect(L('.artSwitch button[aria-pressed=true]')).to_have_text(mode)
 p.goto(url)
 click('.point0')
 view('ink')
 click('.controls .start')
 view('original')
 p.wait_for_timeout(1200)
 assert L('.sleeve img').evaluate("""img=>img.naturalWidth>0 && getComputedStyle(img).objectFit==='contain' && getComputedStyle(img).filter==='none' && getComputedStyle(img.closest('.sleeve')).opacity==='1'""")
 assert p.evaluate("""()=>{const bounds=s=>document.querySelector(s).getBoundingClientRect(),a=bounds('.sleeve'),b=bounds('.controls'),c=bounds('.artSwitch');return (a.bottom<=b.y+1||a.right<=b.x+1)&&a.y>=c.bottom-2&&b.bottom<=innerHeight+1}"""),(w,[L(s).bounding_box() for s in ['.sleeve','.controls','.artSwitch']])
 img=Image.open(BytesIO(p.screenshot()))
 img.thumbnail((850,560))
 img.convert('RGB').save(proof/f'cover-{w}.jpg',quality=92)
 a=L('#audio')
 t=a.evaluate('a=>a.currentTime')
 assert t>0
 click(".artSwitch [data-key=ink]")
 view('ink')
 assert a.evaluate('a=>!a.paused && a.currentTime>=0') and a.evaluate('a=>a.currentTime')>=t
 click('.controls .start')
 click('.controls .start')
 view('ink')
 click(".artSwitch [data-key=original]")
 click('.controls .start')
 view('original')
 click('[data-cmd=min]')
 click('#dock .now')
 view('original')
 p.reload()
 p.goto(url+'#home')
 click('.point0')
 view('original')
 assert a.evaluate('a=>a.paused')
 assert not problems,problems
 p.close()
 print(w,h,'original/ink ok',flush=True)
if __name__=='__main__':
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for pair in [(1366,768),(390,844),(320,568),(844,390),(768,1024),(568,320)]:verify(browser,*pair)
  browser.close()
