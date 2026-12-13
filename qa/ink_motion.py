"""Record an actual interaction, silently, inside the offline review environment."""
from ink import *
import tempfile
size={'width':1280,'height':800}
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp, sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(viewport=size,record_video_dir=temp,record_video_size=size)
 p.set_default_timeout(5000)
 def click(selector,wait):
  p.locator(selector).first.click()
  p.wait_for_timeout(wait)
 p.goto(url)
 p.wait_for_timeout(2180)
 p.locator('.point0').hover();p.wait_for_timeout(785)
 p.locator('.point1').hover();p.wait_for_timeout(740)
 click('.point1',1020)
 click('.controls .start',1360)
 initial=p.locator('#audio').evaluate('a=>a.currentTime')
 assert initial>0,initial
 first=p.locator('#paper canvas').element_handle()
 click('.revSelect',1050)
 click('[data-cmd=revision][data-key="7"]',1350)
 assert first.evaluate("e=>e.isConnected")
 assert p.locator('#audio').evaluate("a=>!a.paused&&!a.error&&a.currentTime")>initial
 click('[data-cmd=min]',1150)
 p.locator('.month').nth(1).hover();p.wait_for_timeout(800)
 click('nav [href="#songs"]',1850)
 click('[data-cmd=pairNext]',1550)
 click('[data-key=calendar]',1140)
 click('.month[data-key="2026-05"]',1220)
 p.locator('#search').fill('unlock v7');p.wait_for_timeout(1250)
 click('[data-cmd=menu]',1100)
 click('.routes [href="#era"]',1900)
 click('#dock .now',1190)
 click('.playerTop [data-cmd=edit]',1540)
 video=p.video
 p.close()
 source=video.path()
 b.close()
 subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',str(source),'-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-movflags','+faststart',str(proof/'Akrasia-Collection.mp4')],check=True)
