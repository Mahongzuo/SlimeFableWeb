"""American volume production checks in an isolated, pointer-lock-free browser."""
import json, os, sys, time, math
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/us-city-play")
out.mkdir(exist_ok=True, parents=True)
base = os.environ.get("ATLAS_BASE", "http://127.0.0.1:5180/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    slug=next((v for v in sys.argv if v in ['new-york','new-orleans']),None)
    touch='touch' in sys.argv
    lang='en' if 'en' in sys.argv else 'zh'
    page = browser.new_page(viewport={"width": 844 if touch else 1280, "height": 480 if touch else 800}, has_touch=touch,is_mobile=touch)
    page.add_init_script("localStorage.setItem('slimefable.locale.v1','"+lang+"');if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))")
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.goto(base+('?city='+slug if slug else ''), wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=240000)
    later = page.get_by_text("暂时不养",exact=True)
    if later.is_visible(): later.click()
    e=page.evaluate
    def land(i):
        e("""async i=>{const a=window.a=__game.atlas;a.book.open();a.book.v=5;a.book.r=undefined;a.book.paint();
            a.book.dialog.querySelectorAll('.wa-card--reg')[i].click();const r=a.book.r;await a.go(r,r.points[0]);}""",i)
    if slug:
        page.wait_for_function("window.__game?.atlas.local?.city && !__game.atlas.loading",timeout=240000)
        def bind(): e("Object.assign(window,{a:__game.atlas,s:__slime,c:__game.atlas.local.city})")
        bind()
        title=e('c.title()')
        prefix=slug+('-touch' if touch else '-desktop')
        if touch: cdp=page.context.new_cdp_session(page)
        def snap(name): page.screenshot(path=out/(prefix+'-'+name+'.jpg'),quality=85)
        def press():
            if touch:
                # Tap the on-screen control directly. Locator actionability polling can
                # delay a rhythm-game tap while the control's live caption changes.
                b=page.locator('#game-ui .prompt').bounding_box()
                assert b,e('[c.state,s.position]')
                page.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
            else:page.keyboard.press('f')
        def walk():
            held=False;source=None
            for _ in range(100):
                if e("a.local.spot?.id==='city-activity' && !!c.interactable()"):break
                d=e("""()=>{const p=s.position,g=c.target;s.yaw=Math.atan2(p[0]-g[0],p[2]-g[2]);return Math.hypot(p[0]-g[0],p[2]-g[2])}""")
                if touch:
                    if not held:
                        bb=page.locator('.form-controls .form-stick:visible').last.bounding_box()
                        source=(bb['x']+bb['width']/2,bb['y']+bb['height']/2,bb['height']*.39)
                        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=source[0],y=source[1],id=1)]))
                    cdp.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=source[0]+(.8 if _%2 else -.8),y=source[1]-source[2],id=1)]))
                elif not held:page.keyboard.down('w')
                held=True
                page.wait_for_timeout(110)
            if held:
                if touch:cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                else:page.keyboard.up('w')
            if not e("a.local.spot?.id==='city-activity' && !!c.interactable()"):
                snap('blocked');raise AssertionError(e('[s.position,c.target,c.state,s.mode]'))
            page.wait_for_timeout(90)
        for w,h in [(390,844),(844,390)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.locator('#game-ui .hud-buttons [data-act=guide]').click()
            assert e('a.book.help && a.book.dialog.open && a.book.dialog.textContent.includes(c.title())')
            page.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
            assert e('a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2')
            snap('help-'+str(w))
            page.locator('dialog.wa-book .wa-go').click()
            page.keyboard.press('F1');page.keyboard.press('F1')
        page.set_viewport_size(dict(width=844 if touch else 1280,height=480 if touch else 800))
        snap('gate')
        walk();press()
        page.wait_for_function('c.playing && c.state.step===1')
        e("""()=>{window.inputs=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{
          if(e.target.closest('.prompt'))inputs.push([type,c.power,c.beat%8,performance.now()]);
        },true)}""")
        cash=e('a.save.data.life.coins')
        stages=[]
        for step in [1,2,3,4]:
            if step==2 and 'resume' in sys.argv:
                page.keyboard.press('F2')
                page.get_by_role('menuitem',name='Fly' if lang=='en' else '飞行',exact=True).click()
                assert e('!c.playing && c.state.step===2')
                page.reload(wait_until='domcontentloaded')
                page.wait_for_function("window.__game?.atlas.local?.city && !__game.atlas.loading",timeout=240000);bind()
                assert e('c.state.step===2 && !c.playing')
                walk();press();page.wait_for_function('c.playing')
            walk()
            if step==2:
                page.keyboard.press('F1')
                state=e('[c.state.step,c.clock]')
                assert e("a.book.help && a.book.dialog.textContent.includes(c.title())")
                page.wait_for_timeout(400)
                assert e('[c.state.step,c.clock]')==state
                page.keyboard.press('Escape')
            snap('step-'+str(step))
            print(prefix,'step',step,flush=True)
            if step==4:press();break
            if slug=='new-york':
                if step==1:
                    page.wait_for_function('c.power<.14')
                    press();page.wait_for_function('!!c.shot');snap('shot')
                    page.wait_for_function('!c.shot');assert e('c.state.step===1')
                for attempt in range(8):
                    page.wait_for_function("!c.shot && Math.abs(c.power-.5)<.008")
                    press();page.wait_for_function('!c.shot && a.local.spot?.id==="city-activity" || c.state.step>'+str(step))
                    if e('c.state.step')>step:break
                page.wait_for_function('!c.shot')
            else:
                if step==1:
                    page.wait_for_function('c.beat%8<2')
                    press();assert e('c.state.step===1 && c.noteIndex===0')
                for attempt in range(14):
                    page.wait_for_function('Math.abs((c.beat%8)-c.expected()+.075)<.09')
                    press()
                    if e('c.state.step')>step:break
            assert e('c.state.step')==step+1,e('[c.state,c.clock,s.position,window.inputs?.slice(-12)]')
            stages.append(e('({step:c.state.step,vertices:s.renderer.mesh.geometry.drawRange.count})'))
        page.wait_for_function('c.state.completions===1')
        assert e('a.save.data.life.coins')==cash+15
        page.keyboard.press('f');assert e('a.save.data.life.coins')==cash+15
        snap('finish');e('s.arm=8;s.yaw+=1;s.pitch=.26');page.wait_for_timeout(400);snap('side')
        (out/(prefix+'.json')).write_text(json.dumps(dict(title=title,stages=stages,progress=e('c.state'),resume='resume' in sys.argv),ensure_ascii=False,indent=2),encoding='utf8')
    if 'scene' in sys.argv:
        rows=[]
        for i,city in [(0,'new-york'),(3,'new-orleans')]:
            land(i)
            e("Object.assign(window,{c:a.local.city,s:a.s});a.move(c.path[2])")
            row=e("""()=>{if(c.basketball){
               const [x,y,z]=c.hoop;
               return {backboard:!!s.world.cast([x,y+.55,z-.6],[x,y+.55,z+1],.12),
                       hoopOpen:!s.world.cast([x,y+1.1,z],[x,y-.3,z],.15)}
             }
             const [x,y,z]=c.path[4];return {case:!!s.world.cast([x,y+.3,z],[x,y+.3,z+1.5],.12),
               openFloor:c.path.slice(1,4).every(([x,y,z])=>Math.abs(s.world.support(x,z,y+.5,true)-y)<.6)}
            }""")
            assert all(row.values()),row
            meshes=e('(()=>{let n=0;c.art.root.traverse(m=>{if(m.isMesh || m.isSprite)n++});return n})()');assert meshes<150
            page.keyboard.press('F3');page.wait_for_timeout(2600)
            views=[]
            for n,(station,arm,angle,pitch) in enumerate([(2,6,0,.13),(3,9,.13,.35),(0,14,-.12,.27)]):
                data=e("""([station,arm,angle,pitch])=>{a.move(c.path[station]);const goal=c.basketball?c.hoop:c.path[2];
                  const x=c.basketball?goal[0]:c.path[1][0]-1.2,z=c.basketball?goal[2]:c.path[1][2]+.5;
                  s.arm=arm;s.pitch=pitch;s.yaw=Math.atan2(s.position[0]-x,s.position[2]-z)+angle;
                  return {position:s.position,yaw:s.yaw,pitch,arm}}""",[station,arm,angle,pitch])
                views.append(data);page.wait_for_timeout(400)
                page.screenshot(path=out/(city+'-view-'+str(n)+'.jpg'),quality=88)
            timing=e("""async()=>{let times=[];for(let i=0;i<121;i++)times.push(await new Promise(requestAnimationFrame));
              const d=times.slice(1).map((v,i)=>v-times[i]).sort((x,y)=>x-y);return {median:d[59],p95:d[113]}}""")
            page.keyboard.press('F3');rows.append(dict(city=city,geometry=row,views=views,frameMs=timing,drawables=meshes))
        (out/'scene.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    if 'replay' in sys.argv:
        rows=[]
        for i in [0,3]:
            land(i)
            e("""()=>{const c=a.local.city;Object.assign(c.state,{step:4,elapsed:48,best:85,completions:1});a.save.write()}""")
            land(3 if i==0 else 0);land(i)
            e("Object.assign(window,{c:a.local.city,s:a.s});a.move(c.path[0])")
            page.wait_for_function("a.local.spot?.id==='city-activity'")
            page.keyboard.press('f')
            assert e('c.playing && c.state.step===4')
            cash=e('a.save.data.life.coins')
            e("a.move(c.path[4])");page.wait_for_function("a.local.spot?.id==='city-activity'")
            page.keyboard.press('f');page.wait_for_function('c.state.completions===2 && !c.playing')
            assert e('a.save.data.life.coins')==cash and e('c.state.best<85')
            rows.append(dict(city=e('a.region.en'),progress=e('c.state'),reward=0))
        (out/'replay.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    if 'traffic' in sys.argv:
        rows=[]
        for i in range(8):
            land(i)
            page.wait_for_function("a.local.traffic?.roadMeshes.some(q=>q.mesh.visible && q.mesh.position.x>600 && q.mesh.userData.atlasTraffic==='road')",timeout=25000)
            row=e("""()=>{const t=a.local.traffic,s=a.s,types=[...new Set(t.roadMeshes.map(q=>q.mesh.userData.atlasTraffic))];
              const actors=t.roadMeshes.map(q=>q.mesh).filter(m=>m.visible && m.position.x>600 && m.userData.atlasTraffic==='road');
              let road=null;
              for(const m of actors){
                const p=m.position.toArray(), [x,y,z]=p;a.stream(p);
                const boxes=t.near(a.time,p);
                const box=boxes.find(b=>b.name==='v:road' && Math.abs((b.min[0]+b.max[0])/2-x)<.5 && Math.abs((b.min[2]+b.max[2])/2-z)<.5);
                if(!box)continue;
                const angle=m.rotation.y,dx=Math.sin(angle),dz=Math.cos(angle);
                const from=[x-7*dx,y+.35,z-7*dz],delta=[dx*14,0,dz*14];
                s.setDynamicBoxes([]);const free=s.world.moveCapsule(from,delta).position;
                s.setDynamicBoxes([box]);const hit=s.world.moveCapsule(from,delta);
                const stopped=(free[0]-hit.position[0])*dx+(free[2]-hit.position[2])*dz;
                const beneath=t.near(a.time,[x,y-9,z]).some(b=>b.name==='v:road' && Math.abs(b.min[1]-box.min[1])<.01);
                if(stopped>1 && hit.squeezed && !beneath){road={p,angle,stopped};break}
              }
              const walk=t.movers.find(q=>q.body.name.startsWith('p:'));let person=false;
              if(walk){const m=walk.mover,p={};m.path.at(m.s0+m.speed*a.time,p,m.lane);
                const boxes=t.near(a.time,[p.x,p.y,p.z]);person=boxes.some(b=>b.name===walk.body.name && Math.abs((b.min[0]+b.max[0])/2-p.x)<1)}
              const rail=[];
              for(const type of types.filter(t=>t!=='road')){
                const m=t.roadMeshes.find(q=>q.mesh.userData.atlasTraffic===type).mesh;
                const [x,y,z]=m.position.toArray();
                const same=(box)=>box.name==='v:'+type && Math.abs((box.max[0]+box.min[0])/2-x)<2 && Math.abs((box.max[2]+box.min[2])/2-z)<2;
                const body=t.near(a.time,[x,y+1,z]).find(same);
                const below=t.near(a.time,[x,y-10,z]).some(same);
                if(body && !below)rail.push({type,x,y,z,yaw:m.rotation.y});
              }
              a.stream(s.position);a.local.contacts();return {city:a.region.en,types,person,road,rail}
            }""")
            assert row['road'] and row['person'] and len(row['rail'])==len(row['types'])-1,row
            rows.append(row);print(row,flush=True)
            (out/'traffic.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    if 'survey' in sys.argv:
        for i in [0,3]:
            land(i)
            print(e("""()=>{const t=a.terrain,[x,y,z]=t.sites[0].land;return {i:t.r.i,gate:[x,y,z],
                rows:[-12,-8,-4,0,4,8,12].map(v=>[-12,-8,-4,0,4,8,12].map(u=>{
                    const h=t.height(x+u,z+v);return +(t.top(x+u,z+v,h,45)-y).toFixed(1)}))}}"""),flush=True)
