"""Portrait plates from the same procedural fish as the game. No external asset imports."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from base64 import b64decode
from subprocess import run
out=Path('.cache/steam/rights')
src=out/'fish-entry.ts'
src.write_text("""
import * as T from 'three';
import {anglingFish} from '../../../src/home/angling-fish';
import {extraFish} from '../../../src/life/fish-species';
import {OtterCompanion} from '../../../src/home/fishing-reference';
const scene=new T.Scene(),cam=new T.OrthographicCamera(-.66,.66,.66,-.66,.01,12)
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
cam.layers.enableAll()
r.setSize(512,512)
const a=new T.DirectionalLight(0xfff0db,2.33),b=new T.DirectionalLight(0xd6feff,1.2)
a.position.set(2,4,3);b.position.set(-1,3,-2)
scene.add(a,b,new T.HemisphereLight(0xeafcff,0xffdcc8,1.48))
window.pics={}
for(const f of extraFish){
 const o=anglingFish(f.id,false)
 scene.add(o);o.rotation.z=.13
 const box=new T.Box3().setFromObject(o,true),center=box.getCenter(new T.Vector3()),dims=box.getSize(new T.Vector3())
 cam.position.copy(center).add(new T.Vector3(.78,.54,4));cam.lookAt(center)
 cam.zoom=1.14/Math.max(dims.x,dims.y);cam.updateProjectionMatrix()
 r.render(scene,cam);window.pics[f.portrait]=r.domElement.toDataURL();scene.remove(o)
}
let drops=0
const actor=new OtterCompanion(scene,{emit(){drops++}})
actor.setPositionImmediate(.5,0,0)
cam.position.set(.8,3,4);cam.lookAt(0,.13,0)
for(let i=0;i<160;i++){
 if(i===38)actor.celebrateCatch()
 actor.update(1/30,i/30,{x:0,z:0},0,0,{slopeX:0,slopeZ:.05})
 actor.consumeWaveImpulses()
 if(i===108){r.render(scene,cam);window.sample=r.domElement.toDataURL()}
}
actor.dispose()
if(!drops||actor.group.parent)throw Error('otter wake/disposal')
window.done=drops
""")
run(['node','node_modules/esbuild/bin/esbuild',str(src),'--bundle','--outfile='+str(out/'fish.js')],check=True)
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,channel='chrome')
 page=b.new_page();page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
 page.goto('about:blank')
 page.on("pageerror",lambda e:print(str(e)[:160]))
 page.add_script_tag(path=str(out/'fish.js'))
 assert page.evaluate('window.done>0')
 data=page.evaluate('window.pics')
 assert len(data)==36,len(data)
 for key,value in data.items():
  dst=Path('public')/key
  assert dst.parent==Path('public/ocean/fish') and dst.is_file()
  if '--otter-only' not in sys.argv:
   dst.write_bytes(b64decode(value.split(',')[1]))
 (Path('qa/evidence/steam/rights')/'otter.png').write_bytes(b64decode(page.evaluate('window.sample').split(',')[1]))
 print('Rendered',len(data),'portraits; otter splash count',page.evaluate('window.done'))
 b.close()
