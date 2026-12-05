"""Production browser acceptance. Never uses desktop input or the regular save."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, os
sys.stdout.reconfigure(errors="backslashreplace")

out = Path("qa/evidence/meadow")
out.mkdir(parents=True, exist_ok=True)
mode = sys.argv[1]
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1280, "height": 720}, has_touch=True)
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();const mode=new URLSearchParams(location.search).get('meadow');localStorage.setItem('slimefable.web.save.v1.meadow-preview-'+mode,JSON.stringify({v:1,homeClockMinute:860,homeWeather:'clear',quality:'medium'}))"""
    )
    p.on("pageerror", lambda ex: (errors.append(str(ex)), print("ERROR", ex, flush=True)))
    p.on("response", lambda r: print("HTTP", r.status, r.url, flush=True) if r.status >= 400 else None)
    p.on(
        "console",
        lambda msg: (
            print("console", msg.location, msg.text[:400], flush=True) if msg.type == "error" and len(errors) < 10 else None
        ),
    )
    p.goto(
        os.getenv("MEADOW_URL", "http://127.0.0.1:5180/") + "?meadow=" + mode,
        wait_until="domcontentloaded",
        timeout=120000,
    )
    e = p.evaluate

    def shot(k):
        p.screenshot(path=out / (mode + "-" + k + ".jpg"), quality=93, timeout=30000)

    def click(k):
        p.locator('[data-m="' + k + '"]').click(timeout=6000)

    def nav(i):
        p.locator("#orchard-preview button").nth(i).evaluate("b=>b.click()")

    try:
        p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=150000)
        p.wait_for_timeout(1800)
        print("ready", mode, flush=True)
        if mode == "gallery":
            for i, k in enumerate(["corn", "cabbage", "tomato", "giants"]):
                nav(i)
                shot(k)
        else:
            e("Object.assign(window,{g:__game,a:__app,v:__game.stars,l:__game.save.data.life});void 0")
            shot("farm")
            nav(1)
            p.wait_for_timeout(1000)
            shot("hens")
            print(e("document.querySelector('#meal')?.innerText"), flush=True)
            click("help")
            p.keyboard.press("F1")
            click("close")
            nav(2)
            p.wait_for_timeout(1300)
            shot("menu")
            print(
                "POSE",
                e(
                    """()=>{const s=__slime,w=g.app.ctx.scene.getObjectByName('meadow-kitchen'),pt=w?.getObjectByName('step');return [s.position,s.latest?.centers[0],s.world.boxes.filter(b=>b.name==='meadow-step'),pt?.localToWorld(pt.position.clone().set(0,0,0)).toArray(),s.latest?.count,v.walker?.alt]}"""
                ),
                flush=True,
            )
            click("recipe/food-chicken-corn")
            click("cook")
            p.wait_for_timeout(4300)
            shot("soup")
            p.wait_for_timeout(1800)
            shot("steam")
            p.wait_for_timeout(3000)
            shot("plate")
            click("close")
            nav(3)
            p.wait_for_timeout(3800)
            nav(2)
            p.wait_for_timeout(1000)
            click("cook")
            p.wait_for_timeout(4700)
            shot("chef")
            p.wait_for_timeout(5000)
            click("close")
            p.set_viewport_size({"width": 390, "height": 844})
            nav(1)
            p.locator('[data-m="help"]').tap()
            shot("help-portrait")
            p.set_viewport_size({"width":844,"height":390})
            e("document.querySelector('#meal section').scrollTop=9999")
            assert e("(()=>{const s=document.querySelector('#meal section');return s.scrollHeight-s.scrollTop<=s.clientHeight+1})()")
            shot("help-landscape")
            p.keyboard.press("F1")
            p.locator('[data-m="help"]').tap()
            p.set_viewport_size({"width":390,"height":844})
            p.locator('[data-m="help"]').tap()
            click("close")
            print(
                "save",
                e(
                    "[localStorage.getItem('slimefable.web.save.v1'),l.bag['food-chicken-corn'],l.bag['food-tomato-egg']]"
                ),
                flush=True,
            )
            assert e("!localStorage.getItem('slimefable.web.save.v1')&&l.bag['food-chicken-corn']===1&&l.bag['food-tomato-egg']===1")
        assert not errors, errors
    except Exception:
        shot("error")
        print(e("document.body.innerText.slice(-600)"), flush=True)
        raise
    finally:
        b.close()
