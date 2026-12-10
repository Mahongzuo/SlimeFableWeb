"""Independent read-only upstream HTML vs shipped r180 scene adapter at identical poses."""

from pathlib import Path
import base64, sys, json, hashlib
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
source = Path("../Gamedemo/world-slices-xl/generations/sonnet-5.6-next-new-checkpoint")
base = sys.argv[1].rstrip("/")
init = "Element.prototype.requestPointerLock=()=>Promise.resolve()"
capture = """spec=>{window.debugView(spec);const c=document.createElement('canvas');c.width=1280;c.height=720;c.getContext('2d').drawImage(document.querySelector('#c'),0,0,c.width,c.height);return c.toDataURL('image/webp',.94).split(',')[1]}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    for n in map(int, sys.argv[2:] or range(1, 6)):
        html = source / ("world-slices-xl" + ("" if n == 1 else "-vol" + str(n)) + ".html")
        specs = []
        for f in Path("src/world-atlas/series/world-slices").glob(f"vol0{n}-*/regions/*/region.ts"):
            data = json.JSONDecoder().raw_decode("{" + f.read_text(encoding="utf8").split("...{", 1)[1])[0]
            specs.append(dict(w=data["i"], p=data["eye"], l=data["target"], t=20, fov=50))
        assert len(specs) == 8
        hashes = {}
        for side in ["original", "adapter"]:
            p = b.new_page(viewport=dict(width=1920, height=1080))
            p.add_init_script(init)
            p.on("pageerror", lambda e: print("ERROR", str(e)[:300], flush=True))
            if side == "original":
                p.route(
                    "**/reference.html*", lambda route: route.fulfill(path=html, content_type="text/html")
                )
                p.goto(base + "/reference.html?render", wait_until="domcontentloaded")
                p.wait_for_function('typeof window.debugView==="function"', timeout=240000)
                frame = p
            else:
                p.route(
                    "**/compare.html",
                    lambda route: route.fulfill(
                        body='<iframe style="border:0;width:1920px;height:1080px"></iframe>',
                        content_type="text/html",
                    ),
                )
                p.goto(base + "/compare.html")
                p.evaluate(
                    """async n=>{const m=await import('/atlas/vol'+n+'.js');window.st=await m.mount(document.querySelector('iframe'),false)}""",
                    n,
                )
                frame = p.frames[1]
            for spec in specs:
                raw = base64.b64decode(frame.evaluate(capture, spec))
                assert len(raw) > 5000, (side, n, spec)
                (out / f"{side}-{n}-{spec['w']}.webp").write_bytes(raw)
                hashes.setdefault(spec["w"], {})[side] = hashlib.sha256(raw).hexdigest()
            print(side, n, len(specs), flush=True)
            p.close()
        (out / f"reference-{n}.json").write_text(
            json.dumps(
                dict(source=hashlib.sha256(html.read_bytes()).hexdigest(), poses=specs, images=hashes),
                indent=2,
            )
        )
    b.close()
