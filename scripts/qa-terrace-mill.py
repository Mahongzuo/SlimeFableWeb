"""Check the production farm with isolated local storage and pointer lock disabled."""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/terrace-mill')
out.mkdir(parents=True,exist_ok=True)
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1360,'height':800},has_touch=True,locale='zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({
        v:2,quality:'high',life:{bag:{'crop-wheat':2,'crop-rice':2,'crop-coffee':1},home:{ranch:{starter:'later'}}}}))""")
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print('page error',e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Shader Error' in m.text else None)
    ev=page.evaluate
    page.set_default_timeout(10000)
    def start():
        page.goto(base,wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=155000)
        print(ev("""()=>{
          window.g=__game;window.a=g.app;window.s=g.slime;window.T=a.ctx.THREE;
          window.m=g.terraceMill;window.d=m.drive;window.life=g.save.data.life;
          a.renderer.setAnimationLoop(null);
          window.advance=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
          window.locate=(x,z)=>{window.shot=null;s.teleport([x,s.world.terrain(x,z)+.08,z]);advance(8);g.interact()};
          a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
          window.view=(eye,target)=>{window.shot=[eye,target];advance(2);g.interact()};
          window.door=()=>{locate(-96.75,-3.5);view([-92.3,6.7,-5.3],[-99.5,5.99,-4.3])};
          window.weather=(mode,time=805)=>{a.director.setTime(time);a.director.mode=mode;a.director.update(a.director.weather.time+120);advance(4)};
          weather('clear');__homeCalib.setInstantExposure(true);s.setElement(0,true);door();
          return [document.querySelector('script[type=module]').src,g.focus?.spot?.id,s.position,d.progress];
        }"""))
        page.wait_for_function("()=>{advance();return !!a.ctx.scene.getObjectByName('garden-watermill')?.getObjectByName('Wheel')}",timeout=95000)
        ev("window.wheel=a.ctx.scene.getObjectByName('garden-watermill').getObjectByName('Wheel');advance(3)")
        page.add_style_tag(content='.toast,#toast{display:none!important}')
    def snap(name,eye=None,target=None):
        if eye:
            ev('([e,t])=>{for(let i=-4;i<=0;i++)view([e[0]+.08*i,e[1],e[2]],t)}',[eye,target])
        ev('''async()=>{for(let i=0;i<3;i++){while(s.busy)await new Promise(r=>setTimeout(r,8));advance()}}''')
        page.screenshot(path=out/(name+'.jpg'),quality=93)
        print(name,ev('[d.speed,d.flow,d.progress,g.focus?.spot?.id]'),flush=True)
    def tap(key):
        page.locator('[data-mill="'+key+'"]').tap()
        ev('advance(2)')
    start()
    assert ev('g.focus?.spot?.id')=='terrace-mill-door'
    assert ev('s.latest.count>0')
    snap('door')
    page.keyboard.press('F3')
    main=[[-99.35,8.98,-12.35],[-99.54,6.36,-5.8]]
    snap('mill',*main)
    snap('mill-front',[-94,11.8,-12.4],[-99.1,6.67,-5.2])
    snap('wheel-low',[-100,4.97,-10.1],[-99.94,6.17,-6.24])
    snap('spring',[-97.4,10.5,-10.38],[-96.1,7.42,-6.62])
    snap('bridge',[-107.42,5.74,-10.28],[-103.8,4.94,-7.1])
    snap('coast',[-113.5,12.6,-21],[-106.5,4,-6])
    snap('falls',[-120.1,1.3,-11.4],[-113.9,1,-7.9])
    snap('cascade',[-119,3.8,-5.4],[-114.1,.94,-8.1])
    snap('wide',[-122,13.3,-16.3],[-107.4,3.96,-6.8])
    print('wheel',ev("""()=>{
      const pt=wheel.getWorldPosition(new T.Vector3()),old=wheel.quaternion.clone();
      advance(12);
      if(old.equals(wheel.quaternion)||pt.distanceTo(new T.Vector3(-99.86,5.78,-6.25))>.06)throw Error('shaft position or rotation');
      return pt.toArray();
    }"""))
    ev("weather('rain',100);advance(65)")
    assert ev("d.speed>1.3")
    snap('night',*main)
    ev("weather('clear');s.yaw=0;s.pitch=.21;s.arm=3.5;locate(-104.1,-5.2)")
    page.keyboard.down('w')
    try:
        print('bridge walk',ev("""async()=>{
          let y=0,n=0;
          while(s.position[2]>-9.32&&n++<175){
            while(s.busy)await new Promise(r=>setTimeout(r,6));
            a.step(.017);if(Math.abs(s.position[2]+7.48)<.45)y=Math.max(y,s.position[1]);
          }
          return {y,n,pos:s.position};
        }"""))
    finally:
        page.keyboard.up('w')
    assert ev("s.position[2]<-9 && s.world.fluid(-104.1,-7.48)>4.5")
    page.keyboard.press('F3')
    ev("door()")
    page.keyboard.press('f')
    snap('panel')
    tap('mill-flour')
    assert ev("d.slot.recipeId==='mill-flour'&&!(life.bag['crop-wheat']>0)")
    tap('water');ev('advance(46)')
    assert ev("d.speed>1.7")
    tap('frost')
    assert ev('d.frozen&&d.speed===0')
    tap('back')
    snap('frost',*main)
    ev("a.ctx.millMagic('fire',new T.Vector3(-100,5.75,-6.25),1);door();advance(30)")
    assert ev('!d.frozen&&d.speed>0')
    page.locator('.prompt[data-act=interact]').tap()
    tap('gate')
    ev("advance(140)")
    assert ev('d.closed&&d.speed===0')
    fixed=ev('d.progress')
    page.keyboard.press('F1')
    snap('help')
    page.keyboard.press('Escape')
    tap('back')
    snap('closed',*main)
    assert ev('d.progress')==fixed
    start()
    assert ev('d.closed&&d.speed===0') and abs(ev('d.progress')-fixed)<.00001
    for name,w,h,lang in [('portrait',412,850,'en'),('landscape',850,412,'zh-CN')]:
        page.set_viewport_size({'width':w,'height':h})
        ev("""lang=>{const el=document.querySelector('[data-locale]');el.value=lang;el.dispatchEvent(new Event('change',{bubbles:true}));door()}""",lang)
        page.keyboard.press('f')
        tap('help')
        assert ('Springwater Mill' if lang=='en' else '溪涧水磨坊') in page.locator('dialog.terrace-mill').inner_text()
        page.locator('dialog.terrace-mill p').last.scroll_into_view_if_needed()
        snap(name)
        tap('back');tap('back')
        page.keyboard.press('F1')
        page.locator('[data-guide-sec=farming]').click()
        page.locator('.g-card').filter(has_text='Springwater Mill' if lang=='en' else '溪涧水磨坊').last.scroll_into_view_if_needed()
        snap('guide-'+name)
        page.locator('.guide-modal [data-act=close]').last.click()
        assert ev('d.progress')==fixed
    ev('door()')
    page.keyboard.press('f');tap('gate');ev('advance(50)')
    assert ev("d.running&&d.progress>0")
    # Advance the batch clock; leave the production inventory and collect handler intact.
    ev('d.slot.wheel.at-=245000;advance(12)')
    tap('collect')
    assert ev("!d.slot&&life.bag['art-flour']===2")
    print('collected',ev("life.bag['art-flour']"),'errors',errors)
    assert not errors
    browser.close()
