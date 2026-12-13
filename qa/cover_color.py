"""Check actual artwork color, playback and the updating section name."""
from ink import *
from PIL import Image
from io import BytesIO

def verify(b,w,h,source=url):
 phone=w<680
 p=b.new_page(viewport={'width':w,'height':h},is_mobile=phone,has_touch=phone)
 problems=[]
 p.on('pageerror', lambda e:problems.append(str(e)))
 p.set_default_timeout(5000)
 L=p.locator
 def click(s):L(s).first.click()
 def title(name):
  expect(L('.brand')).to_have_text('akrasia / '+name)
  expect(L('.brand svg')).to_have_count(1)
  assert brand.evaluate('n=>n.isConnected')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 def snapshot(label):
  p.wait_for_timeout(800)
  raw=p.screenshot(path=proof/f'tint-{w}-{label}.jpg',type='jpeg',quality=92)
  pix=Image.open(BytesIO(raw)).convert('RGB')
  return sum(max(c)-min(c)>19 for c in (pix.get_flattened_data() if hasattr(pix,'get_flattened_data') else pix.getdata()))
 p.goto(source)
 expect(L('.printed')).to_have_count(4)
 brand=L('.brand').element_handle()
 title('archive')
 p.mouse.move(2,2)
 off=snapshot('rest')
 if phone:
  L('.point0').focus()
 else:
  p.mouse.move(w*.14,h*.61)
 expect(L('.print0')).to_have_class(re.compile('litPrint'))
 on=snapshot('hover')
 assert on>off+150,(w,on,off)
 assert L('audio').evaluate('a=>a.paused&&!a.currentSrc')
 click('.point0');title('music')
 p.mouse.move(2,2)
 p.wait_for_timeout(1000)
 paused=snapshot('paused')
 click('.controls .start')
 playing=snapshot('playing')
 assert playing>paused+200,(w,playing,paused)
 assert L('audio').evaluate('a=>!a.paused && a.currentTime>0')
 click('[data-cmd=min]');title('archive')
 expect(L('.print0')).to_have_class(re.compile('inPlay'))
 expect(L('.now .cover')).to_have_class(re.compile('inPlay'))
 click('nav a[href="#era"]');title('eras')
 click('.brand');expect(L('#dialogTitle')).to_have_text('akrasia / eras')
 click('.routes a[href="#songs"]');title('songs')
 L('#search').fill('UCLA');expect(L('.row .cover.inPlay')).to_have_count(1)
 click('#dock .start');expect(L('.row .cover.inPlay')).to_have_count(0)
 click('.brand');click('.routes a[href="#home"]');title('archive')
 click('[data-cmd=stop]')
 assert L('audio').count()==1 and not problems,problems
 print(w,'passed. Chromatic pixels at rest, hover/focus, paused and playing',off,on,paused,playing,flush=True)
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  for size in [(1366,840),(390,844)]:verify(browser,*size)
  browser.close()
