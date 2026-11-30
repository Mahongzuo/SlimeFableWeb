"""Check the windmill steps and the badminton shore in two saved park layouts."""
import argparse
import io
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence'

STEPS = """() => {
  const ray = new T.Raycaster(); ray.layers.enableAll();
  function height(name,x,z) {
    ray.set(new T.Vector3(x,12,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(a.scene.getObjectByName(name),false)[0]?.point.y;
  }
  const clearance=[], supports=[];
  const run=(60.30-53.32)/19;
  for(let i=0;i<19;i++)for(const x of [19.06,19.52,20.48,20.94]){
    for(const u of [.03,.5,.97]){
      const z=53.32+(i+u)*run, top=height('park-stairs-stone',x,z);
      clearance.push(top-height('ground-park',x,z));
      if(u===.5)supports.push(Math.abs(top-s.world.support(x,z,top+.08,true)));
    }
  }
  s.keys.clear(); s.teleport([20,s.world.terrain(20,52.75)+.07,52.75]);
  function walk(yaw,end,sign){
    s.yaw=yaw; s.keys.add('KeyW');
    for(let i=0;i<330 && (end-s.position[2])*sign>0;i++)s.update(i*.025,.025);
    s.keys.clear(); return s.position.slice();
  }
  return {minClearance:Math.min(...clearance), maxSupportError:Math.max(...supports),
    rays:clearance.length,up:walk(Math.PI,60.95,1),down:walk(0,52.75,-1)};
}"""

SHORE = """() => {
  const court=g.sportsPark.courts.find(c=>c.sport==='badminton');
  const fields=a.ctx.grassField.native.filter(f=>f.group.name==='东岸草甸');
  const coast=a.ctx.islandCoast;
  let count=0,missing=0,wet=0,maxError=0;
  for(let x=court.x-14.75;x<court.x+15;x+=.5)for(let z=20.25;z<30;z+=.5){
    const field=fields.find(f=>{const {min,max}=f.surface.area;
      return x>=min[0]&&x<max[0]&&z>=min[1]&&z<max[1];});
    if(!field || field.surface.sample(x,z,1)*field.surface.sample(x,z,3)<.05)continue;
    count++;
    const h=coast.coastSampler(x,z);
    if(h===undefined){missing++;continue;}
    if(h<=-.38)wet++;
    maxError=Math.max(maxError,Math.abs(h-field.surface.sample(x,z)));
  }
  return {x:court.x,count,missing,wet,maxError};
}"""


def capture(page, name, views):
    images = []
    for eye, target in views:
        page.evaluate("""([eye,target])=>{
          s.teleport([target[0],s.world.terrain(target[0],target[2])+.1,target[2]]);
          window.shot=[eye,target];for(let i=0;i<4;i++)a.step(.035);
        }""", [eye, target])
        # Let streamed landmark models settle after moving the player into the area.
        page.wait_for_timeout(700)
        page.evaluate("a.step(.035)")
        images.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
    w,h=images[0].size
    sheet=Image.new('RGB',(w*len(images),h))
    for i,frame in enumerate(images):
        sheet.paste(frame,(i*w,0))
    sheet.save(OUT / f'windmill-court-{name}.jpg',quality=90)


def visit(browser, base, relocated):
    ctx=browser.new_context(viewport={'width':930,'height':660})
    save={'v':2,'quality':'high','life':{'home':{'ranch':{'starter':'later'},
          'expansions':[{'id':'exp-e-n','theme':'meadow','unlockedAt':1}] if relocated else []}}}
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();"
                        "localStorage.setItem('slimefable.web.save.v1',"+json.dumps(json.dumps(save))+");")
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/?style=classic', wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    page.evaluate("""async()=>{
      window.g=__game;window.a=g.app;window.s=g.slime;window.T=a.ctx.THREE;
      await g.sportsPark.ready; a.renderer.setAnimationLoop(null);
      a.director.setTime(790);a.director.mode='clear';__homeCalib.setInstantExposure(true);
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);
        a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld();}});
      a.scene.updateMatrixWorld(true);
    }""")
    result=page.evaluate(SHORE)
    print('shore',result,flush=True)
    assert result['x']==(91 if relocated else 51) and result['count']>40
    assert result['missing']==result['wet']==0 and result['maxError']<.045,result
    if not relocated:
        result=page.evaluate(STEPS)
        print('steps',result,flush=True)
        assert result['minClearance']>.065 and result['maxSupportError']<.10,result
        assert result['up'][2]>=60.95 and result['down'][2]<=52.75,result
        page.keyboard.press('F3')
        page.locator('.toast.show').wait_for(state='detached',timeout=10000)
        capture(page,'steps', [([20,4.2,48.6],[20,3.6,60.5]),
                               ([23.2,2.65,54.6],[20,2,57.4]),
                               ([15,9,46],[20,3,60])])
        capture(page,'bank', [([44,5,17],[51,.5,32]),
                              ([59,1.35,21],[51,.35,28]),
                              ([70,17,14],[50,.6,37])])
    assert not errors,errors
    ctx.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,
            args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        base=parser.parse_args().base
        for relocated in (False,True):
            visit(browser,base,relocated)
        browser.close()
