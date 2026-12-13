"""Interaction tests for the second creative checkpoint."""
from ink import *
def explore(browser,w,h,source=url):
 p=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<681,has_touch=w<681)
 p.set_default_timeout(5600)
 issues=[]
 p.on('pageerror',lambda e:issues.append(str(e)))
 p.on('console',lambda m:issues.append(m.text[:150]) if m.type=='error' else None)
 L=p.locator
 def click(s):L(s).first.click()
 def timecode():return L('audio').evaluate('a=>a.currentTime')
 def advanced(t):
  for _ in range(24):
   if timecode()>t and L('audio').evaluate('a=>!a.paused&&!a.error'):return
   p.wait_for_timeout(150)
  raise AssertionError((t,L('audio').evaluate("a=>[a.currentTime,a.paused,a.readyState,a.error?.message]"),issues))
 def scene(name):expect(L('body')).to_have_attribute('data-scene',name)
 def check():
  assert not issues,issues
  assert L('audio').count()==1
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 p.goto(source)
 expect(L('.printed')).to_have_count(4)
 expect(L('.month')).to_have_count(9)
 p.keyboard.press('ArrowRight');expect(L('.point0')).to_be_focused()
 expect(L('.litPrint')).to_have_count(1)
 if w>680:
  L('.point1').hover();expect(L('.print1')).to_have_class(re.compile('litPrint'))
  L('[data-key="2026-05"]').hover();expect(L('#measure')).to_contain_text('236 recordings')
 click('[data-key="2026-05"]');scene('songs')
 expect(L('.resultSummary')).to_contain_text('236 recordings')
 expect(L('.monthIndex h2')).to_have_text('may 2026');check()
 if w>680:click('.row .count')
 else:
  click('.row [data-cmd=more]');click('#dialog [data-cmd=monthVersions]')
 assert all('may' in text for text in L('.takes button').all_text_contents())
 p.keyboard.press('Escape')
 L('#search').fill('unlock v7');expect(L('.row')).to_have_count(1)
 L('#search').press('Enter');scene('playing')
 expect(L('.revSelect')).to_contain_text('v7')
 click('.controls .start');p.wait_for_timeout(500)
 advanced(0)
 click('[data-cmd=min]');scene('songs')
 click('[data-cmd=clear]');expect(L('.compare')).to_be_visible()
 click('.choice');scene('songs')
 p.wait_for_timeout(480)
 expect(L('#dock .now .micro')).to_contain_text('v1')
 advanced(0)
 p.wait_for_timeout(240)
 t=timecode()
 click('.choice:last-child');scene('songs');p.wait_for_timeout(390)
 expect(L('#dock .now .micro')).to_contain_text('v34')
 advanced(t)
 click('[data-cmd=pairNext]');expect(L('.compare h2')).to_have_text('unlock')
 click('.choice');p.wait_for_timeout(400)
 expect(L('#dock .now strong')).to_have_text('unlock')
 click('[data-key=index]');check()
 expect(L('.resultSummary')).to_contain_text('186 songs / 1,139 recordings')
 click('[data-cmd=letter][data-key=U]')
 assert all(t.lower().startswith('u') for t in L('.rowTitle strong').all_text_contents())
 click('[data-cmd=letter][data-key=""]')
 while L('[data-cmd=load]').count():click('[data-cmd=load]')
 expect(L('.row')).to_have_count(186)
 L('.rowTitle').nth(92).click();scene('playing')
 click('[data-cmd=min]');scene('songs');assert p.evaluate('scrollY')>0
 p.keyboard.press('/');expect(L('#search')).to_be_focused()
 L('#search').fill('v999');expect(L('.empty')).to_be_visible()
 click('[data-cmd=clear]');expect(L('.shelf').first).to_contain_text('recently played')
 click('.brand');click('.routes a[href="#home"]')
 scene('home');check()
 expect(L('.printed')).to_have_count(4)
 click('[data-cmd=stop]');expect(L('#dock')).to_be_hidden()
 print(w,'discovery, calendar, v7, A/B time, full index, return, history, clean console passed',flush=True)
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for w,h in [(1440,900),(390,844)]:explore(b,w,h)
  b.close()
