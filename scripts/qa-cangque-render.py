"""Compare both engines from the original gate camera, in isolated headless Chrome."""
import argparse,base64,json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
parser=argparse.ArgumentParser()
parser.add_argument('--source',type=Path,default=root.parent/'Gamedemo/cangque-island')
parser.add_argument('--base',default='http://127.0.0.1:5180/')
args=parser.parse_args()
eye=[-26,21,251]
target=[0,19,176]
offset=json.loads((root/'src/home/islands/cangque/placement.json').read_text())['z']
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    ctx=browser.new_context(viewport={'width':1280,'height':720},device_scale_factor=1)
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p=ctx.new_page()
    p.goto((args.source/'dev.html').as_uri()+'?lv=0&auto=1&w=1280&h=720',wait_until='domcontentloaded')
    p.wait_for_function('window.__ready || window.__err',timeout=150000)
    assert not p.evaluate('window.__err'),p.evaluate('window.__err')
    png=p.evaluate("async(cam)=>(await __shot({cam,frames:36,time:18}))[0]",eye+target)
    (out/'cangque-gate-original.png').write_bytes(base64.b64decode(png.split(',')[1]))
    p.close()
    p=ctx.new_page()
    p.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
    errors=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)))
    p.on('console',lambda m:errors.append(m.location.get("url","")+" "+m.text[:1200]) if m.type=='error' else None)
    p.add_init_script("localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'high',homeWeather:'clear',homeClockMinute:780}));")
    p.goto(args.base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    decline=p.get_by_text('暂时不养',exact=True)
    if decline.is_visible(): decline.click()
    p.evaluate("""async ([eye,target,offset])=>{
        const a=__app,s=__slime,o=__ocean,island=o.islands.cangque;
        a.renderer.setAnimationLoop(null);__game.graphics.set('high');
        for(const p of [eye,target]){p[1]-=.38;p[2]+=offset;}
        s.teleport([eye[0],10,eye[2]]);
        a.camera.fov=60;a.camera.updateProjectionMatrix();
        a.ctx.onUpdate(()=>{a.camera.position.fromArray(eye);a.camera.lookAt(...target);a.camera.updateMatrixWorld()});
        for(let i=0;i<600;i++){
          o.syncSea(eye[0],eye[2]);await new Promise(r=>setTimeout(r,12));
          if(i>40&&island.manifest&&!island.pending.size&&!island.queue.length&&!island.dirty)break;
        }
        window.gateCapture=()=>{for(let i=0;i<16;i++)a.step(.016);a.renderer.getContext().finish();};
        gateCapture();
      }""",[eye,target,offset])
    p.evaluate("__game.ui.setImmersive(true,false)")
    p.add_style_tag(content="body *:not(canvas):not(:has(canvas)){visibility:hidden!important}")
    p.evaluate('gateCapture()')
    for name,minute in [('port',780),('afternoon',960)]:
        encoded=p.evaluate("""minute=>{const a=__app;a.director.setTime(minute);a.director.mode='clear';
            a.director.update(a.director.weather.time+180);__homeCalib.setInstantExposure(true);gateCapture();
            return a.renderer.domElement.toDataURL('image/png').split(',')[1];}""",minute)
        (out/f'cangque-gate-{name}.png').write_bytes(base64.b64decode(encoded))
    assert not errors,errors
    browser.close()
original=Image.open(out/'cangque-gate-original.png').convert('RGB')
port=Image.open(out/'cangque-gate-port.png').convert('RGB')
assert original.size==port.size==(1280,720)
pair=Image.new('RGB',(1600,450))
for i,frame in enumerate((original,port)):
    pair.paste(frame.resize((800,450),Image.Resampling.LANCZOS),(i*800,0))
pair.save(out/'cangque-gate-comparison.jpg',quality=93)
print('Original and port captured at 1280x720, 60 degree vertical field of view.')

