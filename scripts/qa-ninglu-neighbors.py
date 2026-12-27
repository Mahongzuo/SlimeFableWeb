"""Isolated desktop/phone checks on a production build. Never acquire pointer lock."""
from pathlib import Path
import sys, os
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
out=Path('qa/evidence/ninglu-neighbors')
out.mkdir(exist_ok=True,parents=True)
if 'studio' in sys.argv:
    import subprocess
    from pathlib import Path
    from playwright.sync_api import sync_playwright
    out=Path('qa/evidence/ninglu-neighbors')
    code="""import * as T from 'three';import {actorModel} from './src/home/neighbors/motion';import {locals} from './src/home/neighbors/roster';
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1200,720);
    document.body.style='margin:0';document.body.appendChild(renderer.domElement);const scene=new T.Scene();scene.background=new T.Color(0xb8d5d3);
    scene.add(new T.HemisphereLight(0xfff7ee,0xffd5c8,1.75));
    let sun=new T.DirectionalLight(0xfff6e3,2.25);sun.position.set(-3,6,3);scene.add(sun);
    let back=new T.DirectionalLight(0xc9eaff,2);back.position.set(4,2,-3);scene.add(back);
    const cam=new T.OrthographicCamera(-1.9,1.9,1.14,-1.14,.1,20);cam.position.set(0,1.14,6);cam.lookAt(0,.94,0);
    window.draw=(ids,yaw,zoom)=>{while(scene.children.length>3)scene.remove(scene.children[3]);
    ids.forEach((id,i)=>{const p=locals[id],actor=actorModel(p,true,3),{mesh,bones}=actor;scene.add(mesh);mesh.position.set((i-1)*1.19/(zoom?2:1),zoom?.94-1.54*p.height/1.78:0,0);mesh.rotation.y=yaw;actor.pose(1,2.1,0,false,'work',0,1,false);});
    cam.zoom=zoom?2:1;cam.updateProjectionMatrix();renderer.render(scene,cam)};"""
    bundle=subprocess.run(['node_modules/@esbuild/win32-x64/esbuild.exe','--bundle','--loader=ts'],input=code.encode(),stdout=subprocess.PIPE,check=True).stdout.decode()
    with sync_playwright() as pw:
     browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
     page=browser.new_page(viewport={'width':1200,'height':720})
     page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
     page.goto('about:blank');page.add_script_tag(content=bundle)
     for i,y in enumerate([0,1.57,3.14,-.38]):
      page.evaluate('v=>draw([6,7,20],...v)',[y,i==3])
      page.screenshot(path=out/f'studio{i}.jpg',quality=94)
     for i in range(8):
      page.evaluate('i=>draw([i,i+1,i+2],-.27,false)',i*3)
      page.screenshot(path=out/f'line{i}.jpg',quality=92)
     browser.close()
    sys.exit()
