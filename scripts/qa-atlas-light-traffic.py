"""Run the lighting and road contact probes in a disposable headless browser."""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/")
BEFORE = "--before" in sys.argv
HIGH = "--high" in sys.argv
TAG = ("before" if BEFORE else "after") + ("-high" if HIGH else "")
OUT = Path("qa/evidence/world-atlas/light-traffic")
OUT.mkdir(parents=True, exist_ok=True)


def ready(page, route, region, freeze=True):
    page.goto(BASE + route, wait_until="domcontentloaded")
    page.wait_for_function(
        "region=>window.__game?.atlas?.active && !__game.atlas.loading && __game.atlas.region.id.endsWith('/'+region)",
        arg=region, timeout=180000,
    )
    page.evaluate("""freeze=>{window.a=__game.atlas;window.s=__slime;window.st=a.stage;
      if(freeze)a.ctx.atlasFrame=()=>true; s.play(false);
    }""", freeze)


def lighting(page):
    ready(page, "/?city=beijing", "beijing")
    setup = page.evaluate(r"""()=>{
      const {T,world,pipeline,camera,G}=st,i=a.region.i,site=a.terrain.sites[0];
      const [x,y,z]=site.land,dy=.9;
      st.poseWedges(world.wedges,20);
      const g=world.wedges[i].group;g.updateMatrixWorld(true);
      const worldPoint=(x,y,z)=>g.localToWorld(new T.Vector3(x,y,z));
      const heading=site.p.approach??0;
      const c=Math.cos(heading), b=Math.sin(heading);
      const ao=pipeline.aoApply.render.bind(pipeline.aoApply), shadow=world.shadows.render.bind(world.shadows);
      const clock=pipeline.composite.material.uniforms.uTime;
      const bump=new Map();
      for(const {mesh} of world.terrainRenderer.wedges)bump.set(mesh.material,mesh.material.fragmentShader);
      const capture=document.createElement('canvas');capture.width=800;capture.height=500;
      const g2=capture.getContext('2d',{willReadFrequently:true});
      window.drawLighting=([mode,t,dx,measure])=>{
        pipeline.aoApply.render=mode==='no-ao'?()=>{}:ao;
        world.shadows.render=mode==='no-shadow'?()=>{
          for(const m of G.uShadowMat.value)m.makeTranslation(5,5,0);
        }:shadow;
        pipeline.composite.material.uniforms.uTime=mode==='fixed-grain'?{value:20}:clock;
        for(const [material,source] of bump){
          const next=mode==='no-ground-relief'?source.replace(/vec3 N = bumpN\(N0,[^;]+;/,'vec3 N = N0;'):source;
          if(material.fragmentShader!==next){material.fragmentShader=next;material.needsUpdate=true;}
        }
        camera.position.copy(worldPoint(x + c*dx,y+dy,z + b*dx));
        camera.lookAt(worldPoint(x+c*8+c*dx,y+.35,z+b*8+b*dx));
        camera.fov=52; camera.updateProjectionMatrix();
        world.forceShadow=true;st.drawFrame(t);
        g2.drawImage(st.renderer.domElement,0,0,800,500);
        if(measure){
          const width=800,height=500, pixels=g2.getImageData(0,0,width,height).data;
          const value=(x,y)=>{
            const k=(Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x)))*4;
            return .2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];
          };
          const out=[];
          for(let j=0;j<17;j++)for(let k=0;k<18;k++){
            const forward=1.52+j*.26, side=(k-8.5)*.15;
            const p=worldPoint(x+c*forward-b*side,y-.08,z+b*forward+c*side).project(camera);
            const u=(p.x*.5+.5)*width-.5,v=(.5-p.y*.5)*height-.5;
            if(u<76||u>724||v<330||v>490){out.push(null);continue;}
            const ix=Math.floor(u), iy=Math.floor(v), fu=u-ix, fv=v-iy;
            const d=[value(ix,iy),value(ix+1,iy),value(ix,iy+1),value(ix+1,iy+1)];
            out.push({sample:(d[0]*(1-fu)+d[1]*fu)*(1-fv)+(d[2]*(1-fu)+d[3]*fu)*fv,
              edge:Math.max(...d)-Math.min(...d)});
          }
          return out;
        }
        return Array.from(g2.getImageData(155,290,490,175).data);
      };
      return {x,y,z,heading,aoSize:[pipeline.aoTarget.width,pipeline.aoTarget.height]};
    }""")
    result = {"location": setup, "layers": {}}
    modes = ("all", "no-ground-relief") if "--bump-only" in sys.argv else (
        ("all", "no-ao", "no-shadow", "fixed-grain") if BEFORE else ("all",)
    )
    for mode in modes:
        frames = [page.evaluate("p=>drawLighting(p)", [mode, t, dx]) for t, dx in
                  ((20, 0), (20.04, 0), (20.08, 0), (20, 0.042))]
        def diff(f, g):
            errors = [abs(a - b) for a, b in zip(f, g)]
            return {"mean": sum(errors) / len(errors), "over8": sum(e > 8 for e in errors)}
        result["layers"][mode] = {"time": diff(frames[0], frames[1]), "walk": diff(frames[0], frames[3])}
        samples = [page.evaluate("p=>drawLighting(p)", [mode, 20, dx, True])
                   for dx in (0, .015, .037, .071)]
        spread = []
        for points in zip(*samples):
            if all(p and p["edge"] < 5 for p in points):
                values = [p["sample"] for p in points]
                spread.append(max(values)-min(values))
        assert len(spread)>50, len(spread)
        result["layers"][mode]["paving"] = {
            "count": len(spread), "mean": sum(spread)/len(spread),
            "p90": sorted(spread)[int(len(spread)*.9)],
        }
        page.evaluate("p=>drawLighting(p)", [mode, 20, 0])
        page.screenshot(path=OUT / f"{TAG}-beijing-{mode}.jpg", quality=96)
    return result


