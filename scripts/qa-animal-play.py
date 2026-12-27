"""Isolated production-browser checks. No system input or pointer lock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
sys.stdout.reconfigure(encoding="utf8")
routes=sys.argv[1:] or ['cat','lights','ice','bath','guide']
out=Path('qa/evidence/animal-play')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    touch=not any(r in routes for r in ['cat','lights','ice','bath'])
    p=browser.new_page(viewport={'width':1240,'height':744},has_touch=touch,locale='en-US' if 'english' in routes else 'zh-CN')
    errors=[]
    p.on('pageerror',lambda e:(errors.append(e.stack),print('ERROR',e.stack[:370])))
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    if 'english' in routes:p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
    p.clock.set_fixed_time('2026-12-27T12:00:00+08:00')
    p.set_default_timeout(18000)
    ev=p.evaluate
    key=p.keyboard.press
    down=p.keyboard.down
    up=p.keyboard.up
    p.goto('http://127.0.0.1:5180/',wait_until='commit')
    p.wait_for_function("window.__slime?.ready&&window.__game?.state==='play'&&document.querySelector('[data-entry-later]')",timeout=145000)
    p.locator('[data-entry-later]').click()
    print(ev("""async()=>{
      window.g=__game; window.a=g.app;window.s=g.slime; window.m=g.animalPlay;
      window.b=g.builder;window.life=g.save.data.life;
      g.journey.intro.hide();g.graphics.set('high');await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
      window.timeAt=(minute)=>{a.director.setTime(minute);a.director.mode='clear';a.director.update(a.director.weather.time+90);__homeCalib.setInstantExposure(true);step(6)};
      window.go=(x,z,y=s.world.support(x,z,1),yaw=0)=>{window.shot=null;s.yaw=yaw;s.pitch=.32;s.teleport([x,y+.04,z]);step(10)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.snapshot=()=>[s.position,s.element,s.latest?.count,s.swimming,g.focus?.spot?.id,m.active,m.cat?.phase,m.lights?.phase,m.ice?.route?.points.length,m.ice?.lap,m.bath?.guests];
      timeAt(770);return [document.querySelector('script[type=module]').src,!!m];
    }"""))
    def step(n=2):
        ev('n=>step(n)',n)
    def tick(condition,limit=85):
        for _ in range(limit):
            if ev(condition):return
            step(4);p.wait_for_timeout(32)
        if ev(condition):return
        raise AssertionError((condition,ev('snapshot()'),ev("s.latest.shots")))
    def photo(name,eye=None,target=None):
        ev('v=>{window.shot=v;step(3)}',[eye,target] if eye else None)
        p.wait_for_timeout(3800);step(2)
        assert ev("!document.querySelector('#game-ui .toast.show')")
        p.screenshot(path=out/(name+'.jpg'),quality=94)
        print(name,ev('snapshot()'))
        ev('window.shot=null')
    def hold(k,n):
        down(k);step(n);up(k);step()
    def dwell():
        # Advance only the encounter clock while the player stays still.
        ev("()=>{for(let i=0;i<600;i++)m.update(.1,true,false)}")
        step(3)
    def split():
        down('g');step(5)
        print('aim',ev('[s.aimReady,s.launchTarget]'))
        ev("s.beginPrimary(88);step(2);s.endPrimary(88)");up('g')
    failures=[]
    key('F3');step(3)
    p.wait_for_timeout(2350)
    for mode in routes:
        try:
            print('start',mode,flush=True)
            if mode=='cat':
                ev("timeAt(800);go(6,47);s.pitch=.24;step(8)")
                key('3');step(6)
                split()
                tick("m.cat.phase==='nap'")
                tick("m.cat.cat.body.children.length>0")
                ev("window.center=m.cat.cat.body.position.toArray()")
                x,y,z=ev('center')
                step(14)
                photo('cat',[x-1.25,y+.85,z+1.86],[x-.12,y+.22,z])
                assert ev("s.paw&&s.latest.shots.some(q=>q.id===s.paw.id&&q.phase==='active')")
                split()
                tick("m.cat.rival?.body.visible")
                tick("m.cat.rival?.body.children.length>0")
                tick("s.latest.shots.length===1&&s.latest.shots[0].id===s.paw?.id",260)
                dwell()
                assert ev("m.cat.phase==='nap'&&m.cat.rival.body.visible")
                photo('twins',[x-.95,y+1.12,z+2.12],[x-.42,y+.2,z])
                down('x');step(4);up('x')
                tick("m.cat.phase==='sit'&&!s.latest.shots.length")
                assert ev('!s.paw')
                split()
                tick("m.cat.phase==='pat'")
                down('s');tick("m.cat.phase==='bring'",30);up('s')
                tick("m.cat.phase==='sit'&&!s.latest.shots.length")
                assert ev("!s.paw")
            if mode=='lights':
                ev('timeAt(1260);go(1.8,52)')
                key('4');step(10)
                print('night',ev('[a.director.minute,a.director.sky.season,s.element,m.lights.group.visible]'))
                hold('c',28)
                assert ev("m.lights.phase==='draw'")
                down('w')
                ev("""()=>{
                  for(let j=1;j<=60;j++){
                    const t=j*Math.PI/30;
                    const x=1.8+2.55*Math.sin(t)**3,z=52-.16*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)-5);
                    for(let i=0;i<6&&Math.hypot(x-s.position[0],z-s.position[2])>.095;i++){
                      s.yaw=-Math.atan2(x-s.position[0],s.position[2]-z);step(1)
                    }
                  }
                }""")
                up('w')
                assert ev("m.lights.phase==='draw'")
                key('Space');step(45)
                assert ev("m.lights.phase==='print'&&m.lights.trail.points.length>25")
                n=ev('m.lights.trail.points.length')
                p.wait_for_timeout(360)
                step(15)
                dwell()
                photo('lights',[1.8,7.75,55.1],[1.8,.5,52.8])
                assert ev("m.lights.phase==='print'&&m.lights.trail.points.length")==n
                hold('c',5)
                assert ev("m.lights.phase==='draw'&&m.lights.trail.points.length<4")
            if mode=='ice':
                ev('timeAt(800);go(-6.5,97,undefined,Math.PI)')
                key('3');step(6)
                ev('s.beginPrimary(60)');p.wait_for_timeout(550);step(24)
                down('w')
                tick('s.position[2]>108',60)
                up('w');step(15)
                print('freeze',ev("[snapshot(),Object.keys(s.world.definition.magicFloor?.ice??{}).length,s.skateTrail?.size]"))
                tick("m.ice?.pack[0].body.children.length&&m.ice?.route.points.length>8",16)
                x,y,z=ev('s.position')
                dwell()
                photo('ice',[x+3.4,y+1.65,z-.65],[x,y+.11,z-1.3])
                assert ev("s.skateTrail.size>3&&m.ice.pack[0].body.visible")
                for yaw,condition in [(-1.5708,'s.position[0]>-1.7'),(0,'s.position[2]<104.4'),(1.5708,'s.position[0]<-6.4||m.ice.lap')]:
                    ev('v=>{s.yaw=v;step(12)}',yaw)
                    down('w');tick(condition,26);up('w');step(6)
                    print('turn',ev('snapshot()'))
                ev('s.endPrimary(60);step(10)')
                assert ev("m.ice.lap&&m.ice.travel>0")
                ev("""s.magic.environment.apply('fire',a.camera.position.clone().fromArray(m.ice.route.points[3]),1.65,2);step(3)""")
                assert ev('!m.ice.lap')
                ev('go(0,55)')
                assert ev("!s.skateTrail&&!m.ice.group.visible")
            if mode=='bath':
                ev("""()=>{
                  timeAt(850);
                  const items=[['poi-hotspring',0,0],['facility-flowerbed',-3.9,-1],['poi-beehive',4,-1],['nature-bamboo',-2.7,-4.2]];
                  const errors={};
                  for(let z=60;z<=88;z+=2)for(let x=-4;x>=-66;x-=2){
                    const props=items.map(([id,dx,dz])=>({id:'qa-'+id,itemId:id,x:x+dx,z:z+dz,y:b.host.ground(x+dx,z+dz)??0,scale:1,yaw:0}));
                    const reason=props.map((q,i)=>b.placementProblem(q,[...(b.host.nativeFootprints??[]),...life.home.placed,...props.slice(0,i)])).find(Boolean);
                    if(reason){errors[reason]=(errors[reason]||0)+1;continue}
                    if(Math.abs(s.world.support(x,z,12)-props[0].y)>.2)continue;
                    window.pool=[x,z];
                    for(const prop of props){life.home.placed.push(prop);b.mountProp(prop)}
                    b.syncCollisionAndHabitats();go(x,z+2.1);step(4);return;
                  }
                  throw Error(JSON.stringify(errors));
                }""")
                key('3');step(6);print('spring',ev('snapshot()'))
                key('f');step(10)
                tick('m.bath?.capy.body.children.length&&m.bath?.duck.body.children.length',45)
                ev("go(...pool);step(18)")
                hold('c',32)
                print('rest',ev("[snapshot(),m.bath.resting,b.quietSpring]"))
                assert ev("m.bath.resting&&Object.values(m.bath.guests).every(Boolean)")
                dwell()
                assert ev("m.bath.resting&&!g.focus?.spot?.id?.startsWith('home-hotspring-')")
                p.wait_for_timeout(3550)
                step(15)
                x,y,z=ev('s.position')
                photo('bath',[x+.7,y+2.6,z+3.2],[x,y+.06,z])
                assert ev("!g.focus?.spot?.id?.startsWith('home-hotspring-')")
                key('Space');step(4)
                assert ev('!m.bath.resting')
                ev('go(pool[0],pool[1]+5);go(pool[0],pool[1]+2.2)')
                key('2');step(6)
                assert ev("g.focus?.spot?.id?.startsWith('home-hotspring-')")
                key('f');step(18)
                assert ev("m.bath.guests.cat&&!m.bath.guests.duck&&!g.focus?.spot?.id?.startsWith('home-hotspring-')")
            if mode in ['guide','english']:
                ev("go(6,44)")
                key('F3');step(5)
                for portrait in [False,True]:
                    if portrait:
                        p.set_viewport_size({'width':390,'height':844})
                        ev('step(5)')
                    if portrait:
                        btn=p.locator('.hud-buttons [data-act=guide]:visible').first
                        btn.tap() if touch else btn.click()
                    else:key('F1')
                    p.wait_for_function("g.state==='guide'")
                    p.locator('[data-guide-sec=island-life]:visible').first.click()
                    text=p.locator('.guide-modal').inner_text()
                    names=['The tabby and the split','Otter skating','Firefly drawing','Hot spring guests'] if mode=='english' else ['橘猫偷分身','水獭滑冰队','萤火光绘','温泉小客人']
                    assert all(t in text for t in names),text[:180]
                    ev("()=>document.querySelectorAll('.guide-modal *').forEach(e=>{if(e.scrollHeight>e.clientHeight)e.scrollTop=e.scrollHeight})")
                    key('F1');step(4)
                    assert ev("g.state==='play'")
            print('PASS',mode,flush=True)
        except Exception as e:
            print('FAIL',mode,str(e)[:600],ev("snapshot()"),flush=True)
            failures.append(mode)
            for k in ['w','g','x','c']:up(k)
            ev("window.shot=null;s.endPrimary(60)")
    browser.close()
    assert not errors and not failures,(errors,failures)

