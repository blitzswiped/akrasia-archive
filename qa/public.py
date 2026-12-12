from before import *
url=server(root/'dist')
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(viewport={'width':1366,'height':860})
 p.on('pageerror',lambda e:print(str(e)[:160]))
 p.on('response',lambda r:print('http',r.status,r.url.split('?')[0][:105]) if r.status>=400 else None)
 p.on('requestfailed',lambda r:print('failed',r.failure,r.url.split('?')[0][:80]) if r.resource_type in ('script','fetch') else None)
 p.goto(url,timeout=30000)
 try:p.wait_for_selector('.cover,.blank',timeout=22000)
 except:pass
 print('home',p.locator('main').inner_text()[:95].encode('ascii','replace'))
 if p.locator('.cover').count():
  print('public totals',p.evaluate("""async()=>{let {S}=await import('./store.js');return [S.rows.length,S.eras.length,S.songs.length,S.errors,[...new Set(S.rows.map(x=>x.type))]]}"""))
  shot(p,'public-home')
  p.locator('.foreword .primary').click(timeout=2500)
  p.wait_for_timeout(3000)
  print('media',p.evaluate("()=>{const v=document.querySelector('video');return [v.paused,v.currentTime,v.error?.code]}"))
 b.close()
