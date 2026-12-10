"""1080p frame intervals on a slow camera orbit. Heap excludes GPU allocations."""

from pathlib import Path
import sys, json, time
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome", headless=True, args=["--ignore-gpu-blocklist", "--enable-precise-memory-info"]
    )
    results = []
    for quality in ["medium", "high"]:
        p = b.new_page(viewport=dict(width=1920, height=1080), device_scale_factor=1)
        p.add_init_script(
            "Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'"
            + quality
            + "'}))"
        )
        p.goto(sys.argv[1], wait_until="domcontentloaded")
        p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=220000)
        later = p.get_by_text("暂时不养", exact=True)
        if later.is_visible():
            later.click()
        e = p.evaluate
        e("Object.assign(window,{a:__game.atlas,s:__slime})")
        session = p.context.new_cdp_session(p)

        def heap():
            session.send("HeapProfiler.collectGarbage")
            return round(e("performance.memory.usedJSHeapSize") / 1048576, 1)

        row = dict(quality=quality, beforeMiB=heap())
        start = time.monotonic()
        e(
            """async()=>{a.book.open();a.book.v=3;a.book.paint();a.book.dialog.querySelector('.wa-card').click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}"""
        )
        row["loadSeconds"] = round(time.monotonic() - start, 2)
        assert e("a.active&&a.region.i===0")
        row["gpu"] = e("a.frame.contentWindow.GPU")
        row["target"] = e("[a.stage.pipeline.w,a.stage.pipeline.h]")
        p.wait_for_timeout(4200)
        row.update(
            e(
                """async()=>{const times=[];for(let i=0;i<=360;i++){s.yaw+=Math.PI/300;times.push(await new Promise(requestAnimationFrame))}
   const dt=times.slice(61).map((x,i)=>x-times[i+60]).sort((a,b)=>a-b)
   return {samples:dt.length,fps:300000/(times[360]-times[60]),medianMs:dt[149],p95Ms:dt[284],p99Ms:dt[296],maxMs:dt[299]}}"""
            )
        )
        row["activeMiB"] = heap()
        e(
            "window.refs=[a.stage,a.stage.world,a.stage.world.terrain,a.local,a.frame].map(o=>new WeakRef(o));a.home()"
        )
        p.wait_for_timeout(2400)
        assert e("!a.active&&!document.querySelector('.wa-frame')")
        heap()
        p.wait_for_timeout(700)
        row["afterMiB"] = heap()
        row["retained"] = e("['stage','world','terrain','district','frame'].filter((_,i)=>refs[i].deref())")
        p.wait_for_timeout(12000)
        row["settledMiB"] = heap()
        row["stillRetained"] = e("['stage','world','terrain','district','frame'].filter((_,i)=>refs[i].deref())")
        results.append(row)
        print(row, flush=True)
        (out / "performance.json").write_text(json.dumps(results, indent=2))
        p.close()
    b.close()
