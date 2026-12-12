"""Measure the same riverside routes in the baseline and candidate production builds."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/china-city-play")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
    page.goto("http://127.0.0.1:5180/", wait_until="domcontentloaded")
    page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=240000)
    if page.get_by_text("暂时不养", exact=True).is_visible():
        page.get_by_text("暂时不养", exact=True).click()
    rows = []
    for i in [5, 6]:
        page.evaluate("""async i=>{const a=window.a=__game.atlas;a.book.open();a.book.v=3;a.book.r=undefined;a.book.paint();
          a.book.dialog.querySelectorAll('.wa-card--reg')[i].click(); const r=a.book.r;await a.go(r,r.points[0]);}""", i)
        row = page.evaluate("""()=>{const t=a.terrain; const points=t.r.i===5?[[1800,-150],[1780,-155],[1780,-135],[1780,-115],[1800,-110],[1920,-230]]:[[1522,-60],[1522,-20],[1522,0],[1514,-55],[1522,24],[1494,50]];
          return {city:t.r.en,gate:t.sites[0].land,points:points.map(([x,z])=>[x,z,t.height(x,z),t.top(x,z,t.height(x,z)),t.water(x,z)])}}""")
        print(row, flush=True)
        page.evaluate("""()=>{const p=a.region.i===5?[1330+0.13*92,5.55,92]:[1522,82,34];a.move(p);a.s.arm=7}""")
        page.wait_for_timeout(2500)
        row.update(page.evaluate("""async()=>{let times=[];for(let i=0;i<151;i++){a.s.yaw+=0.003;times.push(await new Promise(requestAnimationFrame))}
          const d=times.slice(31).map((v,i)=>v-times[30+i]).sort((a,b)=>a-b);return {median:d[59],p95:d[113]}}"""))
        rows.append(row)
        (out / (sys.argv[1]+".json")).write_text(json.dumps(rows, indent=2))
    browser.close()
