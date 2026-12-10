"""Survey candidate approaches in a disposable browser. Only --apply writes region files."""

import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas/sites")
out.mkdir(exist_ok=True, parents=True)
if "--gallery" in sys.argv:
    from html import escape

    page = [
        """<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>云海圆盘 · 传送落点</title><style>
    body{background:#132331;color:#f5f2df;font:16px/1.6 system-ui;margin:3vw}
    article{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
    a{color:#93e6de;text-decoration:none}img{display:block;width:100%;border-radius:7px;margin-bottom:6px}
    small{display:block;color:#c0cbd2}nav{display:flex;gap:20px;flex-wrap:wrap}
    </style><h1>云海圆盘 · 传送落点</h1><p>五卷共 40 个主锚、120 个支锚。点击图片查看落地视角。坐标为扇区内的落脚位置，单位为米。</p>
    <nav>"""
        + "".join(f'<a href="#v{n}">第 {n} 卷</a>' for n in range(1, 6))
        + "</nav>"
    ]
    for title, samples in [
        ("日本主锚", [("japan-before.jpg", "原竹林落点"), ("../water/japan.jpg", "湖岸新落点")]),
        (
            "移动与水域",
            [
                ("../water/paving.jpg", "北京 · 石砖湿痕"),
                ("../water/swim.jpg", "杭州 · 游泳尾波"),
                ("../water/dive.jpg", "杭州 · 潜水"),
            ],
        ),
    ]:
        cards = [
            f'<a href="{image}"><img src="{image}" alt="{label}">{label}</a>'
            for image, label in samples
            if (out / image).exists()
        ]
        if cards:
            page.append(f"<h2>{title}</h2><article>" + "".join(cards) + "</article>")
    for n in range(1, 6):
        page.append(f'<h2 id="v{n}">第 {n} 卷</h2>')
        rows = json.loads((out.parent / f"vol{n}.json").read_text())
        assert len(rows) == 8
        for i, row in enumerate(rows):
            _, vol, slug = row["id"].split("/")
            path = next(
                Path("src/world-atlas/series/world-slices").glob(vol + "-*/regions/" + slug + "/anchors.ts")
            )
            points = json.loads(
                path.read_text(encoding="utf8").split("export default ")[1].split(" as const")[0]
            )
            region = path.with_name("region.ts").read_text(encoding="utf8")
            import re

            label = re.search(r'"zh"\s*:\s*"([^"]+)"', region)
            page.append(
                "<h3>" + escape(label[1] if label else slug) + " · " + escape(row["id"]) + "</h3><article>"
            )
            assert len(points) == len(row["anchors"])
            for j, (point, site) in enumerate(zip(points, row["anchors"])):
                image = f"arrival-{n}-{i}-{j}.jpg"
                assert (out / image).exists() and site["check"]["ok"] and point["key"] == site["key"]
                xyz = ", ".join(f"{v:.1f}" for v in site["land"])
                page.append(
                    f'<a href="{image}"><img loading="lazy" src="{image}">{escape(point["zh"])}<small>{xyz}</small></a>'
                )
            page.append("</article>")
    (out / "index.html").write_text("".join(page), encoding="utf8")
    sys.exit()
if "--apply" in sys.argv:
    for f in out.glob("vol*.json"):
        for row in json.loads(f.read_text()):
            _, vol, slug = row["id"].split("/")
            path = next(
                Path("src/world-atlas/series/world-slices").glob(vol + "-*/regions/" + slug + "/anchors.ts")
            )
            data = json.loads(
                path.read_text(encoding="utf8").split("export default ")[1].split(" as const")[0]
            )
            for p, q in zip(data, row["chosen"]):
                assert p["key"] == q["key"]
                if not q.get("fallback") and "approach" not in p:
                    p.update(q)
            path.write_text(
                "export default " + json.dumps(data, ensure_ascii=False, indent=2) + " as const\n",
                encoding="utf8",
            )
    sys.exit()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=900, height=600))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e("void(window.a=__game.atlas)")
    for n in map(int, sys.argv[2:] or range(1, 6)):
        rows = []
        for i in range(8):
            e(
                """async ([n,i])=>{a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0]);if(a.region!==r)throw Error('travel failed')}""",
                [n, i],
            )
            row = e(Path("scripts/atlas-sites.js").read_text())
            print(row, flush=True)
            rows.append(row)
            (out / f"vol{n}.json").write_text(json.dumps(rows, indent=2))
    b.close()
