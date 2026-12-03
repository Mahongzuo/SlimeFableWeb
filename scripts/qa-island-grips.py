"""Headless close-ups and skinned triangle regression against the built GLBs."""

import argparse, base64, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:5278")
args = parser.parse_args()
html = """<style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/lib/build/three.module.js","three/addons/":"/lib/examples/jsm/"}}</script>"""
setup = """async () => {
 const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {applyCharacterNPR}=await import('/npr.js');
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(720,800);document.body.append(renderer.domElement);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,720/800,.01,20);
 scene.background=new T.Color(0x42526c);
 window.load=async name=>{
   scene.clear();
   const g=await new GLTFLoader().loadAsync('/forms/'+name+'.glb');
   applyCharacterNPR(g.scene,name==='Phoebe');scene.add(g.scene);
   const find=n=>g.scene.getObjectByName(n),body=find(name+'_Body'),grip=find('ClosedGrip');
   const prop=find(({Phoebe:'BellfallSword',Florolo:'RoseBaton',Qgirl:'FrostCrescent'})[name]);
   if(grip.parent.name!=='mixamorigRightHand'||prop.parent!==grip.parent||prop.position.distanceTo(grip.position)>1e-6)throw Error('socket');
   const mixer=new T.AnimationMixer(g.scene);
   function sample(clip,t){
     mixer.stopAllAction();mixer.clipAction(g.animations.find(a=>a.name===clip)).play();
     mixer.setTime(t);scene.updateMatrixWorld(true);body.skeleton.update();
   }
   window.draw=(clip,t,close,angle)=>{
     sample(clip,t);
     const center=close?grip.getWorldPosition(new T.Vector3()):new T.Vector3(-.22,.92,.24);
     const dir=new T.Vector3(...angle).normalize();
     if(close)dir.transformDirection(grip.matrixWorld);
     camera.position.copy(center).addScaledVector(dir,close?.69:4.85);
     camera.lookAt(center);renderer.render(scene,camera);
   };
   // Conservative boxes cover the entire blade and crossguard in sword space.
   window.scan=clip=>{
     const boxes=[[-.147,-.03,.104,.147,.03,.161],[-.053,-.021,.16,.053,.021,1.082]]
       .map(([x,y,z,X,Y,Z])=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)));
     const geom=body.geometry,idx=geom.index.array,p=geom.attributes.position;
     const v=Array.from({length:p.count},()=>new T.Vector3()),tri=new T.Triangle();
     let hitFrames=0,peak=0;
     const duration=g.animations.find(a=>a.name===clip).duration;
     for(let f=0;f<96;f++){
       sample(clip,duration*f/96);
       const m=prop.matrixWorld.clone().invert().multiply(body.matrixWorld);
       for(let i=0;i<v.length;i++)body.applyBoneTransform(i,v[i].fromBufferAttribute(p,i)).applyMatrix4(m);
       let hits=0;
       for(let i=0;i<idx.length;i+=3){
         const a=v[idx[i]],b=v[idx[i+1]],c=v[idx[i+2]];
         if(Math.min(a.x,b.x,c.x)>.15||Math.max(a.x,b.x,c.x)<-.15)continue;
         tri.set(a,b,c);
         if(boxes.some(box=>box.intersectsTriangle(tri)))hits++;
       }
       if(hits)hitFrames++;peak=Math.max(peak,hits);
     }
     return {frames:96,hitFrames,peak};
   };
 };
}"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        channel="chrome", headless=True, args=["--enable-webgl", "--ignore-gpu-blocklist"]
    )
    ctx = browser.new_context(viewport={"width": 720, "height": 800})
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/grip-preview", lambda r: r.fulfill(body=html, content_type="text/html"))
    page.route(
        "**/lib/**",
        lambda r: r.fulfill(
            path=ROOT / "node_modules/three" / r.request.url.split("/lib/")[1],
            content_type="text/javascript",
        ),
    )
    page.route(
        "**/npr.js",
        lambda r: r.fulfill(
            path=ROOT / "src/home/forms/vendor/character-npr.js", content_type="text/javascript"
        ),
    )
    page.goto(args.base + "/grip-preview")
    page.evaluate(setup)
    results = {}
    for name in ["Phoebe", "Florolo", "Qgirl"]:
        page.evaluate("n=>load(n)", name)
        views = [
            ("MixamoIdle", 0.3, False, [0.23, 0.14, 1]),
            ("MixamoRun", 0.22, False, [-1, 0.18, 0.55] if name == "Phoebe" else [-0.06, 0.16, 1]),
            ("MixamoIdle", 0.3, True, [-1, -1, 0.5] if name == "Phoebe" else [-0.45, 1, 0.55]),
        ]
        if name == "Phoebe":
            views.extend(
                [
                    ("MixamoRun", 0.04, False, [0.2, 0.16, 1]),
                    ("MixamoRun", 0.37, False, [-1, 0.32, -0.54]),
                    ("MixamoIdle", 0.3, True, [-0.5, 1, 0.5]),
                ]
            )
        sheet = Image.new("RGB", (2160, 800 * (len(views) // 3)))
        for i, view in enumerate(views):
            page.evaluate("v=>draw(...v)", view)
            sheet.paste(Image.open(BytesIO(page.screenshot())), (i % 3 * 720, i // 3 * 800))
        assert sheet.getcolors(500) is None, name
        sheet.save(OUT / ("island-grips-" + name + ".jpg"), quality=94)
        if name == "Phoebe":
            for clip in [
                "MixamoIdle",
                "MixamoWalk",
                "MixamoRun",
                "MixamoForward",
                "MixamoJump",
                "MixamoVault",
                "MixamoDodge",
            ]:
                results[clip] = page.evaluate("c=>scan(c)", clip)
                print(clip, results[clip], flush=True)
    # Exercise the production state machine and its walk/run blends in an isolated save.
    page.goto(args.base, wait_until="domcontentloaded", timeout=120000)
    page.wait_for_function("window.__game?.state==='play'&&__slime.ready", timeout=120000)
    button = page.locator("dialog[open] [data-action=close]")
    if button.count():
        button.first.evaluate("el=>el.click()")
    page.evaluate(
        """()=>{
      window.g=__game;window.f=g.forms;window.s=__slime;window.a=g.app;
      g.graphics.set('low');a.renderer.setAnimationLoop(null);
      Object.assign(f.book.wins,{phoebe:1,guardian:1,florolo:1});f.refresh();
      window.advance=n=>{for(let i=0;i<n;i++){
        const dt=f.prepare(1/60);if(dt)s.update(s.elapsed+dt,dt);f.update(dt);
      }};
      s.teleport([-10,s.world.terrain(-10,60),60]);advance(20);
    }"""
    )
    for actor in ["phoebe", "florolo", "guardian"]:
        page.evaluate(
            """async id=>{
          await f.choose(id);advance(50);
          if(f.combat.form!==id)throw Error('form '+id);
          const actor=f.bodies.get(id).actor,root=actor.root;
          const prop=root.getObjectByName({phoebe:'BellfallSword',florolo:'RoseBaton',guardian:'FrostCrescent'}[id]);
          if(!root.visible||prop.parent!==root.getObjectByName('ClosedGrip').parent)throw Error('live grip');
          const tip=root.position.clone(),base=tip.clone();
          for(const speed of [0,3,6.14,3,0]){
            for(let i=0;i<64;i++){
              actor.pose(1/60,speed);root.updateWorldMatrix(true,true);
              root.worldToLocal(prop.localToWorld(tip.set(0,0,1)));
              root.worldToLocal(prop.localToWorld(base.set(0,0,0)));
              if(tip.x>=base.x||base.x>=0)throw Error('inward blend '+id);
            }
          }
        }""",
            actor,
        )
    print("Production morph and idle/walk/run transitions passed")
    # Staged island lineup using the live actors and renderer. Only the isolated
    # preview changes their spacing and camera for this single frame.
    page.set_viewport_size({"width": 1600, "height": 900})
    page.evaluate(
        """()=>{
      a.director.setTime(830);a.director.mode='clear';
      const [x,y,z]=s.position;
      a.ctx.onUpdate(()=>{
        for(const slot of f.npcs.values())if(slot.actor)slot.actor.root.visible=false;
        ['phoebe','florolo','guardian'].forEach((id,i)=>{
          const actor=f.bodies.get(id).actor,px=x+(i-1)*1.62;
          actor.root.visible=true;actor.root.position.set(px,s.world.terrain(px,z)??y,z);
          actor.root.rotation.y=id==='phoebe'?-.43:0;
          for(let j=0;j<22;j++)actor.pose(1/60,i===0?6.14:0);
        });
        a.camera.position.set(x-.48,y+1.55,z+5.85);
        a.camera.lookAt(x-.48,y+.94,z);a.camera.fov=32;
        a.camera.updateProjectionMatrix();a.camera.updateMatrixWorld();
      });
      a.step(1/60);
    }"""
    )

    frame = page.evaluate("()=>{a.step(1/60);return a.renderer.domElement.toDataURL('image/jpeg',.94)}")
    (OUT / "island-grips-island.jpg").write_bytes(base64.b64decode(frame.split(",")[1]))
    browser.close()
    assert not errors, errors
    (OUT / "island-grips-clearance.json").write_text(json.dumps(results, indent=2) + "\n")
    assert not any(r["hitFrames"] for r in results.values()), results
