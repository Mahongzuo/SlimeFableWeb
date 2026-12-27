"""Detached production smoke and deterministic camera checks. No desktop input."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
out=Path('qa/evidence/seasonal-wildlife')
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1] if len(sys.argv)>1 else 'after'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-pointer-lock','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':960,'height':600},timezone_id='Asia/Shanghai',locale='zh-CN')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    window.today=Date.parse('2026-12-16T12:00:00+08:00'); Date.now=()=>today;
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',homeClockMinute:760,life:{home:{ranch:{starter:'later'}},sailing:{waters:307,flag:4205,reserve:0,run:null}}}))""")
    page.goto('http://127.0.0.1:5180/',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=160000)
    ev=page.evaluate
    if page.locator('[data-entry-later]').is_visible():page.locator('[data-entry-later]').click()
    ev("""async()=>{Object.assign(window,{a:__app,g:__game,s:__slime,e:__ocean.ecology,c:__app.director});
      await g.sportsPark.ready; a.renderer.setAnimationLoop(null); __homeCalib.setInstantExposure(true);g.ui.setImmersive(true,false);
      window.clim=(month,hr,weather)=>{today=Date.UTC(2026,month-1,16,4);c.mode=weather;c.setTime(hr*60);c.update(c.weather.time+600);a.step(.04)};
      window.go=(x,z)=>{s.teleport([x,(s.world.terrain(x,z)??0)+.28,z]);a.step(.04)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      clim(12,12,'snow');go(23,52);window.shot=[[25,3.7,56],[22,.6,52]];
    }""")
    if mode=='bench-disabled':
        ev('()=>{e.update=()=>{};e.root.visible=false}')
    perf=ev("""async()=>{let ms=[];
      for(let i=0;i<155;i++){await new Promise(r=>requestAnimationFrame(r));let t=performance.now();a.step(.025);if(i>=55)ms.push(performance.now()-t)}
      ms.sort((a,b)=>a-b);return {p95:ms[94],median:ms[49],memory:a.renderer.info.memory,active:[...e.active.keys()],build:[...document.scripts].map(v=>v.src).find(u=>u.includes('/home-'))}}""")
    print(perf,errors,flush=True)
    (out/(mode+'.json')).write_text(json.dumps(dict(perf=perf,errors=errors),indent=2))
    if mode=='paired':
        pairs=ev('''async()=>{
          const original=e.update,results=[],gl=a.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
          for(const enabled of [false,true,true,false]){
            e.update=enabled?original:()=>{};e.root.visible=enabled;
            const ms=[];
            for(let n=0;n<106;n++){
              await new Promise(r=>requestAnimationFrame(r));
              let start=performance.now();a.step(.025);if(n>=26)ms.push(performance.now()-start);
            }
            ms.sort((x,y)=>x-y);
            results.push({enabled,median:ms[39],p95:ms[75],ms});
          }
          return {results,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
        }''')
        print(pairs['gpu'],[(r['enabled'],r['median'],r['p95']) for r in pairs['results']],flush=True)
        (out/'paired.json').write_text(json.dumps(dict(perf=perf,**pairs,errors=errors),indent=2))
    if mode in ['before','paired'] or mode.startswith('bench'):browser.close();sys.exit()
    ev("""()=>{
        Object.assign(window,{o:__ocean,tm:100});
        window.route=async(id,month,hour,mode)=>{
            shot=null;
            clim(month,hour,mode);clim(month,hour,mode);
            const st=e.stationById.get(id),p=st.point;
            if(id==='fiddler-crab'||id==='mountain-hare'){
              const map=id==='fiddler-crab'?o.islands.outer.find(v=>v.map.id==='four-harbors').map:undefined;
              o.enterGate(true,map);
              for(let k=0;k<600&&o.gateDeadline;k++){a.step(.035);await new Promise(r=>setTimeout(r,32))}
            }
            o.syncSea(p.x,p.z);o.mode='idle';g.syncHomeBoxes();
            const site=()=>o.islands.siteBed(p.x,p.z);
            s.teleport([p.x+2,Math.max(-.22,(site()??s.world.terrain(p.x,p.z)??0)+.27),p.z]);
            let a1;
            for(let i=0;i<65;i++){
              o.islands.updateSites(p.x,p.z,.55);o.islands.update(tm,.55);
              if(i%2===0)a.step(.04);
              e.update(tm+=.26,.04,[p.x+2,site()??s.position[1],p.z],1,false);
              a1=e.active.get(id);
              if(a1?.models.some(m=>m.root.visible)&&!a1.far&&!a1.pending)break;
              await new Promise(done=>setTimeout(done,55));
            }
            if(!a1?.models.some(m=>m.root.visible))return {id,missing:true,site:site(),anchor:a1?.anchor,pending:a1?.pending,candidates:[...e.active.keys()]};
            const pos=a1.anchor;
            s.teleport([pos.x+3.5,pos.y+.35,pos.z]);
            for(let k=0;k<9;k++){a.step(.033);await new Promise(r=>setTimeout(r,36))}
            const m=e.active.get(id)?.models.find(m=>m.root.visible);
            if(!m)return {id,missing:true,anchor:pos,player:s.position,site:site()};
            const v=m.root.position, d=st.species.length, yaw=['stick-insect','katydid'].includes(id)?.25:m.root.rotation.y+.98;
            const lift=m.height*(id==='katydid'?.22:.46);
            const distance=Math.max(id==='katydid'?.39:.5,d*(id==='katydid'||id==='striped-mouse'?1.13:1.4));
            shot=[[v.x+Math.sin(yaw)*distance,v.y+lift+distance*(['striped-mouse','katydid','stick-insect'].includes(id)?.83:.39),v.z+Math.cos(yaw)*distance],[v.x,v.y+lift,v.z]];
            a.step(.01); a.step(.01);
            tm=e.lastScan;let visible=0;
            for(let k=0;k<20;k++){
              a.camera.position.set(v.x+Math.sin(yaw)*distance,v.y+lift+distance*.39,v.z+Math.cos(yaw)*distance);
              a.camera.lookAt(v.x,v.y+lift,v.z);a.camera.updateMatrixWorld();
              e.update(tm+=.04,.04,[v.x+2,v.y+.1,v.z],1,true);if(m.root.visible)visible++;
            }
            return {id,active:m.root.visible,detail:m.detailed,visible,seen:!!g.save.data.life.dex['ecology-'+id],actors:a1.models.length,scale:m.root.scale.x,point:v.toArray(),anchor:pos};
        }
    }""")
    rows=[]
    dates=[(4,12,'clear'),(4,12,'clear'),(4,12,'clear'),(4,12,'rain'),(7,12,'clear'),(7,12,'clear'),(7,18,'clear'),(7,12,'clear'),(10,12,'clear'),(10,16,'clear'),(10,19,'clear'),(10,12,'clear'),(12,12,'snow'),(12,12,'snow'),(12,12,'snow'),(12,12,'snow')]
    ids=ev("e.snapshot.slice(200).map(s=>s.id)")
    assert len(ids)==16,ids
    for i,id in enumerate(ids):
        row=ev("p=>route(...p)",[id,*dates[i]])
        rows.append(row)
        print(row,flush=True)
        if row.get('active') is True:page.screenshot(path=out/(id+'.jpg'),quality=93)
        (out/'routes.json').write_text(json.dumps(dict(rows=rows,errors=errors),indent=2))
    assert all(r.get('active') and r['detail'] and r['seen'] for r in rows),rows

    # Revisit the same stretch of path at noon after the long-distance return.
    frames={}
    for month,name in [(4,'spring'),(7,'summer'),(10,'autumn'),(12,'winter')]:
        frames[name]=ev('''async month=>{
          o.syncSea(23,52);g.syncHomeBoxes();go(23,52);shot=[[25,3.7,56],[22,.6,52]];
          for(let i=0;i<2;i++)clim(month,12,month===12?'snow':'clear');
          for(let i=0;i<32;i++){a.step(.04);await new Promise(r=>setTimeout(r,21))}
          const critters=a.scene.getObjectsByProperty('name','critters-fx');
          return {season:c.sky.season,weather:c.target,park:e.snapshot.filter(v=>v.active).map(v=>v.id),
              population:critters.map(g=>[g.parent.name,g.children.filter(o=>o.visible).length]),
              player:s.position};
        }''',month)
        page.screenshot(path=out/(name+'.jpg'),quality=93)
    (out/'seasons.json').write_text(json.dumps(frames,indent=2))
    print(frames,flush=True)
    assert [s['season'] for s in frames.values()]==[0,1,2,3]
    assert 'ladybug' not in frames['winter']['park']
    assert all(abs(s['player'][0]-23)<1 for s in frames.values())
    browser.close()
    assert not errors,errors
