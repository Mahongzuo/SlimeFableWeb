"""Exercise the normal island entrance and reload a running order in an empty Chrome profile."""

from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/meadow")
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, has_touch=True)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    e = page.evaluate
    ready = "window.__game?.state==='play'"
    try:
        page.goto("http://127.0.0.1:5190/", wait_until="domcontentloaded", timeout=120000)
        page.wait_for_function(ready, timeout=180000)
        page.keyboard.press("Escape")
        print(
            e(
                """()=>{const g=__game,s=__slime,l=g.save.data.life;
            if(g.companions.visible)g.companions.close();
            const m=g.app.ctx.scene.getObjectByName('cook-stove');
            s.teleport(m.localToWorld(m.position.clone().set(0,.34,1.53)).toArray());
            l.bag['crop-tomato']=1;l.bag['prod-egg']=1;g.save.write();
            return [g.state,g.companions.visible,!!document.querySelector('#orchard-preview')]}"""
            ),
            flush=True,
        )
        page.wait_for_timeout(1200)
        page.keyboard.press("f")
        page.locator('[data-m="cook"]').wait_for(timeout=6000)
        page.keyboard.press("F1")
        page.get_by_text("田园手册").wait_for(timeout=4000)
        page.keyboard.press("F1")
        page.locator('[data-m="cook"]').tap()
        page.wait_for_timeout(1200)
        page.screenshot(path=out / "ordinary-kitchen.jpg", quality=93)
        assert e("!!__game.save.data.life.meadow.jobs.public")
        page.reload(wait_until="domcontentloaded", timeout=120000)
        page.wait_for_function(ready, timeout=180000)
        page.wait_for_function("__game.save.data.life.bag['food-tomato-egg']===1", timeout=30000)
        assert e("!__game.save.data.life.bag['prod-egg']&&!__game.save.data.life.meadow.jobs.public")
        assert not errors, errors
        print("PASS normal F / F1 / touch cook / reload once", flush=True)
    except Exception:
        page.screenshot(path=out / "entry-error.jpg")
        print(e("document.body.innerText.slice(-350)"), errors, flush=True)
        raise
    finally:
        browser.close()
