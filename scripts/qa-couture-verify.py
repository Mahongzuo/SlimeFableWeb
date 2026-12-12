"""Validate the entire local evidence index with a headless browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
out=Path('qa/evidence/atlas-couture')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={'width':1280,'height':800})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto((out/'index.html').resolve().as_uri())
 result=p.evaluate("""()=>{
 const seen=new Set();
 const scan=()=>document.querySelectorAll('article img').forEach(x=>seen.add(x.getAttribute('src')));
 for(tab=0;tab<2;tab++){
  collection=12;
  for(angle=0;angle<(tab?4:5);angle++){render();scan()}
 }
 tab=0;angle=0;
 for(collection=0;collection<12;collection++){
  render();
  if(document.querySelectorAll('article img').length!==10)throw Error('collection')
 }
 tab=2;
 for(region=0;region<rows.length;region++){
  vehicle=false;render();scan();
  if(rows[region][3]===2){vehicle=true;render();scan()}
 }
 tab=3;render();scan();
 return Array.from(seen)
}""")
 assert len(result)==120*5+24*4+64*2+8,len(result)
 for f in result:
  assert (out/f).stat().st_size>2400,f
 assert not errors,errors
 print('Verified',len(result),'distinct files')
 p.goto('http://127.0.0.1:5304/lookbook/')
 assert p.locator('article img').count()==24
 p.locator('section select').select_option('12')
 assert p.locator('article img').count()==120
 p.locator('article img').first.click()
 assert p.locator('dialog').is_visible()
 p.keyboard.press('Escape')
 p.set_viewport_size({'width':390,'height':844})
 p.locator('nav button').nth(2).click()
 assert p.locator('section select option').count()==40
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('HTTP 5304, full outfits, image zoom and mobile street selector OK')
 b.close()

