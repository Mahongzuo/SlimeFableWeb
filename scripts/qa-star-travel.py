"""Isolated production checks. Never touches the desktop or a player's save."""

import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / "qa/evidence"
out.mkdir(exist_ok=True, parents=True)
errors = []
report = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
    )
    desktop = "--desktop" in sys.argv
    if desktop:
        sys.argv.remove("--desktop")
    showcase = "--showcase" in sys.argv
    if showcase:
        sys.argv.remove("--showcase")
    p = b.new_page(
        viewport={
            "width": 1440 if (desktop or showcase) else 1152,
            "height": 900 if (desktop or showcase) else 720,
        },
        has_touch=not (desktop or showcase),
    )
    p.on(
        "pageerror",
        lambda e: (print("ERROR", str(e)[:420], flush=True), errors.append(str(e))),
    )

    def console(m):
        if (
            "Shader Error" in m.text
            or "Context Lost" in m.text
            or m.type == "error"
            and "Failed to load resource" not in m.text
        ):
            print(m.text[:1100], flush=True)
            errors.append(m.text[:1100])

    p.on("console", console)
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))"""
    )
    p.goto(
        sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5391/",
        wait_until="domcontentloaded",
    )
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=180000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    if showcase:
        e = p.evaluate
        e(
            """async()=>{Object.assign(window,{a:__app,g:__game,s:__slime,v:__game.stars});await v.pad.ready;a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,20))}};window.__homeCalib?.setInstantExposure(true)}"""
        )
        e("v.open();draw(2)")
        e("v.action('go');draw(2)")
        p.wait_for_function("v.phase==='launch'", timeout=30000)
        e("v.elapsed=9.99;draw(2)")
        p.wait_for_function("v.phase==='chart'", timeout=60000)
        assert e("v.chart.length===30"), e("v.chart.length")
        e("draw(4)")
        p.screenshot(path=out / "star-30-chart.jpg", quality=92)
        p.locator('[data-star="index"]:visible').click(timeout=10000)
        e("draw(2)")
        p.screenshot(path=out / "star-30-index.jpg", quality=92)
        p.locator('[data-star="index"]:visible').click(timeout=10000)
        targets = [
            ("jiangnan", "烟雨星"),
            ("sakura", "樱见星"),
            ("nile", "金沙星"),
            ("aegean", "蓝湾星"),
            ("shroom", "星菇星"),
            ("venus", "启明星"),
            ("mars", "荧惑星"),
            ("saturn", "镇星"),
            ("uranus", "青穹星"),
            ("dream", "梦露星"),
        ]
        summary = {"chartCount": e("v.chart.length"), "planets": {}, "errors": []}
        for pid, cname in targets:
            p.locator('[data-star="index"]:visible').click(timeout=10000)
            p.locator(f'.st-planet-btn:has-text("{cname}")').click(timeout=10000)
            p.locator('[data-star="land"]:visible').click(timeout=10000)
            p.wait_for_function("v.phase==='cruise'", timeout=30000)
            e("v.elapsed=3.2;draw(2)")
            p.wait_for_function("v.phase==='landing'||v.phase==='error'", timeout=90000)
            assert e("v.phase==='landing'"), [pid, e("v.error")]
            e("v.elapsed=5.99;draw(5)")
            p.wait_for_function("v.phase==='walk'&&v.body?.frame?.count>0", timeout=60000)
            assert e(f"v.walker.ground.p.id==='{pid}'")
            # Ground landmark framing shot (looking from dock toward cultural monuments & sky/rings)
            e("v.yaw=0.68;v.pitch=0.22;v.zoom=8.5;draw(4)")
            p.screenshot(path=out / f"star-30-{pid}-ground.jpg", quality=90)
            # Orbital globe framing shot (full planet silhouette, rivers/lakes, rings & atmosphere)
            e("v.zoom=v.walker.ground.r*3.5;v.pitch=0.42;v.yaw=0.52;draw(3)")
            p.screenshot(path=out / f"star-30-{pid}-globe.jpg", quality=90)
            summary["planets"][pid] = e(
                "({trees:v.walker.ground.trees.length,features:v.walker.ground.features.length,geometries:a.renderer.info.memory.geometries})"
            )
            print("SHOWCASE", pid, summary["planets"][pid], flush=True)
            e("v.action('chart')")
            p.wait_for_function("v.phase==='chart'", timeout=60000)
            e("draw(2)")
        summary["errors"] = errors
        (out / "star-30-showcase.json").write_text(
            json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf8"
        )
        print(summary, flush=True)
        assert not errors, errors
        b.close()
        sys.exit(0)
    if desktop:
        # Keep the actual animation loop and timing. Exercise a failed GLB request,
        # reload the saved trip in the same isolated profile, then repeat a round trip.
        def connect():
            p.wait_for_function(
                "window.__slime?.ready&&__game.state==='play'", timeout=180000
            )
            if later.is_visible():
                later.click()
            p.evaluate(
                "async()=>{window.v=__game.stars;await v.pad.ready;__slime.yaw=0;__slime.pitch=.24;__slime.arm=9;__slime.teleport([...v.spot.position])}"
            )
            p.wait_for_timeout(900)

        def phase(k):
            p.wait_for_function("v.phase==='" + k + "'", timeout=120000)

        def button(k):
            p.locator('[data-star="' + k + '"]:visible').click(timeout=12000)

        def snap(k):
            p.wait_for_timeout(600)
            p.screenshot(path=out / ("star-desktop-" + k + ".jpg"), quality=95)

        def go_home():
            p.keyboard.press("F2")
            p.locator('[data-travel="home"]').click(timeout=10000)
            phase("home")
            p.wait_for_timeout(650)
            assert p.evaluate(
                "!document.body.matches('.planet-walk,.st-active')&&!v.body&&!v.scene&&!__slime.inputLock"
            )
            return p.evaluate("({...__app.renderer.info.memory})")

        connect()
        snap("island")
        p.route("**/models/star/windmill.glb", lambda route: route.abort("failed"))
        p.keyboard.press("f")
        phase("confirm")
        button("go")
        phase("error")
        snap("missing-model")
        button("home")
        phase("home")
        p.unroute("**/models/star/windmill.glb")
        assert any(
            "windmill.glb" in x or "Failed to fetch" in x for x in errors
        ), errors
        errors[:] = [
            x for x in errors if "windmill.glb" not in x and "Failed to fetch" not in x
        ]
        p.wait_for_timeout(900)
        p.keyboard.press("f")
        phase("confirm")
        button("go")
        phase("launch")
        button("chart")
        phase("chart")
        snap("chart")
        button("land")
        phase("walk")
        snap("sun")
        p.keyboard.down("d")
        p.wait_for_timeout(850)
        p.keyboard.up("d")
        pos = p.evaluate("v.walker.n.toArray()")
        p.keyboard.press("2")
        p.keyboard.press("F2")
        snap("menu")
        # Verify style toggle in F2 quick menu works cleanly on planet
        p.locator('[data-travel="style"]').click(timeout=10000)
        assert p.evaluate("localStorage.getItem('slimefable.renderStyle')==='classic'")
        p.keyboard.press("F2")
        p.locator('[data-travel="style"]').click(timeout=10000)
        assert p.evaluate("localStorage.getItem('slimefable.renderStyle')==='watercolor'")
        # Verify Alt hold/release doesn't leave stuck alt keys
        p.keyboard.down("AltLeft")
        assert p.evaluate("v.altKeys.size===1")
        p.keyboard.up("AltLeft")
        assert p.evaluate("v.altKeys.size===0")
        # Verify F1 help opens and backdrop click closes it without freezing v.help
        p.keyboard.press("F1")
        assert p.evaluate("v.help")
        p.mouse.click(12, 12)
        p.wait_for_timeout(150)
        assert p.evaluate("!v.help")
        # M opens the paper map. The original orbit view remains in the travel menu.
        p.keyboard.press("m")
        assert p.evaluate("v.atlasUI.dialog.open")
        p.keyboard.press("m")
        p.evaluate("v.native.act('orbit')")
        p.wait_for_timeout(300)
        assert p.evaluate("v.zoom>90&&document.body.classList.contains('planet-map-open')")
        y_before = p.evaluate("v.camera.position.y")
        p.mouse.move(720, 460)
        p.mouse.down()
        p.mouse.move(720, 90, steps=14)
        p.mouse.up()
        p.wait_for_timeout(350)
        south = p.evaluate("({pitch:v.pitch,y:v.camera.position.y})")
        assert south["pitch"] < -0.5 and south["y"] < y_before - 40, south
        snap("map-south")
        p.mouse.move(720, 220)
        p.mouse.down()
        p.mouse.move(720, 760, steps=14)
        p.mouse.up()
        p.wait_for_timeout(350)
        north = p.evaluate("({pitch:v.pitch,y:v.camera.position.y})")
        assert north["pitch"] > 0.5 and north["y"] > 40, north
        p.evaluate("v.native.act('orbit')")
        p.wait_for_timeout(250)
        assert p.evaluate("!document.body.classList.contains('planet-map-open')&&v.zoom<20&&v.pitch>=-0.28&&v.pitch<=1.35")
        memory = [go_home()]
        p.reload(wait_until="domcontentloaded")
        connect()
        for i in range(3):
            p.keyboard.press("f")
            phase("confirm")
            button("continue")
            phase("walk")
            assert p.evaluate(
                "v.walker.ground.p.id==='sun'&&v.walker.n.distanceTo(new v.ctx.THREE.Vector3(..."
                + json.dumps(pos)
                + "))<.03"
            )
            memory.append(go_home())
        snap("returned")
        result = dict(memoryAfterReturn=memory, errors=errors, restored=pos)
        (out / "star-desktop.json").write_text(
            json.dumps(result, indent=2), encoding="utf8"
        )
        print(result, flush=True)
        assert not errors
        b.close()
        sys.exit(0)
    e = p.evaluate
    e(
        """async()=>{Object.assign(window,{a:__app,g:__game,s:__slime,v:__game.stars});await v.pad.ready;a.renderer.setAnimationLoop(null);window.draw=async(n=1)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,24))}};window.__homeCalib?.setInstantExposure(true);window.gate=()=>{s.teleport([...__ocean.gates.spots.find(x=>x.id==='outer-chart').position]);g.interact()};gate()}"""
    )

    def click(k):
        if k == "help" and e("v.native.active&&v.help"):
            p.locator(".guide-modal .g-close").click(timeout=5000)
            return
        if e("v.phase==='walk'&&!v.help") and k in ["home", "chart", "dock", "fish"]:
            p.keyboard.press("F2")
            p.locator('[data-travel="' + k + '"]').click(timeout=10000)
        else:
            p.locator('[data-star="' + k + '"]:visible').click(timeout=10000)

    def check(expr):
        assert e(expr), [expr, e("[v.phase,v.error]")]

    def shot(k, n=2):
        e("draw(" + str(n) + ")")
        p.wait_for_timeout(350)
        p.screenshot(path=out / ("star-" + k + ".jpg"), quality=89)
        print(k, e("[v.phase,v.error,v.body?.frame?.count]"), flush=True)

    def wait(phase):
        p.wait_for_function(
            "v.phase==='" + phase + "'||v.phase==='error'", timeout=90000
        )
        check("v.phase==='" + phase + "'")

    def help_test():
        before = e("[v.phase,v.elapsed]")
        p.keyboard.press("F1")
        check("v.help")
        e(
            "(document.querySelector('.guide-modal .g-scroll')||v.panel.firstChild).scrollTop=10000;draw()"
        )
        click("help")
        check("!v.help")
        assert before == e("[v.phase,v.elapsed]")

    p.keyboard.press("f")
    p.get_by_role("button", name="导航到发射台", exact=True).click()
    check("g.historyMap.tracked==='star-pad'")
    e("gate()")
    p.keyboard.press("f")
    p.get_by_role("button", name="前往摘星发射台", exact=True).click()
    e("s.yaw=0;s.pitch=.22;s.arm=8;draw(12)")
    shot("pad")
    # Close-up of the launchpad sign & rocket hull to verify zero post/bezel/band clipping
    e("s.teleport([24.45,0.22,-18.1]);s.yaw=0.05;s.pitch=0.14;s.arm=2.4;draw(6)")
    shot("pad-sign")
    e("s.teleport([22,0.21,-19.5]);s.yaw=0;s.pitch=.22;s.arm=8;draw(4)")
    e("g.interact()")
    p.keyboard.press("f")
    wait("confirm")
    click("home")
    check("v.phase==='home'")
    e("g.interact()")
    p.keyboard.press("f")
    click("go")
    wait("launch")
    for t, label in [(1.2, "board"), (3.6, "liftoff"), (6.4, "ascent"), (8.9, "ring")]:
        e("v.elapsed=" + str(t))
        shot(label)
    e("v.elapsed=9.99;draw()")
    wait("chart")
    shot("chart")
    help_test()
    p.set_viewport_size({"width": 390, "height": 844})
    e("v.zoom=8")
    shot("portrait")
    help_test()
    p.set_viewport_size({"width": 844, "height": 390})
    help_test()
    p.set_viewport_size({"width": 1152, "height": 720})
    e("v.zoom=8;draw()")
    for i, name in enumerate(["sun", "jade", "ice"]):
        if i == 0:
            pos = e(
                "()=>{let n=v.chart[0].root.position.clone().project(v.camera);return [(1+n.x)*innerWidth/2,(1-n.y)*innerHeight/2]}"
            )
            p.mouse.click(*pos)
        else:
            click("index")
            click("find" + str(i))
            click("land")
        wait("cruise")
        e("v.elapsed=1.6")
        shot(name + "-flight")
        e("v.elapsed=3.2;draw()")
        wait("landing")
        e("v.elapsed=2.7")
        shot(name + "-approach")
        e("v.elapsed=5.99;draw(5)")
        wait("walk")
        p.wait_for_function("v.body.frame?.count>0")
        shot(name + "-ground", 5)
        # Compare the actual rendered mesh to the radial collision surface at the dock,
        # both river banks, the lake bed and the centre plank of the forest bridge.
        rays = e(
            """()=>{
          const T=v.ctx.THREE,g=v.walker.ground,root=v.globe.root,land=root.children[0];
          const cast=(n,objects)=>new T.Raycaster(n.clone().multiplyScalar(g.r+30),n.clone().negate()).intersectObjects(objects,false)[0].point.length()-g.r;
          const errors=[[0,4],[7,0],[15,0],[11,-18],[6,-6]].map(([x,z])=>{
            const n=g.at(x,z);return Math.abs(cast(n,[land])-g.height(n))
          });
          if(g.p.id==='jade'){
            const planks=[];root.traverse(o=>{if(o.geometry?.parameters?.width===.52)planks.push(o)});
            if(planks.length!==25)throw Error('bridge deck missing');
            const n=g.at(12,0);errors.push(Math.abs(cast(n,planks)-g.floor(n)));
          }
          return errors
        }"""
        )
        assert max(rays) < 0.25, rays
        help_test()
        check("v.body.frame.particleCount>0")
        p.keyboard.down("w")
        p.keyboard.down("c")
        e("draw(8)")
        p.keyboard.up("w")
        p.keyboard.up("c")
        check("v.walker.spread>.5&&v.distance()<4.2")
        e("v.walker.reset(v.walker.ground.at(5,1));v.zoom=7;v.pitch=.25;v.yaw=-1.72")
        shot(name + "-shore")
        check("!v.globe.ship.visible")
        e("v.pitch=.05;v.yaw=-.95;v.zoom=3.7")
        shot(name + "-low")
        if name == "sun":
            # Close-up dome silhouette check proving PlanetBody matches Dew Island UE Dome bell flare
            e("v.walker.reset(v.walker.ground.at(0, 4));v.yaw=0.12;v.pitch=0.12;v.zoom=2.7;draw(18)")
            shot("slime-dome")
            # Verify continuous grass across the entire hillside + slime trail + grass parting
            e("v.walker.reset(v.walker.ground.at(2.5, 4.5));v.yaw=.42;v.pitch=.38;v.zoom=6.5;draw(4)")
            p.keyboard.press("3")
            p.keyboard.down("w")
            e("draw(18)")
            p.keyboard.up("w")
            check("v.fx.trail.stampsEmitted>0&&v.fx.meadow.foot.w>.4")
            shot("sun-trail", 2)
            # Verify Fire contact flames & Volt grounded arcs
            p.keyboard.press("2")
            e("draw(6)")
            shot("sun-fire", 2)
            p.keyboard.press("4")
            e("draw(4)")
            shot("sun-volt", 2)
            p.keyboard.press("1")
            # Verify water entry splash crown, droplets & spherical contact ripples
            e("v.walker.reset(v.walker.ground.at(8.2, -16));v.yaw=-1.1;v.pitch=.34;v.zoom=6.2;draw(4)")
            p.keyboard.down("d")
            e("draw(18)")
            p.keyboard.up("d")
            e("v.fx.water.splash(v.walker.n, 4.5, v.time);draw(3)")
            check("v.fx.ripples.count>0")
            shot("sun-splash", 2)
            # Verify classic vs watercolor style switch works without shader errors
            e("window.__homeCalib?.setStyle('classic');draw(3)")
            shot("sun-classic", 2)
            e("window.__homeCalib?.setStyle('watercolor');draw(3)")
        e("v.zoom=v.walker.ground.r*3.6;v.pitch=.6")
        shot(name + "-globe")
        e("v.yaw=1.35;v.pitch=.26")
        shot(name + "-side")
        e(
            "v.walker.reset(v.walker.ground.at(11,-18));v.zoom=3.3;v.pitch=.04;v.yaw=0;v.walker.alt=-1.65"
        )
        p.keyboard.down("c")
        shot(name + "-water", 3)
        p.keyboard.up("c")
        check("v.walker.wet")
        click("dock")
        check("v.distance()<4.1")
        if i == 0:
            p.keyboard.press("2")
            check("s.element===2")
            p.keyboard.press("1")
            p.keyboard.press("F3")
            check("g.ui.immersive")
            p.keyboard.press("F3")
            p.keyboard.press("m")
            check("v.atlasUI.dialog.open")
            p.keyboard.press("m")
            e("v.native.act('orbit')")
            check("v.zoom>90")
            e("draw(2)")
            p.mouse.move(576, 360)
            p.mouse.down()
            p.mouse.move(576, 70, steps=10)
            p.mouse.up()
            e("draw(2)")
            check("v.pitch<-0.4&&v.camera.position.y<-20")
            e("v.native.act('orbit')")
            p.keyboard.press("b")
            check("g.life.dexOpen")
            p.keyboard.press("b")
            check("!g.life.dexOpen")
            click("fish")
            check("g.life.dexOpen")
            shot("journal")
            p.keyboard.press("Escape")
            check("!g.life.dexOpen")
            p.set_viewport_size({"width": 390, "height": 844})
            p.wait_for_timeout(2400)
            shot("touch")
            p.locator("#game-ui [data-act=quick-menu]:visible").tap()
            shot("travel-menu")
            p.keyboard.press("F2")
            p.keyboard.press("F1")
            shot("travel-guide")
            p.keyboard.press("F1")
            p.locator("#game-ui [data-act=guide]:visible").first.tap()
            check("v.help")
            click("help")
            for width, height in [(390, 844), (844, 390)]:
                p.set_viewport_size(dict(width=width, height=height))
                e("draw()")
                help_test()
                buttons = p.locator(".form-controls .form-jump:visible")
                assert buttons.count() == 3
                boxes = sorted(
                    [btn.bounding_box() for btn in buttons.all()], key=lambda r: r["x"]
                )
                assert all(
                    x["x"] + x["width"] <= y["x"] for x, y in zip(boxes, boxes[1:])
                ), boxes
                pad = p.locator(".form-stick:visible").bounding_box()
                assert pad
                x, y = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2
                touch = p.context.new_cdp_session(p)
                e("window.oldPos=v.walker.n.clone()")
                for kind, dy in [("touchStart", 0), ("touchMove", -35)]:
                    touch.send(
                        "Input.dispatchTouchEvent",
                        dict(type=kind, touchPoints=[dict(x=x, y=y + dy)]),
                    )
                e("draw(7)")
                check("oldPos.distanceTo(v.walker.n)>.006")
                touch.send(
                    "Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[])
                )
                touch.detach()
                p.locator(
                    ".form-controls .form-jump:not(.planet-flatten):not(.form-dash)"
                ).tap(timeout=3000)
                e("draw(2)")
                check("v.walker.vy>0")
                e("v.action('dock');draw()")
            p.set_viewport_size({"width": 1152, "height": 720})
        report[name] = e(
            """async()=>{let times=[];for(let i=0;i<12;i++){let t=performance.now();a.step(.017);a.renderer.getContext().finish();times.push(performance.now()-t);await new Promise(r=>setTimeout(r,1))}let frames=[];for(let i=0;i<75;i++){await new Promise(r=>requestAnimationFrame(r));frames.push(performance.now());a.step(1/60)}return {headlessFps:60000/(frames[74]-frames[14]),ms:times,particles:v.body.frame.particleCount,vertices:v.body.frame.count,trees:v.walker.ground.trees.length,geometries:a.renderer.info.memory.geometries}}"""
        )
        report[name]["rayErrorsMetres"] = rays
        click("chart")
        wait("chart")
        e("draw(2)")
    click("home")
    e("draw(3)")
    check(
        "v.phase==='home'&&!s.inputLock&&v.data.launched&&Object.keys(v.data.visits).length===3&&!v.body&&!v.scene"
    )
    check(
        "JSON.parse(localStorage.getItem('slimefable.web.save.v1')).starTravel.last==='ice'"
    )
    e("g.interact()")
    p.keyboard.press("f")
    click("continue")
    wait("landing")
    e("v.elapsed=6;draw(3)")
    wait("walk")
    check("v.walker.ground.p.id==='ice'")
    click("home")
    e("g.interact()")
    p.keyboard.press("f")
    click("go")
    wait("launch")
    click("chart")
    wait("chart")
    e("v.fail('QA simulated load failure')")
    wait("error")
    click("home")
    check("!v.active&&!v.scene&&!s.inputLock")
    errors.remove("QA simulated load failure")
    report["errors"] = errors
    report["renderer"] = e(
        "()=>{let gl=a.renderer.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}"
    )
    (out / "star-results.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8"
    )
    print(report, flush=True)
    assert not errors
    b.close()
