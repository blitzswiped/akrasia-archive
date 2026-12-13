"""Assemble a private, self-contained visual review from the QA screenshots."""
from pathlib import Path
from base64 import b64encode
from html import escape
out=Path(__file__).resolve().parents[1]/'local-proof'
def shot(file,label):
 f=out/(file+'.jpg')
 data=b64encode(f.read_bytes()).decode('ascii')
 return f'<figure><figcaption>{escape(label)}</figcaption><img loading="lazy" alt="{escape(label)}" src="data:image/jpeg;base64,{data}"></figure>'
parts=['''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;style-src 'unsafe-inline'">
<title>akrasia / preview review</title>
<style>
body{margin:5vw;background:#090909;color:#eee;font:17px/1.5 Arial,sans-serif}
h1,h2{letter-spacing:-.065em;line-height:1;font-weight:550;margin:40px 0 20px}
h1{font-size:clamp(48px,7vw,108px)}h2{font-size:clamp(28px,4vw,60px)}
p{max-width:68ch;color:#ccc}section{display:grid;gap:2vw;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
figure{margin:0}figcaption,small{font:13px/1.5 monospace;color:#ccc}img{margin-top:10px;display:block;width:100%;border:1px solid #333}
.phones{grid-template-columns:repeat(4,minmax(0,1fr))}summary{cursor:pointer;font-size:23px;padding:18px 0;border-top:1px solid #555}
@media(max-width:690px){section{grid-template-columns:1fr;gap:20px}.phones{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
<small>akrasia / archive &nbsp; · &nbsp; 13 december 2026 &nbsp; · &nbsp; direction/ink</small>
<h1>from ink to the original</h1><p>Each cover begins as a watercolor print. Hover or focus to see its color. When the recording starts, the full image appears at its original proportions. The choice of Original or Ink stays with this browser.</p><section>''']
parts.extend([shot('tint-1366-paused','Before play · UCLA'),shot('tint-1366-playing','Playing · UCLA'),shot('tint-1366-rest','Entrance · at rest'),shot('tint-1366-hover','Entrance · focused artwork')])
parts.append('</section><h2>before and after</h2><p>The entrance and player above use real backup artwork. Archive and studio comparisons below use test records. The names and dates are illustrative. Open each section to compare layouts.</p>')
for label,old,new in [('Songs','songs','songs'),('Recording','song','item-two'),('Eras','eras','eras'),('Live','live','live'),('Timeline','timeline','timeline'),('Studio','admin','studio'),('BandLab import','import','import')]:
 parts.append(f'<details><summary>{label}</summary><section>'+shot('before-'+old,'Previous archive')+shot('connected-1366-'+new,'Ink preview')+'</section></details>')
parts.append('<h2>on the phone</h2><section class="phones">')
for key,label in [('playing','Now Playing'),('era-era','Exhibition'),('item-note','Reader'),('gallery','Photos'),('studio','Studio'),('editor','Note editor'),('banner','Banner positioning'),('import','Import')]:
 parts.append(shot('connected-390-'+key,label))
parts.append('''</section><h2>release checks</h2>
<p>The public catalog showed 190 song groups and 1,139 recordings. UCLA v18 played from the connected preview. The isolated backup held 186 projects with 1,139 recordings. The two inventories use different grouping rules. Equal totals cannot establish that every revision matches.</p>
<p>Single-player continuity, versions, search, focus, artwork, responsive layouts, roles, draft edits, uploads, import and older schemas were exercised in Chromium. Administrative tests used a separate fixture with network writes blocked. A signed-in staging test, hosted deployment, physical phones and independent browser engines remain open.</p>
<p>No production release, archive writes or storage migration.</p></html>''')
(out/'Ink-Review.html').write_text(''.join(parts),'utf8')
print('Ink-Review.html',sum(x.count('<figure>') for x in parts),'views')
