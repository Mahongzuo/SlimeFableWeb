"""Inspect construction hotspots independently of the timed cold contexts."""
import json,collections
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    p=b.new_page(viewport={'width':1366,'height':768})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    c=p.context.new_cdp_session(p)
    c.send('Profiler.enable')
    c.send('Profiler.start')
    p.goto('http://127.0.0.1:5180/',wait_until='commit')
    p.wait_for_function("window.__slime?.ready&&window.__game?.state==='play'",timeout=130000)
    data=c.send('Profiler.stop')['profile']
    marks=p.evaluate("performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)])")
    b.close()
samples=collections.Counter()
for n in data['nodes']:
    f=n['callFrame']
    samples[(f['url'].split('/')[-1],f['functionName'],f['lineNumber']+1,f['columnNumber']+1)]+=n['hitCount']
result={'marks':marks,'topSamples':samples.most_common(40)}
(root/'qa/evidence/island-life/profile.json').write_text(json.dumps(result,indent=2))
print(marks,samples.most_common(6))
