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
parser.add_argument('--base', default='http://127.0.0.1:5180/')
args = parser.parse_args()
offset = json.loads((root / 'src/home/islands/cangque/placement.json').read_text())['z']
# Local eye, aim and time of day in minutes.
shots = [
    ('street', True, [-252, 13, 30], [-242, 12, 22], 925),
    ('palace', True, [20, 37, 22], [0, 38, -15], 925),
    ('door', True, [5, 34.7, .6], [0, 34.8, -9], 925),
    ('drum', True, [21, 37, -39], [0, 39, -54], 925),
    ('drum-low', True, [-17, 34, -66], [0, 37, -54], 925),
    ('mountain', True, [-213, 30, 79], [-540, 83, -210], 925),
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
    for name, island, eye, aim, minute in shots:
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
            for(let k=0;k<22;k++)a.step(.05);
            a.renderer.getContext().finish();return a.renderer.domElement.toDataURL().split(',')[1];
        }""", [eye, aim, minute, island])
        (out/f'cangque-craft-{name}-{args.version}.png').write_bytes(base64.b64decode(data))
        print(name, flush=True)
    if args.version == 'after':
        for name, x, ground, z, dx, dz, start, distance in [
            ('shop', -242, 10, 22, 1, 0, 4.6, 6.3),
            ('palace', 0, 31, -16, 0, 1, 14.3, 15.2),
        ]:
            travel = page.evaluate("""async ([x,y,z,dx,dz,start,distance])=>{
                const s=__slime,land=__ocean.islands.cangque,o=__ocean;
                let pos=[x+start*dx,y+.1,z+start*dz];
                s.teleport(pos);
                for(let k=0;k<900;k++) {
                    o.syncSea(pos[0],pos[2]);await new Promise(r=>setTimeout(r,10));
                    if(k>30 && !land.dirty && !land.pending.size && !land.queue.length)break;
                }
                pos[1]=s.world.support(pos[0],pos[2],pos[1],true)??pos[1];
                for(let k=0;k<Math.ceil(distance/.08);k++){
                    pos=s.world.moveCapsule(pos,[-dx*.08,0,-dz*.08]).position;
                    pos[1]=s.world.support(pos[0],pos[2],pos[1],true)??pos[1];
                }
                return {inside:(x-pos[0])*dx+(z-pos[2])*dz,height:pos[1]-y};
            }""", [x,ground-.38,z+offset,dx,dz,start,distance])
            print(name,travel, flush=True)
            assert travel['inside']>.4, (name,travel)
        timing=page.evaluate("""async offset=>{
            const a=__app;
            window.qaEye=[20,36.62,offset+22];window.qaAim=[0,37.62,offset-15];
            const samples=[];
            for(let k=0;k<125;k++) {
                const t=performance.now();
                a.step(1/60);a.renderer.getContext().finish();
                if(k>=25)samples.push(performance.now()-t);
                await new Promise(r=>requestAnimationFrame(r));
            }
            samples.sort((x,y)=>x-y);
            return {median:samples[49],p95:samples[94]};
        }""",offset)
        print('High quality, 1100x650, stepped frame with GPU finish (ms)',timing,flush=True)
    browser.close()
    assert not errors, errors
