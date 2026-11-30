"""凝露港画质审片：固定机位截图 + 帧时间、绘制调用、三角形、下载字节。

用法：
  python scripts/qa-home-fidelity.py <标签> [--compare <基线标签>] [--quick] [--dist <构建目录>]

在独立无头 Chrome 中运行，预先禁用指针锁，不接管桌面输入。
先运行 npm run build。结果：
  qa/evidence/home-fidelity-<标签>.json   数据
  qa/evidence/home-fidelity-<标签>.jpg    八机位拼图（清透原版，高画质）
  qa/evidence/home-fidelity-<标签>-vs-<基线>-<机位>.jpg   同机位对比
  qa/shots/home-fidelity/<标签>/          原始截图（不提交）
"""
import argparse
import functools
import http.server
import json
import threading
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlparse, unquote

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST_DIR = ROOT / "dist"
OUT_DIR = ROOT / "qa" / "evidence"
SHOTS_ROOT = ROOT / "qa" / "shots" / "home-fidelity"

# 与 docs/home-art-bible.md 第 5 节一致
VIEWS = [
    ("P1-plaza", [0, 5.2, 36], [0, 2.2, 4]),
    ("P2-park", [-6, 6, 44], [18, 3, 64]),
    ("P3-lake", [-22, 7, 96], [2, 0, 114]),
    ("P4-farm", [-34, 9, 18], [-70, 3, -4]),
    ("P5-forest", [-52, 5, 62], [-76, 3, 92]),
    ("P6-aerial", [-112, 34, -62], [-18, 1.5, 16]),
    ("L1-lowangle", [6.5, 1.35, 24], [-4.5, 1.15, 2]),
    ("F1-coast", [14, 7.5, 22], [-8, 1.0, -34]),
]
MINUTE = 730
WEATHER = "clear"
QUALITIES = ["low", "medium", "high", "ultra"]
VIEWPORT = {"width": 1050, "height": 620}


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
  quality: 'QUALITY',
  homeClockMinute: 730,
  homeWeather: 'clear',
  completed: ['1015-2003'],
  souvenirs: ['1015-2003'],
  homeDaily: { date: day, gates: [1], shards: ['piece-1'], spots: [] },
  life: {
    coins: 190, earnedShells: 360, bag: {}, dex: {}, records: {}, plots: {}, requests: null,
    checkIn: { totalDays: 3, lastDay: '2026-11-29', claimedMilestones: [] },
    home: { level: 3, xp: 120, placed: [], paving: [], expansions: [], voxels: [], snapshots: [],
      ranch: { starter: 'later', animals: [], discovered: [], claimedEncounters: [] } }
  }
}));
"""

# 受控步进：渲染循环已停，由脚本逐帧调用 setView（内部步进两帧）并 gl.finish()，
# 得到每帧毫秒。数值只用于同机同脚本的前后对比。
MEASURE_JS = """
async ([pos, tgt, minute, weather, frames]) => {
  const calib = window.__homeCalib, perf = window.__perf;
  const gl = window.__app.renderer.getContext();
  perf.enable(); perf.reset();
  const px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < 6; i++) calib.setView(pos, tgt, minute, weather);
  sync();
  const ms = [];
  for (let i = 0; i < frames; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const t0 = performance.now();
    calib.setView(pos, tgt, minute, weather);
    sync();
    ms.push((performance.now() - t0) / 2);
  }
  ms.sort((a, b) => a - b);
  const q = p => +ms[Math.min(ms.length - 1, Math.round((ms.length - 1) * p))].toFixed(2);
  const s = perf.stats();
  const info = window.__app.renderer.info;
  return { p50: q(.5), p95: q(.95), max: q(1), passes: s.passes,
    geometries: info.memory.geometries, textures: info.memory.textures };
}
"""


def attach(page, errors, requests):
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console",
        lambda m: errors.append(m.text[:400]) if m.type == "error" and "404" not in m.text else None,
    )
    page.on("requestfinished", lambda r: requests.add(urlparse(r.url).path))


def download_bytes(paths):
    total, by_ext = 0, {}
    for p in paths:
        rel = unquote(p).lstrip("/") or "index.html"
        f = DIST_DIR / rel
        if f.is_file():
            n = f.stat().st_size
            total += n
            ext = f.suffix.lower() or "(none)"
            by_ext[ext] = by_ext.get(ext, 0) + n
    return total, dict(sorted(by_ext.items(), key=lambda kv: -kv[1]))


def boot(browser, quality, viewport, mobile=False):
    ctx = browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile)
    page = ctx.new_page()
    errors, requests = [], set()
    attach(page, errors, requests)
    page.add_init_script(INIT_SCRIPT.replace("QUALITY", quality))
    return ctx, page, errors, requests


def enter_home(page, base, errors):
    page.goto(f"{base}/?date=1130", wait_until="domcontentloaded", timeout=120000)
    try:
        page.wait_for_function("window.__slime?.ready && window.__homeCalib && window.__game", timeout=90000)
    except Exception:
        raise SystemExit("凝露港未能启动。页面错误：\n" + "\n".join(errors[:10]))
    later = page.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    page.wait_for_timeout(2500)
    # 等接地暗部烘焙两次（旧构建没有这个对象，直接跳过）
    try:
        page.wait_for_function("!window.__groundCover || window.__groundCover.bakes >= 2", timeout=20000)
    except Exception:
        pass


COVER_JS = """
() => {
  const gc = window.__groundCover;
  if (!gc || !gc.coverRT) return null;
  const w = gc.coverRT.width, h = gc.coverRT.height, px = new Uint8Array(w * h * 4);
  window.__app.renderer.readRenderTargetPixels(gc.coverRT, 0, 0, w, h, px);
  let s = '';
  for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
  return { w, h, data: btoa(s), bakes: gc.bakes };
}
"""


def freeze(page):
    page.evaluate("""() => {
      window.__game.toTitle();
      window.__app.renderer.setAnimationLoop(null);
      document.querySelectorAll('#game-ui, #life-ui, #build-ui, .ocean-hud, .history-map-hud').forEach(el => {
        el.style.visibility = 'hidden';
      });
    }""")


def shoot(page, path, pos, tgt, style):
    page.evaluate(
        "([p, t, m, w, s]) => { window.__homeCalib.setStyle(s); window.__homeCalib.setView(p, t, m, w); window.__homeCalib.setView(p, t, m, w); }",
        [pos, tgt, MINUTE, WEATHER, style],
    )
    page.screenshot(path=str(path))


def label_box(draw, x, y, text):
    draw.rectangle([x, y, x + 9 + 7 * len(text), y + 22], fill=(32, 30, 28))
    draw.text((x + 6, y + 5), text, fill=(250, 246, 234))


def contact_sheet(items, out_path, cols=4, tw=640):
    th = round(tw * VIEWPORT["height"] / VIEWPORT["width"])
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw + (cols - 1) * 4, rows * th + (rows - 1) * 4), (40, 36, 32))
    draw = ImageDraw.Draw(sheet)
    for i, (name, path) in enumerate(items):
        with Image.open(path).convert("RGB") as im:
            x, y = (i % cols) * (tw + 4), (i // cols) * (th + 4)
            sheet.paste(im.resize((tw, th), Image.Resampling.LANCZOS), (x, y))
            label_box(draw, x + 8, y + 8, name)
    sheet.save(out_path, "JPEG", quality=88)


def side_by_side(a_path, b_path, out_path, a_label, b_label):
    with Image.open(a_path).convert("RGB") as a, Image.open(b_path).convert("RGB") as b:
        w, h = a.size
        b = b.resize((w, h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (w * 2 + 4, h), (40, 36, 32))
        canvas.paste(a, (0, 0))
        canvas.paste(b, (w + 4, 0))
        draw = ImageDraw.Draw(canvas)
        label_box(draw, 10, 10, a_label)
        label_box(draw, w + 14, 10, b_label)
        canvas.save(out_path, "JPEG", quality=88)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("label")
    ap.add_argument("--compare", default=None, help="基线标签，输出同机位对比图")
    ap.add_argument("--quick", action="store_true", help="只跑高画质八机位，跳过其余画质和竖屏")
    ap.add_argument("--frames", type=int, default=90)
    ap.add_argument("--dist", default=None, help="改用另一份构建目录（例如保存的基线构建）")
    args = ap.parse_args()
    global DIST_DIR
    if args.dist:
        DIST_DIR = Path(args.dist).resolve()

    shots = SHOTS_ROOT / args.label
    shots.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    report = {"label": args.label, "viewport": VIEWPORT, "minute": MINUTE, "weather": WEATHER,
              "views": {}, "qualities": {}, "errors": []}

    with serve_dist() as server, sync_playwright() as pw:
        base = f"http://127.0.0.1:{server.server_port}"
        browser = pw.chromium.launch(
            channel="chrome", headless=True,
            args=["--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
        )

        # 高画质：八机位，两种画风，性能
        ctx, page, errors, requests = boot(browser, "high", VIEWPORT)
        enter_home(page, base, errors)
        total, by_ext = download_bytes(requests)
        report["download"] = {"bytes": total, "files": len(requests), "byExt": by_ext}
        page.evaluate("window.__graphics.set('high')")
        page.wait_for_timeout(600)
        freeze(page)
        cover = page.evaluate(COVER_JS)
        if cover:
            import base64
            img = Image.frombytes("RGBA", (cover["w"], cover["h"]), base64.b64decode(cover["data"])).convert("RGB")
            img.save(shots / "ground-cover.png")
            report["groundCoverBakes"] = cover["bakes"]
        sheet_items = []
        for vid, pos, tgt in VIEWS:
            classic = shots / f"{vid}-classic.png"
            shoot(page, classic, pos, tgt, "classic")
            report["views"][vid] = page.evaluate(MEASURE_JS, [pos, tgt, MINUTE, WEATHER, args.frames])
            shoot(page, shots / f"{vid}-watercolor.png", pos, tgt, "watercolor")
            sheet_items.append((vid, classic))
        report["errors"] += errors
        ctx.close()
        contact_sheet(sheet_items, OUT_DIR / f"home-fidelity-{args.label}.jpg")

        if not args.quick:
            # 其余画质：广场与公园
            for q in [x for x in QUALITIES if x != "high"]:
                ctx, page, errors, _ = boot(browser, q, VIEWPORT)
                enter_home(page, base, errors)
                page.evaluate("q => window.__graphics.set(q)", q)
                page.wait_for_timeout(600)
                freeze(page)
                report["qualities"][q] = {}
                for vid, pos, tgt in VIEWS[:2]:
                    shoot(page, shots / f"{vid}-{q}.png", pos, tgt, "classic")
                    report["qualities"][q][vid] = page.evaluate(
                        MEASURE_JS, [pos, tgt, MINUTE, WEATHER, args.frames])
                report["errors"] += errors
                ctx.close()

            # 竖屏低画质：真实游玩画面（含界面）
            ctx, page, errors, _ = boot(browser, "low", {"width": 390, "height": 844}, mobile=True)
            enter_home(page, base, errors)
            page.screenshot(path=str(shots / "portrait-low.png"))
            with Image.open(shots / "portrait-low.png").convert("RGB") as im:
                im.save(OUT_DIR / f"home-fidelity-{args.label}-portrait.jpg", "JPEG", quality=86)
            report["errors"] += errors
            ctx.close()
            contact_sheet(
                [(f"{vid}-{q}", shots / f"{vid}-{q}.png") for q in ["low", "medium", "ultra"] for vid, _, _ in VIEWS[:2]],
                OUT_DIR / f"home-fidelity-{args.label}-presets.jpg", cols=2)
        browser.close()

    (OUT_DIR / f"home-fidelity-{args.label}.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    if args.compare:
        base_dir = SHOTS_ROOT / args.compare
        base_json = OUT_DIR / f"home-fidelity-{args.compare}.json"
        for vid, _, _ in VIEWS:
            a = base_dir / f"{vid}-classic.png"
            if a.is_file():
                side_by_side(a, shots / f"{vid}-classic.png",
                             OUT_DIR / f"home-fidelity-{args.label}-vs-{args.compare}-{vid}.jpg",
                             args.compare, args.label)
        if base_json.is_file():
            old = json.loads(base_json.read_text(encoding="utf-8"))
            print(f"{'view':14}{'p95 old':>9}{'p95 new':>9}{'calls old':>11}{'calls new':>11}{'tri new(k)':>12}")
            for vid, _, _ in VIEWS:
                o, n = old["views"].get(vid), report["views"].get(vid)
                if o and n:
                    om, nm = o["passes"].get("main", {}), n["passes"].get("main", {})
                    print(f"{vid:14}{o['p95']:9.2f}{n['p95']:9.2f}{om.get('calls', 0):11}{nm.get('calls', 0):11}"
                          f"{nm.get('triangles', 0) / 1000:12.0f}")
            print("download", old.get("download", {}).get("bytes"), "->", report["download"]["bytes"])

    summary = {v: {"p50": d["p50"], "p95": d["p95"], "mainCalls": d["passes"].get("main", {}).get("calls"),
                   "mainTris": d["passes"].get("main", {}).get("triangles")} for v, d in report["views"].items()}
    print(json.dumps({"download": report["download"], "views": summary, "errors": report["errors"][:8]},
                     ensure_ascii=False, indent=2))
    assert not report["errors"], f"页面错误: {report['errors'][:5]}"


if __name__ == "__main__":
    main()
