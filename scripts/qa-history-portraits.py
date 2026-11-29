"""Rebuild historical character thumbnails and the unlabelled casting sheet from gameplay geometry."""
import base64
import argparse
import io
import json
import subprocess
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
THUMBS = ROOT / 'content/people/portraits'
BUNDLE = """
import * as T from 'three';
import {people} from './content/people/index';
import {createPersonModel} from './src/home/people/model';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(240,280);renderer.outputColorSpace=T.SRGBColorSpace;
renderer.setClearColor(0xe9e3d5);
const scene=new T.Scene();scene.add(new T.HemisphereLight(0xfff5e3,0xd7cac0,1.7));
const sun=new T.DirectionalLight(0xfff4e4,2);sun.position.set(-2,3,4);scene.add(sun);
const rim=new T.DirectionalLight(0xffffff,1.4);rim.position.set(2,2,-2);scene.add(rim);
const camera=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,20);
let model=null;window.ids=people.map(p=>p.id);
window.renderPerson=(id,yaw,zoom,action,t,detail)=>{
  model?.dispose();model=createPersonModel(people.find(p=>p.id===id),detail);
  scene.add(model.group);model.group.rotation.y=yaw;model.pose(action,t);
  const close=zoom==='head',height=people.find(p=>p.id===id).look.height;
  let extent=close?.67:2.34,aim=close?height*.866:height*.49;
  if(action==='swim'){extent=2.35;aim=.3;}
  if(action==='sit')aim-=.26;
  camera.left=-extent*240/560;camera.right=-camera.left;camera.top=extent/2;camera.bottom=-extent/2;
  camera.position.set(0,aim+.08,3.8);camera.lookAt(0,aim,0);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  return {url:renderer.domElement.toDataURL(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
};
"""


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only',nargs='+',help='只更新列出的永久人物 ID 的图鉴头像')
    args=parser.parse_args()
    OUT.mkdir(exist_ok=True)
    THUMBS.mkdir(exist_ok=True)
    build = """import {build} from 'esbuild';const code=await new Promise(r=>{
      let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>r(s))});
      const out=await build({stdin:{contents:code,resolveDir:process.cwd(),loader:'ts'},bundle:true,
          format:'iife',logLevel:'silent',write:false});process.stdout.write(out.outputFiles[0].text)"""
    bundle = subprocess.run(['node','--input-type=module','-e',build], input=BUNDLE, capture_output=True,
                            encoding='utf-8',cwd=ROOT,check=True).stdout
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
        page=browser.new_page()
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        page.goto('about:blank')
        page.add_script_tag(content=bundle)
        ids=page.evaluate('ids')
        def frame(pid,yaw,zoom='all',action='idle',time=.7,detail='near'):
            res=page.evaluate('p=>window.renderPerson(...p)',[pid,yaw,zoom,action,time,detail])
            return Image.open(io.BytesIO(base64.b64decode(res['url'].split(',')[1]))).convert('RGB'),res
        if args.only:
            for pid in args.only:
                if pid not in ids: raise ValueError('未登记人物 '+pid)
                portrait,_=frame(pid,-.18,'head')
                portrait.resize((144,168),Image.Resampling.LANCZOS).save(THUMBS/(pid+'.webp'),quality=88)
            browser.close()
            return
        sheet=Image.new('RGB',(6*180,4*210),'#e9e3d5')
        pilot_views=Image.new('RGB',(6*180,3*210))
        metrics=[]
        for i,pid in enumerate(ids):
            pose,res=frame(pid,-.20)
            sheet.paste(pose.resize((180,210),Image.Resampling.LANCZOS),(i%6*180,(i%24)//6*210))
            if i%24==23 or i==len(ids)-1:
                suffix='' if i<24 else '-'+str(i//24+1)
                sheet.save(OUT/('history-people-casting'+suffix+'.jpg'),quality=92)
                sheet=Image.new('RGB',(6*180,4*210),'#e9e3d5')
            portrait,_=frame(pid,-.18,'head')
            portrait.resize((144,168),Image.Resampling.LANCZOS).save(THUMBS/(pid+'.webp'),quality=88)
            far,far_metrics=frame(pid,-.20,detail='far')
            metrics.append(dict(id=pid,nearCalls=res['calls'],nearTriangles=res['triangles'],
                                farCalls=far_metrics['calls'],farTriangles=far_metrics['triangles']))
            if i<6:
                for row,img in enumerate([pose,frame(pid,1.42)[0],far]):
                    pilot_views.paste(img.resize((180,210),Image.Resampling.LANCZOS),(i*180,row*210))
        pilot_views.save(OUT/'history-people-pilot-views.jpg',quality=91)
        actions=['walk','swim','sit','push','fish','cast']
        contact=Image.new('RGB',(6*150,6*175))
        animation=[]
        for n in range(8):
            beat=Image.new('RGB',(6*150,175))
            for i,pid in enumerate(ids[:6]):
                pic,_=frame(pid,-.36,'all',actions[i],n/8)
                beat.paste(pic.resize((150,175),Image.Resampling.LANCZOS),(i*150,0))
                if n==0:
                    for row,action in enumerate(actions):
                        img,_=frame(pid,-.36,'all',action,.52)
                        contact.paste(img.resize((150,175),Image.Resampling.LANCZOS),(i*150,row*175))
            animation.append(beat)
        contact.save(OUT/'history-people-actions.jpg',quality=91)
        animation[0].save(OUT/'history-people-motion.webp',save_all=True,append_images=animation[1:],duration=125,loop=0)
        (OUT/'history-people-geometry.json').write_text(json.dumps(metrics,indent=2),encoding='utf-8')
        browser.close()


if __name__=='__main__':
    main()
