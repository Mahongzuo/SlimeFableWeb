"""Headless Chrome QA for UI, pointer lock, close flows, Esc state machine, angling buttons, and mobile HUD."""
import argparse
from contextlib import contextmanager
import functools
import http.server
import json
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--dist', default=None)
args = parser.parse_args()

root = Path(__file__).resolve().parents[1]
dist_dir = Path(args.dist) if args.dist else (root / 'dist')
out = root / 'qa' / 'evidence'
out.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass

    def log_message(self, *args):
        pass


@contextmanager
def serve_dist():
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(dist_dir))) as server:
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            yield server
        finally:
            server.shutdown()
            t.join()


INIT_POINTER_MOCK = """
let _owner = null;
Object.defineProperty(document, 'pointerLockElement', { get: () => _owner, configurable: true });
const _notify = () => queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange')));
Element.prototype.requestPointerLock = function() { _owner = this; _notify(); return Promise.resolve(); };
document.exitPointerLock = () => { if (_owner) { _owner = null; _notify(); } };
localStorage.setItem('slimefable.web.save.v1', JSON.stringify({
  v: 1, quality: 'low', homeClockMinute: 730, homeWeather: 'clear',
  life: { coins: 100, bag: { 'bait-worm': 3 }, dex: {}, records: {}, plots: {}, requests: null, home: { ranch: { starter: 'later', animals: [], discovered: [], memorials: [] } } }
}));
"""


def wait_ready(page):
    page.wait_for_function("window.__slime?.ready && window.__game?.state === 'play'", timeout=180000)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()


def boxes_overlap(a, b):
    return not (a['x'] + a['width'] <= b['x'] + 0.5 or b['x'] + b['width'] <= a['x'] + 0.5 or
                a['y'] + a['height'] <= b['y'] + 0.5 or b['y'] + b['height'] <= a['y'] + 0.5)


results = {}

