"""Fixed spring views. Run once against each production build."""
import argparse
import json
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence/dew-court'
GAME = runpy.run_path(str(ROOT / 'scripts/qa-home-companions.py'))
VIEWS = [
    ('court', [8, 18], [32, 13, 5], [8, 1, 18], 850),
    ('arrival', [5, 17], [0, 2.7, 17], [11, 1.3, 17], 850),
    ('stone', [7, 18], [6, .62, 20], [11, .64, 15], 850),
    ('willow', [11, 34], [12, 2.4, 36], [8, 2, 26], 850),
    ('house', [-17, 26], [-15, 2, 28.5], [-21, .65, 23], 850),
    ('park', [4, 46], [-6, 6, 44], [18, 3, 64], 850),
    ('dusk', [8, 18], [0, 3, 22], [11, 1.2, 17], 1070),
    ('night', [16, 18], [11, 2, 19], [18, 1.7, 17], 1350),
    ('garden', [8, 18], [21, 12, 0], [8, 1, 19], 705),
    ('canopy', [21, 24], [17, 3.2, 23], [25, 2.7, 28], 850),
    ('classic', [8, 18], [32, 13, 5], [8, 1, 18], 850),
    ('low', [8, 18], [32, 13, 5], [8, 1, 18], 850),
]
def september(browser, base, tag):
    ctx, p = GAME['start'](browser, base+'?date=0925')
    if p.locator('dialog[open] [data-action=close]').count():
        GAME['tap'](p, 'close')
    p.keyboard.press('F3')
    p.add_style_tag(content='.toast,#toast,#game-ui,#life-ui,#build-ui{display:none!important}')
    p.set_viewport_size(dict(width=2560,height=1440))
    p.evaluate("""g.graphics.set('ultra');__homeCalib.setStyle('watercolor');
        a.director.setTime(720);a.director.mode='clear';
        a.director.update(a.director.weather.time+120);step(12)""")
    p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}",timeout=90000)
    for name,actor,eye,target in [
        ('autumn',[8,18],[20,10,-.4],[8,1,19]),
        ('book',[6,18],[1.5,3.6,20],[11,1.25,17]),
        ('bank',[9,30],[14,3.7,35],[2,1.5,22]),
    ]:
        p.evaluate("([actor,eye,target])=>{go(...actor);look(eye,target);step(14)}",[actor,eye,target])
        p.wait_for_timeout(500)
        p.evaluate('step(3)')
        p.screenshot(path=OUT/f'{tag}-{name}.jpg',type='jpeg',quality=96)
    print(p.evaluate("""({quality:g.graphics.preset,scale:a.ctx.pipeline?.sceneScale,
        broken:a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length})"""))
    ctx.close()


def walk(browser, base):
    """Check the real focus transitions, including the return to the book."""
    ctx, p = GAME['start'](browser, base + '?date=0425', portrait=True)
    if p.locator('dialog[open] [data-action=close]').count():
        GAME['tap'](p, 'close')
    result = p.evaluate("""()=>{
      const focus=[];
      for(const door of g.portals){
        const [x,,z]=door.slot.position;
        go(x+(10-x)*.24,z+(17-z)*.24);step(15);
        focus.push([g.focus?.portal?.slot.slot,door.hover]);
      }
      go(8.8,17);step(16);
      return {focus,book:g.focus?.kind,rest:g.portals.map(d=>d.hover)};
    }""")
    print(result, flush=True)
    assert all(slot==i and weight>.9 for i,(slot,weight) in enumerate(result['focus'],1))
    assert result['book']=='lectern' and max(result['rest'])<.05
    p.screenshot(path=OUT/'walk-portrait.jpg', type='jpeg', quality=93)
    p.set_viewport_size(dict(width=1440,height=810))
    p.keyboard.press('F3')
    p.evaluate("""()=>{
      a.director.setTime(680);a.director.mode='rain';a.director.update(a.director.weather.time+120);
      for(let i=0;i<=32;i++){
        const t=i/32;
        look([4+10*t,.48+6*t,23-13*t],[10,1,17]);
      }
      step(5);
    }""")
    p.screenshot(path=OUT/'rain.jpg', type='jpeg', quality=93)
    result['broken']=p.evaluate('a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length')
    assert result['broken']==0
    (OUT/'walk.json').write_text(json.dumps(result,indent=2))
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--base', default='http://127.0.0.1:5180/')
    parser.add_argument('--walk', action='store_true')
    parser.add_argument('--september', action='store_true')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True,
            args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
        if args.walk or args.september:
            if args.walk:
                walk(browser,args.base)
            else:
                september(browser,args.base,args.tag)
            browser.close()
            raise SystemExit(0)
        ctx, p = GAME['start'](browser, args.base + '?date=0425')
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' and '404 (Not Found)' not in m.text else None)
        p.on('response', lambda r: print('Missing',r.url,flush=True) if r.status==404 else None)
        if p.locator('dialog[open] [data-action=close]').count():
            GAME['tap'](p, 'close')
        p.set_viewport_size(dict(width=1600, height=900))
        p.keyboard.press('F3')
        p.add_style_tag(content='.toast,#toast,#game-ui,#life-ui,#build-ui{display:none!important}')
        p.evaluate("g.graphics.set('high');step(12)")
        p.wait_for_function("()=>{step();return g.cottage.parts.length>=32}", timeout=90000)
        for name, actor, eye, target, minute in VIEWS:
            p.evaluate("""([name,actor,eye,target,m])=>{
              if(name==='low')g.graphics.set('low');
              __homeCalib.setStyle(name==='classic'?'classic':'watercolor');
              a.director.setTime(m); a.director.mode='clear';a.director.update(a.director.weather.time+100);
              go(...actor); look(eye,target);step(9)
            }""", [name, actor, eye, target, minute])
            p.wait_for_timeout(220)
            p.evaluate('step(3)')
            p.screenshot(path=OUT/f'{args.tag}-{name}.jpg', type='jpeg', quality=95)
            print(name, flush=True)
        info = p.evaluate("""()=>{
          const T=a.ctx.THREE, ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
          ray.layers.enableAll();
          const ground=a.scene.getObjectByName('ground-harbor');
          const heights=[.98,2.36,6.2,9.48,9.71].map(r=>{
            ray.ray.origin.set(10-.8*r,5,17+.6*r);
            return ray.intersectObject(ground,true).map(h=>h.point.y);
          });
          const broken=a.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).length;
          const doors=g.portals.map(p=>p.slot.slot);
          return {heights,broken,doors,build:performance.getEntriesByType('resource').map(e=>e.name.split('/').pop()).filter(n=>/^home-.*js$/.test(n))};
        }""")
        print(info, errors[:3], flush=True)
        (OUT/f'{args.tag}.json').write_text(json.dumps(dict(info, errors=errors), indent=2))
        assert all(len(h)==1 and abs(h[0])<.04 for h in info['heights']), info
        assert info['broken']==0 and info['doors']==[1,2,3,4,5,6], info
        assert not errors, errors[:3]
        ctx.close()
        browser.close()
