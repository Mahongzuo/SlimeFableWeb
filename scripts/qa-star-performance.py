"""Measure real animation frames, including the transitions, with a fresh isolated save."""

import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / "qa/evidence"
tag = sys.argv[1]
url = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:5180/"
index = int(sys.argv[3]) if len(sys.argv) > 3 else 0
errors = []
missing = []
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
    )
    p = b.new_page(viewport=dict(width=1440, height=900))
    workers = []
    p.on("worker", lambda w: workers.append(w.url.split("/")[-1]))
    p.on(
        "pageerror",
        lambda e: (print("page error", e, flush=True), errors.append(str(e))),
    )
    p.on(
        "console",
        lambda m: (
            print(m.text[:360], m.location.get("url", ""), flush=True)
            if m.type == "error"
            or "Star terrain worker" in m.text
            or m.text.startswith("phase ")
            else None
        ),
    )
    p.on(
        "console",
        lambda m: (
            errors.append(m.text)
            if "Star terrain worker unavailable" in m.text
            else None
        ),
    )
    p.on("response", lambda r: missing.append(r.url) if r.status >= 400 else None)
    p.on(
        "console",
        lambda m: (
            errors.append(m.text[:600])
            if m.type == "error" and "Failed to load resource" not in m.text
            else None
        ),
    )
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))"""
    )
    p.goto(url, wait_until="domcontentloaded")
    wait = lambda s: p.wait_for_function(s, timeout=180000)
    wait("window.__slime?.ready&&__game.state==='play'")
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """async()=>{window.v=__game.stars;await v.pad.ready;window.framesLog=[];window.eventsLog=[];window.slow=[];
        const r=__app.renderer, gl=r.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
        window.meta={build:document.querySelector('script[type=module][src]').src,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
        const phase=v.phaseTo.bind(v);v.phaseTo=s=>{console.log("phase "+s);eventsLog.push([s,performance.now()]);return phase(s)};
        let last=performance.now(),prev='start',calls=0,tris=0;
        const update=r.info.update;r.info.update=(...args)=>{const n=r.info.render.triangles;update(...args);calls++;tris+=r.info.render.triangles-n};
        function tick(){const now=performance.now();if(now-last>70)slow.push([prev,+v.elapsed.toFixed(2),Math.round(now-last),r.info.programs.length]);framesLog.push([prev,now-last,calls,tris]);calls=tris=0;last=now;
          prev=v.phase==='launch'&&v.elapsed>=7.35?'warp':v.phase;requestAnimationFrame(tick)}
        tick();v.open();await v.action('go')}"""
    )
    wait("v.phase==='chart'||v.phase==='error'")
    assert e("v.chart.length===30"), e("v.error")
    p.wait_for_timeout(1200)
    e("i=>v.fly(i)", index)
    wait("v.phase==='walk'||v.phase==='error'")
    assert e("v.phase==='walk'"), e("v.error")
    wait("v.body?.frame?.count>0 && framesLog.filter(x=>x[0]==='walk').length>=90")
    data = e(
        "({meta,eventsLog,framesLog,slow,id:v.walker.ground.p.id,fluid:v.body.frame.count})"
    )
    rows = data.pop("framesLog")
    data["workers"] = workers
    data["errors"] = errors
    data["httpErrors"] = missing
    for phase in dict.fromkeys(r[0] for r in rows):
        group = [r for r in rows if r[0] == phase]

        def pct(col, q):
            return round(sorted(r[col] for r in group)[int((len(group) - 1) * q)], 1)

        data[phase] = dict(
            n=len(group),
            median=pct(1, 0.5),
            p95=pct(1, 0.95),
            worst=pct(1, 1),
            over50=sum(r[1] > 50 for r in group),
            calls=pct(2, 0.5),
            triangles=pct(3, 0.5),
        )
    times = dict(data["eventsLog"])
    data["selectionToWalkMs"] = round(times["walk"] - times["cruise"], 1)
    print("Timing complete", data["selectionToWalkMs"], flush=True)
    start = e("v.walker.n.toArray()")
    p.keyboard.down("w")
    p.wait_for_timeout(450)
    p.keyboard.up("w")
    assert e("v.walker.n.toArray()") != start and data["fluid"] > 0
    p.screenshot(path=out / f"star-perf-{tag}.jpg", quality=90)
    p.keyboard.down("c")
    wait("v.body.frame?.spread>0.25")
    data["spread"] = e("v.body.frame.spread")
    p.keyboard.up("c")
    data["movement"] = True
    # Exercise cancellation outside the timed sample. No cancelled trip may
    # attach its late worker result, unlock a visit or leave controls bound.
    if "--cancel" in sys.argv:
        e("v.home()")
        visits = e("JSON.stringify(v.data.visits)")
        e("v.open();v.action('go')")
        wait("v.phase==='launch'")
        e("v.home()")
        e("v.open();v.action('go')")
        wait("v.phase==='launch'")
        e("v.action('chart')")
        wait("v.phase==='chart'")
        e("v.fly(2);v.home()")
        e("v.open();v.action('continue')")
        wait("v.phase==='landing'")
        e("v.home()")
        p.wait_for_timeout(1000)
        assert e(
            "v.phase==='home'&&!v.scene&&!v.body&&!v.field&&!v.landingField&&!v.chartJob&&!v.destinationJob&&!__slime.inputLock"
        )
        assert visits == e("JSON.stringify(v.data.visits)")
        data["cancelledWithoutVisit"] = ["launch", "cruise", "landing"]
    print(json.dumps(data, ensure_ascii=False, indent=2), flush=True)
    (out / f"star-perf-{tag}.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
    )
    b.close()
    assert not errors, errors
