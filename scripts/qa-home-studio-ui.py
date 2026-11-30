"""Check the in-game build dock in three viewports using independent, pointer-lock-free Chrome."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5180')
args = parser.parse_args()
out = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'
out.mkdir(exist_ok=True, parents=True)
sizes = [(1180,760,'desktop'),(390,844,'portrait'),(844,390,'landscape')]

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    for width,height,name in sizes:
        context = browser.new_context(viewport={'width':width,'height':height}, has_touch=name!='desktop')
        page = context.new_page()
        page.route_web_socket('**/*', lambda ws: None)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'low'}));""")
        page.goto(args.base, wait_until='domcontentloaded',timeout=120000)
        page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=180000)
        later=page.get_by_text('暂时不养',exact=True)
        later.wait_for(timeout=25000)
        later.click()
        print(name,'entered home',flush=True)
        if name=='desktop':
            page.keyboard.press('v')
        else:
            page.locator('[data-act="quick-menu"]').tap()
            page.locator('[data-act="build"]').tap()
        dock=page.locator('#build-ui .studio-dock')
        try:
            dock.wait_for(timeout=20000)
        except Exception:
            print('Missing dock',page.evaluate('[__game.state,__game.builder.active,__game.companions.visible]'),errors,flush=True);raise
        def tap(selector):
            target=dock.locator(selector)
            if name=='desktop':
                target.click()
            else:
                target.tap()
        tap('[data-cat="expand"]')
        assert dock.get_by_text('已选 0 块').is_visible()
        assert dock.locator('.studio-map-scroll').evaluate('''map=>{
            const r=map.getBoundingClientRect();
            return [...map.querySelectorAll('.studio-map-port,.studio-map-player')].every(el=>{
                const a=el.getBoundingClientRect();
                return a.left>=r.left && a.right<=r.right && a.top>=r.top && a.bottom<=r.bottom;
            });
        }''')
        tap('[data-map-zoom="in"]')
        tap('[data-map-zoom="out"]')
        tap('[data-slot="tile_-2_2"]')
        tap('[data-slot="tile_-2_3"]')
        assert '20 贝壳' in dock.locator('.studio-quote').inner_text(), dock.locator('.studio-order').inner_text()
        tap('[data-studio="creative"]')
        dock.locator('[data-studio-field="layout"]').select_option('canal')
        assert dock.locator('canvas[data-preview-layout="canal"]').is_visible()
        assert dock.locator('[data-act="confirm-expand"]').is_enabled()
        assert dock.locator('[data-act="confirm-expand"]').evaluate('''btn=>{
            const a=btn.getBoundingClientRect(),r=btn.closest('.build-dock').getBoundingClientRect();
            return a.bottom<=Math.min(r.bottom,innerHeight)+1;
        }'''),name
        page.screenshot(path=out/('home-studio-map-'+name+'.jpg'), quality=86)
        before=page.evaluate("__game.builder.studioState.pending.join(',')")
        if name=='portrait':
            tap('[data-studio="help"]')
        else:
            page.keyboard.press('F1')
        guide=page.locator('.guide-modal')
        guide.wait_for(timeout=15000)
        assert guide.locator('h4',has_text='在地图上选地').is_visible()
        guide.locator('h4',has_text='画一条能走、能游的路线').scroll_into_view_if_needed()
        page.keyboard.press('F1')
        assert dock.get_by_text('已选 2 块').is_visible()
        assert page.evaluate("__game.builder.studioState.pending.join(',')")==before
        dock.locator('[data-studio-field="layout"]').select_option('')
        tap('[data-act="confirm-expand"]')
        search=dock.locator('[data-library-search]')
        search.fill('雪松木屋')
        item=dock.locator('[data-item="cedar"]')
        assert item.is_visible()
        assert search.input_value()=='雪松木屋'
        tap('[data-item="cedar"]')
        tap('[data-cat="ground"]')
        tap('[data-brush-family="water"]')
        tap('[data-studio="brush"][data-value="brook"]')
        for field in ['brushWidth','level','bed']:
            assert dock.locator('[data-studio-field="'+field+'"]').is_visible()
        dock.locator('[data-studio-field="brushWidth"]').fill('2.5')
        dock.locator('[data-studio-field="brushWidth"]').press('Enter')
        assert page.evaluate('__game.builder.studioState.brushWidth')==2.5
        assert not errors, errors
        print(name, 'passed', flush=True)
        context.close()
    browser.close()

