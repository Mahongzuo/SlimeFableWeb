"""Check journal, tracking, weather changes and holiday memories in isolated browser contexts."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
out=Path('qa/evidence/seasonal-wildlife')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=['--disable-pointer-lock','--ignore-gpu-blocklist'])
    for lang in sys.argv[1:] or ['zh-CN','en']:
        errors=[]
        mobile=lang=='en'
        w,h=(390,844) if mobile else (1130,720)
        p=b.new_page(locale=lang,viewport=dict(width=w,height=h),has_touch=mobile,timezone_id='Asia/Shanghai')
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          window.today=Date.UTC(2026,11,16,4);Date.now=()=>today;
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeClockMinute:760,life:{home:{ranch:{starter:'later'}},sailing:{waters:307,flag:4205,reserve:0,run:null},dex:{'ecology-dog':{first:1777780800000,n:1}}}}));""")
        p.goto("http://127.0.0.1:5180/",wait_until="domcontentloaded")
        p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=160000)
        ev=p.evaluate
        p.set_default_timeout(12000)
        if p.locator('[data-entry-later]').is_visible():p.locator('[data-entry-later]').click()
        ev("async()=>{Object.assign(window,{g:__game,a:__app,s:__slime,o:__ocean,e:__ocean.ecology,c:__app.director});await g.sportsPark.ready}")
        def click(sel):
            node=p.locator(sel).first
            node.tap() if mobile else node.click()
        if mobile and p.locator('button[data-act=guide]:visible').count():click('button[data-act=guide]:visible')
        else:p.keyboard.press('F1')
        click('[data-guide-sec=ecology]')
        text='Cold-sensitive' if mobile else '怕冷的动物'
        note=p.locator('.g-main').get_by_text(text,exact=False).first
        note.scroll_into_view_if_needed()
        report=dict(guide=note.inner_text())
        print(lang,report,flush=True)
        ev("document.querySelector('.g-scroll').scrollBy(0,10000)")
        click('.g-close')
        p.keyboard.press('b')
        p.locator('.dex-group[data-group="2"]').wait_for()
        if not p.locator('.dex-group[data-group="2"][open]').count():click('.dex-group[data-group="2"] summary')
        click('[data-dextab=ecology]')
        assert p.locator('[data-ecology-row]').count()==216
        label='Ladybug' if mobile else '瓢虫'
        p.locator('[data-ecology-search]').fill(label)
        row=p.locator('[data-ecology-row=ladybug]')
        row.scroll_into_view_if_needed()
        report['journal']=row.inner_text()
        print(report,flush=True)
        p.screenshot(path=out/('journal-'+lang+'.jpg'),quality=91)
        click('[data-ecology-track=ladybug]')
        p.locator('.ecology-chaser').first.wait_for(state='visible')
        report['tracker']=p.locator('.ecology-chaser').first.inner_text()
        print(report,flush=True)
        assert all(('Out of season' if mobile else '未到季节') in report[key] for key in ['journal','tracker'])
        if not mobile:
            report['weather']=ev("""async()=>{
              a.renderer.setAnimationLoop(null);g.ui.setImmersive(true,false);
              const {x,z}=e.stationById.get('ladybug').point;
              s.teleport([x+2,s.world.terrain(x,z)+.32,z]);
              window.frame=()=>a.step(.035);
              const tick=async()=>{frame();await new Promise(r=>setTimeout(r,28))};
              const probe=()=>({visible:e.snapshot.find(s=>s.id==='ladybug').active,scheduled:e.active.has('ladybug'),cover:c.weather.cover,seen:!!g.save.data.life.dex['ecology-ladybug'],dog:!!g.save.data.life.dex['ecology-dog']});
              const set=async(month,mode,seconds=600)=>{today=Date.UTC(2026,month-1,16,4);c.mode=mode;c.setTime(720);c.update(c.weather.time+seconds);await tick();return probe()};
              const warm=async()=>{await set(7,'clear');await set(7,'clear');for(let i=0;i<150&&!probe().visible;i++)await tick();return probe()};
              const winter=await set(12,'clear'),summer=await warm(),rain=await set(7,'rain',.01),dry=await warm(),instant=await set(7,'snow',.01),snow=await set(7,'snow'),residual=await set(7,'clear',2),thaw=await warm(),back=await set(12,'snow');
              return {winter,summer,rain,dry,instant,snow,residual,thaw,back};
            }""")
            print(report['weather'],flush=True)
            ev("""()=>{window.move=(x,y,z)=>[x+m.center[0],y-.38,z+m.center[1]];
              window.enter=async id=>{window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map;
                o.enterGate(true,m);
                for(let j=0;j<500&&o.gateDeadline;j++){frame();await new Promise(r=>setTimeout(r,37))}
                g.syncHomeBoxes();for(let j=0;j<6;j++)frame();
                if(Math.hypot(s.position[0]-m.center[0],s.position[2]-m.center[1])>700)throw Error('Gate failed '+id+' '+s.position);
                return s.position}}""")
            report['atlantis']=ev("enter('atlantis')")
            for n,key in enumerate(['crystal-palace','cliff-house']):
                print(key,ev('id=>enter(id)',key),flush=True)
                p.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false",timeout=120000)
                report[key]=ev("""n=>{
                  const h=g.holiday.here,step=()=>h.update(.04,a.director.sky,true);
                  const memories=[];
                  for(const i of (n?[0,1,2]:[0,2,7])){
                    const w=h.wild.list[i],u=w.origin;
                    s.teleport(move(u[0]+2.4,u[1],u[2]+.8));s.velocity=[0,0,0];for(let j=0;j<3;j++)frame();
                    for(let j=0;j<900;j++){
                      const [x,y,z]=w.p;
                      a.camera.position.fromArray(move(x+.4,y+1,z+2.63));a.camera.lookAt(...move(x,y+.17,z));a.camera.updateMatrixWorld();step();
                      if(h.life.records['glass-life/memory/'+(n*12+i)]){memories.push(i);break}
                    }
                  }
                  return {memories,unexpected:h.wild.list.filter(w=>[3,4,5,6,11].includes(w.n)&&(w.root.visible||w.watch||w.score)).map(w=>w.n)};
                }""",n)
                print(key,report[key],flush=True)
            for key in ['crystal-palace','cliff-house']:
                assert len(report[key]['memories'])==3 and not report[key]['unexpected']
            for k,v in report['weather'].items():
                assert v['dog'] and (v['visible'] if k in ['summer','dry','thaw'] else not v['scheduled']),k
        report['errors']=errors
        (out/('ui-'+lang+'.json')).write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
        p.close()
        assert not errors,errors
    b.close()
