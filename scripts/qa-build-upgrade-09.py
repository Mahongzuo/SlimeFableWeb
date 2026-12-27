"""Headless workshop acceptance. Only disposable local browser profiles are used."""

from pathlib import Path
import os
import sys, json, time
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/build-upgrade/interior")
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

    save = Path("qa/evidence/build-upgrade/doors/legacy.json").read_text(
        encoding="utf8"
    )
    p.add_init_script(
        "localStorage.setItem('slimefable.web.save.v1'," + json.dumps(save) + ")"
    )
    start()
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
    e("go(0,8.5);s.yaw=0;s.pitch=.22;draw(4)")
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
    e(
        """()=>{window.walk=async(x,z)=>{
   let time=s.elapsed;
   for(let i=0;i<260;i++){
     const dx=H.x+x-s.position[0],dz=H.z+z-s.position[2];
     if(Math.hypot(dx,dz)<.075)break;
     s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);s.camera(.016);
     b.stepPlayer(g.player,time,.016)
   }
   s.keys.clear();for(let j=0;j<14;j++){s.movement(.016,time+=.016);s.camera(.016);b.stepPlayer(g.player,time,.016)}
   await draw(2);
   const [u,y,v]=s.position;
   if(Math.hypot(u-x-H.x,v-z-H.z)>.22)throw Error('blocked '+[x,z,u-H.x,v-H.z]);
   return [+(u-H.x).toFixed(2),+(v-H.z).toFixed(2),states()]
 }}"""
    )
    e(
        """()=>{window.describeView=()=>({
 actor:s.position.map((v,i)=>+(v-local(0,0,0)[i]).toFixed(2)),
 eye:a.camera.position.toArray().map((v,i)=>+(v-local(0,0,0)[i]).toFixed(2)),
 doors:states(), visible:model().group.children.filter(o=>o.visible).length
 });window.whole=describeView().visible}"""
    )

    def check(name):
        state = e("describeView()")
        print(name, state)
        assert state["visible"] == e("whole")
        shot(name + tag)

    check("approach")
    e("walk(0,4.25)")
    check("entry")
    e("walk(-2.85,4.25)")
    e("walk(-2.85,-.25)")
    e("s.yaw=0;s.pitch=.21;draw(12)")
    check("room")
    e("walk(.94,-.25)")
    check("through")
    e("walk(2.9,-.25)")
    e("s.yaw=-Math.PI/2;s.arm=7;draw(48)")
    assert e("inner().openness===0&&describeView().eye[0]>.15")
    check("closed-partition")
    e("look(12,8,25,0,3,0);draw(2)")
    check("exterior")
    e("look(-9,1.2,14,0,3,0);draw(2)")
    check("exterior-low")
    e("window.pose=null;go(5.44,0);s.pitch=.19;s.yaw=Math.PI/2;draw(15)")
    check("wall")
    assert e("describeView().eye[0]<5.84&&describeView().eye[1]>1.5")
    e("s.teleport(local(3,3.44,0));s.pitch=.65;s.yaw=.1;draw(25)")
    check("upstairs")
    assert e("describeView().eye[1]<6.37&&describeView().eye[1]>3.5&&describeView().actor[1]<3.46")
    e("s.pitch=.23;s.arm=2.6;go(2.9,-.25);draw(5)")
    for x, z in [(-2, -0.25), (-2, 4.3), (0, 4.3), (0, 7.8)]:
        print("exit", e("walk(%s,%s)" % (x, z)))
    e("draw(44)")
    assert e("front().openness===0")
    check("outside")
    e("window.pose=null")
    p.keyboard.press("v")
    e("b.selectedProp=H.id;b.studioAction('remodel')")
    p.locator(".house-workshop").wait_for()
    for width, height in [(390, 844), (844, 390), (1280, 720)]:
        p.set_viewport_size(dict(width=width, height=height))
        e("draw(2)")
        p.keyboard.press("F1")
        guide = p.locator(".house-guide[open]")
        assert ("cutaway view" if tag else "屋顶和墙面保持完整") in guide.inner_text()
        guide.evaluate("t=>t.scrollTop=t.scrollHeight")
        guide.locator("button").last.click()
        act("help")
        p.keyboard.press("F1")
        assert e("b.workshop.d.width===12")
    print("help and remodel OK")

    def choice(k, v):
        p.locator('.house-workshop [data-key="' + k + '"]').select_option(str(v))

    def number(k, v):
        q = p.locator('.house-workshop [data-key="' + k + '"]')
        q.fill(str(v))
        q.press("Tab")

    number("partition", 0)
    choice("shape", 7)
    number("radius", 2.4)
    act("tab/1")
    choice("roof", 7)
    act("tab/2")
    act("floor/0")
    e("b.camYaw=.69;b.camPitch=.65;b.camDist=20;b.camFocus=local(0,1.1,0);draw(4)")
    shot("editor" + tag)
    act("confirm")
    e("draw(3)")
    p.keyboard.press("v")
    e(
        "window.H=life.home.placed.find(t=>t.house);s.arm=5;s.yaw=1.15;go(3.6,0);draw(10)"
    )
    assert e("H.house.design.round===2&&H.house.design.roof===7")
    e("window.whole=describeView().visible")
    check("tower")
    e("s.yaw=-.7;draw(7)")
    check("tower-window")
    assert e("Math.hypot(describeView().eye[0]-3.6,describeView().eye[2])<2.29")
    e("look(14,10,19,0,3,0);draw(2)")
    check("tower-exterior")
    e("look(12,1.5,7,2,3,0);draw(2)")
    check("tower-low")
    print("OK", errors)
    assert not errors
    browser.close()
