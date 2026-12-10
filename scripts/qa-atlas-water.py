"""Independent Chrome smoke test of the actual disc renderer, without pointer lock."""

import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas/water")
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=1280, height=720))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )

    def error(msg):
        if len(errors) < 6:
            print(str(msg)[:1800], flush=True)
        errors.append(str(msg)[:250])

    p.on("pageerror", lambda err: error(err.stack))
    p.on(
        "console",
        lambda m: error(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None,
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """void Object.assign(window,{a:__game.atlas,s:__slime,original:__slime.decals,enter:async(n,i)=>{a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0]);if(!a.active)throw Error('travel failed')}})"""
    )

    def shot(name):
        p.screenshot(path=out / (name + ".jpg"), quality=94)
        print(
            name,
            e(
                "[a.active,s.position,s.latest?.count,s.latest?.centers?.[0],s.surfaceOffset(),a.ctx.camera.position.toArray(),a.stage?.camera.near,s.decals.contactCount,s.swimming,s.submerged,a.stage?.pipeline.composite.material.uniforms.atlasWet?.value]"
            ),
            flush=True,
        )

    e("enter(1,0)")
    p.wait_for_timeout(1350)
    shot("japan")
    for name, pitch, arm in [("low", -0.04, 7), ("far", 0.37, 21)]:
        e("([p,d])=>{s.pitch=p;s.arm=d}", [pitch, arm])
        p.wait_for_timeout(750)
        shot(name)
    e("s.pitch=.53;s.arm=6")
    p.keyboard.down("a")
    p.wait_for_timeout(1050)
    shot("trail")
    assert e("s.decals!==original && s.decals.contactCount>0")
    p.keyboard.up("a")
    e("enter(3,5)")
    p.wait_for_timeout(1200)
    e(
        """()=>{const t=a.terrain;for(let x=900;x<1960;x+=8)for(let z=-300;z<300;z+=8){
 const y=t.water(x,z);if(y==null||y-t.height(x,z)<5||t.top(x,z,t.height(x,z),400)>y-4)continue
 if([1,-1].some(i=>[t.water(x+i*8,z),t.water(x,z+i*8)].some(h=>h==null)))continue
 s.arm=4;s.pitch=.24;a.move([x,y+.25,z]);return}throw Error('no pool')}"""
    )
    p.wait_for_timeout(180)
    shot("splash")
    p.keyboard.down("w")
    p.wait_for_timeout(850)
    shot("swim")
    assert e(
        "s.swimming && [...a.stage.world.water.mats.values()].some(m=>m.uniforms.uContactWave.value.some(w=>w.w>0))"
    )
    p.keyboard.up("w")
    p.keyboard.down("c")
    p.wait_for_function(
        "s.submerged&&a.stage.pipeline.composite.material.uniforms.atlasWet.value===1", timeout=10000
    )
    p.wait_for_timeout(600)
    shot("dive")
    assert e("s.latest.count>500 && a.stage.pipeline.composite.material.uniforms.atlasWet.value===1")
    p.keyboard.up("c")
    p.keyboard.down("Space")
    p.wait_for_function("a.stage.pipeline.composite.material.uniforms.atlasWet.value===0", timeout=10000)
    p.keyboard.up("Space")
    shot("rise")
    e("enter(3,0)")
    p.wait_for_timeout(1200)
    e("s.pitch=.55;s.arm=5")
    p.keyboard.down("a")
    p.wait_for_timeout(1200)
    p.keyboard.up("a")
    shot("paving")
    # Compare identical time, camera and geometry with just the wet material disabled.
    changed = e(
        """()=>{
      const st=a.stage, el=document.createElement('canvas')
      el.width=640;el.height=360
      const ctx=el.getContext('2d',{willReadFrequently:true})
      const pixels=on=>{
        s.decals.material.visible=on
        st.drawFrame(st.clock)
        ctx.drawImage(st.renderer.domElement,0,0,640,360)
        return ctx.getImageData(0,0,640,360).data
      }
      const off=pixels(false),on=pixels(true)
      let count=0
      for(let i=0;i<on.length;i+=4)if(Math.abs(on[i]-off[i])+Math.abs(on[i+1]-off[i+1])+Math.abs(on[i+2]-off[i+2])>20)count++
      return count
    }"""
    )
    print("wet film pixels", changed, flush=True)
    assert changed > 40
    e("a.home()")
    assert e("s.decals===original&&!a.active")
    b.close()
    assert not errors, errors[:3]
