"""Compare isolated cold contexts on the same loopback server, no desktop input."""
import json,sys,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'qa/evidence/island-life'
root.mkdir(parents=True,exist_ok=True)
name=sys.argv[1]
url='http://127.0.0.1:5180/'
data=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    for trial in range(10):
        for w,h in [(1366,768),(390,844)]:
            page=browser.new_page(viewport=dict(width=w,height=h),has_touch=w==390)
            page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
                performance.setResourceTimingBufferSize(4000);
                requestAnimationFrame(function tick(){
                    if(window.__game?.state==='play' && window.__slime?.ready)window.canMoveAt=performance.now();
                    else requestAnimationFrame(tick);
                });""")
            page.on('pageerror',lambda e:print(e,flush=True))
            page.goto(url,wait_until='commit')
            page.wait_for_function("window.canMoveAt",timeout=150000)
            x=page.evaluate("""()=>({build:document.querySelector('script[type=module]').src.split('/').pop(),ms:Math.round(canMoveAt),
                fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),
                bytes:performance.getEntriesByType('resource').filter(e=>e.responseEnd<=canMoveAt).reduce((s,e)=>s+e.transferSize,0),
                marks:Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('sf-')).map(m=>[m.name,Math.round(m.startTime)])),
                modal:!!document.querySelector('dialog[open]')})""")
            data.append(dict(width=w,trial=trial,**x))
            print(data[-1],flush=True)
            page.close()
            (root/(name+'.json')).write_text(json.dumps(data,indent=2))
    browser.close()
for width in [1366,390]:
    print(width,statistics.median(d['ms'] for d in data if d['width']==width))
