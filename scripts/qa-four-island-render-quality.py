"""Compare island presets and resources in isolated production Chrome sessions."""
import argparse
import base64
import functools
import json
import re
import statistics
import threading
from collections import defaultdict
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'qa/evidence'
SIZE = (1050, 620)
SOURCE = {'atlantis': 'atlantis', 'four-harbors': 'four-harbors-island', 'cangque': 'cangque-island'}
VIEWS = {
    'atlantis': {'bridge': [20, 25, 245, -15, 10, 224], 'bank': [14, 9, 217, -17, 6.8, 190],
                 'dusk': [20, 25, 245, -15, 10, 224], 'night': [20, 25, 245, -15, 10, 224]},
    'four-harbors': {'court': [101.30, 53, 57.11, 10, 38, 74], 'quay': [477, 2.9, -4.3, 435, 10, -4.3]},
    'cangque': {'street': [-252, 13, 30, -242, 12, 22], 'ridge': [-213, 30, 79, -540, 83, -210]},
    'home': {'lake': [26, 9, 126, 0, -.3, 114], 'park': [-22, 12, 43, 14, 1, 66]},
}
LABELS = {'atlantis': '亚特兰蒂斯', 'four-harbors': '四津岛', 'cangque': '沧阙岛', 'home': '凝露港'}
SHOT_LABELS = {'bridge':'运河桥', 'bank':'贴水', 'dusk':'黄昏', 'night':'夜间', 'court':'内港', 'quay':'东钟港',
                'street':'临水商街', 'ridge':'远山林带', 'lake':'镜湖', 'park':'公园'}


class Static(SimpleHTTPRequestHandler):
    def translate_path(self, url):
        primary = Path(super().translate_path(url))
        return str(primary if primary.exists() else ROOT / 'public' / primary.relative_to(self.directory))

    def log_message(self, *_):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass


def placement(island):
    if island == 'home':
        return dict(center=[0, 0], yaw=0, sun=[.56, .27, -.78])
    data = json.loads((ROOT / 'src/home/islands' / island / 'placement.json').read_text())
    if island == 'cangque':
        data.update(center=[0, data['z']], yaw=0, sun=[-.80, .53, .49])
    return data


def original(browser, island, out, views):
    source = ROOT.parent / 'Gamedemo' / SOURCE[island] / 'source'
    build = (source / 'build.mjs').read_text(encoding='utf8')
    names = re.findall(r"'([\w-]+\.js)'", re.search(r'const FILES = \[(.*?)\];', build).group(1))
    script = '\n'.join((source / 'src' / f).read_text(encoding='utf8') for f in names + ['dev.js'])
    html = (source / 'template.html').read_text(encoding='utf8').replace('/*SCRIPT*/',
        '(async()=>{' + script + '\n})().catch(e=>window.__err=String(e))')
    page = browser.new_page(viewport=dict(width=SIZE[0], height=SIZE[1]))
    page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page.route('http://localhost:5187/reference*', lambda route: route.fulfill(
        status=200, content_type='text/html;charset=utf-8', body=html))
    page.goto('http://localhost:5187/reference?auto=1&lv=0&w=1050&h=620', wait_until='domcontentloaded')
    page.wait_for_function('window.__ready||window.__err', timeout=180000)
    assert not page.evaluate('window.__err'), page.evaluate('window.__err')
    for name, view in views.items():
        if name in ('dusk','night'):
            continue
        encoded = page.evaluate("async cam=>(await __shot({cam,time:18,frames:16}))[0]", view)
        (out / f'{island}-{name}-original.png').write_bytes(base64.b64decode(encoded.split(',')[1]))
    page.close()


