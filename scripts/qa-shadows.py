"""Disposable production comparison. Never requests pointer lock."""
import json,sys,time,os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/china-shadows')
mode=sys.argv[1]
cities='beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen'.split()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':1280,'height':800},has_touch=True)
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
 if mode=='en':p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
 p.on('pageerror',lambda e:print('PAGE',e,flush=True))
 e=p.evaluate
 p.on('console',lambda m:print(m.text[:200],flush=True) if m.type=='error' else None)
 p.on('response',lambda r:print('resource',r.status,r.url[:125],flush=True) if r.status>=400 and r.url.startswith('http://127.0.0.1:') else None)
 p.goto(os.getenv('SHADOWS_BASE','http://127.0.0.1:5180/'),wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=240000)
 for txt in ('暂时不养','Not yet'):
  if p.get_by_text(txt,exact=True).is_visible():p.get_by_text(txt,exact=True).click()
 for i in (list(map(int,sys.argv[2:])) or range(8)):
  name=cities[i]
  t=time.time()
  e("""async i=>{const a=window.a=__game.atlas;a.book.open();a.book.v=3;a.book.r=undefined;a.book.paint();
   a.book.dialog.querySelectorAll('.wa-card--reg')[i].click();const r=a.book.r;await a.go(r,r.points[0]);window.s=a.s;window.h=a.local;window.c=h.shadows}""",i)
  print(name,round(time.time()-t,2),flush=True)
  row=dict(load=round(time.time()-t,2),gate=e("a.terrain.sites[0].land"))
  snap=lambda label:p.screenshot(path=out/(mode+'-'+name+'-'+label+'.jpg'),quality=86)
  p.wait_for_timeout(750)
  if mode in ('profile','repeat'):
   runs=[]
   for j in range(4):
    if j:
     e("j=>{const [x,y,z]=c.rooms[j-1];a.move([x,y+.14,z+4.92]);s.arm=9;s.pitch=.21;s.yaw=-.36}",j)
    p.wait_for_timeout(1050)
    runs.append(e("""async()=>{
     let calls=0,peak=0,ts=[];
     c.art.root.traverse(o=>{if(o.isMesh)o.onBeforeRender=()=>calls++});
     for(let i=0;i<153;i++){
      s.yaw+=.004;const t=await new Promise(requestAnimationFrame);
      if(i>32)ts.push(t-prev);
      var prev=t;peak=Math.max(peak,calls);calls=0;
     }
     ts.sort((a,b)=>a-b);return {p95:ts[113],median:ts[59],peak,memory:performance.memory?.usedJSHeapSize};
    }"""))
   row['runs']=runs
   print(name,row,flush=True)
   (out/(mode+'-'+name+'.json')).write_text(json.dumps(row))
  elif mode in ['before','after']:
   snap('gate')
   row.update(e("""async()=>{let times=[];for(let i=0;i<151;i++){s.yaw+=0.003;times.push(await new Promise(requestAnimationFrame))}
   const d=times.slice(31).map((v,i)=>v-times[30+i]).sort((a,b)=>a-b);return {median:d[59],p95:d[113],memory:performance.memory?.usedJSHeapSize,views:a.terrain.sites.map(v=>[v.x,v.z])}}"""))
   if mode=='before':
    row['sites']=e("""()=>{let t=a.terrain,[x0,y0,z0]=t.sites[0].land;
    let sites=[[[1010,-145],[1030,140]],[[1125,-315],[942,20]],[[1187,28],[1150,-82]],[[1700,55],[1470,-114]],[[1180,34],[1280,-39]],[[1816,-95],[1880,-194]],[[1536,-41],[1522,42]],[[1260,27],[1330,-75]]][t.r.i];
    return [[x0,z0],...sites].map(([u,v])=>{let opts=[];for(let j=-16;j<=16;j++)for(let k=-16;k<=16;k++){
    let x=Math.round(u+5*j),z=Math.round(v+5*k),y=t.height(x,z),d=Math.hypot(x-u,z-v);
    if(y<1||Math.hypot(x-x0,z-z0)<17||Math.abs(z)>x*.403-18||t.trees(x,z,11).some(b=>Math.abs(b.min[0]-x)<10&&Math.abs(b.min[2]-z)<9))continue;
    if(t.stage.world.colliders[t.r.i].some(b=>Math.abs(b.x-x)<(b.hw||b.r)+10&&Math.abs(b.z-z)<(b.hd||b.r)+9))continue;
    if([-9,0,9].some(a=>[-8,0,8].some(b=>Math.abs(t.height(x+a,z+b)-y)>.6)))continue;
    opts.push([x,z,d])}
    let list=[];for(let [x,z] of opts.sort((a,b)=>a[2]-b[2])){
    if(list.some(q=>Math.hypot(x-q[0],z-q[1])<14))continue;
    let y=t.height(x,z),tops=[-8,-4,0,4,8].flatMap(a=>[-7,-3,0,3,7].map(b=>t.top(x+a,z+b,y,60)));
    if(Math.max(...tops)-y<1)list.push([x,z,+Math.max(...tops).toFixed(2)]);if(list.length>=5)break}
    return list})}""")
   else:
    row['sites']=e("c?.rooms")
    row['batches']=e("""()=>{let count=0;c.art.root.traverseVisible(o=>{if(o.isMesh)count++});return count}""")
   print(row,flush=True)
   (out/(mode+'-'+name+'.json')).write_text(json.dumps(row))
   if mode=='after':exec(Path('scripts/qa-shadows-route.py').read_text(encoding='utf8'))
  elif mode=='verify':
   modes={0:['retry','roundtrip'],3:['roundtrip'],5:['roundtrip'],6:['final']}[i]
   for mode in modes:exec(Path('scripts/qa-shadows-play.py').read_text(encoding='utf8'))
   mode='verify'
  elif mode=='walk':
   exec(Path('scripts/qa-shadows-walk.py').read_text(encoding='utf8'))
  elif mode in ['quests','sides','ui','en','final','check','retry','roundtrip']:
   exec(Path('scripts/qa-shadows-play.py').read_text(encoding='utf8'))
  else:exec(Path('scripts/qa-shadows-route.py').read_text(encoding='utf8'))
 b.close()
