"""Photograph the central court from reproducible cameras in an isolated production session."""
import argparse,base64,io,json,math
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('stage',choices=['before','after'])
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
def pagoda(u,y,v):
    angle=math.pi-.79
    return [34+1.18*(u*math.cos(angle)+v*math.sin(angle)),18+1.18*(y+1.26),-72+1.18*(v*math.cos(angle)-u*math.sin(angle))]
views=[
    ('porch','红塔门廊',pagoda(12,2.1,25),pagoda(5.7,2,17.8)),
    ('foot','同一门廊贴地斜看',pagoda(9,.53,22.3),pagoda(6.1,.33,18.75)),
    ('gate','石门楼侧立面',[-22,37,-108],[-41,35,-92]),
    ('arcade','石门楼与连廊',[-22,22,-43],[-46,23,-64]),
    ('overlook','门楼与原小塔位置',[-14,55,-119],[-51,29,-77]),
    ('pavilion','小塔独立庭院',[-57,30,95],[-76,27,74])]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
    p=browser.new_page(viewport={'width':960,'height':560})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:1200]) if 'Shader Error' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
       localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:870,homeWeather:'clear'}))""")
    p.goto('http://127.0.0.1:5180',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
    p.evaluate("""()=>{Object.assign(window,{a:__app,o:__ocean,g:__game,s:__slime,site:__ocean.islands.outer[1],eye:null,look:null});
       a.renderer.setAnimationLoop(null);a.pipeline.time=18;g.ui.setImmersive(true,false);
       a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
       window.shot=async([cam,t])=>{const convert=p=>[p[0]+site.map.center[0],p[1]-.38,p[2]+site.map.center[1]];
         eye=convert(cam);look=convert(t);const x=eye[0]+(eye[0]-look[0])*.25,z=eye[2]+(eye[2]-look[2])*.25;
         s.teleport([x,17.64,z]);for(let k=0;k<1800;k++){o.syncSea(x,z);
           if(k>30&&site.manifest&&!site.pending.size&&!site.queue.length&&!site.dirty)break;
           await new Promise(r=>setTimeout(r,14));}
         if(!site.manifest||site.pending.size||site.queue.length)throw Error('incomplete court');
         a.camera.fov=51;a.camera.updateProjectionMatrix();
         for(let i=0;i<5;i++)a.step(.016);
         return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];};}""")
    for key,label,cam,target in views:
        for shift in ([-.65,0,.65] if args.stage=='after' and key in ['porch','gate','arcade'] else [0]):
            b=p.evaluate('shot',[[cam[0]+shift,cam[1],cam[2]],target])
            suffix='' if not shift else f'{shift:+.2f}'
            (out/f'four-sanctuaries-{args.stage}-{key}{suffix}.jpg').write_bytes(base64.b64decode(b))
    browser.close()
    assert not errors,errors
if args.stage=='after':
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',18)
    sheet=Image.new('RGB',(960,4*306),(31,34,37));draw=ImageDraw.Draw(sheet)
    for row,(key,title,_,_) in enumerate([views[0],views[2],views[4],views[5]]):
        for col,stage in enumerate(['before','after']):
            im=Image.open(out/f'four-sanctuaries-{stage}-{key}.jpg').resize((480,280),Image.Resampling.LANCZOS)
            sheet.paste(im,(col*480,row*306+26))
            draw.text((col*480+8,row*306),('修复前' if col==0 else '修复后')+' · '+title,font=font,fill='white')
    sheet.save(out/'four-sanctuaries-comparison.jpg',quality=92)
