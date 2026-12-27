"""Play only in an isolated, headless browser. No real profile or system input."""
import sys, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
base=os.environ.get('ADVENTURE_URL','http://127.0.0.1:5180/')
out=Path(__file__).resolve().parents[1]/'qa/evidence/journey-feedback'
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1] if len(sys.argv)>1 else 'arrival'
touch='touch' in mode
def shot(name):
    page.wait_for_timeout(350)
    page.screenshot(path=out/(mode+'-'+name+'.jpg'),quality=88)
def click(selector):
    button=page.locator(selector+':visible').first
    if touch:button.tap()
    else:button.click()
def log(value):
    print(value,flush=True)
def load():
    page.goto(base,wait_until='domcontentloaded')
    wait("window.__game?.state==='play'&&window.__slime?.ready",timeout=200000)
    log(ev("""()=>{window.g=__game;window.s=__slime;window.d=g.journey;window.a=d.intro;
        window.go=pos=>{const [x,y,z]=pos;s.teleport([x,y+.16,z])};
        return [document.querySelector('script[type=module]').src,document.documentElement.lang,d.j.levels]}"""))
def start():
    load()
    click('[data-action=close]' if touch else '[data-action=claim]')
    wait("!g.companions.visible&&!a.coach.root.hidden")
    shot('start')
    if touch:
        # Use existing recorded lesson events to isolate the deferred-pet branch and layout.
        ev("()=>{for(let id of ['move','look','jump','switch','spell'])a.action(id)}")
        wait("a.coach.root.querySelector('[data-route=yard]')")
        assert not ev("d.offer")
        shot('deferred')
        click('[data-route=sow]');wait("a.current.id==='sow'")
        click('[data-ad=skip]');wait("a.current?.id!=='sow'")
        ev("a.open('later')");wait("document.querySelector('[data-lesson=sow]')")
        shot('later')
        return
    wait("s.latest?.count>100")
    ev("""()=>{window.extent=()=>{let min=Infinity,max=-Infinity;const v=s.renderer.geometry.attributes.position.array;
        for(let i=1;i<s.renderer.geometry.drawRange.count*3;i+=3){min=Math.min(min,v[i]);max=Math.max(max,v[i])}
        return max-min};window.rest=extent()}""")
    page.keyboard.down('w');wait("d.j.marks.includes('learn/move')");page.keyboard.up('w')
    if not ev("d.j.marks.includes('learn/look')"):
        page.mouse.move(160,290);page.mouse.down(button='middle');page.mouse.move(328,292,steps=6);page.mouse.up(button='middle')
    wait("a.step?.[0]==='jump'");page.keyboard.press('Space')
    wait("a.step?.[0]==='switch'")
    wait("s.latest?.count>100&&Math.abs(extent()-rest)>.005")
    log(['fluid height',ev('[s.latest.count,rest,extent()]')])
    page.keyboard.press('2')
    wait("a.step?.[0]==='spell'");page.keyboard.press('e')
    wait("a.coach.root.querySelector('[data-route=yard]')")
    log(ev("[a.coach.root.innerText,g.focus?.spot?.id,d.pinId,d.offer,d.j.choices['learn/gains']]"))
    wait("a.coach.root.querySelector('[data-ad=visit]')")
    shot('offer')
    click('[data-ad=pass]');wait("!a.coach.root.querySelector('[data-ad=visit]')")
    page.keyboard.press('b');wait("g.life.dexOpen")
    page.get_by_text('恢复建设邀请',exact=True).click()
    page.keyboard.press('b');wait("!g.life.dexOpen")
    click('[data-ad=visit]');wait("d.pinId==='site-park'")
    log(ev("[d.current,d.markers().find(m=>m.id==='site-park')]"))
    shot('track')
    # Movement to the chosen sign is assisted, interaction and construction are real.
    ev("go(d.markers().find(m=>m.id==='site-park').position)")
    wait("g.focus?.spot?.id==='site-park'")
    page.keyboard.press('f');wait("document.querySelector('[data-build=park]')")
    shot('build')
    before=ev("d.s.life.home.xp")
    click('[data-build=park]')
    wait("d.j.levels.park===1&&!g.life.dexOpen")
    assert ev("d.s.life.home.xp")-before==60
    shot('created')
    log(ev("[d.s.life.home.level,d.feedback.summary,d.j.choices['learn/gains'],g.ui.root.querySelector('.toast').innerText]"))
    wait("a.coach.root.querySelector('[data-ad=visit]')&&!a.coach.root.hidden")
    shot('activity')
    click('[data-ad=visit]');wait("d.hunting")
    shot('hunt')
    for i in range(3):
        ev("go(d.spots().find(m=>m.id==='treasure').position)")
        wait("g.focus?.spot?.id==='treasure'")
        page.keyboard.press('f')
        wait("d.cache==="+str(i+1) if i<2 else "!d.hunting")
    shot('found')
    page.keyboard.press('b');wait("g.life.dexOpen")
    shot('recap')
    click('[data-guide-toggle]');page.keyboard.press('b')
    wait("a.hidden&&!g.life.dexOpen")
    load();wait("d.j.levels.park===1&&a.hidden&&a.coach.root.hidden")
    assert ev("d.s.life.home.xp")-before==60
    shot('restored')
