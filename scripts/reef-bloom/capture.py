"""Repeat underwater camera positions against two local builds in isolated Chromium."""
from pathlib import Path
import sys, json, http.server, functools, threading
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/reef-bloom'
out.mkdir(parents=True,exist_ok=True)
label=sys.argv[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def translate_path(self,path):
  target=Path(super().translate_path(path))
  if target.is_file() or target.is_dir():return str(target)
  return str(root/'public'/target.relative_to(self.directory))
 def copyfile(self,*a):
  try:super().copyfile(*a)
  except ConnectionError:pass
# Pin HTML and compiled assets for long captures while other builds refresh dist.
directory=out/'snapshot' if '--snapshot' in sys.argv else root/'dist'
print(directory,[f.name for f in (directory/'assets').glob('home-*.js')],flush=True)
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(directory))) as server,sync_playwright() as pw:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 base='http://127.0.0.1:'+str(server.server_port)
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 if label=='contact':
  # The old fixed probe is now inside a reserved story-island zone on
  # some seeds. Find an actual streamed outcrop before exercising the same assertions.
  path=root/'scripts/qa-home-reef-contact.py'
  program=path.read_text('utf8').replace('visit(5,-.8,-580);step(2);',"""
      for(const [x,z] of [[5,-580],[1100,-820],[-1190,630],[1450,1300],[-1630,-900]]){
        o.syncSea(x,z);visit(x,-.8,z);step(2);
        if([...o.islands.tiles.values()].some(t=>t.mesh.userData.near&&t.outcrops?.boxes.length)){
          window.probePoint=[x,z];break;
        }
      }
  """).replace('return {tiles:tiles.length','return {at:window.probePoint,tiles:tiles.length')
  env=dict(__name__='reef_contact',__file__=str(path))
  exec(compile(program,str(path),'exec'),env)
  env['check'](browser,base,out)
  sys.exit()
 p=browser.new_page(viewport={'width':1320,'height':800})
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:823,homeWeather:'clear',quality:'medium',life:{sailing:{waters:307,flag:4205,reserve:0,run:null}}}))""")
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:1400]) if 'Shader Error' in m.text or 'CONTEXT_LOST' in m.text else None)
 p.goto(base,wait_until='domcontentloaded')
 p.wait_for_function("window.__ocean?.reef && window.__slime?.ready && __game.state==='play'",timeout=165000)
 close=p.get_by_text('暂时不养',exact=True)
 if close.is_visible():close.click()
 p.evaluate("""()=>{
  Object.assign(window,{o:__ocean,s:__slime,g:__game,a:__app,T:__app.ctx.THREE,R:__ocean.reef,view:null});
  a.renderer.setAnimationLoop(null);g.ui.setImmersive(true,false);
  a.director.setTime(825);window.__homeCalib?.setInstantExposure(true);
  a.ctx.onUpdate(()=>{if(view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld()}})
  window.tick=(n=1)=>{while(n--)a.step(.032)};
  window.dive=(x,y,z)=>{view=null;o.syncSea(x,z);s.teleport([x,y,z]);s.submerged=s.swimming=true;o.mode='diving';a.pipeline.setUnderwater?.(true);tick(4)}
  dive(5,-4.5,-97)
 }""")
 p.wait_for_function('()=>{tick();return R.root.visible&&R.boxes.length>20}',timeout=100000)
 p.add_style_tag(content='.toast,#toast{display:none!important}')
 def counts():
  return p.evaluate("""()=>{let calls=0,faces=0;R.root.traverseVisible(m=>{if(m.isMesh){calls++;faces+=m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3}});return {calls,faces,rocks:R.boxes.length,submerged:s.submerged}}""")
 data=counts()
 print(data,flush=True)
 if label=='before':
  shots=p.evaluate("""()=>{
   const sites=R.batches.map(({mesh:m})=>{
    const mat=new T.Matrix4(),points=[];
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,mat); const [x,y,z]=mat.elements.slice(12,15),size=new T.Vector3().setFromMatrixScale(mat).x;
      if(y<-3 && y>-17 && Math.hypot(x-5,z+97)<26)points.push([x,y,z,size])
    }return points.sort((a,b)=>b[3]-a[3])
   })
   const poses={}
   for(const [key,indices] of [['coral',[10,11,12]],['kelp',[7,8,9]],['stone',[0,1,2,3,4,5,6]]]){
    const [x,y,z,r]=indices.flatMap(i=>sites[i]).sort((a,b)=>b[3]-a[3])[0]
    const h=key==='stone'?.33:.46;
    poses[key]=[[x+1.24*r,y+(h+.55)*r,z+.93*r],[x,y+h*r,z]]
    if(key==='coral'){
      poses.low=[[x-.89*r,a.ctx.islandCoast.surfaceAt(x-.89*r,z+1.18*r)+.19,z+1.18*r],[x,y+.47*r,z]];
      poses.wide=[[x-4.5,y+3.6,z+6.8],[x,y+.22,z]]
    }
   }
   return poses
  }""")
  shots['lagoon']=[[869,-2.4,-201],[873,-4.7,-209]]
  shots['shelf']=[[874,-4.95,-205.4],[873,-4.6,-207.9]]
  (out/'views.json').write_text(json.dumps(shots,indent=1))
 else:shots=json.loads((out/'views.json').read_text())
 for k,v in shots.items():
  if label!='before' and k in ['coral','kelp','stone']:
   p.evaluate("([x,y,z])=>dive(x+3,y+1,z-2)",v[1])
  if k=='lagoon':
   p.evaluate("dive(864,-3,-201)")
   p.wait_for_function('()=>{tick();return !!a.ctx.scene.getObjectByName("Palace grounds")}',timeout=70000)
   p.evaluate("tick(6)")
  p.evaluate('v=>{view=v;tick(3)}',v)
  p.screenshot(path=out/(label+'-'+k+'.jpg'),quality=95)
  print(k,v,flush=True)
 (out/(label+'.json')).write_text(json.dumps(dict(**data,errors=errors),indent=1))
 assert not errors,errors
 browser.close()
 server.shutdown()
