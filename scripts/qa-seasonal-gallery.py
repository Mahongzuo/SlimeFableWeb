from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
from io import BytesIO
folder=Path("qa/evidence/seasonal-wildlife").resolve()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--disable-pointer-lock","--ignore-gpu-blocklist"])
    page=browser.new_page(viewport={"width":1600,"height":1400})
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.on("pageerror",lambda e: print(e))
    page.goto((folder/'index.html').as_uri()+'?qa')
    page.add_style_tag(content='nav{display:none!important}')
    assert page.locator('nav button').count()==18
    for name,pose in [('portraits',[1.06,.92,.31]),('side',[3.64,1.56,.15])]:
        page.evaluate("p=>render(...p)",pose)
        page.screenshot(path=folder/(name+'.jpg'),quality=95)
    page.set_viewport_size({"width":960,"height":840})
    frames=[]
    for j in range(48):
        page.evaluate("t=>render(t,1.05,.29)",j/12)
        frames.append(Image.open(BytesIO(page.screenshot())).convert('RGB'))
    frames[0].save(folder/'motion.webp',save_all=True,append_images=frames[1:],duration=83,loop=0,quality=80)
    page.goto((folder/'index.html').as_uri())
    page.set_viewport_size({'width':1280,'height':800})
    page.locator('canvas').click(position={'x':110,'y':80})
    assert 'Barn swallow' in page.locator('nav button.sel').inner_text()
    page.locator('#stopBtn').click()
    assert 'Play' in page.locator('#stopBtn').inner_text()
    page.locator('nav button').last.click()
    assert 'Mountain hare' in page.locator('nav button.sel').inner_text()
    page.locator('#all').click()
    assert page.locator('#all').get_attribute('class')=='sel'
    browser.close()
