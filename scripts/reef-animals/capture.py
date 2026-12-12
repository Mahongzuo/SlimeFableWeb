"""Inspect production models, using the same reef and camera marks on both builds."""
import http.server,threading,functools,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/reef-animals'
label=sys.argv[1]
folder=root/'dist' if '--snapshot' not in sys.argv else out/'build'
out.mkdir(parents=True,exist_ok=True)
print([f.name for f in (folder/'assets').glob('home-*.js')],flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def translate_path(self,path):
  target=Path(super().translate_path(path))
  if target.exists():return str(target)
  return str(root/'public'/target.relative_to(self.directory))
 def copyfile(self,*a):
  try:super().copyfile(*a)
  except ConnectionError:pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(folder))) as server,sync_playwright() as pw:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':1200,'height':764})
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:823,homeWeather:'clear',quality:'medium',life:{sailing:{waters:307,flag:4205,reserve:0,run:null}}}))""")
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:1500]) if 'Shader Error' in m.text or 'CONTEXT_LOST' in m.text else None)
 p.goto('http://127.0.0.1:'+str(server.server_port),wait_until='domcontentloaded')
 p.wait_for_function("window.__ocean?.marineLife && window.__slime?.ready && __game.state==='play'",timeout=180000)
 close=p.get_by_text('暂时不养',exact=True)
 if close.is_visible():close.click()
 p.add_style_tag(content='.toast,#toast{display:none!important}')
 print(p.evaluate("""()=>{
  Object.assign(window,{o:__ocean,s:__slime,g:__game,a:__app,T:__app.ctx.THREE,M:__ocean.marineLife,view:null});
  a.renderer.setAnimationLoop(null);g.ui.setImmersive(true,false);
  a.director.setTime(825);window.__homeCalib?.setInstantExposure(true);
  a.ctx.onUpdate(()=>{if(view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld()}})
  window.tick=(n=1)=>{while(n--)a.step(.032)};
  o.syncSea(866,-3.1,-204);s.teleport([866,-3.1,-204]);s.submerged=s.swimming=true;o.mode='diving';a.pipeline.setUnderwater?.(true);tick(4);
  return M.presetActors.map(a=>a.species.id)
 }"""),flush=True)
 p.wait_for_function('()=>{tick();return !!a.ctx.scene.getObjectByName("Palace grounds")}',timeout=70000)
 def shoot(key,pos,aim):
  p.evaluate('v=>{view=v;tick(3)}',[pos,aim])
  p.screenshot(path=out/(label+'-'+key+'.jpg'),quality=96)
  print(key,flush=True)
 if label!='motion':shoot('lagoon',[869,-2.4,-201],[873,-4.7,-209])
 print(p.evaluate("""()=>{
   const site=o.islands.outer.find(i=>i.map?.id==='crystal-palace');
   const ani=site.animate.bind(site);site.animate=(_,p)=>ani(0,p);
   const original=M.update.bind(M);
   window.focusActor=(id,t)=>{
    const who=M.presetActors.find(r=>r.species.id===id);
    if(!who)throw Error('missing '+id);
    for(const r of M.presetActors)r.group.visible=r===who;
    for(const r of M.proceduralActors)r.group.visible=false;
    const omega=who.species.speed/Math.max(1.5,who.radius);
    who.dir=1;who.phase=-t*omega;who.baseY=-3.22;who.centerX=871-who.radius;who.centerZ=-206;
    who.group.scale.setScalar(1);
    M.update=()=>original(t,0,null,false,[]);
    M.update();
    return [id,who.group.position.toArray(),who.group.children.length]
   }
   return !!site
 }"""),flush=True)
 if label=='motion':
  import subprocess
  with subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-vcodec','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',str(out/'swim.mp4')],stdin=subprocess.PIPE) as enc:
   for key in ['sea-turtle','moon-jelly','manta-ray']:
    print(key,flush=True)
    for i in range(78):
     p.evaluate("""([key,u])=>{
       const [,pos]=focusActor(key,u+.24);
       const [x,y,z]=pos;
       const jelly=key==='moon-jelly', ray=key==='manta-ray';
       const angle=.56+.22*u,reach=ray?3.12:jelly?1.95:1.98;
       view=[[x+Math.sin(angle)*reach,y+(ray?1.42:jelly?-.07:.97-.23*u),z+Math.cos(angle)*reach],[x,y-(jelly?.31:0),z]];
       tick();
     }""",[key,i/24])
     enc.stdin.write(p.screenshot(type='jpeg',quality=95))
   enc.stdin.close()
   assert enc.wait()==0
  assert not errors,errors
  b.close()
  server.shutdown()
  sys.exit(0)
 for key,id,t,eye,aim in [
  ('turtle','sea-turtle',.86,[872.62,-2.38,-204.43],[871,-3,-206]),
  ('turtle-side','sea-turtle',1.89,[872.77,-3.10,-205.37],[871,-3.05,-206]),
  ('moon','moon-jelly',1.84,[872.13,-3.38,-204.9],[871,-3.51,-206]),
  ('ray','manta-ray',.85,[873.14,-1.85,-203.87],[871,-3.13,-206.13]),
  ('lantern','lantern-fish',1.5,[872.12,-2.89,-205.26],[871,-3,-206])]:
  print(p.evaluate('([id,t])=>focusActor(id,t)',[id,t]),flush=True)
  shoot(key,eye,aim)
 p.evaluate('M.root.visible=false')
 shoot('lagoon-jelly',[876.85,-2.45,-203.68],[875,-2.78,-205])
 shoot('school',[879.52,-2.49,-205.64],[878,-2.9,-207])
 assert not errors,errors
 b.close()
 server.shutdown()
