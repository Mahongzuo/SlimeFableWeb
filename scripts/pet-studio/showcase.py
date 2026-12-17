"""Render the production models and pose controllers on a comparison sheet at 24 fps."""
import subprocess,base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/pet-studio'
code=subprocess.check_output(['node','node_modules/esbuild/bin/esbuild','scripts/pet-studio/showcase.ts','--bundle'],cwd=root)

def route(r):
    path=r.request.url.split('localhost/')[1]
    if not path:r.fulfill(content_type='text/html',body='<script defer src="/sheet.js"></script>')
    elif path=='sheet.js':r.fulfill(content_type='text/javascript',body=code)
    elif path.startswith('models/'):r.fulfill(path=str(root/'public'/path))
    else:r.abort()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page()
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.route('http://localhost/**',route)
    p.on('pageerror',lambda x:print(x,flush=True))
    p.goto('http://localhost/')
    p.wait_for_function("!!window.shot")
    encoder=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-framerate','24','-f','image2pipe','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',str(out/'companions.mp4')],stdin=subprocess.PIPE)
    for i in range(576):
        frame=base64.b64decode(p.evaluate('shot',i))
        if i%48==30:
            (out/f'motion-{i//48:02}.jpg').write_bytes(frame)
            print(i,flush=True)
        encoder.stdin.write(frame)
    encoder.stdin.close()
    assert encoder.wait()==0
    b.close()
