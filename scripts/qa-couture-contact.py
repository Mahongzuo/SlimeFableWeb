from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path("qa/evidence/atlas-couture").resolve()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='chrome')
 p=b.new_page(viewport={'width':1230,'height':800})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.goto((root/'index.html').as_uri())
 for tab,name in enumerate(['people','motors','comparison']):
  p.locator('nav button').nth(tab).click()
  if tab<2:
   p.add_style_tag(content="article,article.cars{grid-template-columns:repeat(6,minmax(0,1fr));gap:7px 9px}figcaption{font-size:11px}body{padding:18px}")
   assert p.locator('article img').count()==24
  p.evaluate("()=>Promise.all(Array.from(document.querySelectorAll('article img'),x=>{x.loading='eager';return x.decode()}))")
  p.screenshot(path=root/(name+'.jpg'),quality=91,full_page=True)
  print(name,p.locator('article img').count(),p.locator('select option').count())
 b.close()
