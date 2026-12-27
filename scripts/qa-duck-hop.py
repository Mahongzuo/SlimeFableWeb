"""Willow Pier. One throwaway profile per route. Inputs belong only to headless Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, traceback
sys.stdout.reconfigure(encoding='utf8')
out=Path('qa/evidence/duck-hop')
out.mkdir(exist_ok=True,parents=True)
def run(p, mode):
    t=mode=='touch'
    ev=p.evaluate
    wait=p.wait_for_function
    key=p.keyboard.press
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.clock.set_fixed_time('2026-12-27T12:05:00+08:00')
    p.set_default_timeout(18000)
    p.goto('http://127.0.0.1:5180/'+('?lang=en' if t else ''),wait_until='commit')
    def load():
        wait("window.__slime?.ready&&window.__game?.state==='play'&&!document.querySelector('#sf-entry')",timeout=135000)
        print(mode,ev("""()=>{window.g=__game;window.s=g.slime;window.a=g.app;window.d=g.duckHop;window.l=g.save.data.life;
          window.go=(x,z=8.38)=>{s.teleport([x,s.world.support(x,z,1)+.03,z]);s.yaw=0;s.pitch=.38};
          a.director.setTime(800);a.director.mode='clear';a.director.update(a.director.weather.time+80);__homeCalib.setInstantExposure(true);
          window.snapshot=()=>[d?.phase,d?.result,d?.time,s.position,s.spread,s.latest?.count,d?.spot,d?.young,d?.assisted,d?.previous,d?.reunion,d?.stage?.hint?.innerText];
          return [document.querySelector('script[type=module]').src,l.home.ranch?.animals?.length]}"""))
    def snap(name):
        print(name,ev('snapshot()'))
        if mode=='quiet' or mode=='touch' and name in ('manual','quiet') or mode=='duck' and name=='catch':
            p.screenshot(path=out/('quiet-'+mode+'-'+name+'.jpg'),quality=91)
    def click(sel):
        b=p.locator(sel+':visible').first
        b.tap() if t else b.click()
    def approach(x=-10.24):
        ev("x=>go(x)",x)
        wait("""d.stage&&s.grounded&&d.phase==='waiting'&&d.present&&
             (d.young?d.ranch.pierFriend(d.visitor)?.model.group.children.length:d.stage.ducks[0].group.children.length)""",timeout=45000)
        # Keep the active preset in the isolated profile during each shot.
        ev("g.graphics.set(g.graphics.preset)")
    def lift(result):
        wait("d.phase==='waiting'&&s.grounded")
        if t:
            flat=p.locator('.island-flat:visible')
            flat.wait_for()
            rect=flat.bounding_box()
            cd=p.context.new_cdp_session(p)
            cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':rect['x']+rect['width']/2,'y':rect['y']+rect['height']/2}]})
        else:p.keyboard.down('c')
        wait("d.phase==='hold'&&d.time>.24")
        if mode=='solo' and result!='planks':
            direction='a' if result=='crown' else 'd'
            p.keyboard.down(direction)
            wait("s.position[0]<-10.70" if direction=='a' else "s.position[0]>-9.78")
            p.keyboard.up(direction)
            assert ev("d.phase==='hold'")
        if t:
            cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:p.keyboard.up('c')
        if result=='planks':
            snap('lift')
            if t:click('[data-voyage=help]')
            else:key('F1')
            wait("g.oceanAdventure.showingVoyageHelp")
            sheet=p.locator('.voyage-guide:visible')
            assert ('A little lift' if t else '借你跳一下') in sheet.inner_text(),sheet.inner_text()[:300]
            assert ('photo' if t else '合影') in sheet.locator('p').first.inner_text()
            stamp=ev('d.time')
            snap('manual')
            sheet.evaluate('e=>e.scrollTop=e.scrollHeight')
            p.wait_for_timeout(370)
            assert ev("d.phase==='hold'") and ev('d.time')==stamp
            if t:click('.voyage-guide button')
            else:key('F1')
            wait("!g.oceanAdventure.showingVoyageHelp&&d.phase==='hold'")
        if t:click('[data-hud-slot=jump]')
        else:key('Space')
        wait("d.phase==='land'&&d.time>.25")
        assert ev('d.result.landing')==result
        snap(result)
        if result=='planks':
            wait("d.phase==='land'&&d.time>1.45")
            assert ev('d.stage.ducks.slice(1).every(b=>b.group.visible)')
            snap('queue')
    try:
        load()
        wait("!!document.querySelector('[data-entry-adopt]')")
        if mode=='duck':
            click('[data-entry-adopt]');click('[data-action=select][value=ranch-duckling]');click('[data-action=claim]')
            wait("l.home.ranch.animals.length===1")
        else:click('[data-entry-later]')
        ev('g.journey.intro.hide()')
        if mode=='quiet':
            approach()
            p.keyboard.down('c')
            wait("d.phase==='hold'&&d.time>2.4")
            assert ev("d.stage.hint.hidden&&!d.stage.dots.visible")
            key('Space')
            wait("d.phase==='land'&&d.result.landing==='planks'&&d.time>2")
            assert ev('d.stage.hint.hidden')
            wait("d.phase==='waiting'&&d.time>2.5",timeout=45000)
            assert ev("s.keys.has('KeyC')&&d.completed===1&&d.stage.hint.hidden&&!d.stage.dots.visible")
            p.keyboard.up('c')
            wait('s.spread<.1')
            snap('idle')
            ev('go(1.5,17)');wait('!d.present')
            approach(-10.85)
            assert ev('d.stage.hint.hidden')
            p.keyboard.down('c')
            wait("d.phase==='hold'&&d.time>.3")
            p.keyboard.up('c')
            key('Space')
            wait("d.phase==='land'&&d.result.landing==='crown'&&d.time>2.2")
            assert ev('d.stage.hint.hidden&&!d.stage.dots.visible')
            snap('hat')
            key('F3')
            wait("document.body.classList.contains('ui-immersive')")
            wait("d.phase==='land'&&d.time>10",timeout=60000)
            assert ev("d.stage.hint.hidden&&d.stage.ducks[0].group.visible&&d.completed===1&&d.spot[1]>s.position[1]")
            snap('photo')
            key('F3')
            key('Space')
            wait("d.phase==='waiting'&&s.grounded&&d.time>1")
            assert ev("d.stage.hint.hidden&&d.completed===1")
            assert not errors,errors
            return
        approach()
        p.wait_for_timeout(1800)
        snap('before')
        click('.hud-buttons [data-act=guide]')
        wait("g.state==='guide'")
        click('[data-guide-sec=island-life]')
        wait("document.querySelector('.guide-modal')?.innerText.includes('"+('A little lift' if t else '借你跳一下')+"')")
        ev("()=>{const a=document.querySelector('.guide-modal');a.querySelectorAll('*').forEach(e=>{if(e.scrollHeight>e.clientHeight)e.scrollTop=e.scrollHeight})}")
        snap('guide')
        key('F1');wait("g.state==='play'")
        lift('planks')
        if t:
            wait("d.phase==='land'&&d.time>2.25")
            assert ev("d.stage.hint.hidden")
            snap('quiet')
        print('records',ev('Object.entries(l.records).filter(([k])=>k.startsWith("duck-hop"))'))
        if mode=='duck':
            assert ev("d.joined&&d.young&&d.saved")
            ev("go(1.5,17)");wait("!d.present")
            approach();wait("d.reunion>0&&d.reunion<3.4")
            snap('return')
            ev("""()=>{const a=l.home.ranch.animals[0];a.following=false;
                l.home.ranch.animals.push({...structuredClone(a),id:'qa-second',following:true});g.builder.ranch.sync()}""")
            wait("d.visitor==='qa-second'&&!d.previous&&d.young")
            print('PASS different companion')
            ev("()=>{const r=l.home.ranch;r.animals.pop();r.animals[0].following=true;g.builder.ranch.sync()}")
            wait("d.previous?.landing==='planks'")
            print('PASS original companion')
            ev("()=>{const a=l.home.ranch.animals[0];a.care.born-=8*86400000;g.save.write()}")
            p.reload(wait_until='commit');load();approach()
            wait("d.adultTime>3.3&&d.previous.landing==='planks'")
            snap('grown')
            ev("go(-9.65)")
            lift('pool')
            assert ev("d.assisted")
            # Look along the bank, clear of the willow leaves in the default view.
            key('F3')
            wait("document.body.classList.contains('ui-immersive')")
            wait("d.phase==='waiting'")
            ev("()=>{s.yaw=-.18;s.pitch=.22;s.arm=1.83}")
            p.keyboard.down('c')
            wait("d.phase==='hold'&&d.time>.33")
            p.keyboard.up('c')
            key('Space')
            wait("d.phase==='land'&&d.time>.8")
            assert ev('d.assisted')
            snap('catch')
            key('F3')
            ev("g.companions.open('pets')")
            wait("document.body.innerText.includes('柳岸的回忆')")
            snap('memory')
        if mode=='solo':
            for dest in ['crown','pool']:
                lead=ev("d.stage.ducks[0].group.name")
                if dest=='pool':
                    wait("d.phase==='land'&&d.time>3&&d.stage.hint.hidden")
                    ev("go(-10.24,9.7)")
                wait("d.phase==='waiting'")
                assert ev("d.stage.ducks[0].group.name")!=lead
                approach();lift(dest)
            assert ev("!l.home.ranch.animals.length&&l.records['duck-hop/queue']===1")
        assert not errors,errors
    except Exception:
        print(errors,ev("document.body.innerText.slice(-480)"))
        if ev("!!window.snapshot"):snap('failure')
        raise
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    failed=[]
    for m in sys.argv[1:] or ['quiet','solo','duck','touch']:
        p=b.new_page(viewport=dict(width=390,height=844) if m=='touch' else dict(width=1280,height=760),has_touch=m=='touch',locale='en-US' if m=='touch' else 'zh-CN')
        try:run(p,m);print('PASS',m)
        except Exception:traceback.print_exc(limit=3);failed.append(m)
        finally:p.close()
    b.close()
    assert not failed,failed
