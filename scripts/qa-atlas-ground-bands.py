"""Reproduce the bands from an actual atlas landing in disposable Chrome."""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/")
OUT = Path("qa/evidence/world-atlas/ground-bands")
OUT.mkdir(parents=True, exist_ok=True)
ISOLATE = "--isolate" in sys.argv
TRACE = "--trace" in sys.argv
BEFORE = "--before" in sys.argv
WHEEL = "--wheel" in sys.argv

SETUP = r"""()=>{
  const a=__game.atlas, st=a.stage, {world,pipeline,T,camera}=st;
  const region=a.region.i, g=world.wedges[region].group;
  const site=a.terrain.sites[0], [x,y,z]=site.land;
  const theta=site.p.approach??0;
  const dx=Math.cos(theta),dz=Math.sin(theta);
  const frame=a.ctx.atlasFrame;
  a.ctx.atlasFrame=()=>true;
  window.startWheelZoom=()=>{
    const s=__slime;
    s.play(false);s.yaw=Math.atan2(dx,dz);s.pitch=.05;s.arm=4;
    a.move(site.land);
    a.ctx.atlasFrame=frame;
  };
  const terrain=world.terrainRenderer.wedges[region].mesh.material;
  const src=terrain.fragmentShader;
  const aa=pipeline.aoApply.render, actor=pipeline.actor, local=pipeline.local;
  const bloom=pipeline.composite.material.uniforms.uBloom;
  const bloomAmount=bloom.value;
  function shader(mode){
    if(mode==='no-sun')return src.replace('float sh = sunShadow(vW, N0);','float sh = 1.0;');
    if(mode==='constant-light')return src.replace('applyFog(col, vW)','acc.alb');
    if(mode==='constant-albedo')return src.replace('vec3 col = shadeSurface(vW, N, V, acc.alb,','vec3 col = shadeSurface(vW, N, V, vec3(0.37),');
    if(mode==='constant-normal')return src.replace('vec3 N = bumpN(N0, vW, acc.h, relief);','vec3 N = vec3(0.0, 1.0, 0.0);');
    if(mode==='constant-terrain')return src.replace('applyFog(col, vW)','vec3(0.37)');
    if(mode==='terrain-sun')return src.replace('applyFog(col, vW)','vec3(terrainSun(vW + N0*1.5))');
    if(mode==='cascade')return src.replace('applyFog(col, vW)','vec3(cascadeShadow(vW, N0))');
    if(mode==='reference')return src.replace('applyFog(col, vW)','vec3(1.0)');
    if(mode==='ambient')return src.replace('applyFog(col, vW)','vec3(nm.b)');
    return src;
  }
  window.drawBands=(mode,d,time=20,angle=0)=>{
    const fs=shader(mode);
    if(terrain.fragmentShader!==fs){terrain.fragmentShader=fs;terrain.needsUpdate=true;}
    const isolated=['constant-terrain','cascade','terrain-sun','ambient','reference'].includes(mode);
    pipeline.aoApply.render=mode==='no-ao'||isolated?()=>{}:aa;
    pipeline.actor=mode==='no-actor'||isolated?undefined:actor;
    pipeline.local=mode==='no-local'||isolated?undefined:local;
    bloom.value=mode==='no-bloom'||isolated?0:bloomAmount;
    st.poseWedges(world.wedges,time,false);
    const to=(u,h,v)=>g.localToWorld(new T.Vector3(u,h,v));
    camera.position.copy(to(x+dx*d-dz*angle,y+.45+angle*.15,z+dz*d+dx*angle));
    camera.lookAt(to(site.x,site.y+.31,site.z));
    camera.fov=51;camera.updateProjectionMatrix();
    st.clock=time;world.forceShadow=true;st.drawFrame(time);
  };
  return {region:a.region.id, land:site.land, anchor:[site.x,site.y,site.z],
    fov:51, renderWidth:pipeline.w, renderHeight:pipeline.h,
    slopeCorrection:src.includes('receiverDepthSlope')};
}"""

MEASURE = """()=>{
  const source=__game.atlas.stage.renderer.domElement, w=600, h=345;
  const el=document.createElement('canvas');el.width=w;el.height=h;
  const ctx=el.getContext('2d',{willReadFrequently:true});
  const luminance=(mode,d,t,s)=>{
    drawBands(mode,d,t,s);
    ctx.drawImage(source,0,0,w,h);
    return ctx.getImageData(180,244,280,76).data;
  };
  const rows=[];
  for(let i=0;i<32;i++){
    const distance=3+i*.85,time=20+i/24,side=Math.sin(i*.16)*.35;
    const rendered=luminance('cascade',distance,time,side);
    const lit=luminance('reference',distance,time,side);
    let bands=0,points=0,shade=0,squared=0;
    for(let k=0;k<lit.length;k+=4){
      const baseline=(lit[k]+lit[k+1]+lit[k+2])/3;
      if(baseline<180||Math.abs(lit[k]-lit[k+2])>14)continue;
      const l=(rendered[k]+rendered[k+1]+rendered[k+2])/3;
      const deficit=Math.max(0,baseline-l);
      if(deficit>20){shade++;continue;}
      points++;
      squared+=deficit*deficit;
      if(deficit>=3)bands++;
    }
    rows.push({distance,points,shade,bands,rms:Math.sqrt(squared/Math.max(points,1))});
  }
  return rows;
}"""


