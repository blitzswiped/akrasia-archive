from before import *
import wave,io,math,struct,hashlib
from PIL import Image,ImageDraw
from playwright.sync_api import expect

url=server(root/'.preview-build'/'ink')
buff=io.BytesIO()
with wave.open(buff,'wb') as f:
 f.setparams((1,2,8000,0,'NONE',''))
 f.writeframes(b''.join(struct.pack('<h',int(1200*math.sin(i*.15))) for i in range(8000))*90)
audio=buff.getvalue()
im=Image.new('RGB',(1024,700),'#c49c6c')
draw=ImageDraw.Draw(im)
for i in range(700):draw.line((0,i,1024,i),fill=(86+i//5,102+i//10,133-i//11))
draw.ellipse((290,270,470,450),fill='#feeba8')
draw.polygon([(0,500),(550,380),(1024,535),(1024,700),(0,700)],fill='#253239')
img=io.BytesIO();im.save(img,format='PNG')
def intercept(r):
 u=r.request.url
 if u.startswith(url):return r.continue_()
 if u.startswith('https://cdn.jsdelivr.net/'):return r.fulfill(body=(root/'qa/fake.js').read_text('utf8').replace("item('broken'", "item('film','archive film','video','2025-06-02'),item('broken'").replace("version:'v2'","version:'v2',cover_url:'https://fixture.test/photo'"),content_type='application/javascript')
 if u.startswith('https://fixture.test/photo'):return r.fulfill(body=img.getvalue(),content_type='image/png',headers={'Access-Control-Allow-Origin':'*'})
 if u.startswith('https://fixture.test/'):
  h=r.request.headers.get('range','');start=int(re.search(r'(\d+)-',h)[1]) if h else 0
  return r.fulfill(status=206 if h else 200,body=audio[start:],content_type='audio/wav',headers={'Accept-Ranges':'bytes','Content-Range':f'bytes {start}-{len(audio)-1}/{len(audio)}'})
 return r.abort()
errors=[]
def wait(p,js):
 for _ in range(60):
  if p.evaluate(js):return
  p.wait_for_timeout(80)
 raise Exception((js,errors,p.locator('#notice').text_content()))
def visit(p,route):
 p.evaluate('h=>location.hash=h',route)
 p.wait_for_timeout(135)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('overflow',route,p.viewport_size)
def run(b,phone=False):
 p=b.new_page(viewport={'width':390,'height':844} if phone else {'width':1366,'height':864},has_touch=phone,is_mobile=phone)
 p.set_default_timeout(6000)
 p.route('**/*',intercept)
 p.on('pageerror',lambda e:errors.append(str(e)) or print(str(e)[:115],flush=True))
 p.goto(url+'/?staff#home')
 L=p.locator
 def shotpage(name):shot(p,('connected-390-' if phone else 'connected-1366-')+name)
 def click(x):
  try:L(x).first.click()
  except Exception:
   print(x,errors,p.locator('body').inner_text()[-320:].encode('ascii','ignore'),flush=True);raise
 def save():click('#editor .commit .primary');expect(L('#modal')).not_to_be_visible()

 expect(L('.portrait')).to_be_visible();shotpage('home')
 for route in ['item/photo','item/note']:
  visit(p,route);assert not L('#dock').is_visible()
 visit(p,'home');click('.point0')
 click('.controls .start')
 wait(p,"!document.querySelector('video').paused && document.querySelector('video').currentTime>0")
 assert L('video,audio').count()==1
 v=L('video')
 for route in ['item/photo','item/note','songs','item/two','eras','era/era','timeline','live','gallery','notes','playing']:
  visit(p,route);shotpage(route.replace('/','-'))
  assert v.evaluate("v=>!v.paused&&v.currentSrc.endsWith('/two')"),route
  if route!='playing':assert L('#dock').is_visible()
  if route=='gallery':
   expect(L('.gallery img.ready')).to_have_count(2)
   assert L('.gallery img').first.bounding_box()['height']>100
  if route=='era/era':
   expect(L('.evolution .listenSide')).to_have_count(2)
  if route=='playing':
   expect(L('.sleeve img')).to_be_visible()
   expect(L('.artSwitch button[aria-pressed=true]')).to_have_text('original')
 click('.revSelect');click('[data-cmd=revision][data-key="1"]')
 wait(p,"document.querySelector('video').currentSrc.endsWith('/one')&&!document.querySelector('video').paused")
 click('.controls .start');assert v.evaluate('v=>v.paused')
 click('.controls .start');wait(p,"!document.querySelector('video').paused")
 click('.playerTop [data-cmd=edit]');expect(L('#editor')).to_be_visible()
 click('details:has([name=cover]) summary')
 L('[name=cover]').set_input_files({'name':'replacement.png','mimeType':'image/png','buffer':img.getvalue()})
 before=v.evaluate('x=>x.currentTime')
 save()
 expect(L('.record .two .art img')).to_have_class('ready')
 click('#dock .now')
 expect(L('.sleeve img')).to_have_attribute('src',re.compile('^blob:'))
 assert v.evaluate('x=>!x.paused') and v.evaluate('x=>x.currentTime')>=before
 visit(p,'item/photo');p.keyboard.press('ArrowRight');expect(L('.caption h1')).to_have_text('nightfall')
 click('[data-cmd=stop]');assert not L('#dock').is_visible()
 visit(p,'songs');L('#search').fill('abundance');expect(L('.row')).to_have_count(1)
 L('#search').fill('nightfall');expect(L('.relatedSearch a')).to_have_count(1);click('.relatedSearch a')
 expect(L('.caption h1')).to_have_text('nightfall')
 visit(p,'item/film');click('.record [data-do=play]')
 wait(p,"document.querySelector('video').currentSrc.endsWith('/film')&&!document.querySelector('video').paused")
 expect(L('#transport')).to_be_visible()
 assert L('video').count()==1
 click('[data-cmd=min]');expect(L('#transport')).not_to_be_visible()
 assert v.evaluate('v=>v.isConnected&&!v.paused')
 click('#dock .now');expect(L('#transport')).to_be_visible()
 assert v.evaluate('v=>v.isConnected&&!v.paused')
 click('[data-cmd=min]');click('[data-cmd=stop]')
 visit(p,'studio');shotpage('studio')
 click('[data-do=tags]');click('[data-do=tag]');L('[name=name]').fill('Upbeat');L('[name=aliases]').fill('Bright');save()
 visit(p,'item/two');click('[data-do=edit]');click('details:has([name=tag]) summary');L('[name=tag]').check()
 click('details:has([name=estimated_bpm]) summary');L('[name=estimated_bpm]').fill('122');save()
 expect(L('.record')).to_contain_text('122.0 bpm')
 visit(p,'studio');L('#find').fill('Bright');expect(L('.workrow')).to_have_count(1);L('#find').fill('')
 click('[data-do=newEntry]');click('[data-do=create][data-id=text]');L('[name=title]').fill('Proof');L('[name=text_content]').fill('Draft copy')
 shotpage('editor');click('[data-do=proof]');expect(L('#proof')).to_be_visible();click('#proof button');save()
 expect(L('.prose')).to_have_text('Draft copy');p.reload();expect(L('.prose')).to_have_text('Draft copy')
 click('[data-do=edit]');L('[name=text_content]').fill('Revised');save();expect(L('.prose')).to_have_text('Revised')
 visit(p,'studio/eras');click('[data-do=newEra]');L('[name=name]').fill('Paper')
 click('details:has([name=banner]) summary')
 L('[name=banner]').set_input_files({'name':'banner.png','mimeType':'image/png','buffer':img.getvalue()})
 L('[name=x]').evaluate("e=>{e.value=23;e.dispatchEvent(new Event('input',{bubbles:true}))}")
 shotpage('banner');save()
 expect(L('.banner img')).to_be_visible();assert L('.banner').evaluate("e=>e.style.getPropertyValue('--x')")=='23%'
 visit(p,'studio/shows');click('[data-do=show]');L('[name=title]').fill('Test show');click('#enqueue');save();expect(L('[data-do=rehearse]')).to_be_visible()
 click('[data-do=runShow]');save();expect(L('#talk')).to_be_visible()
 visit(p,'studio/shows');click('[data-do=endShow]');save()
 visit(p,'live');expect(L('[data-do=replay]')).to_have_count(1)
 if L('#dock').is_visible():click('[data-cmd=stop]')
 visit(p,'studio/review');click('[data-do=review]');L('[name=decision]').select_option('accept');save()
 visit(p,'item/three');expect(L('#lines')).to_contain_text('Check the recording')
 visit(p,'studio');click('[data-do=newEntry]');click('[data-do=create][data-id=image]')
 L('[name=title]').fill('Local photo');L('[name=asset]').set_input_files({'name':'frame.png','mimeType':'image/png','buffer':img.getvalue()});save()
 expect(L('.photograph img')).to_have_class('ready');assert not L('#dock').is_visible()
 visit(p,'studio');click('[data-do=newEntry]');click('[data-do=create][data-id=audio]')
 L('[name=title]').fill('Local take');L('[name=asset]').set_input_files({'name':'test.wav','mimeType':'audio/wav','buffer':audio});save()
 click('.record [data-do=play]');wait(p,"!document.querySelector('video').paused")

 visit(p,'songs');click('[data-key=discover]');click('.choice');wait(p,"document.querySelector('video').currentSrc.endsWith('/one')")
 click('.choice:last-child');wait(p,"document.querySelector('video').currentSrc.endsWith('/two')")
 click('[data-cmd=stop]')
 visit(p,'studio');L('#find').fill('Local take');click('[data-do=selectBatch]');click('[data-do=bulk]');L('[name=batch]').fill('field recordings');save()
 expect(L('.workrow small')).to_contain_text('field recordings')
 L('#find').fill('');visit(p,'studio/import');shotpage('import')
 if not phone:
  base=root/'local-proof'/'backup'
  files=base/'id';files.mkdir(exist_ok=True,parents=True)
  sha=hashlib.sha256(audio).hexdigest();(files/'a.wav').write_bytes(audio)
  rev=dict(revisionId='new-id',sha256=sha,revisionNumber=1,finalFilename='a.wav')
  (files/'manifest.json').write_text(json.dumps(dict(projectTitle='Imported song',bandLabProjectId='p',revisions=[rev,rev])))
  (base/'akrasia_r2_catalog.json').write_text(json.dumps(dict(objects=[dict(rev,projectId='p',status='uploaded',size=len(audio),mediaUrl='https://akrasia-media.angelyzyy.workers.dev/audio/bandlab/p/a.wav')])))
  L('#backup').set_input_files(str(base));expect(L('#scan')).to_contain_text('1 new')
  click('[data-do=syncBackup]');expect(L('#outcome')).to_contain_text('1 of 1 saved')
  expect(L('#scan')).to_contain_text('1 unchanged')
  visit(p,'studio');L('#find').fill('Imported song');expect(L('.workrow')).to_have_count(1)
  click('.workrow [data-do=more]');click('[data-do=remove]');save();expect(L('.workrow')).to_have_count(0)
 assert not p.evaluate('window.writes')
 visit(p,'studio/settings');click('[data-do=logout]');expect(L('.portrait')).to_be_visible()
 visit(p,'studio');expect(L('#auth')).to_be_visible()
 print('PASSED',p.viewport_size,flush=True)
 p.close()
with sync_playwright() as pw:
 b=pw.chromium.launch()
 run(b);run(b,True)
 p=b.new_page(viewport={'width':320,'height':700});p.route('**/*',intercept)
 p.on('pageerror',lambda e:errors.append(str(e)) or print(str(e)[:115],flush=True))
 for search,selector in [('?denied#studio','#auth'),('?admin=1','#auth'),('?empty','.blank'),('?offline','.blank'),('?big#songs','.catalog'),('?staff&old#era/era','.banner')]:
  p.goto(url+'/'+search);expect(p.locator(selector)).to_be_visible()
  if 'big' in search:expect(p.locator('.sectionHead .micro')).to_contain_text('1,006')
  if 'old' in search:
   p.locator('[data-do=editEra]').click();expect(p.locator('.warning')).to_be_visible();assert not p.locator('[name=banner]').count()
   p.locator('[name=name]').fill('Older schema');p.locator('#editor .primary').click();expect(p.locator('.banner h1')).to_have_text('Older schema')
 p.goto(url+'/#home')
 expect(p.locator('.portrait')).to_be_visible()
 p.locator('.point0').click()
 expect(p.locator('.playerTop [data-cmd=edit]')).to_have_count(0)
 p.locator('.brand').click()
 for dest in ['eras','notes','gallery','timeline','live','history','updates','studio']:
  expect(p.locator('.routes a[href="#'+dest+'"],.options a[href="#'+dest+'"]')).to_be_visible()
 p.locator('.routes a[href="#eras"]').click()
 expect(p.locator('.brand')).to_have_text('akrasia / eras')
 expect(p.locator('[data-do=newEra]')).to_have_count(0)
 assert not errors,errors
 print('PASSED roles, offline, empty, pagination and old schema')
 b.close()
