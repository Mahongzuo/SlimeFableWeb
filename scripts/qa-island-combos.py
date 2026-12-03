"""Exercise live island combos, socket alignment and both help entry points."""

import argparse, base64, json, io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / "qa/evidence"
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:5278")
args = parser.parse_args()
setup = """async ()=>{
 const T=await import('/qa-three.js');
 window.g=__game;window.s=__slime;window.f=g.forms;window.c=f.combat;window.a=g.app;
 g.graphics.set('high');a.renderer.setAnimationLoop(null);a.director.setTime(830);a.director.mode='clear';
 Object.assign(f.book.wins,{phoebe:1,guardian:1,florolo:1});f.refresh();
 const update=f.update.bind(f);f.update=()=>{};
 window.stats={frames:0,maxError:0,launch:0,finishes:0,poses:{},swordFrames:0,contacts:[]};
 const boxes=[[-.147,-.03,.104,.147,.03,.161],[-.053,-.021,.16,.053,.021,1.082]]
   .map(([x,y,z,X,Y,Z])=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)));
 const tri=new T.Triangle(),v=[];
 function clearance(root){
   const body=root.getObjectByName('Phoebe_Body'),blade=root.getObjectByName('BellfallSword');
   root.updateWorldMatrix(true,true);body.skeleton.update();
   const m=blade.matrixWorld.clone().invert().multiply(body.matrixWorld);
   const p=body.geometry.attributes.position,idx=body.geometry.index.array;
   for(let i=0;i<p.count;i++)body.applyBoneTransform(i,(v[i]??=new T.Vector3()).fromBufferAttribute(p,i)).applyMatrix4(m);
   stats.swordFrames++;
   for(let i=0;i<idx.length;i+=3){
     const a=v[idx[i]],b=v[idx[i+1]],d=v[idx[i+2]];
     if(Math.min(a.x,b.x,d.x)>.15||Math.max(a.x,b.x,d.x)<-.15)continue;
     tri.set(a,b,d);
     if(boxes.some(box=>box.intersectsTriangle(tri))){
       stats.contacts.push([c.playerPose.name,+c.playerPose.t.toFixed(3),a.toArray()]);break;
     }
   }
 }
 window.live=()=>f.bodies.get(c.form)?.actor;
 const seen=new Set();
 window.tick=n=>{for(let i=0;i<n;i++){
   update(1/60);
   const actor=live();if(!actor)continue;
   if(c.form==='phoebe'&&actor.root.visible)clearance(actor.root);
   const halo=actor.fxRoot.getObjectByName('FrostCharge');
   const focus=actor.root.getObjectByName('FrostFocus');
   const xyz=o=>o.getWorldPosition(o.position.clone());
   if(halo?.visible){
     stats.frames++;stats.maxError=Math.max(stats.maxError,xyz(halo).distanceTo(xyz(focus)));
   }
   for(const o of actor.fxRoot.children){
     if(seen.has(o))continue;
     if(o.name==='FrostBolt'){
       if(xyz(o).distanceTo(xyz(focus))>.001)throw Error('bolt origin');
       stats.launch++;seen.add(o);
     }
     if(o.name==='Starfall'){if(!o.visible)throw Error('hidden dial');stats.finishes++;seen.add(o);}
   }
 }};
 window.place=()=>{s.teleport([-10,s.world.terrain(-10,60),60]);s.forward=[0,0,1];tick(4)};
 place();
 a.ctx.onUpdate(()=>{
   if(!live())return;for(const slot of f.npcs.values())if(slot.actor)slot.actor.root.visible=false;
   const root=live().root,eye=root.localToWorld(root.position.clone().set(-4.4,1.86,2.17));
   const center=root.localToWorld(root.position.clone().set(-.12,1,c.form==="florolo"?1.13:.55));
   a.camera.position.copy(eye);a.camera.lookAt(center);a.camera.fov=35;
   a.camera.updateProjectionMatrix();a.camera.updateMatrixWorld();
 });
 window.capture=()=>{a.step(1/60);return a.renderer.domElement.toDataURL('image/jpeg',.95)};
 window.mark=()=>{
   const root=live().root,prop=root.getObjectByName(({phoebe:'BellfallSword',guardian:'FrostCrescent',florolo:'RoseBaton'})[c.form]);
   const v=prop.position.clone().set(0,0,1);
   stats.poses[c.form+'.'+c.playerPose.name]=root.worldToLocal(prop.localToWorld(v)).toArray();
 };
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome", headless=True, args=["--enable-webgl", "--ignore-gpu-blocklist"]
    )
    ctx = b.new_context(viewport={"width": 960, "height": 720}, has_touch=True)
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p = ctx.new_page()
    errors = []
    p.route(
        "**/qa-three.js",
        lambda r: r.fulfill(
            path=out.parents[1] / "node_modules/three/build/three.module.js",
            content_type="text/javascript",
        ),
    )
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: errors.append(m.text) if "Shader Error" in m.text else None)
    p.goto(args.base, wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("window.__game?.state==='play'&&__slime.ready", timeout=150000)
    close = p.locator("dialog[open] [data-action=close]")
    if close.count():
        close.first.evaluate("e=>e.click()")
    js = p.evaluate
    js(setup)

    def shot():
        return Image.open(io.BytesIO(base64.b64decode(js("capture()").split(",")[1])))

    for form, frames in [
        ("phoebe", [7, 10, 12, 25]),
        ("guardian", [9, 11, 14, 20]),
        ("florolo", [12, 13, 18, 34]),
    ]:
        js(
            'async id=>{place();await f.choose(id);tick(48);await live().warm();if(id!=="guardian"){const [x,y,z]=s.position;s.combat.targets.push({id:999,name:"QA",position:[x,y,z+(id==="phoebe"?1.75:2.45)],health:9999,maxHealth:9999,hitFlash:0,hits:0,respawnAt:0,lastElement:0,aura:null,auraUntil:0})}}',
            form,
        )
        assert js("c.form") == form
        sheet = Image.new("RGB", (1920, 1440))
        for i, n in enumerate(frames):
            if form == "guardian":
                p.locator("[data-form-action=light]").tap()
            else:
                p.mouse.click(480, 360)
            name = js("c.playerPose.name")
            assert name == ("heavy" if form == "florolo" and i == 3 else "slash" + str(i + 1)), name
            js("n=>{tick(n);mark()}", n)
            if form == "guardian" and i == 0:
                shot().save(out / "island-combos-focus.jpg", quality=94)
            sheet.paste(shot().resize((960, 720)), (960 * (i % 2), 720 * (i // 2)))
            if form == "guardian" and i == 3:
                js("tick(9)")
                shot().save(out / "island-combos-crystal.jpg", quality=94)
            js("tick(Math.ceil((c.playerPose.duration-c.playerPose.t)*60)+2)")
        sheet.save(out / f"island-combos-{form}.jpg", quality=93)
        if form == "phoebe":
            js(
                """()=>{
              tick(45);c.command('light');
              for(let i=1;i<=4;i++){
                if(c.playerPose.name!=='slash'+i)throw Error('buffered step '+i);
                tick(3);
                if(i<4)c.command('light');
                for(let j=0;j<60&&c.playerPose.name==='slash'+i;j++)tick(1);
              }
            }"""
            )
            print("Sword contacts", js("stats.contacts"), flush=True)
        js("tick(65);s.combat.targets=s.combat.targets.filter(t=>t.id!==999)")
        assert js("!live().fxRoot.getObjectByName('Starfall')")
        if form == "guardian":
            for cmd, n in [("heavy", 34), ("skill", 24), ("technique", 21), ("ultimate", 50)]:
                assert js("cmd=>c.command(cmd)", cmd)
                js("n=>tick(n)", n)
                assert js("live().fxRoot.getObjectByName('FrostCharge').visible")
                js("tick(245)")
        print(form, "passed", flush=True)
    stats = js("stats")
    assert (
        stats["frames"] > 130
        and stats["maxError"] < 1e-5
        and stats["launch"] == 7
        and stats["finishes"] == 2
    ), stats
    assert stats["swordFrames"] > 180 and not stats["contacts"], stats
    for w, h in [(852, 393), (390, 844)]:
        p.set_viewport_size({"width": w, "height": h})
        js("f.controls.invite('guardian',true)")
        for keyboard in [True, False]:
            if keyboard:
                p.keyboard.press("F1")
            else:
                p.get_by_role("button", name="F1 帮助", exact=True).last.tap()
            body = p.locator("dialog[open] .form-dialog-body")
            assert body.evaluate(
                "e=>{e.scrollTop=e.scrollHeight;return e.innerText.includes('四段普攻')&&e.clientHeight+e.scrollTop>=e.scrollHeight-1}"
            )
            p.get_by_role("button", name="返回", exact=True).tap()
            assert js("f.controls.panel.kind==='invite'&&!f.controls.help")
        js("f.controls.close()")
    b.close()
    assert not errors, errors
    (out / "island-combos-results.json").write_text(json.dumps(stats, indent=2) + "\n")
    print(stats)
