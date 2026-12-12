"""Standalone production probes. No desktop, no cursor lock."""
from playwright.sync_api import sync_playwright
import os,sys,time,json,math
from pathlib import Path
out=Path('qa/evidence/ninth')
base=os.getenv('ATLAS_BASE','http://127.0.0.1:5180/')
names='new-york chicago miami new-orleans las-vegas los-angeles san-francisco seattle'.split()
mode=sys.argv[1]
touch='touch' in sys.argv
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-precise-memory-info'])
 p=b.new_page(viewport={'width':844 if touch else 1280,'height':480 if touch else 800},has_touch=touch,is_mobile=touch)
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"""+('en' if touch else 'zh')+"""');if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
 p.on('response',lambda r:print('http',r.status,r.url[:170].encode('ascii','replace'),flush=True) if r.status>=400 else None)
 p.on('pageerror',lambda msg:print('ERROR',str(msg).encode('ascii','replace'),flush=True))
 warnings=[]
 p.on('console',lambda m:print(m.text[:650].encode('ascii','replace'),flush=True) if m.type=='error' or 'feedback loop' in m.text.lower() and not warnings and not warnings.append(1) else None)
 e=p.evaluate
 p.goto(base,wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=240000)
 for name in ['暂时不养','Not yet']:
  later=p.get_by_text(name,exact=True)
  if later.is_visible():later.click()
 def snap(key):
  p.wait_for_timeout(350)
  p.screenshot(path=out/(slug+'-'+key+'.jpg'),quality=86)
 def land(i):
  e("""async i=>{const a=window.a=__game.atlas;a.book.open();a.book.v=5;a.book.r=undefined;a.book.paint();
    a.book.dialog.querySelectorAll('.wa-card--reg')[i].click();const r=a.book.r;await a.go(r,r.points[0]);
    Object.assign(window,{s:a.s,h:a.local,t:a.terrain,c:a.local?.city,n:a.local?.ninth})}""",i)
 def save(s,obj):(out/(s+'.json')).write_text(json.dumps(obj,indent=1,ensure_ascii=False),encoding='utf8')
 rows=[]
 schedule=list(enumerate(names))
 if 'twice' in sys.argv:schedule*=2
 for i,slug in schedule:
  if any(q in names for q in sys.argv) and slug not in sys.argv:continue
  print(slug,mode,flush=True)
  start=time.monotonic()
  land(i)
  if not e('h!=null'):
   snap('fail');print(e('document.body.innerText.slice(-750)').encode('ascii','replace'));raise AssertionError(slug)
  load=time.monotonic()-start
  if mode in ['before','after','survey','profile']:
   snap(mode)
   perf=e("""async()=>{let t=[];for(let i=0;i<121;i++)t.push(await new Promise(requestAnimationFrame));
    const d=t.slice(1).map((v,i)=>v-t[i]).sort((x,y)=>x-y);return {median:d[59],p95:d[113],heap:performance.memory.usedJSHeapSize}}""")
   rows.append(dict(city=slug,load=round(load,2),**perf))
   save(mode,rows)
   if mode=='before':
    survey=e("""()=>{const [x,y,z]=t.sites[0].land, blocked=[...h.goods.entries,...h.residents.entries,...h.workshops.entries].map(p=>[Math.round(p.x-x),Math.round(p.z-z)]);
      let rows=[];for(let dz=-50;dz<=50;dz+=2){let line='';for(let dx=-60;dx<=60;dx+=2){const u=x+dx,v=z+dz,H=t.height(u,v),Y=t.top(u,v,H,500);
      line+= !dx&&!dz?'@':blocked.some(([a,b])=>Math.hypot(a-dx,b-dz)<2.6)?'*':(t.water(u,v)??-Infinity)>H+.1?'~':Y-H>1?'#':Math.abs(Y-y)>1?'^':'.'}rows.push(line)}
      let sea=[];if(t.r.i===2)for(let x=1100;x<1800;x+=10)for(let z=-180;z<360;z+=10){let y=t.height(x,z);if(t.water(x,z)>y+.5){sea.push([x,z]);break}}
      return {gate:[x,y,z],yaw:s.yaw,sites:t.sites.slice(0,4).map(q=>q.land),blocked,rows,sea}}""")
    save(slug+'-grid',survey)
  if mode=='sites':
   import subprocess
   city=[[2292,-148],[1964,-69],[1258,30],[2387,65],[2336,28],[2108,-178],[2448,-230],[1793,-72]][i]
   cand=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {nearest,grade,shore} from './src/world-atlas/series/world-slices/upstream/src/maps/vol5/plan.js'
    let i=%s,[x,z]=%s,list=[];for(let u=x-104;u<=x+104;u+=4)for(let v=z-100;v<=z+100;v+=4)for(let r of [0,1]){
     let d=Math.hypot(u-x,v-z),ok=true,gradient=0
     for(let j=-12;j<=12 && ok;j+=4)for(let k=-4;k<=4;k+=4){
      let X=u+(r?k:j),Z=v+(r?j:k)
      if(nearest(i,X,Z).d<9||shore(i,X,Z)<3)ok=false
      if(k===0&&j===12)gradient=Math.abs(grade(i,X,Z)-grade(i,2*u-X,2*v-Z))
     }
     if(ok)list.push([u,v,r,Math.round(gradient*100)/100,d-(i===6?Math.min(5,gradient)*12:0)])
    }console.log(JSON.stringify(list.sort((a,b)=>a[4]-b[4]).slice(0,190)))"""%(i,city)]))
   result=e("""cand=>{let good=[];for(const [x,z,r,g] of cand){let max=0,ys=[],fail=false;
     for(let j of [0,-12,12,-6,6,-9,9,-3,3]){if(fail)break;for(let k of [0,-4,4,-2,2]){
       const X=x+(r?k:j), Z=z+(r?j:k),y=t.height(X,Z),h=t.top(X,Z,y,300);
       if(h-y>.64||t.water(X,Z)>y-.1||[...window.h.goods.entries,...window.h.workshops.entries].some(q=>Math.hypot(q.x-X,q.z-Z)<2.5)){fail=true;break}
       if(!k)ys.push(+h.toFixed(2));max=Math.max(max,Math.abs(h-ys[ys.length-1]))
     }}
     if(!fail){good.push([x,z,r,g,max,ys]);if(good.length>=4)break}
    }return good}""",cand)
   if i==2:result+=e("""()=>Array.from({length:30},(_,j)=>{const x=1220+j*2,y=t.height(x,30);return [x,y,t.water(x,30),t.top(x,30,y,30)]})""")
   save(slug+'-sites',result)
  if mode=='after':
   assert e('!!n')
   save(slug+'-pose',e("""()=>({places:n.places,path:n.main.path,screen:!!n.route?.screen,geometry:n.art.boxes.length,night:a.night,support:n.places.map(([x,y,z])=>s.world.support(x,z,y+.6,true))})"""))
   if not i:
    e('s.arm=3;s.pitch=.28')
    p.wait_for_timeout(1200);snap('restored')
    normal=e('s.latest.radii[0]')
    p.keyboard.down('c');p.wait_for_timeout(850)
    flat=e('s.latest.radii[0]');snap('flattened');p.keyboard.up('c')
    save('fluid',dict(normal=normal,flat=flat,mesh=e('s.latest.count'),feedback=len(warnings)))
   for tag,j,yaw,pitch,arm in [('street',1,0,.18,9),('low',1,.52,.06,7),('far',1,-.68,.53,19),('alley',6,2.5,.16,8),('play',0,None,.25,8),('night',1,-.32,.19,8)]:
    e("""([j,yaw,pitch,arm,night])=>{n.travel(j);s.yaw=yaw??s.yaw;s.pitch=pitch;s.arm=arm;
       a.night=night;a.frame.contentWindow.setNight(night)}""",[j,yaw,pitch,arm,tag=='night'])
    p.wait_for_timeout(420);snap(tag)
   p.keyboard.press('F1')
   assert e("a.book.help && a.book.dialog.textContent.includes(n.q.title[0])")
   p.keyboard.press('Escape')
   e("a.night=false;a.frame.contentWindow.setNight(false)")
  if mode=='spring':
   e("n.travel(7);s.yaw=.54;s.arm=7")
   p.wait_for_function("h.spot?.id==='ninth' && s.grounded",timeout=3500)
   p.keyboard.press('f')
   try:
    p.wait_for_function("!n.leap&&s.grounded&&s.position[1]-n.art.shop[1]>3",timeout=9200)
    snap('roof')
    if i:
     p.keyboard.press('f')
     p.wait_for_function("!n.leap && s.grounded && Math.abs(s.position[2]-n.places[5][2])<1.8",timeout=8400)
    ok=True
   except Exception:
    ok=False
    snap('spring-fail')
   rows.append(dict(city=slug,ok=ok,delta=e("s.position.map((v,j)=>v-n.art.shop[j])")))
   save('spring',rows)
  if mode in ('play','extras','finale'):
   prefix='touch' if touch else 'keyboard'
   def wait(cond,timeout=14000):p.wait_for_function(cond,timeout=timeout)
   def press():
    if touch:p.touchscreen.tap(422,322)
    else:p.keyboard.press('f')
   def go(expr):
    e('()=>{const q='+expr+';a.move([q[0],q[1]+.09,q[2]])}')
    p.wait_for_timeout(160)
   def act():
    wait("['ninth','city-activity'].includes(h.spot?.id)",4500);press()
   def help():
    for w,bh in [(390,844),(844,390)]:
     p.set_viewport_size(dict(width=w,height=bh))
     p.wait_for_timeout(370)
     p.locator('#game-ui .hud-buttons [data-act=guide]').click(timeout=7000)
     wait('a.book.help && a.book.dialog.open',3000)
     assert e('a.book.help && a.book.dialog.open && a.book.dialog.textContent.includes(n.q.title['+str(int(touch))+'])')
     p.locator('dialog.wa-book main p').last.scroll_into_view_if_needed(timeout=3000)
     assert e('a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2')
     p.locator('dialog.wa-book .wa-go').click()
     p.keyboard.press('F1');wait('a.book.help && a.book.dialog.open');p.keyboard.press('Escape')
    p.set_viewport_size(dict(width=844 if touch else 1280,height=480 if touch else 800))
   def goto(j):
    p.keyboard.press('m')
    p.locator('[data-ninth-go="'+str(j)+'"]').click(timeout=4000)
    p.wait_for_timeout(230)
   def hold(k,on=True):
    if not touch:
     (p.keyboard.down if on else p.keyboard.up)(k);return
    if on:
     bb=p.locator('.wa-flight-touch button[data-key="'+k+'"]').bounding_box()
     assert bb
     p.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
     p.mouse.down()
    else:p.mouse.up()
   try:
    if mode=='play':
     if 'quick' not in sys.argv:help()
     goto(0);e('void(window.r=n.main)')
     cash=e('a.save.data.life.coins')
     times=e('r.state.completions')
     act();wait('r.playing',3000)
     if i==2:
      snap(prefix+'-live')
      # Steer through alternating gates. The visual wave and scoring board share a transform.
      for goal in [26.5,33.5,26.5]:
       stage=e('r.step')
       key='a' if goal<30 else 'd'
       if touch:
        bb=p.locator('.wa-water-pad').bounding_box()
        p.mouse.move(bb['x']+bb['width']*(.08 if key=='a' else .92),bb['y']+bb['height']/2);p.mouse.down()
       else:p.keyboard.down(key)
       wait('Math.abs(r.surfZ-'+str(goal)+')<1.32',5500)
       if touch:p.mouse.up()
       else:p.keyboard.up(key)
       wait('r.step>'+str(stage),9500)
      wait('r.state.step===4',22000)
     else:
      for k in range(1,4):
       if i==6 and k>1:pass
       else:go('r.path['+str(k)+']')
       if k==1:snap(prefix+'-live')
       if i==0:
        for retry in range(6):
         wait('!r.shot && Math.abs(r.power-.5)<.019')
         press();wait('!r.shot')
         if e('r.state.step')>k:break
       if i==3:
        for retry in range(14):
         wait('Math.abs((r.beat%8)-r.expected()+.075)<.09')
         press()
         if e('r.state.step')>k:break
       if i==1:
        e('s.yaw=0')
        if k==2:hold('KeyC')
        for retry in range(4):
         wait('r.ready');press()
         if e('r.state.step')>k:break
        if k==2:hold('KeyC',False)
       if i==4:
        go('[r.target[0]+4,r.target[1],r.target[2]]')
        e('s.yaw=Math.PI/2')
        hold('KeyG');p.wait_for_timeout(100);hold('KeyG',False)
        if touch:
         bb=p.locator('.wa-water-pad').bounding_box()
         p.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']*.1);p.mouse.down()
        else:p.keyboard.down('w')
        wait('s.position[0]-r.target[0]<1.95',6500)
        if touch:p.mouse.up()
        else:p.keyboard.up('w')
        wait('r.hasClone',4000);act()
        hold('KeyX');p.wait_for_timeout(640);hold('KeyX',False)
       if i==5:
        if k==2:
         hold('KeyC');go('[r.target[0],r.target[1],r.target[2]-1.2]');wait('r.passed',3500);go('r.target');hold('KeyC',False)
        wait('r.ready');act()
       if i==6:wait('r.ready');act()
       if i==7:hold('KeyC');wait('r.state.step>'+str(k));hold('KeyC',False)
       wait('r.state.step>'+str(k),4200)
     go('r.path[4]')
     if 'resume' in sys.argv:
      e('a.flight(true)')
      p.wait_for_timeout(220)
      assert e('!r.playing && r.state.step===4')
      goto(0);act();wait('r.playing && r.state.step===4')
      go('r.path[4]')
     act();wait('r.state.completions==='+str(times+1),4000)
     assert e('a.save.data.life.coins')==cash+(0 if times else 15)
     snap(prefix+'-clear')
     rows.append(e('({id:t.r.id,progress:{...r.state},shells:a.save.data.life.coins,surface:s.latest?.count,screen:!!r.screen})'))
    elif mode=='extras':
     for j in [3,4,0,1,2]:
      p.wait_for_function('n.rest<=0')
      go('n.places['+str(j+2)+']')
      act()
      if j<3:
       wait('n.side==='+str(j),3000)
       kind=e('n.mode')
       if kind=='film':
        e('n.main.state.completions=1')
        act()
       if kind in ('serve','light','latte','chase'):
        for hit in range(9):
         if e('n.side<0'):break
         if kind=='latte':hold('KeyC',e('n.score!==1'))
         if kind=='chase':go('n.objects[n.side].position.toArray().map((v,j)=>j===1?v-.5:v)')
         if kind in ('serve','light'):wait('n.ready')
         act();p.wait_for_timeout(140)
        if kind=='latte':hold('KeyC',False)
       elif kind=='slide':
        hold('KeyC');wait('n.drift>.96');hold('KeyC',False)
       elif kind=='echo':
        for hit in range(12):
         if e('n.side<0'):break
         wait('Math.abs(n.clock/.62-4-n.pattern[n.score]+.10)<.16')
         act()
      wait('n.side===-1 && !!n.tape.visits[n.key('+str(j)+')]',3500)
     rows.append(e('({id:t.r.id,visits:[0,1,2,3,4].map(j=>n.tape.visits[n.key(j)])})'))
    if mode=='finale' or (mode=='play' and i==7 and all('id' in row for row in rows) and len(rows)==8):
     if mode=='finale':e("""()=>{const a=n.a;for(const slug of ['new-york','chicago','miami','new-orleans','las-vegas','los-angeles','san-francisco','seattle'])a.data.cities['world-slices/vol05/'+slug]={step:0,best:20,elapsed:0,completions:1}}""")
     goto(1);go('n.art.shop');act();wait('n.rec.open')
     p.locator('.ninth-tracks button').last.click()
     p.locator('.ninth-mix button').filter(has_text='BPM').click()
     p.locator('.ninth-mix button').filter(has_text='F1').click()
     wait('a.book.help && a.book.dialog.open');p.keyboard.press('Escape')
     for k in range(8):p.locator('.ninth-mix > button').nth(3+k%3).click()
     snap(prefix+'-mix')
     p.locator('.ninth-mix > button').last.click();wait('n.tape.edition===1')
     assert e('n.tape.bpm===112 && n.tape.order[0]===7 && n.tape.beats.length===8')
     p.keyboard.press('b');p.locator('[data-dextab=ninth]').click(timeout=4500)
     snap(prefix+'-journal')
     save('mix-'+prefix,e('n.tape'))
     p.keyboard.press('b')
   except Exception as err:
    import traceback
    traceback.print_exc(limit=1)
    print(slug,'failure',str(err)[:170].encode('ascii','replace'),flush=True)
    snap(prefix+'-problem')
    rows.append(e("""({failure:t.r.id,p:s.position,step:n.main.state.step,spot:h.spot?.id,goal:n.target,clock:n.main.clock,ready:n.route?.ready,key:[...s.keys],shots:s.latest?.shots.map(m=>m.center),help:a.book.help,mode:s.mode})"""))
    p.mouse.up()
    e('a.book.close();s.keys.clear();n.rec.close()')
   save(mode+'-'+prefix+('-'+slug if slug in sys.argv else ''),rows)
