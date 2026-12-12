"""Record an actual interaction, silently, inside the offline review environment."""
from ink import *
import tempfile
size={'width':1280,'height':800}
with sync_playwright() as pw, tempfile.TemporaryDirectory() as temp:
 b=pw.chromium.launch()
 p=b.new_page(viewport=size,record_video_dir=temp,record_video_size=size)
 p.set_default_timeout(5000)
 def click(selector,wait):
  p.locator(selector).first.click()
  p.wait_for_timeout(wait)
 p.goto(url)
 p.wait_for_timeout(2150)
 first=p.locator('#paper canvas').element_handle()
 click('.feature .start',1900)
 click('.revSelect',1050)
 click('[data-cmd=revision][data-key="7"]',1350)
 assert first.evaluate("e=>e.isConnected")
 assert p.locator('#audio').evaluate("a=>!a.paused&&a.currentTime>3")
 click('[data-cmd=min]',1150)
 click('.covers button[data-key="1"]',1620)
 click('nav [href="#songs"]',1300)
 click('nav [href="#era"]',1900)
 click('#dock .now',1190)
 click('.playerTop [data-cmd=edit]',1540)
 video=p.video
 p.close()
 source=video.path()
 b.close()
 subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',str(source),'-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-movflags','+faststart',str(proof/'Akrasia-Motion.mp4')],check=True)
