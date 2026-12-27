"""Verify the real match lifecycle and inspect both grandstands in headless Chrome."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/football-fans')
out.mkdir(parents=True,exist_ok=True)
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    p=browser.new_page(viewport={'width':1440,'height':810},locale='zh-CN')
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text) if 'Shader Error' in e.text else None)
    p.goto('http://127.0.0.1:5180/',wait_until='commit')
    p.wait_for_function("window.__slime?.ready&&window.__game?.state==='play'",timeout=145000)
    ev=p.evaluate
    build=ev("""async()=>{
      Object.assign(window,{g:__game,s:__slime,a:__game.app,ss:__game.sports});
      await g.sportsPark.ready;g.graphics.set('high');a.renderer.setAnimationLoop(null);
      if(!g.journey.intro.folded)g.journey.intro.fold();
      a.director.setTime(805);a.director.mode='clear';a.director.update(a.director.weather.time+90);__homeCalib.setInstantExposure(true);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.025)};
      window.advance=n=>{for(let i=0;i<n;i++)ss.update(.025)};
      window.fans=()=>a.scene.getObjectByName('football-fans');
      window.total=()=>fans()?.getObjectByName('fan-body').count??0;
      window.visit=id=>{
        window.c=g.sportsPark.courts.find(c=>c.sport===id);
        const [x,y,z]=c.gate;s.teleport([x,y,z+.7]);step(3);
        a.camera.position.set(x,y+2.4,z+4.2);a.camera.lookAt(x,y+.95,z);a.camera.updateMatrixWorld();g.interact();
        if(g.focus?.spot.id!=='sports-'+id)throw Error('wrong gate '+g.focus?.spot.id);
      };
      a.ctx.onUpdate(()=>{if(window.view){
        const [eye,aim]=view;a.camera.position.set(c.x+eye[0],c.y+eye[1],c.z+eye[2]);
        a.camera.lookAt(c.x+aim[0],c.y+aim[1],c.z+aim[2]);a.camera.updateMatrixWorld();
      }});
      step(6);return document.querySelector('script[type=module]').src
    }""")
    p.wait_for_timeout(450)
    panel=p.locator('#sports-session')
    def open_game(sport):
        ev('visit("'+sport+'")')
        p.keyboard.press('f')
        panel.wait_for(state='visible',timeout=6000)
        assert ev("total()")==0
        panel.locator('.sport-actions').last.locator('button').first.click()
    def shot(name,cam=None):
        ev("v=>{window.view=v;step(3)}",cam)
        p.wait_for_timeout(110)
        ev('step(2)')
        p.screenshot(path=out/(name+'.jpg'),quality=95)
    open_game('football')
    p.wait_for_function("ss.models.every(o=>o.group.children.some(q=>q.children.length))",timeout=45000)
    assert ev("total()===40&&ss.match.players.length===10")
    ev('step(12)')
    shot('entrance')
    ev("advance(85);step(2)")
    shot('kickoff')
    info=ev("""()=>{
      const counts=[0,0],m=new a.ctx.THREE.Matrix4(),b=fans().getObjectByName('fan-body');
      for(let i=0;i<b.count;i++){b.getMatrixAt(i,m);counts[Number(m.elements[12]>0)]++}
      window.before=Array.from(b.instanceMatrix.array);
      return {counts,batches:fans().children.length,score:ss.match.score.slice(),players:ss.match.players.length}
    }""")
    assert info['counts']==[20,20]
    ev("window.clean=document.createElement('style');clean.textContent='.sports-panel,.toast{display:none!important}';document.head.append(clean)")
    shot('stand',[[-18,3.1,-20],[-20,1.85,-38.4]])
    shot('near',[[-21,1.8,-31.5],[-19.65,1.44,-36.6]])
    ev("ss.match.point(0);advance(24)")
    shot('cheer',[[12.1,2.35,-31.3],[10.2,1.54,-36.3]])
    info['lifted']=ev("before.filter((v,i)=>i%16===13&&fans().getObjectByName('fan-body').instanceMatrix.array[i]>v+.02).length")
    assert info['lifted']>15
    ev("clean.remove();window.view=null;ss.toggleHelp();window.paused=fans().getObjectByName('fan-paws').instanceMatrix.version;advance(35)")
    assert ev("paused===fans().getObjectByName('fan-paws').instanceMatrix.version")
    ev("ss.toggleHelp();advance(75);window.oldFans=fans();ss.start()")
    assert ev("total()===40&&!oldFans.parent&&oldFans.children.length===0")
    ev("ss.lobby()")
    assert ev("total()")==0
    ev("ss.start();ss.stop()")
    assert ev("total()===0&&!ss.active")
    open_game('basketball')
    assert ev("ss.match.sport==='basketball'&&total()===0")
    ev('ss.stop()')
    browser.close()
    info.update(build=build,errors=errors,helpPause=True,restart=True,lobby=True,exit=True,basketballEmpty=True)
    print(info,flush=True)
    (out/'checks.json').write_text(json.dumps(info,indent=2),encoding='utf-8')
    assert not errors,errors
