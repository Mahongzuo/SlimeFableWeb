"""Build to qa/shots/atlas-vegetation/before or after, then run before|after zoom|all|mobile|perf|zh|en|interact [slugs]."""
import sys, pathlib, re, base64, subprocess, json, statistics, os
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[1]
version, mode = sys.argv[1:3]
out = root/'qa/evidence/atlas-vegetation'/version
out.mkdir(exist_ok=True, parents=True)
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
ThreadingHTTPServer.request_queue_size=256
folder=root/'qa/shots/atlas-vegetation'/os.environ.get('ATLAS_BUILD',version)
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(folder)))
Thread(target=http.serve_forever,daemon=True).start()
base = 'http://127.0.0.1:'+str(http.server_port)+'/'
regions = re.findall(r'world-slices/vol\d+/([\w-]+)',(root/'docs/world-atlas/regions.md').read_text('utf8'))
samples = ['beijing','japan','france','norway','new-york']
cities = sys.argv[3:] or (regions if mode=='all' else samples if mode=='interact' else ['beijing'])
mobile = mode=='mobile'
setup = """()=>{
  const st=a.stage, ps=a.local.plants,t=a.terrain, T=st.T, sector=st.world.wedges[a.region.i].group;
  const grass=[];
  st.scene.traverse(m=>{if(m.material?.uniforms?.uCamDisc)grass.push(m)});
  const beijing=a.region.id.endsWith('/beijing');
  let score=-Infinity, point,peak=0;
  for(let x=560;x<(a.region.n===5?3200:2090);x+=6)for(let z=-Math.floor(x*.39);z<x*.39;z+=6){
    const h=ps.soilCover(x,z);peak=Math.max(peak,h);
    if(!h)continue;
    let w=0;
    for(let i=-6;i<=6;i+=3)for(let j=-6;j<=6;j+=3)w+=ps.soilCover(x+i,z+j);
    w-=.009*Math.hypot(x-(beijing?900:a.region.n===5?2160:1390),z-(beijing?125:0));
    if(w<=score)continue;
    const y=t.height(x,z);
    if((t.water(x,z)??-999)>y||t.top(x,z,y,6)>y+.24||t.trees(x,z,1).length)continue;
    score=w;point=[x,y,z];
  }
  point??=[...s.position];
  const [x,y,z]=point;
  Object.assign(window,{st,ps,t,grass,point,oldFrame:a.ctx.atlasFrame,
    weather:(mode,hour)=>{c.mode=mode;c.setTime(hour);c.update(c.weather.time+600);st.climate.draw()},
    pose:(d,tilt=.32,angle=0,target=point)=>{
      const v=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(sector.quaternion).add(sector.position);
      const [i,j,k]=target;
      st.camera.position.copy(v(i+d*Math.sin(angle),j+d*tilt,k+d*Math.cos(angle)));
      st.camera.lookAt(v(i,j+.13,k));st.camera.fov=45;st.drawFrame(8);
    },
    capture:()=>st.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1],
    freeze:()=>{a.ctx.atlasFrame=()=>true;st.spectate=true},
    thaw:()=>{a.ctx.atlasFrame=oldFrame;st.spectate=false},
  });
  return {point,peak,grass:grass.map(m=>m.material.uniforms.uRange.value.toArray()),size:[st.renderer.domElement.width,st.renderer.domElement.height]};
}"""
# Render just the actual blades and cutouts on black. Keep the view angle fixed.
# Project a central 4 x 3 metre horizontal patch and count covered samples inside it.
coverage="""distances=>{
 const {T,renderer:r,camera:cam}=st, scene=new T.Scene(),w=1152,h=648,buf=new Uint8Array(w*h*4);
 const rt=new T.WebGLRenderTarget(w,h), old=r.getClearColor(new T.Color()), sector=st.world.wedges[a.region.i].group;
 for(const m of grass){
   const mat=new T.ShaderMaterial({uniforms:m.material.uniforms,side:T.DoubleSide,
     vertexShader:m.material.vertexShader,fragmentShader:m.material.fragmentShader.replace(/gl_FragColor = vec4\\(applyFog\\(col, vW\\), 1.0\\);/,'gl_FragColor=vec4(1.);')});
   if(!mat.fragmentShader.includes('gl_FragColor=vec4(1.);'))throw Error('coverage instrumentation');
   const q=new T.Mesh(m.geometry,mat);q.frustumCulled=false;scene.add(q);
 }
 const rows=[];
 for(const d of distances){
   pose(d,.37);
   grass.forEach((m,i)=>scene.children[i].visible=m.visible);
   r.setRenderTarget(rt);r.setClearColor(0);r.clear();r.render(scene,cam);r.readRenderTargetPixels(rt,0,0,w,h,buf);
   r.setRenderTarget(null);r.setClearColor(old);
   const [x,y,z]=point;
   const proj=(dx,dz)=>new T.Vector3(x+dx,y,z+dz).applyQuaternion(sector.quaternion).add(sector.position).project(cam);
   const left=proj(-2,0),top=proj(0,-1.5),bottom=proj(0,1.5);
   let count=0,total=0;
   for(let j=Math.ceil((bottom.y+1)*h*.5);j<(top.y+1)*h*.5;j++)
     for(let i=Math.ceil((left.x+1)*w*.5);i<(1-left.x)*w*.5;i++){total++;if(buf[4*(j*w+i)])count++}
   rows.push([d,count,total,+(count/total).toFixed(4)]);
 }
 rt.dispose();scene.children.forEach(q=>q.material.dispose());return rows;
}"""
def shot(name, expr='capture()'):
    (out/(name+'.jpg')).write_bytes(base64.b64decode(e(expr)))
