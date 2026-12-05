"""Photograph the same planted island plot with the production renderer."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import base64

out = Path("qa/evidence/meadow")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1024, "height": 640})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("http://127.0.0.1:5180/?meadow=island", wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    p.wait_for_timeout(2600)
    p.add_style_tag(
        content="body *{visibility:hidden!important}canvas[data-stage]{visibility:visible!important}"
    )
    e = p.evaluate
    print(
        e(
            """()=>{const g=__game,a=__app,f=g.farmRegistry,l=g.save.data.life,id='farm-1-0',v=f.plots.get(id),{x,y,z}=v.spec,ctx=g.app.ctx;
 __slime.teleport([x+8,y+.35,z-3]);a.renderer.domElement.dataset.stage='1';window.eye=[2.6,3.12,-6.1];for(const id of ['farm-1-1','farm-1-2','farm-2-1'])l.plots[id]=null;
 ctx.onUpdate(()=>{const c=ctx.camera;c.position.set(x+eye[0],y+eye[1],z+eye[2]);c.lookAt(x,y+1.02,z);c.updateMatrixWorld()});
 window.view=(k,i)=>{let t=Date.now();l.plots[id]={crop:'seed-'+k,planted:t,wetFrom:t,watered:t+1200000,grown:[0,.12,.29,.52,.82,1,1,1][i]*(k==='corn'?9:6)*60000,ripeSince:i===6?t-90000000:t,giantKg:i===7?21:0};
 f.markAllDirty();f.update(1,g.player);f.update(1,g.player)};
 return [x,y,z,v.spec.width,v.spec.depth]}"""
        ),
        flush=True,
    )
    board = b.new_page(viewport={"width": 1536, "height": 800})
    board.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")

    def sheet(name, title, items, cols):
        html = (
            "<style>body{background:#fff8e8;color:#1b5147;font:600 25px system-ui;margin:32px}h1{font-size:35px}main{display:grid;gap:16px;grid-template-columns:repeat("
            + str(cols)
            + ",1fr)}img{width:100%;border-radius:12px;display:block;margin-bottom:6px}</style><h1>凝露岛　/　"
            + title
            + "</h1><main>"
        )
        for k, label in items:
            html += (
                '<div><img src="data:image/jpeg;base64,'
                + base64.b64encode((out / (k + ".jpg")).read_bytes()).decode()
                + '">'
                + label
                + "</div>"
            )
        board.set_content(html + "</main>")
        board.screenshot(path=out / (name + ".jpg"), quality=95, full_page=True)

    giants = []
    for k, n in [("corn", "玉米"), ("cabbage", "卷心菜"), ("tomato", "番茄")]:
        items = []
        for i, label in enumerate(
            ["播种", "萌芽", "幼苗", "生长", "孕育", "成熟", "枯萎"] + ([] if k == "tomato" else ["巨型"])
        ):
            e("view('" + k + "'," + str(i) + ")")
            p.wait_for_timeout(1050)
            key = "field-" + k + str(i)
            p.screenshot(path=out / (key + ".jpg"), quality=94)
            items.append((key, label))
            if k != "tomato" and i in (5, 7):
                giants.append((key, n + " · " + label))
        sheet("stages-" + k, n + "生长对照", items, 3)
    sheet("field-giants", "普通与巨型收成", giants, 2)
    e("view('corn',5)")
    for key, pos in [("low", [2, 0.65, -3.6]), ("far", [5, 8, -15]), ("side", [-3, 2, -3])]:
        e("eye=" + str(pos))
        p.wait_for_timeout(1050)
        p.screenshot(path=out / ("field-" + key + ".jpg"), quality=94)
    assert not errors, errors
    b.close()