def helpcheck():
    wait("document.querySelector('.gate-help-launch')")
    for index,(w,h) in enumerate([(1180,720),(390,844)]):
        page.set_viewport_size({'width':w,'height':h})
        if index:click('.gate-help-launch')
        else:page.keyboard.press('F1')
        wait("document.querySelector('#gate-help').open")
        click('#gate-help .gh-steps summary')
        ev("()=>{const e=document.querySelector('#gate-help .gh-scroll');e.scrollTop=e.scrollHeight}")
        assert ev("document.querySelectorAll('#gate-help li').length>0")
        shot('help-'+str(w))
        if index:page.keyboard.press('F1')
        else:click('#gate-help .gh-back')
        wait("!document.querySelector('#gate-help').open")
def board():
    page.add_init_script("""if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',life:{home:{ranch:{starter:'later'}}},journey:{marks:['learn/v1'],choices:{},steps:0,levels:{}}}))""")
    for kind in ('daily','practice','again'):
        practice=kind=='practice'
        page.set_viewport_size({'width':1180,'height':720})
        page.goto(base+'level.html?id=1123-match'+('&practice=journey01' if practice else ''),wait_until='domcontentloaded')
        wait('window.__slime?.ready',timeout=120000)
        wait("window.__level?.phase==='play'")
        for move in range(55):
            if page.locator('[data-match-keep]:visible').count():break
            pair=ev("()=>__level.hint()")
            assert pair,(kind,move,ev('__level.phase'))
            for i in pair:click('[data-cell="'+str(i)+'"]')
            wait("['play','finale','lost'].includes(__level.phase)")
        click('[data-match-keep]')
        wait("document.querySelector('.mode-keepsake .journey-stamp')")
        receipt=ev("JSON.parse(sessionStorage.getItem('slimefable.outing.v1'))")
        log([kind,move,receipt])
        assert receipt['practice']==practice and receipt['won'] and receipt['first']==(kind=='daily')
        assert receipt['paid']==(8 if kind=='daily' else 0) and bool(receipt.get('souvenir'))==(kind=='daily')
        shot(kind)
        if kind=='daily':
            helpcheck()
            assert ev("document.querySelector('.mode-keepsake').open")
            page.set_viewport_size({'width':1180,'height':720})
        click('[data-mode-home]')
        wait("window.__game?.state==='play'&&window.__slime?.ready",timeout=180000)
        summary=ev('__game.journey.feedback.summary')
        log([summary,ev('[__game.journey.s.completed,__game.journey.s.life.coins]')])
        assert summary and ('+8' in summary)==(kind=='daily')
        assert ev("__game.journey.s.life.coins===8&&!sessionStorage.getItem('slimefable.outing.v1')")
        shot(kind+'-returned')
    page.reload(wait_until='domcontentloaded')
    wait("window.__game?.state==='play'&&window.__slime?.ready",timeout=180000)
    assert not ev('__game.journey.feedback.summary')
