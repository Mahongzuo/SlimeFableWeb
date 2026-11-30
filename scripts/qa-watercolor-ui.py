"""Headless Chrome QA for Direction A Watercolor Field Journal UI overhaul (Desktop 1280x720 + Mobile Portrait 390x844)."""
import functools
import http.server
import json
from contextlib import contextmanager
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
dist_dir = root / 'dist'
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


INIT_SCRIPT = """
Object.defineProperty(document, 'pointerLockElement', { get: () => null, configurable: true });
Element.prototype.requestPointerLock = function() { return Promise.resolve(); };
document.exitPointerLock = () => {};
const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
localStorage.setItem('slimefable.web.save.v1', JSON.stringify({
  v: 2,
  quality: 'low',
  homeClockMinute: 730,
  homeWeather: 'clear',
  completed: ['1015-2003', '0101-1864'],
  souvenirs: ['1015-2003', '0101-1864'],
  homeDaily: { date: day, gates: [1, 2], shards: ['piece-1', 'piece-2', 'piece-3'], spots: [] },
  life: {
    coins: 190,
    earnedShells: 360,
    bag: { 'crop-corn': 4, 'crop-tomato': 3, 'bait-worm': 3 },
    dex: {
      'marine-clownfish': { n: 2, first: Date.now() - 86400000 },
      'marine-blue-tang': { n: 1, first: Date.now() - 86400000 },
      'food-corn-roast': { n: 1, first: Date.now() - 86400000 },
      'critter-golden-pheasant': { n: 1, first: Date.now() - 86400000 },
    },
    records: {},
    plots: {},
    requests: null,
    checkIn: { totalDays: 3, lastDay: '2026-11-29', claimedMilestones: [] },
    home: {
      level: 3,
      xp: 120,
      placed: [{ id: 'p-demo-1', itemId: 'build-thatch', x: 14, y: 0.3, z: 54, yaw: 0, scale: 1, paidShells: 15 }],
      paving: [],
      expansions: [],
      voxels: [],
      snapshots: [{ id: 'snap-demo', name: '初春茶庭', savedAt: Date.now() - 3600000, placed: [], paving: [], voxels: [], strokes: [] }],
      ranch: { starter: 'later', animals: [], discovered: ['ranch-hare'], claimedEncounters: [] },
    }
  }
}));
"""


def wait_play(page):
    page.wait_for_function("window.__slime?.ready && window.__game?.state === 'play'", timeout=180000)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()


def check_wc_theme(page):
    return page.evaluate("""() => {
      const root = document.documentElement;
      const cs = getComputedStyle(root);
      return {
        wcClass: root.classList.contains('wc-theme'),
        hasPaperGrain: cs.getPropertyValue('--wc-paper-grain').includes('data:image/svg+xml'),
        hasFrameCard: cs.getPropertyValue('--wc-frame-card').includes('data:image/svg+xml'),
        hasWaxSeal: cs.getPropertyValue('--wc-wax-seal').includes('data:image/svg+xml'),
        handIcons: document.querySelectorAll('svg.hi').length,
      };
    }""")


report = {}

