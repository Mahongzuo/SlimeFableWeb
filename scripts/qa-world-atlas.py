"""Run only in a disposable headless context. No desktop input or pointer lock."""

import sys, json, time, base64, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright

probe = "--probe" in sys.argv
covers_only = "--covers-only" in sys.argv
out = Path("qa/evidence/world-atlas") / ("probe" if probe else ".")
out.mkdir(parents=True, exist_ok=True)
base = sys.argv[1]
errors = []

if covers_only:
    art = Path("public/atlas-art")
    art.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            channel="chrome", headless=True, args=["--ignore-gpu-blocklist", "--enable-unsafe-webgpu"]
        )
        for n in map(int, [x for x in sys.argv[2:] if x.isdigit()] or range(1, 6)):
            specs = []
            for f in sorted(Path("src/world-atlas/series/world-slices").glob(f"vol0{n}-*/regions/*/region.ts")):
                data = json.JSONDecoder().raw_decode("{" + f.read_text(encoding="utf8").split("...{", 1)[1])[0]
                specs.append(data)
            specs.sort(key=lambda d: d["i"])
            assert len(specs) == 8, (n, len(specs))
            p = b.new_page(viewport=dict(width=1440, height=900))
            p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
            p.on("pageerror", lambda exc: errors.append(str(exc)[:400]))
            p.route(
                "**/atlas-cover.html",
                lambda route: route.fulfill(
                    body='<style>html,body,iframe{margin:0;padding:0;width:1440px;height:900px;border:0;overflow:hidden}</style><iframe></iframe>',
                    content_type="text/html",
                ),
            )
            p.goto(base.rstrip("/") + "/atlas-cover.html", wait_until="domcontentloaded")
            p.evaluate(
                """async n => {
                    const m = await import('/atlas/vol' + n + '.js');
                    window.st = await m.mount(document.querySelector('iframe'), false);
                }""",
                n,
            )
            frame = p.frames[1]
            # 1. Full disc overview framed generously for 16:10 volume cards.
            disc_b64 = frame.evaluate(
                """n => {
                    const st = window.stage, c = st.camera;
                    st.poseWedges(st.world.wedges, 20, true);
                    c.position.set(0, n === 5 ? 6100 : 3850, n === 5 ? 5880 : 3720);
                    c.up.set(0, 1, 0);
                    c.lookAt(0, -140, 0);
                    c.fov = 45;
                    c.aspect = 1440 / 900;
                    c.updateProjectionMatrix();
                    st.world.forceShadow = true;
                    st.drawFrame(20);
                    const el = document.createElement('canvas');
                    el.width = 960;
                    el.height = 600;
                    el.getContext('2d').drawImage(st.renderer.domElement, 0, 0, 960, 600);
                    return el.toDataURL('image/webp', 0.90).split(',')[1];
                }""",
                n,
            )
            (art / f"{n}-disc.webp").write_bytes(base64.b64decode(disc_b64))
            # 2. Clean landmark cover for each of the 8 regions at exact 16:10.
            for spec in specs:
                reg_b64 = frame.evaluate(
                    """([n, spec]) => {
                        const st = window.stage;
                        st.camera.aspect = 1440 / 900;
                        const v0 = n === 5 ? (st.views(spec.i).find(v => v?.p && v?.l) ?? null) : null;
                        window.debugView({
                            w: spec.i,
                            p: v0 ? v0.p : spec.eye,
                            l: v0 ? v0.l : spec.target,
                            t: 20,
                            fov: v0?.fov ?? 50,
                        });
                        const el = document.createElement('canvas');
                        el.width = 960;
                        el.height = 600;
                        el.getContext('2d').drawImage(st.renderer.domElement, 0, 0, 960, 600);
                        return el.toDataURL('image/webp', 0.90).split(',')[1];
                    }""",
                    [n, spec],
                )
                (art / f"{n}-{spec['i']}.webp").write_bytes(base64.b64decode(reg_b64))
            print("covers vol", n, "OK", flush=True)
            p.close()
        b.close()
    if errors:
        raise AssertionError(errors[:3])
    sys.exit(0)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome", headless=True, args=["--ignore-gpu-blocklist", "--enable-unsafe-webgpu"]
    )
    p = b.new_page(viewport=dict(width=1440, height=900))

    def error(e):
        if len(errors) < 30:
            print("ERROR", str(e)[:1300], flush=True)
        errors.append(str(e)[:1300])

    p.on("pageerror", lambda exc: error(exc.stack or str(exc)))
    p.on(
        "console",
        lambda m: error(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None,
    )
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))"""
    )
    p.goto(base, wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e("Object.assign(window,{a:__game.atlas,s:__slime,g:__game});g.historyMap.show()")
    p.locator("[data-region=world-atlas]").click(timeout=12000)
    p.screenshot(path=out / "book.png")
    for n in map(int, [x for x in sys.argv[2:] if x.isdigit()] or range(1, 6)):
        start = time.time()
        if not e("a.book.dialog.open"):
            e("a.book.open()")
        e("a.book.r=undefined;a.book.v=0;a.book.paint()")
        p.locator(".wa-card").nth(n - 1).click()
        p.locator(".wa-card").first.click()
        e("window.first=a.book.r")
        p.locator(".wa-go").click()
        p.wait_for_function("!a.loading", timeout=240000)
        elapsed = time.time() - start
        print("loaded", n, elapsed, e("[a.active,a.region?.id,a.frame?.contentWindow.GPU]"), flush=True)
        if not e("a.active"):
            raise AssertionError("volume entry failed")
        p.wait_for_timeout(1500)
        print(
            e(
                "[s.position,s.renderer.mesh.geometry.drawRange,a.terrain.sites.slice(0,4).map(x=>[x.valid,x.land]),a.terrain.cells.length]"
            ),
            flush=True,
        )
        p.screenshot(path=out / f"vol{n}.png")
        art = Path("public/atlas-art")
        art.mkdir(exist_ok=True)

        def cover(key, disc):
            data = e(
                """disc=>{const st=a.stage,c=st.camera,prev=st.spectate;st.spectate=true;for(const m of a.models.values())m.root.visible=false;if(disc){st.poseWedges(st.world.wedges,20,true);c.position.set(0,first.n===5?6100:3850,first.n===5?5880:3720);c.up.set(0,1,0);c.lookAt(0,-140,0);c.fov=45;c.updateProjectionMatrix();st.world.forceShadow=true;st.drawFrame(20)}else{const v0=r.n===5?(st.views(r.i).find(v=>v?.p&&v?.l)??null):null;a.frame.contentWindow.debugView({w:r.i,p:v0?v0.p:r.eye,l:v0?v0.l:r.target,t:20,fov:v0?.fov??50})}const el=document.createElement('canvas');el.width=960;el.height=600;el.getContext('2d').drawImage(st.renderer.domElement,0,0,960,600);for(const m of a.models.values())m.root.visible=true;st.spectate=prev;return el.toDataURL('image/webp',.90)}""",
                disc,
            )
            (art / f"{n}-{key}.webp").write_bytes(base64.b64decode(data.split(",")[1]))

        if "--covers" in sys.argv:
            cover("disc", True)
            e("a.watch(-1)")
        rows = []
        for i in range(8):
            e(
                """i=>{a.book.open();a.book.r=undefined;a.book.v=first.n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();window.r=a.book.r;a.book.close();return a.go(r,r.points[0])}""",
                i,
            )
            p.wait_for_timeout(320 if probe else 940)
            if not e("a.active"):
                break
            row = e(
                """()=>({id:r.id,pos:s.position,ground:s.world.support(s.position[0],s.position[2],s.position[1]),anchors:a.terrain.sites.filter(q=>q.p.kind!=='poi').map(q=>({key:q.p.key,valid:q.valid,land:q.land,base:[q.x,q.y,q.z]})),triangles:s.world.definition.triangles.length/9})"""
            )
            row["loadSeconds"] = round(elapsed, 2)
            row["bundle"] = hashlib.sha256(Path(f"dist/atlas/vol{n}.js").read_bytes()).hexdigest()
            row["heapMiB"] = round(e("performance.memory.usedJSHeapSize/1048576"), 1)
            row["drift"] = e(
                """()=>{const st=a.stage,q=a.terrain.sites[0],o=a.models.get(q).root,g=o.parent,v=new st.T.Vector3(),p=new st.T.Vector3(...s.position),expected=p.distanceTo(o.position);let max=0
    for(let t=0;t<=120;t+=2){st.poseWedges(st.world.wedges,t,false);g.updateWorldMatrix(true,false);const d=o.getWorldPosition(v).distanceTo(p.clone().applyMatrix4(g.matrixWorld));max=Math.max(max,Math.abs(d-expected))}
    st.poseWedges(st.world.wedges,a.time,false);return max}"""
            )
            assert row["drift"] < 1e-6
            row["plot"] = e("a.local.plot?.land??null")
            row["renderVertices"] = e("s.renderer.mesh.geometry.drawRange.count")
            rows.append(row)
            if not probe:
                p.screenshot(path=out / f"gate-{n}-{i}.jpg", quality=84)
                e("a.watch(0)")
                p.wait_for_timeout(350)
                if "--covers" in sys.argv:
                    cover(i, False)
                p.screenshot(path=out / f"view-{n}-{i}.jpg", quality=84)
                e("a.watch(-1)")
                # Identical time and lens. This baseline disables game additions in the imported renderer.
                p.wait_for_timeout(220)
                pair = e(
                    """()=>[true,false].map(plain=>{const st=a.stage;st.spectate=plain;for(const model of a.models.values())model.root.visible=!plain;st.world.forceShadow=true;st.drawFrame(st.clock);const c=document.createElement('canvas');c.width=960;c.height=600;c.getContext('2d').drawImage(st.renderer.domElement,0,0,c.width,c.height);return c.toDataURL('image/webp',.87)})"""
                )
                for key, data in zip(["scene", "integrated"], pair):
                    (out / f"{key}-{n}-{i}.webp").write_bytes(base64.b64decode(data.split(",")[1]))
            for j in range(len(row["anchors"])):
                result = e(
                    """async j=>{const q=a.terrain.sites.filter(q=>q.p.kind!=='poi')[j];if(!q.valid)return {ok:false,error:'no candidate'}
     const draw=a.stage.drawFrame;a.stage.drawFrame=()=>{};try{if(j){a.move(q.land);for(let k=0;k<15&&!a.unlocked(r,q.p);k++)a.tick(.034)}
     if(!a.unlocked(r,q.p))return {ok:false,error:'not activated',position:s.position,grounded:s.grounded,swimming:s.swimming,site:[q.x,q.y,q.z]}
     await a.go(r,q.p);for(let k=0;k<9;k++)a.tick(.034)
     }finally{a.stage.drawFrame=draw}const [x,y,z]=s.position,h=s.world.support(x,z,y,true),water=s.world.fluid(x,z),head=s.world.cast([x,y+.15,z],[x,y+1.65,z],.06)
     return {ok:h!=null&&Math.abs(y-h)<.2&&!head&&(water===null||water<=y+.04)&&Math.hypot(x-q.land[0],z-q.land[2])<1.5,ground:h,water,head:!!head,position:s.position}}""",
                    j,
                )
                row["anchors"][j]["check"] = result
                if "--sites" in sys.argv and result["ok"]:
                    p.wait_for_timeout(620)
                    p.screenshot(path=out / f"sites/arrival-{n}-{i}-{j}.jpg", quality=82)
            print(row["id"], [q["check"]["ok"] for q in row["anchors"]], row["plot"], flush=True)
            (out / f"vol{n}.json").write_text(json.dumps(rows, indent=2))
        (out / f"vol{n}.json").write_text(json.dumps(rows, indent=2))
    e("a.home()")
    p.wait_for_timeout(700)
    print("home", e("[g.state,s.position,a.active]"), flush=True)
    b.close()
    if errors:
        raise AssertionError(errors[:2])
    for n in map(int, [x for x in sys.argv[2:] if x.isdigit()] or range(1, 6)):
        rows = json.loads((out / f"vol{n}.json").read_text())
        assert len(rows) == 8 and all(
            r["plot"]
            and r["renderVertices"]
            and len(r["anchors"]) >= 4
            and all(q["check"]["ok"] for q in r["anchors"])
            for r in rows
        ), n
