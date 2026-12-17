"""Capture the same park as the local deformable snow window moves."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/snow-distance") / ("before" if "--before" in sys.argv else "after")
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width":1280,"height":720})
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',
      journey:{marks:['free-start','first/hint/meet']},homeClockMinute:760,
      life:{home:{ranch:{starter:'later'}},sailing:{waters:385,flag:4205,reserve:0,run:null}}}))""")
    page.clock.set_fixed_time("2026-12-17T12:00:00+08:00")
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" and "shader" in m.text.lower() else None)
    page.goto("http://127.0.0.1:5180/",wait_until="domcontentloaded")
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=170000)
    ev=page.evaluate
    report=dict(build=ev("document.querySelector('script[src*=home-]').src"))
    print(report,flush=True)
    if "--before" not in sys.argv:
        for w,h in [(844,390),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            if w>h:
                page.keyboard.press("F1")
            else:
                page.locator('[data-act=guide]:visible').first.click(timeout=8000)
            page.wait_for_function("__game.state==='guide'",timeout=8000)
            page.locator('.g-scroll').evaluate("v=>v.scrollTop=v.scrollHeight")
            if w>h:
                page.locator('.g-close').click()
            else:
                page.keyboard.press("F1")
            page.wait_for_function("__game.state==='play'",timeout=8000)
        report["help"]=True
        page.set_viewport_size(dict(width=1280,height=720))
    ev("""async()=>{
      Object.assign(window,{a:__app,g:__game,s:__slime,c:__app.director});
      await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null); __homeCalib.setInstantExposure(true);
      g.ui.setImmersive(true,false);
      window.clim=m=>{c.mode=m;c.setTime(780);c.update(c.weather.time+600)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.go=(x,z)=>{s.teleport([x,s.world.terrain(x,z)+.22,z]);a.step(.025);
        for(let i=0;i<90;i++)g.updateSnow(.025)};
      window.draw=()=>{a.step(.025);a.step(.025)};
      clim('snow');go(3,53)
    }""")
    def shot(name,eye,target):
        ev("v=>{window.shot=v;draw()}",[eye,target])
        page.wait_for_timeout(350)
        ev("draw()")
        page.screenshot(path=out/(name+".jpg"),quality=94)
        report[name]=ev("""()=>({cover:c.weather.cover,tiles:g.snow.field.tiles.size,
          player:s.position,quality:g.graphics.preset})""")
        print(name,report[name],flush=True)
    view=([-11,15,59],[17,1,68])
    ev("clim('clear');c.weather.cover=.22;go(5,62)")
    shot("thaw",*view)
    ev("c.weather.cover=.065;go(5,62)")
    shot("thin",*view)
    ev("clim('snow');go(3,53)")
    shot("park",*view)
    ev("go(22,62)")
    shot("moved",*view)
    shot("slope",[26,1.2,53.8],[19,1.05,54])
    shot("walk",[26,4.8,57.2],[21,2.3,62])
    ev("clim('clear');c.weather.cover=.95;go(5,62)")
    shot("settled",*view)
    if "--before" not in sys.argv:
        for quality in ["low","medium","ultra","high"]:
            ev("q=>{g.graphics.set(q);clim('clear');c.weather.cover=.3;go(5,62)}",quality)
            shot(quality,*view)
        ev("clim('clear');c.weather.cover=1;go(51,75)")
        shot("court",[27,21,68],[51,0,75])
        ev("clim('clear');c.weather.cover=1;go(-12,42)")
        shot("court-far",[27,21,68],[51,0,75])
        shot("island",[-43,89,11],[4,0,63])
    ev("clim('clear');go(3,53)")
    shot("clear",*view)
    browser.close()
    assert not errors,errors
    (out/"result.json").write_text(json.dumps(report,indent=2))
