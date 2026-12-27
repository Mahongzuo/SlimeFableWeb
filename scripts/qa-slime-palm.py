"""Independent headless regression for Slime Skin. Also supports profile-after, express, fps-after and qmobile."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
sys.stdout.reconfigure(encoding='utf-8')
mode=sys.argv[1]
out=Path('qa/evidence/slime-palm')
if mode.startswith(('profile','express','fps','qmobile','timers')):out=Path('qa/evidence/slime-reactions')
out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
 if mode=='timers':
    # Controlled callback workload without game assets, shaders, or the solver.
    from statistics import median
    result={}
    for clock in ('native','fixed'):
        page=b.new_page()
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        if clock=='fixed':page.clock.set_fixed_time('2026-12-27T12:05:00+08:00')
        page.goto('about:blank')
        for ms in (9,19):
            samples=page.evaluate("""async ms=>{
              const dt=[]; let last=performance.now();
              for(let i=0;i<35;i++){
                await new Promise(requestAnimationFrame);
                const start=performance.now();
                if(i>3)dt.push(start-last);
                last=start;
                while(performance.now()-start<ms){}
              }
              return dt;
            }""",ms)
            result[clock+str(ms)]=samples
            print(clock,ms,median(samples))
        page.close()
    (out/'timers.json').write_text(json.dumps(result))
    b.close();sys.exit()
 mobile=mode in ('mobile','qmobile')
 if mobile:mode='mobile'
 opts=dict(viewport=dict(width=390,height=844),locale='en-US',is_mobile=True,has_touch=True,user_agent=pw.devices['Pixel 5']['user_agent']) if mobile else dict(viewport=dict(width=1080,height=680),locale='zh-CN')
 p=b.new_page(**opts)
 if mode in ('mobile','star','atlas','pier','motion'):
    p.add_init_script("localStorage.setItem('slimefable.slimeSkin.v1','palm')")
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('console',lambda m: (errors.append(m.text[:1500]),print('ERROR',m.text[:600])) if m.type=='error' and len(errors)<6 else None)
 ev=p.evaluate
 wait=p.wait_for_function
 # Playwright's virtual animation clock rounds callbacks to 16 ms boundaries.
 # Use it only to reproduce the original benchmark or compare screenshots.
 if not mode.startswith(('fps-native','profile-native')) and mode!='perf':
    p.clock.set_fixed_time('2026-12-27T12:05:00+08:00')
 response=p.goto('http://127.0.0.1:5180/',wait_until='commit')
 assert response and response.ok,'Preview unavailable during rebuild'
 wait("window.__slime?.ready&&window.__game?.state==='play'&&!document.querySelector('#sf-entry')",timeout=120000)
 wait("!!document.querySelector('[data-entry-later]')")
 p.locator('[data-entry-later]').first.click()
 print(ev("""()=>{window.g=__game;window.s=g.slime;window.a=g.app;g.journey.intro.hide();
 a.director.setTime(800);a.director.mode='clear';a.director.update(a.director.weather.time+80);__homeCalib.setInstantExposure(true);
 g.graphics.set('high');window.look=(arm,pitch)=>{s.yaw=Math.PI;s.pitch=pitch;s.currentArm=s.arm=arm};
 window.go=(x,z)=>{s.teleport([x,s.world.support(x,z,1)+.03,z]);look(1.2,.17)};
 go(4,17);
 return [document.querySelector('script[type=module]').src,s.position,s.mode]}"""))
 wait('s.grounded && s.latest?.count>0')
 def sample():
    return ev("""async()=>{let last=performance.now(),dt=[],mesh=[],count=[],max=0,overflow=0;
         for(let i=0;i<40;i++){await new Promise(requestAnimationFrame);let t=performance.now();dt.push(t-last);last=t;
         let f=s.latest;mesh.push(f.meshMs);count.push(f.count);max=Math.max(max,f.shots.length);overflow+=+f.overflow}
         return {dt,mesh,count,max,overflow,textures:s.ctx.renderer.info.memory.textures,
           raf:String(requestAnimationFrame).slice(0,90),view:[a.renderer.domElement.width,a.renderer.domElement.height],quality:s.quality}}""")
 def snap(label):
    p.wait_for_timeout(620)
    img=p.locator('canvas').evaluate_all("es=>es.map(e=>e.width*e.height)")
    p.locator('canvas').nth(img.index(max(img))).screenshot(path=out/(mode+'-'+label+'.jpg'),quality=95)
    print(label,ev('[s.position,s.latest?.count,s.latest?.radii[0],s.spread,s.element,s.forward,s.latest?.shots?.length]'),errors[:1])
 p.wait_for_timeout(6500 if mode in ('gallery','mobile') else 1500)
 def choose(skin):
    selector=p.locator('[data-slime-skin]')
    selector.select_option(skin)
    wait("document.querySelector('[data-skin-status]').textContent===''")
    assert selector.input_value()==skin
 if mode.startswith('profile'):
    p.keyboard.press('F3');ev('look(4,.45)')
    p.keyboard.down('c');wait('s.spread>.98');p.wait_for_timeout(2400)
    print(ev("""()=>{let gl=a.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    window.original=[];window.parts={};
    for(let [name,o,k] of [['renderer',a.renderer,'render'],['slime',s,'update'],['actor',s.renderer,'render'],['game',g,'update'],['pipeline',a.pipeline,'render'],['animals',g.animalPlay,'update'],['duck',g.duckHop,'update'],['builder',g.builder,'update'],['people',g.people,'update'],['shards',g.shards,'update'],['frame',a.ctx,'update']]){
      if(!o?.[k])continue;let fn=o[k];original.push([o,k,fn,name]);o[k]=function(...args){if(window.off===name)return;
       let t=performance.now(),val=fn.apply(this,args);parts[name]=(parts[name]||0)+(performance.now()-t);return val}
    }
    return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),a.renderer.getPixelRatio(),Object.keys(a.pipeline),a.renderer.domElement.width,original.map(i=>i[3])]}"""))
    def measure(name):
        x=ev("""async name=>{window.off=name;for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);window.parts={};
        let last=performance.now(),dt=[];for(let i=0;i<65;i++){await new Promise(requestAnimationFrame);let now=performance.now();dt.push(now-last);last=now}
        dt.sort((a,b)=>a-b);return [dt[32],dt[61],Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,+(v/65).toFixed(2)]))]}""",name)
        print(name,x); return x
    results={}
    results['contact']=ev("""async()=>{const support=s.world.support,feed=s.decals.feed;let count=0,rows=[];
      try{
        s.world.support=function(x,z,y,ignore,bare){count++;return support(x,z,y,ignore,bare)};
        s.decals.feed=function(f,el,on){count=0;const start=performance.now();
          feed.call(this,f,el,on);rows.push([f.count,count,performance.now()-start]);};
        for(let i=0;i<100;i++)await new Promise(requestAnimationFrame);
        return rows;
      }finally{s.world.support=support;s.decals.feed=feed}
    }""")
    print('contact',results['contact'][:3])
    for name in ('full','actor','animals','duck','renderer','full2'):
        results[name]=measure(name)
    from collections import Counter
    session=p.context.new_cdp_session(p)
    session.send('Profiler.enable');session.send('Profiler.start')
    p.wait_for_timeout(3800)
    profile=session.send('Profiler.stop')['profile']
    nodes={n['id']:n for n in profile['nodes']}
    parents={kid:n['id'] for n in nodes.values() for kid in n.get('children',[])}
    def label(n):
        c=nodes[n]['callFrame']
        return c['functionName']+' '+c['url'].split('/')[-1][:17]+'@'+str(c['lineNumber']+1)+':'+str(c['columnNumber'])
    for i,num in Counter(profile['samples']).most_common(23):
        chain=[label(i)]
        while i in parents and len(chain)<5:
            i=parents[i];chain.append(label(i))
        print(num,' <- '.join(chain))
    (out/(mode+'.json')).write_text(json.dumps(dict(samples=results,errors=errors,build=ev("document.querySelector('script[type=module]').src"))))
    b.close();sys.exit()
 if mode.startswith('express'):
    p.keyboard.press('Escape')
    choose('palm')
    if mode=='express':
        assert 'Q版' in p.locator('[data-slime-skin]').inner_text()
        p.screenshot(path=out/'settings.jpg',quality=93)
    p.keyboard.press('Escape')
    wait('s.renderer.material.uniforms.uPalm.value===1')
    p.keyboard.press('F3')
    ev('look(1.35,.13)')
    p.wait_for_timeout(2450)
    def face(label,delay=150):
        p.wait_for_timeout(delay)
        state=ev('[s.face.mood,s.combat.index,s.combat.active,s.forward,s.face.action?.map(v=>+v.toFixed(2)),s.face.pose.eyeOpen]')
        print(label,state)
        p.screenshot(path=out/(mode+'-'+label+'.jpg'),quality=95)
        return state
    face('idle')
    for i in range(4):
        p.mouse.click(530,328)
        wait('s.combat.active',timeout=2500)
        state=face('hit'+str(i+1),128)
        if mode=='express':assert state[1]==i and state[4][i]>.64,state
        if mode!='express':break
        wait('!s.combat.active')
    p.wait_for_timeout(650)
    if mode=='express':
        for key in 'erq':
            ev("go(4,17);look(1.35,.13);s.skills.energy=100")
            p.wait_for_timeout(550)
            p.keyboard.press(key)
            state=face(key,170)
            assert state[4][{'e':0,'r':1,'q':3}[key]]>.64,state
            p.wait_for_timeout(1750)
        ev('go(4,17);look(1.35,.13)')
        p.wait_for_timeout(5300)
        for mood in ['Hurt','Happy','Surprised','Focus','Spit','Sleep']:
            ev("s.setMood('"+mood+"',.55,92)")
            face(mood,250)
        p.wait_for_timeout(1050)
        ev("go(4,17);look(3.1,.77);s.face.reset()")
        p.keyboard.down('c');wait('s.spread>.98')
        snap('sheet')
        p.keyboard.press('Escape');choose('classic');p.keyboard.press('Escape')
        p.keyboard.down('c');wait('s.spread>.98&&s.renderer.material.uniforms.uPalm.value===0')
        snap('classic')
    b.close();assert not errors,errors;sys.exit()
 if mode in ('palm','gallery'):
    p.keyboard.press('Escape')
    if mode=='gallery':
        p.route('**/slime-palm/wind.png',lambda r:r.abort())
        p.locator('[data-slime-skin]').select_option('palm')
        wait("document.querySelector('[data-slime-skin]').value==='classic'&&document.querySelector('[data-skin-status]').textContent.length>0")
        p.unroute('**/slime-palm/wind.png')
        errors[:]=[e for e in errors if 'net::ERR_FAILED' not in e]
    t0=ev('performance.now()')
    choose('palm')
    print('Load ms',ev('performance.now()')-t0)
    if mode=='gallery':
        p.screenshot(path=out/'pause.jpg',quality=94)
    p.keyboard.press('Escape')
    wait("s.renderer.material.uniforms.uPalm.value===1")
 if mode=='mobile':
    wait("s.mobileBody && s.renderer.material.uniforms.uPalm.value===1")
    p.keyboard.press('Escape')
    sel=p.locator('[data-slime-skin]')
    assert sel.input_value()=='palm'
    assert 'Chibi' in sel.inner_text()
    choose('classic')
    choose('palm')
    p.screenshot(path=out/'mobile-pause.jpg',quality=92)
    p.keyboard.press('Escape')
    p.set_viewport_size(dict(width=844,height=390));p.wait_for_timeout(600)
    ev('look(2.85,.82)')
    flat=p.locator('.island-flat:visible').first.bounding_box()
    cd=p.context.new_cdp_session(p)
    cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':flat['x']+flat['width']/2,'y':flat['y']+flat['height']/2}]})
    wait('s.spread>.95')
    snap('spread')
    cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    wait('s.spread<.01')
 if mode=='star':
    ev("""async()=>{window.v=g.stars;await v.pad.ready;v.open();v.atlasUI.open('sun');let preset=v.atlasUI.g.p;
     v.atlasUI.action('close');await v.land(preset);v.elapsed=5.99;v.zoom=2;v.pitch=.33;v.yaw=0}""")
    wait('v.body?.actor?.material.uniforms.uPalm.value===1',timeout=60000)
    p.wait_for_timeout(1700)
    p.screenshot(path=out/'star.jpg',quality=92)
    ev("v.keys.add('KeyC')")
    p.wait_for_timeout(1200)
    p.screenshot(path=out/'star-c.jpg',quality=92)
    print('planet',ev('[v.body.actor.frame.spread,v.body.actor.palm.geo.drawRange.count]'))
 if mode=='atlas':
    ev("""async()=>{window.at=g.atlas;at.book.open();at.book.r=undefined;at.book.v=3;at.book.paint();
      at.book.dialog.querySelectorAll('.wa-card')[0].click();const r=at.book.r;at.book.close();await at.go(r,r.points[0])}""")
    wait('at.active')
    ev('look(1.8,.24)')
    p.wait_for_timeout(3500)
    p.screenshot(path=out/'atlas.jpg',quality=92)
    assert ev('s.renderer.palm.geo.drawRange.count>0')
    ev("""async()=>{at.book.open();at.book.r=undefined;at.book.v=3;at.book.paint();
      at.book.dialog.querySelectorAll('.wa-card')[5].click();const r=at.book.r;at.book.close();await at.go(r,r.points[0])}""")
    p.wait_for_timeout(1600)
    ev("""()=>{const t=at.terrain;window.mirrorCalls=0;
      const render=at.stage.renderer.render;
      at.stage.renderer.render=function(scene,cam){
       const layer=scene.getObjectByName?.('Palm ornaments');
       if(layer?.material.uniforms.mirror.value===1&&layer.geometry.drawRange.count>0)mirrorCalls++;
       return render.call(this,scene,cam);
      };
      for(let x=900;x<1960;x+=8)for(let z=-300;z<300;z+=8){
       const y=t.water(x,z);if(y==null||y-t.height(x,z)<5||t.top(x,z,t.height(x,z),400)>y-4)continue;
       if([1,-1].some(i=>[t.water(x+i*8,z),t.water(x,z+i*8)].some(h=>h==null)))continue;
       s.arm=2.5;s.pitch=.14;at.move([x,y+.25,z]);return}throw Error('no pool')}""")
    wait('s.swimming')
    p.wait_for_timeout(1300)
    p.screenshot(path=out/'atlas-water.jpg',quality=94)
    print('mirror passes',ev('mirrorCalls'))
    assert ev('mirrorCalls>0')
 if mode=='motion':
    p.keyboard.press('F3')
    ev('look(2.0,.18)')
    p.keyboard.down('Space')
    wait('s.umbrella.openAmount>.8')
    snap('glide')
    p.keyboard.up('Space')
    ev('s.umbrella.cancel(true);go(4,17)')
    wait("s.grounded")
    p.keyboard.down('c')
    wait("s.spread>.98")
    ev("look(4,.64);for(let k=-2;k<=2;k++)s.launch([4+k*.71,0,19.3])")
    wait("s.latest.clusterIds.length===6")
    snap('group')
    assert ev('s.renderer.palm.geo.drawRange.count')==36
    p.keyboard.down('x')
    wait("s.latest.shots.some(q=>q.phase==='merging')")
    snap('merge')
    wait("s.latest.shots.length===0")
    p.keyboard.up('x');p.keyboard.up('c')
    wait("s.spread<.01")
    assert ev('s.renderer.palm.geo.drawRange.count')==6
    ev("s.setHumanoid(true)")
    assert ev("s.humanoid&&!s.renderer.proxy.visible")
    ev("s.setHumanoid(false)")
    wait("s.renderer.proxy.visible")
 if mode=='pier':
    ev('go(-10.24,8.38);s.yaw=0;s.pitch=.36;s.arm=3')
    wait("g.duckHop?.phase==='waiting'&&g.duckHop.present&&s.grounded")
    p.keyboard.down('c')
    wait("g.duckHop.phase==='hold'&&s.renderer.palm.geo.drawRange.count===0")
    snap('hold')
    p.keyboard.up('c');p.keyboard.press('Space')
    wait("g.duckHop.phase==='flight'&&s.renderer.palm.geo.drawRange.count>0")
 if mode in ('mobile','star','atlas','pier','motion'):
    print(mode,errors);b.close();assert not errors;sys.exit()
 p.keyboard.press('F3');p.wait_for_timeout(2300)
 if mode=='gallery':
    for i in range(1,7):
        p.keyboard.press(str(i))
        p.wait_for_timeout(2600)
        snap(str(i))
        assert ev("s.renderer.material.uniforms.element.value")==i-1
        assert ev("s.renderer.palm.geo.drawRange.count")== (12 if i in (4,6) else 6)
    p.keyboard.press('1')
    ev('look(3.6,.46);for(let k=-2;k<=2;k++)s.launch([4+k*.67,0,17.9])')
    wait('s.latest.clusterIds.length===6')
    snap('shots')
    assert ev('s.renderer.palm.geo.drawRange.count')==36
    p.keyboard.down('x')
    wait('s.latest.shots.length===0')
    p.keyboard.up('x')
    assert ev('s.renderer.palm.geo.drawRange.count')==6
    p.keyboard.press('F3')
    p.keyboard.press('Escape')
    counts=[]
    for i in range(20):
        choose('classic' if i%2==0 else 'palm')
        p.keyboard.press('Escape')
        wait("s.renderer.material.uniforms.uPalm.value==="+str(i%2))
        p.wait_for_timeout(100)
        counts.append(ev('s.ctx.renderer.info.memory.textures'))
        if i<19:p.keyboard.press('Escape')
    print('textures',counts)
    assert max(counts[-5:])<=max(counts[:5])+2
    print('PERSISTED',ev("localStorage.getItem('slimefable.slimeSkin.v1')"))
    p.reload(wait_until='commit')
    wait("window.__game?.slime?.renderer?.material?.uniforms.uPalm.value===1",timeout=120000)
    print('reload passed')
    assert not errors,errors
    b.close();sys.exit()
 if mode=='perf' or mode.startswith('fps'):
    ev('look(4,.45)')
    timings={'classic':{},'palm':{}}
    for i in range(3):
        for skin in (('classic','palm') if i%2==0 else ('palm','classic')):
            p.keyboard.press('F3');p.keyboard.press('Escape')
            choose(skin)
            p.keyboard.press('Escape');p.keyboard.press('F3')
            wait("s.renderer.material.uniforms.uPalm.value==="+str(int(skin=='palm')))
            p.wait_for_timeout(1400)
            for phase in ('stand','sheet','shots'):
                if phase=='sheet':
                    p.keyboard.down('c');wait('s.spread>.98')
                if phase=='shots':
                    p.keyboard.up('c');wait('s.spread<.01')
                    ev("()=>{for(let k=-2;k<=2;k++)s.launch([k*.67,0,18.7])}")
                p.wait_for_timeout(460)
                data=sample()
                timings[skin].setdefault(phase,[]).append(data)
                print(skin,i,phase,round(sum(data['dt'])/40,2),data['max'])
                if phase=='shots':
                    p.keyboard.down('x');wait("s.latest.shots.length===0");p.keyboard.up('x')
    for skin in timings:
        (out/(mode+'-'+skin+'.json')).write_text(json.dumps(dict(runs=timings[skin],errors=errors,build=ev("document.querySelector('script[type=module]').src"))))
    b.close();assert not errors;sys.exit()
 snap('idle')
 p.keyboard.down('c')
 wait("s.spread>.98")
 ev("look(2.85,.82)")
 snap('spread')
 if mode in ('before','classic'):
    ev("""()=>{s.debugFreeze=true;window.mat=s.renderer.material;window.source=mat.fragmentShader;
    window.diag=(color)=>{mat.fragmentShader=source.replace('if(occluded)discard;', 'if(occluded)discard;'+(color?'gl_FragColor=vec4('+color+',1.);return;':''));mat.needsUpdate=true}}""")
    for name,v in [('normal','N*.5+.5'),('solid','vec3(.24,.7,.46)')]:
        ev("v=>diag(v)",v); snap(name)
    ev("diag('');s.debugFreeze=false")
 ev("look(2.65,.21)")
 snap('low')
 if mode=='palm':
    ev("s.yaw=0; s.pitch=.64")
    snap('follow')
    p.keyboard.down('d');p.wait_for_timeout(280);p.keyboard.up('d')
    assert ev('s.latest.count>0&&s.spread>.95')
    ev('go(4,17)')
 p.keyboard.up('c')
 wait("s.spread<.01")
 ev("look(4,.45)")
 results={}
 for i in range(3):
    for phase in ('stand','sheet','shots'):
        if phase=='sheet':p.keyboard.down('c');wait("s.spread>.98")
        if phase=='shots':
            p.keyboard.up('c');wait("s.spread<.01")
            ev("()=>{for(let k=-2;k<=2;k++)s.launch([k*.67,0,18.7])}")
        p.wait_for_timeout(460)
        data=sample()
        results.setdefault(phase,[]).append(data)
        print(phase,i,round(sum(data['dt'])/40,2),data['max'])
        if phase=='shots':
            ev("s.recalling=true;s.keys.add('KeyX')")
            p.wait_for_timeout(2400)
            ev("s.keys.delete('KeyX');s.recalling=false")
            if ev('s.latest.shots.length'):ev('s.reset()');p.wait_for_timeout(450);ev('go(4,17);look(4,.45)')
 (out/(mode+'.json')).write_text(json.dumps(dict(runs=results,errors=errors,build=ev("document.querySelector('script[type=module]').src"))))
 print(errors[:3]);assert not errors,errors
 assert all(not x['overflow'] for runs in results.values() for x in runs)
 assert all(x['max']==5 for x in results['shots'])
 b.close()

