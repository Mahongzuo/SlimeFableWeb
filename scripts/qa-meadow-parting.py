"""Fixed shots in an isolated production page with pointer lock disabled by the home helper."""
import argparse
import json
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright

home = runpy.run_path(str(Path(__file__).with_name('qa-home-companions.py')))
out = home['OUT'] / 'meadow-parting'
out.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument('tag', choices=['before', 'after'])
parser.add_argument('--base', default='http://127.0.0.1:5180/')
args = parser.parse_args()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    ctx, p = home['start'](browser, args.base + '?date=0925')
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append([m.location.get('url'), m.text[:700]]) if m.type == 'error' and 'favicon' not in m.location.get('url','') else None)
    if p.locator('dialog[open] [data-action=close]').count():
        home['tap'](p, 'close')
    p.evaluate("""()=>{
      g.ui.showHud(false);g.life.show(false);a.director.setTime(770);
      window.readFoot=()=>({foot:a.ctx.U.uSlimePos.value.toArray(),trail:a.ctx.U.uMeadowTrail.value.map(t=>t.w),
        eye:a.camera.position.toArray(),particles:s.latest?.particleCount});
      go(4,25);step(40)
    }""")
    stats = {}
    def shot(name):
        p.wait_for_timeout(300)
        stats[name] = p.evaluate('()=>{step(3);return readFoot()}')
        print(name, stats[name], flush=True)
        p.screenshot(path=out / f'{args.tag}-{name}.jpg', quality=93)
    shot('wall')
    p.evaluate("""()=>{
      go(5.6,34);step(20);
      const [x,y,z]=s.position;
      window.setEye=(d,h)=>look([x+.15*d,y+h,z+d],[x,y+.32,z]);
      setEye(2,.94);step(10)
    }""")
    shot('near')
    p.evaluate("setEye(1.55,.52)")
    shot('low')
    p.evaluate("setEye(4.8,2.8)")
    shot('play')
    p.evaluate("setEye(12.5,6.78)")
    shot('far')
    p.evaluate("setEye(2,.94);s.keys.add('KeyA');step(5);s.keys.clear()")
    stats['moving'] = p.evaluate("readFoot()")
    p.evaluate("go(8,34);step(20)")
    shot('released')
    stats['build'] = p.evaluate("""performance.getEntriesByType('resource').map(e=>e.name.split('/').pop())
        .filter(n=>/^(home|meadow-foliage)-.*js$/.test(n))""")
    stats['broken'] = p.evaluate("a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length")
    if args.tag == 'after':
        # Exercise the actual bundled GLSL, including the sign in world coordinates.
        stats['lateral'] = p.evaluate(r"""()=>{
          let fn;
          a.scene.traverse(o=>{fn ??= o.material?.vertexShader?.match(/vec2 sightlineLean\([^]+?\n\}/)?.[0]});
          if(!fn)throw Error('Missing sightline function');
          const gl=document.createElement('canvas').getContext('webgl2');
          const program=gl.createProgram();
          function add(type,source){
            const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\n'+source);gl.compileShader(sh);
            if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
            gl.attachShader(program,sh);
          }
          add(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}');
          add(gl.FRAGMENT_SHADER,`precision highp float;
            uniform vec3 cameraPosition,root; uniform float radius;
            out vec4 color;
            ${fn}
            void main(){vec2 lean=sightlineLean(root,vec4(0.,0.,0.,radius),.04,.6);
              color=vec4(.5+.5*lean,0.,1.);}`);
          gl.linkProgram(program);
          if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
          gl.useProgram(program);gl.viewport(0,0,1,1);
          function probe(x,z,d=2,r=.48){
            gl.uniform3f(gl.getUniformLocation(program,'root'),x,0,z);
            gl.uniform3f(gl.getUniformLocation(program,'cameraPosition'),0,.55,d);
            gl.uniform1f(gl.getUniformLocation(program,'radius'),r);
            gl.drawArrays(gl.POINTS,0,1);
            const pixel=new Uint8Array(4);
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            return [pixel[0]-128,pixel[1]-128];
          }
          return [probe(-.12,.6),probe(.12,.6),probe(0,.6),probe(1,.6),probe(.12,-.6),
            probe(.12,.6,13),probe(.12,.6,2,0),probe(.12,.6,0)];
        }""")
        left, right, *clear = stats['lateral']
        assert left[0] < -90 and right[0] > 90 and abs(left[1]) <= 1 and abs(right[1]) <= 1
        assert all(abs(v) <= 1 for pair in clear for v in pair)
    stats['errors'] = errors
    (out / f'{args.tag}.json').write_text(json.dumps(stats, indent=2))
    print(stats['build'], stats['moving'], errors, flush=True)
    assert not errors and not stats['broken']
    assert stats['near']['foot'][3] > 0 and stats['near']['particles'] > 0
    assert stats['near']['foot'] == stats['far']['foot']
    assert max(stats['moving']['trail']) > 0 and max(stats['released']['trail']) == 0
    ctx.close()
    browser.close()
