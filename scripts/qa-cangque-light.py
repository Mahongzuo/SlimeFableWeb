"""Fixed-clock, exposure-settled harbor and gate captures in isolated Chromium."""
import argparse,base64,json
from pathlib import Path
from PIL import Image,ImageStat
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('version',choices=['before','after','playtest'])
parser.add_argument('--base',default='http://127.0.0.1:5180/')
args=parser.parse_args()
out=Path(__file__).resolve().parents[1]/'qa/evidence'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1040,'height':624})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p.goto(args.base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    p.evaluate("""()=>{const a=__app;a.renderer.setAnimationLoop(null);__game.graphics.set('high');
      a.ctx.onUpdate(()=>{a.camera.position.set(-5,5.5,10);a.camera.lookAt(12,1.6,18);a.camera.updateMatrixWorld()});
      window.take=(minute)=>{a.director.setTime(minute);a.director.mode='clear';a.director.update(a.director.weather.time+180);
        __homeCalib.setInstantExposure(true);for(let i=0;i<50;i++)a.step(1/60);a.renderer.getContext().finish();
        return {day:a.director.sky.daylight,minute:a.director.minute};};}""")
    p.add_style_tag(content="body *:not(canvas):not(:has(canvas)){visibility:hidden!important}")
    for name,minute in [('noon',720),('midnight',0)]:
        values=p.evaluate('t=>take(t)',minute)
        assert values['minute']==minute and values['day']==(1 if name=='noon' else 0),values
        path=out/f'cangque-home-{name}-{args.version}.png'
        encoded=p.evaluate("()=>{__app.step(1/60);return __app.renderer.domElement.toDataURL().split(',')[1]}")
        path.write_bytes(base64.b64decode(encoded))
        mean=ImageStat.Stat(Image.open(path).convert('L').crop((120,280,960,590))).mean[0]
        print(name,values,mean,flush=True)
    b.close()