def zoom():
    e("freeze();weather('clear',765);pose(8);pose(8)")
    for d in [5,16,25,32,45,72]:
        shot(('mobile-' if mobile else 'view-')+str(d),f"pose({d});capture()")
    for name,minute in [('clear',1320),('rain',770),('snow',780)]:
        shot(('mobile-' if mobile else '')+name,f"weather('{name}',{minute});pose(8,.18);pose(8,.18);capture()")
    e("weather('clear',765)")
    distances=[6,10,12,14,16,18,20,21,22,23,24,25,26,27,28,29,30,31,32,33,35,38,40,45,50,55,60,65,70,75,80,90,110]
    row['coverage']=e(coverage,distances)
    print(row['coverage'],flush=True)
    if mobile:return
    with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','24','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','17',str(out/'zoom.mp4')],stdin=subprocess.PIPE) as ff:
        for i in range(120):
            ff.stdin.write(base64.b64decode(e("d=>{pose(d);return capture()}",5+63*i/119)))
        ff.stdin.close()
        assert ff.wait()==0
def perf(page):
    return page.evaluate("""()=>{
        const gl=st.renderer.getContext(),buf=new Uint8Array(4),values=[];
        const actor={mode:'play',position:point.slice(),velocity:[0,0,0],grounded:true,element:1,swimming:false,spread:0};
        for(let i=-20;i<100;i++){
          const start=performance.now();
          actor.position[0]=point[0]+Math.sin(i*.045)*2;
          a.local.vegetation?.update(1/60,actor);
          pose(12,.36,.12*Math.sin(i*.04));
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
          if(i>=0)values.push(performance.now()-start)
        }
        return values
    }""")
