"""Check dry ground, paved routes and plantings in an isolated production browser."""
import argparse
import json
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
GAME = runpy.run_path(str(ROOT / "scripts/qa-home-companions.py"))


def run(browser, base, before):
    context, page = GAME["start"](browser, base)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text)
            if message.type == "error" and "Shader Error" in message.text else None)
    GAME["tap"](page, "close")
    page.keyboard.press("F3")
    page.add_style_tag(content=".toast,#toast{display:none!important}")
    page.wait_for_function("g.cottage.parts.length>=32 && a.scene.getObjectByName('garden-build-teahall')?.children.length")
    page.evaluate("""()=>{
      window.meadows=a.ctx.grassField;
      window.harbor=meadows.native.find(f=>f.group.userData.theme==='harbor');
      window.park=meadows.native.find(f=>f.group.userData.theme==='park');
      a.director.setTime(780);a.director.mode='clear';
      a.director.update(a.director.weather.time+100);step(7);
    }""")
    suffix = "before" if before else "after"
    for label, actor, eye, target in [
        ("quay", [-11, 27], [-27, 25, 47], [2, 0, 15]),
        ("south-coast", [12, 5], [14, 23, 27], [15, 0, -9]),
        ("cottage-lawn", [-17, 26], [-15, 2.0, 28.5], [-21, .65, 23]),
        ("park-entry", [10, 34], [11.6, 1.8, 36], [8.9, 1, 28]),
        ("shore-verge", [31, -3], [34, 1.7, -1], [28.5, .2, -5.5]),
    ]:
        page.evaluate("([actor,eye,target])=>{go(...actor);look(eye,target);step(5)}", [actor, eye, target])
        page.screenshot(path=OUT / f"harbor-meadow-{suffix}-{label}.jpg", type="jpeg", quality=91)

    metrics = page.evaluate("""()=>{
      const sites={
        'cottage-lawn':[-17,26], 'willow-lawn':[2.5,26], 'quay-east':[22,18],
        'teahall-lawn':[13,-8], 'south-pavilion-lawn':[8,-23], 'east-coast':[30,-2],
        'park-entry':[7,35], 'quay-stone':[10,17], 'park-road':[11,34.7],
        'canal':[-6,-5], 'laneway':[-14,16], 'cottage-floor':[-21,20],
        'pavilion-pad':[13,-23], 'ocean':[44,-10],
      };
      const probe=(x,z)=>{
        const field=z>=30?park:harbor, s=field.surface;
        const inside=x>=s.area.min[0]&&x<s.area.max[0]&&z>=s.area.min[1]&&z<s.area.max[1];
        return inside ? {height:s.sample(x,z),cover:s.sample(x,z,1)*s.sample(x,z,3)} : {cover:0};
      };
      const T=a.ctx.THREE, root=new T.Vector3(), pose=new T.Matrix4();
      const land=[...a.scene.getObjectByName('inland-ground').children,
        a.scene.getObjectByName('island-coastal-shelf')];
      const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,100);
      ray.layers.enableAll();
      const counts={};
      for(const [name,[x,z]] of Object.entries(sites)){
        const field=z>=30?park:harbor;
        go(x,z);look([x,3,z+5],[x,0,z]);step(3);
        const flowers=Object.fromEntries(field.group.children.filter(m=>m.isInstancedMesh&&m.count>0).map(m=>{
          let n=0;
          for(let i=0;i<m.count;i++){
            m.getMatrixAt(i,pose);root.setFromMatrixPosition(pose);
            if(Math.hypot(root.x-x,root.z-z)<3 && probe(root.x,root.z).cover>.39)n++;
          }
          return [m.name,n];
        }));
        const point=probe(x,z);
        ray.ray.origin.set(x,30,z);
        const ground=ray.intersectObjects(land,false)[0]?.point.y;
        counts[name]={...point,blooms:Object.values(flowers).reduce((a,b)=>a+b,0),
          groundGap:ground===undefined||point.height===undefined?null:Math.abs(ground-point.height)};
      }
      return {sites:counts,totalHarborFlowers:harbor.count,totalParkFlowers:park.count};
    }""")
    assert not errors, errors
    if not before:
        sites = metrics["sites"]
        for name in ("cottage-lawn", "willow-lawn", "quay-east", "teahall-lawn",
                     "south-pavilion-lawn", "east-coast", "park-entry"):
            assert sites[name]["cover"] > .65 and sites[name]["groundGap"] < .05, (name, sites[name])
            assert sites[name]["blooms"] > 4, (name, sites[name])
        for name in ("quay-stone", "park-road", "canal", "laneway", "cottage-floor", "pavilion-pad", "ocean"):
            assert sites[name]["cover"] < .10, (name, sites[name])
        metrics["lowQuality"] = page.evaluate("""()=>{
          g.graphics.set('low');go(-17,26);look([-15,2,28.5],[-21,.65,23]);step(4);
          return {tufts:harbor.group.userData.activeTufts,
            blooms:harbor.group.children.filter(m=>m.isInstancedMesh&&m.visible).reduce((sum,m)=>sum+m.count,0)};
        }""")
        assert min(metrics["lowQuality"].values()) > 0, metrics["lowQuality"]
        page.screenshot(path=OUT / "harbor-meadow-after-cottage-low.jpg", type="jpeg", quality=91)
    (OUT / f"harbor-meadow-{suffix}.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics), flush=True)
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5180/")
    parser.add_argument("--before", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True,
            args=["--enable-webgl", "--use-gl=angle", "--ignore-gpu-blocklist"])
        run(browser, args.base, args.before)
        browser.close()