def traffic(page):
    ready(page, "/?classic=brazil", "brazil")
    return page.evaluate("""()=>{
      const ctx=st.world.ctx[a.region.i];
      // The 10 m/s, 3.95 m elevation loop is the coastal avenue.
      const m=st.world.life.movers.find(m=>m.ctx===ctx&&m.name.startsWith('v:')&&m.speed===10&&m.path.data[1]>3.9&&m.path.data[1]<4);
      if(!m)throw Error('Brazil coastal traffic missing');
      const take=(t)=>m.path.at(m.s0+m.speed*t,{},m.lane);
      let targetTime=20;
      while(take(targetTime).x<960||take(targetTime).x>1450){
        if(++targetTime>155)throw Error('No coastal sample');
      }
      const target=take(targetTime), earlier=take(targetTime-.8);
      a.move([target.x,target.y+.15,target.z]); a.time=targetTime-.8;
      st.poseWedges(st.world.wedges,a.time); 
      const before=[...s.position], trace=[];
      const draw=st.drawFrame;
      st.drawFrame=()=>{};
      let maxBoxes=0;
      for(let i=0;i<68;i++){
        a.tick(1/60);
        maxBoxes=Math.max(maxBoxes,s.world.boxes.filter(b=>b.name?.startsWith('v:')).length);
        if(i%4===0)trace.push({t:a.time,player:[...s.position],car:take(a.time)});
      }
      st.drawFrame=draw;
      const after=[...s.position];
      const car=take(a.time);
      const tx=(after[0]+car.x)/2, tz=(after[2]+car.z)/2;
      st.camera.position.copy(ctx.toWorld(tx + car.hz*7, car.y+3.1, tz-car.hx*7));
      st.camera.lookAt(ctx.toWorld(tx,car.y+.55,tz));
      st.camera.fov=49;st.camera.updateProjectionMatrix();
      draw(a.time);
      return {name:m.name, earlier,target,before,after,maxBoxes,distance:Math.hypot(before[0]-after[0],before[2]-after[2]),trace};
    }""")


