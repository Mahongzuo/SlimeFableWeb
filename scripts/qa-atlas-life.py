"""Headless integration checks using a fresh profile and no pointer lock."""

from pathlib import Path
import sys, json, time
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1920, "height": 1080})
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )

    def err(msg):
        if len(errors) < 12:
            print("ERROR", str(msg)[:1800], flush=True)
        errors.append(str(msg)[:1800])

    p.on("pageerror", lambda exc: err(exc.stack or str(exc)))
    p.on(
        "console",
        lambda m: (
            err(m.text + " " + str(m.location))
            if m.type == "error" and "Failed to load" not in m.text
            else None
        ),
    )

    def ready():
        p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
        later = p.get_by_text("暂时不养", exact=True)
        if later.is_visible():
            later.click()
        e(
            """Object.assign(window,{a:__game.atlas,s:__slime,g:__game,go:async(n,i)=>{a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();window.r=a.book.r;a.book.close();await a.go(r,r.points[0]);return a.active}})"""
        )

    e = p.evaluate
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    ready()
    assert e("go(3,0)")
    p.wait_for_timeout(1300)
    print("entered", e("[s.position,s.renderer.mesh.geometry.drawRange,a.time]"), flush=True)
    p.screenshot(path=out / "arrival.jpg", quality=94)
    for w, h in [(390, 844), (844, 390)]:
        p.set_viewport_size(dict(width=w, height=h))
        p.keyboard.press("F1")
        assert e("a.book.dialog.open&&a.book.help")
        e("a.book.dialog.scrollTop=a.book.dialog.scrollHeight")
        p.keyboard.press("Escape")
        assert not e("a.book.dialog.open")
    p.set_viewport_size(dict(width=1920, height=1080))
    p.keyboard.press("F2")
    p.get_by_role("menuitem",name="飞行",exact=True).click()
    assert e("a.flying")
    y = e("s.position[1]")
    p.keyboard.down("Space")
    p.wait_for_function("s.position[1]>" + str(y + 5), timeout=12000)
    p.keyboard.up("Space")
    print("flight", y, e("s.position"), flush=True)
    assert e("s.position[1]") > y
    p.keyboard.press("F2")
    p.get_by_role("menuitem",name="落地",exact=True).click()
    e("a.move(a.terrain.sites[1].land)")
    p.wait_for_timeout(1100)
    print("lit", e("a.data.lit"), flush=True)
    assert e("a.unlocked(r,r.points[1])")
    e("a.go(r,r.points[1])")
    p.keyboard.press("v")
    p.wait_for_timeout(900)
    assert e("a.local.builder.active")
    print(
        "build",
        e(
            """()=>{let b=a.local.builder;window.bb=b;a.local.life.home.creative=true;b.selectItem('farm-bed-wood');for(let k=0;k<250;k++){const x=s.position[0]+Math.cos(k)*(.7*k+9),z=s.position[2]+Math.sin(k)*(.7*k+9);b.ghostPos=[x,a.terrain.height(x,z),z];b.pointerHit=true;if(!b.propPlan().reason){b.clickGround();return a.local.life.home.placed}}return b.propPlan().reason}"""
        ),
        flush=True,
    )
    assert e("a.local.life.home.placed.length===1")
    p.wait_for_timeout(500)
    p.screenshot(path=out / "build.jpg", quality=92)
    p.keyboard.press("v")
    assert not e("a.local.builder.active")
    e("""()=>{const q=a.local.life.home.placed[0];a.move([q.x+1,q.y+.1,q.z]);s.arm=5;s.pitch=.28}""")
    p.wait_for_timeout(1200)
    print("farm", e("[a.local.spot?.id,a.data.districts,g.state]"), flush=True)
    p.screenshot(path=out / "farm.jpg", quality=94)
    if e("!!a.local.spot"):
        p.keyboard.press("f")
        p.wait_for_timeout(400)
        print(
            "picker",
            e('[g.state,[...document.querySelectorAll("[data-pick]")].map(x=>x.dataset.pick)]'),
            flush=True,
        )
        if p.locator("[data-pick]:visible:not(:disabled)").count():
            p.locator("[data-pick]:visible:not(:disabled)").first.click()
        p.wait_for_timeout(300)
        print("plots", e("a.local.life.plots"), flush=True)
        if e("g.state!=='play'"):
            e("g.resume(false)")
    assert e("go(3,1)")
    assert e("a.local.life.home.placed.length===0")
    assert e("go(3,0)")
    assert e("a.local.life.home.placed.length===1")
    print("restored", e("a.local.life.plots"), flush=True)
    e("a.home()")
    p.wait_for_timeout(700)
    assert e("!a.active&&g.state==='play'")
    p.reload(wait_until="domcontentloaded")
    ready()
    assert e("go(3,0)")
    assert e("a.local.life.home.placed.length===1")
    assert e('Object.values(a.local.life.plots).some(q=>q.crop==="seed-radish")')
    print("reload OK", flush=True)
    print(
        "timing",
        e(
            """async()=>{let a=[];for(let i=0;i<125;i++)a.push(await new Promise(requestAnimationFrame));const t=a.slice(6).map((x,i)=>x-a[i+5]).sort((a,b)=>a-b);return {fps:119000/(a[124]-a[5]),p95:t[113],max:t.at(-1)}}"""
        ),
        flush=True,
    )
    e("a.home()")
    with p.expect_download() as dl:
        e("g.exportSaveFile()")
    payload = dl.value.path().read_text(encoding="utf8")
    assert json.loads(payload)["districts"]["world-slices/vol03/beijing"]["plots"]
    with p.expect_navigation(wait_until="domcontentloaded"):
        assert e("async t=>(await g.importSaveFile(t)).ok", payload)
    ready()
    assert e("go(3,0)")
    assert e(
        'a.local.life.home.placed.length===1&&Object.values(a.local.life.plots).some(q=>q.crop==="seed-radish")'
    )
    print("portable OK", flush=True)
    e("a.home()")
    b.close()
    if errors:
        raise AssertionError(errors[:2])
