"""Capture matching Atlantis flooring views in independent headless sessions."""
import argparse
import base64
import json
import re
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'qa/evidence'
SOURCE = ROOT.parent / 'Gamedemo/atlantis/source'
MAP = json.loads((ROOT / 'src/home/islands/atlantis/placement.json').read_text(encoding='utf-8'))
VIEWS = {
    'harbor': [24, 18, 490, 12, 5.4, 462],
    'grazing': [8, 7.55, 469, 24, 5.7, 463],
    'city': [20, 25, 245, -15, 10, 224],
}


def original(browser, scratch):
    template = (SOURCE / 'template.html').read_text(encoding='utf-8')
    build = (SOURCE / 'build.mjs').read_text(encoding='utf-8')
    files = re.findall(r"'([\w-]+\.js)'", re.search(r'const FILES = \[(.*?)\];', build).group(1))
    js = '\n'.join((SOURCE / 'src' / f).read_text(encoding='utf-8') for f in files + ['dev.js'])
    html = template.replace('/*SCRIPT*/', '(async()=>{' + js + '\n})().catch(e=>window.__err=String(e))')
    page = browser.new_page(viewport={'width': 1050, 'height': 620})
    page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page.route('http://localhost:5187/reference*', lambda route: route.fulfill(
        status=200, content_type='text/html;charset=utf-8', body=html))
    page.goto('http://localhost:5187/reference?auto=1&lv=0&w=1050&h=620', wait_until='domcontentloaded')
    page.wait_for_function('window.__ready || window.__err', timeout=150000)
    assert not page.evaluate('window.__err'), page.evaluate('window.__err')
    for name, view in VIEWS.items():
        url = page.evaluate('async cam=>(await __shot({cam,time:18,frames:12}))[0]', view)
        (scratch / f'original-{name}.png').write_bytes(base64.b64decode(url.split(',')[1]))
        print('original', name, flush=True)
    page.close()


