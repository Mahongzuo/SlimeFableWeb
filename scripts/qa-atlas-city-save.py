"""Exercise saved final checkpoints, flight, cross-city travel, repeat rewards and reload."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

cities = ['hangzhou', 'chongqing']
output = Path('qa/evidence/china-city-play/save.json')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    page = browser.new_page()
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        const key='slimefable.web.save.v1';
        if (!localStorage.getItem(key)) {
          const cities=Object.fromEntries(['hangzhou','chongqing'].map(city=>[
            'world-slices/vol03/'+city, {step:4,elapsed:42,completions:1,best:120}
          ]));
          localStorage.setItem(key, JSON.stringify({v:1,quality:'medium',worldAtlas:{cities}}));
        }""")
    page.goto('http://127.0.0.1:5180/?city=hangzhou', wait_until='domcontentloaded')
    def ready(city):
        page.wait_for_function("""slug=>window.__game?.atlas?.local?.city &&
            !__game.atlas.loading && __game.atlas.region.id.endsWith('/'+slug)""", arg=city, timeout=200000)
        page.evaluate("Object.assign(window,{a:__game.atlas,c:__game.atlas.local.city})")
    def use():
        page.wait_for_function("a.local.spot?.id==='city-activity'")
        page.keyboard.press('f')
        page.wait_for_timeout(350)
    def visit(city):
        page.evaluate("slug=>{a.visitCity(slug)}", city)
        ready(city)
    rows = []
    for i, city in enumerate(cities):
        ready(city)
        assert page.evaluate('c.state.step===4 && !c.playing && c.state.completions===1')
        use()
        assert page.evaluate('c.playing && c.state.step===4')
        page.keyboard.press('F2')
        page.get_by_role('menuitem', name='飞行', exact=True).click()
        assert page.evaluate('a.flying && !c.playing && c.state.step===4')
        page.evaluate('a.move(c.path[4])')
        page.keyboard.press('f')
        assert page.evaluate('c.state.completions===1')
        other = cities[1-i]
        visit(other)
        visit(city)
        assert page.evaluate('!c.playing && c.state.step===4')
        use()
        cash = page.evaluate('a.save.data.life.coins')
        # The wall-top checkpoint in Chongqing is several metres from the door.
        page.evaluate('a.move(c.path[4])')
        use()
        score = page.evaluate('c.state')
        assert score['completions']==2 and score['step']==0 and 42<=score['best']<120, score
        assert page.evaluate('a.save.data.life.coins')==cash
        page.goto('http://127.0.0.1:5180/?city='+city, wait_until='domcontentloaded')
        ready(city)
        assert page.evaluate('c.state')==score
        rows.append(dict(city=city, flightSuspended=True, crossCityResumed=True, replayShells=0, saved=score))
        if i==0: visit(other)
    output.write_text(json.dumps(rows, indent=2), encoding='utf8')
    print(rows)
    browser.close()
