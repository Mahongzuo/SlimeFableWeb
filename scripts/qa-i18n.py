"""Switch language in isolated headless Chromium and confirm the save stays."""
import argparse
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'qa' / 'evidence' / 'i18n'
ap = argparse.ArgumentParser()
ap.add_argument('--base', default='http://127.0.0.1:5190')
args = ap.parse_args()
save = '{"v":1,"quality":"low","souvenirs":["0101-1864"],"life":{"coins":41,"records":{"old":8}}}'
init = """Element.prototype.requestPointerLock=()=>Promise.resolve();
localStorage.setItem('slimefable.web.save.v1', %s);
localStorage.removeItem('slimefable.locale.v1');""" % save

async def shot(page, name):
    out.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(out / name))

async def progress(page):
    return await page.evaluate("""() => {
      const raw = localStorage.getItem('slimefable.web.save.v1');
      const data = raw ? JSON.parse(raw) : {};
      return JSON.stringify({souvenirs: data.souvenirs ?? [], coins: data.life?.coins ?? null, completed: data.completed ?? []});
    }""")

async def dismiss_starter(page):
    later = page.get_by_role('button', name='暂时不养')
    try:
        await later.wait_for(timeout=90000)
        await later.click()
    except Exception:
        pass
    await page.locator('.hud [data-act="guide"]').wait_for()

async def run():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
        context = await browser.new_context(viewport={'width': 1280, 'height': 800})
        await context.add_init_script(init)
        page = await context.new_page()
        page.set_default_timeout(90000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        await page.goto(args.base + '/')
        await dismiss_starter(page)
        before = await progress(page)

        await page.locator('.hud [data-act="quick-menu"]').click()
        await page.locator('.quick-menu [data-locale]').select_option('en')
        await page.wait_for_function("document.documentElement.lang==='en' && document.querySelector('.hud [data-act=guide]')?.textContent?.includes('Help')")
        await page.locator('.hud [data-act="guide"]').click()
        await page.wait_for_function("document.querySelector('.guide-modal h3')?.textContent?.includes('Help and how to play')")
        await shot(page, 'help-en-landscape.png')
        await page.locator('.guide-modal').get_by_role('button', name='Got it').click()

        await page.locator('.hud [data-act="quick-menu"]').click()
        await page.locator('.quick-menu [data-act="pause"]').click()
        await page.locator('.pause [data-locale]').select_option('zh-CN')
        await page.wait_for_function("document.documentElement.lang==='zh-CN' && document.querySelector('.pause h2')?.textContent?.includes('暂停一下')")
        after = await progress(page)
        assert before == after, (before, after)
        await page.locator('.pause [data-act="title"]').click()
        title_lang = page.locator('.title-foot [data-locale]')
        await title_lang.wait_for()
        await shot(page, 'title-zh-landscape.png')

        await page.set_viewport_size({'width': 390, 'height': 844})
        await title_lang.scroll_into_view_if_needed()
        box = await title_lang.bounding_box()
        assert box and box['width'] > 20 and 0 <= box['y'] <= 844, box
        await shot(page, 'title-zh-portrait.png')
        await title_lang.select_option('en')
        await page.wait_for_function("document.querySelector('[data-act=start]')?.textContent?.includes('Enter the harbor')")
        await shot(page, 'title-en-portrait.png')
        assert not errors, errors
        await browser.close()
    print('i18n qa ok', out)

asyncio.run(run())
