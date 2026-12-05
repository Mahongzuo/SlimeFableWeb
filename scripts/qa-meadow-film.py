"""Record actual production frames at fixed simulation steps. Offline mix uses the game's cues."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile, subprocess, json, base64, time, sys

out = Path("qa/evidence/meadow")
out.mkdir(parents=True, exist_ok=True)
kind = sys.argv[1]
farm = kind == "flock"
human = kind == "chef"
mode = "sun" if farm else "island"
fps = 24
seconds = 11
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1280, "height": 720})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    p.on("pageerror", lambda e: (print(e, flush=True), errors.append(str(e))))
    p.goto("http://127.0.0.1:5180/?meadow=" + mode, wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    e = p.evaluate
    e(
        """()=>{Object.assign(window,{g:__game,a:__app,l:__game.save.data.life,v:__game.stars,nav:i=>document.querySelectorAll('#orchard-preview button')[i].click(),act:k=>document.querySelector('[data-m="'+k+'"]').click()})}"""
    )
    p.wait_for_timeout(1400)
    if human:
        e("nav(3)")
        p.wait_for_function("!!g.forms.cookingActor", timeout=60000)
        p.wait_for_timeout(1800)
    e("nav(1)" if farm else "nav(2)")
    p.wait_for_timeout(1300)
    p.add_style_tag(
        content="body.meal-open .history-map-hud,#meal header{display:none!important}"
        + ("#meal section{display:none!important}" if farm else "")
    )
    if farm:
        e(
            """()=>{const a=document.createElement('div');a.id='caption';a.style.cssText='position:fixed;bottom:6%;left:50%;transform:translateX(-50%);padding:12px 26px;color:#fff8dd;background:#204639dc;border-radius:20px;font:600 21px system-ui';document.querySelector('#meal').append(a);window.filmCaption=a;window.pen=Object.values(l.meadow.pens).find(c=>c.birds.length);pen.birds=pen.birds.slice(0,3);pen.birds.forEach(b=>{b.age=0;b.eggs=0;b.bond=1});pen.feed=pen.water=60000000}"""
        )
    else:
        e("act('recipe/food-" + ("tomato-egg" if human else "chicken-corn") + "')")
    pcm = e(
        """async farm=>{const ctx=new OfflineAudioContext(1,48000*11,48000);for(const [at,beat] of farm?[[.3,'鸡'],[3.5,'鸡'],[7.3,'鸡'],[9.5,'鸡']]:[[1.65,'切配'],[3.15,'下锅'],[4.15,'掌勺'],[6.65,'揭盖'],[7.65,'装盘']])meadowScore(ctx,ctx.destination,at,beat,!!__game.forms.cookingActor);const a=(await ctx.startRendering()).getChannelData(0),v=new Uint8Array(Int16Array.from(a,x=>Math.max(-32767,Math.min(32767,x*57000))).buffer);let s='';for(let i=0;i<v.length;i+=16000)s+=String.fromCharCode(...v.subarray(i,i+16000));return btoa(s)}""",
        farm,
    )
    audio = Path(tmp) / "mix.pcm"
    audio.write_bytes(base64.b64decode(pcm))
    e(
        """()=>{a.renderer.setAnimationLoop(null);const start=Date.now(),base=performance.now();window.ms=0;Date.now=()=>start+ms;performance.now=()=>base+ms}"""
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
            str(fps),
            "-vcodec",
            "mjpeg",
            "-i",
            "pipe:0",
            "-f",
            "s16le",
            "-ar",
            "48000",
            "-ac",
            "1",
            "-i",
            str(audio),
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            str(out / (kind + ".mp4")),
        ],
        stdin=subprocess.PIPE,
    )
    try:
        for i in range(seconds * fps):
            e(
                """([i,farm])=>{ms=i*1000/24;
    if(farm){
     if(i===67||i===121||i===169||i===220)pen.at-=[8,8,8,16][[67,121,169,220].indexOf(i)]*60000;
     if(i===178)act('breed');if(i===224){act('help');act('help');act('hatch')}
     document.querySelector('#meal').append(filmCaption);filmCaption.textContent='向阳星   /   '+(i<67?'幼鸡入舍':i<121?'成长中的小鸡':i<169?'成年家鸡':i<224?'收蛋与孵化':'新幼鸡破壳')+'     ·     演示加速成长';
    }else{if(i===16)act('cook');if(i===146)act('heat')}
    a.step(1/24)
   }""",
                [i, farm],
            )
            buf = p.screenshot(type="jpeg", quality=93, timeout=25000)
            proc.stdin.write(buf)
            if i in [32, 84, 132, 160, 202, 241]:
                (out / (kind + "-" + str(i) + ".jpg")).write_bytes(buf)
            if i % 48 == 0:
                print(kind, i, flush=True)
    finally:
        proc.stdin.close()
        assert proc.wait() == 0
    assert not errors, errors
    if farm:
        assert e("pen.birds.length") == 4
    else:
        assert e("l.bag['food-" + ("tomato-egg" if human else "chicken-corn") + "']") >= 1
    b.close()
