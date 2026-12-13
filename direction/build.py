"""Review build. The generated HTML belongs beside the existing backup, never on a public host."""
from pathlib import Path
import base64,datetime as dt,json,sys
from peaks import db,root,cache
src=Path(__file__).resolve().parent
proof=root/'local-proof'
proof.mkdir(exist_ok=True)
out=proof/'Akrasia-Ink.html'
def uri(p,mime):
 return 'data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode()
def capture(label,captured):
 try:
  time=dt.datetime.fromisoformat(captured).astimezone()
  day,when=label.split(', ',1)
  if day in ('Today','Yesterday'):date=time.date()-dt.timedelta(days=int(day=='Yesterday'))
  else:
   date=dt.datetime.strptime(day+' '+str(time.year),'%b %d %Y').date()
   if date>time.date():date=date.replace(year=date.year-1)
  return date.isoformat()
 except (ValueError,TypeError):return ''
def build(server=False):
 records=[];files={}
 envelopes=json.loads(cache.read_text()) if cache.exists() else {}
 if not db.is_dir():raise RuntimeError('The local BandLab Backup New folder is unavailable.')
 for m in sorted(db.glob('*/manifest.json')):
  if m.resolve().parent.parent!=db.resolve():continue
  p=json.loads(m.read_text('utf-8-sig'))
  versions=[]
  for r in p['revisions']:
   name=r.get('finalFilename')
   if not name:continue
   f=(m.parent/name).resolve()
   if not f.is_file() or f.parent!=m.parent.resolve() or f.suffix.lower()!='.mp3':continue
   ref=str(len(files))+'.mp3';files[ref]=f
   local=f.as_uri()
   duration,peaks=envelopes.get(r.get('sha256'),[0,[]])
   versions.append(dict(n=int(r['revisionNumber']),date=capture(r.get('revisionLabel',''),p.get('capturedAt','')),ref=('music/'+ref if server else local),duration=duration,peaks=peaks))
  if not versions:continue
  cover=m.parent/'original-cover.jpg'
  art=uri(cover,'image/jpeg') if cover.is_file() and cover.resolve().parent==m.parent.resolve() else ''
  people=[c.get('name') or c.get('username') for c in p.get('collaborators',[]) if isinstance(c,dict)]
  records.append(dict(id=m.parent.name,name=p['projectTitle'],cover=art,credits=', '.join(filter(None,people)),versions=sorted(versions,key=lambda x:-x['n'])))
 data=json.dumps(records,separators=(',',':')).replace('<','\\u003c')
 layout=(src/'index.html').read_text('utf8')
 css='\n'.join((src/f).read_text('utf8') for f in ('space.css','collection.css','songs.css','reactions.css')).replace('TYPE_FILE',uri(root/'edition'/'type.woff2','font/woff2'))
 code='\n'.join((src/f).read_text('utf8') for f in ('wash.js','mural.js','reactions.js','discovery.js','proof.js','room.js'))
 page=layout.replace('/* STYLE */',css).replace('/* ENGINE */',code).replace('/* RECORDS */',data)
 if not server:
  out.write_text(page,'utf8')
  print(len(records),'projects,',len(files),'versions,',sum(bool(r['cover']) for r in records),'covers,',len(envelopes),'envelopes')
 return page.encode(),files
if __name__=='__main__':build()
