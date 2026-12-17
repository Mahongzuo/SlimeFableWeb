"""Compare the same island scenery inside and outside the deformable snow radius.

Capture --before on the old build. Run without flags, with --overview, and
with --snow on the new build. Use --compare to check the saved pairs.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys

phase = "before" if "--before" in sys.argv else "fall" if "--snow" in sys.argv else "after"
out = Path("qa/evidence/island-snow-distance") / phase
out.mkdir(parents=True,exist_ok=True)
ids = ["crystal-palace","cliff-house","cangque","atlantis","four-harbors","sea"]
targets = [x for x in ids if x in sys.argv] or ids
if '--compare' in sys.argv:
    from PIL import Image, ImageChops, ImageStat
    crop=(400,260,720,410)
    samples={}
    for name in ids[:5]+['crystal-palace-lawn','cliff-house-lawn','sea-0','sea-1','sea-2']:
        row={}
        for version in ['before','after','fall']:
            folder=out.parent/version
            loc='sea' if name.startswith('sea-') else name.removesuffix('-lawn')
            info=json.loads((folder/(loc+'.json')).read_text())
            near,far=(info[name+'-'+p] for p in ['near','far'])
            assert near['eye']==far['eye'] and near['depth']>0 and far['depth']==0, name
            assert abs(near['cover']-far['cover'])<.001
            def patch(suffix):
                with Image.open(folder/(name+'-'+suffix+'.jpg')) as im:
                    return im.convert('RGB').crop(crop)
            delta=ImageChops.difference(patch('near'),patch('far'))
            row[version]=round(sum(ImageStat.Stat(delta).mean)/3,2)
            row[version+'Build']=info['build'].split('/')[-1]
        samples[name]=row
        print(name,row['before'],row['after'],row['fall'])
    assert len({s[v+'Build'] for s in samples.values() for v in ['after','fall']})==1
    metric='Mean absolute RGB difference (0-255) between player positions, including foliage, shadows and animation.'
    (out.parent/'compare.json').write_text(json.dumps(dict(crop=crop,metric=metric,samples=samples),indent=2))
    print('mean',*[round(sum(r[v] for r in samples.values())/len(samples),2) for v in ['before','after','fall']])
    sys.exit(0)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport=dict(width=1120,height=630))
    page.set_default_timeout(120000)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',
      journey:{marks:['free-start','first/hint/meet']},homeClockMinute:760,
      life:{home:{ranch:{starter:'later'}},sailing:{waters:385,flag:4205,reserve:0,run:null}}}))""")
    errors=[]
    def issue(message):
        errors.append(str(message)[:1700])
        print(errors[-1],flush=True)
    page.on('pageerror',issue)
    page.on('console',lambda m:issue(m.text) if m.type=='error' and 'shader' in m.text.lower() else None)
    page.clock.set_fixed_time("2026-12-17T12:00:00+08:00")
    page.goto('http://127.0.0.1:5180/',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    e=page.evaluate
    build=e("document.querySelector('script[src*=home-]').src")
    print(build,flush=True)
    if '--overview' in sys.argv:
        targets=[]
        for w,h in [(844,390),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            if w>h:
                page.keyboard.press("F1")
            else:
                page.locator('[data-act=guide]:visible').first.click(timeout=8000)
            page.wait_for_function("__game.state==='guide'",timeout=8000)
            page.locator('.g-scroll').evaluate("v=>v.scrollTop=v.scrollHeight")
            if w>h:
                page.locator('.g-close').click()
            else:
                page.keyboard.press("F1")
            page.wait_for_function("__game.state==='play'",timeout=8000)
        page.set_viewport_size(dict(width=1120,height=630))
    e("""()=>{
      Object.assign(window,{app:__app,g:__game,s:__slime,o:__ocean,c:__app.director,amount:.27});
      __homeCalib.setInstantExposure(true);g.ui.setImmersive(true,false);
      c.mode='clear';c.setTime(775);c.update(c.weather.time+500);
      const update=c.update.bind(c);
      c.update=(...args)=>{update(...args);if(amount!==null)c.weather.cover=amount};
      window.snowFrames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      app.ctx.onUpdate(()=>{if(window.eye){app.camera.position.fromArray(eye);app.camera.lookAt(...snowAim);app.camera.updateMatrixWorld()}});
      window.moveToSnow=async pos=>{
        const [x,y,z]=pos;
        o.syncSea(x,z);const base=s.world.support(x,z,y+8,true,true)??y;
        s.teleport([x,Math.max(y,base)+.13,z]);await snowFrames(6);
        for(let i=0;i<60;i++)g.updateSnow(.025);
        await snowFrames(7);
      };
    }""")
    page.add_style_tag(content="#toast{visibility:hidden!important}")
    def snap(name,info):
        e('snowFrames(4)')
        page.screenshot(path=out/(name+'.jpg'),quality=92)
        row=e("""()=>({region:g.snow.region,player:s.position,tiles:g.snow.field.tiles.size,cover:c.weather.cover,
            eye,snowAim,loaded:!app.renderer.getContext().isContextLost(),
            depth:g.snow.depth(snowAim[0],snowAim[2],snowAim[1])})""")
        info[name]=row
        print(name,row['region'],row['player'],row['depth'],flush=True)
        assert row['loaded'] and row['region']==loc and row['tiles']>0
    def pair(name,pos,forward,info,extra=False):
        x,y,z=pos
        dx,dz=forward
        far=[x+dx*23,y,z+dz*23]
        if name=='atlantis': far=[x+18,y,z-18]
        if name.endswith('-lawn'): far=[x+24,y,z]
        e("""async ([p,dir])=>{
          const [x,y,z]=p,[u,v]=dir;
          window.snowAim=p;window.eye=[x-22*u+8*v,y+16,z-22*v-8*u];
          if(amount!==null)amount=.27;
          await moveToSnow(p);
        }""",[pos,forward])
        snap(name+'-near',info)
        e("p=>moveToSnow(p)",far)
        snap(name+'-far',info)
        assert info[name+'-near']['depth']>0 and info[name+'-far']['depth']==0
        if phase=='fall':
            e("""async ([p,dir])=>{
              const [x,y,z]=p,[u,v]=dir;
              window.eye=[x-7*u+2*v,y+3.4,z-7*v-2*u];await moveToSnow(p);
            }""",[pos,[1,.25] if name=='crystal-palace-lawn' else forward])
            snap(name+'-walk',info)
            assert e("c.weather.snow>.99 && c.weather.cover>.99")
        elif extra:
            e("async p=>{amount=1;await moveToSnow(p)}",pos)
            snap(name+'-deep',info)
            e("async()=>{amount=.07;await snowFrames(5)}")
            snap(name+'-thin',info)
    if '--overview' in sys.argv:
        info=dict(build=build,help=True)
        for loc in ids[2:5]:
            state=e("""async id=>{
              const site=id==='cangque'?o.islands.cangque:o.islands.outer.find(i=>i.map.id===id);
              const {mesh,coverage}=site.skyline,{x,z}=mesh.position;
              const r=Math.hypot(x,z);
              window.snowAim=[x,65,z];window.eye=[x-1050*x/r,395,z-1050*z/r];
              amount=0;await snowFrames(12);
              return {eye,snowAim,visible:mesh.visible,detail:coverage.value};
            }""",loc)
            assert state['visible'] and state['detail']==0
            info[loc]=state
            for suffix,level in [('clear',0),('snow',1)]:
                e("async v=>{amount=v;await snowFrames(10)}",level)
                page.screenshot(path=out/(loc+'-sky-'+suffix+'.jpg'),quality=92)
            print(loc,state,flush=True)
        loc='sea'
        e("""async ()=>{
          const x=4112,z=4016;o.syncSea(x,z);
          const y=s.world.support(x,z,Infinity,true,true);
          window.snowAim=[x,y,z];window.eye=[x-6,y+1.4,z+3];
          amount=.27;await moveToSnow(snowAim);
        }""")
        for q in ['low','medium','high','ultra']:
            e("async q=>{g.graphics.set(q);await snowFrames(12)}",q)
            snap('sand-'+q,info)
        (out/'overview.json').write_text(json.dumps(info,indent=2))
    for loc in targets:
        info=dict(build=build)
        e("""fall=>{
          c.mode=fall?'snow':'clear';amount=fall?null:.27;c.update(c.weather.time+500);
        }""",phase=='fall')
        if loc!='sea':
            e("v=>{window.eye=null;o.enterGate(true,o.islands.outer.find(i=>i.map.id===v)?.map)}",loc)
            page.wait_for_function("!s.inputLock")
            if loc in ['crystal-palace','cliff-house']:
                page.wait_for_function("v=>o.islands.outer.find(i=>i.map.id===v).build?.root.userData[v==='cliff-house'?'headlandReady':'palaceReady']",arg=loc)
            e("snowFrames(18)")
            x,y,z=e("s.position")
            dx,dz={'atlantis':(.7071,.7071),'four-harbors':(-1,0)}.get(loc,(0,-1))
            point=[x+4,y,z-2] if loc=='atlantis' else [x+dx*6,y,z+dz*6]
            pair(loc,point,[dx,dz],info,loc not in ids[:2])
            if loc in ids[:2]:
                pos=[863,2.02,-277] if loc==ids[0] else [-742,2.02,980]
                pair(loc+'-lawn',pos,[0,-1],info,True)
        else:
            for kind in range(3):
                pos=e("""k=>{
                  window.eye=null;
                  for(let n=0;n<7;n++){
                    let a=3400+n*1100;o.syncSea(a,a);
                    const i=o.islands.shores.find(t=>t.kind===k&&t.x>2700&&t.z>2700);
                    if(!i)continue;
                    const x=i.x+(k===2?i.r*.64:0);
                    o.syncSea(x,i.z);const h=s.world.support(x,i.z,Infinity,true,true);if(h==null||h<-.3)continue;
                    s.teleport([x,h+.12,i.z]);return [x,h,i.z];
                  }
                  throw Error('Missing procedural island '+k);
                }""",kind)
                pair('sea-'+str(kind),pos,[0,-1],info,kind==0)
        e("async()=>{amount=0;c.mode='clear';c.update(c.weather.time+500);await snowFrames(6)}")
        assert e("!g.snow.surface && !s.world.definition.snow")
        e("()=>{window.eye=null;o.enterGate(false)}")
        page.wait_for_function("!s.inputLock && Math.hypot(s.position[0],s.position[2])<100")
        (out/(loc+'.json')).write_text(json.dumps(info,indent=2))
    browser.close()
    assert not errors, errors