def paired():
    original=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(root/'qa/shots/atlas-vegetation/before')))
    Thread(target=original.serve_forever,daemon=True).start()
    e("freeze();weather('clear',765);pose(11);pose(11)")
    other=browser.new_page(**opts)
    other.set_default_timeout(200000)
    other.add_init_script(init_script)
    other.on('pageerror',lambda err:error(str(err)))
    other.goto('http://127.0.0.1:'+str(original.server_port)+'/?city=beijing',wait_until='domcontentloaded')
    other.wait_for_function('window.__game?.atlas?.active&&__game.atlas.local&&!__game.atlas.loading')
    other.evaluate("Object.assign(window,{a:__game.atlas,g:__game,s:__slime,c:__app.director});void 0")
    before=other.evaluate(setup)
    assert before['size']==row['size'] and before['point']==row['point']
    other.evaluate("freeze();weather('clear',765);pose(11);pose(11)")
    before['build']=other.evaluate("document.querySelector('script[src*=home-]').src")
    row['rounds']=[];before['rounds']=[]
    for key in 'ABBA'*3:
        page,record=(other,before) if key=='A' else (p,row)
        batch=perf(page)
        record['rounds'].append(batch)
        print(key,round(statistics.mean(batch),3),sorted(batch)[94],flush=True)
    for record in [before,row]:
        timings=sum(record['rounds'],[])
        record.update(mean=statistics.mean(timings),p95=sorted(timings)[569])
        print(record['build'],record['mean'],record['p95'],flush=True)
    (out.parent/'before'/'perf-beijing.json').write_text(json.dumps(before,indent=2),'utf8')
    other.close()
def interact():
    e("""()=>{
      weather('clear',765);
      a.move([point[0],point[1]+.08,point[2]]);
      window.v=a.local.vegetation;
    }""")
    p.wait_for_timeout(950)
    row['live']=e("({ground:s.grounded,pos:s.position,foot:v.motion.foot.toArray(),mode:s.mode,spread:s.spread,cover:ps.soilCover(...[s.position[0],s.position[2]])})")
    print(row['live'],flush=True)
    row['checks']=e("""()=>{
      a.ctx.atlasFrame=()=>true;
      const [x,y,z]=point,env=s.magic.environment;
      const body={mode:'play',position:[x,y,z],velocity:[0,0,0],grounded:true,element:1,swimming:false,spread:0};
      const field=(dx=0,dz=0)=>{
        const win=st.G.uTouchWindow.value;
        const k=4*(Math.floor((x+dx-win.x)*5)+256*Math.floor((z+dz-win.y)*5));
        return Array.from(v.pixels.slice(k,k+4));
      };
      const clear=()=>{v.update(2.2);v.update(.02)};
      const result={contacts:[],strikes:[],spells:[]};
      clear();
      const pt=new st.T.Vector3(x,y,z);
      for(let id=0;id<6;id++){
        body.element=id;
        v.update(.016,body);
        result.contacts.push(field());
        a.local.strike({origin:point,element:id,forward:[0,0,1],range:0,radius:1.8,shape:'Sphere',exec:'AoE',contact:true});
        v.update(.03,body);result.strikes.push(field());clear();
      }
      result.initial=env.inspect(x,z);
      for(let id of [3,4,5,2,0,1]){
        const kind=['frost','growth','fire','volt','pull','smash'][id];
        env.apply(kind,pt,1.65,1);
        for(let k=0;k<13;k++)env.update(.05);
        v.update(.016,body);
        result.spells.push([id,field(),env.inspect(x,z)]);
        clear();
      }
      env.rewind(.71);result.rewind=env.inspect(x,z);
      env.apply('growth',pt,2.5,2);env.update(.1);clear();
      body.element=1;v.update(.016,body);result.normal=v.motion.foot.w;
      body.spread=1;v.update(.016,body);result.wide=v.motion.foot.w;
      let dir=0,delta=Infinity;
      for(let j=0;j<16;j++){
        const d=Math.abs(y-t.height(x+1.45*Math.cos(j*Math.PI/8),z+1.45*Math.sin(j*Math.PI/8)));
        if(d<delta){delta=d;dir=j*Math.PI/8}
      }
      body.position[0]+=1.45*Math.cos(dir);body.position[2]+=1.45*Math.sin(dir);
      body.position[1]=t.height(body.position[0],body.position[2]);v.update(.06,body);
      result.path=field()[3];body.grounded=false;body.velocity[1]=6;v.update(1,body);
      result.air=v.motion.foot.w;result.mid=field()[3];
      body.velocity[1]=-8;v.update(1.05,body);result.recovered=field()[3];
      body.grounded=true;v.update(.016,body);result.landing=v.pulses.length;
      clear();return result;
    }""")
    r=row['checks']
    print('states',[(i,q[2],round(t['fire'],2),round(t['frost'],2),round(t['ash'],2)) for i,q,t in r['spells']],flush=True)
    assert all(q[2]==i and q[3]>0 for i,q in enumerate(r['contacts']))
    assert all(q[2]==i+8 for i,q in enumerate(r['strikes']))
    assert all(q[2]==i+8 for i,q,t in r['spells'])
    print('trail',[(k,r[k]) for k in ['normal','wide','air','landing','path','mid','recovered']],flush=True)
    assert r['wide']>r['normal']>0 and r['air']==0 and r['landing'] and r['path']>r['mid']>r['recovered']==0
    assert r['spells'][3][2]['fire']>0 and r['spells'][4][2]['frost']>.5 and r['spells'][5][2]['ash']==0 and r['rewind']['frost']>.5
    if city=='beijing':
        e("""()=>{
          const [x,y,z]=point;
          window.review=(id,act)=>{
            const actor={position:[x,y,z],element:id,mode:'play',velocity:[0,0,0],grounded:true,spread:.8,swimming:false};
            v.update(2.5);v.update(.02);
            for(let j=0;j<=26;j++){actor.position[0]=x-2.6+j*.13;v.update(.02,actor)}
            if(act){const env=s.magic.environment,pt=new st.T.Vector3(x,y,z);
              env.apply(['frost','growth','fire','volt','pull','smash'][id],pt,2.8,1);
              env.update(.44);v.update(.17,actor);v.update(.02,actor)}
            st.spectate=true;pose(3.6,.64);return capture()
          }
        }""")
        for act in [0,1]:
            for i in [3,4,5,2,0,1]:shot('plant-%s-%s'%(i,act),f'review({i},{act})')
    e("thaw()")
