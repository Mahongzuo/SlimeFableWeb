import json, os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

D = Path(
    os.environ.get(
        "NINGLU_CAPTURE", Path(tempfile.gettempdir()) / "ninglu-snow-single-capture"
    )
)
D.mkdir(parents=True, exist_ok=True)
out = Path("qa/evidence")
names = {"phoebe": "湫比", "guardian": "妮儿", "florolo": "糯糯"}


def start(pw, id, w=1920):
    b = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=[
            "--enable-webgl",
            "--use-gl=angle",
            "--use-angle=d3d11",
            "--ignore-gpu-blocklist",
            "--disable-gpu-vsync",
            "--autoplay-policy=no-user-gesture-required",
        ],
    )
    ctx = b.new_context(
        viewport=dict(width=w, height=w * 9 // 16), timezone_id="Asia/Shanghai"
    )
    save = dict(
        v=1,
        quality="medium",
        homeClockMinute=460,
        homeWeather="snow",
        meta=dict(createdAt=1777777777700),
        life=dict(
            forms=dict(
                selected=id,
                wins=dict.fromkeys(names, 1),
                mastery=dict.fromkeys(names, 3),
            )
        ),
    )
    ctx.add_init_script(
        'Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem("slimefable.web.save.v1",'
        + json.dumps(json.dumps(save))
        + ");"
    )
    p = ctx.new_page()
    p.set_default_timeout(120000)
    p.on("pageerror", lambda e: print("ERROR", e, flush=True))
    p.clock.set_fixed_time("2026-12-03T07:40:00+08:00")
    print("goto", flush=True)
    p.goto("http://127.0.0.1:5278/?style=classic", wait_until="domcontentloaded")
    p.wait_for_function("window.__game?.state==='play'&&__slime.ready")
    j = p.evaluate
    j(
        """()=>{window.g=__game;window.s=__slime;window.a=g.app;window.f=g.forms;window.c=f.combat;
 document.querySelector('dialog[open] [data-action=close]')?.click();g.graphics.set('high');a.director.mode='snow';a.director.setTime(460);Object.assign(a.director.weather,{cover:1,snow:1,cloud:.80,fog:.21,wind:.46,rain:0});
 s.teleport([-24,s.world.terrain(-24,31),31]);s.yaw=0;s.pitch=.22;s.arm=5;}"""
    )
    p.wait_for_function("id=>c.form===id&&!f.changing&&f.bodies.get(id)?.actor", arg=id)
    p.wait_for_timeout(1100)
    print(
        j(
            """async ()=>{a.renderer.setAnimationLoop(null);window.id=c.form;window.actor=f.bodies.get(id).actor;await actor.warm();await actor.prepareElements();
 window.filmSounds=[];window.filmTime=0;const play=f.visual.play.bind(f.visual);f.visual.play=(e,lily)=>{filmSounds.push([filmTime,{...e},lily]);play(e,lily)};
 window.cam=[-24,1,31,6,15,0];window.canvas=a.renderer.domElement;
 a.ctx.onUpdate(()=>{for(let slot of f.npcs.values())if(slot.actor){slot.actor.root.visible=false;slot.actor.fxRoot.visible=false}
 if(window.nativeShot&&c.playerUltimate)return;let [x,y,z,d,h,r]=cam,hp=h*Math.PI/180;let C=a.camera;C.position.set(x+d*Math.cos(hp)*Math.sin(r),y+d*Math.sin(hp),z+d*Math.cos(hp)*Math.cos(r));C.lookAt(x,y,z);C.fov=36;C.updateProjectionMatrix();C.updateMatrixWorld()});
 window.place=(x,z,yaw)=>{s.teleport([x,s.world.terrain(x,z),z]);s.forward=[Math.sin(yaw),0,Math.cos(yaw)];c.player.yaw=yaw};
 window.art=k=>{f.book.kits[id]={revision:1,kit:{E:id+'.'+k}};return f.art('E')};

 place(-24,31,1.16);for(let i=0;i<10;i++)a.step(1/30);
 return [id,canvas.width,canvas.height,s.position,actor.root.position.toArray(),a.director.sky.season,a.director.minute,a.director.weather.cover,art('E')?.name,!!a.scene.getObjectByName('凝露小院原作'),Object.keys(f.book)]}"""
        ),
        flush=True,
    )
    return b, p
