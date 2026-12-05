"""Fixed daylight, dusk and night views on the production island."""
from pathlib import Path
import argparse,json,runpy
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence/dew-lights'
GAME=runpy.run_path(str(ROOT/'scripts/qa-home-companions.py'))
VIEWS=[
 ('ridge',[9,30],[14,3.7,35],[2,2.7,22],720),
 ('sea',[23,17],[33,6,4],[30,9,-32],720),
 ('west',[-21,25],[-12,10,29],[-37,11,22],720),
 ('island',[8,18],[20,10,-.4],[8,1,19],720),
 ('bark',[1,24],[1.8,1.45,26.5],[-.45,1.6,25.5],720),
 ('wall',[23,17],[22.55,.63,19.7],[21.45,1.19,17.3],720),
 ('house',[-17,26],[-15,2,28.5],[-21,.65,23],720),
 ('tiles',[-21,25],[-17,5.8,25.8],[-21,4,16],720),
 ('dusk',[-17,26],[-15,2,28.5],[-21,.65,23],1000),
 ('gate',[-21,25],[-20,1.6,27],[-21,1.65,22],1260),
 ('rooms',[-21,19],[-20,1.55,20],[-21,1.9,13],1260),
 ('home',[-17,26],[-15,2,28.5],[-21,.65,23],1260),
 ('quay',[6,18],[1.5,3.6,20],[11,1.25,17],1260),
 ('walk',[9,30],[9,2,28],[10,1.4,41],1260),
 ('night',[8,18],[20,10,-.4],[8,1,19],1260),
 ('rain',[-17,26],[-15,2,28.5],[-21,.65,23],1260),
 ('low',[9,30],[9,2,28],[10,1.4,41],1260),
 ('dawn',[-17,26],[-15,2,28.5],[-21,.65,23],380)]
def play(b,base):
    c,p=GAME['start'](b,base+'?date=0925')
    if p.locator('dialog[open] [data-action=close]').count():GAME['tap'](p,'close')
    p.set_viewport_size(dict(width=1600,height=900))
    p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}",timeout=90000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    rows={}
    for name,x,z,t,quality in [
        ('day',4,25,720,'high'),('sunset',4,25,1009,'high'),('blue',4,25,1042,'high'),
        ('dark',4,25,1260,'high'),('door',-21,24,1260,'medium'),
        ('inside',-20,11,1260,'medium'),('park',9,34,1260,'low'),('return',4,25,720,'high')]:
        p.evaluate("""([x,z,t,q])=>{
          g.graphics.set(q);a.director.setTime(t);a.director.mode='clear';
          a.director.update(a.director.weather.time+120);if(z===11)s.teleport([x,.25,z]);else go(x,z);step(35)
        }""",[x,z,t,quality])
        p.wait_for_timeout(400)
        rows[name]=p.evaluate("""()=>{
          step(4);
          const halo=a.scene.getObjectByName('lantern-halos'),ridges=[];
          a.scene.traverse(o=>{if(o.name.includes('常驻远景'))ridges.push(o.geometry.attributes.position.count)});
          return {day:a.ctx.U.uDaylight.value,light:halo.material.uniforms.uLampLevel.value,
            inside:g.cottage.inside,halo:halo.visible,ridges,
            broken:a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length}
        }""")
        p.screenshot(path=OUT/f'play-{name}.jpg',type='jpeg',quality=94)
    (OUT/'play.json').write_text(json.dumps(dict(rows=rows,errors=errors),indent=2))
    assert not errors and not any(v['broken'] for v in rows.values())
    assert rows['inside']['inside'] and not rows['return']['inside']
    assert rows['dark']['halo'] and not rows['return']['halo']
    assert rows['day']['light']==rows['return']['light']==0 and rows['dark']['light']==1
    assert len(rows['park']['ridges'])==3 and max(rows['park']['ridges'])<4000
    assert min(rows['return']['ridges'])>4000
    c.close()

def details(b,base):
    c,p=GAME['start'](b,base+'?date=0925')
    if p.locator('dialog[open] [data-action=close]').count():GAME['tap'](p,'close')
    p.keyboard.press('F3')
    p.add_style_tag(content='.toast,#toast,#game-ui,#life-ui,#build-ui{display:none!important}')
    p.set_viewport_size(dict(width=1600,height=900))
    p.evaluate("g.graphics.set('high');go(9,33);a.director.setTime(1260);step(15)")
    for i in range(25):
        p.evaluate("""i=>{
          let t=i/24,ang=t*2.6;
          look([7+3.2*Math.cos(ang),.38+5.4*t,35+3.2*Math.sin(ang)],[7,3.4,35]);step(2)
        }""",i)
        if i in (0,12,24):p.screenshot(path=OUT/f'lantern-{i}.jpg',type='jpeg',quality=95)
    info=p.evaluate("""()=>{
      const T=a.ctx.THREE,root=a.scene.getObjectByName('garden-lanterns');
      const ray=new T.Raycaster(new T.Vector3(7.018,7,35.012),new T.Vector3(0,-1,0));
      ray.layers.enableAll();
      return {hits:ray.intersectObjects(root.children.filter(o=>o.name!=='lantern-halos'),false).map(h=>h.point.y),
        broken:a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length};
    }""")
    assert info['hits'] and 4<info['hits'][0]<4.4 and not info['broken'],info
    (OUT/'lamp-ray.json').write_text(json.dumps(info,indent=2))
    c.close()

def run(b,base,tag):
    c,p=GAME['start'](b,base+'?date=0925')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' and '404' not in m.text else None)
    if p.locator('dialog[open] [data-action=close]').count():GAME['tap'](p,'close')
    p.keyboard.press('F3')
    p.add_style_tag(content='.toast,#toast,#game-ui,#life-ui,#build-ui{display:none!important}')
    p.set_viewport_size(dict(width=1920,height=1080))
    p.evaluate("g.graphics.set('high');__homeCalib.setStyle('watercolor');step(12)")
    p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}",timeout=90000)
    info={}
    for name,actor,eye,target,time in VIEWS:
        p.evaluate("""([name,actor,eye,target,t])=>{
          if(name==='low')g.graphics.set('low');
          if(name==='dawn')g.graphics.set('high');
          a.director.setTime(t);a.director.mode=name==='rain'?'rain':'clear';
          a.director.update(a.director.weather.time+120);go(...actor);
          const start=window.view?.[0]??eye;
          for(let i=1;i<=8;i++)look(start.map((v,k)=>v+(eye[k]-v)*i/8),target);
          step(12)
        }""",[name,actor,eye,target,time])
        p.wait_for_timeout(350)
        info[name]=p.evaluate("""()=>{step(4);return {day:a.ctx.U.uDaylight.value,
          broken:a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length}}""")
        p.screenshot(path=OUT/f'{tag}-{name}.jpg',type='jpeg',quality=95)
        print(name,info[name],flush=True)
    info['build']=p.evaluate("performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).filter(n=>/^home-.*js$/.test(n))")
    info['errors']=errors
    (OUT/f'{tag}.json').write_text(json.dumps(info,indent=2))
    assert not errors and not any(info[v[0]]['broken'] for v in VIEWS),errors[:2]
    c.close()
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--base',default='http://127.0.0.1:5180/')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        if args.tag in ("play","after"):play(b,args.base)
        if args.tag in ("details","after"):details(b,args.base)
        if args.tag not in ("play","details"):run(b,args.base,args.tag)
        if args.tag=='after':
            walk=runpy.run_path(str(ROOT/'scripts/qa-dew-court.py'))['walk']
            walk.__globals__['OUT']=OUT
            walk(b,args.base)
        b.close()
