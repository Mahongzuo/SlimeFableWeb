"""Headless normal canvas brush input and movement on the resulting cross-parcel water."""
import argparse
import json
import functools
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
def run(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--enable-webgl","--ignore-gpu-blocklist","--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width":1100,"height":720})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        tiles=[dict(id=f"tile_{x}_0",gx=x,gz=0,theme="farmland",blank=True,unlockedAt=1) for x in [-3,-4]]
        seed=dict(v=1,homeWeather="clear",homeClockMinute=810,quality="low",life=dict(coins=200,home=dict(expansions=tiles,creative=True,ranch=dict(animals=[],starter="later"))))
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify("+json.dumps(seed)+"));")
        page.goto(base+"/",wait_until="domcontentloaded",timeout=120000)
        page.wait_for_function("window.__slime?.ready && ['play','title'].includes(__game.state)",timeout=150000)
        page.evaluate("if(__game.state==='title') __game.start()")
        page.wait_for_function("__slime.latest?.particleCount>0",timeout=90000)
        print("startup",page.evaluate("[__game.state,__game.companions.visible, __game.save.data.life.home.ranch?.starter]"),flush=True)
        page.keyboard.press('v')
        page.wait_for_function("__game.builder.active")
        page.evaluate("""()=>{const b=__game.builder;b.camFocus=[-146,.65,58];b.camDist=31;b.camPitch=1.25;b.camYaw=0;b.update(0,0);
          window.brushTimes=[];
          const end=b.endGesture.bind(b);
          b.endGesture=(...args)=>{const type=b.brush,start=performance.now();end(...args);if(!type)return;
            const saved=performance.now(),entry={type,commitCpuMs:saved-start};
            window.brushTimes.push(entry);
            requestAnimationFrame(()=>{entry.nextFrameMs=performance.now()-start;
              requestAnimationFrame(()=>{entry.secondFrameMs=performance.now()-start;});});};
          window.studioProjection=([x,z])=>{const y=__slime.world.terrain(x,z)??.65;
            const p=new __app.ctx.THREE.Vector3(x,y,z).project(__app.camera),r=__app.renderer.domElement.getBoundingClientRect();
            return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2]};}""")
        def draw(brush,points,width):
            page.evaluate("([brush,width])=>{__game.builder.studioAction('brush',brush);__game.builder.studioAction('brushWidth',width)}",[brush,width])
            coords=[page.evaluate("p=>studioProjection(p)",p) for p in points]
            page.mouse.move(*coords[0]);page.mouse.down()
            for x,y in coords[1:]:page.mouse.move(x,y,steps=4)
            page.mouse.up()
            print("draw",brush,coords,flush=True)
            result=page.evaluate("(__game.save.data.life.home.strokes??[]).at(-1)?.type")
            assert result==brush,(result,brush,coords,errors)
        draw("brook",[[-137,58],[-141,58],[-146,58],[-151,58],[-154,58]],4)
        draw("lake-area",[[-151.5,55.8],[-155,54],[-157,57],[-156,60],[-152,60],[-151.5,55.8]],1.2)
        def terrain():
            return page.evaluate("""()=>{const w=__slime.world;return [-145.98,-146,-146.02,-153].map(x=>[x,w.terrain(x,58),w.fluid(x,58)])}""")
        depths=terrain()
        assert all(l is not None and l-bed>.28 for _,bed,l in depths),depths
        page.keyboard.press("Control+z");page.keyboard.press("Control+z")
        assert all(level is None for _,_,level in terrain())
        page.keyboard.press("Control+y");page.keyboard.press("Control+y")
        assert terrain()==depths
        # A perpendicular road brush uses its source tool's wooden footbridge when crossing water.
        draw("stonepath",[[-143,62],[-143,59],[-143,55],[-143,54]],1.6)
        page.evaluate("""()=>{const b=__game.builder;b.selectItem('stone-bridge');b.previewYaw=Math.PI/2;}""")
        at=page.evaluate("()=>studioProjection([-139,58])")
        page.mouse.click(*at)
        properties=page.evaluate("""()=>{const b=__game.builder,p=__game.save.data.life.home.placed.find(p=>p.itemId==='stone-bridge');
          if(!p)return {error:b.currentGhostStatus};b.studioAction('edit',{width:7.8});
          return {x:p.x,z:p.z,width:p.width};}""")
        assert properties.get("width")==7.8,properties
        draw("fence",[[-151,52],[-148,52],[-144,52]],.7)
        page.evaluate("__game.builder.studioAction('selectTool')")
        at=page.evaluate("()=>studioProjection([-148,52])")
        page.mouse.click(*at)
        before=page.evaluate("()=>__game.builder.selectedStroke?.p")
        assert before and len(before)>=3,before
        index=len(before)//2
        handle=page.evaluate("""i=>{const b=__game.builder,n=b.toolsGroup.children.find(m=>m.userData.handle==='knot'+i);
          const p=n.getWorldPosition(new __app.ctx.THREE.Vector3()).project(__app.camera),r=__app.renderer.domElement.getBoundingClientRect();
          return [r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2];}""",index)
        dest=page.evaluate("p=>studioProjection(p)",[before[index][0],before[index][1]-1.5])
        page.mouse.move(*handle);page.mouse.down();page.mouse.move(*dest,steps=6);page.mouse.up()
        read_fence="()=>__game.save.data.life.home.strokes.find(s=>s.type==='fence')?.p"
        after=page.evaluate(read_fence)
        assert after[0]==before[0] and after[-1]==before[-1] and before[index][1]-after[index][1]>1,(before,after)
        page.keyboard.press("Control+z")
        assert page.evaluate(read_fence)==before
        fence=dict(index=index,original=before,moved=after,undoRestored=True)
        page.keyboard.press("v")
        page.wait_for_function("__game.state==='play'")
        data=page.evaluate("""()=>{const s=__slime,w=s.world;let t=__app.ctx.U.uTime.value;
          const tick=()=>{s.movement(1/60,t+=1/60);};
          const walk=(x,z,end,dir)=>{s.teleport([x,w.terrain(x,z)+.1,z]);s.keys.clear();s.velocity=[0,0,0];
            s.yaw=dir;for(let i=0;i<8;i++)tick();s.keys.add('KeyW');let swam=false,clear=false,onBridge=false,lowest=Infinity;
            for(let j=0;j<800;j++){tick();const [px,py,pz]=s.position;swam||=s.swimming;lowest=Math.min(lowest,py);
              if(w.fluid(px,pz)!==null&&!s.swimming&&py>w.fluid(px,pz)+.01)onBridge=true;
              if(pz<=end){clear=!s.swimming;break;}}
            s.keys.clear();return {swam,clear,onBridge,lowest,end:s.position.slice()};};
          const prop=__game.save.data.life.home.placed.find(p=>p.itemId==='stone-bridge');
          const resizedBridge=walk(prop.x,prop.z+5.1,prop.z-4.8,0);
          const bridge=walk(-143,62,54.9,0),swim=walk(-148.5,62,54.9,0);
          const meshes=['tile_-3_0','tile_-4_0'].map(id=>__app.scene.getObjectByName('ground-exp-'+id));
          const ray=new __app.ctx.THREE.Raycaster();ray.layers.enableAll();const elevations=[];
          for(const [x,z] of [[-146.05,58],[-145.95,58],[-146,57.2],[-153,57.3],[-148,60.4]]){
            ray.set(new __app.ctx.THREE.Vector3(x,10,z),new __app.ctx.THREE.Vector3(0,-1,0));
            elevations.push({x,z,mesh:ray.intersectObjects(meshes)[0]?.point.y,collision:w.terrain(x,z)});}
          return {bridge,resizedBridge,swim,elevations,triangles:meshes.map(m=>m.geometry.index.count/3),particles:s.latest?.particleCount};}""")
        for label,eye,target in [("bank",[-140,2.4,60.5],[-147,.4,58]),("seam",[-149,1.5,55.5],[-143,.4,59]),("overview",[-148,14,69],[-146,.3,58])]:
            page.evaluate("""([eye,target])=>{__game.ui.toggleImmersive(true);__game.life.show(false);__homeCalib.setView(eye,target,810,'clear');__game.ui.showHud(false);
              window.waterTestView=[eye,target];if(!window.waterTestHook){window.waterTestHook=true;__app.ctx.onUpdate(()=>{const [e,t]=window.waterTestView;__app.camera.position.fromArray(e);__app.camera.lookAt(...t);__app.camera.updateMatrixWorld();});}}""",[eye,target])
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            page.screenshot(path=OUT/f"home-studio-water-{label}.jpg",type="jpeg",quality=88,timeout=90000)
        gpu=page.evaluate("""()=>{const gl=__app.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
          return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),viewport:[innerWidth,innerHeight],quality:__graphics.preset,threads:navigator.hardwareConcurrency}}""")
        data.update(gpu=gpu,fence=fence,brushTimings=page.evaluate("window.brushTimes"),resizedProperty=properties,depths=depths,errors=errors,route="canvas pointer strokes and SlimeCharacter movement input",base=base)
        (OUT/"home-studio-water.json").write_text(json.dumps(data,indent=2),encoding="utf8")
        browser.close()
        print(json.dumps(data))
        assert not errors and data["particles"]>0
        assert data["bridge"]["clear"] and data["bridge"]["onBridge"] and not data["bridge"]["swam"],data["bridge"]
        assert data["resizedBridge"]["clear"] and data["resizedBridge"]["onBridge"] and not data["resizedBridge"]["swam"],data["resizedBridge"]
        assert data["swim"]["swam"] and data["swim"]["clear"],data["swim"]
        assert max(abs(e["mesh"]-e["collision"]) for e in data["elevations"])<.08,data["elevations"]
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--dir",type=Path,default=ROOT/"dist")
    args=parser.parse_args();base=args.base
    if base:run(base.rstrip("/"))
    else:
        class Quiet(SimpleHTTPRequestHandler):
            def log_message(self,*args):pass
            def translate_path(self,url):
                path=Path(super().translate_path(url))
                if path.is_file() or path.is_dir():return str(path)
                asset=ROOT/"public"/path.relative_to(args.dir.resolve())
                return str(asset) if asset.is_file() else str(path)
        with ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(args.dir.resolve()))) as server:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:run(f"http://127.0.0.1:{server.server_port}")
            finally:server.shutdown()
