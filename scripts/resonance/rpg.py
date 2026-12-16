"""Replay first RPG swing in isolated profiles, checking actual contact and the retained echo."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/resonance')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':900,'height':590})
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def attempt(at,code):
        page.goto(os.getenv('INVASION_URL','http://127.0.0.1:5180/')+'level.html?id=1021-rpg')
        page.wait_for_function('window.__slime?.ready')
        page.locator('[data-primary]').click()
        page.wait_for_function("__level.phase==='play'")
        data=page.evaluate("""async ([at,code])=>{
          const a=__slime,l=__level;
          let pressed=false;
          a.skills.energy=30;
          for(let n=0;n<700;n++){
            await new Promise(requestAnimationFrame);
            const e=l.encounter;
            if(!pressed&&e.swing===1&&e.clock-e.attackStart>=at){
              pressed=true;
              dispatchEvent(new KeyboardEvent('keydown',{code}));
              a.ctx.renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:2,buttons:2,bubbles:true}));
              dispatchEvent(new KeyboardEvent('keyup',{code}));
            }
            if(e.lastContact||e.swing>1||l.move==='recover'&&e.swing===1){
              const root=a.ctx.scene.getObjectByName('dodge-echoes');
              return {result:e.lastContact,age:e.contactTime-e.started,impact:e.contactTime-e.attackStart,
              life:l.life,energy:a.skills.energy,perfect:e.perfectCount,echo:root?.children.map(x=>x.name)};
            }
          }
          throw Error('No contact')
        }""",[at,code])
        print(code,data,flush=True)
        return data
    base=attempt(50,'')
    assert base['result']=='hit'
    for reduced in [False,True]:
        page.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
        for code,delay in [('KeyW',.218),('KeyA',.203),('KeyD',.19),('KeyW',.14),('KeyA',.12)]:
            res=attempt(base['impact']-delay,code)
            if res['result']=='perfect':break
        assert res['perfect']==1 and res['life']>base['life'] and res['energy']>30
        assert ('dodge-outline-fx' if reduced else 'perfect-dodge-echo') in res['echo']
        page.evaluate('''()=>{const a=__slime,r=a.resonance,start=r.onStart;
          window.counterLog=[];r.onStart=x=>{counterLog.push(x.kind);start(x)};
          a.attack();
        }''')
        page.wait_for_function("counterLog.includes('counter')",timeout=3500)
        print('RPG counter',page.evaluate('[counterLog,__slime.resonance.counter,__level.encounter.rewardUntil]'),flush=True)
        page.screenshot(path=out/('level-reduced.jpg' if reduced else 'level-perfect.jpg'))
        page.wait_for_function("!__slime.ctx.scene.getObjectByName('dodge-echoes').children.length",timeout=6000)
    assert not errors,errors
    print('PASS level',flush=True)
    browser.close()
