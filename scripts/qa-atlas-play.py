"""Extra gameplay probes. Temporary character and water positioning only in this disposable profile."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=1440, height=900))
    errors = []

    def error(msg):
        errors.append(str(msg)[:450])
        if len(errors) < 8:
            print("ERROR", errors[-1], flush=True)

    p.on("pageerror", error)
    p.on("console", lambda m: error(m.text) if m.type == "error" and "Failed to load" not in m.text else None)
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'high'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """Object.assign(window,{a:__game.atlas,g:__game,s:__slime,f:__game.forms,enter:async i=>{a.book.open();a.book.r=undefined;a.book.v=3;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}})"""
    )
    e("enter(0)")
    p.wait_for_timeout(2200)
    assert e("a.active")
    e(
        """()=>{const q=window.q=a.terrain.sites[1];a.flight(true);s.yaw=Math.PI/2;s.arm=4.8;s.pitch=.1;a.move([q.land[0],q.land[1]+.35,q.land[2]])}"""
    )
    p.wait_for_timeout(2200)
    assert not e("a.unlocked(a.region,q.p)")
    p.screenshot(path=out / "dormant.jpg", quality=95)
    e("a.flight(false)")
    p.wait_for_function("a.unlocked(a.region,q.p)", timeout=12000)
    p.wait_for_timeout(1700)
    p.screenshot(path=out / "awake.jpg", quality=95)
    print("beacon OK", flush=True)
    e("f.choose('phoebe')")
    p.wait_for_timeout(2800)
    assert e("f.combat.form==='phoebe'&&f.atlasObjects().length>0")
    print("form", e("[f.available(),f.combat.form,f.atlasObjects().length]"), flush=True)
    p.screenshot(path=out / "form.jpg", quality=95)
    e("f.choose('slime')")
    p.wait_for_timeout(1300)
    e("enter(5)")
    p.wait_for_timeout(1800)
    water = e(
        """()=>{const t=a.terrain;for(let x=900;x<1960;x+=8)for(let z=-300;z<300;z+=8){
 const y=t.water(x,z);if(y==null||y-t.height(x,z)<4||t.top(x,z,t.height(x,z),400)>y-3)continue
 s.arm=6;s.pitch=.19;a.move([x,y+.1,z]);return [x,y,z]}}"""
    )
    print("water", water, flush=True)
    assert water
    p.wait_for_timeout(1600)
    assert e("s.swimming")
    print("surface", e("[s.swimming,s.submerged,s.position]"), flush=True)
    p.screenshot(path=out / "swim.jpg", quality=95)
    p.keyboard.down("c")
    p.wait_for_timeout(1600)
    assert e("s.submerged&&s.position[1]<-1")
    print("dive", e("[s.swimming,s.submerged,s.position]"), flush=True)
    p.screenshot(path=out / "dive.jpg", quality=95)
    p.keyboard.up("c")
    p.wait_for_timeout(2100)
    p.wait_for_function("!s.submerged&&s.position[1]>-.45", timeout=10000)
    print("rise", e("[s.swimming,s.submerged,s.position]"), flush=True)
    e("a.home()")
    b.close()
    assert not errors, errors[:3]
