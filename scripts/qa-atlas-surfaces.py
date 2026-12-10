"""Probe real district collision windows at landmarks, without moving a desktop cursor."""

from pathlib import Path
import sys, json
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas")
out.mkdir(parents=True, exist_ok=True)
results = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=1280, height=720))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    for n, i in [(3, 6), (2, 5), (5, 0), (5, 4)]:
        e(
            """async ([n,i])=>{const a=window.a=__game.atlas;a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}""",
            [n, i],
        )
        assert e("a.active")
        row = e(
            """()=>{const t=a.terrain,s=a.s,home=[...s.position],hits=[],points=t.sites.filter(q=>q.p.kind==='poi').slice(0,6)
   let rays=0,layers=0,mismatch=0
   for(const p of points){
    a.stream([p.x,p.y,p.z])
    for(let u=-18;u<=18;u+=3)for(let v=-18;v<=18;v+=3){
     const x=p.x+u,z=p.z+v,ground=t.height(x,z),high=s.world.support(x,z,ground+600,true)
     if(high==null||high<ground+2)continue
     rays++
     const hit=!!s.world.cast([x,high+2,z],[x,high-.5,z],.03)
     if(!hit)mismatch++
     const low=s.world.support(x,z,high-2,true)
     if(low==null||low>high-2||!hit||s.world.cast([x,low+.15,z],[x,low+1.65,z],.06))continue
     layers++;if(hits.length<6)hits.push({x,z,low,high})
    }
   }
   a.move(home);return {id:t.r.id,windows:points.length,rays,layers,mismatch,hits}}"""
        )
        results.append(row)
        print(row["id"], row["rays"], row["layers"], row["mismatch"], flush=True)
        (out / "surfaces.json").write_text(json.dumps(results, indent=2))
    e("a.home()")
    b.close()