def water(page):
    ready(page, "/?city=hangzhou", "hangzhou")
    samples = page.evaluate("""()=>{
      const {T,world,camera,pipeline}=st, t=a.terrain;
      let wet;
      outer:for(let x=960;x<1980;x+=12)for(let z=-280;z<270;z+=12){
        const y=t.water(x,z);
        if(y===undefined || y-t.height(x,z)<3.5)continue;
        if([[18,0],[-9,0],[0,18],[0,-12]].some(([dx,dz])=>{
          const w=t.water(x+dx,z+dz);
          return w===undefined || Math.abs(w-y)>.08 || w-t.height(x+dx,z+dz)<2.2;
        }))continue;
        wet=[x,y,z];break outer;
      }
      if(!wet)throw Error('No continuous water sample');
      const [x,y,z]=wet,i=a.region.i;
      a.move([x,y+.1,z]);
      st.poseWedges(world.wedges,20);
      const group=world.wedges[i].group;
      const w=(x,y,z)=>group.localToWorld(new T.Vector3(x,y,z));
      camera.position.copy(w(x-1.8,y+.8,z-1.8));camera.lookAt(w(x+18,y+.08,z+18));
      camera.fov=52;camera.updateProjectionMatrix();
      const el=document.createElement('canvas'), cx=el.getContext('2d',{willReadFrequently:true});
      el.width=720;el.height=450;
      const frames=[];
      for(const time of [20,20.033,20.066,20.099,20.132,20.165]){
        st.drawFrame(time);
        cx.drawImage(st.renderer.domElement,0,0,720,450);
        frames.push(cx.getImageData(150,238,420,152).data);
      }
      let maxFlash=0,avg=0;
      for(let j=1;j<frames.length;j++){
        let flash=0,error=0;
        for(let k=0;k<frames[j].length;k+=4){
          const d=(Math.abs(frames[j][k]-frames[j-1][k])+Math.abs(frames[j][k+1]-frames[j-1][k+1])+
            Math.abs(frames[j][k+2]-frames[j-1][k+2]))/3;
          error+=d;
          if(d>30)flash++;
        }
        maxFlash=Math.max(maxFlash,flash);
        avg+=error/(frames[j].length/4);
      }
      const shaders=[...world.water.mats.values()].filter(m=>m.fragmentShader.includes('float sceneDepth(vec2 uv)')).length;
      return {wet,shaderVariants:shaders,peakChangingPixels:maxFlash,meanFrameDelta:avg/(frames.length-1)};
    }""")
    page.screenshot(path=OUT / f"{TAG}-hangzhou-water.jpg", quality=94)
    assert samples["meanFrameDelta"] > .05, samples
    if not BEFORE:
        assert samples["shaderVariants"], samples
    return samples


def survey(page, routes):
    rows = []
    for path, region in routes:
        ready(page, path, region)
        row = page.evaluate("""()=>{
          const {T,world,camera}=st,i=a.region.i,[x,y,z]=a.terrain.sites[0].land;
          const traffic=a.local.traffic;
          const count=traffic.movers.filter(q=>q.body.name.startsWith('v:')).length+traffic.roadMeshes.length;
          const w=world.wedges[i].group, worldPoint=(x,y,z)=>w.localToWorld(new T.Vector3(x,y,z));
          st.poseWedges(world.wedges,20);
          const c=Math.cos(a.terrain.sites[0].p.approach??0), b=Math.sin(a.terrain.sites[0].p.approach??0);
          for(const [dx,dy,t] of [[0,.95,20],[.06,.95,20.04],[.14,2.7,20.08]]){
            camera.position.copy(worldPoint(x+c*dx,y+dy,z+b*dx));
            camera.lookAt(worldPoint(x+c*7,y+.1,z+b*7));camera.fov=50;camera.updateProjectionMatrix();
            st.drawFrame(t);
          }
          return {volume:a.region.n,region:a.region.id,vehicleSources:count,
            stableGround:world.terrainRenderer.wedges[i].mesh.material.fragmentShader.includes('float relief =')};
        }""")
        assert row["vehicleSources"] and row["stableGround"], row
        page.screenshot(path=OUT / f"volume-{row['volume']}-{region}.jpg", quality=92)
        rows.append(row)
    return rows