def open_region(page, path, slug):
    page.goto(BASE + path, wait_until="domcontentloaded")
    page.wait_for_function(
        "name=>window.__game?.atlas?.active && !__game.atlas.loading && __game.atlas.region.id.endsWith('/'+name)",
        arg=slug, timeout=175000,
    )
    return page.evaluate(SETUP)


def shot(page, mode, distance, name, *, angle=0):
    page.evaluate("args=>drawBands(...args)", [mode, distance, 20, angle])
    page.screenshot(path=OUT / (name + ".png"))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 1600, "height": 920})
        page.add_init_script(
            """Element.prototype.requestPointerLock=()=>Promise.resolve();
            localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'high'}));"""
        )
        baseline = os.environ.get("ATLAS_GROUND_BASELINE")
        if baseline:
            page.route("**/atlas/vol3.js", lambda route: route.fulfill(path=baseline, content_type="text/javascript"))
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: errors.append(msg.text[:1200]) if msg.type == "error" and "Shader Error" in msg.text else None)
        results = []
        maps = [("/?city=beijing","beijing")] if ISOLATE or TRACE or WHEEL else [
            ("/?city=beijing","beijing"), ("/?city=new-york","new-york"),
            ("/?city=japan","japan"), ("/?city=france","france"), ("/?city=united-kingdom","united-kingdom"),
        ]
        for path, slug in maps:
            results.append(open_region(page, path, slug))
            print(results[-1], flush=True)
            if WHEEL:
                assert results[-1]["slopeCorrection"]
                page.evaluate("startWheelZoom()")
                page.wait_for_function("__slime.currentArm > 2.8")
                page.screenshot(path=OUT/"after-wheel-near.png")
                near = page.evaluate("__slime.currentArm")
                page.evaluate("""()=>{const canvas=__game.atlas.ctx.renderer.domElement;
                    for(let i=0;i<15;i++)canvas.dispatchEvent(new WheelEvent('wheel',{
                      deltaY:120,bubbles:true,cancelable:true
                    }));
                }""")
                page.wait_for_function("near=>__slime.currentArm > near + 8", arg=near, timeout=20000)
                page.screenshot(path=OUT/"after-wheel-far.png")
                results[-1]["actualArms"] = [near, page.evaluate("__slime.currentArm")]
            elif TRACE:
                tag = "before" if BEFORE else "after"
                rows = page.evaluate(MEASURE)
                assert all(row["points"]>5000 for row in rows), rows
                results[-1]["path"] = rows
                results[-1]["meanBands"] = sum(row["bands"] for row in rows)/len(rows)
                results[-1]["meanRms"] = sum(row["rms"] for row in rows)/len(rows)
                if not BEFORE:
                    assert results[-1]["slopeCorrection"]
                    baseline_file=OUT/"before-trace.json"
                    if baseline_file.exists():
                        reference=json.loads(baseline_file.read_text())[0]
                        assert results[-1]["meanBands"] < reference["meanBands"]*.35, results[-1]
                print({key:value for key,value in results[-1].items() if key!="path"}, flush=True)
                for n,d in enumerate((3,7.5,15,29)):
                    shot(page,"all",d,f"{tag}-beijing-pullback-{n}")
                    shot(page,"cascade",d,f"{tag}-beijing-cascade-pullback-{n}")
            elif ISOLATE:
                for mode in ("all", "no-sun", "constant-light", "constant-albedo", "constant-normal", "constant-terrain",
                             "terrain-sun", "cascade", "ambient", "no-ao", "no-bloom", "no-local", "no-actor"):
                    shot(page, mode, 7.5, "before-beijing-"+mode)
            else:
                assert results[-1]["slopeCorrection"]
                for n, (d, side) in enumerate(((3, -.4), (7.5, 0), (12, .4), (21, 1.1))):
                    shot(page, "all", d, f"after-{slug}-{n}", angle=side)
        assert not errors, errors[:6]
        name = ("wheel.json" if WHEEL else ("before-trace.json" if BEFORE else "after-trace.json") if TRACE
                else ("before.json" if ISOLATE else "after.json"))
        (OUT / name).write_text(json.dumps(results, indent=2))
        browser.close()
