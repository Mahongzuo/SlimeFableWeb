"""Follow the real street or water route with keyboard or emulated touch in a disposable browser."""
import json, math, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

city=sys.argv[1]
touch='touch' in sys.argv
out=Path('qa/evidence/china-city-play')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport=dict(width=812 if touch else 1280,height=480 if touch else 800),has_touch=touch,is_mobile=touch)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
    page.on('pageerror',lambda e:print('PAGE',e,flush=True))
    page.goto('http://127.0.0.1:5180/?city='+city,wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.atlas?.local?.city && !__game.atlas.loading",timeout=240000)
    e=page.evaluate
    e("Object.assign(window,{a:__game.atlas,s:__slime,c:__game.atlas.local.city})")
    if touch:
        cdp=page.context.new_cdp_session(page)
    touches={}
    def finger(name,xy):
        existed=name in touches
        if xy is None:touches.clear()
        else:touches[name]=dict(x=xy[0],y=xy[1],id=1 if name=='move' else 2)
        cdp.send('Input.dispatchTouchEvent',dict(type=('touchEnd' if xy is None else 'touchMove' if existed else 'touchStart'),touchPoints=list(touches.values())))
    print(city,'gate / course',e('[s.position,c.path]'),flush=True)
    snap=lambda name:page.screenshot(path=out/(city+'-'+('touch-' if touch else '')+name+'.jpg'),quality=83)
    def pause(ms): page.wait_for_timeout(ms)
    pause(600)
    snap('gate')
    def use():
        if touch: page.locator('#game-ui .prompt').tap(timeout=2500)
        else: page.keyboard.press('f')
    held=False
    pad=None
    def stop():
        global held,pad
        if not held:return
        if touch:
            finger('move',None)
            pad=None
        else:page.keyboard.up('w')
        held=False
    def walk(x,z):
        global held,pad
        e('([x,z])=>{s.yaw=Math.atan2(s.position[0]-x,s.position[2]-z)}',[x,z])
        if touch:
            visible=page.locator('.wa-use-pad .wa-water-pad:visible').or_(page.locator('.form-controls .form-stick:visible')).last
            b=visible.bounding_box()
            if not b:raise RuntimeError('No movement pad')
            center=(b['x']+b['width']/2,b['y']+b['height']/2)
            if pad!=center:
                stop();finger('move',center);held=True;pad=center
            finger('move',(center[0]+(.7 if int(time.monotonic()*10)%2 else -.7),center[1]-b['height']*.4))
        elif not held:
            page.keyboard.down('w');held=True
    last=0
    records=[]
    resumed=False
    checked_fall=False
    checked_right=False
    stuck=0
    lastpos=None
    logged_at=0
    maxsec=540
    started=time.monotonic()
    while time.monotonic()-started<maxsec:
        row=e("""()=>({p:s.position.slice(),step:c.state.step,playing:c.playing,path:c.path,b:c.art.boat?[c.art.boat.position.x,c.art.boat.position.z]:null,angle:c.art.boat?.rotation.y,climb:!!s.cling,done:c.state.completions,spread:s.spread,goal:c.hint(),spot:a.local.spot?.id,mode:s.mode})""")
        p=row['p']; step=row['step']; path=row['path'];lake=city=='hangzhou'
        if time.monotonic()-logged_at>18:
            print('route',step,[round(n,1) for n in p],row['b'],flush=True);logged_at=time.monotonic()
        if row['done']:break
        if last!=step:
            stop();print('checkpoint',step,p,flush=True);snap('step-'+str(step));records.append(dict(step=step,p=p,vertices=e('s.renderer.mesh.geometry.drawRange.count'),spread=row['spread']));last=step
        if step==2 and 'resume' in sys.argv and not resumed:
            stop()
            saved=e('c.state.step')
            page.keyboard.press('F2');page.get_by_role('menuitem',name='返回凝露岛',exact=True).click()
            page.reload(wait_until='domcontentloaded')
            page.wait_for_function("window.__game?.atlas?.local?.city && !__game.atlas.loading",timeout=200000)
            e("Object.assign(window,{a:__game.atlas,s:__slime,c:__game.atlas.local.city})")
            page.wait_for_function("a.local.spot?.id==='city-activity'")
            assert e('c.state.step')==saved and not e('c.playing')
            use();pause(400);assert e('c.playing && c.state.step===2')
            resumed=True;continue
        if 'resume' in sys.argv and step==2 and not lake and not checked_fall:
            stop();e("a.move([c.path[1][0],c.path[1][1]-8,c.path[1][2]+5])");pause(350)
            assert e('c.state.step===2 && s.position[1]>c.path[1][1]-1');checked_fall=True;continue
        if 'resume' in sys.argv and step==2 and lake and not checked_right and row['spot']=='city-activity':
            stop();use();pause(300);assert e('Math.hypot(c.boatPos[0]-c.path[1][0],c.boatPos[2]-c.path[1][2])<1');checked_right=True;continue
        if row['spot']=='city-activity' and (step in [0,4]):
            stop();use();pause(250);continue
        if step==0 and not lake:
            goal=[1522,0, min(p[2]-5,75)] if p[2]>-57 else path[0]
            if p[2]>57 and abs(p[0]-1522)>1:goal=[1522,0,p[2]]
        elif not lake:
            goal=path[step]
            if step==1 and p[2]<-20:goal=[1522,0,-19]
            if step==2:
                if touch:
                    # Keep the flatten touch held alongside the pointer steering the movement pad.
                    if not e("s.keys.has('KeyC')"):
                        btn=page.get_by_role('button',name='摊开',exact=True).last
                        bb=btn.bounding_box();finger('action',(bb['x']+bb['width']/2,bb['y']+bb['height']/2))
                else:page.keyboard.down('c')
            elif not touch:page.keyboard.up('c')
            elif 'action' in touches:finger('action',None)
        elif step==0:goal=path[0]
        elif step==4:goal=path[4]
        else:
            bx,bz=row['b'];gx,_,gz=path[step]
            if step==3 and bx<gx-6.7:gx-=6.0
            dx,dz=gx-bx,gz-bz;d=max(.001,math.hypot(dx,dz));dx/=d;dz/=d
            rx,rz=p[0]-bx,p[2]-bz;along=rx*dx+rz*dz;side=rx*dz-rz*dx
            if along>-.2:
                turn=1 if side>=0 else -1
                goal=[bx-2.5*dx+turn*2.6*dz,0,bz-2.5*dz-turn*2.6*dx]
            elif abs(side)>1.65:goal=[bx-2.4*dx,0,bz-2.4*dz]
            else:goal=[bx+3*dx,0,bz+3*dz]
        walk(goal[0],goal[2]);pause(220)
        if lastpos and math.dist(lastpos,p)<.05:stuck+=1
        else:stuck=0
        if stuck>28:
            print('stuck',row,'target',goal,flush=True);snap('blocked');break
        lastpos=p
    stop()
    result=e('({progress:c.state,position:s.position,boat:c.boatPos,goal:c.hint()})')
    print('end',result,flush=True)
    snap('finish' if result['progress']['completions'] else 'route-end')
    if result['progress']['completions']:
        cash=e('a.save.data.life.coins');page.keyboard.press('f');page.keyboard.press('f');pause(150)
        assert e('a.save.data.life.coins')==cash
        e('s.pitch=.32;s.yaw+=.8;s.arm=9')
        pause(500);snap('finish-side')
        result.update(resumed=resumed,checkedFall=checked_fall,checkedRight=checked_right)
    (out/(city+('-touch' if touch else '')+'-route.json')).write_text(json.dumps({'checkpoints':records,**result},ensure_ascii=False,indent=2),encoding='utf8')
    assert result['progress']['completions']>0