def help_pages(browser):
    results = []
    for lang in ("zh-CN", "en"):
        page = browser.new_page(has_touch=True)
        page.add_init_script(f"""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.locale.v1','{lang}');
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({{v:1,homeClockMinute:870,quality:'medium'}}));""")
        ready(page, "/?city=beijing", "beijing", freeze=False)
        later = page.get_by_text("Not yet" if lang == "en" else "暂时不养", exact=True)
        if later.is_visible():
            later.tap()
        for w,h in ((390,844),(844,390)):
            page.set_viewport_size({"width":w,"height":h})
            dialog = page.locator("dialog.wa-book[open]")
            page.locator('[data-act="guide"]:visible').tap()
            info = dialog.get_by_text("Road vehicles can block" if lang == "en" else "道路车辆会挡住", exact=False)
            info.scroll_into_view_if_needed()
            assert info.is_visible()
            page.keyboard.press("F1")
            info.wait_for(state="hidden")
            page.keyboard.press("F1")
            assert info.is_visible()
            page.keyboard.press("F1")
            info.wait_for(state="hidden")
            results.append({"locale":lang,"width":w,"height":h})
        page.close()
    return results


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
        if "--help-only" in sys.argv:
            results=help_pages(b)
            (OUT / "help.json").write_text(json.dumps(results, indent=2))
            print("help", results, flush=True)
            b.close()
            sys.exit(0)
        p = b.new_page(viewport={"width": 1280, "height": 800})
        baseline_atlas = os.environ.get("ATLAS_LIGHT_BASELINE")
        if baseline_atlas:
            p.route("**/atlas/vol3.js", lambda route: route.fulfill(
                path=baseline_atlas, content_type="text/javascript"
            ))
        p.add_init_script(f"""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({{v:1,homeClockMinute:870,quality:'{'high' if HIGH else 'medium'}'}}))""")
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("console", lambda m: errors.append(m.text[:1400]) if m.type == "error" and "Shader Error" in m.text else None)
        result = {}
        if "--survey" in sys.argv:
            result["volumes"] = survey(p, [
                ("/?classic=brazil", "brazil"),
                ("/?scenic=vol02/france", "france"),
                ("/?city=beijing", "beijing"),
                ("/?scenic=vol04/united-kingdom", "united-kingdom"),
                ("/?city=new-york", "new-york"),
            ])
            print("five volumes", result["volumes"], flush=True)
        elif "--water-only" in sys.argv:
            result["water"] = water(p)
            print("water", result["water"], flush=True)
        elif "--traffic-only" not in sys.argv:
            result["lighting"] = lighting(p)
            print("lighting", result["lighting"], flush=True)
        if not any(arg in sys.argv for arg in ("--lighting-only", "--water-only", "--survey")):
            result["traffic"] = traffic(p)
            print("traffic", {k:v for k,v in result["traffic"].items() if k!="trace"}, flush=True)
            p.screenshot(path=OUT / f"{TAG}-brazil-road.jpg", quality=92)
        output = next((name for flag, name in [
            ("--bump-only", "ground-isolation.json"), ("--water-only", f"water-{TAG}.json"),
            ("--survey", "five-volumes.json"), ("--traffic-only", f"traffic-{TAG}.json"),
        ] if flag in sys.argv), f"{TAG}.json")
        (OUT / output).write_text(json.dumps(result, indent=2), encoding="utf8")
        if not BEFORE and "traffic" in result:
            assert result["traffic"]["maxBoxes"] and result["traffic"]["distance"] > 0.65, result["traffic"]
        if not BEFORE and "lighting" in result:
            actual = result["lighting"]["layers"]["all"]
            assert actual["time"]["mean"] < .06, actual
            baseline = OUT / "ground-isolation.json"
            if baseline.exists() and not HIGH:
                prior = json.loads(baseline.read_text(encoding="utf8"))["lighting"]["layers"]["all"]
                assert actual["paving"]["mean"] < prior["paving"]["mean"] * .91, actual
        if not BEFORE and "water" in result:
            baseline = OUT / "water-before.json"
            if baseline.exists() and not HIGH:
                prior = json.loads(baseline.read_text(encoding="utf8"))["water"]
                assert result["water"]["peakChangingPixels"] < prior["peakChangingPixels"] * .65, result["water"]
        assert not errors, errors[:4]
        b.close()
