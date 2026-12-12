"""Measure actual rendered camera orientation, with no OS input or pointer lock."""

import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas/camera")
out.mkdir(parents=True, exist_ok=True)
before = "--before" in sys.argv
rows = []
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=1280, height=720))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.on("pageerror", lambda e: errors.append(str(e)[:350]))
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """void Object.assign(window, {
          a: __game.atlas, s: __slime, g: __game,
          enter: async (n, i) => {
            a.book.open()
            a.book.r = undefined
            a.book.v = n
            a.book.paint()
            a.book.dialog.querySelectorAll('.wa-card')[i].click()
            const r = a.book.r
            a.book.close()
            await a.go(r, r.points[0])
            return r.id
          },
          sample: async frames => {
            // Read the rendered disc camera. Player yaw stays constant even in the original bug.
            const cam = a.stage.camera, last = cam.quaternion.clone()
            let total = 0, peak = 0
            for (let i = 0; i < frames; i++) {
              await new Promise(requestAnimationFrame)
              const d = last.angleTo(cam.quaternion) * 180 / Math.PI
              total += d
              peak = Math.max(peak, d)
              last.copy(cam.quaternion)
            }
            return {total, peak, mode: s.mode, state: g.state, yaw: s.yaw, pitch: s.pitch}
          }
        })"""
    )
    if "--ui" in sys.argv:
        # Exercise the visible route, including releasing menu focus during travel.
        for index, city in enumerate(["北京", "上海", "日本"]):
            p.keyboard.press("m")
            if not index:
                p.get_by_text("世界地图册", exact=True).filter(visible=True).first.click()
            book = p.locator(".wa-book[open]")
            book.locator("input").fill(city)
            book.locator(".wa-list button").filter(has_text="✦").first.click()
            dest = e("a.book.r.id")
            book.get_by_text("传送至此", exact=True).click()
            p.wait_for_function("id=>a.active&&!a.loading&&a.region?.id===id", arg=dest, timeout=120000)
            p.wait_for_timeout(950)
            row = dict(id=dest, landed=e("sample(45)"))
            assert row["landed"]["peak"] < 0.1 and row["landed"]["mode"] == "play", row
            p.keyboard.press("F2")
            p.get_by_role("menuitem",name="飞行",exact=True).click()
            assert e("a.flying")
            e("window.dispatchEvent(new Event('blur'))")
            row["air"] = e("sample(20)")
            assert row["air"]["peak"] < 0.1
            p.mouse.move(600, 400)
            yaw = e("s.yaw")
            p.mouse.down(button="middle")
            p.mouse.move(690, 400, steps=6)
            p.mouse.up(button="middle")
            row["dragYaw"] = e("s.yaw") - yaw
            assert abs(row["dragYaw"] + 0.216) < 0.002, row
            p.keyboard.press("F2")
            p.get_by_role("menuitem",name="落地",exact=True).click()
            rows.append(row)
            print(row, flush=True)
        p.keyboard.press("m")
        p.locator(".wa-book[open]").get_by_text("返回凝露岛", exact=True).click()
        p.wait_for_timeout(700)
        assert e("!a.active && g.state==='play' && s.mode==='play'")
        yaw = e("s.yaw")
        p.mouse.move(600, 400)
        p.mouse.down(button="middle")
        p.mouse.move(690, 400, steps=6)
        p.mouse.up(button="middle")
        assert abs(e("s.yaw") - yaw + 0.216) < 0.002
        assert not errors, errors[:3]
        (out / "ui.json").write_text(json.dumps(rows, indent=2))
        b.close()
        sys.exit(0)
    for n in [3] if before else [3, 1, 2, 4, 5]:
        for i in range(1 if before else 8):
            expected = e("([n,i])=>enter(n,i)", [n, i])
            assert e("a.active && a.region.id") == expected
            p.wait_for_timeout(950)
            row = dict(id=e("a.region.id"), idle=e("sample(24)"))
            if not before and (i == 0 or n == 3 and i == 1):
                p.screenshot(path=out / f"gate-{n}-{i}.jpg", quality=91)
            if not before and i == 0:
                # A modal may skip player updates while the scene continues rendering.
                e("window.oldPrepare=g.forms.prepare;g.forms.prepare=()=>0;void 0")
                try:
                    row["skipped"] = e("sample(24)")
                    assert row["skipped"]["peak"] < 0.1, row
                finally:
                    e("g.forms.prepare=oldPrepare;void 0")
            e("window.dispatchEvent(new Event('blur'))")
            row["blur"] = e("sample(20)")
            print(row, flush=True)
            rows.append(row)
            if before:
                (out / "before.json").write_text(json.dumps(rows, indent=2))
                e("s.play(false)")
                break
            assert row["idle"]["peak"] < 0.1 and row["blur"]["peak"] < 0.1, row
            if i % 2 == 0:
                e("window.dispatchEvent(new Event('focus'))")
                assert e("s.mode==='play'")
            # Odd regions exercise the first input fallback with no focus event.
            e(
                "window.startXZ=[s.position[0],s.position[2]];window.travelled=()=>Math.hypot(s.position[0]-startXZ[0],s.position[2]-startXZ[1]);void 0"
            )
            p.keyboard.down("s")
            p.wait_for_function(
                "travelled()>.12",
                timeout=6000,
            )
            p.keyboard.up("s")
            row["moved"] = e("travelled()")
            row["resume"] = "focus" if i % 2 == 0 else "keydown"
            assert e("s.mode==='play'") and row["moved"] > 0.12, row
            if n == 3 and i < 2:
                yaw = e("s.yaw")
                p.mouse.move(600, 400)
                p.mouse.down(button="middle")
                p.mouse.move(690, 400, steps=6)
                p.mouse.up(button="middle")
                row["dragYaw"] = e("s.yaw") - yaw
                assert abs(row["dragYaw"] + 90 * 0.0024) < 0.002, row
                p.mouse.move(770, 400)
                assert abs(e("s.yaw") - yaw - row["dragYaw"]) < 0.001
                p.wait_for_timeout(550)
                assert e("sample(25)")["peak"] < 0.1
                e("g.pauseGame()")
                assert e("sample(25)")["peak"] < 0.1
                e("window.dispatchEvent(new Event('focus'))")
                assert e("g.state==='pause'&&s.mode==='paused'")
                e("g.resume(false)")
                e("a.watch(0)")
                p.wait_for_timeout(300)
                e("a.watch(-1)")
                p.wait_for_timeout(450)
                row["afterView"] = e("sample(20)")
                assert row["afterView"]["peak"] < 0.1
            (out / "after.json").write_text(json.dumps(rows, indent=2))
    assert before or len({r["id"] for r in rows}) == 40
    e("a.home()")
    p.wait_for_timeout(600)
    assert e("!a.active&&g.state==='play'")
    b.close()
    assert not errors, errors[:3]
