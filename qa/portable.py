from before import *
from playwright.sync_api import expect
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:180]))
 p.on('console',lambda msg:print(msg.text[:160].encode('ascii','replace')) if msg.type=='error' else None)
 p.route('https://**/*',lambda r:r.abort())
 p.goto((root/'local-proof'/'Archive-Sample.html').as_uri())
 print(p.locator('body').inner_text()[:180].encode('ascii','replace'),errors)
 p.locator('.foreword .primary').click(timeout=3000)
 p.wait_for_timeout(650)
 assert p.locator('video').evaluate('v=>!v.paused&&v.currentTime>0')
 p.get_by_text('try studio').click(timeout=2000)
 expect(p.locator('#shelf')).to_be_visible()
 p.locator('[data-do=newEntry]').click()
 p.locator('[data-do=create][data-id=text]').click()
 p.fill('input[name=title]','Portable proof')
 p.fill('[name=text_content]','Written offline')
 p.locator('.commit .primary').click()
 expect(p.locator('.prose')).to_have_text('Written offline')
 p.goto((root/'local-proof'/'Design-Review.html').as_uri())
 assert p.locator('figure').count()>=38
 assert not errors,errors
 print('Standalone sample, offline audio and editor, comparison report OK')
 b.close()
