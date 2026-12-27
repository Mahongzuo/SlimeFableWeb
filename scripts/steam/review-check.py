from pathlib import Path
from playwright.sync_api import sync_playwright
import json
m=Path('release/steam/masters')
e=Path('qa/evidence/steam/rights')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1360,'height':950})
 p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
 errors=[]
 p.on('pageerror',lambda error:errors.append(str(error)))
 p.goto((m/'index.html').resolve().as_uri())
 p.wait_for_selector('#list section')
 p.screenshot(path=e/'review.jpg',quality=93)
 p.locator('#query').fill('Atlasmodels')
 p.locator('#query').fill('pond.py')
 assert p.locator('#list section').count()==15
 p.locator('#next').click()
 assert p.locator('#list section').count()==3
 p.locator('#clear').click()
 p.select_option('#status','需补证')
 assert p.locator('#list section').count()==15
 p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true);for(const t of document.images)t.loading='eager'")
 p.wait_for_function("Array.from(document.images).every(i=>i.naturalWidth>0)")
 assert p.locator('.fish img').count()==36
 for x in p.locator('a[href]').evaluate_all("es=>es.map(e=>e.getAttribute('href'))"):
  if not x.startswith('#'):assert (m/x).exists(),x
 n=p.evaluate("""async()=>{let clips=Array.from(document.querySelectorAll('audio, video'))
 for(const c of clips){c.preload="auto";c.load();await new Promise((ok,no)=>{c.oncanplay=ok;c.onerror=()=>no(Error(c.src))});if(!isFinite(c.duration)||c.duration<=0)throw Error(c.src)}
 return clips.length}""")
 assert n==33,n
 p.evaluate("document.querySelector('#music').scrollIntoView()")
 p.screenshot(path=e/'sound-desk.jpg',quality=92)
 for w in [1360,390]:
  p.set_viewport_size({'width':w,'height':900})
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 print('PASS 33 playable media, 36 fish, file links, search/filter/paging, desktop and narrow layouts.')
 b.close()
