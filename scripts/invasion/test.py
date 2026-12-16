"""Production QA. Travel and damage shortcuts are explicit, input uses a separate headless context."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,os
failed=[]
live=os.getenv('INVASION_LIVE')=='1'
trial=os.getenv('INVASION_TRIAL')=='1'
out=Path('qa/evidence/invasion')
dodge=os.getenv('INVASION_DODGE')=='1'
if dodge:
    out=out/'difficulty'
    out.mkdir(exist_ok=True)
base=os.getenv('INVASION_URL','http://127.0.0.1:5180/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
 for place in sys.argv[1:]:
    ctx=browser.new_context(viewport={'width':1120,'height':720},has_touch=True,**({'record_video_dir':'.cache/invasion-video','record_video_size':{'width':1120,'height':720}} if live else {}))
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',meta:{createdAt:1777777777700},life:{coins:0}}))""")
    if dodge:ctx.add_init_script("addEventListener('pointerdown',()=>window.armBeat?.(),true)")
    if place=='io':ctx.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
    p=ctx.new_page();p.set_default_timeout(105000)
    errors=[]
    p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',str(e.stack)[:930],flush=True) if len(errors)<4 else None))
    p.on('console',lambda m:print('console',m.text[:470],flush=True) if 'Shader Error' in m.text else None)
    e=p.evaluate
    wait=p.wait_for_function
    def shot(n):p.screenshot(path=out/(place+'-'+n+'.jpg'),quality=94)
    try:
        p.goto(base+('?city=jinan' if place=='jinan' else '?date=0925'),wait_until='domcontentloaded')
        wait('window.__game?.wild&&__game.state==="play"&&__slime.ready')
        if p.locator('dialog[open] [data-action=close]').count():p.locator('dialog[open] [data-action=close]').first.evaluate('b=>b.click()')
        e("""()=>{Object.assign(window,{g:__game,s:__slime,a:__app,w:__game.wild,v:__game.stars});g.app.director.setTime(810);g.app.director.mode='clear'}""")
        if place=='io':
            e("""async()=>{await v.pad.ready;v.open();v.atlasUI.open('io');const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
            print('landing',e("[v.phase,!!v.field,v.field?.wildSite]"),flush=True)
            wait("v.phase==='walk'&&v.field?.wildSite",timeout=14000)
            print('io',e("v.field.wildSite"),flush=True)
            e("""()=>{const q=v.field.wildSite.n,n=v.walker.n.clone().fromArray(q);v.walker.reset(n);v.field.fight.anchor();v.walker.reset(v.field.fight.normal(0,3.8));v.zoom=4;v.pitch=.18;v.yaw=0}""")
        wait('w.place==="'+place+'"&&w.arena&&(w.place==="io"||w.arena.center.some(x=>x!==0))')
        if place!='io':
            print('before',e('[w.arena.center,s.position]'),flush=True)
            e("""()=>{const [x,y,z]=w.arena.center;if(g.atlas.active)g.atlas.stream([x,y,z]);
              const point=w.clearSpot(s,x,z,y)??[x,y,z];w.check=0;
              const [X,Y,Z]=point,near=[X,s.world.support(X,Z+4,Y+1,true)??Y,Z+4];
              if(g.atlas.active)g.atlas.move(near);else s.teleport(near);s.yaw=0;s.pitch=.21;s.arm=6}""")
        wait('w.pack&&w.pack.units.every(u=>u.actor.model)&&w.canAct')
        print(place,e('[w.distance,w.arena.center,w.arena.slime.position,w.pack.units.map(u=>u.p),w.hud.outerHTML]'),flush=True)
        p.wait_for_timeout(650);shot('field')
        if live:
            from live import fight
            fight(p,out)
            continue
        if os.getenv('INVASION_FPS')=='1':
            from frame import measure
            measure(p,out)
            ctx.close()
            continue
        if place=='io':p.locator('[data-wild=go]').tap()
        else:p.keyboard.press('f')
        p.wait_for_timeout(500)
        print('start',e('[w.phase,w.arena.slime.combat.targets.length]'),flush=True)
        wait("w.phase==='scouts'",timeout=3000)
        p.locator('[data-wild=help]').tap();wait('w.dialog.open',timeout=5000)
        p.locator('#wild-guide button').tap()
        p.wait_for_timeout(300)
        p.keyboard.press('F1');wait("w.dialog.open",timeout=3000)
        p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(270)
        e("w.dialog.scrollTop=w.dialog.scrollHeight");shot('help')
        p.locator('#wild-guide button').tap();p.set_viewport_size({'width':1120,'height':720})
        if trial and place=='home':
            from trial import exercise
            exercise(p,out)
        e("""()=>{window.winWave=()=>w.pack.units.filter(u=>(!u.major||w.phase==='boss')&&w.arena.slime.combat.targets.includes(u.t)).forEach(u=>w.arena.slime.combat.applyHitToTarget(u.t,10000,1,w.arena.slime.elapsed,()=>{}));winWave()}""")
        wait("w.phase==='boss'",timeout=6500)
        if dodge:
            from perfect import check
            check(p,place,shot)
        p.wait_for_timeout(1200);shot('boss')
        e("winWave()");wait("w.phase==='tame'",timeout=6000);p.wait_for_timeout(600);shot('tame')
        p.locator('[data-wild=go]').tap();wait("w.phase==='watch'",timeout=3000)
        print('book',e("w.book"),flush=True)
        if place=='home':
            p.keyboard.press('b');p.locator('[data-dextab=wild]').first.click(timeout=5000);p.wait_for_timeout(1100);shot('book')
            selector=p.locator('.wild-journal [data-group]')
            for family,count in [('visitors',16),('reptile',4),('monster',4),('person',4),('mammal',4),('pets',1)]:
                selector.select_option(family)
                wait("n=>document.querySelector('.wild-journal select').options.length===n",arg=count)
                if family=='person':
                    wait("document.querySelector('.wild-journal select:last-of-type').options.length>=16")
                    p.wait_for_timeout(470)
                    shot('visitors')
            p.locator('.wild-journal [data-level]').click()
            p.locator('.wild-journal [data-choose]').click()
            assert e("!w.pet")
            p.keyboard.press('Escape');p.wait_for_timeout(350);p.keyboard.press('y')
            wait("w.pet?.actor.model",timeout=8000);p.wait_for_timeout(1250);shot('pet')
            if trial:
                from trial import assist
                assist(p,out)
            p.keyboard.press('y');assert e('!w.pet')
        assert not errors,errors[:2]
        print('PASS',place,flush=True)
    except Exception as ex:
        failed.append(place);print(place,str(ex)[:600],flush=True)
        print(e("window.__game&&[__game.state,__game.wild?.place,__game.wild?.phase,__game.wild?.distance,__game.wild?.arena?.center,__game.wild?.arena?.slime.position,__game.stars.phase,__game.atlas?.region?.id,__game.wild?.hud?.outerHTML]"),flush=True)
        shot('error')
    ctx.close()
 browser.close()
if failed:raise SystemExit('Failed: '+','.join(failed))
