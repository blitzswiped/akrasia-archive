"""Exercise the isolated direction study. All edits use a throwaway browser context."""
from ink import *
def test(b,w,h,target=url):
 phone=w<=680
 p=b.new_page(viewport={'width':w,'height':h},is_mobile=phone,has_touch=phone,reduced_motion='reduce')
 p.set_default_timeout(4800)
 errors=[]
 p.on('pageerror',lambda err: errors.append(str(err)[:120]))
 p.on('console',lambda m: errors.append(m.text[:120]) if m.type=='error' else None)
 L=p.locator
 def click(sel): L(sel).first.click()
 def act(cmd):click('[data-cmd='+cmd+']')
 def check(scene):
  expect(L('body')).to_have_attribute('data-scene',scene)
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(scene,w,'overflow')
  assert L('audio').count()==1
  assert not errors,errors
 def audio():
  return L('audio').evaluate("a=>({t:a.currentTime,paused:a.paused,error:a.error?.code,src:a.currentSrc})")
 def live():
  expect(L('audio')).to_have_js_property('paused',False)
  p.wait_for_timeout(230)
  assert audio()['t']>0 and not audio().get('error')
 def safe(selector):
  loc=L(selector).first
  assert loc.is_visible(),selector
  box=loc.bounding_box()
  assert box['x']>=-1 and box['x']+box['width']<=w+1,(selector,box)
  return round(box['y']+box['height'])
 p.goto(target)
 check('home')
 expect(L('.printed')).to_have_count(4)
 assert p.evaluate('document.getAnimations().length')==0
 bottom=[safe('.months')]
 click('.point1');act('listen');check('playing');live()
 expect(L('#paper canvas')).to_have_count(1)
 canvas=L('#paper canvas').element_handle()
 bottom.append(safe('.secondary'))
 act('listen');expect(L('audio')).to_have_js_property('paused',True)
 L('.scrub').press('Home')
 L('.scrub').press('ArrowRight')
 assert audio()['t']>0
 L('.scrub').evaluate("s=>{s.value=250;s.dispatchEvent(new Event('input',{bubbles:true}))}")
 time0=audio()['t'];assert time0>34
 act('takes');click('[data-cmd=revision][data-key="7"]')
 expect(L('.revSelect')).to_contain_text('v7')
 p.wait_for_timeout(320)
 assert audio()['paused'] and abs(audio()['t']-time0)<.15,(w,audio())
 assert canvas.evaluate('e=>e.isConnected')
 act('listen');live()
 act('min');check('home')
 assert L('#dock').is_visible()
 bottom.append(safe('.months')-round(L('#dock').bounding_box()['y']))
 assert bottom[0]<=h+1 and bottom[1]<=h+1 and bottom[2]<=0,(w,bottom)
 click('nav a[href="#songs"]');check('songs')
 assert audio()['t']>time0 and not audio()['paused']
 L('#search').fill('nothing-here-abcxyz');expect(L('#result')).to_contain_text('No recordings')
 act('clear');click('[data-key=index]');click('.refine summary');click('[data-cmd=filter][data-key=early]');expect(L('.row')).to_have_count(2)
 L('#order').select_option('name')
 act('search');L('#search').fill('unlock v7')
 expect(L('#result')).to_contain_text('unlock')
 expect(L('.row')).to_have_count(1)
 expect(L('.rowTitle')).to_contain_text('v7')
 act('menu');click('.routes a[href="#era"]');check('era')
 assert audio()['t']>time0 and not audio()['paused']
 click('#dock .now');check('playing')
 act('next')
 expect(L('.controls h1')).to_have_text(re.compile('ucla',re.I))
 act('edit')
 assert L('[name=title]').input_value().lower()=='ucla'
 safe('.saveBar .save')
 act('close')
 act('prev');expect(L('.controls h1')).to_have_text('unlock')
 act('edit')
 L('[name=title]').fill('  ');click('.saveBar .save');expect(L('#error')).to_contain_text('Check')
 L('[name=title]').fill('draft <test>')
 L('[name=credits]').fill('test performer')
 L('[name=context]').fill('notes preview')
 click('#editor summary')
 L('[name=lyrics]').fill('[00:09] line one\n[00:18] second line')
 click('.saveBar .save')
 expect(L('.controls h1')).to_have_text('draft <test>')
 act('details');expect(L('#dialog')).to_contain_text('test performer')
 p.keyboard.press('Escape')
 act('notes');expect(L('#dialog')).to_contain_text('notes preview');act('close')
 act('lyrics');click('[data-cue="18"]');assert audio()['t']>=17.99;act('close')
 act('edit');act('discard');act('reset');expect(L('.controls h1')).to_have_text('unlock')
 act('art');expect(L('#dialog img')).to_have_count(1);act('close')
 act('queue');expect(L('.queueRow')).to_have_count(6);act('raise');act('drop');expect(L('.queueRow')).to_have_count(5);act('close')
 act('min');check('era')
 act('stop')
 assert not L('#dock').is_visible()
 act('first');check('playing');live()
 expect(L('.controls h1')).to_have_text(re.compile('a train let me down',re.I))
 expect(L('.revSelect')).to_contain_text('v1 ')
 act('min');check('era');act('stop')
 assert audio()['paused']
 print(w,h,'ok, home/player lower edges and calendar overlap relative to dock',bottom,flush=True)
 p.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for size in [(320,568),(375,812),(414,896),(768,1024),(1024,768),(1920,1080)]:
   test(b,*size)
  for w,h in [(568,320),(844,390)]:
   p=b.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
   p.goto(url)
   for scene in ('home','playing'):
    expect(p.locator('body')).to_have_attribute('data-scene',scene)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1')
    if scene=='home':p.locator('.point1').tap()
   p.close()
   print('landscape',w,h,'ok')
  b.close()
