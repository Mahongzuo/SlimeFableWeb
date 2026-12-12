"""Verify the comparison gallery and survey paired views, with no desktop input."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence/whale-post'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1260,'height':930})
 p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
 p.goto((out/'art.html').as_uri())
 assert p.locator('h2').inner_text()=='四海嘉年华'
 p.screenshot(path=out/'art/compare.jpg',quality=92)
 views=[]
 for i in range(12):
  p.locator('aside button').nth(i).click()
  for m in range(7):
   p.locator('nav button').nth(m).click()
   assert p.locator('#bar').is_visible()==(m in [0,2,5])
   if m in [0,2,5]:
    p.locator('input').evaluate("r=>{r.value=60;r.oninput()}")
    assert p.locator('#bar').evaluate('b=>b.style.left')=='60%'
   views.append(p.evaluate("""async ()=>Promise.all(['old','fresh'].map(async id=>{
     const img=document.getElementById(id);await img.decode();return [img.getAttribute('src'),img.naturalWidth,img.naturalHeight]}))"""))
 (out/'art/gallery.json').write_text(json.dumps(views))
 p.set_viewport_size({'width':1260,'height':1024})
 for m in (0,2,4,5):
  p.evaluate("""imgs=>{
   document.body.style='display:grid;grid-template-columns:repeat(3,1fr);padding:0;margin:0';
   document.body.replaceChildren(...imgs.map(file=>{const img=document.createElement('img');img.width=420;img.src=file;return img}))
  }""",[v[1][0] for v in views[m::7]])
  p.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
  p.screenshot(path=out/f'art/views-{m}.jpg',quality=90)
 b.close()
 print(len(views),'paired views decoded')

