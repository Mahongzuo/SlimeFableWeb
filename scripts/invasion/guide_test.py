from pathlib import Path
from playwright.sync_api import sync_playwright
folder=Path('qa/evidence/invasion').resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1380,'height':956})
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.goto((folder/'field-guide.html').as_uri())
    assert p.locator('article').count()==16
    assert p.evaluate('Array.from(document.images).every(e=>e.naturalWidth>0)')
    p.screenshot(path=folder/'field-guide.jpg',quality=91)
    p.locator('#lang').click()
    for i,n in enumerate([16,6,30,40,3,95]):
        p.locator('nav button').nth(i).click()
        assert p.locator('article').count()==n
    p.set_viewport_size({'width':390,'height':844})
    p.fill('#find','青阙守灵')
    assert p.locator('article').count()==1
    assert p.evaluate('document.documentElement.scrollWidth<=390')
    p.locator('article figure').click()
    p.wait_for_function("window.actor?.id==='cloudwarden'&&window.actor.model")
    assert p.locator('#motion option').count()==24
    p.select_option('#motion','Q')
    p.click('#stop')
    p.click('#step')
    p.set_viewport_size({'width':1140,'height':736})
    p.wait_for_timeout(375)
    p.screenshot(path=folder/'warden.jpg',quality=93)
    assert not errors,errors[:2]
    print('PASS guide 95/119, 16 visitors, English, mobile search, Q playback and frame step')
    b.close()
