"""Local production build only. Chrome headless, no pointer lock or desktop input."""
import functools,http.server,json,sys,threading,time,re,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
work=root/'qa/shots/snow'
out=root/'qa/evidence/snow'
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1]
snapshots={'--revision':'revision','--roofed':'roofed','--roof':'roof','--dev':'current','--finished':'finished','--last':'last','--accept':'accept','--release':'release','--final':'production-final'}
dist=next((work/folder for flag,folder in snapshots.items() if flag in sys.argv),work/'base' if mode=='base' else root/'dist')
if mode=='gallery':
    names={slug:zh.strip() for zh,slug in re.findall(r'\|([^|\n]+) · \x60world-slices/vol\d+/([\w-]+)\x60',(root/'docs/world-atlas/regions.md').read_text(encoding='utf8'))}
    names.update({'home':'凝露港','crystal-palace':'水晶宫岛','cliff-house':'悬崖城堡岛','atlantis':'亚特兰蒂斯','four-harbors':'四津岛','cangque':'沧阙岛'})
    rows={}
    for f in ['isles-final','atlas-final','atlas-light','isles-roof','atlas-roof','replay','atlas-repeat']:
        if not (out/(f+'.json')).is_file():continue
        r=json.loads((out/(f+'.json')).read_text(encoding='utf8'))
        for k,t in r['rows'].items():
            if k not in names or not isinstance(t,dict) or 'walk' not in t:continue
            rows[k]=dict(key=k,name=names[k],fresh=t['before']['fresh'],residual=t['walk']['residual'],pack=t['walk']['pack'],ridge=-t['walk']['ridge'],clean=t['clean'],build=r['build'])
    assert len(rows)==46
    index=out/'index.html'
    index.write_text(re.sub('const data=.*?;\n','const data='+json.dumps(list(rows.values()),ensure_ascii=False)+';\n',index.read_text(encoding='utf8')),encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True)
        p=b.new_page()
        p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
        p.goto(index.resolve().as_uri())
        p.evaluate("""async()=>{for(let k in places)for(let m in sets){
            place=k;mode=m;render();for(const el of [$('first'),$('last')]){await el.decode();if(!el.naturalWidth)throw Error(el.src)}
            $('range').value=64;$('range').dispatchEvent(new Event('input'))
        }}""")
        print('Gallery',p.locator('tbody tr').count(),'rows,',p.locator('.warn').count(),'warnings,',p.evaluate("[...document.querySelectorAll('video')].map(v=>v.duration)"))
        p.goto((out/'roofs.html').resolve().as_uri())
        p.evaluate("""async()=>{for(let k in data){
            openPair(k);await $('first').decode();await $('last').decode();
            $('range').value='37';$('range').dispatchEvent(new Event('input'));
            if($('viewer').style.getPropertyValue('--cut')!=='37%')throw Error('slider')
        }}""")
        print('Roof comparison',p.locator('#places button').count(),'pairs')
        b.close()
    sys.exit()