INIT = """({island,map,quality})=>{
  Object.assign(window,{a:__app,g:__game,s:__slime,o:__ocean,T:__app.ctx.THREE,eye:null,aim:null});
  a.renderer.setAnimationLoop(null);g.ui.setImmersive(true,false);g.graphics.set(quality);
  a.pipeline.dynamicRes.enabled=false;
  __homeCalib.setInstantExposure(true);a.camera.fov=60;a.camera.updateProjectionMatrix();
  window.site=island==='cangque'?o.islands.cangque:o.islands.outer.find(i=>i.map.id===island);
  const c=Math.cos(map.yaw),n=Math.sin(map.yaw),[dx,dy,dz]=map.sun;
  const sun=new T.Vector3(c*dx+n*dz,dy,-n*dx+c*dz).normalize();
  const baseLight=a.pipeline.updateAtmosphereAndLights.bind(a.pipeline);
  let useReference=true;
  a.pipeline.updateAtmosphereAndLights=env=>{
    if(useReference){env.sunDir.copy(sun);a.ctx.U.uSunDir.value.copy(sun);}
    baseLight(env);
  };
  function point(x,y,z){return [map.center[0]+c*x+n*z,y-(site ? .38 : 0),map.center[1]-n*x+c*z];}
  const camera=()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...aim);a.camera.updateMatrixWorld();}};
  a.ctx.onUpdate(camera);
  const tick=()=>a.step(.025);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const gate=id=>o.gates.spots.find(item=>item.id===id);
  window.enter=async name=>{
    const start=performance.now();gate('outer-chart').act();
    [...document.querySelectorAll('dialog[open] button')].find(b=>b.textContent.includes(name)).click();
    const dest=gate(island+'-homeward').position;
    for(let k=0;k<2200;k++){
      o.syncSea(dest[0],dest[2]);o.arriveAtQuay();if(!s.inputLock)break;await wait(25);
    }
    if(Math.abs(s.position[0]-dest[0])+Math.abs(s.position[2]-dest[2])>45)throw Error(island+' arrival');
    return performance.now()-start;
  };
  window.leave=()=>{
    eye=null;gate(island+'-homeward').act();for(let k=0;k<3;k++)tick();
    return {x:s.position[0],z:s.position[2],active:!!site.assets||!!site.controller,water:a.pipeline.waters.length};
  };
  window.capture=async ({view,minute,frames})=>{
    a.director.mode='clear';a.director.setTime(minute);a.director.update(a.director.weather.time+180);
    useReference=minute===900;
    eye=point(...view.slice(0,3));aim=point(...view.slice(3));camera();
    const [x,,z]=eye;
    s.teleport([x,site?.bed(x,z)??2,z]);
    if(site){
      for(let n=0;n<2200;n++){
        o.syncSea(x,z);await wait(24);
        if(n>32&&site.skyline.coverage.value===1&&!site.pending.size&&!site.queue.length&&!site.dirty)break;
      }
      if(!site.manifest||site.pending.size||site.queue.length)throw Error(island+' streaming');
      await wait(170);o.syncSea(x,z);
    }
    const gl=a.renderer.getContext();
    const cold=performance.now();tick();gl.finish();
    const firstFrame=performance.now()-cold;
    for(let k=0;k<17;k++)tick();
    const perf=[];
    for(let k=0;k<frames;k++){const t=performance.now();tick();gl.finish();perf.push(performance.now()-t);}
    const meshes={0:0,1:0,2:0};let triangles=0;
    a.scene.traverseVisible(mesh=>{
      const match=mesh.name.match(/^island-foliage-lod-([012])$/);
      if(match){meshes[match[1]]+=mesh.count;triangles+=mesh.count*mesh.geometry.index.count/3;}
    });
    const canals=a.pipeline.waters.filter(e=>e.mesh.name===island+'-canal');
    const mirror=a.pipeline.water.uReflPlaneY.value;
    return {image:a.renderer.domElement.toDataURL('image/png').split(',')[1],firstFrame,perf,meshes,triangles,
      resolution:[a.pipeline.hdrTarget.width,a.pipeline.hdrTarget.height],
      calls:a.renderer.info.render.calls,geometry:a.renderer.info.memory.geometries,channels:site?.shadows?.inspect(),
      canals:canals.length,daylight:a.pipeline.water.uDaylight.value,
      mirror:a.pipeline.water.uUsePlanar.value===1&&canals.some(c=>Math.abs(mirror-c.level)<.12)};
  };
  window.waterProbe=()=>{
    const expected=island==='atlantis'?6.12:6.42;
    let wet=null;
    for(let dz=-100;dz<=100&&!wet;dz+=4)for(let dx=-100;dx<=100;dx+=4){
      const x=eye[0]+dx,z=eye[2]+dz,y=site.inlandLevel(x,z);
      if(Math.abs((y??0)-expected)<.002&&(site.bed(x,z)??99)<y-1){wet=[x,y,z];break;}
    }
    if(!wet)throw Error(island+' no surveyed canal');
    const [x,y,z]=wet;
    // Drive the actual pipeline above and below the same surface.
    const oldEye=eye,oldAim=aim;
    eye=[x,y-.36,z];aim=[x+1,y-.55,z+3];camera();s.teleport([x,y-.45,z]);tick();tick();
    const under=a.pipeline.inlandWaterLevel(x,z);
    const post=a.pipeline.postHook.compositeMat.uniforms;
    const submerged=post.uOcean.value===1&&post.uCamDepth.value>.3;
    eye=[x,y+.45,z];aim=[x+1,y,z+3];camera();s.teleport([x,y+.35,z]);tick();tick();
    const above=post.uCamDepth.value===0;
    eye=oldEye;aim=oldAim;
    return {wet,under,submerged,above};
  };
}"""


