"""Local production comparison. Run before, after, portrait, then gallery. Each capture uses isolated browser storage."""

import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ids = "sun daisy wheat clover honey jade jiangnan bamboo sakura ginkgo aegean coral nile travertine salt ice fjord shroom wisteria whale mercury venus mars io jupiter saturn uranus neptune pluto dream".split()
out = Path("qa/evidence/star-art-30")
views = ["landing", "walk", "landmark", "globe"]


def gallery():
    names = {
        pid: json.loads((out / "after" / f"{pid}.json").read_text(encoding="utf8"))[
            "name"
        ]
        for pid in ids
        if (out / "after" / f"{pid}.json").exists()
    }
    html = """<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>凝露星旅 · 实机对照</title>
    <style>body{background:#10242b;color:#f2ede2;font:16px/1.7 system-ui;margin:3% auto;padding:0 3%;max-width:1560px}
    img{width:49%;margin:.35%;border-radius:6px}h2{position:sticky;top:0;background:#162e36;padding:.5em}a{color:#9cdfcd;text-decoration:none}
    nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;margin:1.3em 0}nav img{width:100%;display:block;margin:0 0 .35em;aspect-ratio:112/68}nav a{text-align:center;display:inline-block;padding:.3em .7em;margin:.2em;background:#204049;border-radius:5px}small{font-size:14px;color:#bdccc9}h2 a{float:right;font-size:16px}
    section img{aspect-ratio:112/68}.touch img{width:64%;aspect-ratio:844/390;vertical-align:top}.touch img.tall{width:24%;aspect-ratio:390/844}.portrait{width:82%;display:block;margin:1em auto}section{margin-bottom:4em}@media(max-width:760px){nav{grid-template-columns:repeat(2,minmax(0,1fr))}.portrait{width:100%}}</style>
    <h1 id="top">凝露星旅 · 三十颗星球</h1><p>左右对照图均为中画质实机。左侧为原版，右侧为新版。点击图片可看原图。</p>
    <small>落地和移动沿用各自的游戏镜头。地标和整球采用相同取景参数，实际位置会受碰撞与遮挡避让影响。单幅风景图为新版另选机位，隐藏了操作界面。使用独立测试存档，落地动画已加速，地标取景使用定位。</small><nav>"""
    html += (
        "".join(
            f'<a href="#{pid}"><img src="after/{pid}-landing.jpg" alt="">{name}</a>'
            for pid, name in names.items()
        )
        + "</nav>"
    )
    for pid, name in names.items():
        html += f'<section><h2 id="{pid}"><a href="#top">返回目录 ↑</a>{name}　<small>左 · 原版　 /　 右 · 新版</small></h2>'
        portrait = f"portrait/{pid}-vista.jpg"
        if (out / portrait).exists():
            html += f'<a href="{portrait}"><img class="portrait" loading="lazy" src="{portrait}"></a>'
        for view, label in zip(views, ["落地", "移动转向", "地标取景", "整球"]):
            html += "<div>" + label + "</div>"
            for side in ["before", "after"]:
                path = f"{side}/{pid}-{view}.jpg"
                html += f'<a href="{path}"><img loading="lazy" src="{path}"></a>'
        if (out / "after" / f"{pid}-low.jpg").exists():
            html += "<div>新版补查 · 低机位与转向</div>"
            for angle in ["low", "reverse"]:
                path = f"after/{pid}-{angle}.jpg"
                html += f'<a href="{path}"><img loading="lazy" src="{path}"></a>'
        if (out / "touch" / f"{pid}-tall.jpg").exists():
            html += f'<div class="touch">触屏尺寸模拟 · 横屏与竖屏<br><img loading="lazy" src="touch/{pid}-wide.jpg"><img class="tall" loading="lazy" src="touch/{pid}-tall.jpg"></div>'
        html += "</section>"
    (out / "index.html").write_text(html + "</html>", encoding="utf8")


