"""Sample the hillside gallery and lakeside dock geometry in an isolated atlas session."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path("qa/evidence/china-city-play")
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    p=b.new_page(viewport=dict(width=1440,height=900))
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();")
    rows={}
    for city in ["hangzhou","chongqing"]:
        p.goto("http://127.0.0.1:5180/?city="+city,wait_until="domcontentloaded")
        p.wait_for_function("window.__game?.atlas?.local?.city && !__game.atlas.loading",timeout=200000)
        e=p.evaluate
        e("Object.assign(window,{a:__game.atlas,c:__game.atlas.local.city,s:__slime,t:__game.atlas.terrain})")
        if city=="hangzhou":
            row=e("""()=>{a.move([1780,-.14,-139]);return {
             archOpen:!s.world.cast([1780,.6,-142],[1780,.6,-128],.38),
             pierSolid:!!s.world.cast([1801,.6,-142],[1801,.6,-128],.38),
             deck:s.world.support(1780,-135,7.5,true),bed:s.world.support(1780,-135,.5,true),
             fender:(()=>{const [x,,z]=c.path[3];a.stream([x,0,z]);return !!s.world.cast([x,.25,z+3],[x,.25,z],.18)})(),
             berth:(()=>{const [x,,z]=c.path[3];return !s.world.cast([x-5,.44,z],[x+1,.44,z],.30)})()
            }}""")
            row.update(e("""()=>{let hit=null;
              for(let x=1790.05;x<=1790.3 && !hit;x+=.05)for(let z=-139.5;z<=-131 && !hit;z+=.25){
                if(t.water(x,z)===undefined||t.height(x,z)>-.5)continue;
                c.boatPos=[x,0,z];c.yaw=0;c.velocity=[2,2];c.turning=0;
                for(let i=0;i<28;i++)c.push(.016);
                const dx=c.boatPos[0]-x,dz=c.boatPos[2]-z;
                if(dz>.25 && dx<.14)hit={x,z,dx,dz};
              }c.restoreBoat();return {glancingSlide:hit}
            }"""))
            assert row['glancingSlide'],row
            assert row['archOpen'] and row['pierSolid'] and row['deck']>6 and row['bed']<0 and row['fender'] and row['berth'],row
        else:
            row=e("""()=>{const y=c.path[1][1];a.move([1528,y+.05,-19]);const floor=s.world.support(1531,-19,y+.12,true);
              const rail=s.world.cast([1528,y+.76,-19],[1533,y+.76,-19],.08);
              return {floor,shutter:!!rail,lowGap:!s.world.cast([1528,y+.16,-19],[1533,y+.16,-19],.055),
              upper:s.world.support(1541.4,-19,y+3.7,true),stair:s.world.support(1522,-19,y+.55,true)}
             }""")
            assert row['shutter'] and row['lowGap'] and row['upper']>row['floor']+3 and abs(row['floor']-row['stair'])<.8,row
            row.update(e("""()=>{const traffic=a.local.traffic, car=traffic.movers.find(q=>q.body.name==='v:car'),
              m=car.mover, p={};m.path.at(m.s0+m.speed*a.time,p,m.lane);
              const below=traffic.near(a.time,[p.x,p.y-8,p.z]);
              const above=traffic.near(a.time,[p.x,p.y,p.z]);
              return {bridgeTrafficHeight:p.y,underpassClear:!below.some(b=>b.name==='v:car' && Math.abs(b.min[1]-p.y)<2),
              bridgeOccupied:above.some(b=>b.name==='v:car' && Math.abs(b.min[1]-p.y)<2)} }"""))
            assert row['bridgeOccupied'] and row['underpassClear'],row
        rows[city]=row;print(city,row,flush=True)
        if city=='hangzhou':e("a.move([1780,-.14,-139])")
        for view,(yaw,pitch,arm) in enumerate([(1.25,.12,8),(-.72,.35,11),(1.9,.42,20)]):
            e("([yaw,pitch,arm])=>{s.yaw=yaw;s.pitch=pitch;s.arm=arm}",[yaw,pitch,arm])
            p.wait_for_timeout(750)
            p.screenshot(path=out/(city+'-seam-'+str(view)+'.jpg'),quality=88)
    (out/'seams.json').write_text(json.dumps(rows,indent=2))
    b.close()
