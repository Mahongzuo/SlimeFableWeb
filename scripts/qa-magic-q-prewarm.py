"""Cold Q benchmark. One headless Chrome process and shader cache per element and scene."""
import argparse
import base64
import importlib.util
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
spec = importlib.util.spec_from_file_location("home", ROOT / "scripts/qa-home-orchard.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

INIT = r"""(() => {
  Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',
    homeClockMinute:810,life:{home:{ranch:{starter:'duck'}}}}));
  let links=0;
  const proto=WebGL2RenderingContext.prototype, link=proto.linkProgram;
  proto.linkProgram=function(...args){links++;return link.apply(this,args)};
  const frame=()=>new Promise(requestAnimationFrame);
  async function run() {
    const home=location.pathname!='/level.html', el=ELEMENT;
    while(!window.__slime?.ready || !__slime.magicInputAvailable){
      document.querySelector('dialog.companion-book[open] button:last-child')?.click();
      await frame();
    }
    const a=__slime, m=a.magic, r=a.ctx.renderer, gl=r.getContext();
    const gpu=gl.getExtension('WEBGL_debug_renderer_info');
    const result={readyMs:Math.round(performance.now()),gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
      build:[...document.scripts].find(s=>s.type==='module'&&s.src)?.src.split('/').pop(),
      prepared:!!m.fx, screenPrepared:!!m.screen.page, attempts:[]};
    if(m.prepare){
      const fx=m.fx, input=m.screen.input, energy=a.skills.energy;
      const first=m.prepare(),second=m.prepare();
      if(first!==second || fx!==m.fx || input!==m.screen.input || energy!==a.skills.energy ||
         m.ult || m.cutting || m.screen.active || fx.root.visible || fx.light.intensity!==0)
        throw Error('Repeated preparation changed idle state');
      result.idempotent=true;
    }
    const spawn=[...a.position];
    r.setAnimationLoop(null);
    const camera=a.ctx.camera, elapsed=a.elapsed;
    camera.position.set(spawn[0]+2,spawn[1]+2,spawn[2]+3.5);
    camera.lookAt(spawn[0],spawn[1]+.2,spawn[2]-3);camera.updateMatrixWorld();
    // Freeze locomotion/AI and use the production scene passes with a fixed skill clock.
    // This keeps camera, inputs and the release phase identical across fresh processes.
    let clock=elapsed;
    function update(){
      const dt=1/30;clock+=dt;a.elapsed=clock;
      a.combatImpact?.step(dt);m.update(dt);a.skillVfx.update(dt,a.skillCallbacks());
      a.slashVfx.update(dt,clock,a.position);
    }
    a.update=update;
    function draw(){
      if(home)__app.step(1/30);
      else {update();a.renderCombat(()=>a.ctx.render(1/30,a))}
    }
    if(SETTLE){
      let last=performance.now(),worst=0;
      const initialLinks=links;
      for(let i=0;i<SETTLE;i++){
        draw();await frame();
        const now=performance.now();worst=Math.max(worst,now-last);last=now;
      }
      result.noCast={frames:SETTLE,maxMs:+worst.toFixed(1),links:links-initialLinks};
    }
    for(let n=0;n<2;n++){
      a.forward=[0,0,-1];
      a.setElement(el,true);a.skills.reset();
      let t=performance.now(), last=t, previousLinks=links;
      const initialPrograms=new Set(r.info.programs.map(p=>p.id));
      if(!a.castSkill('Q'))throw Error('Q rejected');
      const fx=m.fx, start=fx.elapsed;
      const row={castMs:+(performance.now()-t).toFixed(1),maxMs:0,phase:'',stages:{}};
      const created=[];
      let released=false;
      for(let i=0;i<4000;i++){
        const age=fx.elapsed-start;
        const phase=el===2?fx.blast.phase:el===1?fx.twister.phase:el===4?fx.hole.phase:
          el===0?m.timeMode:el===5?(fx.cleave.phase??(m.cutting?'draw':'strike')):age<1.6?'strike':'tail';
        draw();await frame();
        const now=performance.now(),ms=+(now-last).toFixed(1);
        last=now;
        const st=row.stages[phase]??={maxMs:0,links:0,frames:0};
        st.frames++;st.maxMs=Math.max(st.maxMs,ms);st.links+=links-previousLinks;previousLinks=links;
        if(ms>row.maxMs){row.maxMs=ms;row.phase=phase}
        for(const p of r.info.programs)if(!initialPrograms.has(p.id)){
          initialPrograms.add(p.id);
          created.push(p);
        }
        if(!released && age>.4){
          released=true;
          if(el===0){m.resumeTimeInput('down');m.resumeTimeInput('up')}
          if(el===5){m.cut('start',-.45,-.2);m.cut('move',.15,.1);m.cut('end',.45,.25)}
        }
        if(age>1 && !m.screen.active && !m.cutting && !m.ult && !fx.stormLeft)break;
        if(now-t>180000 || i===3999)throw Error('skill did not finish '+phase+' '+age+' '+m.ult?.name);
      }
      // Attribute after timing. Other scene meshes (such as streamed harbour props)
      // can also link programs while a spell is on screen.
      const owned=new Set(), collect=root=>root?.traverse(node=>{
        const mat=node.material;
        if(mat)for(const p of r.properties.get(mat).programs?.values()??[])owned.add(p);
      });
      collect(fx.root);collect(a.skillVfx.root);
      if(m.prepare)collect(a.skillVfx.thunderWarmupMeshes());
      row.newPrograms=created.length;
      row.newSpellPrograms=created.filter(p=>owned.has(p)||p.name.startsWith('SmallMagic')).length;
      result.attempts.push(row);m.cancel();
    }
    if(home && el===4 && PHOTO){
      a.skills.reset();
      if(!a.castSkill('Q'))throw Error('Screenshot cast rejected');
      const at=m.center.clone();
      __app.ctx.onUpdate(()=>{
        camera.position.copy(at).add(new a.T.Vector3(2.8,2.5,4.8));
        camera.lookAt(at.x,at.y+1.2,at.z);camera.updateMatrixWorld();
      });
      const start=m.fx.elapsed;while(m.fx.elapsed-start<1.5){draw();await frame()}
      draw();result.photo=r.domElement.toDataURL('image/jpeg',.9).split(',')[1];
    }
    if(home && el===5 && m.prepare && !SETTLE){
      const root=m.fx.root, input=m.screen.input;
      m.endExploration();await m.prepare();
      if(m.fx.root!==root || m.screen.input!==input || m.started)throw Error('Harbour resources recreated on re-entry');
      const duel=__game.duel;
      for(let i=0;i<2;i++){
        duel.open('einstein',4);
        const actor=duel.actor, fx=actor.magic;
        while(!actor.ready){duel.update(1/30);await frame()}
        duel.start();actor.setElement(4,true);actor.skills.reset();
        if(!actor.castSkill('Q'))throw Error('Duel player Q rejected');
        duel.foe.skills.reset();duel.foe.windup('Q',[0,0,1]);duel.foe.release(duel.foe.cast);
        duel.update(1/30);
        if(!duel.foe.original || !fx.screen.active)throw Error('Duel Q did not start');
        const group=fx.fx.root, lamp=fx.light, pass=fx.screen.input;
        let freed=false;pass.addEventListener('dispose',()=>freed=true);
        duel.stop();
        if(group.parent || lamp.parent || !freed || duel.active || actor.running)throw Error('Duel cleanup failed');
      }
      result.duelReentries=2;
    }
    window.qResult=result;
  }
  requestAnimationFrame(()=>run().catch(e=>window.qError=String(e.stack??e)));
})()"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("edition", choices=["before", "after"])
    parser.add_argument("directory", type=Path)
    parser.add_argument("--scenes", nargs="+", default=["battle", "home"])
    parser.add_argument("--elements", nargs="+", type=int, default=list(range(6)))
    parser.add_argument("--settle-frames", type=int, default=0, help="Render this many no-cast control frames before first Q")
    args = parser.parse_args()
    path = OUT / f"magic-q-{args.edition}.json"
    results = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    with home.serve(args.directory.resolve()) as base, sync_playwright() as pw:
        for scene in args.scenes:
            for el in args.elements:
                with pw.chromium.launch(channel="chrome", headless=True, args=[
                    "--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist",
                    "--enable-unsafe-swiftshader", "--disable-gpu-shader-disk-cache"]) as browser:
                    page = browser.new_page(viewport={"width": 640, "height": 400})
                    errors = []
                    page.on("pageerror", lambda err: errors.append(str(err)))
                    page.on("console", lambda msg: errors.append(msg.text) if any(flag in msg.text for flag in (
                        "THREE.WebGLProgram: Shader Error", "Spell preloading could not finish",
                        "WebGL: INVALID_", "FRAMEBUFFER_INCOMPLETE")) else None)
                    page.add_init_script(INIT.replace("ELEMENT", str(el)).replace("SETTLE", str(args.settle_frames))
                                         .replace("PHOTO", str(args.edition == "after" and not args.settle_frames).lower()))
                    page.goto(base + ("/?date=1021" if scene == "home" else "/level.html?id=1021-rpg"), wait_until="domcontentloaded")
                    page.wait_for_function("window.qResult || window.qError", timeout=320000)
                    assert not page.evaluate("window.qError"), page.evaluate("window.qError")
                    row = page.evaluate("window.qResult")
                    if "photo" in row:
                        (OUT / "magic-q-prewarm.jpg").write_bytes(base64.b64decode(row.pop("photo")))
                    assert not errors, errors
                    suffix = f"-control{args.settle_frames}" if args.settle_frames else ""
                    results[f"{scene}-{el}{suffix}"] = row
                    path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
                    print(scene, el, row["readyMs"], [a["maxMs"] for a in row["attempts"]], flush=True)


if __name__ == "__main__":
    main()