if __name__ == "__main__":
    side = sys.argv[1]
    if side == "gallery":
        gallery()
        sys.exit()
    folder = out / side
    folder.mkdir(parents=True, exist_ok=True)
    errors = []
    failures = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--enable-webgl", "--use-gl=angle", "--ignore-gpu-blocklist"],
        )
        c = b.new_context(viewport={"width": 1120, "height": 680})
        c.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        p = c.new_page()
        p.on(
            "response",
            lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None,
        )
        p.on("pageerror", lambda err: errors.append(str(err)))
        p.on(
            "console",
            lambda msg: (
                errors.append(msg.text + " " + str(msg.location))
                if msg.type == "error"
                else None
            ),
        )
        p.set_default_timeout(120000)
        p.goto("http://127.0.0.1:5180/?date=0925", wait_until="domcontentloaded")
        p.wait_for_function("window.__slime?.ready&&__game.state==='play'")
        if p.locator("dialog[open] [data-action=close]").count():
            p.locator("dialog[open] [data-action=close]").first.click()
        e = p.evaluate
        e(
            """async()=>{Object.assign(window,{a:__app,g:__game,v:__game.stars});await v.pad.ready;g.graphics.set('medium');a.renderer.setAnimationLoop(null);window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,23))}};window.__homeCalib?.setInstantExposure(true);await draw()}"""
        )
        for pid in sys.argv[2:] or ids:

            def shot(view):
                p.screenshot(path=str(folder / f"{pid}-{view}.jpg"), quality=91)

            status = e(
                """async id=>{v.open();v.atlasUI.open(id);let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset);if(v.phase!=='landing')return [v.phase,v.error];v.elapsed=5.99;await draw(9);return [v.phase,v.walker.ground.p.id]}""",
                pid,
            )
            assert status == ["walk", pid], status
            if side == "portrait":
                # The game still draws the world and character. Only hide the DOM overlay.
                e(
                    """async()=>{let w=v.walker,h=w.ground,f=h.features.find(x=>x.kind===h.p.landmark)||h.features[1];
                a.renderer.domElement.dataset.scenic='yes';
                const dock={ginkgo:[.25,14],bamboo:[.35,14],salt:[.52,17],mercury:[.29,14],aegean:[.31,14],sun:[.27,13],clover:[.43,16],honey:[.36,14],sakura:[.26,13],coral:[.54,17],travertine:[.61,18],ice:[.28,14],fjord:[.48,17],shroom:[.24,14],wisteria:[.18,13],whale:[.16,16],venus:[.38,15],io:[.32,14],saturn:[.16,15],uranus:[.21,16],neptune:[.17,16],pluto:[.25,14],dream:[.34,15]};
                if(dock[h.p.id]){[v.pitch,v.zoom]=dock[h.p.id];await draw(7);return}
                let candidates=[];
                for(let i=0;i<24;i++){
                  let theta=(i-12)*Math.PI/12,range=Math.max(5.4,f.size*.82);
                  let n=f.n.clone();n.x+=Math.sin(theta)*range/h.r;n.z+=Math.cos(theta)*range/h.r;n.normalize();
                  if(h.blocked(n)||h.floor(n)<.45)continue;
                  let d=n.clone().sub(f.n).normalize(),score=Math.cos(theta)*1.4;
                  for(let obj of [...h.trees,...h.features]){
                    if(obj===f||obj.block<.2)continue;
                    let off=obj.n.clone().sub(f.n).multiplyScalar(h.r),along=off.dot(d);
                    if(along<.1||along>range+11)continue;
                    let gap=off.addScaledVector(d,-along).length()-Math.max(obj.block,obj.size*.24);
                    score-=Math.max(0,2.3-gap)*(along>range?2.5:1);
                  }
                  candidates.push({n,score});
                }
                candidates.sort((a,b)=>b.score-a.score);
                if(candidates.length)w.reset(candidates[0].n);
                let d=w.n.clone().sub(f.n).applyQuaternion(w.q.clone().invert());
                v.yaw=Math.atan2(d.x,d.z);v.pitch=.18;v.zoom=Math.min(19,9+f.size*.60);
                await draw(9)}"""
                )
                p.screenshot(
                    path=str(folder / f"{pid}-vista.jpg"),
                    quality=94,
                    style="body *{visibility:hidden!important} canvas[data-scenic=yes]{visibility:visible!important}",
                )
                if pid in {
                    "jiangnan",
                    "ginkgo",
                    "shroom",
                    "io",
                    "saturn",
                    "whale",
                    "nile",
                }:
                    for frame in range(5):
                        e("v.yaw+=.012;v.pitch+=.004;draw(2)")
                        shot(f"orbit-{frame}")
                if pid in {"jiangnan", "shroom", "saturn"}:
                    e("v.action('dock');draw(3)")
                    for opened in [True, False]:
                        p.keyboard.press("F1")
                        e("draw(2)")
                        assert e("v.help") == opened, pid
                    assert e("v.phase==='walk' && v.distance()<6"), pid
                print(pid, str(errors)[:160], flush=True)
                (folder / f"{pid}.json").write_text(json.dumps(errors), encoding="utf8")
                failures.extend(
                    (pid, err) for err in errors if "/favicon.ico" not in err
                )
                errors.clear()
                e("v.home();draw(2)")
                continue
            shot("landing")
            e("a.renderer.info.reset();draw(1)")
            info = e(
                """()=>({name:v.walker.ground.p.name,yaw:v.yaw,vertices:v.body.frame.count,start:v.walker.n.toArray(),memory:a.renderer.info.memory,render:a.renderer.info.render,build:performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()).find(n=>/^home-.*js$/.test(n))})"""
            )
            start = time.perf_counter()
            e("v.native.stick[1]=-.8;draw(12)")
            e("v.native.stick[1]=0;v.yaw+=.38;draw(6)")
            info["sampleSeconds"] = time.perf_counter() - start
            info["end"] = e("v.walker.n.toArray()")
            assert info["vertices"] > 0 and info["start"] != info["end"], pid
            shot("walk")
            e(
                """()=>{let w=v.walker,h=w.ground,f=h.features.find(x=>x.kind===h.p.landmark)||h.features[1],n=f.n.clone(),s=Math.max(6,f.size*.95);n.z+=s/h.r;w.reset(n.normalize());let d=w.n.clone().sub(f.n).applyQuaternion(w.q.clone().invert());v.yaw=Math.atan2(d.x,d.z);v.pitch=.32;v.zoom=Math.min(12,6+s*.32);return draw(6)}"""
            )
            shot("landmark")
            if side == "after" and pid in {
                "jiangnan",
                "ginkgo",
                "shroom",
                "io",
                "saturn",
                "whale",
                "nile",
            }:
                e("v.pitch=.09;v.yaw-=.32;draw(4)")
                shot("low")
                e("v.pitch=.41;v.yaw+=.74;draw(4)")
                shot("reverse")
            e(
                "v.walker.reset();v.zoom=v.walker.ground.r*3.3;v.pitch=.43;v.yaw=.52;draw(6)"
            )
            shot("globe")
            if side == "after":
                status = e(
                    """async()=>{await v.action('dock');await draw(3);return [v.phase,v.distance(),v.body.frame.count]}"""
                )
                assert status[0] == "walk" and status[1] < 6 and status[2] > 0, status
                info["dock"] = status
            info["errors"] = errors.copy()
            failures.extend((pid, err) for err in errors if "/favicon.ico" not in err)
            errors.clear()
            (folder / f"{pid}.json").write_text(
                json.dumps(info, ensure_ascii=False, indent=2), encoding="utf8"
            )
            print(
                pid,
                info["vertices"],
                info["start"] != info["end"],
                str(info["errors"])[:180],
                flush=True,
            )
            e("v.home();draw(2)")
        b.close()
    if side in ("after", "portrait"):
        gallery()

    if failures:
        raise RuntimeError(str(failures)[:1600])
