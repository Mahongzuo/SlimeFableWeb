"""Isolated production check. Supply 'en' for English portrait and touch runs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
sys.stdout.reconfigure(encoding="utf8")
en='en' in sys.argv
out=Path('qa/evidence/animal-discovery')
out.mkdir(parents=True,exist_ok=True)
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    p=browser.new_page(viewport=({'width':390,'height':844} if en else {'width':1240,'height':744}),has_touch=en,locale='en-US' if en else 'zh-CN')
    p.on('pageerror',lambda e:(errors.append(e.stack),print('ERROR',e.stack[:400])))
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p.clock.set_fixed_time('2026-12-27T12:00:00+08:00')
    p.set_default_timeout(9000)
    ev=p.evaluate
    key=p.keyboard.press
    def load():
        p.goto('http://127.0.0.1:5180/',wait_until='commit')
        p.wait_for_function("window.__slime?.ready&&window.__game?.state==='play'",timeout=145000)
        if p.locator('[data-entry-later]:visible').count():p.locator('[data-entry-later]:visible').first.click()
        print(ev("""async()=>{
          window.g=__game;window.a=g.app;window.s=g.slime;window.m=g.animalPlay;window.d=m.discovery;
          window.life=g.save.data.life;window.b=g.builder;
          g.graphics.set('high');await g.sportsPark.ready;
          if(!g.journey.intro.folded)g.journey.intro.fold();
          a.renderer.setAnimationLoop(null);
          window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
          window.timeAt=minute=>{a.director.setTime(minute);a.director.mode='clear';a.director.update(a.director.weather.time+90);__homeCalib.setInstantExposure(true);step(4)};
          window.go=(x,z,yaw=0,pitch=.25)=>{s.yaw=yaw;s.pitch=pitch;s.teleport([x,s.world.support(x,z,1)+.04,z]);step(9)};
          window.flags=id=>life.records['island-witness/'+id]||0;
          window.state=()=>[s.position,g.state,s.grounded,m.active,g.journey.intro.hidden,d.attention?.id,d.attention?.elapsed,d.nudge?.id,Object.entries(life.records).filter(([k])=>k.startsWith('island-witness')),m.cat?.phase,m.lights?.phase];
          timeAt(790);
          return [document.querySelector('script[type=module]').src,state()];
        }"""))
        p.wait_for_timeout(800)
    def step(n=2):ev('n=>step(n)',n)
    def wait(cond,limit=60):
        for _ in range(limit):
            if ev(cond):return
            step(4);p.wait_for_timeout(35)
        assert ev(cond),(cond,ev("state()"))
    def shot(name):
        p.wait_for_timeout(230)
        p.screenshot(path=out/(name+'.jpg'),quality=94)
        print(name,ev('state()'))
    def click(q):
        target=p.locator(q+':visible').first
        target.tap() if en else target.click()
    def journal():
        key('b');step(3)
        if not p.locator('[data-dextab=ecology]:visible').count():click('.dex-group[data-group="2"]>summary')
        click('[data-dextab=ecology]')
        assert p.locator('.natural-note').count()==4
        assert ('Animal encounters' if en else '动物奇遇') in p.locator('.natural-notes').inner_text()
        click('[data-ecology-row=story-lights]>summary')
        click('[data-ecology-row=story-lights] .natural-help>summary')
        p.locator('[data-ecology-row=story-lights]').scroll_into_view_if_needed()
        p.wait_for_timeout(450)
        shot('journal-en' if en else 'journal')
        click('.natural-note[open] .island-print>summary')
        assert p.locator('.natural-note[open] .island-print i').is_visible()
        p.locator('[data-ecology-search]').fill('Windmill Park' if en else '风车公园')
        assert p.locator('.natural-note:visible').count()==1
        p.locator('[data-ecology-search]').fill('')
        click('[data-dex-close]');step(3);assert ev("g.state==='play'&&!g.life.dexOpen")
    def quick():
        click('.hud-buttons [data-act=quick-menu]')
        click('[data-act=island-split]');step(4)
        wait("m.cat.phase==='nap'")
        assert ev("flags('cat')&8&&!d.scene?.root.visible&&!d.nudge.id")
        key('o');step(4)
        assert ev("!!document.querySelector('dialog.ks-studio[open]')&&!d.scene?.root.visible&&!d.nudge.id")
        key('Escape');step(3)
        if ev('s.inputLock'):key('Escape');step(3)
        assert ev("m.cat.phase==='nap'&&!s.inputLock")
        click('.hud-buttons [data-act=quick-menu]')
        click('[data-act=island-recall]');step(4)
        wait("m.cat.phase==='sit'&&!s.latest.shots.length",120)
    def guide():
        if en:click('.hud-buttons [data-act=guide]')
        else:key('F1')
        p.wait_for_function("g.state==='guide'")
        click('[data-guide-sec=island-life]')
        text=p.locator('.guide-modal').inner_text()
        assert ('Show controls' if en else '查看动作') in text,text[:200]
        ev("()=>document.querySelectorAll('.guide-modal *').forEach(e=>{if(e.scrollHeight>e.clientHeight)e.scrollTop=e.scrollHeight})")
        key('F1');step(3);assert ev("g.state==='play'")
    def skate():
        ev('timeAt(800);go(-6.5,97,Math.PI,.32)')
        key('3');step(6)
        print('caster',ev('[s.magicInputAvailable,s.element,s.pitch,s.yaw,s.position]'))
        ev('s.beginPrimary(60)');p.wait_for_timeout(580);step(25)
        print('water',ev('[s.primaryCharge,s.magic.channelDuration,Object.keys(s.world.definition.magicFloor?.ice??{}).length,state()]'))
        assert ev("!d.scene?.ice.visible")
        ev("""()=>{
          window.ripples=0;window.waving=false;
          a.ctx.onUpdate(()=>{
            const active=!!(m.ice?.join&&d.scene?.root.visible&&d.scene.points.mesh.visible);
            if(active&&!waving)ripples++;
            waving=active;
          });
        }""")
        for yaw,until in [(3.14159,'s.position[2]>108'),(-1.5708,'s.position[0]>-1.7'),(0,'s.position[2]<104.4'),(1.5708,'s.position[0]<-6.4||m.ice.skating')]:
            ev('v=>{s.yaw=v;step(12)}',yaw)
            p.keyboard.down('w')
            wait(until,58)
            p.keyboard.up('w');step(6)
            assert ev("Object.keys(s.world.definition.magicFloor?.ice??{}).length>3&&!d.scene?.ice.visible")
        ev('s.endPrimary(60);step(10)')
        print('ice loop',ev('[state(),ripples]'))
        assert ev("ripples===1 && m.ice.skating && (flags('ice')&48)===48 && !d.scene?.root.visible && !d.nudge.id")
        ev("()=>{for(let i=0;i<600;i++)m.update(.1,true,false)}")
        assert ev("m.ice.skating&&!d.scene?.root.visible&&!d.nudge.id")
    load()
    if 'skate' in sys.argv:
        skate()
        browser.close()
        assert not errors,errors
        sys.exit(0)
    if 'skip-journal' not in sys.argv:
        guide()
        journal()
    if en:
        ev('go(6,47)');quick()
    else:
        ev('go(6,47,Math.PI);step(38)')
        assert ev("!flags('cat')")
        key('F3');ev('go(6,47);step(40)')
        assert ev("!flags('cat')&&!d.scene?.root.visible")
        key('F3');wait("flags('cat')===1")
        step(36);shot('cat')
        assert ev("d.scene?.cats.visible")
        key('F3');step();assert ev("!d.scene.root.visible&&!d.nudge.id")
        key('F3');step(42)
        assert ev("!d.scene.root.visible")
        ev('go(-6.5,97,Math.PI)')
        wait("flags('ice')===1");step(24);shot('otter')
        key('3');step(8)
        ev('s.beginPrimary(75);s.endPrimary(75);step(15);s.beginPrimary(76);s.endPrimary(76);step(6)')
        print('ice attempts',ev('[state(),d.attention.attempts,s.combat.age,s.combat.active]'))
        wait("flags('ice')&2",14)
        shot('nudge')
        assert ev("document.querySelector('[data-island-nudge]')!==null")
        step(64);assert ev("!document.querySelector('[data-island-nudge]')")
        ev("s.beginPrimary(77);s.endPrimary(77);step(15);s.beginPrimary(78);s.endPrimary(78);step(6)")
        assert ev("!d.nudge.id&&!d.scene.root.visible")
        ev('go(2,56,Math.PI/2,.16);step(6)');shot('post')
        ev('timeAt(1260);go(0,59);step(5)')
        key('4');step(4);wait("flags('lights')===1");step(39);shot('light')
        p.keyboard.down('c');step(7);p.keyboard.up('c')
        p.keyboard.down('w');step(31);p.keyboard.up('w');step(5)
        wait("flags('lights')&32",22)
        key('Space');step(34)
        assert ev("m.lights.phase==='print'&&!!(flags('lights')&8)&&!d.nudge.id&&!d.scene.root.visible")
        ev("""()=>{
          timeAt(820);
          const spring={id:'qa-spring',itemId:'poi-hotspring',x:-4,z:60,y:b.host.ground(-4,60),scale:1,yaw:0};
          if(b.placementProblem(spring,[...(b.host.nativeFootprints??[]),...life.home.placed]))throw Error('invalid bath site');
          life.home.placed.push(spring);b.mountProp(spring);b.syncCollisionAndHabitats();go(-4,62.1)
        }""")
        key('3');step(5);key('f');step(5);wait("flags('bath')===1")
        step(25);assert ev('m.bath.ready&&!m.bath.cozy')
        ev("go(-4,60);step(5)")
        p.keyboard.down('c');step(17);p.keyboard.up('c');step(8)
        assert ev("m.bath.cozy&&!!(flags('bath')&8)&&!d.nudge.id&&!d.scene.root.visible")
        ev('go(6,47);step(50)')
        assert ev("!d.scene.root.visible&&flags('cat')===1")
        quick()
        print('reload',ev('state()'))
        load()
        ev('go(-6.5,97,Math.PI);step(48)')
        assert ev("flags('ice')===3&&!d.scene?.root.visible&&!d.nudge.id")
        ev("s.beginPrimary(79);s.endPrimary(79);step(15);s.beginPrimary(80);s.endPrimary(80);step(6)")
        assert ev("!d.nudge.id&&!document.querySelector('[data-island-nudge]')")
        ev('go(6,47);step(48)')
        assert ev("flags('cat')&8&&!d.scene?.root.visible")
    browser.close()
    assert not errors,errors
    print('PASS', 'en' if en else 'zh')

