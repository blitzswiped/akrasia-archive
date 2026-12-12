"""Local analysis only. Decode one track at a time per worker into a pipe, keep only envelopes."""
import concurrent.futures, pathlib,json,subprocess,sys,math,struct,os
root=pathlib.Path(__file__).resolve().parents[1]
db=root.parent/'bandlab downloading'/'BandLab Backup New'
cache=root/'local-proof'/'envelopes.json'
featured=('unlock','a train let me down','ucla','saving','how much?','pressed','come back')
def analyze(pair):
 key,p=pair
 samples=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-threads','1','-i',str(p),'-vn','-ac','1','-ar','3000','-f','s16le','pipe:1'],capture_output=True,creationflags=getattr(subprocess,'BELOW_NORMAL_PRIORITY_CLASS',0))
 if samples.returncode or not samples.stdout:return key,None
 x=memoryview(samples.stdout).cast('h')
 size=len(x)
 values=[]
 for n in range(224):
  seg=x[n*size//224:(n+1)*size//224:6]
  values.append(math.sqrt(sum(i*i for i in seg)/max(1,len(seg))))
 level=max(1,sorted(values)[-3])
 return key,[round(size/3000,2),[min(100,round(100*(v/level)**.65)) for v in values]]
if __name__=='__main__':
 cache.parent.mkdir(exist_ok=True)
 prior=json.loads(cache.read_text()) if cache.exists() else {}
 todo={}
 for path in db.glob('*/manifest.json'):
  p=json.loads(path.read_text('utf-8-sig'))
  for i,r in enumerate(p['revisions']):
   if not r.get('finalFilename') or not r.get('sha256') or r['sha256'] in prior:continue
   name=(path.parent/r['finalFilename']).resolve()
   if name.parent!=path.parent.resolve() or not name.is_file():continue
   todo[r['sha256']]=(0 if p['projectTitle'].lower() in featured else 1 if i==0 else 2,name)
 def save():
  temp=cache.with_suffix('.tmp')
  temp.write_text(json.dumps(prior,separators=(',',':')))
  temp.replace(cache)
 jobs=[(k,v[1]) for k,v in sorted(todo.items(),key=lambda it:it[1][0])]
 print('envelopes queued',len(jobs),flush=True)
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
  for i,(key,value) in enumerate(pool.map(analyze,jobs)):
   if value:prior[key]=value
   if i%50==0:save();print(len(prior),flush=True)
 save();print(len(prior),'envelopes available')
