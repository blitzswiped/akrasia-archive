from before import *
import time
url=server(root/'.preview-build'/'listening-sample')
with sync_playwright() as pw:
 for channel in ['msedge','chrome','chromium']:
  try:b=pw.chromium.launch(channel=channel if channel!='chromium' else None)
  except Exception as e:
   print(channel,'launch failed',str(e).splitlines()[0][:128],flush=True)
   continue
  p=b.new_page(viewport={'width':414,'height':896},has_touch=True)
  p.set_default_timeout(5500)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url+'/')
  p.locator('.foreword .primary').click()
  p.wait_for_timeout(900)
  assert p.locator('video').evaluate("v=>!v.paused&&v.currentTime>0"),errors
  p.locator('#deck [data-do=toggle]').click()
  assert p.locator('video').evaluate('v=>v.paused')
  p.goto(url+'/?staff#studio')
  p.wait_for_selector('#shelf')
  for width,height in [(320,568),(375,812),(414,896),(768,1024),(820,1180),(1024,768),(1440,900)]:
   p.set_viewport_size(dict(width=width,height=height))
   for name in ['home','songs','timeline','studio','live','era/era','item/photo','item/note','studio/shows']:
    p.evaluate('x=>location.hash=x',name)
    p.wait_for_timeout(65)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(channel,width,name)
    assert not errors,errors
   if width==414:shot(p,'layout-'+channel)
  print(channel,'OK',flush=True)
  b.close()
