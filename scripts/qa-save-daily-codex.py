"""Headless Chrome QA for Save v2 Manager, 6-Track Daily Routine & Activity Chests, 10-Category Codex, Build Snapshots, and F1 Help."""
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
  v: 1,
  quality: 'low',
  homeClockMinute: 730,
  homeWeather: 'clear',
  completed: ['1015-2003', '0101-1864'],
  souvenirs: ['1015-2003', '0101-1864'],
  homeDaily: { date: day, gates: [1, 2], shards: ['piece-1', 'piece-2', 'piece-3'], spots: [] },
  life: {
    coins: 120,
    earnedShells: 260,
    bag: { 'crop-corn': 4, 'crop-tomato': 3, 'bait-worm': 3 },
    dex: {
      'marine-clownfish': { n: 2, first: Date.now() - 86400000 },
      'marine-blue-tang': { n: 1, first: Date.now() - 86400000 },
      'marine-sea-turtle': { n: 1, first: Date.now() - 86400000 },
      'food-corn-roast': { n: 1, first: Date.now() - 86400000 },
      'critter-pheasant': { n: 1, first: Date.now() - 86400000 },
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
      ranch: { starter: 'later', animals: [], discovered: ['ranch-hare'], claimedEncounters: [] },
    }
  }
}));
"""


def wait_ready(page):
    page.wait_for_function("window.__slime?.ready && window.__game?.state === 'play'", timeout=180000)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()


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
    wait_ready(page)

    # Verify v1 -> v2 migration + canonical critter backfill
    migrated = page.evaluate("""() => {
      const raw = JSON.parse(localStorage.getItem('slimefable.web.save.v1'));
      return {
        v: raw.v,
        hasMeta: !!raw.meta,
        goldenPheasant: !!raw.life.dex['critter-golden-pheasant'],
        rabbit: !!raw.life.dex['critter-rabbit'],
      };
    }""")
    assert migrated['v'] == 2 and migrated['hasMeta'] and migrated['goldenPheasant'] and migrated['rabbit'], migrated
    report['migration'] = migrated

    # 1. Open B journal -> 今日日常, claim 25 activity chest + check-in milestone
    page.keyboard.press('b')
    page.wait_for_selector('.activity-box')
    tier25 = page.locator('[data-claim-tier="25"]')
    assert tier25.is_visible() and tier25.is_enabled(), 'tier 25 should be claimable (2 gates=30 + 3 shards=10 => 40 activity)'
    tier25.click()
    page.wait_for_timeout(120)
    assert '已领' in page.locator('[data-claim-tier="25"]').inner_text()
    page.screenshot(path=out / 'save-daily-journal-desktop.jpg', quality=88)

    # 2. Switch to 全图鉴 -> verify 10 categories, food & marine sections, claim marine-3 milestone
    page.locator('[data-dextab="dex"]').click()
    page.wait_for_selector('.codex-overview')
    cat_count = page.locator('.codex-cat').count()
    assert cat_count == 10, f'expected 10 codex categories, got {cat_count}'
    claim_marine = page.locator('[data-claim-codex="marine-3"]')
    assert claim_marine.is_visible()
    claim_marine.click()
    page.wait_for_timeout(120)
    assert page.locator('[data-claim-codex="marine-3"]').count() == 0
    page.screenshot(path=out / 'save-codex-desktop.jpg', quality=88)
    page.locator('.dex-close').click()
    page.wait_for_function("!__game.life.dexOpen")

    # 3. Open V Build Mode -> 快照 tab -> save snapshot & verify asset summary
    page.keyboard.press('v')
    page.wait_for_selector('[data-cat="snapshots"]')
    page.locator('[data-cat="snapshots"]').click()
    page.wait_for_selector('.snap-panel')
    page.locator('[data-snap-name]').fill('初春茶庭')
    page.locator('[data-act="snap-save"]').click()
    page.wait_for_timeout(120)
    assert '初春茶庭' in page.locator('.snap-list').inner_text()
    page.screenshot(path=out / 'save-build-snapshots-desktop.jpg', quality=88)
    page.keyboard.press('v')
    page.wait_for_function("__game.state === 'play'")

    # 4. Open F2 -> 存档管理
    page.locator('[data-act="quick-menu"]').click()
    page.locator('[data-act="save-mgr"]').click()
    page.wait_for_selector('.save-modal')
    assert 'v2' in page.locator('.save-modal').inner_text()
    page.screenshot(path=out / 'save-manager-desktop.jpg', quality=88)
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'play'")

    # 5. Open F1 Help -> 存档管理、每日日常与全图鉴
    page.keyboard.press('F1')
    page.wait_for_selector('[data-guide-sec="save-and-daily"]')
    page.locator('[data-guide-sec="save-and-daily"]').click()
    page.wait_for_timeout(120)
    page.screenshot(path=out / 'save-help-desktop.jpg', quality=88)
    page.keyboard.press('F1')
    page.wait_for_function("__game.state === 'play'")

    assert not errors, f'desktop console/page errors: {errors}'
    report['desktop_errors'] = errors
    ctx.close()

    # ---- Mobile Portrait 390x844 ----
    mctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    mpage = mctx.new_page()
    merrors = []
    mpage.on('pageerror', lambda e: merrors.append(str(e)))
    mpage.on('console', lambda m: merrors.append(m.text[:400]) if m.type == 'error' and '404' not in m.text else None)
    mpage.add_init_script(INIT_SCRIPT)
    mpage.goto(base, wait_until='domcontentloaded', timeout=120000)
    wait_ready(mpage)

    mpage.locator('[data-act="quick-menu"]').click()
    mpage.locator('[data-act="dex"]').click()
    mpage.wait_for_selector('.activity-box')
    mpage.screenshot(path=out / 'save-daily-journal-portrait.jpg', quality=88)
    mpage.locator('.dex-close').click()
    mpage.wait_for_function("!__game.life.dexOpen")

    mpage.locator('[data-act="quick-menu"]').click()
    mpage.locator('[data-act="save-mgr"]').click()
    mpage.wait_for_selector('.save-modal')
    mpage.screenshot(path=out / 'save-manager-portrait.jpg', quality=88)
    mpage.locator('.save-modal .close').click()
    mpage.wait_for_function("__game.state === 'play'")

    mpage.locator('[data-act="guide"]').click()
    mpage.wait_for_selector('[data-guide-sec="save-and-daily"]')
    mpage.locator('[data-guide-sec="save-and-daily"]').click()
    mpage.wait_for_timeout(120)
    mpage.screenshot(path=out / 'save-help-portrait.jpg', quality=88)
    mpage.locator('.g-close').click()
    mpage.wait_for_function("__game.state === 'play'")

    assert not merrors, f'portrait console/page errors: {merrors}'
    report['portrait_errors'] = merrors
    mctx.close()
    browser.close()

print(json.dumps(report, ensure_ascii=False, indent=2))
