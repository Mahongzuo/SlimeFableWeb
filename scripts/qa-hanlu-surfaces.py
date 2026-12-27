"""Production-only visual and mesh regression. Isolated Chrome, no pointer lock."""
from pathlib import Path
import runpy
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TOUR = runpy.run_path(str(ROOT / 'scripts/qa-hanlu-visits.py'))
OUT = ROOT / 'qa/evidence/hanlu-surfaces'
OUT.mkdir(parents=True, exist_ok=True)


def shot(page, name):
    page.evaluate('''async()=>{
      for(let i=0;i<3;i++){
        while(s.busy)await new Promise(r=>setTimeout(r,5));
        a.step(.012);
      }
    }''')
    assert page.evaluate('s.latest.count>0 && s.latest.generation===s.generation')
    page.screenshot(path=OUT/(name+'.jpg'), type='jpeg', quality=94)
    print(name, flush=True)


def check(page):
    print(page.evaluate("performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.includes('/assets/home-'))"))
    page.set_viewport_size({'width':1360,'height':800})
    page.keyboard.press('F3')
    page.evaluate('place(8.04,.1,-5.85,0,.21,2.15)')
    shot(page, 'study')
    # Cast across both storeys, including both skirtings. No duplicate first hit or hole.
    print(page.evaluate('''()=>{
      const T=a.ctx.THREE, meshes=g.cottage.parts;
      const ray=new T.Raycaster();
      let count=0;
      for (const level of [0,3.28]) for(const sign of [-1,1])
        for(const y of [.191,.281,.57,1.347,2.719]) for(const z of [-4.43,-5.36,-6.21,-7.14,-8.32]){
          ray.set(new T.Vector3(-21+8*.72,.14+(level+y)*.72,16+z*.72),new T.Vector3(sign,0,0));
          const hits=ray.intersectObjects(meshes.filter(m=>m.name.endsWith('_Walls')),false);
          if(!hits.length || Math.abs(hits[0].distance-1.91*.72)>.018 ||
             hits[1]?.distance-hits[0].distance<.0001)throw Error(JSON.stringify([level,y,z,sign,hits.map(h=>h.distance)]));
          count++;
        }
      return {rays:count};
    }'''))
    for name, args in [
        ('study-low',[8.45,.1,-5.79,.53,.035,1.85]),
        ('study-side',[7.55,.1,-6.1,-.58,.39,2]),
        ('salon',[4,.1,-5.16,.18,.36]),
        ('kitchen',[-7.95,.1,-5.25,-.18,.32]),
        ('dining',[-4.05,.1,-5.18,.1,.36]),
        ('stairs',[-.895,1.81,-5.88,.48,.6]),
        ('bedroom',[-7.95,3.38,-5.14,.14,.32]),
        ('guest',[-4.05,3.38,-5.14,-.22,.34]),
        ('child',[4.05,3.38,-5.14,.24,.26]),
        ('music',[7.95,3.38,-5.14,-.19,.25]),
        ('tea',[8,.1,3.96,-.14,.27]),
        ('pet',[-8,.1,3.95,.18,.34]),
        ('gallery',[4.5,.1,-2.31,1.55,.05,2.65]),
        ('court',[0,.04,6.4,.3,.56,11])]:
        page.evaluate('v=>place(...v)',args)
        shot(page,name)
    for name,eye,target in [
        ('eaves',[-21,.72,16.25],[-24,2.4,13.95]),
        ('roof',[-30,11,27],[-21,3,13]),
        ('roof-side',[-9,8.8,12],[-21,5,12])]:
        page.evaluate('''([eye,target])=>{
          for(let i=-8;i<=0;i++)look([eye[0]+i*.07,eye[1],eye[2]],target);
        }''',[eye,target])
        shot(page,name)
    page.evaluate('window.view=null;go(-95,-4);step(16)')
    page.wait_for_function("()=>{step();return !!a.ctx.scene.getObjectByName('garden-watermill')?.getObjectByName('Wheel')}",timeout=90000)
    print(page.evaluate('''()=>{
      const mill=a.ctx.scene.getObjectByName('garden-watermill'),wheel=mill.getObjectByName('Wheel');
      const T=a.ctx.THREE, box=new T.Box3().setFromObject(mill,true);
      const pose=wheel.quaternion.clone();
      for(let i=0;i<60;i++){
        look([-90,8,-10+i*.12],[-100,6,-4]);
        if(!g.terraceMill.drive.closed && !g.terraceMill.drive.frozen && i===59 &&
           pose.equals(wheel.quaternion))throw Error('Sluice open but wheel stalled');
      }
      for(const [x,z,r] of [[-90,-14,3.2],[-99,-18,7.5],[-86,-19,1.65]]){
        if(box.distanceToPoint(new T.Vector3(x,mill.position.y,z))<=r)throw Error('Mill hits tree');
      }
      return {frames:60,position:mill.position.toArray(),bounds:[box.min.toArray(),box.max.toArray()]};
    }'''))
    for name,eye,target in [
        ('mill',[-91,7.8,-10],[-100,6.45,-4]),
        ('mill-low',[-95,5.2,-8.6],[-100,6,-4]),
        ('farm',[-78,13,-2],[-95,5.5,-10])]:
        page.evaluate('v=>look(...v)',[eye,target])
        shot(page,name)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,
            args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--lang=zh-CN'])
        ctx,page,errors=TOUR['start'](browser,sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/')
        check(page)
        assert not errors, errors
        ctx.close()
        browser.close()
