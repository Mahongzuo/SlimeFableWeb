from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True)
    p = b.new_page()
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p.goto("http://127.0.0.1:5180/?meadow=island", wait_until="domcontentloaded")
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    p.evaluate("document.querySelectorAll('#orchard-preview button')[3].click()")
    p.wait_for_function("!!__game.forms.cookingActor", timeout=60000)
    p.evaluate("document.querySelectorAll('#orchard-preview button')[2].click()")
    p.wait_for_timeout(1800)
    print(
        p.evaluate(
            """()=>{const g=__game.app.ctx.scene.getObjectByName('meadow-kitchen'),r=__game.forms.cookingActor,a={};r.traverse(o=>{if(o.isBone&&!/Toe|Foot|Leg|Thumb|Pinky|Ring|Middle|Index[234]|LeftHandIndex/.test(o.name))a[o.name]=g.worldToLocal(o.getWorldPosition(r.position.clone())).toArray().map(x=>+x.toFixed(3))});return a}"""
        )
    )
    b.close()
