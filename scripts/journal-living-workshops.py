"""Check ordinary work before meeting, save recovery, B journal and F1 in both layouts."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/"qa/evidence/living-workshops"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    for en in [False,True]:
        ctx=b.new_context(viewport={"width":420 if en else 1080,"height":820 if en else 720},is_mobile=en,has_touch=en)
        page=ctx.new_page();page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"+("en" if en else "zh-CN")+"');if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))")
        page.goto("http://127.0.0.1:5180/?city=beijing",wait_until="domcontentloaded",timeout=120000)
        page.wait_for_function("window.__game?.atlas?.active&&!__game.atlas.loading",timeout=180000)
        page.evaluate("()=>{window.a=__game.atlas}")
        later=page.get_by_text("Not yet" if en else "暂时不养",exact=True)
        if later.is_visible():later.click()
        key=page.evaluate("a.local.workshops.entries.find(q=>q.site===1&&q.slot===0).worker.id")
        p=page.locator('.people-panel[open]')
        for slot in [0,-1]:
            target=page.evaluate("""i=>{const e=a.local.workshops.entries.find(q=>q.site===1&&q.slot===i);a.move([e.x,e.y+.1,e.z]);__slime.play(false);return e.p.key}""",slot)
            page.wait_for_function("k=>a.local.spot?.id===k",arg=target)
            if en:page.locator('[data-act="interact"]:visible').last.tap()
            else:page.keyboard.press("f")
            page.wait_for_function("__game.people.panel.open")
            if slot==0:
                for j in range(3):
                    slider=p.locator(".workshop-scale input")
                    slider.evaluate("(s)=>{s.value=parseInt(s.parentNode.style.getPropertyValue('--stop'));s.dispatchEvent(new Event('input',{bubbles:true}))}")
                    group=p.locator(".workshop-scale").locator("..")
                    group.locator("button").first.click()
                    if j<2:group.locator("button").last.click()
                assert page.evaluate("a.save.data.life.coins")==6
            page.keyboard.press("Escape")
        assert page.evaluate("a.save.data.life.coins")==9
        page.reload(wait_until="domcontentloaded",timeout=150000)
        page.wait_for_function("window.__game?.atlas?.active&&!__game.atlas.loading",timeout=150000)
        assert page.evaluate("k=>__game.save.data.life.coins===9&&__game.save.data.life.people.known[k]&&__game.save.data.life.records['studio-stage/'+k]===3",key)
        page.keyboard.press("b");page.locator('[data-people]:visible').first.click()
        page.get_by_role("button",name="Field journal" if en else "工作手账",exact=True).click()
        search=p.locator("input[type=search]");search.fill("Qiqian" if en else "朱启钤");p.locator(".people-list button:enabled").click()
        assert page.evaluate("k=>__game.people.panel.talking===k",key)
        p.get_by_role("button",name="F1 Help" if en else "F1 帮助",exact=True).click()
        page.get_by_text("Walk from the harbor" if en else "从港口或主锚出发",exact=False).last.scroll_into_view_if_needed()
        page.keyboard.press("F1")
        assert page.evaluate("__game.people.panel.open")
        page.screenshot(path=out/("journal-en-touch.jpg" if en else "journal-zh.jpg"),quality=84)
        page.keyboard.press("Escape")
        print(en,key,"stage, wallet, journal and F1 restored",flush=True)
        (out/("journal-en.json" if en else "journal-zh.json")).write_text(json.dumps({"id":key,"regular":6,"meet":3,"restored":True,"journal":True,"F1":True}),"utf-8");ctx.close()
    b.close()
