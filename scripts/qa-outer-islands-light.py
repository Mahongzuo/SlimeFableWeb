"""Matched clock, weather, optics and camera for the harbour and its three outer islands."""
import argparse,random,base64,functools,http.server,json,math,threading
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageStat
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
parser=argparse.ArgumentParser();parser.add_argument('version',choices=['before','after']);parser.add_argument('--build',type=Path,default=root/'dist');parser.add_argument('--home-only',action='store_true');args=parser.parse_args()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def copyfile(self,src,dst):
        try:super().copyfile(src,dst)
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
for port in random.sample(range(22000,48000),64):
    try:
        server=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Handler,directory=str(args.build)))
        break
    except OSError:continue
else:raise RuntimeError('无法分配本地验收端口')
threading.Thread(target=server.serve_forever,daemon=True).start()
north=json.loads((root/'src/home/islands/cangque/placement.json').read_text())['z']
views=[('home',[22,8,32],[0,2,2],58),('cangque',[-26,21,north+251],[0,19,north+176],60)]
for id,v,fov in [('atlantis',0,60),('four-harbors',4,50)]:
    m=json.loads((root/'src/home/islands'/id/'placement.json').read_text())
    def convert(p):
        x,y,z=p;a=m['yaw'];return [m['center'][0]+math.cos(a)*x+math.sin(a)*z,y-.38,m['center'][1]-math.sin(a)*x+math.cos(a)*z]
    v=m['views'][v];views.append((id,convert(v[:3]),convert(v[3:]),fov))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':960,'height':540});errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:2000]) if m.type=='error' and ('Shader Error' in m.text or 'GL_INVALID' in m.text) else None)
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:900}));")
    p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=160000)
    p.evaluate("""()=>{window.a=__app;window.s=__slime;window.o=__ocean;a.renderer.setAnimationLoop(null);a.pipeline.time=18;
      __game.ui.setImmersive(true,false);__homeCalib.setInstantExposure(true);
      window.eye=null;a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...aim);a.camera.updateMatrixWorld()}});
    }""")
    for id,eye,aim,fov in views[:1] if args.home_only else views:
        p.evaluate("""async ([id,e,t,f])=>{window.eye=e;window.aim=t;const [x,y,z]=e;s.teleport(e);a.camera.fov=f;a.camera.updateProjectionMatrix();
          const i=id==='cangque'?o.islands.cangque:o.islands.outer.find(i=>i.map.id===id);
          for(let j=0;j<1200;j++){o.syncSea(x,z);if(!i||j>28&&i.manifest&&!i.pending.size&&!i.queue.length&&!i.dirty&&i.shadows?.inspect().ready)break;await new Promise(r=>setTimeout(r,12));}
          s.teleport([x,(i?.bed(x,z)??s.world.terrain(x,z)??0)+.1,z]);}""",[id,eye,aim,fov])
        for label,minute in [('day',900),('dusk',1030),('night',0)]:
            data=p.evaluate("""minute=>{a.director.setTime(minute);a.director.mode='clear';a.director.update(a.director.weather.time+120);
               a.pipeline.cloudHook?.invalidate();for(let j=0;j<8;j++)a.step(.016);
               return a.renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1];}""",minute)
            (out/f'outer-islands-light-{id}-{label}-{args.version}.jpg').write_bytes(base64.b64decode(data))
        print(id,args.version,flush=True)
    b.close();assert not errors,errors
server.shutdown()
if args.version=='after':
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',19)
    for label in ['day','dusk','night']:
        sheet=Image.new('RGB',(1200,4*368),(29,34,37));d=ImageDraw.Draw(sheet)
        for j,(id,chinese) in enumerate([('home','凝露港'),('cangque','沧阙岛'),('atlantis','亚特兰蒂斯'),('four-harbors','四津岛')]):
            for k,version in enumerate(['before','after']):
                im=Image.open(out/f'outer-islands-light-{id}-{label}-{version}.jpg')
                d.text((k*600+8,j*368+1),chinese+' · '+('调整前' if k==0 else '暖光调整后'),fill='white',font=font)
                sheet.paste(im.resize((600,338)),(k*600,j*368+29))
        sheet.save(out/f'outer-islands-light-{label}-comparison.jpg',quality=91)

