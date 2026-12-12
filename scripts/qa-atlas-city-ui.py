"""Exercise the five public shelves and actual street actors, in a private headless profile."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/china-city-play')
out.mkdir(parents=True,exist_ok=True)
lang=sys.argv[1] if len(sys.argv)>1 else 'en'
en=lang=='en'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport=dict(width=1000,height=700),has_touch=True)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"+lang+"');localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))")
    page.goto('http://127.0.0.1:5180/',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=220000)
    later=page.get_by_text('Not yet' if en else '暂时不养',exact=True)
    if later.is_visible():later.click()
    page.evaluate("Object.assign(window,{g:__game,a:__game.atlas,s:__slime})")
    e=page.evaluate
    rows=[]
    def action(name):page.get_by_role('menuitem',name=name,exact=True).click()
    def land(n,i,home=True):
        if home:
            page.keyboard.press('m');page.locator('[data-region=world-atlas]').click(timeout=6000)
        else:
            page.keyboard.press('m');page.locator('dialog.wa-book .wa-tab').first.click()
        assert page.locator('.wa-card--vol img').evaluate_all("(xs)=>xs.map(x=>x.src.match(/(\\d)-disc/)[1])")==['3','5','1','2','4']
        page.locator('.wa-card--vol').nth([3,5,1,2,4].index(n)).click()
        page.locator('.wa-direct').nth(i).click()
        page.wait_for_function('([n,i])=>a.active && !a.loading && a.region.n===n && a.region.i===i',arg=[n,i],timeout=190000)
    for n in [3,5,1,2,4]:
        land(n,5 if n==3 else 0)
        assert not page.locator('.wa-hud-row:visible').count()
        for w,h in [(390,844),(844,390)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.locator('#game-ui .hud-buttons [data-act=guide]').tap()
            assert e('a.book.dialog.open && a.book.help')
            if n==3:assert e("a.book.dialog.textContent.includes(a.local.city.title())")
            if n==3:page.screenshot(path=out/('help-'+lang+'-'+str(w)+'.jpg'),quality=83)
            page.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
            assert e('a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2')
            page.locator('dialog.wa-book .wa-go').tap()
            page.keyboard.press('F1');assert e('a.book.dialog.open && a.book.help')
            page.keyboard.press('F1');assert not e('a.book.dialog.open')
        page.keyboard.press('b');assert e('g.life.dexOpen && !a.flying')
        page.keyboard.press('Escape');assert not e('g.life.dexOpen')
        page.keyboard.press('F2');action('Fly' if en else '飞行');assert e('a.flying')
        page.keyboard.press('F2');action('Land' if en else '落地');assert not e('a.flying')
        page.keyboard.press('F3');assert not page.locator('.wa-hud').is_visible()
        page.keyboard.press('F3')
        page.keyboard.press('Escape');assert e("g.state==='pause'")
        page.keyboard.press('Escape');assert e("g.state==='play'")
        page.keyboard.press('m');assert e('a.book.r.id===a.region.id')
        page.keyboard.press('Escape')
        before=e('s.position.slice()')
        for key in ['s','a','d','w']:
            page.keyboard.down(key);page.wait_for_timeout(450);page.keyboard.up(key)
            if e('p=>Math.hypot(p[0]-s.position[0],p[2]-s.position[2])>.06',before):break
        print('move',n,before,e('[s.position,s.mode,s.inputLock,g.state]'),flush=True)
        assert e('p=>Math.hypot(p[0]-s.position[0],p[2]-s.position[2])>.06',before)
        if n==3:
            for i in range(8):
                land(3,i,False)
                result=e("""()=>{const t=a.local.traffic;const counts={};const probes=[];
                  for(const entry of t.movers){const {mover:m,body}=entry;const type=body.name.split(':')[0]==='p'?'walker':body.name;
                    if(counts[type])continue;
                    const o={};if(m.type===2)m.pose(a.time,o);else m.path.at(m.s0+m.speed*a.time,o,m.lane);
                    if(o.hidden)continue;
                    const boxes=t.near(a.time,[o.x,o.y,o.z]), hit=boxes.find(b=>b.name===body.name && Math.abs((b.min[0]+b.max[0])/2-o.x)<2 && Math.abs((b.min[2]+b.max[2])/2-o.z)<2);
                    if(hit){counts[type]=1;probes.push([type,o.x,o.y,o.z])}
                  };for(const cell of t.parked.values())for(const box of cell){
                    if(!box.name.startsWith('p:') || counts.standing)continue;
                    const p=box.min.map((x,i)=>(x+box.max[i])/2);
                    if(t.near(a.time,p).includes(box)){counts.standing=1;probes.push(['standing',...p])}
                  }return {city:a.region.en,types:Object.keys(counts),probes}}""")
                assert result['types'],result
                rows.append(result);print(result['city'],result['types'],flush=True)
        page.keyboard.press('F2');action('Return to island' if en else '返回凝露岛')
        assert e("!a.active && !document.querySelector('[data-travel]')")
        print(lang,n,'HUD / return OK',flush=True)
        (out/('ui-'+lang+'.json')).write_text(json.dumps({'throughVolume':n,'streetSamples':rows},indent=2))
    browser.close()