def plate():
    for key in ('0104-defense','0109-match'):
        page.goto(base+'level.html?id='+key,wait_until='domcontentloaded')
        wait("window.__slime?.ready&&window.__level",timeout=120000)
        if key.endswith('defense'):
            click('.jd-panel[data-phase=setup] [data-arrange]')
            click('.jd-panel[data-phase=setup] [data-action]:enabled')
            wait("__level.game.phase==='wave'")
            page.keyboard.press('F1')
            wait("document.querySelector('#gate-help').open")
            before=ev('[__level.time,__level.game.released]')
            shot('paused')
            assert before==ev('[__level.time,__level.game.released]')
            page.keyboard.press('Escape')
            page.wait_for_function('n=>__level.time>n+.1',arg=before[0])
            log(['defense resumed',before])
            continue
        wait("__level.phase==='play'")
        for turn in range(30):
            if page.locator('.season-plate[open]').count():break
            pair=ev('__level.hint()')
            assert pair
            for i in pair:click('[data-cell="'+str(i)+'"]')
            wait("document.querySelector('.season-plate[open]')||__level.phase==='play'")
        wait("document.querySelector('.season-plate[open]')")
        shot('ending')
        before=ev('[__level.board.stage,__level.board.moves]')
        helpcheck()
        assert ev("document.querySelector('.season-plate[open]')!==null")
        assert before==ev('[__level.board.stage,__level.board.moves]')
        shot('resumed')
        log(['ending restored',before])
def festival():
    # A returning player with three structures and an old crop record, no new feedback keys.
    page.add_init_script("""if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',life:{dex:{'crop-tomato':1},records:{'palace/nocturne':3},home:{ranch:{starter:'later'}}},journey:{marks:['learn/v1'],choices:{},steps:5,levels:{market:1,park:1,porch:1}}}))""")
    load()
    assert not ev("d.j.choices['learn/gains']")
    log(ev("[d.out.market,d.out.fair,d.activity('fair')]"))
    assert ev("d.out.fair.length===3&&d.out.market.length===1")
    ev("d.findSite('fair')")
    ev("go(d.markers().find(m=>m.id==='site-fair').position)")
    wait("g.focus?.spot?.id==='site-fair'");page.keyboard.press('f')
    click('[data-build=fair]')
    wait("d.j.levels.fair===1")
    assert ev("d.activity('fair')==='庆典彩排'")
    # Restore the remaining two venues, then use the actual programme selector and start control.
    ev("""()=>{d.j.levels.music=1;d.j.levels.sky=1;d.commit();d.open('fair')}""")
    wait("document.querySelector('[data-play=fair]')")
    page.get_by_text('舞会',exact=True).click()
    assert ev("d.activity('fair')==='庆典开幕'")
    shot('programme')
    click('[data-play=fair]')
    wait("d.world.performing==='fair'&&d.j.marks.includes('order/fair')")
    assert ev("d.s.life.coins===20&&d.world.liveDisplay.includes('番茄')")
    shot('live')
    log(ev("[d.world.schedule,d.s.life.coins,d.j.choices.program]"))
    ev("d.perform('fair')")
    assert ev('d.s.life.coins===20')
    load()
    assert ev("d.s.life.coins===20&&d.j.choices.program.value==='dance'&&d.j.levels.fair===1")
    shot('saved')
def fishing():
    load()
    click('[data-action=close]')
    wait('!g.companions.visible')
    ev("""async()=>{
        a.start('fish');
        window.f=g.oceanAdventure.angling;
        window.pier=g.zones.interactables.find(v=>v.id==='fish-harbor-pier');
        go(pier.position);
    }""")
    wait("g.focus?.spot?.id==='fish-harbor-pier'")
    page.keyboard.press('f')
    wait('f.active')
    for modeId in (0,1):
        if modeId:click('[data-act=mode]')
        assert ev("(d.s.life.records['angling-mode']??0)")==modeId
        shot(str(modeId)+'-aim')
        page.keyboard.press('f')
        wait('!!f.session')
        wait("f.session.phase==='wait'",timeout=40000)
        # Trigger the actual hook at the first bite, even on a slow software renderer.
        ev("""()=>{const hook=()=>{if(!f.session)return;if(f.session.phase==='bite'){f.action();return}
          if(['cast','wait'].includes(f.session.phase))requestAnimationFrame(hook)};hook()}""")
        wait("f.session?.phase==='reel'",timeout=90000)
        wait("a.coach.root.innerText.includes(" + ("'下落'" if not modeId else "'张力'") + ")")
        log([modeId,ev("[f.session.phase,a.coach.root.innerText]")])
        shot(str(modeId)+'-reel')
        # Simulate the escape to isolate retry UI without waiting for an unlucky catch.
        ev("()=>{f.session.phase='escaped'}")
        wait("a.coach.root.innerText.includes('重新抛竿')")
        shot(str(modeId)+'-retry')
        page.keyboard.press('f')
        wait('!f.session')
    page.keyboard.press('Escape')
    wait('!f.active')
