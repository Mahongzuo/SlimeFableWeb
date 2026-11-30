"""Low-altitude sea-tile coverage and five sports venues in a pointer-lock-free browser."""
import argparse
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('stage', choices=['before', 'after'])
parser.add_argument('--base', default='http://127.0.0.1:5180')
args = parser.parse_args()
out = Path(__file__).resolve().parents[1] / 'qa/evidence'
out.mkdir(exist_ok=True, parents=True)
prefix = f'low-flight-{args.stage}'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'])
    p = browser.new_page(viewport={'width': 1100, 'height': 670})
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if 'Shader Error' in m.text or 'Context Lost' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeWeather:'clear',homeClockMinute:830,
        quality:'high',life:{sailing:{waters:39475,flag:45,reserve:0,run:null}}}))""")
    p.goto(args.base, wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=180000)
    later = p.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()
    p.evaluate("""async()=>{window.a=__app;window.park=__game.sportsPark;await park.ready;
      a.renderer.setAnimationLoop(null);a.director.setTime(830);a.director.mode='clear';
      a.pipeline.time=Math.max(a.pipeline.time,3);
      a.director.update(a.director.weather.time+100);__homeCalib.setInstantExposure(true);
      const f=__ocean.flight;f.board();f.motion.takeoff();window.flight=f;
      window.T=a.ctx.THREE; window.court=id=>park.courts.find(c=>c.sport===id);
      window.look=(eye,at)=>{window.pose=[eye,at];};
      a.ctx.onUpdate(()=>{if(!window.pose)return;a.camera.position.fromArray(pose[0]);
        a.camera.lookAt(...pose[1]);a.camera.updateMatrixWorld()});
      window.move=(x,y,z)=>{Object.assign(f.motion,{x,y,z,speed:51.4,phase:'cruise'});
        f.readoutTime=0;f.prepare(0);};
      window.tick=()=>a.step(0);window.ray=new T.Raycaster();ray.layers.enableAll();
      window.shotsReady=()=>{for(let i=0;i<5;i++)a.step(.016)};
    }""")

    def image():
        p.evaluate('tick()')
        return Image.open(io.BytesIO(p.screenshot())).convert('RGB')

    def shot(name):
        p.evaluate('shotsReady()')
        image().save(out/f'{prefix}-{name}.jpg', quality=93)

    report = {}
    for sport in ['football', 'basketball', 'badminton', 'tennis', 'swim']:
        # Look away from fixtures and from triangle diagonals; count only the
        # upper 4 cm of the structural surface at each marked location.
        hits = p.evaluate("""id=>{const c=court(id),root=a.scene.getObjectByName('sport-'+id);
          const probes=id==='swim'?[[13.1,2.2,0],[3.3,1.25,-1.6]]:[[1.42,.37,0],[-2.17,1.11,0],[3.63,-.83,0]];
          return probes.map(([x,z,level])=>{ray.set(new T.Vector3(c.x+x,12,c.z+z),new T.Vector3(0,-1,0));
            return ray.intersectObject(root,true).filter(h=>h.object.visible && h.face.normal.y>.98
              && Math.abs(h.point.y-c.y-level)<.04).map(h=>[h.object.name,h.point.y]);});
        }""", sport)
        report[sport] = hits
    p.evaluate("""()=>{const c=court('football');move(c.x-16,77,c.z+52);
      look([c.x-63,79,c.z+69],[c.x-33,0,c.z+2]);}""")
    shot('park-air')
    if args.stage == 'after':
        flags = p.evaluate("""()=>{const flags=[];
          for(const c of park.courts)a.scene.getObjectByName('sport-'+c.sport).traverse(m=>{
            if(m.material?.name?.startsWith('Painted floor '))flags.push([c.sport,m.castShadow,m.receiveShadow]);
          });return flags;}""")
        assert len(flags)==6 and all(not cast and receive for _,cast,receive in flags), flags
        report['paintShadows'] = flags
        # A clear area of pitch should not gain a screen of false shadows from
        # the ground itself. Props still cast and the floor still receives.
        def pitch_patch():
            return np.asarray(image().crop((775,268,820,290)),dtype=float)
        lit = pitch_patch()
        p.evaluate("""()=>a.scene.getObjectByName('sport-football').traverse(m=>{
          if(m.material?.name?.startsWith('Painted floor '))m.receiveShadow=false})""")
        no_shadow = pitch_patch()
        p.evaluate("""()=>a.scene.getObjectByName('sport-football').traverse(m=>{
          if(m.material?.name?.startsWith('Painted floor '))m.receiveShadow=true})""")
        report['clearPitchShadowP95'] = float(np.percentile(np.abs(lit-no_shadow),95))
    p.evaluate("""()=>{const c=court('basketball');look([c.x+18,3.4,c.z+10],[c.x-5,c.y,c.z]);}""")
    shot('basketball-grazing')
    p.evaluate("""()=>{const c=court('football');look([c.x+55,4.2,c.z+32],[c.x-10,c.y,c.z-5]);}""")
    shot('football-grazing')
    p.evaluate("""()=>{const c=court('swim');look([c.x+13,8,c.z+12],[c.x-3,c.y,c.z]);}""")
    shot('pool')
    # Render from the production chase camera as it crosses the streamed sea
    # cells, including the shallower view angle of ordinary level flight.
    for height in [25, 77]:
        p.evaluate("""h=>{pose=null;move(125,h,305);flight.motion.yaw=.43;flight.firstView=true;
          flight.camera(0);for(let i=0;i<9;i++)a.step(1/30)}""", height)
        shot(f'flyover-{height}')

    # Follow the extended southern edge of the real harbor depth map. Project
    # world-space points on both sides into the live frame; sample a narrow strip.
    for height in [25, 77]:
        pixels = p.evaluate("""height=>{const b=a.ctx.ocean.material.uniforms.uIslandBounds.value;
          const z=b.y+1/b.w, x=court('football').x, eye=[x-38,height,z-65];
          move(x-35,height,z-59);look(eye,[x,0,z]);shotsReady();
          const samples=[]; for(let offset=-20;offset<=20;offset+=2){const row=[];
            for(let dz=-6;dz<=6;dz+=2){
              const v=new T.Vector3(x+offset,-.38,z+dz).project(a.camera);
              row.push([Math.round((1+v.x)*550),Math.round((1-v.y)*335)]);
            }samples.push(row);}
          return samples;}""", height)
        shot(f'coast-{height}')
        patch = np.array(image(), dtype=float)
        profile = np.array([[patch[y, x] for x, y in row] for row in pixels]).mean(axis=0)
        report[f'coast{height}'] = {'rgbDifferences': np.abs(np.diff(profile, axis=0)).mean(axis=1).round(2).tolist()}

    # This oblique ray enters relatively shallow water near the map boundary,
    # then reaches a different seabed tile much farther down its line of sight.
    p.evaluate("""()=>{const b=a.ctx.ocean.material.uniforms.uIslandBounds.value;
      const z=b.y+1/b.w,x=court('football').x;
      move(x,77,z+100);look([x,77,z-190],[x,-.38,z+12]);shotsReady();}""")
    receiver = p.evaluate("""()=>{ray.setFromCamera(new T.Vector2(0,0),a.camera);
      const beds=[];a.scene.traverse(o=>{if(o.visible&&o.name==='voyage-seabed')beds.push(o)});
      const hit=ray.intersectObjects(beds)[0];if(!hit)return null;
      window.bedTile=hit.object;return hit.point.toArray()}""")
    report['receiver'] = receiver
    if receiver:
        present = np.array(image().crop((543,328,557,342)), dtype=float)
        # The same material also owns any statically batched copy.
        p.evaluate('bedTile.material.visible=false')
        absent = np.array(image().crop((543,328,557,342)), dtype=float)
        report['tileRGBDelta'] = round(float(np.abs(absent-present).mean()), 3)
        p.evaluate('bedTile.material.visible=true')
    assert not errors, errors
    assert not p.evaluate('!!document.pointerLockElement')
    (out/f'{prefix}.json').write_text(json.dumps(report,ensure_ascii=False,indent=2), encoding='utf8')
    if args.stage == 'after':
        for sport in ['football','basketball','badminton','tennis','swim']:
            assert all(len(row)==1 for row in report[sport]), (sport, report[sport])
        assert receiver and report['tileRGBDelta'] < 3, report
        assert report['clearPitchShadowP95'] <= 3, report['clearPitchShadowP95']
    browser.close()
