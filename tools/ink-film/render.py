"""Render the Ink film to desktop and phone MP4s. Local review only."""
import http.server, os, shutil, socketserver, subprocess, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "renders"
FRAMES = ROOT / ".frames"
FPS = 24
DURATION = 24
CUTS = {
    "desktop": {"width": 1920, "height": 1080, "scale": 1},
    "phone": {"width": 390, "height": 844, "scale": 2},
}
AUDIO = Path("/tmp/akrasia-audio/ucla.mp3")

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

def serve():
    os.chdir(ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), Quiet)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd

def render_cut(browser, name, spec, base):
    width, height, scale = spec["width"], spec["height"], spec["scale"]
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=scale)
    folder = FRAMES / name
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir(parents=True)
    cut = "phone" if name == "phone" else "desktop"
    page.goto(base + "/film.html?cut=" + cut, wait_until="networkidle")
    page.wait_for_function("window.ready === true || window.filmError", timeout=120000)
    err = page.evaluate("window.filmError || ''")
    if err:
        raise SystemExit(err)
    total = FPS * DURATION
    for i in range(total + 1):
        page.evaluate("t => window.seek(t)", i / FPS)
        page.screenshot(path=str(folder / f"{i:04d}.jpg"), type="jpeg", quality=90)
        if i % 48 == 0:
            print(name, i, "/", total, flush=True)
    dest = OUT / f"ink-intro-{name}.mp4"
    cmd = ["ffmpeg", "-y", "-framerate", str(FPS), "-i", str(folder / "%04d.jpg")]
    if AUDIO.exists():
        cmd += ["-ss", "18", "-t", "11", "-i", str(AUDIO),
                "-filter_complex", "[1:a]adelay=13850|13850,afade=t=in:st=13.85:d=0.35,afade=t=out:st=21.5:d=2.5,volume=0.85,apad=whole_dur=24[a]",
                "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "160k", "-shortest"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", str(dest)]
    subprocess.check_call(cmd)
    page.close()
    print("wrote", dest, dest.stat().st_size)

def main():
    OUT.mkdir(exist_ok=True)
    httpd = serve()
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    time.sleep(0.2)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, spec in CUTS.items():
            render_cut(browser, name, spec, base)
        browser.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
