"""Create a standalone sample and paired visual evidence. Only fabricated content."""
import base64,html,json,runpy,re,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
tools=runpy.run_path(str(root/'scripts'/'run-preview.py'))
tools['build_demo']()
sample=tools['sample']
proof=root/'local-proof'
def data(path,mime):return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
def code(s):return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
def build():
 page=(sample/'index.html').read_text('utf8')
 page=page.replace('href="/?staff#studio"','href="?staff#studio"').replace('href="/"','href="?visitor#home"')
 page=page.replace("script-src 'self' ","script-src 'unsafe-inline' data: ").replace("media-src 'self' blob:","media-src blob:").replace("connect-src 'self'","connect-src data:").replace("default-src 'self'","default-src 'none'; font-src data:")
 page=re.sub(r'<link [^>]*>','',page)
 css='\n'.join((sample/f).read_text('utf8') for f in ['page.css','studio.css'])
 css=css.replace('url(type.woff2)','url('+data(sample/'type.woff2','font/woff2')+')')
 files={p.name:data(p,'audio/wav' if p.suffix=='.wav' else 'image/svg+xml') for p in sample.iterdir() if p.suffix in ('.wav','.svg')}
 script=(sample/'fixture.js').read_text('utf8').replace("location.origin+'/'+(id.startsWith('photo')?id+'.svg':['one','two'].includes(id)?id+'.wav':'three.wav')","urls[id.startsWith('photo')?id+'.svg':['one','two'].includes(id)?id+'.wav':'three.wav']")
 script="const urls={};for(const [key,v] of Object.entries("+json.dumps(files)+")){const [head,blob]=v.split(',');urls[key]=URL.createObjectURL(new Blob([Uint8Array.from(atob(blob),x=>x.charCodeAt(0))],{type:head.slice(5,-7)}))}\n"+script
 imports={}
 for p in sample.glob('*.js'):
  if p.name=='fixture.js':continue
  source=p.read_text('utf8').replace('src="mark.svg"','src="'+files['mark.svg']+'"')
  source=source.replace("fetch('covers.json')","fetch('data:application/json,%7B%22projects%22%3A%5B%5D%7D')")
  source=re.sub(r"'\./([a-z]+\.js)'",r"'sample-\1'",source)
  imports['sample-'+p.name]=code(source)
 page=page.replace('<script defer src="fixture.js"></script>',f'<style>{css}</style><script>{script}</script><script type="importmap">'+json.dumps({'imports':imports})+'</script>')
 page=page.replace('<script type="module" src="main.js"></script>',"""<script type="module">import 'sample-main.js'</script>""")
 (proof/'Archive-Sample.html').write_text(page,'utf8')
def review():
 sections=[('home','home','home'),('songs','songs','songs'),('recording','song','item-two'),('eras','eras','eras'),('timeline','timeline','timeline'),('live','live','live'),('studio','organize','studio'),('BandLab','import','import')]
 page="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>akrasia / archive · design review</title><style>body{background:#f7f6f1;color:#191919;font:18px/1.45 system-ui;margin:4%;max-width:1660px}h1{font-size:clamp(42px,6vw,100px);letter-spacing:-.065em;line-height:1}h2{border-top:1px solid;padding-top:20px;letter-spacing:-.04em;font-size:32px;margin:56px 0 8px}section{display:grid;grid-template-columns:1fr 1fr;gap:26px}figure{margin:0}img{width:100%;display:block}figcaption,nav{font:14px/1.5 monospace;margin:12px 0}nav a{margin-right:20px}a{color:#ad300c}.phone{grid-template-columns:repeat(auto-fill,minmax(235px,1fr))}@media(max-width:740px){section{grid-template-columns:1fr}}</style>
 <h1>akrasia / archive</h1><p>Interface studies · December 2026</p><p>These are isolated browser captures with test data. The original interface and the new edition use different sample entries. Select a capture to see it at full size.</p>"""
 page+='<nav>'+''.join(f'<a href="${a}">{a}</a>' for a,b,c in sections)+'<a href="#mobile">mobile</a></nav>'
 def fig(name,label):
  file=proof/(name+'.jpg')
  if not file.exists():return ''
  return f'<figure><figcaption>{html.escape(label)}</figcaption><a href="{file.name}"><img loading="lazy" src="{data(file,"image/jpeg")}" alt="{html.escape(label)}"></a></figure>'
 for name,b,a in sections:
  page+=f'<h2 id="{name}">{name}</h2><section>'+fig('before-'+b,'before')+fig('after-'+a,'listening edition')+'</section>'
 page+='<h2>new experiences</h2><section>'+''.join(fig('after-'+name,name.replace('-',' ')) for name in ['playing','playing-lyrics','playing-queue','playing-versions','item-photo','item-note','era-era','banner'])+'</section>'
 page+='<h2 id="mobile">phone · 390 × 844</h2><section class="phone">'+''.join(fig(f.stem,f.stem[6:].replace('-',' ')) for f in sorted(proof.glob('phone-*.jpg')))+'</section>'
 (proof/'Design-Review.html').write_text(page,'utf8')
build()
review()
