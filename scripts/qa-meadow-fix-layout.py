"""Exercise real placement, history, snapshots and the Beijing day boundary in a disposable preview."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import json

out = Path("qa/evidence/meadow-fixes")
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1280, "height": 720})
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    p.on("pageerror", lambda ex: errors.append(str(ex)))
    p.goto("http://127.0.0.1:5180/?meadow=island", wait_until="domcontentloaded", timeout=120000)
    p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
    e = p.evaluate
    e(
        """()=>{
 const g=__game,l=g.save.data.life,b=g.builder,h=b.host,id='home-plot-testbed';
 Object.assign(window,{g,l,b,h,id,now:Date.parse('2026-12-04T15:59:58Z')});
 Date.now=()=>window.now;
 const sites=[];
 for(let i=0;i<3000&&sites.length<2;i++){
 const x=Math.round(-30+Math.cos(i*2.4)*Math.sqrt(i)*1.5),z=Math.round(9+Math.sin(i*2.4)*Math.sqrt(i)*1.5),y=h.ground(x,z);
 const o={id:'testbed',itemId:'farm-bed-wood',x,y,z,yaw:0,scale:1,paidShells:0};
 if(y!=null&&!b.placementProblem(o,[...h.nativeFootprints,...l.home.placed,...sites]))sites.push(o)
 }
 if(sites.length!==2)throw Error('sites');
 window.sites=structuredClone(sites);l.home.placed.push(sites[0]);b.mountProp(sites[0]);b.syncAfterMutation();
 window.plant=()=>{l.plots[id]={crop:'seed-corn',planted:Date.now(),watered:0,grown:0};g.save.write()};
 window.go=()=>{const {x,y,z}=l.home.placed.find(o=>o.id==='testbed');__slime.teleport([x,y+.5,z-1.1])};
 plant();go();b.saveSnapshot('before');window.snap=l.home.snapshots.at(-1).id;
 }"""
    )
    boost = p.locator("#crop-boost")
    boost.wait_for(timeout=9000)
    assert e("g.focus.spot.id===id")
    e("window.write=g.save.write;g.save.write=()=>({ok:false})")
    boost.click()
    p.wait_for_timeout(300)
    assert e("!l.dailyCropBoost&&!l.plots[id].dailyRipe")
    e("g.save.write=write;void 0")
    p.keyboard.press("u")
    p.wait_for_function("l.dailyCropBoost?.used===1")
    e("b.commitProp(sites[1])")
    assert e('l.home.placed.find(o=>o.id==="testbed").x===sites[1].x&&l.plots[id].dailyRipe')
    assert e("b.history.restore(l,false)&&b.history.restore(l,true)")
    e("b.restoreSnapshot(snap);go()")
    assert e(
        'l.home.placed.find(o=>o.id==="testbed").x===sites[0].x&&l.plots[id].dailyRipe&&l.dailyCropBoost.used===1'
    )
    p.wait_for_timeout(650)
    p.keyboard.press("f")
    p.wait_for_function("!l.plots[id]", timeout=5000)
    e("b.restoreSnapshot(snap);go()")
    assert e("!l.plots[id]&&l.dailyCropBoost.used===1")
    e("plant()")
    boost.wait_for(timeout=6000)
    assert "4/5" in boost.inner_text()
    e("window.now+=2000")
    p.wait_for_function("document.querySelector('#crop-boost').textContent.includes('5/5')", timeout=5000)
    boost.click()
    p.wait_for_function("l.dailyCropBoost.day==='2026-12-05'&&l.dailyCropBoost.used===1")
    assert not errors, errors
    report = {
        "checks": [
            "failed save rollback",
            "move",
            "undo and redo",
            "restore layout before and after harvest",
            "live Beijing midnight reset",
        ],
        "quota": e("l.dailyCropBoost"),
        "errors": errors,
    }
    print(report, flush=True)
    (out / "layout.json").write_text(json.dumps(report, indent=2))
    b.close()
