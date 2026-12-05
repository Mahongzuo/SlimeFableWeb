"""Production frames. Alternate cameras use the same simulation time."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, subprocess, base64, json

out = Path("qa/evidence/meadow-fixes")
out.mkdir(parents=True, exist_ok=True)
kind = sys.argv[1]
farm = kind == "coop"
probe = "probe" in sys.argv
star = "sun" in sys.argv
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 960, "height": 600})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    p.on("pageerror", lambda ex: (errors.append(str(ex)), print(ex, flush=True)))
    e = p.evaluate
    p.goto(
        "http://127.0.0.1:5180/?meadow=" + ("sun" if star else "island"),
        wait_until="domcontentloaded",
        timeout=120000,
    )
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    e(
        """()=>{Object.assign(window,{g:__game,a:__app,v:__game.stars,l:__game.save.data.life,nav:i=>document.querySelectorAll('#orchard-preview button')[i].click(),act:k=>document.querySelector('[data-m="'+k+'"]').click()})}"""
    )
    p.wait_for_timeout(1200)
    if not farm:
        e("nav(3)")
        p.wait_for_function("!!(v.field?.fight.forms??g.forms).cookingActor", timeout=60000)
        p.wait_for_timeout(1200)
    e("nav(1)" if farm else "nav(2)")
    p.wait_for_timeout(1200)
    if farm:
        e(
            """()=>{window.pen=Object.values(l.meadow.pens).find(c=>c.birds.length);act('buy');if(pen.birds.length!==6)throw Error('not full')}"""
        )
    else:
        e("act('recipe/food-" + ("chicken-corn" if kind == "soup" else "tomato-egg") + "')")
    e(
        """farm=>{a.renderer.setAnimationLoop(null);const start=Date.now(),base=performance.now();window.ms=0;Date.now=()=>start+ms;performance.now=()=>base+ms;
 const ctx=g.app.ctx,scene=v.scene??ctx.scene;window.angle=0;window.obj=null;scene.traverse(o=>{if(farm?o.name==='meadow-poultry'&&o.children.some(x=>x.name.startsWith('bird')):o.name==='meadow-kitchen'&&o.getObjectByName('step')?.visible)obj=o});
 if(!obj)throw Error('station not visible');
 const V=ctx.camera.position.constructor,pt=(x,y,z)=>obj.localToWorld(new V(x,y,z));
 window.cam=()=>{const c=v.field?v.camera:ctx.camera;
 const eye=farm?[[1,3.75,4.1],[3.45,2.48,1.6],[0,4,.6]][angle]:[[.45,2.18,2.48],[2.21,1.91,.25],[-1.88,2.12,-1.47]][angle];
 c.up.copy(pt(0,1,0).sub(pt(0,0,0)).normalize());c.position.copy(pt(...eye));c.lookAt(pt(0,farm?.54:1.53,0));c.updateMatrixWorld()};
 ctx.onUpdate(cam);
 window.stats={frames:0,build:document.querySelector('script[type=module][src]').src,minimumTorsoClearance:100,actions:{},maxBirds:0};
 function measure(){
 stats.frames++;
 if(farm){const flock=obj.children.filter(o=>o.name.startsWith('bird'));stats.maxBirds=Math.max(stats.maxBirds,flock.length);for(const o of flock)stats.actions[o.userData.action]=(stats.actions[o.userData.action]||0)+1;return}
 if(ms<80||ms>8940)return;
 const root=(v.field?.fight.forms??g.forms).cookingActor;
 const bone=n=>obj.worldToLocal(root.getObjectByName('mixamorig'+n).getWorldPosition(new V()));
 const w=bone('RightArm').distanceTo(bone('LeftArm'))/2;
 const guards=[[bone('Spine2').lerp(bone('Spine1'),.42),new V(w*.96,.19,w*.83)],[bone('Hips').lerp(bone('Spine1'),.53),new V(w,.21,w*.86)]];
 for(const side of ['Left','Right'])for(let j=0;j<=10;j++){
 const q=bone(side+'ForeArm').lerp(bone(side+'Hand'),j/10);
 for(const [center,r] of guards)stats.minimumTorsoClearance=Math.min(stats.minimumTorsoClearance,q.clone().sub(center).divide(r).length())
 }
 if(obj.getObjectByName('spoon').scale.y!==1)throw Error('stretched spoon')
 }
 window.snap=(i,view)=>{angle=view;ms=i;a.step(1/24);if(!view)measure();return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]}
 }""",
        farm,
    )
    if not farm:
        e("act('cook')")
    prefix = ("sun-" if star else "") + kind
    views = ["front"] if farm or star else ["front", "side", "rear"]
    procs = []
    fps = 24
    if not probe:
        for view in views:
            procs.append(
                subprocess.Popen(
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
                        "-c:v",
                        "libx264",
                        "-preset",
                        "fast",
                        "-crf",
                        "18",
                        "-pix_fmt",
                        "yuv420p",
                        "-movflags",
                        "+faststart",
                        str(out / (prefix + "-" + view + ".mp4")),
                    ],
                    stdin=subprocess.PIPE,
                )
            )
    try:
        count = 672 if farm else 240
        for i in range(count):
            ms = i * 1000 / fps * (5 if farm else 1)
            if farm and i == 42:
                e("pen.at-=24*60000")
            if farm and i == 460:
                e("act('confirm/'+pen.birds[1].id);act('ship/'+pen.birds[1].id)")
            if farm and i == 585:
                e("act('breed');if(!pen.nest)throw Error('no nest');pen.at-=16*60000")
            if farm and i == 616:
                e("act('hatch');if(pen.birds.length!==6)throw Error('no chick')")
            for j, view in enumerate(views):
                if probe and i % 12:
                    continue
                buf = base64.b64decode(e("snap(" + str(ms) + "," + str(j) + ")"))
                if not probe:
                    procs[j].stdin.write(buf)
                if i % 12 == 0 and (probe or i % 24 == 0):
                    (out / (prefix + "-" + view + "-" + str(i) + ".jpg")).write_bytes(buf)
            if i % 48 == 0:
                print(prefix, i, flush=True)
    finally:
        for proc in procs:
            proc.stdin.close()
            assert proc.wait() == 0
    stats = e("stats")
    print(stats, flush=True)
    if farm:
        assert stats["maxBirds"] == 6 and "sleep" in stats["actions"]
    else:
        assert stats["minimumTorsoClearance"] > 0.98
    (out / (prefix + ".json")).write_text(json.dumps(stats, indent=2))
    assert not errors, errors
    if not farm:
        assert e("l.bag['food-" + ("chicken-corn" if kind == "soup" else "tomato-egg") + "']===1")
    b.close()
