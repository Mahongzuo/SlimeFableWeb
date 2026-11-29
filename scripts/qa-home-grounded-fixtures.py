"""Verify fixture contact and mushroom launches in an isolated production browser."""
import argparse
import json
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
GAME = runpy.run_path(str(ROOT / "scripts/qa-home-companions.py"))


def shot(page, name, eye=None, aim=None):
    if eye:
        page.evaluate("([eye,aim])=>{look(eye,aim);step(4)}", [eye, aim])
    page.screenshot(path=OUT / f"home-grounded-{name}.jpg", type="jpeg", quality=92)


def run(browser, base):
    context, page = GAME["start"](browser, base)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    GAME["tap"](page, "close")
    page.keyboard.press("F3")
    page.add_style_tag(content=".toast,#toast{display:none!important}")
    page.evaluate("""()=>{
      window.T=a.ctx.THREE;window.sc=a.scene;
      window.land=sc.getObjectByName('inland-ground');
      window.rock=sc.getObjectByName('east-fishing-flat-rock');
      window.house=sc.getObjectByName('garden-pack-greenhouse');
      window.terrain=[...land.children,...g.preserves.root.children.filter(o=>o.isMesh&&o.geometry?.attributes.aSplat)];
      window.groundHeight=(x,z)=>new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0),0,100)
        .intersectObjects(terrain,false)[0]?.point.y;
      a.director.setTime(780);a.director.mode='clear';a.director.update(a.director.weather.time+80);step(6);
      go(-42.3,32.2);
    }""")
    page.wait_for_function("house?.getObjectByName('pack-greenhouse-Polytunnel')")
    shot(page, "greenhouse-front", [-43.2,2,31.7], [-46,1.9,27])
    shot(page, "greenhouse-crossbeam", [-45.5,1.05,30.45], [-46,2.24,28.1])
    shot(page, "greenhouse-distance", [-38.2,3.9,37.4], [-46,1.8,27])
    crossbeam = page.evaluate("""()=>{
      const model=house.children.find(c=>c.isGroup), ray=new T.Raycaster();
      ray.layers.enableAll();
      let min=10;
      function trace(x,y,side){
        const start=model.localToWorld(new T.Vector3(x,y,side>0?2.45:-2.26));
        const end=model.localToWorld(new T.Vector3(x,y,side>0?1.95:-1.66));
        ray.set(start,end.clone().sub(start).normalize());ray.far=start.distanceTo(end);
        return ray.intersectObject(model,true);
      }
      for(const side of [-1,1])for(const x of [-1.09,-.85,-.59,-.31,.26,.59,.85,1.09]){
        const hits=trace(x,2.87,side);
        const timber=hits.filter(v=>!v.object.material.transparent);
        const film=hits.filter(v=>v.object.material.transparent);
        if(timber.length===0||film.length!==1)throw Error('header '+JSON.stringify({x,side,timber:timber.length,film:film.length}));
        min=Math.min(min,...timber.map(v=>Math.abs(v.distance-film[0].distance)));
      }
      for(const y of [.55,.85,1.15])if(trace(0,y,1).length)throw Error('blocked greenhouse entrance');
      return {closestFilmToWood:min,headerRays:16,openDoorRays:3};
    }""")
    assert crossbeam["closestFilmToWood"] > .014, crossbeam

    page.evaluate("go(23.1,112.1)")
    shot(page, "rock-low", [21.7,.30,111.4], [24.05,.12,113.55])
    shot(page, "rock-bank", [20.85,1.4,116.75], [24.03,.35,113.42])
    rock = page.evaluate("""()=>{
      const m=new T.Matrix4();rock.getMatrixAt(0,m);m.premultiply(rock.matrixWorld);
      const v=rock.geometry.attributes.position;rock.geometry.computeBoundingBox();
      const bottom=rock.geometry.boundingBox.min.y, gaps=[];
      for(let i=0;i<v.count;i++)if(Math.abs(v.getY(i)-bottom)<.00001){
        const p=new T.Vector3().fromBufferAttribute(v,i).applyMatrix4(m);gaps.push(p.y-groundHeight(p.x,p.z));
      }
      return {baseVertexCount:gaps.length,maxBaseGap:Math.max(...gaps),doubleSidedCaster:rock.material.shadowSide===T.DoubleSide};
    }""")
    assert rock["maxBaseGap"] < -.10 and rock["doubleSidedCaster"], rock

    signs = page.evaluate("""()=>{
      const signs=new Map();
      function embed(mesh) {
        mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
        const points=[[-1,-1],[-1,1],[1,-1],[1,1],[0,0]].map(([x,z])=>
          mesh.localToWorld(new T.Vector3(x*b.max.x,b.min.y,z*b.max.z)));
        return Math.min(...points.map(p=>groundHeight(p.x,p.z)-p.y));
      }
      function batched(g,x) {
        const p=g.localToWorld(new T.Vector3(x,0,0)),foot=groundHeight(p.x,p.z)-.095;
        const start=g.localToWorld(new T.Vector3(x,0,.31));start.y=foot;
        const end=g.localToWorld(new T.Vector3(x,0,0));end.y=foot;
        const ray=new T.Raycaster(start,end.clone().sub(start).normalize(),0,.42);
        ray.layers.enableAll();
        if(!ray.intersectObject(g.parent,true).some(hit=>hit.point.distanceTo(end)<.086))throw Error('batched post '+x);
        return .095;
      }
      function visit(){
        sc.updateMatrixWorld(true);
        sc.traverse(n=>{
          if(n.name==='signpost'&&!signs.has(n.userData.signTitle)){
            const posts=n.children.filter(c=>c.name==='sign-support');
            signs.set(n.userData.signTitle,posts.length?posts.map(embed):[-.62,.62].map(x=>batched(n,x)));
          }
          if(n.name==='request-board')signs.set('委托板',n.children.filter(c=>c.name==='notice-support').map(embed));
          if(n.name==='preserve-sign-support')signs.set('生态区 '+n.position.x+','+n.position.z,[embed(n)]);
        });
      }
      visit();
      for(const r of g.preserves.rects.filter(r=>r.biome!=='trail')){go((r.minX+r.maxX)/2,(r.minZ+r.maxZ)/2);visit()}
      return Object.fromEntries(signs);
    }""")
    assert len(signs) >= 23 and sum(map(len,signs.values())) >= 34, signs
    assert min(value for values in signs.values() for value in values) > .08, signs
    page.evaluate("go(-86,73)")
    shot(page, "forest-sign", [-82.8,1.15,75], [-86,.7,73])
    page.evaluate("go(24.4,111.7)")
    shot(page, "lake-sign", [22.5,.28,109.8], [24.47,.68,111.7])

    page.evaluate("go(-14,41);view=null")
    shot(page, "mushrooms", [-12.9,2.1,56.1], [-11.5,.65,45.5])
    shot(page, "mushroom-gills", [-14.6,.45,43.75], [-12,1.02,44])
    jump = page.evaluate("""()=>{
      view=null;s.yaw=0;s.pitch=.88;s.arm=24;
      const cap=sc.getObjectByName('bounce-mushroom-cap-0');
      const dt=1/60;
      let t=a.pipeline.time+1;
      const tick=()=>g.update(t+=dt,dt);
      window.landOnCap=()=>{
        const p=cap.position;
        s.teleport([p.x,p.y+.552+.07,p.z]);
        s.velocity[1]=-1;
        for(let i=0;i<16&&s.velocity[1]<10;i++)tick();
        const speed=s.velocity[1], bottom=s.position[1];
        for(let i=0;i<200&&s.velocity[1]>0;i++)tick();
        return {speed,rise:s.position[1]-bottom,apex:s.position[1]};
      };
      window.crossRing=i=>{
        const ring=sc.getObjectByName('park-ring-'+i+'-fx'),{x,y,z}=ring.position,r=ring.rotation.y;
        const nx=Math.sin(r),nz=Math.cos(r);
        for(const side of [-1,1]){
          s.teleport([x+side*nx*.42,y-.26,z+side*nz*.42]);
          tick();
        }
      };
      return landOnCap();
    }""")
    assert jump["speed"] > 40 and jump["rise"] > 23, jump
    page.evaluate("step(3)")
    shot(page, "mushroom-apex")
    route = page.evaluate("""()=>{
      crossRing(1);
      const jump=landOnCap();
      for(let i=2;i<=8;i++)crossRing(i);
      return {...jump,record:g.save.data.life.records['park-rings']};
    }""")
    assert abs(route["speed"] - 23.5) < .05 and route["record"] > 0, route
    assert 2.95 < jump["rise"]/route["rise"] < 3.15, (jump,route)
    page.evaluate("""()=>{
      let time=a.pipeline.time+10;
      window.walkTick=()=>g.update(time+=1/60,1/60);
      const cap=sc.getObjectByName('bounce-mushroom-cap-0');
      const x=cap.position.x+1.72,z=cap.position.z;
      s.teleport([-7,groundHeight(-7,54),54]);walkTick();
      s.teleport([x,groundHeight(x,z),z]);s.yaw=Math.PI/2;
      for(let i=0;i<4;i++)walkTick();
    }""")
    page.keyboard.down("w")
    page.keyboard.down("Space")
    try:
        keyboard_speed = page.evaluate("""()=>{
          let speed=0;
          for(let i=0;i<55&&speed<40;i++){walkTick();speed=Math.max(speed,s.velocity[1]);}
          return speed;
        }""")
    finally:
        page.keyboard.up("Space")
        page.keyboard.up("w")
    assert keyboard_speed > 40, keyboard_speed
    assert not errors, errors
    results = {"crossbeam":crossbeam,"rock":rock,"signs":signs,"freeJump":jump,"ringJump":route,
        "keyboardLaunchSpeed":keyboard_speed}
    (OUT / "home-grounded-results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(results, ensure_ascii=True), flush=True)
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5180/")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True,
            args=["--enable-webgl", "--use-gl=angle", "--ignore-gpu-blocklist"])
        run(browser, parser.parse_args().base)
        browser.close()
