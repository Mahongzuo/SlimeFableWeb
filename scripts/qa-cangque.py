"""Production-game integration and fixed-camera measurements. All input stays in isolated Chromium."""
import functools,gzip,http.server,json,math,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
placement=json.loads((root/'src/home/islands/cangque/placement.json').read_text())
offset=placement['z']
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
results={'nearest':placement['nearest'],'offset':offset}
results['gap']=math.dist(*placement['nearest'].values())
assert abs(results['gap']-1000)<1
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':960,'height':600})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:400]) if m.type in ['warning','error'] and ('Shader Error' in m.text or '沧阙岛资源' in m.text) else None)
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:780}));")
    p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    decline=p.get_by_text('暂时不养',exact=True)
    if decline.is_visible(): decline.click()
    p.keyboard.press('F3')
    p.evaluate("""offset=>{
      Object.assign(window,{s:__slime,o:__ocean,a:__app,g:__game,offset,land:__ocean.islands.cangque,view:null});
      a.renderer.setAnimationLoop(null);
      a.ctx.onUpdate(()=>{if(view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld();}});
      window.render=()=>{a.step(.016);a.renderer.getContext().finish()};
      window.stats=()=>({terrain:land.ground.size,districts:land.districts.size,grass:land.meadows.size,boxes:land.boxes.length,models:land.models.size});
      window.settle=async(x,z)=>{
        const start=performance.now(),times=[];
        for(let i=0;i<500;i++){
          const t=performance.now();o.syncSea(x,z);times.push(performance.now()-t);
          await new Promise(r=>setTimeout(r,12));
          if(i>26&&land.manifest&&!land.pending.size&&!land.queue.length&&!land.dirty)break;
        }
        return {...stats(),ms:performance.now()-start,peakSync:Math.max(...times)};
      };
      window.pacedFrames=async()=>{
        const profiler=a.ctx.pipeline.perf;
        profiler.enable();profiler.reset();
        let last=0;const times=[];
        for(let i=0;i<145;i++){
          await new Promise(r=>requestAnimationFrame(r));
          const t=performance.now();if(i>=25)times.push(t-last);last=t;
          a.step(1/60);
        }
        times.sort((a,b)=>a-b);
        return {frames:times.length,intervalMedian:times[60],intervalP95:times[113],
          gpuTimer:profiler.hasGpuTimer,gpuMs:profiler.hasGpuTimer?profiler.gpuFrameMs:null,
          mainTriangles:profiler.passes.get('main')?.triangles};
      };
      window.frameStats=()=>{
        let times=[];render();
        for(let i=0;i<24;i++){const t=performance.now();render();times.push(performance.now()-t)}
        times.sort((a,b)=>a-b);return {median:times[12],p95:times[22],max:times[23],calls:a.renderer.info.render.calls};
      };
    }""",offset)
    results['home']=p.evaluate("()=>({requests:performance.getEntriesByType('resource').filter(r=>r.name.includes('/ocean/cangque/')).length,...frameStats()})")
    assert results['home']['requests']==0
    results['homeControl']=p.evaluate("""()=>{const original=land.update;land.update=()=>false;
      try{return frameStats()}finally{land.update=original;}}""")
    p.evaluate("""()=>{s.teleport([-9.15,1,6.15]);o.action('launch');if(!o.run)throw Error('launch');
      if(o.mode!=='boat'){o.deckFoot.set(.05,1.29,-2.68);o.action('helm');}if(o.mode!=='boat')throw Error('helm');
      window.sail=async points=>{
        let steps=0,nearest=Infinity;
        for(const [x,z] of points){let reached=false;
          for(let i=0;i<8000;i++){
            const dx=x-o.run.x,dz=z-o.run.z;if(Math.hypot(dx,dz)<2){reached=true;break;}
            const want=Math.atan2(dx,dz),err=Math.atan2(Math.sin(want-o.run.yaw),Math.cos(want-o.run.yaw));
            o.keys.clear();if(Math.abs(err)>.025)o.keys.add(err>0?'KeyA':'KeyD');
            if(Math.abs(err)<.45)o.keys.add('KeyW');
            o.prepareHull(steps*.05,.05);steps++;
            if(!(steps%10)){o.syncSea(o.run.x,o.run.z);await new Promise(r=>setTimeout(r,4));}
            nearest=Math.min(nearest,-.38-o.bed(o.run.x,o.run.z));
          }
          if(!reached)throw Error('hull blocked '+JSON.stringify([x,z,o.run.x,o.run.z]));
        }
        o.keys.clear();return {steps,minDepth:nearest,x:o.run.x,z:o.run.z};
      };
    }""")
    route=[[0,-550],[0,offset+1370],[6,offset+945],[61,offset+640],[60,offset+474],[55,offset+421],[76,offset+417]]
    p.evaluate("()=>{o.update(2,0);document.body.classList.remove('ui-hidden')}")
    for w,h in [(960,600),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        p.keyboard.press('F1')
        assert p.evaluate('o.controls.helpOpen && o.controls.guide.textContent.includes("沧阙岛")')
        p.evaluate("()=>{o.controls.guide.scrollTop=o.controls.guide.scrollHeight;o.controls.guide.querySelector('button').click()}")
        assert not p.evaluate('o.controls.helpOpen')
    p.set_viewport_size({'width':960,'height':600})
    results['inbound']=p.evaluate('points=>sail(points)',route)
    p.evaluate("()=>{o.action('helm');o.action('leave');}")
    def at(x,z,y=11):
        p.evaluate('([x,y,z])=>s.teleport([x,y,z+offset])',[x,y,z])
        return p.evaluate('([x,z])=>settle(x,z+offset)',[x,z])
    def shot(name,eye,target):
        p.evaluate('([e,t])=>{e[2]+=offset;t[2]+=offset;view=[e,t];render();render()}',[eye,target])
        p.screenshot(path=out/('cangque-'+name+'.jpg'),quality=88)
    results['landing']=at(77,404,1.6)
    shot('south-port',[128,64,540],[25,10,406])
    shot('quay',[82,5,422],[65,2,404])
    results['restore']=p.evaluate("()=>({stranded:land.restorePoint(0,451+offset),floating:land.restorePoint(60,474+offset)})")
    assert results['restore']['stranded'] and results['restore']['floating'] is None
    results['landingFloor']=p.evaluate("s.world.support(77,404+offset,2,true)")
    assert abs(results['landingFloor']-1.37)<.15,results
    results['palace']=at(0,92,17)
    shot('palace',[156,139,248],[0,29,-23])
    shot('steps',[4,18,95],[0,29,24])
    results['stairs']=p.evaluate("""()=>{let foot=9.62,highest=foot,maxRise=0;
      for(let z=143;z>=5;z-=.18){const y=s.world.support(0,z+offset,foot+.34,true);if(y===null)throw Error('missing tread');
        maxRise=Math.max(maxRise,y-foot);highest=Math.max(highest,y);foot=y;}
      return {highest,maxRise};}""")
    assert results['stairs']['highest']>30 and results['stairs']['maxRise']<.19
    results['climb']=p.evaluate("""()=>{let pos=[0,9.62,offset+143];
      for(let i=0;i<1400;i++){
        pos=s.world.moveCapsule(pos,[0,0,-.10]).position;
        pos[1]=s.world.support(pos[0],pos[2],pos[1],true)??pos[1];
      }
      return [pos[0],pos[1],pos[2]-offset];}""")
    assert results['climb'][1]>30 and results['climb'][2]<7,results['climb']
    results['housing']=at(-437,-12,12)
    shot('housing',[-405,39,15],[-442,12,-23])
    results['door']=p.evaluate("""()=>{
      const d=land.manifest.doors.find(d=>d.unit>0&&Math.hypot(d.x+437,d.z+12)<110);
      if(!d)throw Error('residential doorway missing');
      let pos=[d.x+d.dx*7,d.y-.38,d.z+offset+d.dz*7];const start=pos.slice();
      for(let i=0;i<110;i++){
        pos=s.world.moveCapsule(pos,[-d.dx*.1,0,-d.dz*.1]).position;
        pos[1]=s.world.support(pos[0],pos[2],pos[1],true)??pos[1];
      }
      return {kind:d.kind,travel:Math.hypot(pos[0]-start[0],pos[2]-start[2]),interior:(d.x-pos[0])*d.dx+(d.z+offset-pos[2])*d.dz};
    }""")
    assert results['door']['interior']>3,results['door']
    results['grassOn']=p.evaluate('frameStats()')
    p.evaluate("()=>{window.fields=a.ctx.grassField.native.filter(f=>f.group.name==='沧阙岛·凝露港草甸');fields.forEach(f=>f.group.visible=false)}")
    results['grassOff']=p.evaluate('frameStats()')
    shot('housing-no-blades',[-405,39,15],[-442,12,-23])
    p.evaluate("fields.forEach(f=>f.group.visible=true)")
    results['grassFields']=p.evaluate('fields.length')
    results['mediumPaced']=p.evaluate('pacedFrames()')
    assert results['grassFields']>0
    p.set_viewport_size({'width':390,'height':844})
    p.evaluate("g.graphics.set('low')")
    results['lowPortrait']=at(-437,-12,12)
    shot('housing-low-portrait',[-405,39,15],[-442,12,-23])
    results['lowFrame']=p.evaluate('frameStats()')
    results['lowPaced']=p.evaluate('pacedFrames()')
    p.set_viewport_size({'width':960,'height':600})
    p.evaluate("g.graphics.set('medium')")
    results['revisit']=at(77,404,1.6)
    p.evaluate("""()=>{o.board();o.deckFoot.set(.05,1.29,-2.68);o.action('helm');}""")
    results['outbound']=p.evaluate('points=>sail(points)',route[-2::-1]+[[0,-75]])
    results['released']=p.evaluate('stats()')
    assert not any(results['released'].values()),results['released']
    results['errors']=errors
    print(json.dumps(results,ensure_ascii=False,indent=2),flush=True)
    (out/'cangque-measurements.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
    assert not errors,errors
    browser.close()
server.shutdown()

