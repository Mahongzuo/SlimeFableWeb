"""Headless workshop acceptance. Only disposable local browser profiles are used."""

from pathlib import Path
import os
import sys, json, time
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/build-upgrade/doors")
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
    )
    p = browser.new_page(viewport={"width": 1344, "height": 810}, has_touch=True)
    p.set_default_timeout(35000)
    # Stage an immutable copy of the game modules in case another workspace rebuild finishes mid-run.
    bundles = {f.name: f.read_bytes() for f in Path("dist/assets").glob("*.js")}
    index = Path("dist/index.html").read_bytes()

    def module(route):
        name = route.request.url.split("/")[-1].split("?")[0]
        if name in bundles:
            route.fulfill(body=bundles[name], content_type="text/javascript")
        else:
            route.continue_()

    p.route("**/assets/*.js", module)
    p.route(
        os.environ.get("HOUSE_URL", "http://127.0.0.1:5180/"),
        lambda r: r.fulfill(body=index, content_type="text/html"),
    )
    p.route_web_socket("**/*", lambda ws: None)
    errors = []
    p.on(
        "response",
        lambda r: (
            print("asset", r.status, r.url[:160], flush=True)
            if r.status >= 400
            else None
        ),
    )
    p.on(
        "pageerror",
        lambda e: (errors.append(str(e)), print("PAGE", e.stack, flush=True)),
    )
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:650,homeWeather:'clear',quality:'low'}))""".replace(
            "'zh-CN'", "'en'" if "--en" in sys.argv else "'zh-CN'"
        )
    )
    e = p.evaluate

    def shot(name):
        p.screenshot(path=out / (name + ".jpg"), quality=89, timeout=60000)

    def act(key):
        p.locator('.house-workshop [data-op="' + key + '"]').first.click()

    def start():
        for _ in range(5):
            response = p.goto(
                os.environ.get("HOUSE_URL", "http://127.0.0.1:5180/"),
                wait_until="domcontentloaded",
                timeout=120000,
            )
            if response.ok:
                break
            time.sleep(2)
        assert response.ok
        p.wait_for_function(
            "window.__slime?.ready&&__game.state==='play'", timeout=200000
        )
        later = p.get_by_text("暂时不养", exact=True)
        if "--en" in sys.argv:
            import re

            later = p.get_by_text(
                re.compile("^(Not now|Later|Maybe later|Skip|No thanks|Not yet)$", re.I)
            ).first
        if later.is_visible():
            later.click()
        e(
            """()=>{window.g=__game;window.a=__app;window.b=g.builder;window.life=g.save.data.life;
    a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}}}"""
        )

    fixture = out / "legacy.json"
    if "--legacy" not in sys.argv:
        save = fixture.read_text(encoding="utf8")
        p.add_init_script(
            "localStorage.setItem('slimefable.web.save.v1'," + json.dumps(save) + ")"
        )
    start()

    print(
        "ready",
        e(
            "performance.getEntriesByType('resource').map(t=>t.name.split('/').at(-1)).filter(t=>/^home-.+js$/.test(t))"
        ),
        flush=True,
    )
    if "--legacy" in sys.argv:
        p.keyboard.press("v")
        print(
            "lot",
            e(
                """async()=>{life.home.creative=true; if(!b.confirmExpand('tile_-2_2'))throw Error('no lot');await draw();
  const [x,_,z]=b.camFocus;
  b.studioAction('house'); const w=b.workshop;w.pos.set(x,b.host.ground(x,z),z);
  Object.assign(w.d,{width:12,depth:10,height:3.2,floors:2,partition:50,passage:55,porch:false});
  w.refresh();if(w.issue())throw Error(w.issue());w.action('save');w.action('confirm');await draw();
  g.save.write();
  return [x,z,life.home.placed.find(t=>t.house)]}"""
            ),
        )
        data = e("JSON.parse(localStorage.getItem('slimefable.web.save.v1'))")
        assert any(t.get("house") for t in data["life"]["home"]["placed"])
        # Only the synthetic building lot, blueprints and original counters are needed.
        saved = {k: data["life"][k] for k in ["home", "coins", "housePlans"]}
        fixture.write_text(
            json.dumps(
                dict(
                    v=data["v"],
                    life=saved,
                    homeWeather="clear",
                    homeClockMinute=650,
                    quality="low",
                ),
                ensure_ascii=False,
            ),
            encoding="utf8",
        )
        print("legacy fixture written")
        browser.close()
        sys.exit()

    tag = "-en" if "--en" in sys.argv else ""
    p.on(
        "console",
        lambda m: (
            errors.append([m.text[:300], m.location]) if m.type == "error" else None
        ),
    )
    old = json.loads(save)["life"]["home"]["placed"][0]
    current = e(
        """()=>{window.s=g.slime;window.H=life.home.placed.find(t=>t.house);
 window.model=()=>b.props.get(H.id).model;
 window.local=(x,y,z)=>[H.x+x,H.y+y,H.z+z];
 window.go=(x,z)=>s.teleport(local(x,.24,z));
 window.pose=null;
 a.ctx.onUpdate(()=>{if(pose){a.camera.position.fromArray(pose[0]);a.camera.lookAt(...pose[1]);a.camera.updateMatrixWorld()}});
 window.look=(x,y,z,tx,ty,tz)=>window.pose=[local(x,y,z),local(tx,ty,tz)];
 window.states=()=>model().doors.map(d=>+d.openness.toFixed(3));
 window.front=()=>model().doors.find(t=>t.opening.exterior&&t.opening.level===0);
 window.inner=()=>model().doors.find(t=>!t.opening.exterior&&t.opening.level===0);
 return H}"""
    )
    assert (
        old["house"] == current["house"]
        and old["id"] == current["id"]
        and current["paidShells"] == old["paidShells"]
    )
    print("existing house", e("model().doors.map(d=>[d.opening,d.sliding])"))
    e("go(3,9);look(1.6,1.85,9.1,0,1.42,5);draw(4)")
    e(
        """async()=>{for(let i=0;i<8;i++){
    const later=[...document.querySelectorAll('button')].find(t=>['暂时不养','Not yet'].includes(t.textContent.trim())&&t.getClientRects().length);
    if(later){later.click();await draw(3);break}
    await draw(2)
   }
   if(s.inputLock||b.active)throw Error('input locked')
 }"""
    )
    assert e("states().every(t=>t===0)&&states().length===3")
    shot("closed" + tag)
    e("look(-2.3,.78,8.6,0,1.48,5);draw(2)")
    shot("low" + tag)
    e("look(12,8,25,0,3,0);draw(2)")
    shot("far" + tag)
    e("go(.12,6.9);look(1.9,1.88,9.1,0,1.42,5);draw(4)")
    print("opening", e("states()"))
    assert e("front().openness>0&&front().openness<1")
    shot("opening" + tag)
    e("go(0,5.33);draw(4)")
    assert e("front().openness===1")
    shot("open" + tag)
    e("look(-2.3,.78,8.6,0,1.48,5);draw(2)")
    shot("open-low" + tag)
    e("draw(36)")
    assert e("front().openness===1")
    # Return before the closing motion finishes.
    e("go(3,9);draw(16)")
    assert e("front().openness===1")
    e("draw(17)")
    print("closing", e("states()"))
    assert e("front().openness>0&&front().openness<1")
    e("go(0,6.75);draw(10)")
    assert e("front().openness===1")
    e("go(0,8.5);draw(46)")
    assert e("front().openness===0")
    shot("closed-again" + tag)
    e(
        """()=>{window.walk=async(x,z)=>{
   let time=s.elapsed;
   for(let i=0;i<260;i++){
     const dx=H.x+x-s.position[0],dz=H.z+z-s.position[2];
     if(Math.hypot(dx,dz)<.075)break;
     s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);
     b.stepPlayer(g.player,time,.016)
   }
   s.keys.clear();for(let j=0;j<14;j++){s.movement(.016,time+=.016);b.stepPlayer(g.player,time,.016)}
   await draw(2);
   const [u,y,v]=s.position;
   if(Math.hypot(u-x-H.x,v-z-H.z)>.22)throw Error('blocked '+[x,z,u-H.x,v-H.z]);
   return [+(u-H.x).toFixed(2),+(v-H.z).toFixed(2),states()]
 }}"""
    )
    for x, z in [
        (0, 4.25),
        (-2.85, 4.25),
        (-2.85, -0.25),
        (-1.48, -0.25),
        (0.94, -0.25),
        (2.9, -0.25),
        (0.1, -0.25),
        (-2, -0.25),
        (-2, 4.3),
        (0, 4.3),
        (0, 7.8),
    ]:
        print("walk", e("walk(%s,%s)" % (x, z)))
        if x == -2.85 and z < 0:
            e("look(-3.4,1.55,1.9,0,1.32,-.25);draw(43)")
            shot("partition" + tag)
        if x == -1.48:
            e("draw(9)")
            assert e("inner().openness===1&&states()[2]===0")
            shot("partition-open" + tag)
        if x == 0 and z == 4.3:
            assert e("front().openness===1")
    e("window.pose=null")
    p.keyboard.press("v")
    e("b.selectedProp=H.id;b.studioAction('remodel')")
    p.locator(".house-workshop").wait_for()
    for width, height in [(390, 844), (844, 390), (1280, 720)]:
        p.set_viewport_size(dict(width=width, height=height))
        e("draw(2)")
        p.keyboard.press("F1")
        guide = p.locator(".house-guide[open]")
        assert ("automatically" if tag else "自动开门") in guide.inner_text()
        guide.evaluate("t=>t.scrollTop=t.scrollHeight")
        guide.locator("button").last.click()
        act("help")
        p.keyboard.press("F1")
        assert e("b.workshop.d.width===12")
    print("help and remodel OK")
    p.locator('.house-workshop [data-key="style"]').select_option("3")
    assert e(
        "b.workshop.preview.doors.every(d=>d.sliding)&&b.workshop.preview.doors.length>0"
    )
    act("undo")
    assert e("!b.workshop.preview.doors[0].sliding")
    act("redo")
    act("confirm")
    e("draw(3)")
    assert e("!b.workshop&&model().doors.every(d=>d.sliding)")
    e("b.restore(false)")
    assert e("!front().sliding")
    e("b.restore(true)")
    assert e("front().sliding")
    print("remodel undo and redo OK")
    p.keyboard.press("v")
    e("go(3,9);look(1.85,1.72,9.25,0,1.35,5);draw(5)")
    shot("modern" + tag)
    e("go(0,6.91);draw(4)")
    shot("sliding" + tag)
    e("go(0,5.28);draw(4)")
    shot("slid" + tag)
    assert e("front().openness===1")
    e("go(3,9);draw(45)")
    assert e("front().openness===0")
    print("automatic doors and sliding with original ID OK", errors)
    e("window.pose=null")
    p.keyboard.press("v")
    e(
        """()=>{b.studioAction('house');const w=b.workshop;
 Object.assign(w.d,{width:5,depth:5,floors:1,partition:0,porch:false});
 for(let j=0;j<40;j++)for(let k=0;k<40;k++){
   const x=H.x+(k%2?1:-1)*Math.ceil(k/2),z=H.z+(j%2?1:-1)*Math.ceil(j/2);
   w.pos.set(x,b.host.ground(x,z),z);
   if(!w.issue()){w.refresh();w.action('confirm');return}
 }
 throw Error('no room for second house')}"""
    )
    assert e("!b.workshop&&life.home.placed.filter(p=>p.house).length===2")
    p.keyboard.press("v")
    e("window.H=life.home.placed.find(t=>t.house&&t.id!==H.id);go(0,2.82);draw(4)")
    assert e("front().openness===1")
    print("second house auto-open OK")
    assert not errors
    browser.close()
