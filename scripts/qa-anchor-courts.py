"""Survey a dist snapshot in qa/shots/anchor-courts/<tag>. Pass before, final
or pins followed by optional region names. Use survey to validate and index.
Add --detail to update the selected front, low and distant views in high quality.
Use --lighting for fixed-pose daylight and night checks, including home.
Use --winter shanghai for the December building-shadow comparison."""
import http.server, threading, functools, json, sys, re
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
tag=sys.argv[1]
winter='--winter' in sys.argv
if winter: sys.argv.remove('--winter')
lighting='--lighting' in sys.argv or winter
detail='--detail' in sys.argv or lighting
if '--detail' in sys.argv: sys.argv.remove('--detail')
if '--lighting' in sys.argv: sys.argv.remove('--lighting')
site=root/'qa/shots/anchor-courts'/tag
out=root/'qa/evidence/anchor-courts'/('after' if tag in ('final','pins') else tag)
if lighting: out=root/'qa/evidence/anchor-courts/lighting'/tag
class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def translate_path(self,path):
        f=Path(super().translate_path(path))
        return str(f if f.is_file() else root/'public'/f.relative_to(site))
class Server(http.server.ThreadingHTTPServer):
    request_queue_size=128
cities=re.findall(r'world-slices/vol\d+/([\w-]+)',(root/'docs/world-atlas/regions.md').read_text(encoding='utf8'))
def survey():
    import math
    from collections import Counter
    base=root/'qa/evidence/anchor-courts'
    def read(stage,key):
        return json.loads((base/stage/(key+'.json')).read_text(encoding='utf8'))
    islands={'home':'凝露港','cangque':'沧阙岛','atlantis':'亚特兰蒂斯','four-harbors':'四津岛',
             'cliff-house':'悬崖城堡岛','crystal-palace':'水晶宫岛'}
    data={}
    def record(key,group,name,old,row,site):
        now=[row['x'],row['z']]
        distance=math.dist(old,now)
        data[key]=dict(group=group,title=name,main=site['kind']=='main',
            old=[round(x,2) for x in old],now=[round(x,2) for x in now],distance=round(distance,2))
        for stage in ('before','after'):
            assert (base/stage/(key+'.jpg')).is_file(),key
    for key,old in read('before','islands').items():
        k=key.replace('/','-')
        row=read('after',k)
        s=row['site']
        assert row['ground'] and row['lit'] and not row['swim'] and not row['sub'],key
        assert math.dist(row['at'][::2],s['land'][::2])<1 and abs(row['floor']-row['at'][1])<.35,key
        record(k,'六岛',islands[s['island']]+' · '+s['zh'],old,s,s)
    assert len(data)==22
    exits=Counter()
    for n,city in enumerate(cities):
        for i,(old,r) in enumerate(zip(read('before',city),read('after',city),strict=True)):
            k=city+str(i)
            p=r['p']
            assert r['valid'] and r['lit'] and r['exits'] and abs(r['land'][1]-r['floor'])<.35,k
            assert r['water'] is None or r['floor']>r['water'],k
            assert (old['p']['key'],old['p']['kind'])==(p['key'],p['kind']),k
            assert math.dist([p['x'],p['z']],[r['x'],r['z']])<.01,k
            exits[len(r['exits'])]+=1
            title=read('after',city)[1]['p']['zh'].split(' · ')[0]+' · '+p['zh'] if not i else p['zh']
            record(k,'卷'+str(n//8+1),title,[old['x'],old['z']],r,p)
    assert len(data)==182
    counts=Counter((d['group'],d['main'],d['distance']>.05) for d in data.values())
    print(counts,exits)
    print('moved',sum(d['distance']>.05 for d in data.values()))
    (base/'survey.js').write_text('const survey = '+json.dumps(data,ensure_ascii=False,indent=1)+';\n',encoding='utf8')
if tag=='survey':
    survey()
    sys.exit()
out.mkdir(exist_ok=True,parents=True)
def sheet(keys,path,w=224,h=161):
    pic=Image.new('RGB',(w*4,((len(keys)+3)//4)*(h+16)))
    dr=ImageDraw.Draw(pic)
    for n,key in enumerate(keys):
        f=out/(key+'.jpg')
        if not f.exists():continue
        x,y=n%4*w,n//4*(h+16)
        pic.paste(Image.open(f).resize((w,h)),(x,y))
        dr.text((x+1,y+h),key)
    pic.save(out/(path+'.jpg'),quality=90)
with Server(('127.0.0.1',0),functools.partial(Local,directory=str(site))) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    scale=2 if detail else 1
    p=b.new_page(viewport={'width':672*scale,'height':480*scale},has_touch=True)
    e=p.evaluate
    errors=[]
    def err(m):
        if len(errors)<10: errors.append(str(m)[:700]); print(errors[-1],flush=True)
    p.on('pageerror',err)
    p.on('console',lambda m:err(m.text) if m.type=='error' and '404' not in m.text else None)
    init="""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:760}));"""
    p.add_init_script(init.replace('medium','high') if detail else init)
    p.goto('http://127.0.0.1:%d/index.html'%server.server_port,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__app.pipeline.time>1.3&&__game.state==='play'",timeout=210000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    e("""()=>{Object.assign(window,{app:__app,g:__game,s:__slime,a:__game.atlas,o:__game.oceanAdventure});
    g.ui.setImmersive(true,false);window.realFrame=a.ctx.atlasFrame;
    app.ctx.onUpdate(()=>{if(window.pose&&!a.active){app.camera.position.fromArray(pose[0]);app.camera.lookAt(...pose[1]);app.camera.updateMatrixWorld()}});
    window.view=([i,dist,up,angle,target])=>{
        const t=a.active?a.terrain.sites[i]:g.anchors.byId(i),{x,y,z}=t,theta=((t.p??t).approach??0)+angle;
        window.pose=[[x+dist*Math.cos(theta),y+up,z+dist*Math.sin(theta)],[x,y+target,z]];
        if(a.active){
          const st=a.stage,group=st.world.wedges[a.region.i].group;
          a.ctx.atlasFrame=()=>true;st.spectate=true;
          const to=p=>new st.T.Vector3(...p).applyQuaternion(group.quaternion).add(group.position);
          st.camera.fov=48;st.camera.updateProjectionMatrix();st.camera.position.copy(to(pose[0]));st.camera.lookAt(to(pose[1]));
          for(let j=0;j<2;j++)st.drawFrame(a.time);
        }
    }}""")
    def snap(key,i,main):
        if not detail:
            e('view',[i,6,35 if main else 27,0,0])
            p.wait_for_timeout(100)
            p.screenshot(path=out/(key+'.jpg'),quality=90)
        if key in ['home-gate','home-park','crystal-palace-quay','cliff-house-quay','four-harbors-east','cangque-quay','cangque-street','atlantis-quay','brazil3','egypt0','japan0','beijing0','new-york0','new-york2','france0','norway0','las-vegas1','guangzhou0','shanghai0','guangzhou2','morocco3','norway1']:
            k=1 if main else .52
            for label,d,h,angle,aim in [('front',12,3.7,0,3.05),('low',8,.78,.67,1.86),('far',24,10,-.72,2.5)]:
                e('view',[i,d*k,h*k,angle,aim*k])
                p.wait_for_timeout(450 if detail else 160)
                p.screenshot(path=out/(key+'-'+label+'.jpg'),quality=94)
    p.add_style_tag(content='.wa-flash,.toast{display:none!important}')
    # Keep the normal frame loop from restoring today's season between a
    # time change and the comparison frame. Only override the scene clock.
    if lighting:
        e("""winter=>{
          const c=app.director, tick=c.update.bind(c);
          const day=winter?Date.UTC(2026,11,12,5):Date.UTC(2026,6,10,5);
          c.update=time=>tick(time,day);
        }""",winter)
    e("""()=>{const c=app.director;c.mode='clear';c.setTime(760);c.update(c.weather.time+260,Date.UTC(2026,6,10,5))}""")
    ids=e('[...g.anchors.models.keys()]')
    if lighting and not winter:
        for key in ('home/gate','home/park'):
            print(key,flush=True)
            e("k=>{window.pose=null;o.travelTo(g.anchors.byId(k))}",key)
            p.wait_for_function("!s.inputLock&&s.grounded",timeout=55000)
            p.wait_for_timeout(2200)
            snap(key.replace('/','-'),key,key=='home/gate')
        e("()=>{window.pose=null;o.travelTo(g.anchors.byId('home/gate'))}")
        p.wait_for_function("!s.inputLock")
    areas=cities[16:24]+cities[:16]+cities[24:] if 'atlas' in sys.argv else sys.argv[2:] or ['islands']+cities
    if 'islands' in areas:
        for k in sorted(ids,key=lambda k:k!='home/marsh'):
            print(k,flush=True)
            e("k=>{window.pose=null;o.travelTo(g.anchors.byId(k))}",k)
            p.wait_for_function("!s.inputLock&&s.grounded",timeout=55000)
            if not e("k=>Math.hypot(s.position[0]-g.anchors.byId(k).land[0],s.position[2]-g.anchors.byId(k).land[2])<1",k): print('offset',k,flush=True)
            p.wait_for_timeout(2500)
            state=e("""k=>({id:k,lit:g.anchors.unlocked(k),at:s.position,ground:s.grounded,swim:s.swimming,sub:s.submerged,busy:g.anchors.host.busy(),site:g.anchors.byId(k),floor:s.world.support(s.position[0],s.position[2],s.position[1]+.4,true),wet:s.world.fluid(s.position[0],s.position[2])})""",k)
            (out/(k.replace('/','-')+'.json')).write_text(json.dumps(state,indent=2))
            if not state['lit']:print(state,flush=True)
            snap(k.replace('/','-'),k,e('k=>g.anchors.byId(k).kind==="main"',k))
        sheet([k.replace('/','-') for k in ids],'islands')
        e("()=>{window.pose=null;o.travelTo(g.anchors.byId('home/gate'))}")
        p.wait_for_function("!s.inputLock")
    for city in areas:
        if city=='islands':continue
        print(city,flush=True)
        e("v=>{a.ctx.atlasFrame=realFrame;if(a.stage)a.stage.spectate=false;if(!a.visitCity(v))throw Error(v)}",city)
        p.wait_for_function("v=>a.active&&!a.loading&&a.region?.id.endsWith('/'+v)&&s.grounded",arg=city,timeout=150000)
        if city=='beijing' and not detail:
            e('g.ui.setImmersive(false,false)')
            for w,h in [(844,390),(390,844)]:
                p.set_viewport_size(dict(width=w,height=h))
                p.locator('#game-ui .hud-buttons [data-act=guide]').tap(timeout=6000)
                assert e('a.book.dialog.open && a.book.help')
                p.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
                p.screenshot(path=out/('help-'+str(w)+'.jpg'))
                p.locator('dialog.wa-book .wa-go').tap()
                p.keyboard.press('F1')
                assert e('a.book.dialog.open && a.book.help')
                p.keyboard.press('F1')
                assert e("!a.book.dialog.open && a.region.id.endsWith('/beijing')")
            p.set_viewport_size(dict(width=672,height=480))
            e("g.ui.setImmersive(true,false)")
        e("""()=>{const c=app.director;c.mode='clear';c.setTime(760);c.update(c.weather.time+260,Date.UTC(2026,6,10,5));a.stage.climate.draw()}""")
        if lighting:
            for i in ([0] if winter else [0,2] if city in ('shanghai','guangzhou') else [0,3]):
                e("""i=>{ const t=a.terrain.sites[i];a.move(t.land);a.stage.spectate=true;
                    const m=a.models.get(t);m.distance(10);
                    for(let j=0;j<85;j++)m.update(3,true,true,0);
                }""",i)
                name=city+str(i)
                if city=='shanghai' and i==0:
                    for minute in ((760,540,630,705,840,910) if winter else (760,960,1280,760)):
                        print(minute,e("""([minute,winter])=>{
                          const c=app.director;c.setTime(minute);c.update(c.weather.time+260,winter?Date.UTC(2026,11,12,5):Date.UTC(2026,6,10,5));
                          a.stage.climate.draw();
                          const G=a.stage.G;
                          a.models.get(a.terrain.sites[0]).update(3,true,true,0);
                          return [G.uNight.value,G.uSunDir.value.toArray(),G.uSunColor.value.toArray()];
                        }""",[minute,winter]),flush=True)
                        e('view',[0,12,3.7,0,3.05])
                        p.wait_for_timeout(450)
                        p.screenshot(path=out/(name+('-winter-' if winter else '-')+str(minute)+'.jpg'),quality=96)
                    if winter: continue
                if city=='shanghai' and i==2:
                    e('view',[2,6.24,1.924,0,1.586])
                    p.wait_for_timeout(450)
                    p.screenshot(path=out/(name+'-front.jpg'),quality=96)
                else: snap(name,i,i==0)
            continue
        rows=e("""()=>a.terrain.sites.slice(0,4).map(({p,x,y,z,land,valid})=>({p,x,y,z,land,valid}))""")
        for i in range(4):
            if not rows[i]['valid']:
                print('invalid',city,i,flush=True)
                continue
            check=e("""async i=>{
              const t=a.terrain.sites[i];
              a.stage.spectate=false;
              a.move(t.land);
              for(let j=0;j<20&&!a.unlocked(a.region,t.p);j++)a.tick(1/60);
              const lit=a.unlocked(a.region,t.p);
              if(i===1&&lit){
                a.stage.spectate=true;
                await a.go(a.region,t.p);
                if(Math.hypot(s.position[0]-t.land[0],s.position[2]-t.land[2])>.4)throw Error('warp');
              }
              a.models.get(t).distance(10);for(let j=0;j<52;j++)a.models.get(t).update(a.time,lit,true,0);
              const [x,y,z]=t.land, floor=s.world.support(x,z,y+.45,true),water=s.world.fluid(x,z);
              const exits=[];
              for(let j=0;j<8;j++){
                const d=j*Math.PI/4,dx=Math.cos(d)*1.8,dz=Math.sin(d)*1.8;
                const result=s.world.moveCapsule([x,y,z],[dx,0,dz],.28,1.12);
                const next=s.world.support(x+dx,z+dz,y+.55,true),wet=s.world.fluid(x+dx,z+dz);
                if(next!=null&&Math.abs(next-y)<.59&&(wet==null||wet<next)&&Math.hypot(result.position[0]-x-dx,result.position[2]-z-dz)<.3)exits.push(j);
              }
              return {floor,water,exits,lit};
            }""",i)
            rows[i].update(check)
            if not check['exits'] or check['floor'] is None or abs(check['floor']-rows[i]['land'][1])>.35:print('check',city,i,check,flush=True)
            snap(city+str(i),i,i==0)
        if detail: continue
        (out/(city+'.json')).write_text(json.dumps(rows,indent=2))
        n=cities.index(city)//8
        sheet([v+str(i) for v in cities[n*8:n*8+8] for i in range(4)],'volume'+str(n+1))
    b.close()
    server.shutdown()
    assert not errors