def game(browser, base, phase, quality, island, views, out, frames, exercise, mobile):
    width,height = (430,850) if mobile else SIZE
    page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=1,
                            is_mobile=mobile, has_touch=mobile)
    page.add_init_script(f"""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({{v:1,quality:'{quality}',homeClockMinute:900,homeWeather:'clear'}}));""")
    errors, requests = [], set()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:4500]) if 'Shader Error' in m.text else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if '/ocean/' in r.url and r.status >= 400 else None)
    page.on('request', lambda r: requests.add(r.url.split('/ocean/', 1)[-1]) if '/ocean/' in r.url else None)
    for attempt in range(2):
        page.goto(base, wait_until='domcontentloaded')
        try:
            page.wait_for_function("window.__game?.state==='play'&&window.__slime?.ready", timeout=45000)
            break
        except BrowserTimeout:
            state=page.evaluate("({state:window.__game?.state,slime:window.__slime?.ready})")
            if attempt or errors:
                raise RuntimeError((phase, quality, island, state, errors))
    decline = page.get_by_text('暂时不养', exact=True)
    if decline.is_visible():
        decline.click()
    page.evaluate(INIT, dict(island=island, map=placement(island), quality=quality))
    stats = {}
    if island != 'home':
        stats['entryMs'] = page.evaluate('enter', LABELS[island])
        print(phase, quality, island, 'arrived', round(stats['entryMs']), flush=True)
    last = None
    for i, (name, view) in enumerate(views.items()):
        result = page.evaluate('capture', dict(view=view, minute={'dusk':1020,'night':1330}.get(name,900), frames=frames))
        picture = result.pop('image')
        times = sorted(result.pop('perf'))
        if times:
            result.update(p50=round(statistics.median(times), 2), p95=round(times[int((len(times)-1)*.95)], 2))
        suffix = '-mobile' if mobile else ''
        (out / f'{island}-{name}-{phase}-{quality}{suffix}.png').write_bytes(base64.b64decode(picture))
        stats[name] = result
        last = result
        print(phase, quality, island, name, result, flush=True)
        assert not errors, errors
        if i==0 and exercise and phase=='after' and island in ('atlantis','four-harbors'):
            stats['water'] = page.evaluate('waterProbe')
            assert stats['water']['above'] and stats['water']['submerged'], stats['water']
    stats['requests'] = sorted(requests)
    if quality == 'low' and phase == 'after':
        assert not any(re.search(r'canopy-high|crown-high|foliage-(high|middle)', asset) for asset in requests), requests
    if phase == 'after' and island in ('atlantis', 'four-harbors'):
        assert last and last['canals'] >= 1, stats
        if quality == 'high':
            assert any('foliage-high.pack' in entry for entry in requests), requests
    if island != 'home':
        stats['return'] = page.evaluate('leave')
        assert not stats['return']['active'] and abs(stats['return']['x'])<30, stats['return']
        if exercise:
            page.evaluate('enter', LABELS[island])
            repeated = page.evaluate('leave')
            assert repeated['water']==stats['return']['water'] and not repeated['active'], repeated
    assert not errors, errors
    page.close()
    return stats


def sheet(out, island):
    images = defaultdict(list)
    for name in VIEWS[island]:
        for phase, label in [('original','原作 · 高'),('before-high','修复前 · 高'),('after-high','修复后 · 高')]:
            path = out / f'{island}-{name}-{phase}.png'
            if path.exists():
                images[name].append((path, label))
    if not images:
        return
    width, height = 420, 248
    panel = Image.new('RGB', (max(len(row) for row in images.values())*width, len(images)*(height+29)), (30,35,37))
    draw = ImageDraw.Draw(panel)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',16)
    for y,(name, row) in enumerate(images.items()):
        for x,(path, label) in enumerate(row):
            image = Image.open(path).convert('RGB').resize((width,height), Image.Resampling.LANCZOS)
            draw.text((x*width+8,y*(height+29)+4),f'{LABELS[island]} · {SHOT_LABELS[name]} · {label}',font=font,fill='white')
            panel.paste(image,(x*width,y*(height+29)+29))
    panel.save(EVIDENCE / f'four-island-render-{island}.jpg',quality=93)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phase',choices=['original','before','after'])
    parser.add_argument('--dist',type=Path,default=ROOT/'dist')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--islands',nargs='+',choices=VIEWS,default=list(VIEWS))
    parser.add_argument('--quality',choices=['low','medium','high','ultra'],default='high')
    parser.add_argument('--frames',type=int,default=24)
    parser.add_argument('--first-view',action='store_true')
    parser.add_argument('--views',nargs='+')
    parser.add_argument('--exercise',action='store_true')
    parser.add_argument('--mobile',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    report={}
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(args.dist))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                flags=['--enable-unsafe-webgpu'] if args.phase=='original' else ['--enable-webgl','--use-gl=angle']
                browser=pw.chromium.launch(channel='chrome',headless=True,args=flags+['--ignore-gpu-blocklist'])
                for name in args.islands:
                    views=VIEWS[name]
                    if args.views:
                        views={label:view for label,view in views.items() if label in args.views}
                        if not views:
                            continue
                    if args.first_view:
                        views=dict([next(iter(views.items()))])
                    if args.phase=='original':
                        if name in SOURCE:
                            original(browser,name,args.out,views)
                    else:
                        report[name]=game(browser,f'http://127.0.0.1:{server.server_port}/',args.phase,args.quality,name,views,args.out,args.frames,args.exercise,args.mobile)
                browser.close()
        finally:
            server.shutdown()
    if report:
        name='-'.join([args.phase,args.quality,*args.islands])+('-mobile' if args.mobile else '')+'.json'
        (args.out/name).write_text(json.dumps(report,indent=2),encoding='utf8')
    if args.phase=='after' and args.quality=='high':
        for name in args.islands:sheet(args.out,name)
