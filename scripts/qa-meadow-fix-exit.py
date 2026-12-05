"""Check the two ways to interrupt cooking in isolated home and planet profiles."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import json

out = Path("qa/evidence/meadow-fixes")
results = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    for mode in ["island", "sun"]:
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        errors = []
        p.on("pageerror", lambda x: errors.append(str(x)))
        p.goto("http://127.0.0.1:5180/?meadow=" + mode, wait_until="domcontentloaded", timeout=120000)
        p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
        e = p.evaluate
        e(
            """()=>Object.assign(window,{g:__game,l:__game.save.data.life,nav:i=>document.querySelectorAll('#orchard-preview button')[i].click(),act:k=>document.querySelector('[data-m="'+k+'"]').click()})&&nav(3)"""
        )
        p.wait_for_function("!!(__game.stars.field?.fight.forms??__game.forms).cookingActor", timeout=60000)
        p.wait_for_timeout(900)
        e(
            """()=>{window.r=(g.stars.field?.fight.forms??g.forms).cookingActor;window.gear=[];r.traverse(o=>{if(o.visible&&o.name.startsWith('BellfallSword'))gear.push(o)});nav(2)}"""
        )
        p.wait_for_timeout(900)
        e("act('cook')")
        p.wait_for_timeout(1400)
        assert e("gear.every(o=>!o.visible)")
        e("act('skip')")
        p.wait_for_timeout(450)
        assert e("gear.every(o=>o.visible)&&l.bag['food-tomato-egg']===1")
        e("act('close')")
        p.wait_for_timeout(550)
        assert e("!document.querySelector('#meal')&&gear.every(o=>o.visible)")
        e("nav(2)")
        p.wait_for_timeout(550)
        e("act('cook')")
        p.wait_for_timeout(1550)
        e("act('close')")
        p.wait_for_timeout(500)
        assert e("gear.every(o=>o.visible)")
        p.wait_for_function("l.bag['food-tomato-egg']===2", timeout=16000)
        if mode == "island":
            e("nav(3)")
            p.wait_for_function("!g.forms.cookingActor", timeout=8000)
        e("nav(2)")
        p.wait_for_timeout(800)
        e("act('cook')")
        p.wait_for_timeout(3700)
        if mode == "sun":
            e("g.stars.home()")
            p.wait_for_function("!document.querySelector('#meal')", timeout=9000)
            assert e("gear.every(o=>o.visible)")
        else:
            p.screenshot(path=out / "slime-cooking.jpg", quality=93)
            e("act('close')")
        p.wait_for_function("l.bag['food-tomato-egg']===3", timeout=16000)
        assert not errors, errors
        results.append(
            {
                "world": mode,
                "restoredVisibleParts": e("gear.length"),
                "third": "return home mid-cook" if mode == "sun" else "slime",
                "meals": 3,
                "errors": errors,
            }
        )
        print(results[-1], flush=True)
        p.close()
    b.close()
(out / "exit.json").write_text(json.dumps(results, indent=2))
