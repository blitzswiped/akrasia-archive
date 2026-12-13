"""Check the standalone sample served by scripts/run-ink.py, including real test audio."""
from ink import *
with sync_playwright() as pw:
 b=pw.chromium.launch()
 errors=[]
 for w,h in [(320,568),(390,844),(768,1024),(1280,720)]:
  p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(5200)
  p.goto('http://127.0.0.1:4192/?staff#studio')
  p.locator('.workspace').wait_for()
  p.locator('.brand').click()
  p.locator('.routes a[href="#home"]').click()
  p.locator('.point0').click()
  p.locator('.controls .start').click()
  expect(p.locator("video")).to_have_js_property("paused",False)
  for key in ['playing','eras','era/era','notes','gallery','item/photo','item/two','timeline','live','studio','studio/import','studio/shows','studio/eras','studio/settings','studio/review']:
   p.evaluate('(key)=>location.hash=key',key)
   p.wait_for_timeout(130)
   bad=p.evaluate('document.documentElement.scrollWidth>innerWidth+1')
   if bad:errors.append((key,w,p.evaluate('document.documentElement.scrollWidth')))
   assert p.locator('video').evaluate('x=>!x.paused')
  print(w,'checked',flush=True)
  p.close()
 b.close()
 assert not errors,errors
