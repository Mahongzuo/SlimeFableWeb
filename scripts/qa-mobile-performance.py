"""Headless Chrome only. python scripts/qa-mobile-performance.py before|model|after [home north palace jinan beijing stars level desktop soak relay climb extra help]"""
import json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
tag, *cases = sys.argv[1:]
out = Path('qa/evidence/mobile-performance')
out.mkdir(parents=True, exist_ok=True)
base = os.getenv('MOBILE_BASE','http://127.0.0.1:5180/')
ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
if os.getenv('MOBILE_DIST'):
    import http.server, threading
    class Files(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*args): pass
        def translate_path(self,path):
            rel=Path(super().translate_path(path)).relative_to(Path.cwd())
            f=Path(os.environ['MOBILE_DIST']) / rel
            return str(f if f.is_file() or not rel.parts else Path('public')/rel)
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size=128
    server=Server(('127.0.0.1',0),Files)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:%s/'%server.server_port
errors=[]
def test(browser, case):
    desktop = case=='desktop'
    portrait = case in ('level','palace','beijing')
    w,h=(390,844) if portrait else (844,390)
    p=browser.new_page(viewport=dict(width=w,height=h), **({} if desktop else dict(user_agent=ua,has_touch=True,is_mobile=True,device_scale_factor=2)))
    e=p.evaluate
    wait=lambda expr:p.wait_for_function(expr, timeout=180000)
    p.on('pageerror', lambda m: errors.append([case,str(m)[:450]]))
    p.on('console', lambda m: errors.append([case,m.text[:600]]) if m.type=='error' and any(k in m.text for k in ('Shader Error','WebGL','VALIDATE_STATUS')) else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'auto',homeWeather:'clear',homeClockMinute:760}));
    window.workers=[];window.Worker=class extends Worker{constructor(url,opt){super(url,opt);workers.push(String(url).slice(0,90))}}""")
    url='level.html?id=0102-1920' if case=='help' else 'level.html?id=0323-1749' if case=='climb' else 'level.html?id=0316-1915' if case=='relay' else 'level.html?id=1021-rpg' if case=='level' else '?city='+case if case in ('beijing','jinan') else '?date=0925'
    p.goto(base+('index.html' if url.startswith('?') else '')+url,wait_until='domcontentloaded',timeout=120000)
    print('loaded', case,flush=True)
    wait('window.__slime?.ready')
    print('ready',case,flush=True)
    e("window.s=__slime;window.g=window.__game;window.app=window.__app;void 0")
    if case not in ('relay','level','climb','help'):
        wait("g.state==='play'")
        later=p.get_by_text('暂时不养',exact=True)
        if later.is_visible(): later.click()
    if case=='level' and p.locator('[data-start]:visible').count():
        p.locator('[data-start]:visible').first.click()
    if case in ('relay','extra','climb','help'):
        def snap(name): p.screenshot(path=out/(tag+'-'+name+'.jpg'),quality=90,scale='css')
        def until(expr): p.wait_for_function(expr,timeout=14000)
        def click(action): p.locator('[data-action='+action+']').click(timeout=7000)
        p.wait_for_timeout(1800)
        data={'particles':e("s.latest.particleCount")}
        if case=='climb':
            e("s.keys.add('KeyW');void 0")
            until("!!s.cling")
            data['wall']=e("s.cling.normal")
            snap('wall')
            until("s.position[1]>=1.79 && s.grounded")
            until("s.position[2]<-3.05")
            e("s.keys.delete('KeyW');s.setElement(__level.spec.element,true);void 0")
            click('interact')
            until('__level.puzzle.ready')
            click('interact')
            until("__level.phase==='done'")
            data['phase']=e("__level.phase")
            snap('climb-finish')
        elif case=='help':
            if e("__level.phase==='intro'"): click('start')
            p.locator('.gate-help-launch').click(timeout=5000)
            p.locator('#gate-help summary').click(timeout=5000)
            data['steps']=e("(()=>{const d=document.querySelector('.gh-scroll');d.scrollTop=d.scrollHeight;return d.querySelectorAll('li').length})()")
            snap('daily-help')
            p.keyboard.press('F1')
            until("!document.querySelector('#gate-help').open && __level.phase==='play'")
            data['returned']=True
        elif case=='relay':
            click('shoot')
            until('__level.puzzle.contact[0]')
            snap('relay-bridge')
            e("s.setElement(__level.spec.element,true);s.keys.add('KeyW');void 0")
            until("s.position[2]<-3.1")
            e("s.keys.delete('KeyW');void 0")
            data['crossed']=e("s.position.slice()")
            click('interact')
            until('__level.puzzle.step===2')
            click('recall')
            until('__level.puzzle.ready')
            click('interact')
            until("__level.phase==='done'")
            data['phase']=e("__level.phase")
            snap('relay-finish')
        else:
            e("g.graphics.set('ultra');void 0")
            p.wait_for_timeout(1150)
            data['manual']=e("[s.latest.particleCount,s.ctx.renderer.getContext().drawingBufferWidth]")
            e("g.graphics.set('auto');window.duel=g.duel;duel.open('al-khwarizmi',1);void 0")
            until("duel.actor?.ready")
            e("duel.start();void 0")
            p.wait_for_timeout(1250)
            data['duel']=e("[duel.phase,duel.actor.latest.particleCount]")
            snap('duel')
            e("duel.stop();void 0")
            data['pool']=e('''()=>{
              for(let z=20;z<140;z+=2)for(let x=0;x<100;x+=2){
                const w=s.world.fluid(x,z),y=s.world.support(x,z,Infinity,true);
                if(w!==null&&y!==null&&y<w-.7){s.teleport([x,w+.1,z]);return [x,w,z]}
              }
            }''')
            print(data,flush=True)
            until("s.swimming")
            snap('swimming')
            data['swimming']=True
        print(case,data,flush=True)
        (out/(tag+'-'+case+'.json')).write_text(json.dumps(data,indent=2),encoding='utf8')
        p.close()
        return
    if case=='soak':
        data={'build':e("document.querySelector('script[type=module][src]').src"),'minutes':[]}
        e("window.soakStart=performance.now();window.sessionProof=Math.random();void 0")
        proof=e("sessionProof")
        p.on('framenavigated',lambda f: print('nav',f.url[:150],flush=True) if f==p.main_frame else None)
        p.on('crash',lambda page: print('crash',flush=True))
        p.on('console',lambda msg:print(msg.text[:150],flush=True) if 'context lost' in msg.text.lower() else None)
        for minute in range(15):
            stats=e('''async minute=>{
              const times=[],r=app.renderer,used=[],casts=[];
              const begin=performance.now();
              let last=begin,stamp=s.received,action=-1;
              while(performance.now()-begin<60000){
                await new Promise(requestAnimationFrame);
                const now=performance.now(),t=(now-begin)/1000;
                if(s.received===stamp)continue;
                stamp=s.received;times.push(now-last);last=now;
                // Retrace the same route to avoid crossing a level gate mid-run.
                if(t%10<1.3)s.yaw=Math.PI;
                else s.yaw=Math.PI+1.8*Math.sin((t%10-1.3)*Math.PI*2/8.7);
                if(t%10<.65)s.keys.add("KeyW");else s.keys.delete("KeyW");
                if(t%10>=.65&&t%10<1.3)s.keys.add("KeyS");else s.keys.delete("KeyS");
                if(Math.floor(t/10)>action){
                  action=Math.floor(t/10);
                  const idx=(action+minute)%6;
                  s.setElement(idx,true);
                  casts.push([idx,!!s.castSkill(action%2?"E":"R")]);
                  used.push([r.info.memory.geometries,r.info.memory.textures,r.info.programs.length]);
                }
              }
              s.keys.delete('KeyW');s.keys.delete('KeyS');
              times.sort((a,b)=>a-b);
              return {pos:s.position.slice(),elapsed:performance.now()-soakStart,frames:times.length,p95:times[Math.floor(times.length*.95)],max:times.at(-1),
                slow:times.filter(v=>v>100).length,used,casts,mode:s.mode,errors:s.workerErrors,particles:s.latest.particleCount,
                lost:r.getContext().isContextLost()};
            }''',minute)
            data['minutes'].append(stats)
            (out/(tag+'-soak.json')).write_text(json.dumps(data,indent=2),encoding='utf8')
            print('minute',minute+1,stats['frames'],stats['p95'],flush=True)
            assert proof==e('sessionProof') and stats['frames'] and not stats['lost'] and not stats['errors'] and stats['particles']==0
        p.screenshot(path=out/(tag+'-soak.jpg'),scale='css')
        p.close()
        return
    if case=='north':
        e("s.teleport([21,s.world.terrain(21,77)+.15,77])")
    if case=='palace':
        e("g.oceanAdventure.travelTo(g.anchors.byId('crystal-palace/quay'))")
        wait("!s.inputLock&&s.grounded")
    if case=='stars':
        e("async()=>{window.v=g.stars;await v.pad.ready;v.open();await v.action('go')}")
        wait("v.phase==='chart'")
        e("v.fly(0);void 0")
        wait("v.phase==='walk'&&v.body?.frame?.count>0")
    if case in ('jinan','beijing'):
        wait("g.atlas.active&&g.atlas.stage&&s.grounded")
    p.wait_for_timeout(3800)
    if os.getenv('PROFILE'):
        print(e('''async()=>{
          let map=new Map(),r=g?.atlas?.stage?.renderer??app.renderer,orig=r.renderBufferDirect, k=0;
          r.renderBufferDirect=function(cam,scene,geo,mat,obj,...rest){
            const b=r.info.render.triangles;
            orig.call(this,cam,scene,geo,mat,obj,...rest);
            let path='';for(let n=obj;n;n=n.parent)if(n.name)path=n.name+'/'+path;
            const name=path||geo.type+' '+mat.type+' '+(geo.index?.count??geo.attributes.position?.count);
            map.set(name,(map.get(name)||0)+Math.max(0,r.info.render.triangles-b));
          };
          for(let i=0;i<12;i++) await new Promise(requestAnimationFrame);
          r.renderBufferDirect=orig;
          return [...map.entries()].sort((a,b)=>b[1]-a[1]).slice(0,18)
        }'''),flush=True)
    if case in ('home','desktop'):
        e("s.yaw=Math.PI; s.arm=1.7;void 0")
        p.wait_for_timeout(600)
        p.screenshot(path=out/(tag+'-'+case+'-spawn.jpg'),quality=90,scale='css')
        e("s.yaw=0;s.arm=2.6;void 0")
        p.wait_for_timeout(500)
    if os.getenv('COSTS'):
        e("""()=>{
          const slow=window.costs=[],r=g?.atlas?.stage?.renderer??s.ctx.renderer,gl=r.getContext();
          function wrap(obj,key){
            const fn=obj?.[key];if(!fn)return;
            obj[key]=function(...args){
              const start=performance.now(),t=r.info.render.triangles,v=fn.apply(this,args),elapsed=performance.now()-start;
              if(elapsed>10)slow.push([key,Math.round(start),Math.round(elapsed),r.info.render.triangles-t,key==='renderBufferDirect'?[args[4]?.name,args[4]?.parent?.name,args[3]?.type,args[3]?.name,r.info.programs.length]:args[0]?.name??'']);
              return v;
            };
          }
          for(const k of ['render','renderBufferDirect','initTexture','compile','setRenderTarget'])wrap(r,k);
          for(const k of ['getProgramInfoLog','getShaderInfoLog','compileShader','linkProgram','getAttribLocation','getUniformLocation','getProgramParameter','getActiveUniform','texImage2D','texSubImage2D','bufferData','bufferSubData','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])wrap(gl,k);
          for(const k of ['warmupTick','render','refreshCullLists'])wrap(app?.pipeline,k);
          wrap(s,'update');wrap(g,'update');
          new PerformanceObserver(list=>{for(const ent of list.getEntries())if(ent.duration>65)
            slow.push(['long',Math.floor(ent.startTime),Math.floor(ent.duration),...ent.scripts.map(s=>[s.invoker,Math.floor(s.duration),s.sourceCharPosition])])}).observe({type:'long-animation-frame'});
        }""")
    if os.getenv('WARM'):
        e("""async()=>{const start=performance.now(),old=s.yaw;while(performance.now()-start<20000){
          await new Promise(requestAnimationFrame);s.yaw=old+Math.sin((performance.now()-start)/850)*1.4;
        }s.yaw=old}""")
    info=e("""async caseName=>{
      const a=window.v?.body, r=g?.atlas?.stage?.renderer??s.ctx.renderer, gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const frames=[],calls=[],tris=[],start=performance.now(),pos=s.position.slice(),old=s.yaw;
      let last=start, before=-1, n=0,t=0;
      const update=r.info.update;r.info.update=(...args)=>{const count=r.info.render.triangles;update(...args);n++;t+=r.info.render.triangles-count};
      while(performance.now()-start<7500){
        await new Promise(requestAnimationFrame);
        let now=performance.now();
        if(caseName!=='level'&&!a){
          s.yaw=old+Math.sin((now-start)/850)*1.4;
          if(now-start<2300)s.keys.add('KeyW');else s.keys.delete('KeyW');
        }
        if(n>0){if(before>=0){frames.push(now-last);calls.push(n);tris.push(t)}before++;last=now;n=t=0}
      }
      r.info.update=update;s.keys.delete('KeyW');s.yaw=old;
      const stats=v=>{v=v.slice().sort((a,b)=>a-b);return {n:v.length,avg:v.reduce((x,y)=>x+y,0)/v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)],max:v.at(-1)}};
      const f=a?.frame??s.latest;
      return {build:document.querySelector('script[type=module][src]').src,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        costs:window.costs,memory:r.info.memory,workers,frame:stats(frames),fps:1000/stats(frames).avg,long:frames.filter(x=>x>100).length,calls:stats(calls),triangles:stats(tris),pos,end:s.position,
        sim:stats(s.workerTimes.slice(-120)),surface:stats(s.meshTimes.slice(-120)),particles:f.particleCount,verts:f.count,film:s.decals.targets[0].width,quality:s.quality,profile:g?.graphics?.preset,errors:s.workerErrors,mode:s.mode};
    }""",case)
    p.wait_for_timeout(420)
    def shot(label):
        p.screenshot(path=out/(tag+'-'+label+'.jpg'),quality=85,timeout=35000,scale='css')
    shot(case)
    print(case,info['build'],info['mode'],info['fps'],info['frame']['p95'],info['particles'],flush=True)
    (out/(tag+'-'+case+'.json')).write_text(json.dumps(info,indent=2),encoding='utf8')
    if tag=='after':
        assert info['particles']==(384 if desktop else 0) and not info['errors']
        assert info['film']==(1536 if desktop else 512)
        assert any('sim.worker' in w for w in info['workers'])==desktop
    if tag in ('after','stage') and case in ('home','level','palace'):
        p.keyboard.press('F1')
        p.wait_for_timeout(450)
        shot(case+'-help')
        p.keyboard.press('F1')
        p.wait_for_timeout(400)
    if tag in ('after','stage') and case=='home':
        e('s.teleport([1.5,0,17]);s.yaw=Math.PI;void 0')
        p.wait_for_timeout(1000)
        e("s.keys.add('KeyC');void 0")
        p.wait_for_timeout(630)
        print('spread',e('s.latest.spread'),flush=True)
        shot('spread')
        e("s.keys.delete('KeyC');void 0")
        p.wait_for_timeout(720)
        e('s.jump();void 0')
        p.wait_for_timeout(170)
        shot('jump')
        p.wait_for_timeout(1300)
        e("for(let i=-2;i<=2;i++)s.launch([1.5+i,0,21]);void 0")
        p.wait_for_timeout(1500)
        print('clones',e('s.latest.shots.map(v=>v.phase)'),flush=True)
        shot('clones')
        e("s.keys.add('KeyX');void 0")
        p.wait_for_timeout(3700)
        e("s.keys.delete('KeyX');void 0")
        print('recalled',e('s.latest.shots.length'),flush=True)
        results=[]
        for i in range(6):
            val=e("i=>{s.setElement(i,true);return [s.element,!!s.castSkill('E')]}",i)
            results.append(val)
            p.wait_for_timeout(320)
            shot('element-'+str(i))
            p.wait_for_timeout(1300)
        print('skills',results,flush=True)
        (out/(tag+'-skills.json')).write_text(json.dumps(results),encoding='utf8')
    p.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    for case in cases or ['home']:
        try: test(b,case)
        except Exception as ex:
            errors.append([case,str(ex)[:600]])
            print(errors[-1],flush=True)
            for context in b.contexts: context.close()
    b.close()
if errors:
    print(errors[:8])
    raise SystemExit(1)
