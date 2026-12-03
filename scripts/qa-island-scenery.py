"""Check real harbor scenery in an isolated browser. No save or desktop input is shared."""
import argparse
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / "qa/evidence"
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:5278/")
args = parser.parse_args()
setup = """()=>{
 window.g=__game;window.s=__slime;window.f=g.forms;window.c=f.combat;window.a=g.app;
 a.renderer.setAnimationLoop(null);g.graphics.set('high');a.director.setTime(830);a.director.mode='clear';
 Object.assign(f.book.wins,{phoebe:1,guardian:1,florolo:1});f.refresh();
 const tree=s.world.boxes.find(b=>b.name==='quay-2.2-11.3-0-trunk');
 const x=(tree.min[0]+tree.max[0])/2,z=tree.max[2],y=s.world.terrain(x,z+1.65);
 window.hits=[];
 const fx=s.combatImpact,show=fx.scenery.bind(fx);
 fx.scenery=(p,e,strong,d)=>{const ok=show(p,e,strong,d);if(ok)hits.push({p,e,strong,d});return ok};
 window.tick=n=>{for(let i=0;i<n;i++){
   s.update(s.elapsed+1/60,1/60);f.update(1/60);
 }};
 window.place=()=>{s.teleport([x,y,z+1.65]);s.forward=[0,0,-1];s.grounded=true;
   s.velocity=[0,0,-.2];c.update(1/60);s.velocity=[0,0,0];hits.length=0};
 window.visible=()=>{let count=0;s.ctx.scene.traverseVisible(o=>{if(o.name==='scenery-contact')count++});return count};
 // Check the incoming direction, including side hits and the lower planter.
 window.onTree=()=>hits.some(({p,d})=>{
   const along=t=>p.map((v,i)=>v+d[i]*t);
   return Math.abs(p[0]-x)<.65&&Math.abs(p[2]-z)<.75&&p[1]>y+.15&&
     !!s.world.cast(along(-.1),along(.32),.13);
 });
 a.ctx.onUpdate(()=>{a.camera.position.set(x+4.15,y+1.62,z+2.05);
   a.camera.lookAt(x,y+.93,z+.68);a.camera.fov=35;a.camera.updateProjectionMatrix();a.camera.updateMatrixWorld()});
 window.capture=()=>{window.draws=0;
   s.ctx.scene.traverseVisible(o=>{if(o.name==='scenery-contact')o.onBeforeRender=()=>draws++});
   a.step(1/60);return a.renderer.domElement.toDataURL('image/jpeg',.95)};
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--enable-webgl", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 1080, "height": 760})
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(args.base, wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("window.__game?.state==='play'&&__slime.ready", timeout=150000)
    close = p.locator("dialog[open] [data-action=close]")
    if close.count():
        close.first.evaluate("e=>e.click()")
    js = p.evaluate
    js(setup)
    for form in ["slime", "phoebe", "guardian", "florolo"]:
        js("""async id=>{place();if(c.form!==id)await f.choose(id);tick(50);
          if(id!=='slime')await f.bodies.get(id).actor.warm();else s.setElement(0,true)}""", form)
        assert js("c.form") == form
        for cmd in ["light", "skill"]:
            js("place()")
            if form == "slime":
                for _ in range(6):
                    js("a.step(1/60)")
                    p.wait_for_timeout(70)
            result = js("""cmd=>{
              if(c.form==='slime'){if(cmd==='light')s.attack();else if(!s.castSkill('E'))throw Error('E unavailable')}
              else if(!c.command(cmd))throw Error('command unavailable');
              let frame=0;while(!hits.length&&frame++<150)tick(1);
              tick(3);return {hits,frame,tree:onTree(),visible:visible(),pos:s.position,yaw:c.player.yaw}}""", cmd)
            print(form, cmd, result, flush=True)
            data = js("capture()").split(",")[1]
            (out / f"island-scenery-{form}-{cmd}.jpg").write_bytes(base64.b64decode(data))
            assert result["tree"] and result["visible"] and js("draws"), result
            js("tick(170)")
            assert js("visible()") == 0
    assert not errors, errors
    b.close()