with serve_dist() as server, sync_playwright() as pw:
    base = f'http://127.0.0.1:{server.server_port}'
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'])

    # ---- Desktop 1280x720 ----
    ctx = browser.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' and '404' not in m.text else None)
    page.add_init_script(INIT_SCRIPT)
    page.goto(base, wait_until='domcontentloaded', timeout=120000)
    wait_play(page)

    # 1. Harbor HUD + Slime HUD + F2 Quick Menu
    theme_state = check_wc_theme(page)
    assert theme_state['wcClass'] and theme_state['hasPaperGrain'] and theme_state['hasFrameCard'] and theme_state['hasWaxSeal'], theme_state
    report['theme'] = theme_state
    page.wait_for_timeout(400)
    page.screenshot(path=str(out / 'wc-hud-desktop.jpg'), type='jpeg', quality=88)

    # Open F2 quick menu to inspect watercolor dropdown + hand icons
    page.locator('[data-act="quick-menu"]').click()
    page.wait_for_selector('.quick-menu.open')
    page.wait_for_timeout(150)
    page.screenshot(path=str(out / 'wc-quickmenu-desktop.jpg'), type='jpeg', quality=88)
    page.locator('[data-act="quick-menu"]').click()

    # 2. Title screen (via Pause -> Return to Title)
    page.keyboard.press('Escape')
    page.wait_for_selector('.pause')
    page.locator('.pause [data-act="title"]').click()
    page.wait_for_selector('.screen-title')
    page.wait_for_timeout(550)
    page.screenshot(path=str(out / 'wc-title-desktop.jpg'), type='jpeg', quality=88)
    page.locator('.screen-title [data-act="start"]').click()
    page.wait_for_function("window.__game?.state === 'play'", timeout=30000)
    page.wait_for_timeout(200)

    # 3. B-key Watercolor Journal -> 今日日常 & 全图鉴
    page.keyboard.press('b')
    page.wait_for_selector('.activity-box')
    page.wait_for_timeout(250)
    page.screenshot(path=str(out / 'wc-journal-desktop.jpg'), type='jpeg', quality=88)
    page.locator('[data-dextab="dex"]').click()
    page.wait_for_selector('.codex-overview')
    page.wait_for_timeout(200)
    page.screenshot(path=str(out / 'wc-codex-desktop.jpg'), type='jpeg', quality=88)
    page.locator('[data-dex-close]').click()
    page.wait_for_timeout(150)

    # 4. J-key Chronicle Book spread
    page.keyboard.press('j')
    page.wait_for_selector('.book')
    page.wait_for_timeout(250)
    page.screenshot(path=str(out / 'wc-book-desktop.jpg'), type='jpeg', quality=88)
    page.locator('.book .close').click()
    page.wait_for_timeout(150)

    # 5. V-key Build Sketchpad & Snapshots tab
    page.keyboard.press('v')
    page.wait_for_selector('#build-ui .build-dock:not(.hidden)')
    page.wait_for_timeout(200)
    page.screenshot(path=str(out / 'wc-build-library-desktop.jpg'), type='jpeg', quality=88)
    page.locator('#build-ui [data-cat="snapshots"]').click()
    page.wait_for_selector('.snap-panel')
    page.wait_for_timeout(250)
    page.screenshot(path=str(out / 'wc-build-desktop.jpg'), type='jpeg', quality=88)
    page.keyboard.press('v')
    page.wait_for_timeout(150)

    # 6. Save Manager modal
    page.keyboard.press('Escape')
    page.wait_for_selector('.pause')
    page.locator('.pause [data-act="save-mgr"]').click()
    page.wait_for_selector('.save-modal')
    page.wait_for_timeout(250)
    page.screenshot(path=str(out / 'wc-save-desktop.jpg'), type='jpeg', quality=88)
    page.locator('.save-modal .close').click()
    page.wait_for_timeout(150)
    if page.locator('.pause [data-act="resume"]').is_visible():
        page.locator('.pause [data-act="resume"]').click()
        page.wait_for_timeout(150)

    # 7. F1 Help Guide (open, read, close, confirm play resumed)
    page.locator('.hud-buttons [data-act="guide"]').click()
    page.wait_for_selector('.guide-modal')
    page.wait_for_timeout(250)
    page.screenshot(path=str(out / 'wc-help-desktop.jpg'), type='jpeg', quality=88)
    page.locator('.guide-modal .g-close').click()
    assert page.evaluate("window.__game?.state === 'play'")
    assert not errors, f'Desktop console/page errors: {errors}'
    report['desktopErrors'] = errors
    ctx.close()

    # ---- Mobile Portrait 390x844 ----
    mctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    mpage = mctx.new_page()
    merrors = []
    mpage.on('pageerror', lambda e: merrors.append(str(e)))
    mpage.on('console', lambda m: merrors.append(m.text[:400]) if m.type == 'error' and '404' not in m.text else None)
    mpage.add_init_script(INIT_SCRIPT)
    mpage.goto(base, wait_until='domcontentloaded', timeout=120000)
    wait_play(mpage)
    mpage.wait_for_timeout(350)
    mpage.screenshot(path=str(out / 'wc-hud-portrait.jpg'), type='jpeg', quality=86)

    mpage.keyboard.press('b')
    mpage.wait_for_selector('.activity-box')
    mpage.wait_for_timeout(200)
    mpage.screenshot(path=str(out / 'wc-journal-portrait.jpg'), type='jpeg', quality=86)
    mpage.locator('[data-dex-close]').click()
    mpage.wait_for_timeout(150)

    mpage.locator('.hud-buttons [data-act="guide"]').click()
    mpage.wait_for_selector('.guide-modal')
    mpage.wait_for_timeout(200)
    mpage.screenshot(path=str(out / 'wc-help-portrait.jpg'), type='jpeg', quality=86)
    mpage.locator('.guide-modal .g-close').click()
    assert mpage.evaluate("window.__game?.state === 'play'")
    assert not merrors, f'Mobile console/page errors: {merrors}'
    report['mobileErrors'] = merrors
    mctx.close()
    browser.close()

print(json.dumps(report, ensure_ascii=False, indent=2))
