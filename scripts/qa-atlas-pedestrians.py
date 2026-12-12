"""Inspect pedestrian poses against the actual imported meshes, in isolated headless Chrome."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")
baseline = "--baseline" in sys.argv
out = Path("qa/evidence/world-atlas/pedestrians")
out.mkdir(parents=True, exist_ok=True)
volumes = [int(arg) for arg in sys.argv[2:] if arg.isdigit()] or ([1] if baseline else [1, 2, 3, 4, 5])
rows = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    for n in volumes:
        errors = []
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:1000]) if m.type == "error" and "Shader Error" in m.text else None)
        page.route("**/pedestrian-qa.html", lambda route: route.fulfill(
            body='<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><iframe></iframe>',
            content_type="text/html",
        ))
        page.goto(base + "/pedestrian-qa.html")
        row = page.evaluate("""async ([n, baseline]) => {
          const {mount} = await import('/atlas/vol'+n+'.js');
          const st = window.st = await mount(document.querySelector('iframe'), true);
          const {T, world} = st;
          const people = world.life.movers.filter(m=>m.type===0 && m.name.startsWith('p:'));
          const info = {volume:n, walking:people.length, regions:new Set(people.map(m=>m.ctx.i)).size,
            standing:[...world.sets].filter(([k])=>k.startsWith('p:')).reduce((s,[,set])=>s+(set.levels[0].run.sorted.length/12),0)};
          const treads = people.filter(m=>m.path.length>105&&m.path.length<135&&m.ctx.i===0&&Math.abs(m.path.data[0]-1036)<.1);
          if(n===1){
            if(!treads.length) throw Error('Japan stair route missing');
            const ray = new T.Raycaster();
            function floor(o){
              ray.set(new T.Vector3(o.x,o.y+.48,o.z),new T.Vector3(0,-1,0));
              ray.far=.95;
              let y=-Infinity;
              for(const m of world.wedges[0].group.children){
                if(!m.name.includes('|detail|') || !m.geometry) continue;
                const b=m.geometry.boundingSphere;
                if(Math.hypot(b.center.x-o.x,b.center.z-o.z)>b.radius) continue;
                const hit=ray.intersectObject(new T.Mesh(m.geometry,m.material),false)[0];
                if(hit && hit.face.normal.y>.7) y=Math.max(y,hit.point.y);
              }
              return y;
            }
            let worst=0, buried=0, hits=0, example;
            const m=treads[0];
            for(let s=3;s<m.path.length-1;s+=.13){
              const o=m.path.at(s,{},m.lane), y=floor(o);
              if(!Number.isFinite(y))continue;
              const depth=y-o.y;
              hits++;
              if(depth>.07)buried++;
              if(depth>worst){worst=depth;example={x:o.x,y:o.y,z:o.z,s,tread:y};}
            }
            info.stairs={actors:treads.length,hits,buried,worst,example};
            if(!baseline){
              const nav = world.life.pedestrians;
              const actors = treads.map((walker,i)=>({...walker,s0:22+i*2}));
              let tested=0, intersecting=0, hidden=0, maxGap=0, travelled=0;
              for(const actor of actors){
                let last;
                for(let t=0;t<=7;t+=.10){
                  const o={};
                  nav.sample(actor,t,o,true);
                  if(o.hidden){hidden++;continue;}
                  if(last) travelled+=Math.hypot(o.x-last.x,o.z-last.z);
                  last=o;
                  if(Math.round(t*10)%5)continue;
                  const y=floor(o);
                  if(!Number.isFinite(y))continue;
                  tested++;
                  if(y-o.y>.035)intersecting++;
                  maxGap=Math.max(maxGap,Math.abs(y-o.y));
                }
              }
              info.stairs.corrected={tested,intersecting,hidden,maxGap,travelled};
            }
          }
          if(!baseline){
            const nav=world.life.pedestrians;
            const moving=[];
            for(let i=0;i<8;i++){
              const group=people.filter(m=>m.ctx.i===i);
              let progressed=0, hidden=0;
              for(const original of group.slice(0,25)){
                const m={...original};
                let prev;
                for(let tick=0;tick<=30;tick++){
                  const o={};nav.sample(m,25+tick*.1,o,true);
                  if(o.hidden){hidden++;continue;}
                  if(prev && Math.hypot(o.x-prev.x,o.z-prev.z)>.001)progressed++;
                  prev=o;
                }
              }
              moving.push({region:i,actors:group.length,progressed,hidden});
            }
            info.moving=moving;
            const actor=people.find(m=>{const o={};nav.sample(m,22,o,true);return !o.hidden;});
            const sampled={};
            nav.sample(actor,22,sampled,true);
            document.querySelector('iframe').contentWindow.debugView({
              w:actor.ctx.i,p:[sampled.x-4,sampled.y+2,sampled.z-4],
              l:[sampled.x,sampled.y+.9,sampled.z],t:22});
            const ctx=actor.ctx, seed=Math.fround(actor.seed);
            const buffer=world.dynamics.get(actor.name).levels[0].run;
            const X=ctx.X(sampled.x,sampled.z), Z=ctx.Z(sampled.x,sampled.z);
            info.renderMatchesPose=false;
            for(let i=0;i<buffer.n*12;i+=12){
              if(buffer.out[i+7]===seed && Math.hypot(buffer.out[i]-X, buffer.out[i+1]-sampled.y,
                buffer.out[i+2]-Z)<.001) info.renderMatchesPose=true;
            }
            // Prove the live sampler stops and reverses at a solid face.
            const wall=new T.Mesh(new T.BoxGeometry(1,3,10));
            wall.geometry.translate(4.5,1.5,0);
            wall.geometry.computeBoundingBox();
            wall.name='0|geo|0|0';
            const stand=new nav.constructor({wedges:[{group:{children:[wall]}}]});
            const m={ctx:{i:0,h:()=>0},path:{length:10,closed:true,at(s,o){
              Object.assign(o,{x:s,y:0,z:0,yaw:0,hx:1,hz:0});
            }},speed:1,s0:1,lane:0,yOff:0,perM:4.1,act:1,scale:1,seed:.3};
            let peak=-Infinity,idle=0,backwards=0,prev=0;
            for(let tick=0;tick<80;tick++){
              const o={};stand.sample(m,tick/10,o,true);
              if(o.x<prev)backwards++;
              if(o.act===0)idle++;
              peak=Math.max(peak,o.x);
              prev=o.x;
            }
            info.wall={peak,idle,backwards};
          }
          return info;
        }""", [n, baseline])
        if n == 1 and not baseline:
            frame = page.frames[1]
            frame.evaluate("""()=>debugView({w:0,p:[1074,21.2,151.5],l:[1083,20.4,161],fov:48,t:20})""")
            page.screenshot(path=out / "japan-stairs.jpg", quality=94)
            frame.evaluate("""()=>debugView({w:0,p:[1079,19.1,154.7],l:[1084,20.6,162],fov:60,t:24})""")
            page.screenshot(path=out / "japan-stairs-low.jpg", quality=94)
            frame.evaluate("""()=>{
              const data=[...stage.world.sets].filter(([k])=>k.startsWith('p:')).map(([,v])=>v.levels[0].run.sorted);
              const ctx=stage.world.ctx[0];
              let nearest=Infinity,best;
              for(const a of data) for(let i=0;i<a.length;i+=12){
                if(a[i+7]>=1||a[i+11]>=16)continue;
                const x=ctx.c*a[i]-ctx.s*a[i+2],z=ctx.s*a[i]+ctx.c*a[i+2];
                const d=Math.hypot(x-1030,z-156);
                if(d<nearest){nearest=d;best={x,y:a[i+1],z,a:a[i+3]-ctx.rot};}
              }
              const {x,y,z,a}=best;
              debugView({w:0,p:[x+2.5*Math.cos(a+.45),y+1.4,z-2.5*Math.sin(a+.45)],
                l:[x,y+.95,z],fov:50,t:20});
            }""")
            for t in range(20, 26):
                frame.evaluate("t=>stage.drawFrame(t)", t)
                page.screenshot(path=out / f"japan-idle-{t}.png")
            images = [Image.open(out / f"japan-idle-{t}.png").convert("RGB").crop((470, 160, 810, 630))
                      for t in range(20, 26)]
            row["idleFrameDifference"] = max(sum(1 for rgb in ImageChops.difference(images[0], image).get_flattened_data()
                                                 if max(rgb) > 35) for image in images[1:])
        rows.append(row)
        print(json.dumps(row, ensure_ascii=False), flush=True)
        assert not errors, errors
        if not baseline:
            assert row["standing"] > 0 and row["regions"] >= 7 and row["renderMatchesPose"], row
            assert all(sample["progressed"] > 20 for sample in row["moving"] if sample["actors"]), row
            assert 3.5 < row["wall"]["peak"] <= 3.75 and row["wall"]["idle"] > 5 and row["wall"]["backwards"] > 10, row
            if n == 1:
                stairs = row["stairs"]["corrected"]
                assert stairs["tested"] > 175 and stairs["intersecting"] == 0 and stairs["travelled"] > 80, row
                assert row["idleFrameDifference"] > 500, row
        page.close()
        (out / ("before.json" if baseline else "after.json")).write_text(json.dumps(rows, indent=2), encoding="utf8")
    browser.close()
