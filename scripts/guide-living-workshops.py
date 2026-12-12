"""Open the roaming guide on the three outer islands with the keyboard and HUD."""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


out = Path(__file__).resolve().parents[1] / "qa/evidence/living-workshops"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    for locale, width, height in [("zh-CN", 1080, 730), ("en", 420, 820)]:
        ctx = browser.new_context(viewport={"width": width, "height": height}, has_touch=True)
        page = ctx.new_page()
        page.add_init_script(
            "Element.prototype.requestPointerLock=()=>Promise.resolve();"
            "localStorage.setItem('slimefable.locale.v1'," + json.dumps(locale) + ");"
            "localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));"
        )
        page.goto("http://127.0.0.1:5180/", wait_until="domcontentloaded")
        page.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=180000)
        later = page.get_by_text("暂时不养" if locale == "zh-CN" else "Not yet", exact=True)
        if later.is_visible():
            later.click()
        passed = []
        for island in ["cangque", "atlantis", "four-harbors"]:
            page.evaluate("""r=>{
                const m=__game.anchors.markers().find(x=>x.island===r&&x.warp==='main');
                __game.oceanAdventure.travelTo(__game.anchors.byId(m.id));
            }""", island)
            page.wait_for_function("r=>__game.people.workshops?.area===r&&!__slime.inputLock", arg=island, timeout=140000)
            for use_button in [False, True]:
                if use_button:
                    page.locator('[data-act="guide"]:visible').first.tap()
                else:
                    page.keyboard.press("F1")
                modal = page.locator(".guide-modal")
                modal.locator('[data-guide-sec="living-workshops"]').click()
                summary = modal.locator(".g-card p")
                assert ("从港口或主锚出发" if locale == "zh-CN" else "Walk from the harbor") in summary.inner_text()
                modal.locator(".g-tip").scroll_into_view_if_needed()
                if island == "cangque" and use_button:
                    page.screenshot(path=out / ("roaming-guide-" + locale + ".jpg"), quality=85)
                if use_button:
                    modal.locator(".g-close").tap()
                else:
                    page.keyboard.press("F1")
                page.wait_for_function("r=>__game.state==='play'&&__game.people.workshops?.area===r", arg=island)
            passed.append(island)
        (out / ("roaming-guide-" + locale + ".json")).write_text(json.dumps(dict(islands=passed, keyboard=True, touch=True)), "utf-8")
        print(locale, passed, flush=True)
        ctx.close()
    browser.close()