class Files(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        file=Path(super().translate_path(path))
        return str(file if file.exists() else root/'public'/file.relative_to(dist))
    def log_message(self,*args):pass
    def handle(self):
        try:super().handle()
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass
class Preview(http.server.ThreadingHTTPServer):
    request_queue_size=128
server=Preview(('127.0.0.1',0),functools.partial(Files,directory=str(dist)))
threading.Thread(target=server.serve_forever,daemon=True).start()
pw=sync_playwright().start()
b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
p=b.new_page(viewport={'width':960,'height':540},has_touch=True)
e=p.evaluate
errors=[]
def err(x):
    if len(errors)<12:
        errors.append(str(x)[:1500]);print('ERROR',errors[-1],flush=True)
p.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
p.on('response',lambda r:print(r.status,r.url,flush=True) if r.status>=400 else None)
p.on('pageerror',err)
p.on('console',lambda msg:err(msg.text) if msg.type=='error' and 'favicon' not in msg.text else None)
p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:750}));""")
if mode=='ui-en':p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
p.goto('http://127.0.0.1:%d/'%server.server_port,wait_until='domcontentloaded')
p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=230000)
later=p.get_by_text('Not yet' if mode=='ui-en' else '暂时不养',exact=True)
if later.is_visible():later.click()
e("""()=>{Object.assign(window,{app:__app,g:__game,s:__slime,o:__ocean,c:__app.director,a:__game.atlas});
window.clim=(m,minute=750,dt=600)=>{c.mode=m;c.setTime(minute);c.update(c.weather.time+dt);if(a.active)a.stage.climate.draw()};
window.frames=async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)};
window.measure=async()=>{await frames(96);const marks=[],work=[],draw=[],tris=[],r=app.renderer;
for(let i=0;i<=180;i++){marks.push(await new Promise(requestAnimationFrame));work.push(s.workerTimes.at(-1));draw.push(r.info.render.calls);tris.push(r.info.render.triangles)}
let t=marks.slice(1).map((x,i)=>x-marks[i]).sort((a,b)=>a-b)
const ext=r.getContext().getExtension('GMAN_webgl_memory');
let snowBuffers=0;
for(const mesh of g.snow?.surface?.meshes?.values()??[]){
 const geom=mesh.geometry;
 snowBuffers+=geom.index.array.byteLength+Object.values(geom.attributes).reduce((sum,attr)=>sum+attr.array.byteLength,0)
}
return {snowBuffers,median:t[90],p95:t[170],calls:draw.sort((a,b)=>a-b)[90],triangles:tris.sort((a,b)=>a-b)[90],position:s.position,resources:r.info.memory,bytes:ext?.getMemoryInfo()?.memory?.total??null,worker:work.sort((a,b)=>a-b)[171]}}
}""")
result=dict(build=next((dist/'assets').glob('home-*.js')).name,errors=errors,rows={})
def record(k,v):
    print(k,v,flush=True)
    result['rows'][k]=v
    (out/(mode+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
def shot(name):
    assert e("!app.renderer.getContext().isContextLost() && (!a.active || !a.stage.renderer.getContext().isContextLost())"),'Lost context '+name
    p.screenshot(path=out/(name+'.jpg'),type='jpeg',quality=90)
if mode in ('base','perf'):
    for q in ['low','medium','high','ultra']:
        e("q=>{g.graphics.set(q);app.pipeline.dynamicRes.enabled=false}",q)
        for m in ['clear','snow']:
            e("m=>clim(m)",m)
            record(q+'-'+m,e("measure()"))
            if q=='medium':shot(mode+'-'+m)
    b.close();pw.stop();sys.exit()

e("""()=>{window.probe=()=>{
 const [x,y,z]=s.position,w=s.world,F=w.definition.snow,q=g.snow;
 let p=0,r=0,tiles=0;
 if(F)for(const t of F.tiles.values())if(t.pressure){tiles++;for(const h of t.pressure){p=Math.max(h,p);r=Math.min(h,r)}}
 return {pos:s.position,grounded:s.grounded,bare:w.support(x,z,y,true,true),support:w.support(x,z,y,true),pack:p,ridge:r,tiles,count:F?.tiles.size,hits:s.decals.snowContacts.map(d=>[d.id,d.radius]),strokes:q.strokes.size,region:q.region,cover:c.weather.cover};
};
window.enter=async id=>{o.enterGate(true,o.islands.outer.find(i=>i.map.id===id)?.map);for(let j=0;j<740&&s.inputLock;j++)await new Promise(r=>setTimeout(r,65));if(s.inputLock)throw Error('landing '+id)};
window.hide=()=>{g.ui.setImmersive(true,false);if(!document.querySelector('#hide-snow')){let el=document.createElement('style');el.id='hide-snow';el.innerHTML='.wa-hud,.wa-mini,.wa-prompt,.wa-controls,.wa-anchor,.wa-help,.wa-title,.wa-banner,.wa-side,.wa-status,.wa-book,#toast{visibility:hidden!important}';document.head.appendChild(el)}};
}""")
def move(n=56):
    p.keyboard.down('w')
    e("frames(%s)"%n)
    p.keyboard.up('w')
    e("frames(10)")
if mode=='smoke':
    e('clim("snow"); hide()');e('frames(60)')
    print(e("probe()"),flush=True)
    shot('start')
    move()
    record('home',e("probe()"));shot('walk')
    e("a.visitCity('japan')")
    p.wait_for_function("a.active&&!a.loading&&a.region&&s.grounded",timeout=100000)
    e("frames(52)")
    move()
    record('japan',e("probe()"));shot('japan')
    b.close();pw.stop();sys.exit()

samples=['japan','france','beijing','norway','new-york']
islands=['home','crystal-palace','cliff-house','cangque','atlantis','four-harbors']
cities=re.findall(r'world-slices/vol\d+/([\w-]+)',(root/'docs/world-atlas/regions.md').read_text(encoding='utf8'))
def visit(loc):
    if loc in cities:
        e("v=>{if(!a.visitCity(v))throw Error(v)}",loc)
        p.wait_for_function("v=>a.active&&!a.loading&&a.region?.id.endsWith('/'+v)&&s.grounded",arg=loc,timeout=150000)
    elif loc!='home':
        e("v=>enter(v)",loc)
        if loc in ['crystal-palace','cliff-house']:
            p.wait_for_function("v=>o.islands.outer.find(i=>i.map.id===v).build.root.userData[v==='cliff-house'?'headlandReady':'palaceReady']",arg=loc,timeout=32000)
    e("frames(24)")
def run(loc,photos):
    visit(loc)
    if loc in islands and loc!='home':
        e("""id=>{const [x,y,z]=s.position,[dx,dz]=({'crystal-palace':[0,-8],'cliff-house':[0,-8],cangque:[3,-6],atlantis:[4,-2],'four-harbors':[0,-2]})[id];
        let h=s.world.support(x+dx,z+dz,y+.32,true,true);
        if(h!==null&&Math.abs(h-y)<.4)s.teleport([x+dx,h+.06,z+dz])}""",loc)
        e('frames(18)')
    e("""()=>{hide();s.pitch=.46;s.arm=4.6;
    const [x,y,z]=s.position;let best=-1,angle=s.yaw;
    for(let i=0;i<16;i++){
      const ang=s.yaw+i*Math.PI/8;let score=0;
      for(let t=.25;t<=5;t+=.25){
        const u=x-Math.sin(ang)*t,v=z-Math.cos(ang)*t;
        const j=s.world.support(u,v,y+.18,true,true);
        if(j==null||Math.abs(j-y)>.35||(s.world.fluid(u,v)??-100)>j-.08)break;
        score+=1-Math.abs(y-j)*.35;
      }
      if(score>best){best=score;angle=ang}
    }
    s.yaw=angle;if(!a.active){const site=probe().pos;if(site[0]===1.5)s.yaw=-Math.PI/2;if(Math.abs(site[0]-846)<3||Math.abs(site[0]+710)<3)s.yaw=0}window.startPos=[x,y,z];
    window.originHeight=()=>s.world.support(x,z,y+.18,true);
    window.here=()=>{const r=probe();r.atStart=originHeight();return r};
    window.fixedEye=null;
    if(!s.oldCamera){
      s.oldCamera=s.camera.bind(s);s.camera=dt=>{s.oldCamera(dt);if(fixedEye){let cam=app.ctx.camera;cam.position.fromArray(fixedEye.p);cam.quaternion.fromArray(fixedEye.q);cam.updateMatrixWorld()}}
    }
    window.fix=()=>{let cam=app.ctx.camera;window.fixedEye={p:cam.position.toArray(),q:cam.quaternion.toArray()}};
    window.sunny=()=>{clim('clear')};sunny()
    }""")
    e("frames(26)")
    data={'clear':e("here()")}
    if photos:
        e("fix()");shot(loc+'-clear')
    e("clim('snow')")
    e("frames(38)")
    data['before']=e("""()=>{let r=here();let [x,y,z]=startPos;
    let X=x-Math.sin(s.yaw)*1.2,Z=z-Math.cos(s.yaw)*1.2;
    window.pathDepth=()=>s.world.support(X,Z,y+.18,true)-s.world.support(X,Z,y+.18,true,true);
    r.fresh=pathDepth();return r}""")
    if photos:shot(loc+'-snow')
    # Keep the camera still for the two frames of the slider.
    move(32)
    data['walk']=e("({...here(),residual:pathDepth()})")
    if mode=='contacts':
        e("s.pitch=.84;s.arm=4.6");e("frames(16)")
        data['clone']=e("""async()=>{
          const q=g.snow;
          for(let i=0;i<3;i++){
            s.fire()
            for(let j=0;j<120;j++){
              await frames(1)
              for(const [id,tr] of q.strokes){
                if(id===0||q.t-tr.time>.055)continue;
                const [X,Y,Z]=tr.body.center,w=s.world;
                let base=w.support(X,Z,Y,true,true),height=w.support(X,Z,Y,true)
                const F=w.definition.snow,ix=Math.floor(X/3),iz=Math.floor(Z/3),t=F?.tiles.get(ix+65536*iz);
                const pressure=t?.pressure?.[Math.round((X-3*ix)*20)+61*Math.round((Z-3*iz)*20)]??0
                if(pressure>0&&height>base)return {id,x:X,z:Z,base,height,pressure,radius:tr.body.radius,frame:j,attempt:i+1}
              }
            }
            s.yaw+=.75;await frames(15)
          }
          return null
        }""")
        if data['clone']:shot(loc+'-contact')
    if mode=='trace':
        e("frames(62)")
        p.keyboard.down('s');e('frames(32)');p.keyboard.up('s')
        e('frames(10)')
        data['repeat']=e('({...probe(),residual:pathDepth()})')
        shot('trace-return')
        p.keyboard.press('Space')
        e('frames(9)')
        data['air']=e('probe()')
        e('frames(65)')
        data['land']=e('probe()')
        shot('trace-land')
        e("g.snow.t+=75");e('frames(10)')
        data['healed']=e("pathDepth()");shot("trace-heal")
    if mode=='actions':
        p.keyboard.down('s');e('frames(32)');p.keyboard.up('s')
        e('frames(12)')
        data['repeat']=e('({...probe(),residual:pathDepth()})')
        shot(loc+'-repeat')
        e("s.pitch=.86;s.arm=5")
        p.keyboard.down('w')
        e("async()=>{for(let i=0;i<38;i++){s.yaw+=.061;await frames(1)}}")
        p.keyboard.up('w');e("frames(12)");shot(loc+'-turn')
        data['turn']=e('probe()')
        e("s.arm=6.5;s.pitch=.53;s.yaw+=2.1");e("frames(22)");e("s.fire()")
        e("frames(92)")
        data['clone']=e('({...probe(),shots:s.latest.shots.map(d=>[d.id,d.phase])})')
        shot(loc+'-clone')
        e("clim('clear');s.teleport(startPos)");e('frames(10)')
    if photos:
        shot(loc+'-walk')
        e("fixedEye=null;s.pitch=.19;s.arm=3.5");e("frames(16)");shot(loc+'-low')
        p.keyboard.down('c');e('frames(29)');shot(loc+'-spread');p.keyboard.up('c')
        e("frames(20)")
        p.keyboard.press('Space');e("frames(9)");shot(loc+'-jump')
        e("frames(46)")
        e("clim('snow',1030)");e('frames(16)');shot(loc+'-dusk')
        e("clim('snow',1320)");e('frames(19)');shot(loc+'-night')
        e("clim('snow');s.pitch=.72");e("frames(18)");shot(loc+'-over')
    if photos:
        e("fixedEye=null;clim('snow');s.pitch=.51;s.arm=4.6");e("frames(18)")
        e("fix()");shot(loc+'-packed')
        e("g.snow.t+=75");e("frames(8)");shot(loc+'-recover')
        e("clim('clear',750,28)");e("frames(12)");shot(loc+'-thaw')
    e("fixedEye=null;clim('clear')");e("frames(4)")
    data['clean']=e("!s.world.definition.snow&&!g.snow.surface")
    data['ok']=data['clean'] and data['walk']['pack']>0 and data['walk']['ridge']<0 and data['walk']['tiles']>0 and data['before']['support']>data['before']['bare'] and data['before']['fresh']>data['walk']['residual']+.003
    record(loc,data)
    if loc in islands and loc!='home':
        e("()=>{o.enterGate(false)}");e('frames(12)')
if mode=='replay':
    for i in range(4):
        run('guangzhou',False)
        record('pass-'+str(i+1),result['rows']['guangzhou'])
    b.close();pw.stop();sys.exit()
if mode=='contacts':
    for loc in [v for v in sys.argv[2:] if v in cities+islands] or islands+samples:
        if loc in islands and e('a.active'):
            e('()=>{a.home()}');e('frames(30)')
        run(loc,False)
    b.close();pw.stop();sys.exit()
if mode=='trace':
    run('home',False);b.close();pw.stop();sys.exit()
if mode=='actions':
    for loc in islands+samples:run(loc,False)
    b.close();pw.stop();sys.exit()
if mode.startswith('atlas') or mode.startswith('isles'):
    targets=[v for v in sys.argv[2:] if v in cities+islands] or (cities if mode.startswith('atlas') else islands)
    for loc in targets:
        run(loc,loc in islands+samples)
    if mode.startswith('atlas'):
        e('()=>{a.home()}');e('frames(10)')
        record('returned',e("!a.active&&!g.snow.surface&&s.ready"))
    b.close();pw.stop();sys.exit()

if mode.startswith('ui'):
    for where in ['home','beijing']:
        if where!='home':visit(where)
        e("clim('snow')");e('frames(40)')
        for w,h in [(390,844),(844,390)]:
            p.set_viewport_size(dict(width=w,height=h))
            for touch in [False,True]:
                if touch:p.locator('#game-ui .hud-buttons [data-act=guide]:visible').first.tap(timeout=8000)
                else:p.keyboard.press('F1')
                if where=='home':
                    dlg=p.locator('.guide-modal')
                    dlg.locator('[data-guide-sec="ecology"]').tap(timeout=9000)
                    dlg.locator('.g-card:visible').last.scroll_into_view_if_needed(timeout=8000)
                    close=dlg.locator('.g-close')
                else:
                    dlg=p.locator('dialog.wa-book[open]')
                    dlg.locator('main p').last.scroll_into_view_if_needed(timeout=8000)
                    close=dlg.locator('.wa-go')
                assert dlg.is_visible()
                if touch:shot(mode+'-'+where+'-'+str(w));close.tap()
                else:p.keyboard.press('F1')
                p.wait_for_function("g.state==='play' && !a.book.dialog.open",timeout=6500)
            record(where+str(w),e("probe()"))
        p.set_viewport_size(dict(width=960,height=540))
    b.close();pw.stop();sys.exit()
if mode=='tour':
    import base64
    def film(label):
        folder=work/label
        folder.mkdir(parents=True,exist_ok=True)
        cdp=p.context.new_cdp_session(p)
        ticks=[]
        def handler(ev):
            cdp.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
            ticks.append((ev['metadata']['timestamp'],ev['data']))
        cdp.on('Page.screencastFrame',handler)
        cdp.send('Page.startScreencast',dict(format='jpeg',quality=90,maxWidth=960,maxHeight=540,everyNthFrame=1))
        e("frames(16)")
        e("""async()=>{for(let i=0;i<205;i++){
          if(i===10)s.keys.add('KeyW');
          if(i>35&&i<125)s.yaw+=.028;
          if(i===67){s.jumpBuffer=.12;s.jumpRequest=true}
          if(i===116)s.keys.delete('KeyW');
          if(i===119)s.keys.add('KeyC');
          if(i===154)s.keys.delete('KeyC');
          if(i>152)s.pitch+=.009;
          await frames(1);
        }}""")
        cdp.send('Page.stopScreencast');cdp.detach()
        assert len(ticks)>2
        with (folder/'frames.txt').open('w') as f:
            for i,(t,img) in enumerate(ticks):
                file=str(i)+'.jpg'
                (folder/file).write_bytes(base64.b64decode(img))
                f.write('file '+file+'\nduration %.5f\n'%((ticks[i+1][0]-t) if i+1<len(ticks) else .04))
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-i',str(folder/'frames.txt'),'-vf','fps=30,format=yuv420p','-c:v','libx264','-crf','16','-movflags','+faststart',str(out/(label+'.mp4'))],check=True)
        record(label,dict(seconds=ticks[-1][0]-ticks[0][0],frames=len(ticks),after=e("probe()")))
    e("hide();clim('snow');s.pitch=.46;s.arm=4.3");e('frames(60)')
    film('garden')
    e("s.yaw=-1.57;s.pitch=.2;s.arm=5.3");e("frames(25)")
    e("s.fire()")
    e("frames(94)")
    record('clone',e("({probe:probe(),shots:s.latest.shots.map(d=>[d.id,d.phase])})"))
    shot('clone')
    e("clim('rain',750,120)");e("frames(8)")
    record('rain',e("probe()"))
    e("""()=>{o.syncSea(3400,3400);const i=o.islands.shores.find(i=>i.kind!==2&&i.x>2700&&i.z>2700);
    if(!i)throw Error('no procedural island');
    o.syncSea(i.x,i.z);let h=s.world.support(i.x,i.z,Infinity,true,true);
    s.teleport([i.x,h+.12,i.z]);s.pitch=.52;s.arm=4.8;clim('snow')}""")
    e("frames(45)");move(30);record('sea',e("probe()"));shot('sea')
    e("()=>{o.enterGate(false)}");e('frames(30)')
    visit('france')
    e("hide();s.yaw+=1.57;s.pitch=.48;s.arm=4.8;clim('snow')");e("frames(38)")
    film('atlas-tour')
    b.close();pw.stop()

if mode=='extra':
    e("hide();clim('snow');s.pitch=.37;s.arm=5")
    visit('crystal-palace')
    e("s.teleport([846,7.16,-350]);s.grounded=true;s.velocity=[0,0,0]")
    e("frames(45)")
    record("palace",e("probe()"));shot("palace-inside")
    e("()=>{o.enterGate(false)}");e("frames(20)")
    visit('cliff-house')
    for x,z in [(-44,9),(-23,9),(0,9),(-47,-12),(-31,-12),(-12,-12),(6,-12)]:
        e("([x,z])=>{s.teleport([-710+x,4.44,950+z]);s.velocity=[0,-5,0];s.swimming=s.grounded=false}",[x,z])
        e("frames(40)")
        record('pool'+str(x),e("({...probe(),swimming:s.swimming,water:s.world.fluid(s.position[0],s.position[2])})"))
    shot('bath')
    e("s.teleport([-754,10.95,936.5]);s.grounded=true;s.swimming=false")
    e("frames(180)");record("slide",e("({...probe(),swimming:s.swimming})"));shot("slide")
    e("()=>{o.enterGate(false)}");e("frames(30)")
    e("()=>{o.begin(3400,3400,0,true)}");move(65)
    record('sailing',e("({x:o.run?.x,z:o.run?.z,speed:o.run?.boatSpeed,mode:o.run?.mode,probe:probe()})"))
    e("()=>{o.returnHome(true)}");e("frames(50)")
    record("home",e("({...probe(),returned:!o.run})"))
    b.close();pw.stop()

if mode=='props':
    e("hide();clim('snow');s.pitch=.65;s.arm=6")
    e("frames(45)")
    e("""()=>{window.boxList=()=>s.world.boxes.map(b=>[b.name,...b.min,...b.max,b.walkable]);window.rawGrid=()=>s.world.definition.surfaces.map(b=>[b.min,b.max,b.height,!!b.grid]);}""")
    record('harbor',e("({boxes:boxList().filter(b=>b[1]<32&&b[4]>-30&&b[3]<62&&b[6]>1),surfaces:rawGrid().filter(([u,v])=>u[0]<32&&v[0]>-30&&u[1]<62&&v[1]>1)})"))
    for loc in islands[1:]:
        visit(loc)
        record(loc,e("""()=>{const [x,y,z]=s.position;return {pos:s.position,boxes:boxList().filter(b=>b[1]<x+10&&b[4]>x-10&&b[3]<z+10&&b[6]>z-10),surfaces:rawGrid().filter(([u,v])=>u[0]<x+10&&v[0]>x-10&&u[1]<z+10&&v[1]>z-10)}}"""))
        e("()=>{o.enterGate(false)}");e('frames(12)')
    b.close();pw.stop()

if mode in ('roofs-before','roofs-after'):
    e("""()=>{hide();clim('snow');s.oldCam=s.camera.bind(s);s.camera=dt=>{s.oldCam(dt);if(window.look){let cam=app.ctx.camera;cam.position.fromArray(look[0]);cam.lookAt(...look[1]);cam.updateMatrixWorld()}}}""")
    for key,x,z,y,dx,dy,dz in [('pavilion',3,29,1.65,-4,5.3,-6),('tiles',3,29,2,4,2.8,-3),('kitchen',4.2,36.8,1.08,2,2.2,-3.5),('mushroom',-3,55,1.45,2,3.8,-5),('stall',-1,48,1.9,3,3.8,-5),('gate',10.42,24.99,2.6,3.6,5,-6)]:
        e("""([x,z,y,dx,dy,dz])=>{window.look=[[x+dx,y+dy,z+dz],[x,y,z]];const px=x+3,pz=z+2;
        s.teleport([px,(s.world.support(px,pz,Infinity,true,true)??0)+.05,pz]);s.velocity=[0,0,0]}""",[x,z,y,dx,dy,dz])
        e("frames(54)")
        shot(mode+'-'+key)
        record(key,e("""([x,z])=>{
        const w=s.world,bare=w.support(x,z,Infinity,true,true),top=w.support(x,z,Infinity,true);
        let high=0,peak=-100;
        for(let t of g.snow.field.tiles.values())for(let i=0;i<169;i++){
           let u=t.x*3+(i%13)/4,v=t.z*3+Math.floor(i/13)/4
           if(Math.abs(x-u)<1.55&&Math.abs(z-v)<1.32&&t.depth[i]>.004){
             let a=t.floor[i]-(w.terrain(u,v)??0)
             if(a>.38)high++;peak=Math.max(peak,a)
           }
        }
        return {bare,top,high,peak,pos:s.position}
        }""",[x,z]))
    b.close();pw.stop()

