"""Check first-light rewards through the island and atlas gameplay loops."""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")
out = Path("qa/evidence/world-atlas/anchor-shells")
out.mkdir(parents=True, exist_ok=True)
old_atlas = "world-slices/vol03/beijing/beacon-2"
new_atlas = "world-slices/vol03/beijing/beacon-1"
rows = {}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    for lang in ("zh-CN", "en"):
        errors = []
        page = browser.new_page(viewport={"width": 1280, "height": 800}, has_touch=True)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(f"""(() => {{
          Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.locale.v1',{json.dumps(lang)});
          const key='slimefable.web.save.v1';
          if(!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({{
            v:1,quality:'medium',life:{{coins:20,home:{{anchorsLit:['home/marsh']}}}},
            worldAtlas:{{lit:[{json.dumps(old_atlas)}]}}
          }}));
        }})()""")

        def go(path):
            page.goto(base + path, wait_until="domcontentloaded")
            page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=160000)
            later = page.get_by_text("Not yet" if lang == "en" else "暂时不养", exact=True)
            if later.is_visible():
                later.tap()

        def balance():
            return page.evaluate("__game.save.data.life.coins")

        def land_island(key):
            page.evaluate("k=>__slime.teleport(__game.anchors.byId('home/'+k).land)", key)
            page.wait_for_function("__slime.grounded", timeout=15000)
            page.wait_for_timeout(350)

        def land_atlas(key):
            page.evaluate("k=>{const a=__game.atlas;a.move(a.terrain.sites.find(s=>s.p.key===k).land)}", key)
            page.wait_for_function("__slime.grounded", timeout=15000)
            page.wait_for_timeout(350)

        def ledger():
            return page.evaluate("""()=>{const life=__game.save.data.life;
            return {coins:life.coins,earned:life.earnedShells,anchor:life.wallet?.totalBySource.anchor,
              hud:Number(__game.life.coins.textContent), entries:life.wallet?.recent.filter(x=>x.source==='anchor').length};}""")

        def check_toast(file):
            toast = "+5 shells" if lang == "en" else "贝壳 +5"
            page.locator(".toast.show").filter(has_text=toast).wait_for(timeout=6500)
            page.screenshot(path=out / f"{file}-{lang}.jpg", quality=90)

        go("/")
        start = balance()
        land_island("gate")
        land_island("marsh")
        assert balance() == start, ledger()
        land_island("park")
        page.wait_for_function("__game.anchors.unlocked('home/park')")
        check_toast("island")
        island = ledger()
        assert island["coins"] == island["hud"] == start + 5 and island["anchor"] == 5, island
        land_island("park")
        assert ledger() == island

        go("/?city=beijing")
        page.wait_for_function("__game.atlas.active && !__game.atlas.loading && __game.atlas.region.id.endsWith('/beijing')",
                               timeout=200000)
        land_atlas("gate")
        land_atlas("beacon-2")
        assert ledger() == island
        land_atlas("beacon-1")
        page.wait_for_function("k=>__game.atlas.data.lit.includes(k)", arg=new_atlas)
        check_toast("atlas")
        atlas = ledger()
        assert atlas["coins"] == atlas["hud"] == start + 10 and atlas["anchor"] == 10 and atlas["entries"] == 2, atlas
        land_atlas("beacon-1")
        assert ledger() == atlas
        go("/?city=beijing")
        page.wait_for_function("__game.atlas.active && !__game.atlas.loading && __game.atlas.region.id.endsWith('/beijing')",
                               timeout=200000)
        land_atlas("beacon-1")
        assert ledger() == atlas
        for w, h in [(390, 844), (844, 390)]:
            page.set_viewport_size({"width": w, "height": h})
            if w < h:
                page.locator('[data-act="guide"]:visible').tap()
            else:
                page.keyboard.press("F1")
            dialog = page.locator("dialog.wa-book[open]")
            info = dialog.get_by_text("earns 5 shells" if lang == "en" else "获得 5 贝壳", exact=False)
            info.scroll_into_view_if_needed()
            assert info.is_visible()
            page.keyboard.press("F1")
            dialog.wait_for(state="hidden")
        rows[lang] = {"start": start, "island": island, "atlas": atlas}
        print(lang, rows[lang], flush=True)
        assert not errors, errors
        page.close()
    browser.close()
(out / "results.json").write_text(json.dumps(rows, indent=2), encoding="utf8")
