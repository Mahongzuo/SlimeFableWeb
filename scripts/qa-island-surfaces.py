"""Compare fixed gameplay cameras in a separate headless Chrome session."""
import argparse
import base64
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'qa/evidence'
parser = argparse.ArgumentParser()
parser.add_argument('version', choices=['before', 'after'])
parser.add_argument('--encounter-only', action='store_true')
parser.add_argument('--base', default='http://127.0.0.1:5180/')
args = parser.parse_args()
offset = json.loads((root / 'src/home/islands/cangque/placement.json').read_text())['z']
# Local eye, aim and time of day in minutes.
shots = [
    ('home', False, [-2, 1.8, 17], [9, .35, 17], 555),
    ('sea', False, [112, 34, 101], [312, 34, 211], 780),
    ('sea-low', False, [112, 3, 101], [312, 3, 211], 780),
    ('quay', True, [8, 18, 473], [0, 10.7, 450], 560),
    ('quay-pm', True, [8, 18, 473], [0, 10.7, 450], 970),
    ('roof', True, [19, 18, 485], [17.7, 13.5, 475], 560),
    ('bank', True, [5, 23, 416], [27, 6, 392], 615),
    ('sign', False, [4.2, 2.15, 57.3], [5.8, 1.9, 53.8], 805),
    ('bank-side', True, [44, 14, 422], [18, 8, 387], 615),
]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    ctx = browser.new_context(viewport={'width': 1100, 'height': 650}, device_scale_factor=1)
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:1,quality:'high',homeWeather:'clear',homeClockMinute:780}));""")
    page = ctx.new_page()
    page.route('**/favicon.ico', lambda route: route.fulfill(status=204,body=''))
    errors, sun_requests = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda m: errors.append(m.text[:3000]) if m.type=='error' else None)
    page.on('request', lambda req: sun_requests.append(req.url) if '/cangque/sun-' in req.url else None)
    page.goto(args.base, wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=180000)
    decline=page.get_by_text('暂时不养', exact=True)
    if decline.is_visible():
        decline.click()
    page.evaluate("""()=>{const a=__app; a.renderer.setAnimationLoop(null); __game.graphics.set('high');
        __game.ui.setImmersive(true,false); __homeCalib.setInstantExposure(true);
        a.camera.fov=55; a.camera.updateProjectionMatrix();
        a.ctx.onUpdate(()=>{if(window.qaEye){a.camera.position.fromArray(qaEye);a.camera.lookAt(...qaAim);a.camera.updateMatrixWorld();}});
    }""")
    for name, island, eye, aim, minute in ([] if args.encounter_only else shots):
        if island:
            for point in (eye, aim):
                point[2] += offset
                point[1] -= .38
        data = page.evaluate("""async ([eye,aim,minute,isIsland])=>{
            const a=__app,o=__ocean,i=o.islands.cangque;
            window.qaEye=eye;window.qaAim=aim;
            __slime.teleport([eye[0], isIsland?10:2,eye[2]]);
            if(isIsland){for(let k=0;k<900;k++){o.syncSea(eye[0],eye[2]);
                await new Promise(r=>setTimeout(r,10));
                if(k>30 && i.manifest&&!i.pending.size&&!i.queue.length&&!i.dirty)break;}
                if(!i.manifest||i.pending.size||i.queue.length)throw Error('Island streaming incomplete');}
            a.director.mode='clear';a.director.setTime(minute);a.director.update(a.director.weather.time+180);
            for(let k=0;k<12;k++)a.step(.016);
            a.renderer.getContext().finish();return a.renderer.domElement.toDataURL().split(',')[1];
        }""", [eye, aim, minute, island])
        (out/f'island-surface-{name}-{args.version}.png').write_bytes(base64.b64decode(data))
        print(name, flush=True)
    if args.version=='after':
        animal=page.evaluate("""async ()=>{
            const r=__game.builder.ranch;
            r.host.dayKey=()=>'2026-11-21';
            r.host.env=()=>({season:2,weather:'clear',hour:9,historyDay:true});
            r.sync();
            const animal=[...r.encounters.values()].find(v=>v.spot.speciesId==='ranch-hare');
            if(!animal || animal.spot.zone!=='park')throw Error('Park encounter seed changed');
            const group=animal.model.group;
            const meshes=[];
            for(let i=0;i<300 && !meshes.length;i++){
              group.traverse(n=>{if(n.isSkinnedMesh)meshes.push(n)});
              if(!meshes.length)await new Promise(r=>setTimeout(r,35));
            }
            if(!meshes.length||!meshes.every(n=>n.castShadow && n.layers.isEnabled(1)))throw Error('Missing skinned shadow caster');
            const [x,z]=animal.pos,y=group.position.y;
            // Give the game fade-in time to settle when running the encounter alone.
            for(let k=0;k<12;k++)__app.step(.08);
            __slime.teleport([x-2,y+1,z-2]);__ocean.syncSea(x,z);
            window.qaEye=[x+1.05,y+.68,z+1.35];window.qaAim=[x,y+.22,z];
            __app.director.setTime(970);__app.director.update(__app.director.weather.time+180);
            for(let k=0;k<16;k++)__app.step(.016);
            const sun=__pipeline.sun,dir=sun.position.clone().sub(sun.target.position);
            const horiz=Math.hypot(dir.x,dir.z);
            window.qaEye=[x+dir.z/horiz*1.85,y+.92,z-dir.x/horiz*1.85];
            window.qaAim=[x-dir.x/horiz*.24,y+.16,z-dir.z/horiz*.24];
            for(let k=0;k<6;k++)__app.step(0);
            window.qaHareMeshes=meshes;
            return {species:animal.spot.speciesId, skinnedMeshes:meshes.length, pos:[x,y,z]};
        }""")
        print('Encounter:',animal,flush=True)
        # Pick a lit view of the same park encounter: the nearby wayfinding
        # sign itself shades the hare at some hours. Toggle only its meshes.
        from io import BytesIO
        from PIL import Image
        import numpy as np
        best_score=0
        for minute in (460,540,660,810,900,990):
            page.evaluate("""minute=>{const a=__app;
              a.director.setTime(minute);a.director.update(a.director.weather.time+180);
              for(let f=0;f<5;f++)a.step(.016);
              const light=__pipeline.sun,dir=light.position.clone().sub(light.target.position);
              const horiz=Math.hypot(dir.x,dir.z);
              const e=[...__game.builder.ranch.encounters.values()].find(v=>v.spot.speciesId==='ranch-hare');
              const [x,z]=e.pos,y=e.model.group.position.y;
              window.qaEye=[x+dir.z/horiz*1.7,y+.92,z-dir.x/horiz*1.7];
              window.qaAim=[x-dir.x/horiz*.22,y+.14,z-dir.z/horiz*.22];
              for(let f=0;f<5;f++)a.step(0);
            }""",minute)
            pair=[]
            for cast in (True,False):
                encoded=page.evaluate("""cast=>{const a=__app;
                    qaHareMeshes.forEach(n=>n.castShadow=cast);
                    window.__shadowTick=()=>true;
                    for(let f=0;f<4;f++)a.step(0);
                    a.renderer.getContext().finish();return a.renderer.domElement.toDataURL().split(',')[1];
                }""",cast)
                pair.append(base64.b64decode(encoded))
            on,off=[np.asarray(Image.open(BytesIO(data)).convert('L'),dtype=float) for data in pair]
            score=int(((off-on)[290:525,180:900]>15).sum())
            if score>best_score:
                best_score=score
                for label,data in zip(('animal','animal-control'),pair):
                    (out/f'island-surface-{label}-after.png').write_bytes(data)
                best_time=minute
        assert best_score>450, 'Encounter did not cast a measurable shadow'
        print('Encounter shadow:',best_time,'minutes;',best_score,'darkened pixels')
    browser.close()
    assert not errors, errors
    if args.version == 'after':
        assert not sun_requests, sun_requests
    print('Fixed directional depth requests:', len(set(sun_requests)))
