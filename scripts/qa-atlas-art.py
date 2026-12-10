from pathlib import Path
import sys, time, json
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1600, "height": 900})
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'high'}))"""
    )
    p.on("pageerror", lambda e: print("ERROR", str(e)[:1300], flush=True))
    p.on(
        "console",
        lambda m: (
            print(m.text[:1400], flush=True) if m.type == "error" and "Failed to load" not in m.text else None
        ),
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e("Object.assign(window,{a:__game.atlas,s:__slime,g:__game})")
    for location in sys.argv[2:]:
        n, i = map(int, location.split("-"))
        e(
            """([n,i])=>{a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();window.r=a.book.r;a.book.close();return a.go(r,r.points[0])}""",
            [n, i],
        )
        print("loaded", location, e("[a.active,s.position]"), flush=True)
        p.wait_for_timeout(1800)
        p.screenshot(path=out / f"play-{location}.jpg", quality=94)
        for k, cam in enumerate(
            [[10, 3.1, 3.2, 3.1], [6, 3.6, -2, 3.85], [8, 0.65, -5, 2.95], [32, 16, 20, 2.6]]
        ):
            e(
                """([cam,night])=>{const st=a.stage,site=a.terrain.sites[0],g=st.world.wedges[r.i].group;a.watch(0);__app.renderer.setAnimationLoop(null);a.frame.contentWindow.setNight?.(night);st.poseWedges(st.world.wedges,20,false);const to=(x,y,z)=>new st.T.Vector3(x+site.x,y+site.y,z+site.z).applyQuaternion(g.quaternion).add(g.position);st.camera.position.copy(to(...cam));st.camera.lookAt(to(0,cam[3],0));st.camera.fov=42;st.drawFrame(20)}""",
                [cam, n == 5 and k != 0],
            )
            p.locator(".wa-frame").screenshot(
                path=out / f"anchor-{location}-{k}.jpg", quality=95, timeout=12000
            )
        e("a.watch(-1);__app.renderer.setAnimationLoop(()=>__app.step(.025))")
    b.close()
