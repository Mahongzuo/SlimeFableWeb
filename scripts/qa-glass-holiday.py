"""Reuse the two-island headless harness, isolated evidence and controls."""
from pathlib import Path
import sys
base=Path(__file__).resolve().parent
src=(base/'qa-glass-isles.py').read_text('utf8').replace("('glass-life' if", "('glass-holiday' if").replace("else 'glass-isles')","else 'glass-holiday')")
src=src.replace("str(root/'scripts/qa-glass-gardens.py')","str(root/'scripts/views-glass-holiday.py')")
src=src.replace('g.ui.setImmersive(true,false)','g.ui.setImmersive(false,false)')
src=src.replace("    if '--life' in sys.argv and '--quest' not in sys.argv:", """    if '--nature' in sys.argv:
        import runpy
        runpy.run_path(str(root/'scripts/nature-glass-holiday.py'),init_globals=dict(page=page,out=out,errors=errors))
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    if '--exercise' in sys.argv:
        import runpy
        runpy.run_path(str(root/'scripts/check-glass-holiday.py'),init_globals=dict(page=page,out=out,errors=errors))
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    if '--life' in sys.argv and '--quest' not in sys.argv:""")
src=src.replace("'Crystal Palace, Cliff House' if lang=='en' else '水晶宫、悬崖浴场'","('Garden visitors' if key=='crystal-palace' else 'Seaside holiday') if lang=='en' else ('花园来客' if key=='crystal-palace' else '海风假日')")
src=src.replace("                print(lang,key,'map warp, F1 and touch help'", """                p.keyboard.press('b')
                p.locator('[data-dextab=ecology]:visible').first.tap()
                note=p.locator('[data-holiday]')
                if not note.evaluate('e=>e.open'):note.locator('summary').first.tap()
                assert ('Island life journal' if lang=='en' else '两岛生活手记') in note.inner_text()
                note.locator('summary').first.scroll_into_view_if_needed()
                p.screenshot(path=out/(key+'-diary-'+lang+'.jpg'))
                note.locator('svg').last.scroll_into_view_if_needed()
                p.keyboard.press('b')
                p.wait_for_function('!__game.life.dexOpen')
                print(lang,key,'map warp, F1 and touch help'""")
exec(compile(src,str(base/'qa-glass-isles.py'),'exec'))

