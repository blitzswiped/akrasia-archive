"""Short-lived preview. Serve an allowlist of linked files over loopback only."""
import http.server,secrets,re
from build import build
port=4188
route='/'+secrets.token_urlsafe(18)+'/'
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_HEAD(self):self.do_GET()
 def do_GET(self):
  if self.headers.get('Host')!='127.0.0.1:'+str(port) or not self.path.startswith(route):return self.send_error(404)
  if self.headers.get('Sec-Fetch-Site')=='cross-site' and self.path!=route:return self.send_error(403)
  name=self.path[len(route):]
  if not name:
   page=self.server.page
   self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Length',str(len(page)));self.end_headers()
   if self.command!='HEAD':self.wfile.write(page)
   return
  if not name.startswith('music/') or name[6:] not in self.server.files:return self.send_error(404)
  f=self.server.files[name[6:]]
  n=f.stat().st_size
  h=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
  start=int(h.group(1)) if h else 0
  end=min(int(h.group(2)),n-1) if h and h.group(2) else n-1
  if start>end:return self.send_error(416)
  self.send_response(206 if h else 200)
  self.send_header('Content-Type','audio/mpeg');self.send_header('Accept-Ranges','bytes')
  if h:self.send_header('Content-Range',f'bytes {start}-{end}/{n}')
  self.send_header('Content-Length',str(end-start+1));self.end_headers()
  if self.command=='HEAD':return
  try:
   with f.open('rb') as reader:
    reader.seek(start)
    while start<=end:
     chunk=reader.read(min(65536,end-start+1))
     if not chunk:break
     self.wfile.write(chunk);start+=len(chunk)
  except (ConnectionError,BrokenPipeError):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Frame-Options','DENY')
  self.send_header('Referrer-Policy','no-referrer')
  self.send_header('Cross-Origin-Resource-Policy','same-origin')
  super().end_headers()
if __name__=='__main__':
 httpd=http.server.ThreadingHTTPServer(('127.0.0.1',port),Handler)
 httpd.page,httpd.files=build(True)
 print('http://127.0.0.1:'+str(port)+route,flush=True)
 httpd.serve_forever()
