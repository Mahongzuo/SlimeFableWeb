"""Compare the same garden walk against two locally served production builds."""
import argparse
import json
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence/dew-garden'
GAME=runpy.run_path(str(ROOT/'scripts/qa-home-companions.py'))
VIEWS=[
 ('island',[8,18],[20,10,-.4],[8,1,19]),
 ('book',[6,18],[1.5,3.6,20],[11,1.25,17]),
 ('path',[9,30],[14,3.7,35],[2,1.5,22]),
 ('willow',[21,24],[17,3.2,23],[25,2.7,28]),
 ('window',[23,17],[25,1.6,20],[21.45,1.06,17.3]),
 ('sill',[23,17],[22.5,.48,19.8],[21.45,1.17,17.3]),
 ('bed',[4,23],[5.7,1.7,25.5],[2.2,.84,23.6]),
 ('house',[-17,26],[-15,2,28.5],[-21,.65,23]),
 ('mill',[4,46],[-6,6,44],[18,3,64]),
 ('map',[8,18],[0,64,21],[0,0,21.01]),
 ('rain',[23,17],[24,1.9,21],[21,1,17]),
 ('evening',[4,23],[5.7,1.7,25.5],[2.2,.84,23.6]),
 ('low',[9,30],[14,3.7,35],[2,1.5,22]),
]
def normal(browser,base):
    """Keep the gameplay camera, including its automatic push-in at the wall."""
    ctx,p=GAME['start'](browser,base+'?date=0925')
    if p.locator('dialog[open] [data-action=close]').count():GAME['tap'](p,'close')
    p.set_viewport_size(dict(width=1600,height=900))
    p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}",timeout=90000)
    stats={}
    for name,x,z,time in [('play',4,25,720),('gate',22.9,17,720),('dusk',4,25,1050),('home',-21,26,720)]:
        stats[name]=p.evaluate("""([x,z,t])=>{
          a.director.setTime(t);a.director.update(a.director.weather.time+120);go(x,z);step(40);
          const plants=a.scene.getObjectByName('garden-flowers-and-stones').children;
          return {eye:a.camera.position.toArray(),actor:a.ctx.U.uSlimePos.value.toArray(),batches:plants.length,
            instances:plants.reduce((sum,m)=>sum+m.count,0),
            triangles:plants.reduce((sum,m)=>sum+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),
            broken:a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length}
        }""",[x,z,time])
        print(name,stats[name],flush=True)
        assert stats[name]['broken']==0
        p.wait_for_timeout(350)
        p.evaluate('step(3)')
        p.screenshot(path=OUT/f'normal-{name}.jpg',type='jpeg',quality=94)
    (OUT/'normal.json').write_text(json.dumps(stats,indent=2))
    ctx.close()

def run(browser,base,tag):
    ctx,p=GAME['start'](browser,base+'?date=0925')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' and '404' not in m.text else None)
    if p.locator('dialog[open] [data-action=close]').count():GAME['tap'](p,'close')
    p.keyboard.press('F3')
    p.add_style_tag(content='.toast,#toast,#game-ui,#life-ui,#build-ui{display:none!important}')
    p.set_viewport_size(dict(width=1920,height=1080))
    p.evaluate("g.graphics.set('high');__homeCalib.setStyle('watercolor');step(12)")
    p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}",timeout=90000)
    for name,actor,eye,target in VIEWS:
        p.evaluate("""([name,actor,eye,target])=>{
          if(name==='low')g.graphics.set('low');
          a.director.setTime(name==='evening'?1050:720);a.director.mode=name==='rain'?'rain':'clear';
          a.director.update(a.director.weather.time+120);go(...actor);
          const start=window.view?.[0]??eye;
          for(let i=1;i<=8;i++)look(start.map((v,k)=>v+(eye[k]-v)*i/8),target);
          step(7)
        }""",[name,actor,eye,target])
        p.wait_for_timeout(300)
        p.evaluate('step(3)')
        p.screenshot(path=OUT/f'{tag}-{name}.jpg',type='jpeg',quality=95)
        print(name,flush=True)
    info=p.evaluate("""()=>{
      const T=a.ctx.THREE, group=a.scene.getObjectByName('props-book-quay');
      const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0),0,2);
      ray.layers.enableAll();
      const hits=[1.15,1.69,1.93].map(y=>{
        ray.ray.origin.set(22.45,y,17.317);
        return ray.intersectObject(group,true).map(h=>+h.distance.toFixed(4));
      });
      const broken=a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length;
      return {hits,broken,build:performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).filter(n=>/^home-.*js$/.test(n))};
    }""")
    info['errors']=errors
    print(info,flush=True)
    (OUT/f'{tag}.json').write_text(json.dumps(info,indent=2))
    assert not errors and info['broken']==0
    center,rim,roof=info['hits']
    assert not center and rim and roof, 'Moon window must stay clear between solid trim and coping'
    ctx.close()
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--base',default='http://127.0.0.1:5180/')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        if args.tag in ('normal','after'):normal(b,args.base)
        if args.tag!='normal':run(b,args.base,args.tag)
        if args.tag=='after':
            walk=runpy.run_path(str(ROOT/'scripts/qa-dew-court.py'))['walk']
            walk.__globals__['OUT']=OUT
            walk(b,args.base)
        b.close()
