"""Capture the live HUD with controlled frame timing and a guaranteed giant roll in the isolated QA profile."""

from pathlib import Path
import subprocess, json
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/meadow-fixes")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1280, "height": 720}, has_touch=True)
    p.add_init_script(
        "Element.prototype.requestPointerLock=()=>Promise.resolve();Object.defineProperty(navigator,'locks',{value:undefined})"
    )
    errors = []
    p.on("pageerror", lambda ex: errors.append(str(ex)))
    p.goto("http://127.0.0.1:5190/?meadow=island", wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    e = p.evaluate
    e(
        """()=>{document.querySelectorAll('#orchard-preview button')[6].click();__slime.yaw=Math.PI+1.44;__slime.arm=5.25;window.l=__game.save.data.life;window.id='farm-1-0';Object.assign(l.plots[id],{pollinated:true,fertility:1});__game.save.write()}"""
    )
    p.locator("#crop-boost").wait_for(timeout=10000)
    p.wait_for_timeout(1300)
    e(
        """()=>{const base=performance.now(),epoch=Date.now();let now=0;
 __app.renderer.setAnimationLoop(null);window.jobs=[];performance.now=()=>base+now;Date.now=()=>epoch+now;
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>fn.name==='frame' || fn.toString().includes('1050')?jobs.push(fn):raf(fn);
 window.frame=i=>{now=i*1000/24;for(const fn of jobs.splice(0))fn(base+now);__app.step(1/24)};
 window.roll=Math.random;Math.random=()=>.045}"""
    )
    proc = subprocess.Popen(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "image2pipe",
            "-framerate",
            "24",
            "-vcodec",
            "mjpeg",
            "-i",
            "pipe:0",
            "-c:v",
            "libx264",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(out / "boost.mp4"),
        ],
        stdin=subprocess.PIPE,
    )
    try:
        for i in range(118):
            if i == 23:
                p.locator("#crop-boost").click(timeout=5000)
                p.wait_for_function("l.dailyCropBoost?.used===1", polling=50, timeout=5000)
                assert e("l.plots[id].giantKg>0")
                e("Math.random=roll")
            if i == 92:
                p.keyboard.press("f")
            e("frame(" + str(i) + ")")
            if i in (24, 30, 35, 41, 60):
                print(
                    i,
                    e(
                        """()=>{const g=__game.farmRegistry.plots.get(id).group,d=g.children.find(o=>o.count===76);return {jobs:jobs.length,particles:d?.instanceMatrix.array.slice(0,16).join(','),parent:g.parent?.name,children:g.children.length}}"""
                    ),
                    flush=True,
                )
            img = p.screenshot(type="jpeg", quality=94)
            if i in [21, 35, 41, 72, 112]:
                (out / ("giant-" + str(i) + ".jpg")).write_bytes(img)
            proc.stdin.write(img)
        assert e("!l.plots[id]&&l.dailyCropBoost.used===1")
        assert not errors, errors
        print("PASS IDB fallback, giant, manual harvest")
    finally:
        proc.stdin.close()
        assert proc.wait() == 0
        b.close()
