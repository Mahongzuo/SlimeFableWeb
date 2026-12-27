"""Independent headless production check against the local 5180 server."""
from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/seasonal-wildlife/snow" if "--seasonal" in sys.argv else "qa/evidence/ninglu-snow")
out.mkdir(parents=True,exist_ok=True)
report = {}
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",headless=True,args=["--disable-pointer-lock","--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width":1080,"height":720})
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',homeClockMinute:760,life:{home:{ranch:{starter:'later'}},sailing:{waters:307,flag:4205,reserve:0,run:null}}}))""")
    page.clock.set_fixed_time("2026-12-15T12:00:00+08:00")
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto("http://127.0.0.1:5180/",wait_until="domcontentloaded")
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=170000)
    ev = page.evaluate
    report["build"] = ev("""()=>[...document.scripts].map(v=>v.src).find(u=>u.includes('/home-'))""")
    print(report,flush=True)
    for width,height in [(844,390),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        if width>height: page.keyboard.press("F1")
        else: page.locator('button[data-act="guide"]:visible').first.click(timeout=7000)
        page.locator(".g-main").wait_for(timeout=7000)
        assert page.locator('[data-guide-sec="park-rings"]').count()==0
        page.locator('[data-guide-sec="home-sports"]').click()
        page.locator(".g-scroll").evaluate("e=>e.scrollTop=e.scrollHeight")
        if width>height: page.locator(".g-close").click()
        else: page.keyboard.press("F1")
        page.wait_for_function("__game.state==='play'")
    report["help"]=True
    page.set_viewport_size({"width":1080,"height":720})
    ev("""async()=>{
      Object.assign(window,{a:__app,g:__game,s:__slime,e:__ocean.ecology,c:__app.director});
      await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null); __homeCalib.setInstantExposure(true);
      g.ui.setImmersive(true,false);
      window.clim=m=>{c.mode=m;c.setTime(780);c.update(c.weather.time+600)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.go=(x,z)=>{window.shot=null;s.teleport([x,s.world.terrain(x,z)+.22,z]);a.step(.025);
        for(let i=0;i<65;i++)g.updateSnow(.025)};
      window.draw=()=>{a.step(.025);a.step(.025)};
      clim('snow');go(23.3,52.5)
    }""")
    def shot(name,eye,target):
        ev("v=>{window.shot=v;draw()}",[eye,target])
        page.wait_for_timeout(350)
        ev("draw()")
        page.screenshot(path=out/(name+".jpg"),quality=92)
        print(name,flush=True)
    report["park"]=ev("""()=>({cover:c.weather.cover,
      rings:a.scene.getObjectByName('zone-park').getObjectsByProperty('isMesh',true).filter(m=>/^park-ring-|^park-start-slab/.test(m.name)).length,
      entry:g.zones.interactables.some(i=>i.id==='park-rings')})""")
    print(report["park"],flush=True)
    assert report["park"]["cover"]>.7 and not report["park"]["rings"] and not report["park"]["entry"]
    shot("park",[25,3.7,56.1],[22.6,.6,52.9])
    shot("slope",[26,1.05,53.8],[19,1.05,54])
    shot("overview",[29,13,58],[13,1.2,52])
    for bug in ['ladybug','ant']:
        assert ev("id=>{const p=e.stationById.get(id).point;go(p.x+1,p.z);draw();return !e.active.has(id)}",bug)
    for id in ["dog","hare","siberian-weasel","ladybug"]:
        if id=='ladybug':
            page.clock.set_fixed_time("2026-05-15T12:00:00+08:00")
            ev("()=>{clim('clear');a.step(.03);clim('clear');a.step(.03)}")
        ev("""async id=>{const p=e.stationById.get(id).point;go(p.x+2,p.z-2);
          for(let i=0;i<100;i++){
            a.step(.035);
            if(e.active.get(id)?.models[0]?.root.visible)break;
            await new Promise(r=>setTimeout(r,25))
          }
          window.tm=80;
          window.run=async n=>{for(let i=0;i<n;i++){
            e.update(tm+=.04,.04,s.position,1,false);g.updateSnow(.04);
            if(i>0&&i%9===0)await new Promise(r=>setTimeout(r,25))
          }};}""",id)
        ev("run(18)")
        info=ev("""async id=>{
          const m=e.active.get(id)?.models[0];if(!m?.root.visible)return null;
          const start=m.root.position.clone();let peak=0,contact=0;const path=[];
          for(let i=0;i<(id==="ladybug"?92:425);i++){
            await run(1);
            const {x,y,z}=m.root.position;
            const ground=s.world.terrain(x,z),depth=g.snow.depth(x,z,ground);
            peak=Math.max(peak,Math.abs(y-depth-ground));
            if(depth>.01)contact++;
            if(i%4===0)path.push([x,y,z]);
          }
          const p=m.root.position;
          let cells=0;
          for(const [x,y,z] of path){
            const i=Math.floor(x/3),j=Math.floor(z/3),t=g.snow.field.tiles.get(i+65536*j);
            const cx=Math.round((x-i*3)*20),cz=Math.round((z-j*3)*20);
            if(t?.pressure)for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
              const value=t.pressure[cx+u+(cz+v)*61];if(value>5&&value<=52)cells++;
            }
          }
          return {position:p.toArray(),contact,peak,cells,length:p.distanceTo(start),height:m.height,start:start.toArray()}
        }""",id)
        print(id,info,flush=True)
        report[id]=info
        if info:
            x,y,z=info["position"]
            r=max(.62,info["height"]*3.4)
            if id=="dog": eye=[x+r*.85,y+r*1.4,z+r*.26]
            else: eye=[x+r*.85,y+r*.44,z+r*.2]
            shot(id,eye,[x,y+info["height"]*.4,z])
            if id in ["dog","hare","siberian-weasel"]:
                x0,_,z0=info["start"]
                mx=(x+x0)*.5
                mz=(z+z0)*.5
                shot(id+"-tracks",[mx+.12,y+(2.65 if id=="dog" else 1.55),mz+.32],[mx,y,mz])
    ev("clim('clear');go(-5.6,97.3);for(let i=0;i<45;i++)s.update(s.elapsed+.025,.025)")
    report["lake"]=ev("""()=>{const boxes=s.world.boxes.filter(b=>b.name.includes('native-lake-waterside-shore-stones'));
      return {boxes:boxes.length,top:Math.max(...boxes.map(b=>b.max[1]-b.min[1])),support:s.world.support(-5.6,99,10,true,true),
      terrain:s.world.terrain(-5.6,99),ray:s.world.cast([-6.8,.38,99],[-4.4,.38,99],.025,true)}}""")
    print(report["lake"],flush=True)
    shot("shore",[-5.5,1.12,95.5],[-5.6,.15,99])
    shot("shore-side",[-8.5,.46,97.6],[-5.6,.2,99])
    report["crossing"]=ev("""()=>{
      const y=s.world.support(-5.6,97.3,2,true);
      s.teleport([-5.6,y,97.3]);s.yaw=Math.PI;s.keys.add('KeyW');
      let top=-Infinity,clings=0;
      for(let i=0;i<100;i++){
        s.update(s.elapsed+.025,.025);
        if(s.position[2]>98.3&&s.position[2]<99.8)top=Math.max(top,s.position[1]);
        if(s.cling)clings++;
        if(s.position[2]>100)break;
      }
      s.keys.clear();return {top,clings,end:s.position.slice()}
    }""")
    print(report["crossing"],flush=True)
    report["errors"]=errors
    (out/"checks.json").write_text(json.dumps(report,indent=2))
    browser.close()
    assert not errors,errors
    assert report["lake"]["boxes"]==12 and report["lake"]["top"]<.29
    assert report["crossing"]["end"][2]>99.8 and not report["crossing"]["clings"]
    assert report["ladybug"] and report["ladybug"]["peak"]<.03
    assert any(report[id] and report[id]["cells"]>0 for id in ["hare","dog","siberian-weasel"])
