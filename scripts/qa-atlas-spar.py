"""Regression for the Beijing gate, island visitors and planet map. Private headless save only."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError

out = Path("qa/evidence/atlas-spar")
out.mkdir(exist_ok=True, parents=True)
base = next((a for a in sys.argv if a.startswith('http')), 'http://127.0.0.1:5180')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = browser.new_page(viewport=dict(width=1240, height=740), has_touch=True)
    p.set_default_timeout(95000)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:1,quality:'medium',
        homeClockMinute:870,homeWeather:'clear',meta:{createdAt:1777777777700}}))""")
    errors=[]
    p.on("pageerror",lambda err:(print(err),errors.append(str(err))))
    p.on("console",lambda m:print(m.text[:300]) if '失败' in m.text else None)
    e=p.evaluate
    wait=p.wait_for_function
    def shot(name):
        p.screenshot(path=out/(name+'.jpg'),quality=90)
    def guide(mode):
        for w,h in [(844,390),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_timeout(400)
            p.locator('#game-ui .hud-buttons [data-act=guide]:visible').first.tap(timeout=9000)
            active='a.book.dialog.open && a.book.help' if mode=='atlas' else 'v.help'
            wait(active)
            root=p.locator('dialog.wa-book[open] main' if mode=='atlas' else '.guide-modal:visible').first
            assert '邀请对练' not in root.inner_text() and '对练场' not in root.inner_text()
            root.locator('p').last.scroll_into_view_if_needed()
            if mode=='atlas':
                p.locator('dialog.wa-book .wa-go').tap()
            else:
                p.locator('.guide-modal [data-act=close]:visible').first.tap()
            wait('!('+active+')')
            p.keyboard.press('F1')
            wait(active)
            p.keyboard.press('F1')
            wait('!('+active+')')
        p.set_viewport_size(dict(width=1240,height=740))
        print(mode,'help ok')
    star_only='--star' in sys.argv
    home_only='--home' in sys.argv
    p.goto(base.rstrip('/')+('/' if star_only or home_only else '/?city=beijing'), wait_until='domcontentloaded',timeout=120000)
    print(e("document.querySelector('script[src*=home-]').src"))
    wait("window.__game?.state==='play'&&__slime.ready",timeout=200000)
    e("""()=>{Object.assign(window,{g:__game,f:__game.forms,a:__game.atlas,s:__slime,v:__game.stars})}""")
    if not star_only and not home_only:
        wait("a.local?.shadows && !a.loading",timeout=200000)
        e("""()=>{window.q=a.terrain.sites[0];
          a.move([q.x+(q.land[0]-q.x)*.86,q.y+.3,q.z+(q.land[2]-q.z)*.86])}""")
        wait("s.grounded && Math.hypot(q.x-s.position[0],q.z-s.position[2])<3.9")
        p.wait_for_timeout(1100)
        print('Beijing',e('[s.position,a.local.spot?.id,[...f.locations],f.spots().length]'))
        assert e("!a.local.spot && !f.locations.size && !f.spots().length && !document.querySelector('#game-ui .prompt:not(.hidden)')")
        shot('beijing')
        p.keyboard.press('f')
        p.wait_for_timeout(900)
        assert e('!f.busy && !f.controls.panel && !f.locations.size')
        guide('atlas')
        assert e("a.region.id.endsWith('/beijing') && Math.hypot(q.x-s.position[0],q.z-s.position[2])<4")
        e('a.home()')
    later=p.get_by_text('暂时不养',exact=True)
    try:
        later.wait_for(state='visible',timeout=9000)
    except TimeoutError:
        pass
    if later.is_visible():
        later.click()
    if not star_only:
        wait("!a.active && f.locations.size===3 && f.available()")
        print('Island',e('[...f.locations]'))
        fold=p.locator('.ad-coach [data-ad=close]:visible').first
        if fold.is_visible():
            fold.tap()
        for fighter in ['phoebe','guardian','florolo']:
            e("""id=>{window.id=id;const [x,y,z]=f.locations.get(id);
              s.teleport([x,y+.1,z+1.25]);s.yaw=0;s.pitch=.16;s.arm=5;s.forward=[0,0,-1]}""",fighter)
            wait("g.focus?.spot?.id==='invite-'+id && f.npcs.get(id)?.actor?.root.visible && s.latest?.count>0")
            p.wait_for_timeout(400)
            if fighter=='phoebe':
                p.wait_for_timeout(3400)
                shot('island')
            p.keyboard.press('f')
            wait("f.controls.panel?.kind==='invite' && f.controls.panel.id===id")
            if fighter=='phoebe': shot('island-invite')
            p.keyboard.press('Escape')
            wait("!f.busy")
            print(fighter,'invitation ok')
    e("""async()=>{await v.pad.ready;v.open();v.atlasUI.open('io');
       const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
    wait("v.phase==='walk'&&v.field?.fight",timeout=120000)
    p.wait_for_timeout(1000)
    print('Io',e('v.field.sites.map(s=>s.id)'))
    assert e("v.field.sites.every(s=>s.id!=='arena'&&s.kind!=='对练') && !v.field.fight.forms.spots().length")
    shot('io')
    guide('star')
    assert e("v.phase==='walk' && v.field.g.p.id==='io'")
    assert not errors,errors
    print('PASS')
    browser.close()

