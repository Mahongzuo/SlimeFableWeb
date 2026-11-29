"""Alternating frame-time samples from one isolated production build."""
from __future__ import annotations

import argparse
import functools
import http.server
import json
from pathlib import Path
import runpy
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
GAME = runpy.run_path(str(ROOT / 'scripts/qa-home-companions.py'))
VIEWS = {
    'house': ([-17, 26], [-15, 2, 28.5], [-21, .65, 23]),
    'harbor': ([12, 5], [14, 23, 27], [15, 0, -9]),
    'park-east': ([17, 45], [12, 8, 42], [55, 1, 54]),
}


def serve(directory):
    class Overlay(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def translate_path(self, path):
            built = Path(super().translate_path(path))
            if built.exists():
                return str(built)
            return str(ROOT / 'public' / built.relative_to(directory))

    handler = functools.partial(Overlay, directory=str(directory))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def open_case(browser, base, variant, preset, size, errors):
    # Inject the variant before modules load. Each context uses the same fresh save.
    context = browser.new_context(viewport=dict(zip(('width', 'height'), size)))
    context.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve();window.__meadowPerf=' + json.dumps(variant))
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(f'{variant}: {error}'))
    page.on('console', lambda message: errors.append(f'{variant}: {message.text}')
            if message.type == 'error' and 'Shader Error' in message.text else None)
    page.goto(base, wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && window.__slime?.ready", timeout=180000)
    page.evaluate("""preset=>{
      window.g=__game;window.a=g.app;window.s=__slime;
      a.renderer.setAnimationLoop(null);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(1/60)};
      window.view=null;
      a.ctx.onUpdate(()=>{
        if(!view)return;
        a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld();
      });
      g.graphics.set(preset);
    }""", preset)
    GAME['tap'](page, 'close')
    page.keyboard.press('F3')
    page.add_style_tag(content='.toast,#toast{display:none!important}')
    page.wait_for_function("g.cottage.parts.length>=32 && a.scene.getObjectByName('garden-build-teahall')?.children.length")
    page.evaluate("""async()=>{
      await g.sportsPark.ready;
      window.sportsObjects=a.scene.children.filter(o=>/^sport-|^sports-pool-water$|^运动公园草坪与步道$/.test(o.name));
      window.gl=a.renderer.getContext();
    }""")
    return page


def run(browser, base, preset, frames, repeat, size):
    errors = []
    cases = ('old', 'current', 'fast', 'no-sports')
    pages = {name: open_case(browser, base, name, preset, size, errors) for name in cases}
    gpu = pages['current'].evaluate("""()=>{
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    }""")
    report = {'gpu': gpu, 'preset': preset, 'viewport': size, 'framesPerSample': frames, 'views': {}}
    measure = """([site,frames,hide])=>{
      const [[x,z],eye,target]=site;
      for(const o of sportsObjects)o.visible=!hide;
      const y=s.world.support(x,z,Infinity,true)??0;
      s.teleport([x,y,z]);window.view=[eye,target];
      a.director.setTime(780);a.director.mode='clear';
      a.director.update(a.director.weather.time+80);
      step(10);gl.finish();
      const start=performance.now();step(frames);gl.finish();
      const ms=(performance.now()-start)/frames;
      const fields=a.ctx.grassField.native.filter(f=>['harbor','park'].includes(f.group.userData.theme));
      return {ms,tufts:fields.reduce((n,f)=>n+(f.group.userData.activeTufts??0),0),
        flowers:fields.reduce((n,f)=>n+f.group.children.filter(m=>m.isInstancedMesh&&m.visible)
          .reduce((sum,m)=>sum+m.count,0),0),
        scale:a.pipeline.sceneScale, sportsObjects:sportsObjects.length,
        coastTriangles:a.scene.getObjectByName('island-coastal-shelf').geometry.index.count/3,
        buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }"""
    for name, view in VIEWS.items():
        results = {key: [] for key in (*pages, 'hide-courts')}
        order = list(results)
        for page in pages.values():
            page.evaluate(measure, [view, 48, False])
        for turn in range(repeat):
            for key in order if turn % 2 == 0 else reversed(order):
                page = pages['current' if key == 'hide-courts' else key]
                measurement = page.evaluate(measure, [view, frames, key == 'hide-courts'])
                results[key].append(measurement)
                if name == 'harbor' and key in pages and turn == 0:
                    page.screenshot(path=OUT / f'harbor-meadow-perf-{preset}-{key}.jpg', type='jpeg', quality=91)
        report['views'][name] = results
        print(name, json.dumps({key: [round(v['ms'], 2) for v in values] for key, values in results.items()}), flush=True)
    assert not errors, errors
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--dir', type=Path, required=True)
    parser.add_argument('--preset', choices=['low', 'medium', 'high'], default='medium')
    parser.add_argument('--frames', type=int, default=24)
    parser.add_argument('--repeat', type=int, default=4)
    parser.add_argument('--width', type=int, default=960)
    parser.add_argument('--height', type=int, default=640)
    args = parser.parse_args()
    if not (args.dir / 'index.html').is_file():
        parser.error('Build the isolated benchmark first.')
    server = serve(args.dir.resolve())
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True,
                args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
            report = run(browser, f'http://127.0.0.1:{server.server_port}/?dynres=0', args.preset,
                         args.frames, args.repeat, [args.width, args.height])
            browser.close()
        (OUT / f'harbor-meadow-perf-{args.preset}.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    finally:
        server.shutdown()
