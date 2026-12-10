"""Check map entry, touch help, scrolling and keyboard dismissal in both languages."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import sys

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    for lang in ["zh", "en"]:
        p = b.new_page(has_touch=True, viewport=dict(width=1280, height=800))
        p.add_init_script(
            "Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"
            + lang
            + "');localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"
        )
        p.goto(sys.argv[1], wait_until="domcontentloaded")
        p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
        later = p.get_by_text("Not yet" if lang == "en" else "暂时不养", exact=True)
        if later.is_visible():
            later.tap()
        p.evaluate("__game.historyMap.show()")
        p.locator("[data-region=world-atlas]").tap(timeout=12000)
        d = p.locator("dialog.wa-book")
        for w, h in [(390, 844), (844, 390)]:
            p.set_viewport_size(dict(width=w, height=h))
            d.get_by_role("button", name="F1 Help" if lang == "en" else "F1 帮助").tap()
            assert d.locator("h2").inner_text() == (
                "Cloud disc travel guide" if lang == "en" else "云海圆盘旅行指南"
            )
            d.locator("main p").last.scroll_into_view_if_needed()
            assert d.evaluate("d=>d.scrollWidth<=d.clientWidth+2")
            p.screenshot(path=out / f"help-{lang}-{w}.png")
            d.get_by_role("button", name="Back" if lang == "en" else "返回", exact=True).tap()
            p.keyboard.press("F1")
            assert p.evaluate("__game.atlas.book.help")
            p.keyboard.press("F1")
            assert not p.evaluate("__game.atlas.book.help")
            print(lang, w, h, "OK", flush=True)
        p.keyboard.press("Escape")
        assert not d.is_visible()
        p.close()
    b.close()