base=os.environ.get('NEIGHBOR_URL','http://127.0.0.1:5180/')+'?date=0925'
en='en' in sys.argv
baseline='baseline' in sys.argv
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1100,'height':700},has_touch=True,locale='en-US' if en else 'zh-CN',**({'user_agent':'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/133.0.0.0 Mobile Safari/537.36','is_mobile':True} if 'mobile' in sys.argv else {}))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.clock.set_fixed_time('2026-12-02T12:00:00+08:00')
    errors=[]
    page.on('pageerror',lambda err: (errors.append(str(err)),print('error',err,flush=True)))
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    ev=page.evaluate
    print(ev("""async()=>{window.g=__game;window.s=g.slime;window.a=g.app;window.T=a.ctx.THREE;window.n=g.neighbors;
    await g.sportsPark.ready; a.renderer.setAnimationLoop(null);a.director.setTime(790);a.director.mode='clear';__homeCalib.setInstantExposure(true);
    window.step=(k=1)=>{for(let i=0;i<k;i++)a.step(.035)};
    window.go=(x,z)=>{s.teleport([x,s.world.terrain(x,z)+.04,z]);step(4)};
    a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
    window.view=(eye,target)=>{window.shot=[eye,target];step(3);g.interact()};
    window.focusId=()=>g.focus?.spot?.id; a.director.update(a.director.weather.time+80);
    return [document.documentElement.lang,s.position,a.camera.position, document.querySelector('script[type=module]').src,g.zones.interactables.filter(o=>/^(park-(kite|hawthorn)|lake-bench|forest-waterwheel)/.test(o.id)).map(o=>[o.id,o.position])];}"""),flush=True)
    def shot(label,eye=None,target=None):
        if eye: ev('v=>view(...v)',[eye,target])
        for _ in range(2):
            page.wait_for_timeout(45)
            ev('step()')
        page.screenshot(path=out/(('base-' if baseline else '')+label+('-en' if en else '')+'.jpg'),quality=92)
    page.keyboard.press('F3')
    page.add_style_tag(content=".immersive-peek{display:none!important}body.ui-immersive .toast{display:none!important}")
    for i,(x,z) in enumerate([(1.5,17),(-1,45),(12,38),(1.5,17)]):
        if 'fast' in sys.argv: break
        ev('v=>go(...v)',[x,z])
        if i==1:ev("a.director.mode='rain';a.director.update(a.director.weather.time+80);view([-2.14,2.29,42.32],[-1,1.57,48])")
        if i==2:ev('view([10,2.35,35],[12,1.49,40])')
        if i==3:ev("window.shot=null;a.director.mode='clear';a.director.update(a.director.weather.time+80)")
        print(i,ev("""async()=>{let t=[];for(let i=0;i<25;i++){await new Promise(requestAnimationFrame);let t0=performance.now();if(i===12)a.camera.rotation.y+=Math.PI;step();t.push(performance.now()-t0)}return [t.sort((a,b)=>a-b)[12],t[23],t[24],performance.memory.usedJSHeapSize,a.renderer.info.render.calls]}"""),flush=True)
        shot('route'+str(i))
    if baseline:
        print(ev("g.zones.interactables.filter(o=>o.id.includes('farm')||o.id.includes('forest')).map(o=>[o.id,o.position]).slice(0,20)"))
        browser.close()
        sys.exit()
    assert ev('!!n')
    ev("""()=>{window.statusList=()=>n.residents.filter(o=>o.model).map(o=>[o.p.id,o.at.map(x=>+x.toFixed(2)),o.model.fine,o.moment?.pose]);
    window.target=i=>n.residents[i];
    window.jumpTo=(i)=>{const o=target(i);go(...o.p.home);for(let k=0;k<18;k++)n.update(.055,true,true);
       const [x,y,z]=o.at;go(x,z-1.38);view([x+.42,y+1.56,z-3.87],[x,y+1,z]);return [statusList(),focusId()]};
    window.tick=(t)=>{for(let j=0;j<Math.ceil(t/.05);j++)n.update(.05,true,true);step(1)};
    window.item=id=>g.zones.interactables.find(x=>x.id===id);
    window.tapAt=(id)=>{let [x,y,z]=item(id).position;go(x,z-.78);view([x+.5,y+1.44,z-4.32],[x,y+1,z]);return focusId()};
    window.sky=(hour,mode)=>{a.director.setTime(hour*60);a.director.mode=mode;a.director.update(a.director.weather.time+80);step(4)};
    sky(13,'clear');tick(1.4)}""")
    ev("""()=>{window.gateCheck=()=>n.residents.every(o=>!o.model||o.at[0]<=-31||o.at[2]>=34)}""")
    assert ev('gateCheck()')
    print('initial',ev('statusList()'),flush=True)
    if not any(x in sys.argv for x in ['audit','film','tour','mobile','profile']):shot('harbor',[-2.8,1.46,17],[10,1.08,17])
    for i,label in [(2,'post'),(6,'kite'),(7,'tang'),(20,'zhen'),(16,'sui'),(13,'bai'),(8,'drum')]:
        if 'fast' in sys.argv: break
        print(label,ev('i=>jumpTo(i)',i),flush=True)
        assert ev("gateCheck()")
        ev('tick(.82)')
        shot(label)
        if i in [6,7,20]:
            ev("""i=>{const [x,y,z]=target(i).at;view([x+.27,y+1.36,z-1.66],[x,y+1.24,z])}""",i)
            shot(label+'-detail')
    print('errors',errors,flush=True)
    if 'sample' in sys.argv:
        browser.close()
        sys.exit()
    page.keyboard.press('F3')
    fold=page.locator('.ad-coach [data-ad=close]:visible').first
    ev('step(3)')
    if 'fold' in sys.argv and fold.is_visible():fold.click();ev('step(4)')
    ev("""()=>{window.findNeighbor=(i)=>{
      const o=target(i), id='neighbor-'+o.p.id;
      if(!o.model)return [false,'absent'];
      const conflict=new Set();
      for(const rad of [1.33,1.77,.93,.59,2.02])for(let k=0;k<12;k++){
        const [x,y,z]=o.at,u=k*Math.PI/6,X=x+Math.sin(u)*rad,Z=z-Math.cos(u)*rad;
        const q=n.ground(X,Z);if(!q||Math.abs(q[1]-y)>1.25)continue;
        s.teleport(q);view([x+Math.sin(u)*3.8,y+1.65,z-Math.cos(u)*3.8],[x,y+.97,z]);g.interact();
        if(focusId()===id)return [true,id,focusId(),g.focus.spot.prompt()];
        conflict.add(focusId());
      }
      return [false,id,o.at,[...conflict]]
    }}""")
    def meet(i):
        ev('i=>{jumpTo(i);tick(.32)}',i)
        result=ev('i=>findNeighbor(i)',i)
        print('contact',i,result,flush=True)
        return result[0]
    def start(i,tap=False):
        assert meet(i),i
        if tap:
            if 'fold' in sys.argv and page.locator('.ad-coach[data-mode=walk] [data-ad=close]').is_visible():
                page.locator('.ad-coach[data-mode=walk] [data-ad=close]').click()
                ev('step(3)')
            page.locator('.prompt[data-act=interact]').tap(timeout=4000)
        else: page.keyboard.press('f')
        assert ev('n.current?.a.index')==i
    if 'mobile' in sys.argv:
        page.set_viewport_size({'width':412,'height':820})
        ev("sky(10,'rain');go(-2,46);tick(4.6)")
        assert ev('!!s.mobileBody && gateCheck() && n.residents.filter(o=>o.model?.fine).length<=2')
        shot('mobile-park',[-1.6,1.42,41.34],[-2,1.12,47.6])
        print('mobile simulation',ev('statusList()'))
        ev("go(1.5,17);tick(4)")
        assert ev('gateCheck()')
        shot('mobile-plaza',[-4.2,1.44,17],[9,1.17,17])
        assert not errors
        print('PASS mobile')
        browser.close()
        sys.exit()
    if 'film' in sys.argv:
        import subprocess
        page.set_viewport_size({'width':960,'height':600})
        page.keyboard.press('F3')
        page.add_style_tag(content=".toast,.immersive-peek{display:none!important}")
        movie=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','20','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',str(out/'street-life.mp4')],stdin=subprocess.PIPE)
        for j,eye,look in [(6,[-2.55,1.74,44.2],[-2.87,1.30,47.52]),(7,[10.89,1.57,37.07],[10.05,1.24,39.71]),(16,[-35.4,1.42,2.84],[-35.25,1.04,6]),(13,[-.66,1.57,91.93],[-1,1.31,94.5]),(20,[-89.47,3.65,99.66],[-89.38,3.44,102.3])]:
            ev('v=>{jumpTo(v[0]);view(v[1],v[2]);tick(.7)}',[j,eye,look])
            if j in [16,13]:ev('j=>n.start(target(j))',j)
            for frame in range(76):
                ev('a.step(.05)')
                movie.stdin.write(page.screenshot(type='jpeg',quality=90))
            print('clip',j,flush=True)
        movie.stdin.close()
        assert movie.wait()==0 and not errors
        browser.close()
        sys.exit()
    if 'profile' in sys.argv:
        page.keyboard.press('F3')
        for pos in [[1.5,17],[-2,46],[11,38]]:
            print('hot path',pos,ev("""async v=>{
                go(...v);tick(1.8);
                const show=n.update.bind(n);let hide=false;
                n.update=(...args)=>{show(...args);if(hide)n.root.visible=false};
                const result=[];
                for(const disabled of [false,true,true,false]){
                  hide=disabled;
                  const samples=[];
                  for(let j=0;j<35;j++){
                    await new Promise(requestAnimationFrame);const prev=performance.now();step();
                    if(j>=5)samples.push(performance.now()-prev)
                  }
                  samples.sort((a,b)=>a-b);
                  result.push({hidden:disabled,mid:samples[15],p95:samples[28],max:samples[29],calls:a.renderer.info.render.calls})
                }
                n.update=show;return result
            }""",pos),flush=True)
        assert not errors
        browser.close()
        sys.exit()
    if 'tour' in sys.argv:
        seen=set()
        for h in [7,13,19,1]:
            ev("h=>{go(-72,5);sky(h,'clear');tick(1)}",h)
            for j in range(24,36):
                if j in seen:continue
                status=ev("""([i,h])=>{
                    const p=target(i);go(...n.route(p,h));tick(1.18);
                    if(!p.model)return null;
                    return findNeighbor(i)
                }""",[j,h])
                if status and status[0]:
                    page.keyboard.press('f')
                    assert ev('n.current?.a.index')==j
                    ev('tick(3.9)')
                    seen.add(j)
            print('guests',h,sorted(seen),flush=True)
        assert len(seen)==12
        for region in [[1.5,17],[14,35],[6,45],[-34,54],[5,94],[-36,6]]:
            ev('v=>go(...v)',region)
            assert ev("""()=>{for(let t=0;t<320;t++){
                n.update(.1,true,true);if(!gateCheck())return false
            }return true}""")
        assert not errors,errors
        print('PASS guests and approach',flush=True)
        browser.close()
        sys.exit()
    if 'audit' in sys.argv:
        for x,z in [(1.5,17),(-2,46),(11,38)]:
            ev('v=>{go(...v);tick(2)}',[x,z])
            print('CPU neighbourhood only',x,z,ev("""()=>{const start=performance.now();
              let times=[];
              for(let i=0;i<300;i++){
                const t=performance.now();n.update(.033,true,true);times.push(performance.now()-t)
              }
              const elapsed=performance.now()-start;
              return {msPerUpdate:elapsed/300,p95:times.sort((a,b)=>a-b)[284],max:times[299],models:statusList().length,pool:n.pooled.size}
            }"""),flush=True)
        results=[]
        for j in range(24):
            ok=meet(j)
            results.append(ok)
            if ok:
                page.keyboard.press('f')
                assert ev('n.current?.a.index')==j
                ev('tick(12.5)')
                assert ev('i=>n.memory(target(i))>0 && gateCheck()',j)
        print('count',sum(results),flush=True)
        assert all(results)
        browser.close()
        sys.exit()
    start(2)
    shot('directions')
    ev('tick(3.6)')
    start(13,True)
    ev("tick(1.6);window.bai=target(13).at.slice()")
    shot('paint',[.12,1.5,92.2],[-1,1.34,94.5])
    ev('tick(3.9)')
    assert ev('n.memory(target(13))>0')
    start(13)
    ev('tick(2.15)')
    shot('return')
    ev('tick(3.5)')
    start(16)
    ev('tick(1.38)')
    shot('pass')
    ev('tick(3.9)')
    assert ev('n.memory(target(16))>0')
    start(8)
    ev('tick(2.1)')
    shot('duet')
    ev('tick(10.35)')
    assert ev('n.memory(target(8))>0')
    for id in ['park-hawthorn','forest-waterwheel','park-kite']:
        assert ev('id=>tapAt(id)',id)==id
        page.keyboard.press('f')
        ev('step(2)')
        if id=='park-hawthorn':
            ev('step(24)')
            assert ev('n.memory(target(7))>0')
        if id=='forest-waterwheel':
            assert ev('n.memory(target(20))===1 && n.products.every(m=>!m.visible)')
            for ingredient,prod,num in [('forage-pine-nut','art-pine-oil',2),('crop-wheat','art-flour',3)]:
                before=ev('([ing,key])=>{n.host.life.bag[ing]=2;return n.host.life.bag[key]||0}',[ingredient,prod])
                page.keyboard.press('f')
                ev('step(3)')
                assert ev('([ing,key,b,num])=>!n.host.life.bag[ing]&&n.host.life.bag[key]===b+1&&n.memory(target(20))===num',[ingredient,prod,before,num])
                shot(prod)
                ev('tick(3.4)')
        if id=='park-kite':
            assert ev('n.flight>=10')
            ev('step(8)')
            shot('lift-off',[-4.4,1.88,43.82],[-1.68,1.5,47.52])
            page.keyboard.press('f')
            ev('step(32)')
            assert ev('!n.flight&&n.memory(target(6))>=10')
            ev("tapAt('park-kite')")
            page.keyboard.press('f')
            ev("go(7.9,57.52);s.keys.add('KeyC');step(9)")
            for k in range(22):
                state=ev("""()=>{step(10);let f=a.scene.getObjectByName('park-kite-flight-fx'),c=f.children[0].geometry.attributes.position;
                   return [n.flight,c.getX(16),c.getY(16),c.getZ(16),f.children[2].position.toArray(),s.spread,n.time]}""")
                print('arc',k,state,flush=True)
                if state[0]>=30:break
            ev("s.keys.delete('KeyC')")
            print('ring',ev('[n.flight,n.memory(target(6)),s.position,s.spread]'),flush=True)
            assert ev('n.flight>=30&&n.memory(target(6))>=30')
            shot('ring')
            ev("tapAt('park-kite')")
            page.keyboard.press('f')
            ev('step(35)')
    print('events passed',flush=True)
    for hour,weather,label in [(8,'clear','morning'),(10,'rain','rain'),(18,'clear','dusk'),(21,'snow','night')]:
        ev('([h,w])=>{sky(h,w);go(2,18);tick(4.25)}',[hour,weather])
        shot(label,[-2,1.32,17],[8,1.11,17])
        ev('go(14,34);tick(2.2)')
        shot(label+'-park',[11,1.81,31.5],[14.6,1.01,36.8])
        assert ev('gateCheck()')
        assert ev('n.wet')==(weather in ('rain','snow'))
    ev("sky(13,'clear');go(1.5,17);tick(1.15)")
    for portrait in [False,True]:
        if portrait:page.set_viewport_size({'width':412,'height':820});ev('step(2)')
        pos=ev('s.position.slice()')
        if portrait:page.locator('.hud-buttons [data-act=guide]').tap()
        else:page.keyboard.press('F1')
        page.locator('[data-guide-sec=home-neighbors]').click(timeout=5000)
        card=page.locator('.g-card',has_text='The forest waterwheel' if en else '松果林的水车')
        card.locator('p').scroll_into_view_if_needed(timeout=6000)
        shot('guide-tall' if portrait else 'guide-wide')
        page.locator('.guide-modal [data-act=close]').last.click()
        assert ev('pos=>g.state==="play"&&Math.hypot(s.position[0]-pos[0],s.position[2]-pos[2])<.2',pos)
    assert not errors,errors
    assert ev("n.memory(target(13))>0")
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    assert ev("()=>{const n=__game.neighbors;return n.memory(n.residents[13])>0&&n.memory(n.residents[6])>=30}")
    assert not errors,errors
    print('PASS interactions, languages, reload and guides',flush=True)
    browser.close()

