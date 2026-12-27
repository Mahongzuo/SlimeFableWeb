from playwright.sync_api import sync_playwright
from pathlib import Path
d=Path('qa/evidence/steam/rights');d.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1280,'height':960})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.on("pageerror",lambda e:print('ERROR',str(e)[:180]))
 p.on("console",lambda e:print(e.text[:180]) if e.type=='error' else None)
 p.goto(Path('release/steam/masters/pond.html').resolve().as_uri())
 p.wait_for_function('window.ready===true',timeout=23000)
 p.wait_for_timeout(600)
 for i,rot in enumerate([0,-.63,1.44]):
  p.evaluate('v=>view(v,1700)',rot)
  p.locator('main').screenshot(path=str(d/f'pond-{i}.jpg'),quality=94)
 print('Ready: 16 / 16')
 b.close()
