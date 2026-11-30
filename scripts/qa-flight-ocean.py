"""Compare moving flight views and isolate ocean grid-boundary pops in production WebGL."""
import argparse
import functools
import http.server
import io
import json
import threading
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('stage', choices=['before', 'after'])
parser.add_argument('--quality', choices=['low', 'medium', 'high'], default='medium')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
out = root / 'qa/evidence'
out.mkdir(parents=True, exist_ok=True)
prefix = f'flight-ocean-{args.quality}-{args.stage}'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def sea_patch(image):
    # A patch of open water clear of the plane, the islands and the HUD.
    return np.asarray(image.crop((60, 280, 255, 420)).convert('L'), dtype=float)


with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root/'dist'))) as server, sync_playwright() as pw:
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 880, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'Shader Error' in m.text or 'Context Lost' in m.text else None)
    save = json.dumps(dict(v=1, homeClockMinute=870, homeWeather='clear', quality=args.quality))
    page.add_init_script(f"""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1', {json.dumps(save)})""")
    page.goto(f'http://127.0.0.1:{server.server_port}', wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'", timeout=180000)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()
    assert page.evaluate('__graphics.preset') == args.quality
    page.evaluate("""()=>{const a=__app, f=__ocean.flight;
        a.renderer.setAnimationLoop(null); __homeCalib.setInstantExposure(true);
        f.board(); f.motion.takeoff();
        window.advance=(n)=>{for(let i=0;i<n;i++){f.prepare(.05);f.camera(.05)}};
        advance(90); window.draw=(dt)=>a.step(dt);
        a.ctx.onUpdate(()=>{if(!window.probe)return;
          const [x,y,z,drop]=probe; a.camera.position.set(x,y,z);
          a.camera.lookAt(x,y-drop,z+100);a.camera.updateMatrixWorld();
        });
    }""")

    def frame(dt):
        page.evaluate('dt=>draw(dt)', dt)
        return Image.open(io.BytesIO(page.screenshot())).convert('RGB')

    report = {}
    for name, steps, keys in [('departure', 0, []), ('cruise', 150, ['KeyW']), ('turn', 24, ['KeyA'])]:
        page.evaluate("""([n,keys])=>{const k=__ocean.flight.controls.keys;
            keys.forEach(key=>k.add(key));advance(n);k.clear()}""", [steps, keys])
        frames = [frame(1/30) for _ in range(8)]
        frames[-1].save(out/f'{prefix}-{name}.jpg', quality=91)
        series = [sea_patch(image) for image in frames]
        report[name] = {'altitude': page.evaluate('__ocean.flight.motion.y'),
                        'frameMeanDelta': float(np.mean(np.abs(np.diff(series, axis=0))))}

    # Freeze simulation time. Two camera positions are only 2 mm apart, but lie
    # on opposite sides of the old 4 m snap. Alternate to reject one-off changes.
    for name, height, drop in [('oblique', 220, 82), ('down', 360, 260)]:
        page.evaluate('p=>{window.probe=p}', [1.999, height, 360, drop])
        for _ in range(5):
            frame(0)
        samples = []
        for i in range(8):
            page.evaluate('x=>{probe[0]=x}', 1.999 if i % 2 == 0 else 2.001)
            shot = frame(0)
            samples.append(sea_patch(shot))
        delta = np.abs(np.diff(samples, axis=0))
        # Reject an off-route probe on land, in the sky or on an empty frame.
        red, green, blue = np.asarray(shot.crop((60, 280, 255, 420))).mean(axis=(0, 1))
        assert green > red + 12 and blue > red + 12, (name, red, green, blue)
        report[name] = {'meanDelta': float(np.mean(delta)), 'p95': float(np.percentile(delta, 95))}
        shot.save(out/f'{prefix}-{name}.jpg', quality=91)
        print(name, report[name], flush=True)
    page.evaluate('()=>{probe=[2,4,360,10]}')
    frame(1/30).save(out/f'{prefix}-low-pass.jpg', quality=91)
    # Aim at the far basin where the streamed seabed used to show a blue tile
    # boundary. Compare the same deep-water pixels with and without that tile.
    page.evaluate('()=>{probe=[-15,200,630,55]}')
    for _ in range(4):
        frame(0)
    tile = page.evaluate("""()=>{const a=__app,T=a.ctx.THREE,ray=new T.Raycaster();
        ray.layers.mask=a.camera.layers.mask;ray.setFromCamera(new T.Vector2(0,0),a.camera);
        const beds=[];a.scene.traverse(o=>{if(o.name==='voyage-seabed'&&o.visible)beds.push(o)});
        const h=ray.intersectObjects(beds,false)[0];
        if(!h)return null;
        window.deepTile=h.object;return h.point.toArray();
    }""")
    assert tile and tile[1] < -75, tile
    region = (435, 265, 445, 275)
    visible = np.asarray(frame(0).crop(region), dtype=float)
    page.evaluate('deepTile.visible=false')
    missing = np.asarray(frame(0).crop(region), dtype=float)
    page.evaluate('deepTile.visible=true')
    report['deepTile'] = {'hit': tile, 'meanRGBDelta': float(np.abs(visible-missing).mean())}
    assert not page.evaluate('!!document.pointerLockElement')
    assert not errors, errors
    (out/f'{prefix}.json').write_text(json.dumps(report, indent=2), encoding='utf8')
    if args.stage == 'after':
        assert all(report[k]['p95'] <= 2 for k in ['oblique', 'down']), report
        assert report['deepTile']['meanRGBDelta'] < 3, report['deepTile']
    browser.close()
    server.shutdown()
    worker.join()
