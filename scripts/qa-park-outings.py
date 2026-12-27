"""Production QA. Uses an isolated browser save and no OS inputs."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')

out = Path('qa/evidence/park-outings')
out.mkdir(exist_ok=True,parents=True)
base = 'http://127.0.0.1:5180/?date=0925&lang=' + ('en' if 'en' in sys.argv else 'zh-CN')
en = 'en' in sys.argv
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1120,'height':760},has_touch=True,locale='en-US' if en else 'zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.clock.set_fixed_time('2026-12-02T12:00:00+08:00')
    errors=[]
    page.on('pageerror',lambda err: (errors.append(str(err)),print('error',err,flush=True)))
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    ev=page.evaluate
    print(ev("""async()=>{
      window.g=__game; window.s=g.slime; window.a=g.app; window.T=a.ctx.THREE;
      await g.sportsPark.ready; a.renderer.setAnimationLoop(null);a.director.setTime(790);a.director.mode='clear';
      __homeCalib.setInstantExposure(true);
      window.obj=n=>a.scene.getObjectByName(n);
      window.spots=g.zones.interactables.filter(o=>/^(park-(kite|hawthorn|spring|picnic|bench)|lake-bench)/.test(o.id));
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
      window.go=(x,z)=>{s.teleport([x,s.world.terrain(x,z)+.04,z]);step(4)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.view=(eye,target)=>{window.shot=[eye,target];step(3);g.interact()};
      window.focus=()=>g.focus?.spot?.id;
      window.flight=obj('park-kite-flight-fx');window.fx=obj('park-treat-fx');
      a.director.update(a.director.weather.time+80);
      return [document.documentElement.lang,spots.map(i=>[i.id,i.position]),document.querySelector('script[type=module]').src];
    }"""),flush=True)
    assert ev('spots.length')==12
    assert not ev("spots.some(o=>o.id.includes('-bench-'))")
    if page.locator('[data-entry-later]:visible').count():
        page.locator('[data-entry-later]:visible').first.tap()
    assert ev("""()=>{
      let roofs=[];obj('park-market').traverse(m=>{
        if(m.name==='market-awning'){
          m.geometry.computeBoundingBox();
          roofs.push(m.geometry.boundingBox.min.y>2.78 && m.geometry.boundingBox.max.z<.81);
        }
      });
      return roofs.length===2 && roofs.every(Boolean);
    }""")
    def shot(name,eye=None,target=None):
        if eye: ev('v=>view(...v)',[eye,target])
        for _ in range(3):
            page.wait_for_timeout(75)
            ev('step()')
        page.screenshot(path=out/(name+('-en' if en else '')+'.jpg'),quality=93)
        print(name,ev('[s.position,focus(),g.state]'),flush=True)
    def visit(id):
        f=ev("""id=>{
          const spot=spots.find(s=>s.id===id),[x,y,z]=spot.position;
          go(x,z-(id.includes('picnic')?.68:.82));view([x+1.32,y+2.12,z-4.9],[x,y+.9,z+.54]);
          return [focus(),s.position,s.grounded,spot.prompt(),g.state];
        }""",id)
        print(id,f,flush=True)
        assert f[0]==id
    def tap():
        page.locator('.prompt[data-act=interact]').tap(timeout=3500)
    if page.locator('.ad-coach [data-ad=close]:visible').count():
        page.locator('.ad-coach [data-ad=close]').tap()
    for name,x,z in [('park-bench-1',9,55),('lake-bench-0',-5,134.5)]:
        ev("""([x,z])=>{
          s.yaw=Math.PI;go(x,z-1.25);step(8);
          const y=s.world.terrain(x,z);
          view([x+.68,y+1.85,z-3.4],[x,y+.91,z]);
        }""",[x,z])
        print('near',ev('[s.position,focus(),s.grounded]'),flush=True)
        assert not page.locator('#game-ui .prompt').is_visible()
        page.keyboard.press('f')
        ev('step(15)')
        assert ev('z=>s.position[2]<z-.85',z)
        page.keyboard.down('Space')
        ev('step(3)')
        page.keyboard.down('w')
        ev('step(9)')
        page.keyboard.up('w')
        page.keyboard.up('Space')
        ev('step(32)')
        for _ in range(12):
            ev('step()')
            page.wait_for_timeout(26)
        ev('s.yaw=0;step(12)')
        print('landed',ev('[s.position,s.grounded,focus(),s.latest?.count]'),flush=True)
        shot(name+'-jump')
        assert ev('([x,z])=>s.grounded && Math.abs(s.position[2]-z)<.39 && Math.abs(s.position[1]-s.world.support(x,z-.11))<.1',[x,z])
        assert not page.locator('#game-ui .prompt').is_visible()
        ev('s.yaw=Math.PI')
        page.keyboard.down('s')
        ev('step(18)')
        page.keyboard.up('s')
        ev('step(32)')
        assert ev('z=>s.grounded && s.position[2]<z-.85',z)
    def check_guide():
        for portrait in [False,True]:
            pos=ev('s.position.slice()')
            if portrait:
                page.set_viewport_size({'width':412,'height':820});ev('step(2)')
                page.locator('.hud-buttons [data-act=guide]').tap()
            else: page.keyboard.press('F1')
            page.locator('[data-guide-sec=home-sports]').click()
            card=page.locator('.g-card',has_text='A walk in Windmill Park' if en else '风车公园散步')
            card.locator('p').scroll_into_view_if_needed()
            assert ('Snacks grant' if en else '短时祝福') in card.inner_text()
            if 'benches' not in sys.argv:
                shot('guide-tall' if portrait else 'guide-wide')
            page.locator('.guide-modal [data-act=close]').last.click()
            assert ev('pos=>g.state==="play" && Math.hypot(s.position[0]-pos[0],s.position[2]-pos[2])<.2',pos)
    if 'benches' in sys.argv:
        visit('park-spring-1')
        assert page.locator('#game-ui .prompt').is_visible()
        check_guide()
        assert not errors,errors
        browser.close()
        print('PASS benches')
        sys.exit(0)
    page.add_style_tag(content=".toast{display:none!important}")
    visit('park-kite')
    shot('prompt')
    page.keyboard.press('F3')
    shot('kite',[-2.14,2.29,43.32],[-1,1.57,48])
    shot('kite-low',[1.6,.56,44.6],[-1,1.52,48])
    shot('kite-far',[3,5.5,36],[-1,1.1,48])
    ev('go(12,38.28)')
    shot('cart',[10.14,2.35,35.6],[12,1.49,40])
    shot('cart-low',[14.25,.58,36.82],[12,1.5,40])
    shot('road',[16,1.96,30.57],[16,1.28,34])
    page.keyboard.press('F3')
    visit('park-kite')
    page.keyboard.press('f');ev('step(40)')
    assert ev('flight.visible')
    page.keyboard.press('F3')
    shot('flying',[-2.5,1.48,40.4],[-.5,1.83,46])
    page.keyboard.down('a')
    ev('step(12)')
    page.keyboard.up('a')
    print('running',ev('[s.position,flight.visible,s.latest?.count,s.latest?.centers[0]]'),flush=True)
    assert ev('flight.visible && Math.hypot(s.position[0]+1,s.position[2]-46.38)>.24 && s.latest?.count>0')
    ev('go(-1,46.38)')
    page.keyboard.press('F3')
    tap();ev('step(32)')
    assert not ev('flight.visible')
    for i in ['park-hawthorn','park-spring-1','park-picnic-2']:
        visit(i);tap();ev('step(14)')
        assert ev('fx.visible')
        page.keyboard.press('F3');shot(i)
        page.keyboard.press('F3');ev('step(48)')
        assert not ev('fx.visible')
    check_guide()
    if en:
        for i in ev('spots.map(o=>o.id)'):
            visit(i)
    assert not errors,errors
    browser.close()
    print('PASS')
