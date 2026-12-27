"""Production smoke test in isolated desktop and touch contexts."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

sys.stdout.reconfigure(encoding='utf-8')
out = Path(__file__).resolve().parents[1] / 'qa/evidence'
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True,
        args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist', '--disable-pointer-lock'])
    for touch in (False, True):
        lang = 'en' if touch else 'zh'
        if len(sys.argv) > 1 and lang not in sys.argv[1:]:
            continue
        p = browser.new_page(timezone_id='America/Los_Angeles', has_touch=touch,
            locale='en-US' if touch else 'zh-CN',
            viewport=dict(width=390, height=844) if touch else dict(width=1280, height=720))
        p.set_default_timeout(18000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 and r.request.resource_type in ('script', 'stylesheet') else None)
        p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
            const start=Date.now, base=start();
            window.testTime=Date.parse('2026-11-30T18:20:00Z');
            Date.now=()=>window.testTime+start()-base;""")
        def click(selector):
            item = p.locator(selector + ':visible').first
            item.tap() if touch else item.click()
        def menu(first):
            p.wait_for_function("window.__game?.state==='play' && window.__slime?.ready && !document.querySelector('#sf-entry')", timeout=125000)
            if first or p.locator('[data-entry-later]').is_visible():
                click('[data-entry-later]')
            if touch:
                click('[data-act=quick-menu]')
                click('[data-act=sky]')
            else:
                p.keyboard.press('8')
            p.wait_for_selector('[data-time-zone]')
        def check_day(date, hour, minute):
            p.wait_for_function("""([date,h,m])=>__app.director.sky.date===date &&
                __game.showing.today===date.slice(5).replace('-','') && __game.showing.shown.day===__game.showing.today &&
                __game.save.data.homeDaily.date==='2026-11-30' && document.querySelector('[data-clock=hour]').value===h &&
                document.querySelector('[data-clock=minute]').value===m""", arg=[date,str(hour),str(minute)])
            # Exercise actual payout paths in this disposable save, not just the date label.
            assert p.evaluate("""()=>{const save=__game.save, coins=save.data.life.coins;
                save.add('completed','1015-2003');
                return !save.collectShard('piece-1') && save.data.life.coins===coins &&
                    save.data.homeDaily.gates.includes(1) && save.data.homeDaily.shards.includes('piece-1')}""")
        zone = p.locator('[data-time-zone]')
        try:
            port = 5190 if touch else 5180
            p.goto(f'http://127.0.0.1:{port}/', wait_until='commit')
            menu(True)
            assert zone.input_value() == 'auto'
            assert ('US · Los Angeles' if touch else '美国 · 洛杉矶') in zone.locator('option:checked').inner_text()
            assert p.evaluate("""()=>{const save=__game.save;
                save.add('completed','1015-2003');
                return save.collectShard('piece-1')}""")
            check_day('2026-11-30', 10, 20)
            assert p.locator('[data-reward-reset]').inner_text() == '12-01 00:00'
            assert not p.evaluate('__app.director.sky.season===3')
            zone.select_option('Asia/Shanghai')
            check_day('2026-12-01', 2, 20)
            assert p.locator('[data-reward-reset]').inner_text() == '12-01 16:00'
            assert p.evaluate('__app.director.sky.season===3 && __app.director.sky.daylight===0')
            zone.select_option('Asia/Kathmandu')
            check_day('2026-12-01', 0, 5)
            zone.select_option('America/New_York')
            check_day('2026-11-30', 13, 20)
            assert p.locator('[data-reward-reset]').inner_text() == '12-01 03:00'
            p.wait_for_timeout(450)
            panel = p.locator('.sky-settings')
            assert panel.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            assert panel.evaluate("""el=>{const b=el.getBoundingClientRect();
                return b.left>=10 && b.right<=innerWidth-10 && Math.abs(b.left+b.right-innerWidth)<2}""")
            print(lang, zone.locator('option').count(), panel.inner_text()[:100], flush=True)
            if touch:
                assert panel.evaluate("el=>!/[一-鿿]/.test(el.textContent)")
            p.locator('#game-ui .toast.show').wait_for(state='hidden')
            p.wait_for_timeout(450)
            p.screenshot(path=out / f'player-time-zone-{lang}.png')
            p.locator('[data-clock=hour]').select_option('17')
            p.locator('[data-clock=minute]').select_option('57')
            zone.select_option('Asia/Kathmandu')
            check_day('2026-12-01', 17, 57)
            p.reload(wait_until='commit')
            menu(False)
            assert zone.input_value() == 'Asia/Kathmandu'
            check_day('2026-12-01', 17, 57)
            click('[data-act=sync-clock]')
            check_day('2026-12-01', 0, 5)
            p.evaluate('window.testTime+=60000')
            check_day('2026-12-01', 0, 6)
            zone.select_option('auto')
            check_day('2026-11-30', 10, 21)
            click('.sky-settings [data-act=resume]')
            if touch:
                click('.hud-buttons [data-act=guide]')
            else:
                p.keyboard.press('F1')
            click('[data-guide-sec=movement]')
            p.get_by_text('Resume time sync' if touch else '恢复时间同步', exact=False).first.scroll_into_view_if_needed()
            p.keyboard.press('F1')
            p.wait_for_function("__game.state==='play' && __game.showing.today==='1130'")
            p.evaluate("__game.showDay('0815')")
            p.evaluate("window.testTime=Date.parse('2026-12-01T08:00:01Z')")
            p.wait_for_function("__game.showing.today==='1201' && __game.showing.shown.day==='0815' && __game.save.data.homeDaily.date==='2026-12-01'")
            assert p.evaluate("""()=>{const save=__game.save, coins=save.data.life.coins;
                save.add('completed','1015-2003');save.add('completed','1015-2003');
                return save.collectShard('piece-1') && !save.collectShard('piece-1') && save.data.life.coins===coins+11}""")
            p.evaluate("__game.showDay(null)")
            assert p.evaluate("__game.showing.shown.day==='1201'")
            assert not errors, errors
            print('PASS', lang, p.evaluate("document.querySelector('script[type=module]').src"), flush=True)
        except Exception:
            print(errors, p.evaluate("""()=>[window.__game?.state,window.__game?.showing?.today,
              window.__app?.director.sky,document.body.innerText.slice(-500)]"""))
            raise
        finally:
            p.close()
    browser.close()
