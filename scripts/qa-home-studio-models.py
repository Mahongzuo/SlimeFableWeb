"""Build the actual home-model adapters and exercise each source entry in isolated Chrome."""
import functools
import http.server
import json
from pathlib import Path
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
ENTRY = """
import * as T from 'three';
import {BUILD_ITEMS,propCollisionParts} from './src/home/build-catalog';
import {studioObjects,studioItemId,createStudioVisual,updateStudioVisual} from './src/home/studio/models';
import {spawnPackModel} from './src/home/model-pack';
import {modelDefinitions} from './src/world/linqi/studio/asset-registry.js';
async function create(id,props={}) {
  const def=BUILD_ITEMS[studioItemId(id)], p={id:'qa-'+id,itemId:def.id,x:0,y:0,z:0,yaw:0,scale:1,...props};
  let visual=createStudioVisual(def,p);
  if(visual){
    await visual.group.userData.ready;
    if(modelDefinitions[id] && !visual.group.children[0]?.userData.packModel)throw Error(id+' GLB unavailable');
  }
  else {
    let ready,fail;
    const loaded=new Promise((yes,no)=>{ready=yes;fail=no;});
    visual=spawnPackModel(T,def.asset,Math.max(def.width,def.depth),{onLoaded:ready,onError:()=>fail(id)});
    await loaded;
  }
  return {p,visual};
}
window.audit=async function() {
  const results=[];
  for(const item of studioObjects){
    const {p,visual}=await create(item.id);
    updateStudioVisual(visual,p,2,1/60,{x:0,z:0},()=>0,()=>item.category==='animal'?.5:null);
    updateStudioVisual(visual,p,2.3,.3,{x:75,z:75},()=>0,()=>item.category==='animal'?.5:null);
    const box=new T.Box3().setFromObject(visual.group), size=box.getSize(new T.Vector3());
    let n=0;visual.group.traverse(mesh=>{if(mesh.isMesh)n++;});
    if(!n||size.toArray().some(v=>!Number.isFinite(v)||v<=0))throw new Error(item.id+' empty geometry');
    results.push({id:item.id,meshes:n,size:size.toArray(),contacts:propCollisionParts(p).length});
    visual.dispose();
  }
  return results;
};
window.flock=async function() {
  const animals=studioObjects.filter(o=>o.category==='animal');
  const flock=await Promise.all(animals.map((o,i)=>create(o.id,{x:(i%8)*3,z:Math.floor(i/8)*3})));
  const wet=new Set(['mallard','goose','swan','koi','trout']), near={x:10,z:8}, far={x:180,z:180};
  const land=()=>0,wetGround=()=>.7,dry=()=>null;
  const world=new T.Group();
  for(const {p,visual} of flock){visual.group.position.set(p.x,p.y,p.z);world.add(visual.group);}
  const result={};
  for(const [key,camera] of [['near',near],['far',far]]) {
    for(const {p,visual} of flock)updateStudioVisual(visual,p,0,.3,camera,land,wet.has(p.itemId)?wetGround:dry);
    await new Promise(r=>setTimeout(r,30));
    for(const {p,visual} of flock)updateStudioVisual(visual,p,.01,.3,camera,land,wet.has(p.itemId)?wetGround:dry);
    const times=[];
    for(let frame=0;frame<360;frame++){
      const tick=performance.now();
      for(const {p,visual} of flock)updateStudioVisual(visual,p,frame/60,1/60,camera,land,wet.has(p.itemId)?wetGround:dry);
      times.push(performance.now()-tick);
    }
    times.sort((a,b)=>a-b);
    result[key]={p95:times[342],max:times.at(-1)};
  }
  await new Promise(r=>setTimeout(r,30));
  for(const {p,visual} of flock)updateStudioVisual(visual,p,6.3,.3,far,land,wet.has(p.itemId)?wetGround:dry);
  const batch=world.getObjectByName('studio-distant-herd');
  if(!batch||batch.instanceCount!==37||flock.some(({visual})=>!visual.group.userData.studioFar))throw Error('incomplete distant batch');
  let released=false;batch.geometry.addEventListener('dispose',()=>released=true);
  result.batchedSpecies=batch.instanceCount;
  for(const {p,visual} of flock){
    const pos=visual.group.position;
    if(Math.hypot(pos.x-p.x,pos.z-p.z)>2.3||Math.hypot(pos.x-p.x,pos.z-p.z)<.0001)throw Error(p.itemId+' roaming');
    if(wet.has(p.itemId)&&pos.y<.4)throw Error(p.itemId+' swimming');
    if(['swallow','sea-gull','kingfisher','bee'].includes(p.itemId)&&pos.y<.8)throw Error(p.itemId+' flight');
    updateStudioVisual(visual,p,6.5,.2,near,land,wet.has(p.itemId)?wetGround:dry);
    if(visual.group.userData.studioFar||!visual.group.children[0].visible)throw Error(p.itemId+' near restoration');
    visual.dispose();
  }
  result.batchReleased=released&&!world.children.length;
  if(!result.batchReleased)throw Error('distant batch resource leak');
  return result;
};
window.draw=async function(angle) {
  const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  r.setPixelRatio(1);r.setSize(820,570);r.outputColorSpace=T.SRGBColorSpace;
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(37,820/570,.05,80);
  cam.layers.enable(1);sc.background=new T.Color('#e5eee5'); const sun=new T.DirectionalLight('#fff1c7',2.3);
  sun.position.set(-4,8,9);sun.layers.enable(1);sc.add(sun);
  const sky=new T.HemisphereLight('#e3eefc','#b8ac98',2.1);sky.layers.enable(1);sc.add(sky);
  const grass=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({color:'#9da879'}));
  grass.rotation.x=-Math.PI/2;sc.add(grass);
  const {visual}=await create('cedar',{width:7,depth:3.2,ridgeRise:1.5,wood:'dark'});
  sc.add(visual.group);
  cam.position.set(...(angle===1?[5.4,4.4,10.7]:[-5.7,1.6,10.2]));cam.lookAt(0,1.7,.5);
  r.render(sc,cam);visual.dispose();r.dispose();
};
"""
BUNDLE = """require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync(0,'utf8'),
resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'iife',outfile:process.argv[1],logLevel:'error'});"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "models.js"
        subprocess.run(["node", "-e", BUNDLE, str(script)], input=ENTRY.encode("utf-8"), cwd=ROOT, check=True)
        class Handler(http.server.SimpleHTTPRequestHandler):
            def do_GET(self):
                if self.path == "/":
                    data = b"<style>*{margin:0}</style><canvas></canvas><script src='/qa-bundle.js'></script>"
                    self.send_response(200)
                    self.send_header("Content-Type","text/html")
                    self.end_headers()
                    self.wfile.write(data)
                elif self.path == "/qa-bundle.js":
                    self.send_response(200)
                    self.send_header("Content-Type", "application/javascript")
                    self.end_headers()
                    self.wfile.write(script.read_bytes())
                else:
                    super().do_GET()

            def log_message(self,*args):
                pass
        handler=functools.partial(Handler,directory=str(ROOT/"public"))
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(channel="chrome",headless=True,args=["--disable-features=PointerLock","--disable-background-timer-throttling"])
                page=b.new_page(viewport={"width":820,"height":570})
                page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
                page.goto("http://127.0.0.1:%d/"%server.server_port)
                results=page.evaluate("audit()")
                assert len(results)==155
                flock=page.evaluate("flock()")
                (OUT/"home-studio-animal-timing.json").write_text(json.dumps({"modelCount":37,"framesPerDistance":360,"millisecondsUpdatingModels":flock},indent=2),encoding="utf-8")
                for angle in (1,2):
                    page.evaluate("angle=>draw(angle)",angle)
                    page.locator("canvas").screenshot(path=str(OUT/f"home-studio-cedar-{angle}.png"))
                (OUT/"home-studio-models.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
                print("Loaded, animated and released",len(results),"registered home models")
                b.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__=="__main__":
    main()
