"""Cross the actual moving seam, then visit a planet and return to the atlas."""

import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=1440, height=900))
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "console",
        lambda m: (
            errors.append(m.text[:300]) if m.type == "error" and "Failed to load" not in m.text else None
        ),
    )
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """Object.assign(window,{a:__game.atlas,g:__game,s:__slime,v:__game.stars,enter:async()=>{a.book.open();a.book.r=undefined;a.book.v=3;a.book.paint();a.book.dialog.querySelector('.wa-card').click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}})"""
    )
    e("enter()")
    p.wait_for_timeout(2200)
    assert e("a.active")
    p.keyboard.press("F2")
    p.get_by_role("menuitem",name="飞行",exact=True).click()
    p.keyboard.down("Space")
    p.wait_for_function("s.position[1]>14", timeout=15000)
    p.keyboard.up("Space")
    e("a.move(a.terrain.sites[1].land)")
    p.wait_for_timeout(650)
    assert e("a.flying&&!a.unlocked(a.region,a.region.points[1])")
    e("a.move([1150,420,470]);s.yaw=Math.PI")
    p.keyboard.down("Shift")
    p.keyboard.down("w")
    p.wait_for_function("a.region.i===1", timeout=35000)
    p.keyboard.up("w")
    p.keyboard.up("Shift")
    assert e("a.flying&&s.position[1]>400")
    print("crossed", e("[a.region.id,s.position,s.yaw]"), flush=True)
    p.screenshot(path=out / "crossing.jpg")
    e("a.home()")
    p.wait_for_timeout(900)
    e(
        """async()=>{await v.pad.ready;v.open();v.atlasUI.open('sun');const preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset);v.elapsed=5.99}"""
    )
    p.wait_for_function("!!v.walker?.ground", timeout=120000)
    p.wait_for_timeout(1800)
    print("planet", e("v.walker.ground.p.name"), flush=True)
    p.screenshot(path=out / "planet.jpg")
    e("v.home()")
    p.wait_for_timeout(950)
    e("enter()")
    p.wait_for_timeout(1300)
    assert e("a.active&&a.region.i===0&&s.renderer.mesh.geometry.drawRange.count>0")
    e("a.home()")
    p.wait_for_timeout(900)
    assert e("!a.active&&g.state==='play'&&!document.querySelector('.wa-frame')")
    e("window.pendingTravel=enter();void 0")
    p.wait_for_function("a.loading&&!!a.frame?.contentWindow?.ready",timeout=45000)
    p.keyboard.press("Escape")
    e("pendingTravel")
    assert e("!a.active&&!a.loading&&!document.querySelector('.wa-frame')")
    print("cancelled and returned", e("s.position"), flush=True)
    b.close()
    assert not errors, errors[:3]
