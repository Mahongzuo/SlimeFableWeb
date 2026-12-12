"""Render transparent HUD portraits directly from the release models."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
    p=browser.new_page()
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.goto(Path('qa/evidence/invasion/index.html').resolve().as_uri())
    p.wait_for_function('!!window.scrub')
    for species in ['mantis','io','jinan']:
        if species!='mantis':p.select_option('#species',species)
        p.wait_for_function("id=>window.actor?.id===id&&!actor.dead",arg=species)
        data=p.evaluate("""()=>{const c=document.querySelector('canvas');c.style.width=c.style.height='224px';
        v.view.zoom=actor.id==='mantis'?.65:1;v.view.pitch=.11;scrub('Idle',.8,.41,true);
        return c.toDataURL('image/webp',.94).split(',')[1]}""")
        Path('public/models/invasion',species+'.webp').write_bytes(base64.b64decode(data))
    browser.close()
