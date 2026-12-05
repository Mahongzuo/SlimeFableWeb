"""Production-only isolated star travel checks. Never touches a player profile."""

import json, re, sys
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "qa/evidence"
if "--roundtrip" in sys.argv:
    out = out / "star-life-final"
if "--house" in sys.argv:
    out = out / "star-life-house"
if "--route" in sys.argv:
    out = out / "star-life-route"
if "--building" in sys.argv:
    out = (
        root
        / "qa/evidence/star-building"
        / ("house" if "--house" in sys.argv else "smoke")
    )
out.mkdir(parents=True, exist_ok=True)
ids = re.findall(
    r"    id: '([^']+)',\s+name: '[^']+星',",
    (root / "src/star/catalog.ts").read_text(encoding="utf8"),
)
assert len(ids) == 30, ids
errors = []
report = []
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome", headless=True, args=["--ignore-gpu-blocklist"]
    )
    p = b.new_page(
        viewport={"width": 1280, "height": 800}, has_touch="--route" in sys.argv
    )
    p.set_default_timeout(12000)
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))"""
    )

    def error(m):
        print("ERROR", str(m)[:600], flush=True)
        errors.append(str(m)[:600])

    p.on("pageerror", error)
    p.on(
        "console",
        lambda m: (
            error(m.text)
            if m.type == "error" and "Failed to load resource" not in m.text
            else None
        ),
    )
    p.goto(
        os.getenv("STAR_QA_URL", "http://127.0.0.1:5180/"),
        wait_until="domcontentloaded",
    )
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=180000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate

    def shot(k):
        p.screenshot(path=out / ("star-life-" + k + ".jpg"), quality=87)

    e(
        """async()=>{Object.assign(window,{a:__app,g:__game,v:__game.stars});await v.pad.ready;a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,22))}};window.jumpSite=async id=>{let b=v.field.sites.find(s=>s.id===id);v.walker.reset(v.walker.n.clone().fromArray(b.n));v.zoom=6;await draw(3)};await draw()}"""
    )
    e(
        """()=>{window.placeFixture=(id)=>{const f=v.field,b=f.builder;b.choose(id);
    for(let j=0;j<900;j++){let angle=j*2.4,d=4+j*.035;
      let n=f.w.n.clone().set(Math.cos(angle)*d,f.g.r,Math.sin(angle)*d).normalize().applyQuaternion(f.w.q);
      let next=b.candidate(n);if(typeof next!=='string'){b.commit(next);return true}
    }return false}}"""
    )
    p.keyboard.press("m")
    p.locator("[data-region=stars]").click()
    shot("atlas")
    if "--route" in sys.argv:
        p.get_by_label("选择星群").select_option("1")
        p.get_by_label("查找星名").fill("翡翠")
        hits = e("v.atlasUI.hits")
        assert len(hits) == 1 and hits[0]["id"] == "jade"
        p.locator(".orbit-sheet canvas").tap(
            position=dict(x=hits[0]["x"], y=hits[0]["y"])
        )
        p.locator('[data-a="go"]').tap()
        assert e("v.native.host.map().tracked==='star-pad'")
        e(
            "__slime.teleport([...v.spot.position]);__slime.yaw=0;__slime.pitch=.22;__slime.arm=8;draw(12)"
        )
        e("g.interact()")
        if not e("v.phase==='confirm'"):
            p.keyboard.press("f")
        assert e("v.phase==='confirm'")
        shot("pad")
        p.get_by_text("确认升空", exact=True).tap()
        e("v.elapsed=9.99;draw()")
        p.wait_for_function("v.phase==='chart'", timeout=120000)
        assert e("v.selected===1 && !!v.bearing")
        e("draw(12)")
        shot("destination")
        e(
            """async()=>{v.atlasUI.open("jade");let p=v.atlasUI.g.p;v.atlasUI.action("close");await v.land(p);v.elapsed=5.99;await draw(4)}"""
        )
        for width, height in [(844, 390), (390, 844)]:
            p.set_viewport_size(dict(width=width, height=height))
            e("draw(3)")
            p.locator(".hm-mini:visible").first.tap()
            p.get_by_label("标记类别").select_option("钓鱼")
            p.get_by_label("定位标记").select_option("fish")
            p.locator('[data-a="+"]').tap()
            shot("map-" + str(width))
            p.locator('[data-a="track"]').tap()
            if not e("v.atlasUI.tracked==='fish'"):
                p.locator(".hm-mini:visible").first.tap()
                p.get_by_label("定位标记").select_option("fish")
                p.locator('[data-a="track"]').tap()
            assert e("v.atlasUI.tracked==='fish'")
            e("draw(8)")
            assert e("v.field.trail.visible")
            shot("trail-" + str(width))
            p.locator("[data-act=guide]:visible").first.tap()
            assert e("v.help")
            p.locator(".guide-modal .g-scroll").evaluate(
                "s=>s.scrollTop=s.scrollHeight"
            )
            p.locator(".guide-modal .g-close").tap()
            e("jumpSite('fish')")
            p.locator("[data-act=interact]:visible").first.tap()
            assert e("v.field.ui.d.open")
            p.locator(".star-station").get_by_text("关闭", exact=True).tap()
            e("jumpSite('farm')")
        assert not errors, errors
        print("route passed", flush=True)
        b.close()
        sys.exit(0)
    e("v.atlasUI.open('sun');v.atlasUI.action('go')")
    e(
        "__slime.teleport([...v.spot.position]);__slime.yaw=0;__slime.pitch=.22;__slime.arm=8;draw(12)"
    )
    e("v.open()")
    shot("launch")
    e("async()=>{await v.action('go');v.elapsed=4;await draw(4)}")
    shot("ascent")
    e("async()=>{v.elapsed=9.99;await draw()}")
    p.wait_for_function("v.phase==='chart'||v.phase==='error'", timeout=120000)
    e("draw()")
    shot("chart")
    for i, pid in enumerate(ids if "--all" in sys.argv else ids[:3]):
        print("landing", pid, flush=True)
        if i and "--roundtrip" in sys.argv:
            e("v.open()")
        e(
            """async id=>{v.atlasUI.open(id);let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset)}""",
            pid,
        )
        if not i:
            e("v.elapsed=3;draw(3)")
            shot("descent")
        e("v.elapsed=5.99;draw(4)")
        state = e("[v.phase,v.error,!!v.field]")
        print(state, flush=True)
        assert state[0] == "walk" and state[2]
        if "--house" in sys.argv:
            e("jumpSite('farm')")
            e(
                """()=>{let f=v.field;f.l.coins=100000;Object.assign(f.l.bag,{'crop-corn':2,'crop-wheat':2,'fish-koi':2});v.slime.setElement(2,true)}"""
            )

            def build(kind):
                e("v.field.ui.close();v.field.builder.open()")
                assert e(
                    "id=>placeFixture(id)",
                    {"体素": "vx-plaster", "果树": "tree:apple"}.get(kind, kind),
                ), kind
                e("v.field.builder.close();v.field.ui.open(v.field.s.built.at(-1))")

            def click(text):
                p.locator(".star-station").get_by_text(text, exact=True).first.click()

            build("厨房")
            click("烹饪")
            assert e("v.field.l.bag['food-corn-roast']===1")
            build("工坊")
            click("开始加工")
            e("Object.values(v.field.l.home.machines)[0].startedAt-=300000")
            click("领取")
            assert e("v.field.l.bag['art-flour']===2")
            build("鱼塘")
            click("放鱼")
            assert e("Object.values(v.field.l.home.fishing.ponds)[0].count===1")
            build("牧场")
            p.locator(".star-station select").select_option("ranch-capybara")
            click("领养")
            click("照料")
            click("召来")
            assert e("!!v.field.pet")
            shot("ranch")
            build("果树")
            e("v.field.l.home.trees.at(-1).plantedAt-=1500000")
            click("采摘")
            assert e("!!v.field.l.home.trees.at(-1).harvestedAt")
            build("体素")
            e(
                """()=>{const f=v.field,b=f.builder;f.ui.close();b.open();b.choose('vx-plaster');b.commit(b.candidate(f.w.n.clone().fromArray(f.s.built.at(-1).n)))}"""
            )
            assert e("v.field.s.built.at(-1).level===1")
            p.locator("[data-cat=snapshots]").click()
            p.locator("[data-act=snap-save]").click()
            e("v.field.builder.remove(v.field.s.built.at(-2))")
            assert e("v.field.s.built.at(-1).level===0")
            p.locator("[data-snap-restore]").first.click()
            assert e("v.field.s.built.at(-1).level===1")
            p.keyboard.press("v")
            e("v.pitch=.4;v.zoom=16;draw(4)")
            shot("village")
            e("v.pitch=.07;draw(4)")
            shot("village-low")
            e("v.zoom=44;draw(4)")
            shot("village-far")
            payments = []
            for repeat in range(2):
                e("jumpSite('arena')")
                before = e("v.field.l.coins")
                p.keyboard.press("f")
                click("湫比")
                p.get_by_text("开始挑战", exact=True).last.click(timeout=60000)
                e("draw(4)")
                # Trigger the real settlement path, independently of combat balance.
                e(
                    "v.field.fight.forms.combat.opponent.hp=0;v.field.fight.forms.combat.proxy.health=0;draw(8)"
                )
                assert e("v.field.l.forms.wins.phoebe") == repeat + 1
                payments.append(e("v.field.l.coins") - before)
                shot("settlement-" + str(repeat))
                p.keyboard.press("Escape")
            assert payments[0] > 0 and payments[1] == 0, payments
            e("v.home();draw()")
            memory = []
            profiler = p.context.new_cdp_session(p)
            for repeat in range(6):
                e(
                    """async()=>{v.open();await v.action('continue');v.elapsed=5.99;await draw(4)}"""
                )
                assert e("v.field.s.built.length===7 && !!v.field.pet")
                e("v.home();draw(3)")
                memory.append(
                    e(
                        "({...a.renderer.info.memory,heap:performance.memory?.usedJSHeapSize})"
                    )
                )
                profiler.send("HeapProfiler.collectGarbage")
                memory[-1]["heapAfterGC"] = profiler.send("Runtime.getHeapUsage")["usedSize"]
            profiler.detach()
            (out / "repeat.json").write_text(
                json.dumps(
                    dict(
                        payments=payments,
                        memory=memory,
                        errors=errors,
                        build=e("[...document.scripts].map(x=>x.src).filter(Boolean)"),
                    ),
                    indent=2,
                ),
                encoding="utf8",
            )
            assert not errors, errors
            # The rocket porthole used to retain one extra cylinder on every visit.
            assert not all(
                x["geometries"] < y["geometries"] for x, y in zip(memory, memory[1:])
            ), memory
            print("house passed", flush=True)
            b.close()
            sys.exit(0)
        p.keyboard.press("m")
        assert e("v.atlasUI.dialog.open")
        if i == 0:
            shot("surface-map")
        p.keyboard.press("m")
        e("jumpSite('farm')")
        e("v.field.l.coins=2000;v.field.l.bag['seed-radish']=2")
        p.keyboard.press("f")
        if i == 0:
            shot("farm")
        p.locator('[data-pick="seed-radish"]').first.click()
        assert e(
            """()=>{const f=v.field,plot=f.l.plots[f.key(f.nearest)];if(!plot?.watered)return false;plot.grown=1e12;plot.ripeSince=Date.now();plot.pollinated=true;return true}"""
        )
        p.keyboard.press("f")
        assert e("!v.field.l.plots[v.field.key(v.field.nearest)]")
        e("jumpSite('fish')")
        p.keyboard.press("f")
        p.locator(".star-station").get_by_text("抛竿", exact=True).click()
        if i == 0:
            p.wait_for_timeout(750)
            e("draw(4)")
            shot("fishing")
        assert e(
            """()=>{const fish=v.field.ui.fish;for(let k=0;k<4000&&!['caught','escaped'].includes(fish.phase);k++){if(fish.phase==='bite')fish.hook();fish.update(.03,fish.tension<.52)}return fish.phase==='caught'}"""
        )
        p.wait_for_function("!v.field.ui.fish")
        p.keyboard.press("Escape")
        p.keyboard.press("v")
        assert e("v.field.builder.active")
        e("draw()")
        if i == 0:
            shot("build")
        assert e("placeFixture('farm-bed-wood') && v.field.s.built.length===1"), pid
        p.keyboard.press("Escape")
        e("jumpSite('ore0')")
        p.keyboard.press("f")
        assert e("v.field.s.taken.length===1")
        e("jumpSite('arena')")
        p.keyboard.press("f")
        assert e("v.field.ui.d.open")
        if i == 0:
            shot("challenge")
        if "--deep" in sys.argv:
            fighter, name, arrow = [
                ("phoebe", "湫比", "ArrowRight"),
                ("guardian", "妮儿", "ArrowDown"),
                ("florolo", "糯糯", "ArrowLeft"),
            ][i % 3]
            p.locator(".star-station").get_by_text(name, exact=True).click()
            p.get_by_text("开始挑战", exact=True).last.click(timeout=60000)
            e("draw(4)")
            assert e("v.field.fight.forms.combat.active")
            if i < 3:
                shot("duel-" + fighter)
            p.keyboard.press("Escape")
            p.get_by_text("认输", exact=True).last.click()
            p.keyboard.press("Escape")
            # Unlock in the disposable test profile only, then use the real wheel and skill inputs.
            e("id=>v.field.l.forms.wins[id]=1", fighter)
            p.keyboard.down("Tab")
            p.wait_for_timeout(350)
            p.keyboard.press(arrow)
            p.keyboard.up("Tab")
            p.wait_for_function("v.field.fight.human", timeout=60000)
            e("async()=>{for(let i=0;i<18;i++)v.field.fight.update(.05);await draw(3)}")
            p.keyboard.press("e")
            e("draw(5)")
            if i < 3:
                shot("human-" + fighter)
            e(
                """async()=>{const f=v.field.fight;for(let i=0;i<120;i++)f.update(.04);await f.forms.choose('slime');for(let i=0;i<18;i++)f.update(.05);await draw(3)}"""
            )
            assert not e("v.field.fight.human")
        else:
            p.keyboard.press("Escape")
        e("jumpSite(v.field.sites.find(s=>s.kind==='生物').id)")
        p.keyboard.press("f")
        assert e("Object.keys(v.field.s.found).length>=2")
        e("v.walker.advance(0,1.8,false);draw(4)")
        p.wait_for_timeout(250)
        shot(pid)
        p.keyboard.press("e")
        e("draw()")
        assert e("v.body.frame?.count>0")
        p.keyboard.press("Tab")
        e("draw()")
        if i == 0:
            shot("forms")
        e("v.field.fight.forms.controls.close()")
        if i == 0:
            p.keyboard.press("b")
            p.locator("[data-dextab=aliens]:visible").first.click()
            p.wait_for_timeout(800)
            shot("journal")
            p.locator("[data-dextab]:visible").filter(
                has_text="星球采集物"
            ).first.click()
            p.locator(".star-book select").last.select_option("0")
            p.wait_for_timeout(550)
            shot("minerals")
            p.keyboard.press("b")
            for width, height in [(1280, 800), (390, 844)]:
                p.set_viewport_size(dict(width=width, height=height))
                p.keyboard.press("F1")
                assert e("v.help")
                p.wait_for_timeout(450)
                shot("help-" + str(width))
                p.keyboard.press("F1")
                assert not e("v.help")
                if "--roundtrip" in sys.argv:
                    before = e("v.walker.n.toArray()")
                    guide = p.locator("[data-act=guide]:visible").first
                    if width == 390:
                        touch = p.context.new_cdp_session(p)
                        box = guide.bounding_box()
                        touch.send(
                            "Input.dispatchTouchEvent",
                            {
                                "type": "touchStart",
                                "touchPoints": [
                                    {
                                        "x": box["x"] + box["width"] / 2,
                                        "y": box["y"] + box["height"] / 2,
                                    }
                                ],
                            },
                        )
                        touch.send(
                            "Input.dispatchTouchEvent",
                            {"type": "touchEnd", "touchPoints": []},
                        )
                        touch.detach()
                        p.wait_for_function("v.help")
                    else:
                        guide.click()
                    assert e("v.help")
                    e(
                        """()=>document.querySelector('.guide-modal').querySelectorAll('*').forEach(x=>{if(x.scrollHeight>x.clientHeight)x.scrollTop=x.scrollHeight})"""
                    )
                    p.locator(".guide-modal [data-act=close]:visible").first.click()
                    assert not e("v.help") and e("v.walker.n.toArray()") == before
            p.set_viewport_size(dict(width=1280, height=800))
        if i == 0:
            e("v.pitch=.08;draw(3)")
            shot("low")
            e("v.zoom=v.walker.ground.r*3;draw(3)")
            shot("far")
            e("v.zoom=7;v.pitch=.42;draw(3)")
        if "--roundtrip" in sys.argv:
            for side, axis in [
                ("north", [0, 1, 0]),
                ("equator", [1, 0, 0]),
                ("back", [0, 0, -1]),
                ("south", [0, -1, 0]),
            ]:
                assert e(
                    """async axis=>{const w=v.walker,n=w.n.clone().fromArray(axis);w.reset(n);v.pitch=.33;v.zoom=7;await draw(3);return w.n.dot(n)>.999 && w.n.clone().set(0,1,0).applyQuaternion(w.q).dot(w.n)>.999 && Number.isFinite(w.alt)}""",
                    axis,
                ) or e(
                    "axis=>v.walker.ground.blocked(v.walker.n.clone().fromArray(axis))",
                    axis,
                )
                if i < 3:
                    shot(pid + "-" + side)
            e("jumpSite('farm')")
        if i < 3:
            timing = e(
                """async()=>{let a0=performance.now();for(let i=0;i<30;i++){await new Promise(requestAnimationFrame);a.step(.017)}return 30000/(performance.now()-a0)}"""
            )
        else:
            timing = None
        report.append(
            e(
                "({vertices:v.body.frame.count,built:v.field.s.built.length,id:v.walker.ground.p.id,entities:v.field.objects.length,geometries:a.renderer.info.memory.geometries,visits:v.data.visits[v.walker.ground.p.id].visits})"
            )
        )
        if "--roundtrip" in sys.argv:
            e("v.home();draw(2)")
            assert e("v.phase==='home'&&!v.field")
            report[-1].update(
                returned=True,
                afterReturn=e(
                    "({geometries:a.renderer.info.memory.geometries,textures:a.renderer.info.memory.textures,heap:performance.memory?.usedJSHeapSize})"
                ),
            )
        report[-1].update(
            headlessSampleFps=timing, challengeAndForm="--deep" in sys.argv
        )
        (out / "star-life-run.json").write_text(
            json.dumps(
                dict(worlds=report, errors=errors), ensure_ascii=False, indent=2
            ),
            encoding="utf8",
        )
    if "--roundtrip" in sys.argv:
        p.reload(wait_until="domcontentloaded")
        p.wait_for_function(
            "window.__slime?.ready&&__game.state==='play'", timeout=180000
        )
        if later.is_visible():
            later.click()
        e(
            """async()=>{Object.assign(window,{a:__app,v:__game.stars});await v.pad.ready;a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,22))}}}"""
        )
        assert e(
            "ids=>ids.every(id=>{const s=v.save.data.life.stars[id];return s?.built.length===1&&s.taken.length===1&&Object.keys(s.found).length>=2})",
            [x["id"] for x in report],
        )
    else:
        e("v.home();draw(3)")
    assert e("v.phase==='home'")
    for j in range(3):
        e(
            """async()=>{v.open();await v.action('continue');v.elapsed=5.99;await draw(4)}"""
        )
        assert e(
            "v.phase==='walk'&&v.field.s.built.length===1&&v.field.s.taken.length===1"
        )
        e("v.home();draw(3)")
    (out / "star-life-run.json").write_text(
        json.dumps(
            dict(
                worlds=report,
                errors=errors,
                resumeTrips=3,
                reloaded="--roundtrip" in sys.argv,
                build=e("[...document.scripts].map(x=>x.src).filter(Boolean)"),
            ),
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf8",
    )
    print("done", len(report), len(errors), flush=True)
    b.close()
assert not errors, errors[:3]
