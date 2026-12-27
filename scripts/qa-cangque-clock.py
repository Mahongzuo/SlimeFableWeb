"""Check the actual harbor clock menu and saved minute in isolated desktop and touch viewports."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'qa/evidence'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    for touch in (False,True):
        ctx=browser.new_context(locale='zh-CN',has_touch=touch,viewport={'width':390 if touch else 1040,'height':844 if touch else 624})
        ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        p=ctx.new_page()
        p.goto('http://127.0.0.1:5180/',wait_until='domcontentloaded')
        def menu():
            p.wait_for_function("window.__game?.state==='play' && __slime.ready && !document.querySelector('#sf-entry')",timeout=150000)
            decline=p.locator('[data-entry-later]')
            if decline.is_visible(): decline.click()
            if touch:
                p.locator('[data-act=quick-menu]').first.tap()
                p.locator('[data-act=sky]').tap()
            else:
                p.keyboard.press('8')
        menu()
        hours=p.get_by_role('combobox',name='小时',exact=True)
        mins=p.get_by_role('combobox',name='分钟',exact=True)
        assert hours.locator('option').count()==24 and mins.locator('option').count()==60
        hours.select_option('18')
        mins.select_option('57')
        if not touch:
            mins.focus()
            p.keyboard.press('ArrowDown')
            assert mins.input_value()=='58'
            # A number key on the focused select must not toggle the game menu.
            p.keyboard.press('8')
            assert p.evaluate("__game.state==='sky'")
        mins.select_option('57')
        assert p.evaluate("__app.director.minute===1137 && JSON.parse(localStorage.getItem('slimefable.web.save.v1')).homeClockMinute===1137")
        if touch:p.screenshot(path=out/'cangque-clock-dropdown.png')
        p.reload(wait_until='domcontentloaded')
        menu()
        assert [hours.input_value(),mins.input_value()]==['18','57']
        hours.select_option('0')
        mins.select_option('0')
        assert p.evaluate('__app.director.minute===0')
        p.get_by_role('button',name='恢复时间同步').click()
        assert p.evaluate("__app.director.minute===null && JSON.parse(localStorage.getItem('slimefable.web.save.v1')).homeClockMinute===null")
        p.get_by_role('button',name='继续游玩').click()
        assert p.evaluate("__game.state==='play'")
        print('touch' if touch else 'desktop','PASS')
        ctx.close()
    browser.close()