def walk():
    e("""()=>{
        weather('clear',770);
        const [x,y,z]=point;
        g.ui.setImmersive(true,false);
        a.move([x,y+.08,z+2]);
        s.yaw=0;s.setElement(1,true);
        const camera=s.camera.bind(s);
        s.camera=dt=>{
          camera(dt);
          const cam=a.ctx.camera;
          cam.position.set(x+2.85,y+2.7,z+4.2);
          cam.lookAt(x,y+.08,z+.55);cam.updateMatrixWorld(true);
        };
        window.v=a.local.vegetation;
        window.react=[];
        for(const key of ['spell','strike','hit']){
          const fn=v[key].bind(v);
          v[key]=(...args)=>{if(react.length<250)react.push([key,key==='spell'?args[0]:key==='strike'?args[0].element:args[4]]);return fn(...args)};
        }
    }""")
    p.wait_for_function('s.grounded&&v.motion.foot.w>0')
    e("a.ctx.atlasFrame=()=>true")
    row['walk']=[]
    with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','24','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','17',str(out/'walk.mp4')],stdin=subprocess.PIPE) as ff:
        for j in range(120):
            if j==6:p.keyboard.down('w')
            if j==14:p.keyboard.down('c')
            if j==32:p.keyboard.up('c')
            if j==34:p.keyboard.up('w')
            if j==40:p.keyboard.press('Space')
            data=e("""()=>{a.tick(1/24);return [capture(),[...s.position,s.grounded,s.spread,v.motion.foot.w,v.trail.length,v.pulses.length]]}""")
            frame=base64.b64decode(data[0]);ff.stdin.write(frame)
            if j in (5,27,39,49,64,114):(out/('walk-%03d.jpg'%j)).write_bytes(frame)
            row['walk'].append(data[1])
        ff.stdin.close()
        assert ff.wait()==0
    print(row['walk'][::10],flush=True)
    row['actions']=e("""()=>{
        const actions=[];
        for(const id of [1,2,0,3,4,5]){
          s.cancelMagicInput();s.skills.reset();s.combat.reset();s.setElement(id,true);
          react.length=0;
          s.magic.channel(id,'start',.016);
          for(let j=0;j<18;j++)s.magic.channel(id,'hold',.025);
          s.magic.channel(id,'release',.016);
          actions.push([id,'hold',Array.from(new Set(react.map(r=>r.join('/'))))]);
        }
        for(const [id,slot] of [[5,'basic'],[1,'E'],[2,'R'],[3,'Q']]){
          s.cancelMagicInput();s.skills.reset();s.combat.reset();s.setElement(id,true);react.length=0;
          if(slot==='basic')s.attack();else if(!s.castSkill(slot))throw Error('cast rejected '+slot);
          for(let i=0;i<60;i++)a.tick(.033);
          actions.push([id,slot,Array.from(new Set(react.map(r=>r.join('/'))))]);
        }
        return actions;
    }""")
    print(row['actions'],flush=True)
