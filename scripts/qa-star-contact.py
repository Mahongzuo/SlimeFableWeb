"""Isolated production route. No desktop input or pointer lock."""

import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

side = sys.argv[1]
out = Path("qa/evidence/star-contact") / side
if side == "gallery":
    root = out.parent
    read = lambda path: json.loads((root / path).read_text(encoding="utf8"))
    worlds = read("measure.json")
    html = """<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>凝露星旅 · 接地与浮游</title>
    <style>body{margin:auto;padding:4vw;max-width:1320px;background:#10262d;color:#f6f4e6;font:16px/1.7 system-ui}a{color:#8fe5cb}img{width:100%;border-radius:8px}section{display:grid;grid-template-columns:1fr 1fr;gap:1em}h2{margin-top:2em;border-top:1px solid #64818a;padding-top:1em}table{width:100%;text-align:right;border-collapse:collapse}td,th{padding:.4em;border-bottom:1px solid #34535a}td:first-child{text-align:left}small{color:#b6d6d4}</style>
    <h1>凝露星旅 · 接地与浮游</h1><p>独立浏览器实机对照。每组左侧为修复前，右侧为修复后。使用相同星球、定位和镜头输入，地表高度与镜头避让会改变构图。点击图片查看原图。</p>
    <p><a href="#results">三十星测量</a>　<a href="#touch">触屏与帮助</a>　<a href="measure.json">原始地形采样</a></p>"""

    def pair(a, b):
        return (
            "<section>"
            + "".join(
                f'<a href="{x}"><img loading="lazy" src="{x}"></a>' for x in (a, b)
            )
            + "</section>"
        )

    for pid in ["sun", "jiangnan", "fjord", "jade", "ice", "clover"]:
        row = read(f"after/{pid}.json")
        html += f"<h2>{row['name']}</h2><p>静浮露出 {row['float'][2]:.1%}，快游露出 {row['fast'][3]:.1%}，返回水面后露出 {row['return'][2]:.1%}。</p>"
        if pid in ("jiangnan", "fjord"):
            html += f'<p>此处为陡壁。新版会沿壁滑落，前后镜头中的实际落点会变化。<a href="after/{pid}-settled.jpg">原机位追踪</a></p>'
            html += (
                "<h3>从坡下观察滑落与最终位置</h3>"
                + pair(f"cliff/{pid}-slide.jpg", f"cliff/{pid}-rest.jpg")
                + f'<a href="cliff/{pid}-side.jpg">低机位侧视</a>'
            )
        for key, label in [
            ("fast", "按住 Shift 移动半秒"),
            ("float", "静浮"),
            ("dive", "主动下潜"),
            ("return", "松开后重新浮起"),
            ("land", "地面接触"),
            ("low", "同一位置低机位"),
            ("spread", "摊开"),
        ]:
            html += (
                "<h3>"
                + label
                + "</h3>"
                + pair(f"before/{pid}-{key}.jpg", f"after/{pid}-{key}.jpg")
            )
    html += "<h2>向阳星上岸与跑步入水 · 修复后</h2>" + pair(
        "after/sun-bank.jpg", "after/sun-entry.jpg"
    )
    html += (
        '<h2 id="touch">触屏与帮助 · 修复后</h2>'
        + pair("touch/sun-wide.jpg", "touch/sun-wide-help.jpg")
        + pair("touch/sun-tall.jpg", "touch/sun-tall-help.jpg")
    )
    html += '<h2 id="results">三十星测量</h2><p>地形误差来自基础地表三角形重心。身体穿入取站立与摊开网格的顶点和面心抽样最大值。浮游数据来自生产版标准水域。结果只代表受测位置。</p><table><tr><th>星球<th>地表误差 mm<th>身体穿入 cm<th>快游露出<th>潜水新增波纹</tr>'
    for row in worlds:
        pid = row["id"]
        route = read(f"routes/{pid}.json")
        html += f"<tr><td><a href='routes/{pid}.json'>{row['name']}</a><td>{row['after']*1000:.4f}<td>{100*max(row['penetration'],row['interior']):.2f}<td>{route['fast']:.1%}<td>{route['extra']}</tr>"
    (root / "index.html").write_text(html + "</table></html>", encoding="utf8")
    sys.exit()
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--enable-webgl", "--use-gl=angle", "--ignore-gpu-blocklist"],
    )
    c = b.new_context(
        viewport={"width": 1120, "height": 680}, has_touch=side == "touch"
    )
    c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p = c.new_page()
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.on(
        "console",
        lambda m: (
            errors.append([m.text[:500], m.location]) if m.type == "error" else None
        ),
    )
    p.set_default_timeout(90000)
    p.goto("http://127.0.0.1:5180/?date=0925", wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'")
    close = p.locator("dialog[open] [data-action=close]")
    if close.count():
        close.first.click()
    e = p.evaluate
    e(
        """async()=>{Object.assign(window,{a:__app,v:__game.stars});await v.pad.ready;__game.graphics.set('medium');a.renderer.setAnimationLoop(null);
 window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(1/30);await new Promise(r=>setTimeout(r,22))}};
 window.__homeCalib?.setInstantExposure(true);await draw()}"""
    )
    ids = sys.argv[2:]
    if side == "routes":
        ids = ids or [
            row["id"]
            for row in json.loads(
                (out.parent / "measure.json").read_text(encoding="utf8")
            )
        ]
        p.set_viewport_size(dict(width=800, height=500))
        e(
            "window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(1/30);await new Promise(r=>setTimeout(r,12))}}"
        )
    for pid in ids or ["sun", "jiangnan", "fjord", "jade", "ice", "clover"]:

        def shot(name):
            p.screenshot(path=str(out / f"{pid}-{name}.jpg"), quality=91)

        e(
            """async id=>{v.open();v.atlasUI.open(id);let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset);v.elapsed=5.99;await draw(9);
  Object.assign(window,{w:v.walker,h:v.walker.ground});v.zoom=3.3;v.pitch=.2;v.yaw=0;await draw(10)}""",
            pid,
        )
        data = {
            "name": e("h.p.name"),
            "build": e(
                "performance.getEntriesByType('resource').map(x=>x.name).find(x=>x.includes('/home-')&&x.endsWith('.js'))"
            ),
        }
        if side == "touch":
            p.set_default_timeout(12000)
            for mode, width, height in [("wide", 844, 390), ("tall", 390, 844)]:
                p.set_viewport_size(dict(width=width, height=height))
                e("w.reset(h.at(11,-18));v.zoom=2.9;draw(24)")
                print(
                    e(
                        "[...document.querySelectorAll('.form-jump')].map(b=>{let r=b.getBoundingClientRect();return [b.outerHTML.slice(0,150),document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,150)]})"
                    ),
                    flush=True,
                )
                shot(mode)
                start = e("w.n.toArray()")
                if mode == "wide":
                    p.keyboard.press("F1")
                else:
                    p.locator(".hud [data-act=guide]:visible").first.tap()
                panel = p.locator(".guide-modal")
                panel.wait_for()
                assert (
                    "快游" in panel.inner_text() or "swim faster" in panel.inner_text()
                )
                panel.locator(".g-scroll").evaluate("el=>el.scrollTop=el.scrollHeight")
                shot(mode + "-help")
                panel.locator("[data-act=close]").last.tap()
                assert e("w.n.toArray()") == start
                client = c.new_cdp_session(p)

                def hold(selector, steps, stick=False):
                    box = p.locator(selector + ":visible").first.bounding_box()
                    point = dict(
                        x=box["x"] + box["width"] * 0.5,
                        y=box["y"] + box["height"] * 0.5,
                    )
                    client.send(
                        "Input.dispatchTouchEvent",
                        dict(type="touchStart", touchPoints=[point]),
                    )
                    if stick:
                        point["y"] -= box["height"] * 0.48
                        client.send(
                            "Input.dispatchTouchEvent",
                            dict(type="touchMove", touchPoints=[point]),
                        )
                    e(f"draw({steps})")
                    value = e("[w.alt,w.speed,v.body.contact.exposed]")
                    client.send(
                        "Input.dispatchTouchEvent",
                        dict(type="touchEnd", touchPoints=[]),
                    )
                    return value

                fast = hold(".form-stick", 10, True)
                dive = hold(".planet-flatten", 14)
                rise = hold(".form-jump:not(.planet-flatten):not(.form-dash)", 17)
                print(mode, fast, dive, rise, flush=True)
                assert fast[1] > 4 and dive[0] < -0.65 and rise[0] > dive[0] + 0.4
                data[mode] = [fast, dive, rise]
                if mode == "wide":
                    # The planet menu hides the island language selector. Exercise
                    # its normal change handler without leaving this isolated save.
                    p.locator(".quick-menu [data-locale]").first.evaluate(
                        "el=>{el.value='en';el.dispatchEvent(new Event('change',{bubbles:true}))}"
                    )
                    p.wait_for_function("document.documentElement.lang==='en'")
            data["errors"] = errors
            (out / "touch.json").write_text(json.dumps(data, indent=2), encoding="utf8")
            break
        if side == "profile":
            data["profile"] = e(
                """async()=>{
              const surface=v.body.surface,fit=surface.fit,oldStep=v.body.step,oldFloor=h.floor;
              const results=[];
              let ms=0,body=0,calls=0;
              h.floor=function(...args){calls++;return oldFloor.apply(this,args)};
              v.body.step=function(...args){let t=performance.now();oldStep.apply(this,args);body+=performance.now()-t};
              for(const enabled of [true,false,true]){
                surface.fit=function(...args){let t=performance.now();if(enabled)fit.apply(this,args);ms+=performance.now()-t};
                let frames=[],prev;w.reset();
                for(let i=0;i<210;i++){
                  let t=await new Promise(requestAnimationFrame);
                  if(i%45===0){v.keys.clear();v.keys.add(i%90?'KeyS':'KeyW')}
                  ms=body=calls=0;let start=performance.now();a.step(1/60);
                  if(i>=30)frames.push([t-prev,performance.now()-start,ms,body,calls]);prev=t
                }
                results.push({enabled,frames})
              }
              return results
            }"""
            )
            (out / "sun.json").write_text(json.dumps(data), encoding="utf8")
            break
        if side == "cliff":
            data["start"] = e(
                """async id=>{
              const n=w.n.clone().fromArray(id==='fjord'?[.140891,-.974956,.172076]:[.248004,-.459797,-.85269]).normalize();
              w.reset(n);const normal=n.clone();h.meshGround.height(n,normal);
              normal.applyQuaternion(w.q.clone().invert());v.yaw=Math.atan2(normal.x,normal.z);v.pitch=.18;v.zoom=3.2;
              let start=w.alt;await draw(18);return [start,w.alt]
            }""",
                pid,
            )
            shot("slide")
            data["end"] = e(
                """async()=>{
              for(let i=0;i<35;i++){
                const pos=w.n.clone();await draw(18);
                if((w.grounded||w.wet)&&pos.distanceTo(w.n)*h.r<.001)break
              }
              v.pitch=.38;await draw(5);
              return [w.alt,h.floor(w.n),w.grounded,w.wet,w.n.toArray()]
            }"""
            )
            shot("rest")
            e("v.yaw+=.65;v.pitch=.06;draw(6)")
            shot("side")
            print(pid, data, flush=True)
            (out / f"{pid}.json").write_text(
                json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
            )
            e("v.home();draw(2)")
            continue
        if side == "routes":
            data.update(
                e(
                    """async()=>{
     w.reset(h.at(11,-18));await draw(15);let f=v.body.contact.exposed;
     v.keys.add('ShiftLeft');v.keys.add('KeyW');await draw(9);
     let fast=v.body.contact.exposed,speed=w.speed;
     v.keys.clear();v.keys.add('KeyC');await draw(13);
     let start=v.fx.ripples.count;await draw(6);
     let submerged=v.body.contact.submerged,extra=v.fx.ripples.count-start;
     v.keys.clear();await draw(38);
     let end=v.body.contact.exposed,emitted=v.fx.ripples.count-start;
     w.reset();w.dash();v.keys.add('KeyW');await draw(7);v.keys.add('Space');await draw(4);v.keys.clear();await draw(43);
     for(let i=0;i<12&&!w.grounded&&!w.wet;i++)await draw(10);
     return {f,fast,speed,submerged,extra,end,emitted,grounded:w.grounded,wet:w.wet,clearance:w.alt-h.floor(w.n),error:v.body.error}
    }"""
                )
            )
            data["errors"] = errors.copy()
            (out / f"{pid}.json").write_text(
                json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
            )
            print(pid, {k: v for k, v in data.items() if k != "errors"}, flush=True)
            assert all(0.55 <= data[key] <= 0.65 for key in ("f", "fast", "end")), data
            assert (
                data["speed"] > 4
                and data["submerged"]
                and data["extra"] == 0
                and data["emitted"] >= 1
                and (data["grounded"] or data["wet"])
                and data["clearance"] >= -0.01
                and not data["error"]
            ), data
            e("v.home();draw(2)")
            continue
        if pid == "sun":
            route = """async()=>{let frames=[],prev;w.reset();v.keys.add('KeyW');for(let i=0;i<210;i++){let t=await new Promise(requestAnimationFrame);if(i>=30)frames.push(t-prev);prev=t;if(i%45===0){v.keys.delete('KeyW');v.keys.delete('KeyS');v.keys.add(i%90?'KeyS':'KeyW')}a.step(1/60)}v.keys.clear();return frames}"""
            if side == "perf":
                data["runs"] = [e(route) for _ in range(3)]
                data["errors"] = errors.copy()
                (out / "sun.json").write_text(
                    json.dumps(data, indent=2), encoding="utf8"
                )
                break
            data["frames"] = e(route)
        e(
            """async()=>{let n=({sun:[.214251,.665935,-.714582],jiangnan:[.248004,-.459797,-.85269],fjord:[.140891,-.974956,.172076]})[h.p.id];w.reset(n?w.n.clone().fromArray(n).normalize():h.at(0,4));v.pitch=.34;await draw(18)}"""
        )
        data["land"] = e("[w.alt,w.grounded,h.floor(w.n),w.n.toArray()]")
        shot("land")
        e("v.pitch=.04;v.yaw+=1.6;draw(6)")
        shot("low")
        e("v.keys.add('KeyC');draw(17)")
        shot("spread")
        if side == "after" and pid in ("jiangnan", "fjord"):
            e("v.keys.clear();v.pitch=.35;v.yaw+=1.5;draw(75)")
            data["settled"] = e("[w.alt,w.grounded,h.floor(w.n),w.n.toArray()]")
            shot("settled")
        e(
            "v.keys.clear();w.reset(h.at(11,-18));v.pitch=.12;v.yaw=0;v.zoom=2.6;draw(38)"
        )
        shot("float")
        data["float"] = e("[w.alt,w.floatDepth,v.body.contact?.exposed,v.body.error]")
        e("v.keys.add('KeyW');v.keys.add('ShiftLeft');draw(15)")
        shot("fast")
        data["fast"] = e("[w.alt,w.wet,w.speed,v.body.contact?.exposed]")
        e("v.keys.clear();v.keys.add('KeyC');v.pitch=-.21;draw(15)")
        shot("dive")
        data["dive"] = e("[w.alt,w.wet,v.body.contact?.touching]")
        e("v.keys.clear();v.pitch=.23;draw(45)")
        shot("return")
        data["return"] = e("[w.alt,w.wet,v.body.contact?.exposed]")
        if side == "after" and pid == "sun":
            e("w.reset(h.at(12.6,5));v.yaw=0;v.pitch=.32;v.zoom=4;draw(15)")
            e("v.keys.add('KeyA');draw(74)")
            data["bank"] = e("[w.wet,w.grounded,w.alt]")
            shot("bank")
            e("v.keys.clear();v.keys.add('ShiftLeft');v.keys.add('KeyD');draw(33)")
            data["entry"] = e("[w.wet,w.alt,v.body.contact.exposed]")
            shot("entry")
            e("v.keys.clear()")
        data["errors"] = errors.copy()
        (out / f"{pid}.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
        )
        print(pid, {k: v for k, v in data.items() if k != "frames"}, flush=True)
        e("v.home();draw(2)")
    b.close()
    if any("/favicon.ico" not in str(err) for err in errors):
        raise RuntimeError(errors[:5])
