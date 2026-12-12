"""Check the archipelago and planet routes from the World atlas in a headless browser."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check_locale(browser, base, output, lang):
    english = lang == "en"
    page = browser.new_page(has_touch=True, viewport={"width": 1360, "height": 880})
    page.add_init_script(
        "Element.prototype.requestPointerLock=()=>Promise.resolve();"
        f"localStorage.setItem('slimefable.locale.v1',{json.dumps(lang)});"
        "localStorage.setItem('slimefable.web.save.v1',"
        "JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}));"
    )
    try:
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=180000)
        later = page.get_by_text("Not yet" if english else "暂时不养", exact=True)
        if later.is_visible():
            later.tap()

        islands = page.locator("dialog.history-map-dialog:not(.orbit-map)[open]")
        atlas = page.locator("dialog.wa-book[open]")
        stars = page.locator("dialog.orbit-map[open]")
        atlas_tab = islands.locator('[data-region="world-atlas"]')
        switch_map = atlas.get_by_role("button", name="Islands & planets" if english else "群岛与星球", exact=True)
        help_button = atlas.get_by_role("button", name="F1 Help" if english else "F1 帮助", exact=True)
        page.keyboard.press("m")
        expect(islands).to_be_visible()
        for dismiss in ("button", "close", "Escape", "m"):
            atlas_tab.tap()
            expect(atlas).to_be_visible()
            expect(islands).to_have_count(0)
            if dismiss == "button":
                switch_map.tap()
            elif dismiss == "close":
                atlas.locator(".wa-close-btn").tap()
            else:
                page.keyboard.press(dismiss)
            expect(islands).to_be_visible()
            expect(atlas).to_have_count(0)

        for width, height in ((360, 780), (844, 390)):
            page.set_viewport_size({"width": width, "height": height})
            atlas_tab.tap()
            expect(switch_map).to_be_visible()
            assert atlas.locator("header").evaluate("h=>h.scrollWidth<=h.clientWidth+2")
            help_button.tap()
            article = atlas.locator(".wa-help-card").filter(has_text="Islands & planets" if english else "群岛与星球")
            expect(article).to_be_visible()
            atlas.locator(".wa-help-card").last.scroll_into_view_if_needed()
            page.keyboard.press("F1")
            expect(atlas.locator(".wa-card--vol").first).to_be_visible()
            switch_map.tap()
            expect(islands).to_be_visible()

        if english:
            page.set_viewport_size({"width": 1360, "height": 880})
            atlas_tab.tap()
            atlas.locator(".wa-card--vol").filter(has_text="Cities of China").tap()
            atlas.locator(".wa-card--reg").filter(has_text="Beijing").tap()
            atlas.locator(".wa-actions .wa-go").tap()
            page.wait_for_function(
                "__game.atlas.active && !__game.atlas.loading && __game.atlas.region?.id.endsWith('/beijing')",
                timeout=180000,
            )
            page.keyboard.press("m")
            expect(switch_map).to_be_visible()
            atlas.locator(".wa-close-btn").tap()
            assert page.evaluate("__game.atlas.active")
            expect(islands).to_have_count(0)
            page.keyboard.press("F2")
            assert page.evaluate("__game.ui.quickMenuOpen")
            page.keyboard.press("m")
            page.screenshot(path=output / "beijing-world-atlas.png")
            page.set_viewport_size({"width": 360, "height": 780})
            assert atlas.locator("header").evaluate("h=>h.scrollWidth<=h.clientWidth+2")
            switch_map.tap()
            expect(islands).to_be_visible()
            assert page.evaluate("!__game.atlas.active && !__game.atlas.loading && !__game.ui.quickMenuOpen "
                                 "&& document.querySelectorAll('dialog[open]').length===1")

        page.set_viewport_size({"width": 1360, "height": 880})
        for island in ("cangque", "atlantis", "four-harbors"):
            tab = islands.locator(f'[data-region="{island}"]')
            tab.tap()
            expect(tab).to_have_attribute("aria-pressed", "true")
        page.screenshot(path=output / f"islands-{lang}.png")
        islands.locator('[data-region="stars"]').tap()
        expect(stars).to_be_visible()
        page.wait_for_function("__game.stars.atlasUI.hits.some(p=>p.id==='sun')")
        sun = page.evaluate("__game.stars.atlasUI.hits.find(p=>p.id==='sun')")
        stars.locator("canvas").tap(position={"x": sun["x"], "y": sun["y"]})
        page.wait_for_function("__game.stars.atlasUI.target==='sun'")
        expect(stars.locator('[data-a="go"]')).to_be_visible()
        page.screenshot(path=output / f"planet-{lang}.png")
        stars.locator('[data-a="close"]').tap()
        page.keyboard.press("m")
        expect(islands).to_be_visible()
        return {"locale": lang, "traveledFromBeijing": english, "planet": "sun", "keyboardReturns": True}
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:5180/")
    args = parser.parse_args()
    output = Path("qa/evidence/world-atlas/map-return")
    output.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
        for lang in ("en", "zh"):
            result = check_locale(browser, args.base, output, lang)
            results.append(result)
            print(result, flush=True)
        browser.close()
    (output / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