def game(browser, args):
    page = browser.new_page(viewport={'width': 1050, 'height': 620}, device_scale_factor=1)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:900,homeWeather:'clear'}));""")
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:1600]) if 'Shader Error' in m.text else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if '/ocean/' in r.url and r.status >= 400 else None)
    page.goto(args.base, wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && window.__slime?.ready", timeout=150000)
    close = page.locator('dialog[open] [data-action=close]')
    if close.count():
        close.first.click()
    page.evaluate("""m=>{
      Object.assign(window,{a:__app,g:__game,s:__slime,o:__ocean,T:__app.ctx.THREE,m,eye:null,look:null});
      window.site=o.islands.outer.find(i=>i.map.id==='atlantis');
      g.ui.setImmersive(true,false);a.renderer.setAnimationLoop(null);a.pipeline.time=18;
      a.director.mode='clear';a.director.setTime(900);a.director.update(a.director.weather.time+180);
      __homeCalib.setInstantExposure(true);a.camera.fov=60;a.camera.updateProjectionMatrix();
      const c=Math.cos(m.yaw),n=Math.sin(m.yaw),[dx,dy,dz]=m.sun;
      const direction=new T.Vector3(c*dx+n*dz,dy,-n*dx+c*dz);
      const light=a.pipeline.updateAtmosphereAndLights.bind(a.pipeline);
      a.pipeline.updateAtmosphereAndLights=env=>{env.sunDir.copy(direction);a.ctx.U.uSunDir.value.copy(direction);light(env);};
      window.point=(x,y,z)=>[m.center[0]+c*x+n*z,y-.38,m.center[1]-n*x+c*z];
      a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
      window.view=async v=>{
        eye=point(...v.slice(0,3));look=point(...v.slice(3));
        const [x,,z]=eye;s.teleport([x,site.bed(x,z)??12,z]);
        for(let n=0;n<2500;n++){
          o.syncSea(x,z);
          if(n>12&&site.skyline.coverage.value===1&&!site.queue.length&&!site.pending.size&&!site.dirty)break;
          await new Promise(done=>setTimeout(done,24));
        }
        if(site.skyline.coverage.value!==1||site.queue.length||site.pending.size)throw Error('Atlantis streaming incomplete');
        for(let n=0;n<7;n++)a.step(.026);
        return a.renderer.domElement.toDataURL('image/png').split(',')[1];
      };
    }""", MAP)
    for name, view in VIEWS.items():
        encoded = page.evaluate('view', view)
        (args.scratch / f'{args.phase}-{name}.png').write_bytes(base64.b64decode(encoded))
        print(args.phase, name, flush=True)
        if name == 'harbor':
            ledges = page.evaluate("""radii=>{
              site.root.updateMatrixWorld(true);
              return radii.map(radius=>{
                const start=new T.Vector3(...point(24,24,Math.sqrt(radius**2-24**2)));
                const ray=new T.Raycaster(start,new T.Vector3(0,-1,0),0,30);
                ray.layers.enableAll();
                return ray.intersectObject(site.root,true).flatMap(hit=>{
                  const attr=hit.object.geometry?.getAttribute('sourceMat');
                  if(!attr||!hit.face)return [];
                  const id=Math.round(attr.getX(hit.face.a)*255);
                  return id===12||id===14?[[id,hit.point.y+.38]]:[];
                });
              });
            }""", [446.2, 448.8, 453.7, 461.73, 466.1, 471.65, 480.25, 484.85])
            assert all(hits and hits[0][0] == 12 for hits in ledges), ledges
            for hits, height in zip(ledges, [10, 10, 10, 5.68, 5.68, 5.68, 1.36, 1.36]):
                assert abs(hits[0][1]-height) < .02, hits
                assert sum(abs(hit[1]-height) < .02 for hit in hits) == 1, hits
    samples = page.evaluate("""async()=>{
      const mask=new Uint8Array(await site.assets.read('ground-mask'));
      const channels=[0,0,0];
      for(let i=0;i<mask.length;i+=4)for(let c=0;c<3;c++)if(mask[i+c]>200)channels[c]++;
      const ids=new Set(),groups=new Set();
      const seen=new Set();
      site.root.traverse(mesh=>{
        const geo=mesh.geometry;
        if(!geo||seen.has(geo)||!geo.hasAttribute('sourceMat'))return;seen.add(geo);
        const source=geo.getAttribute('sourceMat');
        for(const group of geo.groups??[])for(let j=group.start;j<group.start+group.count;j+=3){
          const id=Math.round(source.getX(geo.index.getX(j))*255);
          ids.add(id);if(id===12||id===13)groups.add(id+':'+group.materialIndex);
        }
      });
      return {bytes:mask.length,channels,ids:[...ids],groups:[...groups]};
    }""")
    assert samples['bytes'] == 1024 * 1024 * 4 and min(samples['channels']) > 1000, samples
    assert {1, 12, 13, 14}.issubset(samples['ids']), samples
    if args.phase == 'before':
        assert {'12:0', '13:7'}.issubset(samples['groups']), samples
    else:
        assert {'12:6', '13:7'}.issubset(samples['groups']), samples
        page.evaluate("g.graphics.set('low')")
        low = page.evaluate('view', VIEWS['harbor'])
        (args.scratch / 'after-low.png').write_bytes(base64.b64decode(low))
        page.evaluate("o.gates.spots.find(x=>x.id==='atlantis-homeward').act();eye=null;a.step(.025)")
        assert page.evaluate('!site.root.parent && Math.abs(s.position[0])<25')
    assert not errors, errors
    print(args.phase, samples, flush=True)
    page.close()


def comparison(scratch):
    width, height = 520, 307
    labels = {'harbor': '南港平台', 'grazing': '阶梯侧看', 'city': '城区铺装'}
    phases = [phase for phase in ('original', 'before', 'after') if (scratch / f'{phase}-harbor.png').exists()]
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 18)
    sheet = Image.new('RGB', (len(phases) * width, len(VIEWS) * (height+32)), (30, 35, 38))
    draw = ImageDraw.Draw(sheet)
    for row, name in enumerate(VIEWS):
        for col, phase in enumerate(phases):
            im = Image.open(scratch / f'{phase}-{name}.png').convert('RGB').resize((width, height), Image.Resampling.LANCZOS)
            draw.text((col*width+12,row*(height+32)+4), labels[name]+' · '+{'original':'原作','before':'修复前','after':'修复后'}[phase], font=font, fill='white')
            sheet.paste(im, (col*width,row*(height+32)+32))
    sheet.save(EVIDENCE / 'atlantis-floor-materials-comparison.jpg', quality=93, subsampling=0)
    low = scratch / 'after-low.png'
    Image.open(low).convert('RGB').save(EVIDENCE / 'atlantis-floor-materials-low.jpg', quality=92)
    if 'before' in phases:
        for name in VIEWS:
            images = [Image.open(scratch / f'{phase}-{name}.png').convert('RGB') for phase in ('before', 'after')]
            change = sum(ImageStat.Stat(ImageChops.difference(*images)).mean)/3
            assert change > .8, (name, change)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=['original', 'before', 'after'])
    parser.add_argument('--base', default='http://127.0.0.1:5180/')
    parser.add_argument('--scratch', type=Path, required=True)
    args = parser.parse_args()
    args.scratch.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        flags = ['--enable-unsafe-webgpu'] if args.phase == 'original' else ['--enable-webgl', '--use-gl=angle']
        browser = playwright.chromium.launch(channel='chrome', headless=True, args=flags+['--ignore-gpu-blocklist'])
        original(browser, args.scratch) if args.phase == 'original' else game(browser, args)
        browser.close()
    if args.phase == 'after':
        comparison(args.scratch)
