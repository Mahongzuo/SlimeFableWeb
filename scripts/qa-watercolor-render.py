"""Headless Chrome before/after QA for 3D Ghibli Watercolor Rendering Upgrade."""
import functools
import http.server
import json
from contextlib import contextmanager
from pathlib import Path
import threading
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST_DIR = ROOT / "dist"
OUT_DIR = ROOT / "qa" / "evidence"
SHOTS_DIR = ROOT / "qa" / "shots" / "wc-render"
OUT_DIR.mkdir(parents=True, exist_ok=True)
SHOTS_DIR.mkdir(parents=True, exist_ok=True)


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
    with http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Quiet, directory=str(DIST_DIR))
    ) as server:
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
  quality: 'high',
  homeClockMinute: 730,
  homeWeather: 'clear',
  completed: ['1015-2003'],
  souvenirs: ['1015-2003'],
  homeDaily: { date: day, gates: [1], shards: ['piece-1'], spots: [] },
  life: {
    coins: 190,
    earnedShells: 360,
    bag: { 'crop-corn': 4, 'bait-worm': 3 },
    dex: { 'marine-clownfish': { n: 2, first: Date.now() - 86400000 } },
    records: {},
    plots: {},
    requests: null,
    checkIn: { totalDays: 3, lastDay: '2026-11-29', claimedMilestones: [] },
    home: {
      level: 3,
      xp: 120,
      placed: [],
      paving: [],
      expansions: [],
      voxels: [],
      snapshots: [],
      ranch: { starter: 'later', animals: [], discovered: [], claimedEncounters: [] },
    }
  }
}));
"""


def stitch_side_by_side(left_path: Path, right_path: Path, out_path: Path, left_label: str, right_label: str):
    with Image.open(left_path).convert("RGB") as a, Image.open(right_path).convert("RGB") as b:
        w, h = a.size
        # Downscale each half to 960x540 so combined 1920x540 is crisp & fast to inspect
        tw, th = 960, 540
        ar = a.resize((tw, th), Image.Resampling.LANCZOS)
        br = b.resize((tw, th), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (tw * 2 + 4, th), (46, 38, 30))
        canvas.paste(ar, (0, 0))
        canvas.paste(br, (tw + 4, 0))
        draw = ImageDraw.Draw(canvas)
        for x0, text in [(12, left_label), (tw + 16, right_label)]:
            draw.rectangle([x0, 12, x0 + 215, 40], fill=(42, 34, 28))
            draw.text((x0 + 10, 19), text, fill=(252, 246, 232))
        canvas.save(out_path, "JPEG", quality=90)


VIEWS = [
    ("plaza", [0, 5.2, 36], [0, 2.2, 4], 730, "clear"),
    ("coast", [14, 7.5, 22], [-8, 1.0, -34], 750, "clear"),
    ("aerial", [-112, 34, -62], [-18, 1.5, 16], 780, "clear"),
    ("lowangle", [6.5, 1.35, 24], [-4.5, 1.15, 2], 730, "clear"),
]


def main():
    report = {"desktop_errors": [], "portrait_errors": [], "ui_checks": {}, "views": []}
    with serve_dist() as server, sync_playwright() as pw:
        base = f"http://127.0.0.1:{server.server_port}"
        browser = pw.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
        )

        # ---- Desktop 1280x720 (High preset) ----
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        page.on("pageerror", lambda e: report["desktop_errors"].append(str(e)))
        page.on(
            "console",
            lambda m: report["desktop_errors"].append(m.text[:400])
            if m.type == "error" and "404" not in m.text
            else None,
        )
        page.add_init_script(INIT_SCRIPT)
        page.goto(f"{base}/?date=1130", wait_until="domcontentloaded", timeout=120000)
        page.wait_for_function("window.__slime?.ready && window.__homeCalib && window.__game", timeout=180000)
        later = page.get_by_text("暂时不养", exact=True)
        if later.is_visible():
            later.click()

        # Verify Title screen & Pause menu style switcher
        page.keyboard.press("Escape")
        page.wait_for_selector(".pause")
        pause_select = page.locator(".pause select[data-render-style]")
        assert pause_select.is_visible(), "Pause menu style selector missing"
        report["ui_checks"]["pause_initial"] = pause_select.input_value()
        pause_select.select_option("classic")
        report["ui_checks"]["after_pause_classic"] = page.evaluate("window.__homeCalib.getStyle()")
        pause_select.select_option("watercolor")
        report["ui_checks"]["after_pause_watercolor"] = page.evaluate("window.__homeCalib.getStyle()")
        assert report["ui_checks"]["after_pause_classic"] == "classic"
        assert report["ui_checks"]["after_pause_watercolor"] == "watercolor"

        page.locator('.pause [data-act="title"]').click()
        page.wait_for_selector(".screen-title")
        title_select = page.locator(".screen-title select[data-render-style]")
        assert title_select.is_visible(), "Title screen style selector missing"
        report["ui_checks"]["title_initial"] = title_select.input_value()

        # Enter play mode & capture B-key Journal over watercolor Harbor
        page.locator('.screen-title [data-act="start"]').click()
        page.wait_for_function("window.__game?.state === 'play'", timeout=30000)
        page.evaluate("window.__graphics.set('high')")
        page.wait_for_timeout(450)
        page.keyboard.press("b")
        page.wait_for_selector(".activity-box")
        page.wait_for_timeout(250)
        page.screenshot(path=str(OUT_DIR / "render-wc-journal.jpg"), type="jpeg", quality=90)
        page.locator("[data-dex-close]").click()
        page.wait_for_timeout(150)

        # Lock render loop in title state & hide UI for clean pixel-matched Classic vs Watercolor comparisons
        page.evaluate("""() => {
          window.__graphics.set('high');
          window.__game.toTitle();
          window.__app.renderer.setAnimationLoop(null);
          document.querySelectorAll('#game-ui, #life-ui, #build-ui, .ocean-hud, .history-map-hud').forEach(el => {
            el.style.visibility = 'hidden';
          });
        }""")

        for vid, pos, tgt, minute, weather in VIEWS:
            page.evaluate(
                "([p, t, m, w]) => { window.__homeCalib.setStyle('classic'); window.__homeCalib.setView(p, t, m, w); }",
                [pos, tgt, minute, weather],
            )
            classic_path = SHOTS_DIR / f"{vid}-classic.png"
            page.screenshot(path=str(classic_path))

            page.evaluate(
                "([p, t, m, w]) => { window.__homeCalib.setStyle('watercolor'); window.__homeCalib.setView(p, t, m, w); }",
                [pos, tgt, minute, weather],
            )
            wc_path = SHOTS_DIR / f"{vid}-watercolor.png"
            page.screenshot(path=str(wc_path))

            if vid in ("plaza", "coast"):
                with Image.open(wc_path).convert("RGB") as im:
                    im.save(OUT_DIR / f"render-wc-full-{vid}.jpg", "JPEG", quality=92)

            stitch_side_by_side(
                classic_path,
                wc_path,
                OUT_DIR / f"render-wc-compare-{vid}.jpg",
                f"CLASSIC ({vid})",
                f"WATERCOLOR ({vid})",
            )
            report["views"].append(vid)

        ctx.close()

        # ---- Mobile Portrait 390x844 (Low preset) ----
        pctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        ppage = pctx.new_page()
        ppage.on("pageerror", lambda e: report["portrait_errors"].append(str(e)))
        ppage.on(
            "console",
            lambda m: report["portrait_errors"].append(m.text[:400])
            if m.type == "error" and "404" not in m.text
            else None,
        )
        ppage.add_init_script(INIT_SCRIPT.replace("'high'", "'low'"))
        ppage.goto(f"{base}/?date=1130", wait_until="domcontentloaded", timeout=120000)
        ppage.wait_for_function("window.__slime?.ready && window.__game?.state === 'play'", timeout=180000)
        plater = ppage.get_by_text("暂时不养", exact=True)
        if plater.is_visible():
            plater.click()
        ppage.wait_for_timeout(1600)
        ppage.screenshot(path=str(OUT_DIR / "render-wc-portrait.jpg"), type="jpeg", quality=88)
        pctx.close()
        browser.close()

    print(json.dumps(report, ensure_ascii=False, indent=2))
    assert not report["desktop_errors"], f"Desktop errors: {report['desktop_errors']}"
    assert not report["portrait_errors"], f"Portrait errors: {report['portrait_errors']}"


if __name__ == "__main__":
    main()
