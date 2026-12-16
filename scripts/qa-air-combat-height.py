"""Compare actual combat anchors and damage on a glide above Windmill Park."""
from pathlib import Path
import sys
import json
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / 'qa/evidence/air-combat-height'
out.mkdir(parents=True, exist_ok=True)
tag = sys.argv[1] if len(sys.argv) > 1 else 'after'
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p = b.new_page(viewport={'width':1200,'height':800})
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' and '404' not in m.text else None)
    p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=160000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    ev=p.evaluate
    build=ev("""async()=>{
      window.a=__app;window.s=__slime; await __game.sportsPark.ready;
      __game.ui.setImmersive(true,false);a.director.mode='clear';a.director.setTime(990);
      a.director.update(a.director.weather.time+450);__homeCalib.setInstantExposure(true);
      s.teleport([20,s.world.terrain(20,51)+.1,51]);s.yaw=0;s.pitch=.18;s.arm=3.7;
      return document.querySelector('script[type=module]').src.split('/').pop()
    }""")
    p.wait_for_timeout(1600)
    ev("""async()=>{
      a.renderer.setAnimationLoop(null);
      window.tick=async n=>{for(let i=0;i<n;i++){
        a.step(.025);
        for(let j=0;s.busy&&j<60;j++)await new Promise(r=>setTimeout(r,3));
      }};
      window.hits=[];window.casts=[];
      const area=s.combat.hitTargetsInRadius.bind(s.combat);
      s.combat.hitTargetsInRadius=(at,...args)=>{
        hits.push({y:at[1],actor:s.position[1],el:args[1]});return area(at,...args)
      };
      const start=s.combat.onSwingStart;
      s.combat.onSwingStart=e=>{
        start(e);
        const anchor=s.slashVfx.root.getObjectByName('element-placement-'+e.element+'-'+e.comboIndex);
        casts.push({step:e.comboIndex,actor:s.position[1],aim:s.swingAim?.[1],visual:anchor?.position.y});
      };
      window.wind=()=>({actor:s.position[1],center:s.magic.center.y,base:s.magic.fx.twister.base.y*s.magic.fx.root.scale.y,
        phase:s.magic.fx.twister.phase});
      s.setElement(1,true);await tick(8);
    }""")
    def shot(name):
        p.screenshot(path=out/f'{tag}-{name}.jpg',quality=94)
    p.keyboard.down('Space')
    ev('tick(142)')
    p.keyboard.up('Space')
    ev('tick(19)')
    ev('s.setElement(2,true);s.forward=[0,0,-1]')
    for i in range(4):
        ev("s.attack();tick(6)")
        if i>=2:shot(f'fire-{i+1}')
        ev('async()=>{for(let i=0;s.combat.active&&i<38;i++)await tick(1)}')
    data={'build':build,'errors':errors,'casts':ev('casts'),'primaryHits':ev('hits.splice(0)')}
    print(data,flush=True)
    ev("s.setElement(1,true);s.skills.reset();s.forward=[0,0,-1]")
    p.keyboard.down('q')
    ev('tick(5)')
    data['gather']=ev('wind()')
    p.keyboard.down('Space')
    ev('tick(74)')
    data['held']=ev('wind()')
    shot('wind-held')
    p.keyboard.up('q')
    p.keyboard.up('Space')
    ev('tick(23)')
    data['released']=ev('wind()')
    data['pulses']=ev('hits.splice(0)')
    shot('wind-released')
    if tag!='before':
        data['skills']=ev("""async()=>{
          const results=[];
          for(const [el,slot,frames] of [[0,'R',25],[1,'R',55],[2,'R',64],[2,'Q',144],
              [3,'E',20],[3,'Q',84],[4,'E',55],[4,'R',42],[4,'Q',55],[5,'E',35],[5,'R',45]]){
            s.cancelMagicInput();s.skillVfx.reset();s.skills.reset();s.setElement(el,true);
            s.teleport([20,26,51]);await tick(5);
            s.forward=[0,0,-1];hits.length=0;
            const actor=s.position[1],d=s.castSkill(slot);
            if(slot==='Q')s.magic.qHold(true);
            await tick(frames);
            results.push({el,slot,kind:d?.archetype,actor,ys:hits.map(h=>h.y)});
          }
          s.cancelMagicInput();s.skillVfx.reset();s.skills.reset();s.setElement(2,true);
          s.teleport([20,s.world.terrain(20,51)+.1,51]);await tick(38);
          hits.length=casts.length=0;s.forward=[0,0,-1];
          for(let j=0;j<4;j++){
            s.attack();await tick(6);
            for(let i=0;s.combat.active&&i<38;i++)await tick(1);
          }
          window.ground={grounded:s.grounded,casts,hits};
          return results;
        }""")
        data['ground']=ev('ground')
    print(data,flush=True)
    (out/f'{tag}.json').write_text(json.dumps(data,indent=2))
    b.close()
    assert not errors and [c['step'] for c in data['casts']]==[0,1,2,3]
    if tag!='before':
        for c in data['casts'][2:]:
            assert abs(c['actor']-c['aim'])<.1 and abs(c['visual']-c['aim'])<.01
        assert len(data['primaryHits'])==2
        for c,h in zip(data['casts'][2:],data['primaryHits']):assert abs(c['aim']-h['y'])<.01
        for k in ['gather','held','released']:
            assert abs(data[k]['center']-data[k]['base'])<.05
        assert abs(data['held']['actor']-data['held']['base'])<.15
        assert data['pulses'] and all(h['y']>8 for h in data['pulses'])
        assert abs(data['released']['base']-data['held']['base'])<.01
        for case in data['skills']:
            assert case.get('kind') and case['ys'] and all(abs(y-case['actor'])<1 for y in case['ys']),case
        g=data['ground']
        assert g['grounded'] and len(g['hits'])==2 and len(g['casts'])==4
        for c,h in zip(g['casts'][2:],g['hits']):
            assert abs(h['y']-h['actor'])<.5 and abs(h['y']-c['visual'])<.01
