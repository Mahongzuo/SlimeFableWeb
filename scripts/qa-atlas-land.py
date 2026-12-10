"""Find nearby buildable square candidates for manual region overrides."""

import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=960, height=600))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=220000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e(
        """async ([n,i])=>{const a=window.a=__game.atlas;a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}""",
        list(map(int, sys.argv[2:4])),
    )
    for w in [10, 8, 6, 4]:
        found = e(
            """w=>{const t=a.terrain,o=t.sites[0],candidates=[]
   for(let x=140;x<2160;x+=6)for(let z=-Math.floor(x*.414)+23;z<x*.414-23;z+=6){
    if(Math.hypot(x,z)>2175)continue
    const y=t.height(x,z)
    let ok=true
    outer:for(const u of [-w/2,0,w/2])for(const v of [-w/2,0,w/2]){
      const h=t.height(x+u,z+v)
      if(Math.abs(h-y)>.5||(t.water(x+u,z+v)??-Infinity)>h-.2){ok=false;break outer}
    }
    if(ok)candidates.push({x,y,z,yaw:0,d:Math.hypot(x-o.x,z-o.z)})
   }
   const result=[]
   for(const q of candidates.sort((a,b)=>a.d-b.d)){
    if(!a.local.problem(q,w,w))result.push(q)
    if(result.length===4)break
   }
   return result}""",
            w,
        )
        print(w, found, flush=True)
        if found:
            break
    b.close()
