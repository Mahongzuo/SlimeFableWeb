"""End-to-end sample checks using only the isolated browser and preview save.
Fast-forward the crop and pen clocks instead of waiting for real minutes."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, json

out = Path("qa/evidence/meadow")
out.mkdir(parents=True, exist_ok=True)
mode = sys.argv[1]
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport={"width": 1280, "height": 720}, has_touch=True)
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    errors = []
    p.on("pageerror", lambda ex: (errors.append(str(ex)), print(ex, flush=True)))
    e = p.evaluate

    def shot(k):
        p.screenshot(path=out / (mode + "-" + k + ".jpg"), quality=92)

    def act(k):
        p.locator('[data-m="' + k + '"]').click(timeout=12000)

    def nav(i):
        p.locator("#orchard-preview button").nth(i).click(timeout=12000)

    try:
        p.goto("http://127.0.0.1:5180/?meadow=" + mode, wait_until="domcontentloaded", timeout=120000)
        p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
        p.wait_for_timeout(1600)
        e(
            """()=>{Object.assign(window,{g:__game,a:__app,v:__game.stars,l:__game.save.data.life});window.f=v.field;
   window.farms=f?.farms??g.farmRegistry;window.plot=f?f.key(f.sites.find(s=>s.kind==='农田')):'farm-1-0';
   // Move the occupied coop through the actual builder and verify removal is refused.
   if(f){
    const b=f.builder,old=f.s.built.find(x=>x.asset==='meadow-coop'),key=f.key(old);
    b.remove(old);if(!f.s.built.includes(old))throw Error('occupied star removal');
    const next=structuredClone(f.s.built),m=next.find(x=>x.id===old.id);
    m.yaw=(m.yaw??0)+Math.PI;b.commit(next);
    if(f.key(m)!==key||f.s.built.find(x=>x.id===old.id).yaw!==m.yaw)throw Error('star rotate')
   }else{
    const b=g.builder,old=l.home.placed.find(p=>p.id==='preview-hens'),x=old.x;
    b.removeProp(old);if(!l.home.placed.includes(old))throw Error('occupied island removal');
    for(const dx of [1,-1,2,-2,3,-3,5,-5,7,-7,9,-9]){
     const y=b.host.ground(x+dx,old.z);if(y==null)continue;
     b.commitProp({...old,x:x+dx,y});if(old.x!==x)break
    }
    if(old.x===x)throw Error('island move')
   }
   window.c=Object.values(l.meadow.pens).find(c=>c.birds.length);
   for(const k of ['prod-egg','prod-chicken','crop-corn','crop-tomato','art-grain'])delete l.bag[k];
   l.plots[plot]=null;__slime.element=0;
   window.pick=k=>{if(!farms.plantSeed(plot,'seed-'+k))throw Error('seed '+k);let p=l.plots[plot];p.grown=999999;p.ripeSince=Date.now();p.pollinated=true;farms.interaction(plot).act()};
   pick('corn');pick('corn');pick('tomato');if(l.plots[plot].round!==2)throw Error('tomato regrowth');
   c.birds=c.birds.slice(0,2);for(const b of c.birds){b.age=b.eggs=b.bond=0}c.feed=c.water=0;c.at=Date.now();
   window.interact=kind=>{if(f){f.nearest=f.sites.find(s=>s.asset==='meadow-'+kind);f.interact()}else if(kind==='coop')g.builder.getInteractables(g.player).find(x=>x.id==='meadow-preview-hens').act();else g.zones.interactables.find(x=>x.id==='cook-stove').act()}
  }"""
        )
        nav(1)
        act("close")
        e("interact('coop')")
        act("mill")
        act("feed")
        act("water")
        e("c.at-=24*60000")
        act("collect")
        assert e("l.bag['prod-egg']") >= 2
        for i in e("c.birds.map(b=>b.id)"):
            act("pet/" + str(i))
        act("breed")
        assert e("!!c.nest")
        e("c.at-=16*60000")
        act("hatch")
        assert e("c.birds.length") == 3
        i = str(e("c.birds[0].id"))
        act("confirm/" + i)
        shot("confirm")
        act("confirm/0")
        assert e("c.birds.length") == 3
        act("confirm/" + i)
        act("ship/" + i)
        assert e("l.bag['prod-chicken']") == 2
        act("close")
        nav(2)
        act("close")
        e("interact('kitchen')")
        act("mode/free")
        act("add/crop-tomato")
        act("add/prod-egg")
        act("cook")
        act("skip")
        assert e("l.bag['food-tomato-egg']") == 1
        act("mode/book")
        act("recipe/food-chicken-corn")
        act("cook")
        e("Object.values(l.meadow.jobs)[0].start=Date.now()-5200")
        e("""document.querySelector('[data-m="heat"]').click()""")
        assert e("Object.values(l.meadow.jobs)[0].fine")
        act("close")
        e("Object.values(l.meadow.jobs)[0].start-=10000")
        p.wait_for_function("l.bag['food-chicken-corn']===1")
        nav(2)
        p.wait_for_timeout(1200)
        shot("finished")
        act("help")
        p.keyboard.press("F1")
        act("close")
        nav(0)
        p.wait_for_timeout(900)
        stats = e(
            """async()=>{const d=[],calls=[],tri=[],info=a.renderer.info;let last=performance.now();for(let i=0;i<120;i++){info.reset();await new Promise(requestAnimationFrame);const t=performance.now();d.push(t-last);last=t;calls.push(info.render.calls);tri.push(info.render.triangles)}for(const values of [d,calls,tri])values.sort((a,b)=>a-b);
  return {world:f?'sun':'island',width:innerWidth,height:innerHeight,frames:d.length,medianMs:d[59],p95Ms:d[113],fps:120000/d.reduce((a,b)=>a+b),medianReportedCalls:calls[59],medianReportedTriangles:tri[59],memory:a.renderer.info.memory,vertices:f?v.body.frame?.count:__slime.latest?.count,ordinarySaveUntouched:!localStorage.getItem('slimefable.web.save.v1'),eggs:l.bag['food-tomato-egg'],soup:l.bag['food-chicken-corn'],fine:l.meadow.fine['food-chicken-corn'],birds:c.birds.length,round:l.plots[plot].round,build:document.querySelector('script[type=module][src]')?.src}}"""
        )
        assert stats["ordinarySaveUntouched"] and stats["fine"] == 1 and stats["birds"] == 2
        print(stats, flush=True)
        p.reload(wait_until="domcontentloaded", timeout=120000)
        p.wait_for_function("document.body.dataset.meadow==='ready'", timeout=180000)
        assert e("Object.values(__game.save.data.life.meadow.pens).find(c=>c.birds.length).birds.length") == 2
        assert e("__game.save.data.life.bag['food-chicken-corn']") == 1
        assert not errors, errors
        stats["occupiedRemovalBlocked"] = True
        stats["moveOrRotate"] = True
        stats["reload"] = True
        stats["pageErrors"] = errors
        (out / (mode + "-loop.json")).write_text(json.dumps(stats, indent=2))
    except Exception:
        shot("loop-error")
        print(e("document.querySelector('#meal')?.innerText"), flush=True)
        raise
    finally:
        b.close()
