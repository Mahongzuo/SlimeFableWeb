"""Headless production regression. Only the isolated sample profile is populated."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys

sys.stdout.reconfigure(errors="backslashreplace")
out = Path("qa/evidence/meadow-fixes")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, has_touch=True)
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda ex: (errors.append(str(ex)), print(ex, flush=True)))
    e = p.evaluate

    def shot(k):
        p.screenshot(path=out / (k + ".jpg"), quality=94)

    def ready(page):
        page.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
        page.evaluate(
            """()=>{Object.assign(window,{g:__game,a:__app,v:__game.stars,l:__game.save.data.life,id:'farm-1-0',plant:()=>{const t=Date.now();l.plots[id]={crop:'seed-tomato',planted:t,watered:0,grown:0,weeds:true};g.save.write()}})}"""
        )
        page.wait_for_timeout(1000)

    boost = p.locator("#crop-boost")
    try:
        url = "http://127.0.0.1:5180/?meadow=island"
        p.goto(url, wait_until="domcontentloaded", timeout=120000)
        ready(p)
        e("plant();__slime.element=1")
        boost.wait_for(timeout=6000)
        shot("boost-ready")
        p.keyboard.press("F1")
        p.locator('[data-guide-sec="farming"]').click(timeout=5000)
        assert "立即催熟" in p.locator(".guide-modal").inner_text()
        p.wait_for_timeout(450)
        shot("help-island")
        p.locator(".g-close").click()
        boost.wait_for(timeout=6000)
        p.keyboard.press("u")
        p.wait_for_function("l.dailyCropBoost?.used===1")
        p.wait_for_timeout(510)
        shot("boost-flash")
        assert e("l.plots[id].dailyRipe")
        p.keyboard.press("f")
        p.wait_for_function("l.plots[id]?.round===2", timeout=5000)
        # Two pages simultaneously request the same second harvest.
        q = ctx.new_page()
        q.goto(url, wait_until="domcontentloaded", timeout=120000)
        ready(q)
        q.locator("#crop-boost").wait_for(timeout=6000)
        p.evaluate("document.querySelector('#crop-boost').click()")
        q.evaluate("document.querySelector('#crop-boost').click()")
        p.wait_for_function("l.dailyCropBoost?.used===2")
        q.wait_for_function("l.dailyCropBoost?.used===2")
        assert q.evaluate("l.plots[id].dailyRipe")
        q.close()
        # Restore an old preview kitchen yard overlapping the terrace sign, retaining the pen identity.
        before = e(
            """()=>{const coop=l.home.placed.find(o=>o.id==='preview-hens');Object.assign(coop,{x:-33,z:8});g.save.write();return l.meadow.pens['home/preview-hens'].birds.map(o=>o.id)}"""
        )
        p.reload(wait_until="domcontentloaded")
        ready(p)
        assert e("l.dailyCropBoost.used===2&&l.plots[id].dailyRipe")
        assert e("l.home.placed.some(o=>o.id==='preview-hens'&&(o.x!==-33||o.z!==8))")
        assert e("l.meadow.pens['home/preview-hens'].birds.map(o=>o.id)") == before
        print("two uses, manual tomato harvest, alternate tab and reload OK", flush=True)
        e(
            """async()=>{v.open();v.data.last='sun';await v.action('continue');if(v.phase==='landing'){v.elapsed=6;v.arrive()}const f=v.field,s=f.sites.find(x=>x.kind==='农田');window.f=f;window.site=s;id=f.key(s);v.walker.reset(v.walker.n.clone().fromArray(s.n));v.zoom=5;plant()}"""
        )
        boost.wait_for(timeout=15000)
        assert "3/5" in boost.inner_text()
        p.set_viewport_size({"width": 390, "height": 844})
        shot("boost-star-portrait")
        p.keyboard.press("F1")
        p.locator(".guide-modal").wait_for(timeout=5000)
        assert "立即催熟" in p.locator(".guide-modal").inner_text()
        p.locator(".g-scroll").get_by_text("立即催熟", exact=False).first.scroll_into_view_if_needed()
        p.wait_for_timeout(500)
        shot("help-sun")
        p.keyboard.press("F1")
        boost.wait_for(timeout=6000)
        for i in range(3, 6):
            if i == 5:
                p.set_viewport_size({"width": 844, "height": 390})
            boost.tap(timeout=6000)
            p.wait_for_function("l.dailyCropBoost.used===" + str(i))
            p.keyboard.press("f")
            p.wait_for_timeout(250)
        e("plant()")
        p.wait_for_function("document.querySelector('#crop-boost').disabled")
        p.set_viewport_size({"width": 844, "height": 390})
        p.wait_for_timeout(400)
        shot("boost-star-limit")
        p.keyboard.press("u")
        assert e("l.dailyCropBoost.used===5&&!l.plots[id].dailyRipe")
        p.set_viewport_size({"width": 1280, "height": 720})
        print("shared star quota and touch OK", flush=True)
        e(
            """()=>{a.renderer.setAnimationLoop(null);window.fight=f.fight;window.actor=fight.actor;window.c=actor.combat;window.events=[];const old=c.onSwingArea;c.onSwingArea=(ev,d)=>{old(ev,d);const node=fight.effects.at(-1).node;events.push([ev.element,ev.comboIndex,node.children.length,node.children.some(x=>x.geometry?.type==='TorusGeometry')])};window.start=v.walker.n.clone();window.hits=0;window.farmHits=0;const hit=f.farms.hitArea.bind(f.farms);f.farms.hitArea=(...args)=>{farmHits++;return hit(...args)};window.frame=()=>a.step(.025);window.swing=(el,i)=>{v.walker.reset(start);__slime.element=el;frame();c.targets.length=0;if(i>0)c.targets.push({id:'test',health:10000,maxHealth:10000,position:actor.position.map((x,j)=>x+.28*actor.forward[j]),hits:0,hitFlash:0,aura:null,auraUntil:0});fight.attack();let n=0;while(!c.areaDispatched&&n++<80)frame();for(let k=0;k<4;k++)frame();hits+=c.targets[0]?.hits??0};window.finishSwing=()=>{for(let k=0;k<65&&c.active;k++)frame()}}"""
        )
        for el in range(6):
            for i in range(4):
                e("swing(" + str(el) + "," + str(i) + ")")
                if i in (0, 3):
                    shot("swing-" + str(el) + "-" + str(i))
                e("finishSwing()")
        report = e(
            '({events,hits,farmHits,quota:l.dailyCropBoost,build:document.querySelector("script[type=module][src]").src})'
        )
        print(report, flush=True)
        assert (
            report["events"] == [[el, i, 12, False] for el in range(6) for i in range(4)]
            and report["hits"] >= 6
            and report["farmHits"] >= 24
        )
        assert e(
            "(()=>{fight.flash(actor.position,1);return fight.effects.at(-1).node.children.length===13})()"
        )
        e("v.home()")
        assert e("l.dailyCropBoost.used===5")
        assert not errors, errors
        report["checks"] = [
            "home F1 and farming guide",
            "manual harvest with wind",
            "two tabs",
            "reload",
            "sun F1 and return",
            "portrait and landscape taps",
            "5 shared uses",
            "6th denied",
            "return home",
            "independent ring preserved",
        ]
        (out / "play.json").write_text(json.dumps(report, indent=2))
    except Exception:
        shot("play-error")
        print(
            e(
                "({state:window.g?.state,paused:window.v?.native.paused,busy:window.f?.fight.forms.busy,phase:window.v?.phase,focus:window.g?.focus?.spot?.id,near:window.f?.nearest?.kind,quota:window.l?.dailyCropBoost,button:document.querySelector('#crop-boost')?.outerHTML,errors:document.body.className})"
            ),
            flush=True,
        )
        raise
    finally:
        b.close()
