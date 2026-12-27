"""Check a separate Creative Island slot and reloading with a tracked discovery."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
folder=Path("qa/evidence/seasonal-wildlife")
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--disable-pointer-lock","--ignore-gpu-blocklist"])
    p=b.new_page(viewport=dict(width=850,height=535),timezone_id="Asia/Shanghai")
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      sessionStorage.setItem('slimefable.island.tab','studio');
      window.today=Date.UTC(2026,11,16,4);Date.now=()=>today;
      window.key='slimefable.web.save.v1';
      if(!localStorage.getItem(key+'.studio')){
        localStorage.setItem(key,'garden-untouched');
        localStorage.setItem(key+'.studio',JSON.stringify({v:2,island:'studio',quality:'low',homeClockMinute:720,
          life:{home:{creative:true,ranch:{starter:'later'}},dex:{'ecology-dog':{first:1761180000000,n:1}},sailing:{waters:307,flag:4205,reserve:0,run:null}}}));
      }""")
    p.goto('http://127.0.0.1:5180/',wait_until="domcontentloaded")
    ev=p.evaluate
    def start():
        p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=160000)
        if p.locator('[data-entry-later]').is_visible():p.locator('[data-entry-later]').click()
        ev("""async()=>{Object.assign(window,{a:__app,g:__game,e:__ocean.ecology,c:__app.director,s:__slime});
            await g.sportsPark.ready;a.renderer.setAnimationLoop(null)}""")
        assert ev("!!g.save.data.life.home.creative && g.save.data.life.dex['ecology-dog'].n===1 && localStorage.getItem(key)==='garden-untouched'")
    start()
    result=ev("""async()=>{
      const {x,z}=e.stationById.get('ladybug').point;
      s.teleport([x+2,s.world.terrain(x,z)+.24,z]);
      const samples=[];
      const climate=async(month,weather)=>{
        today=Date.UTC(2026,month-1,16,4);c.mode=weather;c.setTime(720);
        for(let n=0;n<2;n++){c.update(c.weather.time+360);a.step(.04)}
        for(let j=0;j<100;j++){
          a.step(.04);
          await new Promise(r=>setTimeout(r,23));
          if(month===12||weather==='snow'||e.snapshot.find(a=>a.id==='ladybug').active)break;
        }
        const farm=a.scene.getObjectsByProperty('name','critters-fx').map(q=>[q.parent.name,q.children.filter(v=>v.visible).length]);
        samples.push({month,weather,active:e.snapshot.find(a=>a.id==='ladybug').active,scheduled:e.active.has('ladybug'),farm});
      };
      await climate(12,'clear');await climate(5,'clear');await climate(5,'snow');await climate(5,'clear');
      const max=[];
      for(const q of [.25,.7,1]){
        let peak=0;
        for(const station of e.stations){
          const {x,z}=station.point;
          e.update(e.lastScan+.31,.03,[x,0,z],q,false);peak=Math.max(peak,e.active.size);
        }
        max.push(peak);
      }
      g.save.write();return {samples,max};
    }""")
    p.reload(wait_until='domcontentloaded')
    start()
    result.update(gardenUntouched=True,oldEntryPreserved=True,errors=errors)
    print(result,flush=True)
    (folder/'studio.json').write_text(json.dumps(result,indent=2))
    assert [v['active'] for v in result['samples']]==[False,True,False,True]
    assert all(v<=cap for v,cap in zip(result['max'],[7,10,13]))
    assert not errors
    b.close()
