"""Isolated production regression for spherical construction and POI prompts."""

from pathlib import Path
import os
from playwright.sync_api import sync_playwright
import sys, json

out = Path(__file__).resolve().parents[1] / "qa/evidence/star-building"
if "--preview" in sys.argv:
    out = out / "preview"
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome", headless=True, args=["--ignore-gpu-blocklist"]
    )
    p = b.new_page(viewport={"width": 1280, "height": 800}, has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda ex: (errors.append(str(ex)), print(ex)))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.getItem('slimefable.web.save.v1')||localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))"""
    )
    p.goto(
        os.getenv("STAR_QA_URL", "http://127.0.0.1:5180/"),
        wait_until="domcontentloaded",
    )
    e = p.evaluate

    def shot(name):
        p.screenshot(path=out / (name + ".jpg"), quality=90)

    def start():
        p.wait_for_function(
            "window.__slime?.ready&&__game.state==='play'", timeout=180000
        )
        later = p.get_by_text("暂时不养", exact=True)
        if later.is_visible():
            later.click()
        e(
            """async()=>{Object.assign(window,{a:__app,v:__game.stars});await v.pad.ready;a.renderer.setAnimationLoop(null);
    window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,20))}};
    window.jumpSite=async id=>{let s=v.field.sites.find(b=>b.id===id);v.walker.reset(v.walker.n.clone().fromArray(s.n));v.zoom=6;await draw()};
    window.land=async id=>{v.open();v.atlasUI.open(id);let p=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(p);v.elapsed=5.99;await draw(4);window.f=v.field};await draw()}"""
        )

        e(
            """()=>{window.findSpot=()=>{let b=f.builder;for(let y=155;y<740;y+=30)for(let x=140;x<1180;x+=33){
     if(!document.elementFromPoint(x,y)?.classList.contains('planet-build-view'))continue;
     b.point(x,y,false);if(document.querySelector('#build-ui .b-status').textContent.startsWith('可放置'))return [x,y]
     }};window.screenOf=n=>{const p=f.g.point(f.w.n.clone().fromArray(n)).project(v.camera);return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]}}"""
        )

    start()
    if "--worlds" in sys.argv:
        import re

        ids = re.findall(
            r"    id: '([^']+)',\s+name: '[^']+星',",
            (Path(__file__).resolve().parents[1] / "src/star/catalog.ts").read_text(
                encoding="utf8"
            ),
        )
        assert len(ids) == 30
        rows = []
        e(
            """()=>{const T=v.ctx.THREE;window.measure=(site,width,depth)=>{
          const obj=f.objects.find(o=>o.site===site).node,mesh=f.groundWorks.land;
          let err=0,change=0;
          for(let x of [-.49,0,.49])for(let z of [-.49,0,.49]){
            const point=new T.Vector3(width*x,0,depth*z).applyQuaternion(obj.quaternion).add(obj.position),n=point.clone().normalize();
            const hit=new T.Raycaster(n.clone().multiplyScalar(f.g.r+30),n.clone().negate()).intersectObject(mesh,false)[0];
            err=Math.max(err,hit.point.distanceTo(point),f.g.point(n).distanceTo(point));
            change=Math.max(change,Math.abs(f.g.naturalHeight(n)-f.g.height(n)))
          }
          return {err,change}
        };
        window.put=(id)=>{let b=f.builder;b.choose(id);b.yaw=.57;
          for(let j=0;j<4000;j++){
           const n=j<400?new T.Vector3(Math.cos(j*2.4)*(5+j*.11),f.g.r,Math.sin(j*2.4)*(5+j*.11)).normalize():new T.Vector3().setFromSphericalCoords(1,Math.acos(1-2*(j-400)/3600),j*2.4);
           let next=b.candidate(n);if(typeof next!=='string'){b.commit(next);return true}
          }return false}
        }"""
        )
        for i, pid in enumerate(ids):
            print("grading", pid, flush=True)
            e("id=>land(id)", pid)
            e("f.l.coins=2000;f.builder.open();draw()")
            assert e("put('farm-bed-wood')"), pid
            assert e("put('build-thatch')"), pid
            e("draw(4)")
            row = e(
                "({bed:measure(f.s.built[0],2.6,1.9),house:measure(f.s.built[1],3.8,3.4)})"
            )
            assert max(row[k]["err"] for k in ["bed", "house"]) < 0.001, (pid, row)
            if i < 3:
                e(
                    "f.builder.center.fromArray(f.s.built[1].n);f.builder.basis.setFromUnitVectors(f.w.n.clone().set(0,1,0),f.builder.center);f.builder.zoom=13;draw(6)"
                )
                p.wait_for_timeout(350)
                for pitch, z, label in [
                    (0.52, 12, "house"),
                    (0.14, 9, "side"),
                    (0.84, 28, "far"),
                ]:
                    e(
                        f"f.builder.pitch={pitch};f.builder.zoom={z};f.builder.angle+=.54;draw(4)"
                    )
                    shot(pid + "-" + label)
            assert e(
                """()=>{const b=f.s.built[1],n=f.w.n.clone().fromArray(b.n);f.builder.remove(b);return Math.abs(f.g.naturalHeight(n)-f.g.height(n))<1e-7}"""
            )
            e("f.builder.close();v.home();draw()")
            rows.append(dict(id=pid, **row))
            (out / "grading.json").write_text(
                json.dumps(
                    dict(
                        rows=rows,
                        errors=errors,
                        build=e("[...document.scripts].map(x=>x.src).filter(Boolean)"),
                    ),
                    indent=2,
                ),
                encoding="utf8",
            )
        assert not errors, errors
        print("30 surfaces passed", flush=True)
        b.close()
        sys.exit(0)
    e("land('sun')")
    prompts = {}
    assert e("f.sites.every(site=>site.id!=='arena')")
    for site in ["farm", "fish"]:
        e('jumpSite("' + site + '")')
        count = e(
            """async()=>{let n=0,el=document.querySelector('#game-ui .prompt'),o=new MutationObserver(ms=>n+=ms.filter(m=>m.type==='childList').length);o.observe(el,{childList:true});await draw(45);o.disconnect();return [n,el.innerText]}"""
        )
        print(site, count, flush=True)
        prompts[site] = dict(frames=45, replacements=count[0], text=count[1])
        if "--before" not in sys.argv:
            assert count[0] <= 1 and count[1]
        if site == "fish":
            shot("before" if "--before" in sys.argv else "stable")
    if "--before" in sys.argv:
        sys.exit(0)

    e("jumpSite('farm')")
    p.keyboard.press("f")
    shot("picker")
    p.locator('[data-pick="seed-radish"]').first.click()
    assert e("!!f.l.plots['planet/sun/farm']?.watered")
    e(
        "Object.assign(f.l.plots['planet/sun/farm'],{grown:1e12,ripeSince:Date.now(),pollinated:true});draw(15)"
    )
    shot("ripe")
    p.keyboard.press("f")
    assert e("!f.l.plots['planet/sun/farm']")
    e("f.l.coins=2000;f.l.home.level=10")
    p.keyboard.press("v")
    e("draw()")
    shot("dock")
    assert e("f.builder.active")
    p.locator("[data-studio=seeds]").click()
    assert p.locator(".seed-shop [data-buy]").first.is_visible()
    p.locator(".seed-shop [data-sclose]").click()
    p.locator("[data-item=farm-bed-large]").click()
    p.keyboard.press("q")
    xy = e("findSpot()")
    print("spot", xy, flush=True)
    assert xy
    p.mouse.move(*xy)
    e("draw()")
    p.keyboard.press("e")
    assert e("!!f.builder.ghost")
    p.keyboard.press("q")
    shot("preview")
    p.mouse.click(*xy)
    e("draw()")
    assert e("f.s.built[0]?.asset==='farm-bed-large'")
    p.keyboard.press("Control+z")
    assert e("!f.s.built.length")
    p.keyboard.press("Control+y")
    assert e("f.s.built.length===1")
    p.locator("[data-studio=selectTool]").click()
    p.mouse.click(*e("screenOf(f.s.built[0].n)"))
    assert e("!!f.builder.old")
    angle = p.locator("#build-ui [data-studio-field=yaw]")
    angle.fill("30")
    angle.blur()
    assert e("Math.abs(f.s.built[0].yaw-Math.PI/6)<1e-7")
    e("draw(4)")
    shot("inspector")
    p.locator("#build-ui [data-studio=duplicate]").click()
    e("draw()")
    assert e(
        "!f.builder.old && f.builder.item==='farm-bed-large' && Math.abs(f.builder.yaw-Math.PI/6)<1e-7"
    )
    p.locator("[data-studio=selectTool]").click()
    p.mouse.click(*e("screenOf(f.s.built[0].n)"))
    assert e("!!f.builder.old"), e(
        "[f.builder.mode,screenOf(f.s.built[0].n),document.elementFromPoint(...screenOf(f.s.built[0].n)).className,document.querySelector('#build-ui .b-status').textContent]"
    )
    xy = e("findSpot()")
    p.mouse.click(*xy)
    assert e("f.s.built.length===1")
    p.keyboard.press("v")
    e("jumpSite(f.s.built[0].id)")
    p.keyboard.press("f")
    p.locator('[data-pick="seed-radish"]').first.click()
    e(
        "Object.assign(f.l.plots[f.key(f.s.built[0])],{grown:1e12,ripeSince:Date.now(),pollinated:true});draw(15)"
    )
    assert e("f.farms.plots.get(f.key(f.s.built[0])).bodyMesh.count===15")
    for pitch, zoom, k in [(0.52, 9, "normal"), (0.09, 7, "low"), (0.81, 26, "far")]:
        e(f"v.pitch={pitch};v.zoom={zoom};v.yaw+=.56;draw(5)")
        shot(k)
    p.keyboard.press("f")
    assert e("!f.l.plots[f.key(f.s.built[0])]")
    e("v.home();draw()")
    p.reload(wait_until="domcontentloaded")
    start()
    e("land('sun')")
    assert e("f.s.built[0].asset==='farm-bed-large'")
    e("jumpSite('farm')")
    p.keyboard.press("v")
    e("draw()")
    p.keyboard.press("F1")
    assert e("f.builder.help.open")
    p.keyboard.press("F1")
    for w, h in [(844, 390), (390, 844)]:
        p.set_viewport_size(dict(width=w, height=h))
        e("draw()")
        shot("touch-" + str(w))
        p.locator("#build-ui [data-studio=help]:visible").first.tap()
        assert e("f.builder.help.open")
        p.locator("dialog[open] button").first.tap()
        assert not e("f.builder.help.open")
    p.set_viewport_size(dict(width=1280, height=800))
    e("f.builder.remove(f.s.built[0]);draw()")
    assert e("!f.s.built.length")
    # A touch placement uses the same ground ray and ownership rules.
    e("f.l.home.level=10;f.builder.choose('farm-bed-stone');draw()")
    xy = e("findSpot()")
    assert xy
    p.touchscreen.tap(*xy)
    assert e(
        "f.s.built[0]?.asset==='farm-bed-stone' && f.farms.plots.get(f.key(f.s.built[0])).spec.noWeeds"
    )
    e("f.builder.remove(f.s.built[0]);draw()")
    p.locator("[data-cat=preset]").click()
    p.locator("[data-preset=preset-artisan-yard]").click()
    assert e(
        """()=>{let b=f.builder;
      for(let j=0;j<4500;j++){
        let n=f.w.n.clone().setFromSphericalCoords(1,Math.acos(1-2*j/4500),j*2.4), next=b.candidate(n);
        if(typeof next==='string')continue;
        b.commit(next);b.center.copy(n);b.basis.setFromUnitVectors(n.clone().set(0,1,0),n);return f.s.built.length===4
      }return false}"""
    )
    e("draw(4)")
    shot("preset")
    p.keyboard.press("Control+z")
    assert e("!f.s.built.length")
    p.keyboard.press("v")
    e("v.home();draw()")
    p.keyboard.press("v")
    e("draw()")
    assert e("__game.state==='build'&&__game.builder.active")
    assert p.locator("#build-ui [data-cat=expand]").is_visible()
    shot("home-restored")
    p.keyboard.press("v")
    assert not errors, errors
    (out / "interaction.json").write_text(
        json.dumps(
            dict(
                prompts=prompts,
                errors=errors,
                build=e("[...document.scripts].map(x=>x.src).filter(Boolean)"),
            ),
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf8",
    )
    print("passed", flush=True)
    b.close()
