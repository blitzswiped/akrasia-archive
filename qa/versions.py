"""Exercise duplicate and unnumbered takes without changing any source labels."""
from ink import *
url=server(root/'.preview-build'/'ink')
fake=(root/'qa'/'fake.js').read_text('utf8').replace("item('broken'", """item('extra','come back','audio','2024-05-01',{version:'',project_key:'c'}),
 item('another','come back','audio','2024-06-01',{version:'v1',project_key:'c'}),
 item('broken'""")
def intercept(r):
 u=r.request.url
 if u.startswith(url):return r.continue_()
 if u.startswith('https://cdn.jsdelivr.net/'):return r.fulfill(body=fake,content_type='application/javascript')
 if u.startswith('https://fixture.test/'):return r.fulfill(path=str(root/'.preview-build'/'ink-sample'/'one.wav'),content_type='audio/wav')
 return r.abort()
with sync_playwright() as pw:
 b=pw.chromium.launch()
 for width in (390,1280):
  p=b.new_page(viewport={'width':width,'height':844},reduced_motion='reduce')
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('**/*',intercept)
  p.goto(url+'/#songs')
  L=p.locator
  L('#search').fill('come back')
  L('.rowTitle').click()
  expect(L('.revSelect')).to_contain_text('v2')
  expect(L('.revSelect')).to_contain_text('4 takes')
  L('.revSelect').click()
  assert L('.takes button span:first-child').all_text_contents()==['v2','v1','v1','take']
  for i,name in [(3,'extra'),(2,'another'),(1,'one')]:
   if i!=3:L('.revSelect').click()
   L('.takes button').nth(i).click()
   expect(L('video')).to_have_attribute('src','https://fixture.test/'+name)
  L('[data-cmd=min]').click()
  L('#search').fill('come back v1')
  expect(L('.row')).to_have_count(1)
  L('#search').fill('come back v3')
  expect(L('.row')).to_have_count(0)
  assert not errors,errors
  print(width,'source version labels and unique selection passed',flush=True)
  p.close()
 b.close()