def help_check():
    p.set_default_timeout(12000)
    row['help']=[]
    for w,h in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#game-ui .hud-buttons [data-act=guide]').click()
        assert e('a.book.dialog.open&&a.book.help')
        key='springs back' if mode=='en' or mobile else '两秒回弹'
        p.locator('dialog.wa-book main p').filter(has_text=key).first.scroll_into_view_if_needed()
        p.screenshot(path=out/('help-'+mode+str(w)+'.jpg'))
        p.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
        assert e("a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2")
        p.locator('dialog.wa-book .wa-go').click()
        p.keyboard.press('F1')
        assert e('a.book.dialog.open&&a.book.help')
        p.keyboard.press('F1')
        assert e('!a.book.dialog.open&&a.active')
        row['help'].append(w)
    p.set_default_timeout(180000)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    opts=dict(viewport=dict(width=1152,height=648))
    if mobile:opts.update(is_mobile=True,has_touch=True,user_agent=pw.devices['Pixel 5']['user_agent'])
    p=browser.new_page(**opts)
    p.set_default_timeout(180000)
    errors=[]
    def error(msg):
        if len(errors)<8:
            errors.append(str(msg)[:2700])
            print(errors[-1],flush=True)
    p.on('pageerror',lambda er:error(er.stack or er))
    p.on('console',lambda m:error(m.text+' '+m.location.get('url','')[:128]) if m.type=='error' and 'favicon' not in m.location.get('url','') else None)
    p.on('requestfailed',lambda req:print(req.url[:150],req.failure,flush=True))
    init_script="""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:765,
        journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}}}));"""
    p.add_init_script(init_script)
    if mode=='en' or mobile:p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
    p.goto(base+'?city='+cities[0],wait_until='domcontentloaded')
    p.wait_for_function('window.__game?.atlas?.active && __game.atlas.local && !__game.atlas.loading')
    e=p.evaluate
    e("Object.assign(window,{a:__game.atlas,g:__game,s:__slime,c:__app.director});void 0")
    build=e("document.querySelector('script[src*=home-]').src")
    print(build,flush=True)
    for n,city in enumerate(cities):
        if n:e('id=>{thaw();if(!a.visitCity(id))throw Error(id)}',city)
        p.wait_for_function("id=>!a.loading&&a.local&&a.region.id.endsWith('/'+id)",arg=city)
        p.wait_for_timeout(300)
        row=e(setup)
        print(city,row,flush=True)
        row.update(build=build,errors=errors)
        if mode in ['zoom','mobile']:
            zoom()
            if mobile:
                e('thaw()')
                assert len(row['grass'])==2
                help_check()
        if mode=='perf':
            paired()
            e("a.local.vegetation.update(2.2);a.local.vegetation.update(.03)")
            row['coverage']=e(coverage,[6,16,22,25,29,32,45,55,75,90])
            shot('verified-32','pose(32);capture()')
        if mode=='walk':walk()
        if mode in ['zh','en']:help_check()
        if mode=='interact':interact()
        if mode=='suite':
            if city=='beijing':
                zoom()
                (out/'zoom-beijing.json').write_text(json.dumps(row,indent=2),'utf8')
                e('thaw()')
                help_check()
                p.set_viewport_size(dict(width=1152,height=648))
            interact()
        if mode=='all':
            shot(city,"freeze();pose(19,.67);pose(19,.67);capture()")
        (out/(mode+'-'+city+'.json')).write_text(json.dumps(row,ensure_ascii=False,indent=2),'utf8')
        assert not errors
    browser.close()
