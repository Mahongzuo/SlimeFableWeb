"""Coast and warp light regression, headless local production snapshots only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import http.server,threading,functools,json,sys,re
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/coast-foam'
out.mkdir(exist_ok=True,parents=True)
stage=sys.argv[1]
site=root/'qa/shots/coast-foam'/stage
class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def translate_path(self,path):
        f=Path(super().translate_path(path))
        return str(f if f.is_file() else root/'public'/f.relative_to(site))
class Server(http.server.ThreadingHTTPServer):
    request_queue_size=128
with Server(('127.0.0.1',0),functools.partial(Local,directory=str(site))) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1152,'height':704})
    e=p.evaluate
    errors=[]
    def err(m):
        if len(errors)<6: errors.append(str(m)[:700]); print(errors[-1],flush=True)
    p.on('pageerror',err)
    p.on('console',lambda m:err(m.text) if m.type=='error' and '404' not in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'high',homeWeather:'clear',homeClockMinute:760}));""")
    p.goto('http://127.0.0.1:%d/index.html'%server.server_port,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__app.pipeline.time>1.3&&__game.state==='play'",timeout=210000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    if '--anchors' in sys.argv:
        e("""()=>{Object.assign(window,{app:__app,g:__game,s:__slime,c:__app.director,a:__game.atlas});
        window.light=(m)=>{c.mode='clear';c.setTime(m);c.update(c.weather.time+120);if(a.active)a.stage.climate.draw()};
        window.frames=async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)};
        window.check=(atlas)=>{
          let stats={main:0,beacon:0},models=atlas?a.models:g.anchors.models;
          for(let [key,model] of models){
            if(atlas&&!a.terrain.sites.includes(key))continue;
            const kind=atlas?key.p.kind:g.anchors.byId(key).kind;
            stats[kind]++;
            for(let [d,on,burst] of [[5,true,1],[225,true,0],[7,false,0]]){
              model.distance(d);model.update(12,on,true,burst);
              let surfaces=0;
              model.root.traverseVisible(o=>{
                let m=o.material;
                if(!m)return;
                if(m.uniforms?.night){
                  surfaces++;
                  if(m.uniforms.night.value!==1||m.uniforms.flare.value!==burst)throw Error('incorrect light '+kind)
                }else if(m.transparent&&m.opacity>.29)throw Error('strong additive '+m.opacity)
              });
              if(!surfaces)throw Error('missing detail or LOD');
            }
          }
          return stats;
        };
        light(1320);g.ui.setImmersive(true,false)}""")
        e("frames(8)")
        counts={'islands':e('check(false)')}
        print(counts,flush=True)
        samples=['japan','france','beijing','norway','new-york']
        cities=re.findall(r'world-slices/vol\d+/([\w-]+)',(root/'docs/world-atlas/regions.md').read_text(encoding='utf8'))
        assert len(cities)==40
        for loc in cities:
            e("v=>{if(!a.visitCity(v))throw Error(v)}",loc)
            p.wait_for_function("v=>a.active&&!a.loading&&a.region?.id.endsWith('/'+v)&&s.grounded",arg=loc,timeout=150000)
            e("light(1320);frames(3)")
            if loc in samples:
                e("frames(28)")
                p.screenshot(path=out/(stage+'-'+loc+'.png'))
            counts[loc]=e('check(true)')
            print(loc,counts[loc],flush=True)
            assert counts[loc]=={'main':1,'beacon':3}
            (out/(stage+'-anchors.json')).write_text(json.dumps(dict(counts=counts,errors=errors),indent=2),encoding='utf8')
        assert not errors
        b.close()
        server.shutdown()
        sys.exit()
    e("""()=>{Object.assign(window,{app:__app,g:__game,s:__slime,c:__app.director});
    app.renderer.setAnimationLoop(null);__homeCalib.setInstantExposure(true);
    app.pipeline.dynamicRes.enabled=false;g.ui.setImmersive(true,false);
    app.ctx.onUpdate(()=>{if(window.pose){app.camera.position.fromArray(pose[0]);app.camera.lookAt(...pose[1]);app.camera.updateMatrixWorld()}})
    window.ocean=app.ctx.scene.getObjectByName('infinite-fft-ocean')
    window.shot=([pos,target,m,t,mode])=>{window.pose=[pos,target];c.mode=mode;c.setTime(m);c.update(c.weather.time+100)
      for(let i=0;i<6;i++){app.pipeline.time=t-(6-i)/60;app.step(1/60)}
      return {pos:app.camera.position.toArray(),sky:c.sky.daylight,night:g.anchors.models.get('home/gate').root.children[0].children[0].children[0]?.material?.uniforms?.night?.value,time:ocean.material.uniforms.uTime.value,wind:ocean.material.uniforms.uWindScale.value,storm:ocean.material.uniforms.uStorminess.value,foam:ocean.material.uniforms.uFoamStrength.value}
    }}""")
    if '--conditions' in sys.argv:
        data={}
        for name,m,weather in [('dawn',430,'clear'),('fog',1010,'mist'),('rain',995,'rain'),('snow',1010,'snow')]:
            data[name]=e("a=>shot(a)",[[32,3.4,4],[18.532,3.25,1.935],m,14,weather])
            p.screenshot(path=out/(stage+'-anchor-'+name+'.png'))
        e("""()=>{const site=g.anchors.byId('home/park'),model=g.anchors.models.get(site.id);
          window.beacon=(on,burst)=>{
            window.beaconState={on,burst};
            const p=[site.x+4.2*Math.cos(site.approach),site.y+1.6,site.z+4.2*Math.sin(site.approach)];
            for(let i=0;i<80;i++)model.update(14,on,true,0);
            const env=shot([p,[site.x,site.y+1.52,site.z],1036,14,'clear']);
            const [detail,far,halo,dust,ring]=model.root.children;
            return {...env,opacity:halo.material.opacity,ring:ring.material.opacity,power:far.children[0].material.uniforms.power.value}
          };
          const step=model.update.bind(model);
          model.update=(t,on,near,burst)=>step(t,window.beaconState?.on??on,true,window.beaconState?.burst??burst);
        }""")
        for name,on,burst in [('dim',False,0),('flash',True,1),('lit',True,0)]:
            data[name]=e("v=>beacon(...v)",[on,burst])
            p.screenshot(path=out/(stage+'-beacon-'+name+'.png'))
        (out/(stage+'-conditions.json')).write_text(json.dumps(dict(data=data,errors=errors),indent=2),encoding='utf8')
        assert not errors
        b.close()
        server.shutdown()
        sys.exit()
    rows={}
    for name,pos,target,m,t,mode in [
        *[('bay'+str(i),[59,15,35],[33,0,13],760,12+i*.84,'clear') for i in range(5)],
        ('water',[42,4,14],[31.5,0,6],760,13.4,'clear'),
        ('storm',[59,15,35],[33,0,13],760,13.4,'rain'),
        *[(name,[41,3,5],[18.532,3.25,1.935],m,14,'clear') for name,m in [('day',760),('sunset',1008),('dusk',1036),('night',1320)]],
        ('close',[26,3.6,2.9],[18.532,3.2,1.935],1036,14,'clear')]:
        rows[name]=e("a=>shot(a)",[pos,target,m,t,mode])
        assert e("!app.renderer.getContext().isContextLost()")
        p.screenshot(path=out/(stage+'-'+name+'.png'))
        print(name,rows[name],flush=True)
    (out/(stage+'.json')).write_text(json.dumps(dict(build=next((site/'assets').glob('home-*.js')).name,errors=errors,rows=rows),indent=2),encoding='utf8')
    b.close()
    server.shutdown()
    assert not errors