with serve_dist() as server, sync_playwright() as pw:
    base = f'http://127.0.0.1:{server.server_port}'
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'])

    # ---- 1. Desktop (1280x720) pointer lock & UI flows ----
    ctx = browser.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' and '404' not in m.text else None)
    page.add_init_script(INIT_POINTER_MOCK)
    page.goto(base, wait_until='domcontentloaded', timeout=120000)
    wait_ready(page)

    def lock_canvas():
        page.mouse.click(640, 360)
        page.wait_for_function("document.pointerLockElement === window.__app.renderer.domElement")

    # 1a. Press B while pointer locked -> unlocks pointer, blocks camera mousemove & wheel, allows tab click & close button
    lock_canvas()
    page.keyboard.press('b')
    page.wait_for_function("!document.pointerLockElement && __game.life.dexOpen && __slime.inputLock")
    yaw0, arm0 = page.evaluate("[__slime.yaw, __slime.arm]")
    page.evaluate("document.dispatchEvent(new MouseEvent('mousemove', {movementX: 120, movementY: 40}))")
    page.mouse.wheel(0, 240)
    page.wait_for_timeout(40)
    yaw1, arm1 = page.evaluate("[__slime.yaw, __slime.arm]")
    assert yaw0 == yaw1 and arm0 == arm1, f"camera moved while dex open: {(yaw0, yaw1, arm0, arm1)}"
    page.locator('[data-dextab="fish"]').click()
    assert page.locator('.dex-close').is_visible()
    page.screenshot(path=out / 'ui-fix-dex-desktop.jpg', quality=88)
    page.locator('.dex-close').click()
    page.wait_for_function("!__game.life.dexOpen && !__slime.inputLock && __game.state === 'play'")

    # 1b. Press B while locked -> click backdrop closes dex
    lock_canvas()
    page.keyboard.press('b')
    page.wait_for_function("!document.pointerLockElement && __game.life.dexOpen")
    page.mouse.click(12, 12)
    page.wait_for_function("!__game.life.dexOpen && __game.state === 'play'")

    # 1c. Press B while locked -> press Escape closes dex without opening pause
    lock_canvas()
    page.keyboard.press('b')
    page.wait_for_function("!document.pointerLockElement && __game.life.dexOpen")
    page.keyboard.press('Escape')
    page.wait_for_function("!__game.life.dexOpen && !__slime.inputLock && __game.state === 'play' && !document.pointerLockElement")

    # 1d. F2 -> 家园手账 keeps pointer unlocked across microtasks & hides minimap immediately
    lock_canvas()
    page.keyboard.press('F2')
    page.wait_for_function("__game.ui.quickMenuOpen && !document.pointerLockElement")
    assert page.evaluate("__game.historyMap.hud.hidden"), "minimap should hide immediately when quick menu opens"
    page.locator('.quick-menu [data-act="dex"]').click()
    page.wait_for_timeout(80)
    assert page.evaluate("__game.life.dexOpen && !document.pointerLockElement"), "F2 -> dex re-locked pointer!"
    page.keyboard.press('b')
    page.wait_for_function("!__game.life.dexOpen")

    # 1e. F2 -> Escape closes quick menu without pausing
    page.keyboard.press('F2')
    page.wait_for_function("__game.ui.quickMenuOpen")
    page.keyboard.press('Escape')
    page.wait_for_function("!__game.ui.quickMenuOpen && __game.state === 'play'")

    # 1f. Pause -> Escape resumes; Book (J) -> Escape resumes; Sky (8) -> Escape resumes; F1 -> F1 closes
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'pause'")
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'play'")

    page.keyboard.press('j')
    page.wait_for_function("__game.state === 'book'")
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'play'")

    page.keyboard.press('8')
    page.wait_for_function("__game.state === 'sky'")
    assert page.locator('.pause .close').is_visible()
    sky_card = page.locator('.pause').bounding_box()
    sky_close = page.locator('.pause .close').bounding_box()
    assert sky_card and sky_close
    assert sky_close['x'] >= sky_card['x'] and sky_close['y'] >= sky_card['y']
    assert sky_close['x'] + sky_close['width'] <= sky_card['x'] + sky_card['width']
    page.screenshot(path=out / 'ui-fix-sky-desktop.jpg', quality=88)
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'play'")

    page.keyboard.press('F1')
    page.wait_for_function("__game.state === 'guide'")
    assert page.locator('.guide-modal').is_visible()
    page.screenshot(path=out / 'ui-fix-help-desktop.jpg', quality=88)
    page.keyboard.press('F1')
    page.wait_for_function("__game.state === 'play'")

    # 1g. Angling: casting keeps pointer unlocked so buttons remain clickable, and pressing 8 doesn't abort
    lock_canvas()
    page.evaluate("""() => {
      const spot = __game.zones.interactables.find(s => s.id.includes('angl') || s.id.includes('fish'));
      if (spot) spot.act();
    }""")
    page.wait_for_function("__ocean.angling.active && !document.pointerLockElement")
    page.locator('#harbor-angling [data-act="pull"]').click()
    page.wait_for_timeout(80)
    assert page.evaluate("__ocean.angling.active && !!__ocean.angling.session && !document.pointerLockElement"), "pointer locked after casting!"
    page.keyboard.press('8')
    page.wait_for_timeout(50)
    assert page.evaluate("__ocean.angling.active && __game.state === 'play'"), "Digit8 aborted angling!"
    page.locator('#harbor-angling [data-act="help"]').click()
    assert page.locator('#harbor-angling').is_visible()
    page.locator('#harbor-angling [data-act="help"]').click()
    page.locator('#harbor-angling [data-act="exit"]').click()
    page.wait_for_function("!__ocean.angling.active")

    results['desktop'] = {'errors': errors, 'passed': not errors}
    assert not errors, errors
    ctx.close()

    # ---- 2. Portrait Mobile (390x844) HUD non-overlap + Dex + F1 ----
    ctx_m = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    page_m = ctx_m.new_page()
    errors_m = []
    page_m.on('pageerror', lambda e: errors_m.append(str(e)))
    page_m.on('console', lambda m: errors_m.append(m.text[:400]) if m.type == 'error' and '404' not in m.text else None)
    page_m.add_init_script(INIT_POINTER_MOCK)
    page_m.goto(base, wait_until='domcontentloaded', timeout=120000)
    wait_ready(page_m)
    page_m.wait_for_timeout(300)

    hud_day_box = page_m.locator('#game-ui .hud-day').bounding_box()
    hud_btn_box = page_m.locator('#game-ui .hud-buttons').bounding_box()
    coins_box = page_m.locator('#life-ui .coins').bounding_box()
    mini_box = page_m.locator('.history-map-hud .hm-mini').bounding_box()
    assert hud_day_box and hud_btn_box and coins_box and mini_box
    assert not boxes_overlap(hud_day_box, hud_btn_box), f"hud-day overlaps hud-buttons: {hud_day_box} vs {hud_btn_box}"
    assert not boxes_overlap(hud_btn_box, coins_box), f"hud-buttons overlaps coins: {hud_btn_box} vs {coins_box}"
    assert not boxes_overlap(coins_box, mini_box), f"coins overlaps minimap: {coins_box} vs {mini_box}"
    page_m.screenshot(path=out / 'ui-fix-hud-portrait.jpg', quality=88)

    # Touch F2 -> Dex -> X close
    page_m.locator('[data-act="quick-menu"]').tap()
    page_m.locator('.quick-menu [data-act="dex"]').tap()
    page_m.wait_for_function("__game.life.dexOpen")
    assert page_m.locator('.dex-close').is_visible()
    dex_box = page_m.locator('#life-ui .dex').bounding_box()
    dex_close_box = page_m.locator('#life-ui .dex-close').bounding_box()
    assert dex_box and dex_close_box
    assert dex_box['x'] >= 0 and dex_box['x'] + dex_box['width'] <= 390, f"dex overflows portrait width: {dex_box}"
    assert dex_close_box['x'] >= 0 and dex_close_box['x'] + dex_close_box['width'] <= 390, f"dex-close overflows portrait width: {dex_close_box}"
    page_m.screenshot(path=out / 'ui-fix-dex-portrait.jpg', quality=88)
    page_m.locator('.dex-close').tap()
    page_m.wait_for_function("!__game.life.dexOpen")

    # Touch F1 help open & close
    page_m.locator('.hud-buttons [data-act="guide"]').tap()
    page_m.wait_for_function("__game.state === 'guide'")
    assert page_m.locator('.guide-modal').is_visible()
    page_m.screenshot(path=out / 'ui-fix-help-portrait.jpg', quality=88)
    page_m.locator('.guide-modal .g-foot [data-act="close"]').tap()
    page_m.wait_for_function("__game.state === 'play'")

    results['portrait'] = {
        'hudDay': hud_day_box,
        'hudButtons': hud_btn_box,
        'coins': coins_box,
        'minimap': mini_box,
        'errors': errors_m,
        'passed': not errors_m,
    }
    assert not errors_m, errors_m
    ctx_m.close()
    browser.close()

(out / 'ui-fixes-report.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf8')
print('QA UI fixes passed:', json.dumps(results, ensure_ascii=False))
