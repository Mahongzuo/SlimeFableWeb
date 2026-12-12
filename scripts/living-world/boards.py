"""Save inspectable boards from the actual offline book, including every numbered entry."""
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[2]/'qa/evidence/living-world'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1430,'height':1400})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.goto((out/'overview.html').as_uri())
 for key in ['flat','colour']:
  p.click('#'+key)
  p.select_option('#pose','1' if key=='flat' else '4')
  ids=[]
  for j in range(10):
   p.evaluate("()=>Promise.all([...document.querySelectorAll('#grid img')].map(i=>i.decode()))")
   ids+=p.locator('#grid button').evaluate_all("all=>all.map(b=>+b.dataset.i)")
   p.locator('#grid').screenshot(path=out/(key+str(j)+'.jpg'),quality=92)
   if j<9:p.click('#pgnext')
  assert ids==list(range(444))
  p.click('#clear')
  print('Verified',key,len(ids),flush=True)
 b.close()
