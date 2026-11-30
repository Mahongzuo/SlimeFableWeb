"""Compare the optional water rim on identical live effect geometry in the harbor."""
import importlib.util
import io
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("combat", ROOT / "scripts/qa-element-combat.py")
combat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(combat)

# Frames at 60 Hz from the real cast, including the first shot's launch delay.
CASES = [
    ("一段 · 水枪", "swing", 0, 12),
    ("二段 · 水蛇", "swing", 1, 6),
    ("三段 · 涌泉", "swing", 2, 10),
    ("四段 · 浪砸", "swing", 3, 10),
    ("E · 水牢泡", "skill", "E", 26),
    ("R · 回澜", "skill", "R", 19),
]

# Frame only opted-in meshes. Capture through the harbor's usual render chain
# twice without advancing combat, so particles, silhouettes and camera match.
FRAME = """() => {
  const app = __app, T = app.ctx.THREE, box = new T.Box3(), rims = new Map();
  app.scene.updateMatrixWorld(true);
  app.scene.traverseVisible(o => {
    const u = o.material?.uniforms?.uRimStrength;
    if (!u?.value || !o.geometry?.drawRange.count) return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    rims.set(u, u.value);
  });
  if (box.isEmpty()) throw Error('Water effect has no visible rim mesh');
  const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
  const distance = Math.max(2.9, size.length() * .98);
  const eye = center.clone().addScaledVector(new T.Vector3(-.56,.46,-.68).normalize(), distance);
  app.camera.position.copy(eye); app.camera.lookAt(center); app.camera.updateMatrixWorld();
  window.renderRim = enabled => {
    for (const [u, value] of rims) u.value = enabled ? value : 0;
    window.drawWaterFrame();
  };
}"""


def main():
    tile_w, tile_h = 370, 215
    sheet = Image.new("RGB", (tile_w * 4, 32 + tile_h * len(CASES)), "#19212b")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("msyh.ttc", 18)
    for col, title in enumerate(["日间 · 原效果", "日间 · 边缘提亮", "夜间 · 原效果", "夜间 · 边缘提亮"]):
        draw.text((col * tile_w + 10, 4), title, font=font, fill="#deefef")

    errors = []
    with combat.home.sync_playwright() as pw, combat.home.serve(ROOT / "dist") as base:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist", "--mute-audio", "--enable-unsafe-swiftshader"])
        page = combat.home.new_home(browser, base, errors=errors)
        later = page.locator("dialog.companion-book[open] button", has_text="暂时")
        if later.count():
            later.first.click()
        page.wait_for_function("!__slime.inputLock")
        page.evaluate(combat.SETUP, [combat.STAND, combat.FACING, combat.DUMMIES])
        page.add_style_tag(content="[id*=perf], [class*=perf-hud]{display:none!important}")
        page.evaluate("""() => {
          __app.renderer.setAnimationLoop(null);
          const render = __app.ctx.renderCombat;
          __app.ctx.renderCombat = draw => { window.drawWaterFrame = draw; render(draw); };
        }""")
        for lighting, minute in enumerate([810, 1160]):
            page.evaluate("m=>__homeCalib.setView([0,9,0],[1,9,0],m,'clear')", minute)
            for row, (label, kind, arg, frames) in enumerate(CASES):
                page.evaluate("() => { __slime.combat.reset(); __slime.waterSweepFromLeft = false; }")
                page.evaluate(combat.PLACE, combat.VIEW_NEAR)
                page.evaluate("() => { for(let i=0;i<5;i++) __app.step(1/60); }")
                assert page.evaluate(combat.CAST, [0, kind, arg]), label
                page.evaluate("n=>{for(let i=0;i<n;i++) __app.step(1/60)}", frames)
                page.evaluate(FRAME)
                for enabled in (False, True):
                    page.evaluate("enabled => renderRim(enabled)", enabled)
                    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
                    tile = shot.crop((30, 50, 930, 505)).resize((tile_w-3, tile_h-25), Image.Resampling.LANCZOS)
                    x, y = (2*lighting + int(enabled))*tile_w, 32 + row*tile_h
                    sheet.paste(tile, (x, y))
                    draw.text((x+9, y+tile_h-25), label, font=font, fill="#e7edef")
                print(minute, label, flush=True)
        assert page.evaluate("!__app.renderer.info.programs.some(p=>p.diagnostics?.runnable===false)")
        browser.close()
    assert not errors, errors
    sheet.save(ROOT / "qa/evidence/water-combat-rim.jpg", quality=93)


if __name__ == "__main__":
    main()