def level():
    for route in ['0101-1864','0107-defense','0101-match','1226-skirmish','1226-rpg','1226-defense','1127-defense','0101-shot','0101-trial','1112-1980','1112-2014','1112-1954','1123-trial','0815-shot','0815-trial','1123-shot']:
        page.goto(base+'level.html?id='+route,wait_until='domcontentloaded')
        wait("document.querySelector('.gate-help-launch')",timeout=100000)
        page.wait_for_timeout(850)
        log([route,ev("document.querySelector('.journey-session')?.textContent")])
        helpcheck()
        (out/(mode+'-help-390.jpg')).replace(out/(mode+'-'+route+'-390.jpg'))
        (out/(mode+'-help-1180.jpg')).replace(out/(mode+'-'+route+'-1180.jpg'))
def kite():
    load()
    click('[data-action=close]')
    wait('!g.companions.visible')
    ev("""async()=>{
      await g.sportsPark.ready;
      window.app=g.app;app.renderer.setAnimationLoop(null);app.director.setTime(790);app.director.mode='clear';
      window.step=(n=1)=>{for(let i=0;i<n;i++)app.step(.035)};
      window.stall=g.zones.interactables.find(o=>o.id==='park-kite');
      window.ring=app.scene.getObjectByName('park-kite-goal-fx');
      window.place=(x,h,z)=>{s.teleport([x,h,z]);step()};
      go(stall.position);step(5);stall.act();step(34);
      window.life=d.s.life;
      window.guide=()=>{
        const w=app.ctx.U?.uMeadowWind?.value??.4;
        const {x,y,z}=ring.position,L=Math.max(0,1-Math.hypot(x-2.6-20,z+2-64)/15)*4.4;
        place(x-1.6-w*2.2,y-3.1-1.6*w-L,z+1.2+1.4*w)
      };
      window.credits=()=>[life.coins,life.home.xp,life.records['park-kite-alt']];
      window.fly=()=>{const x=ring.position.x;for(let i=0;i<180&&ring.position.x===x;i++)guide();return ring.position.x!==x};
    }""")
    before=ev('credits()');log(before)
    ev('()=>{for(let i=0;i<22;i++)guide()}')
    log(ev("[ring.position,ring.scale,s.position,credits()]"))
    assert ev('ring.scale.x>1&&ring.scale.x<1.22')
    ev("""()=>{app.ctx.onUpdate(()=>{const r=ring.position;app.camera.position.set(r.x-4,r.y+.5,r.z+7);app.camera.lookAt(r);app.camera.updateMatrixWorld()});step(2)}""")
    shot('progress')
    for i in range(4):
        assert ev('fly()')
        page.wait_for_timeout(240)
        ev('step(9)')
        result=ev("credits()");log([i+1,result,ev("document.querySelector('.toast').innerText")])
        assert result[:2]==[x+min(3,i+1)*8 for x in before[:2]]
        assert ('+8' in ev("document.querySelector('.toast').innerText"))==(i<3)
        if i in (0,3):shot('clear-'+str(i+1))
    assert ev("d.j.marks.includes('first/kite')")
    ev("()=>{go(stall.position);step(4);stall.act();step(45)}")
    assert ev("!ring.parent.visible&&!a.flyingKite")
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    page=browser.new_page(viewport={'width':390,'height':844} if touch else {'width':1360,'height':820},has_touch=touch,locale='en-US' if 'en' in mode else 'zh-CN')
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.set_default_timeout(32000)
    errors=[]
    page.on('pageerror',lambda err:(errors.append(str(err)),log(str(err)[:270])))
    ev=page.evaluate;wait=page.wait_for_function
    try:
        if mode.startswith('level'):level()
        elif mode=='kite':kite()
        elif mode=='board':board()
        elif mode.startswith('plate'):plate()
        elif mode=='fish':fishing()
        elif mode=='festival':festival()
        else:start()
        assert not errors,errors
        log('PASS '+mode)
    except Exception:
        shot('failure')
        log(ev("""()=>[document.body.innerText.slice(-520),window.a?.coach?.root?.innerText,window.g?.focus?.spot?.id,window.d?.offer]"""))
        raise
    finally:browser.close()
