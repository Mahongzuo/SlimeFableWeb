"""Local production build only. Chrome headless, no pointer lock or desktop input."""
import base64,functools,http.server,json,sys,threading,time,re,subprocess,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
work=root/'qa/shots/weather-upgrade'
out=root/'qa/evidence/weather-upgrade'
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1]
dist=work/'base' if mode.endswith('base') else root/'dist'
if '--sample' in sys.argv:dist=work/'sample'
if '--new' in sys.argv:
    dist=work/'new'
    if mode.startswith(('regions','interactions','ui-')) and (work/'final/index.html').exists():
        dist=work/'final'
if '--final' in sys.argv:dist=work/'final'
weather=['clear','cloudy','mist','rain','rainbow','snow']
tiers=['low','medium','high','ultra']
limits=dict(zip(tiers,[5,8,12,18]))
def read(name):return json.loads((out/(name+'.json')).read_text('utf8'))
def med(rows,field):
    assert len(rows)==3
    return statistics.median([x[field] for x in rows]) if all(x[field]!=None for x in rows) else None
if mode=='recheck':
    base,new=read('perf-base'),read('perf')
    cases=[q+'-'+m for q in tiers for m in weather if med(new['rows'][q+'-'+m],'p95')>med(base['rows'][q+'-'+m],'p95')*(1+limits[q]/100)]
    print('recheck',cases,flush=True)
    if cases:
        for task in ('perf-repeat-base','perf-repeat'):
            subprocess.run([sys.executable,'-B','-u','-X','utf8',__file__,task,*cases,*([] if task.endswith('base') else ['--final'])],check=True)
    sys.exit()
if mode=='gallery':
    import html
    base,new=read('perf-base'),read('perf')
    keys=[q+'-'+m for q in tiers for m in weather]
    assert not base['errors'] and not new['errors']
    names=dict(zip(weather,['晴天','多云','薄雾','降雨','雨后彩虹','落雪']))
    labels=dict(zip(tiers,['低','中','高','极致']))
    results=[]
    for k in keys:
        q,m=k.split('-')
        rows=[r['rows'][k] for r in (base,new)]
        assert rows[0][0]['buffer']==rows[1][0]['buffer']
        ratio=100*(med(rows[1],'p95')/med(rows[0],'p95')-1)
        def pair(field):
            def fmt(x):return '—' if x==None else str(round(x,2))
            return ' → '.join(fmt(med(r,field)) for r in rows)
        label='达标' if ratio<=limits[q] else '超出'
        values=[labels[q],names[m],pair('median'),pair('p95'),f'{ratio:+.1f}%',pair('gpu'),pair('calls'),str(limits[q])+'%',label]
        results.append('<tr class="'+('ok' if label=='达标' else 'warn')+'">'+''.join('<td>'+str(x)+'</td>' for x in values)+'</tr>')
        print(k,pair('p95'),values[4],label)
    hit=sum('class="ok"' in r for r in results)
    page="""<!DOCTYPE html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
    <title>天气升级 · 帧耗对照</title><style>body{background:#101d24;color:#dae8e7;font:16px/1.65 system-ui;margin:4% auto;padding:0 5%;max-width:1100px}
    table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}td,th{text-align:right;border-bottom:1px solid #314450;padding:6px}
    a,.ok td:last-child{color:#9de3ce}.warn td:last-child{color:#ffc485}div{overflow:auto}th{background:#214251}h1{color:#f9f3dc}</style>
    <a href="index.html">← 六种天气实景对照</a><h1>凝露港 · 帧耗实测</h1>"""
    page+=f"<p>原版 {base['build']} → 新版 {new['build']}。{hit} / 24 组达到预设的 P95 增幅目标。</p>"
    page+="<p>同机 Chrome 无头，960 × 540，12:30，关闭动态分辨率，两版各 24 组。每组预热 55 帧后采样 3 轮，每轮 300 个帧间隔，包含静止、转镜及快速转回。每列取三轮中位数，耗时单位为毫秒。GPU 为引擎查询的平滑值，绘制为整帧调用次数。</p>"
    page+="<p>后台有并行构建和其他浏览器负载。帧间隔受刷新节拍和调度影响，不能把全部变化归因于天气。低档实际缓冲为 672 × 378，其余为 960 × 540。非手机实测。</p>"
    page+="<p>"+html.escape(new['rows']['env']['gpu'])+"</p><div><table><thead><tr>"
    page+=''.join('<th>'+x+'</th>' for x in ['画质','天气','中位帧耗','P95','变化','GPU','绘制','目标','结果'])+'</tr></thead><tbody>'
    page+=''.join(results)+'</tbody></table></div><p><a href="perf-base.json">原版逐轮数据</a> · <a href="perf.json">新版逐轮数据</a></p>'
    if (out/'perf-repeat.json').exists():
        old,last=read('perf-repeat-base'),read('perf-repeat')
        assert old['build']==base['build'] and last['build']==new['build']
        page+='<h2>首轮超标项复测</h2><p>停止跨区回归后，先跑原版再跑新版。每种组合各三轮，每轮 300 帧。上方保留首轮全部记录。</p>'
        for k in keys:
            if k not in last['rows']:continue
            q,m=k.split('-')
            rows=[r['rows'][k] for r in (old,last)]
            ratio=100*(med(rows[1],'p95')/med(rows[0],'p95')-1)
            page+=f'<p>{labels[q]}档 · {names[m]}　P95 {pair("p95")} ms（{ratio:+.1f}%）　GPU {pair("gpu")} ms</p>'
        page+='<a href="perf-repeat-base.json">原版复测</a> · <a href="perf-repeat.json">新版复测</a>'
    if (out/'perf-snow.json').exists():
        rows=[read(k)['rows']['ultra-snow'] for k in ('perf-snow-base','perf-snow')]
        page+='<h2>极致档落雪单独对照</h2>'
        page+=f'<p>连续启动两份构建，固定广场机位和转镜路径。各取三轮，每轮 300 帧。P95 {pair("p95")} ms，GPU {pair("gpu")} ms，绘制 {pair("calls")} 次。</p>'
        page+='<a href="perf-snow-base.json">原版落雪</a> · <a href="perf-snow.json">新版落雪</a>'
    if (out/'isolate.json').exists():
        runs=list(read('isolate')['rows'].values())
        rows=[[r for r in runs if r['enabled']==flag] for flag in (False,True)]
        page+=f'<h2>同一场景开关飘雪</h2><p>保留满雪、云雾、光影和压雪，在新版同一会话交替关闭和开启空中降雪。关闭 → 开启，P95 {pair("p95")} ms，GPU {pair("gpu")} ms，绘制 {pair("calls")} 次。</p><a href="isolate.json">六轮数据</a>'
    page+='</html>'
    (out/'performance.html').write_text(page,'utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True)
        page=b.new_page()
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        page.goto((out/'index.html').as_uri())
        for group in ['places','tiers','films']:
            for button in page.locator('#'+group+' button').all():
                button.click()
                page.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
                page.wait_for_function('[...document.querySelectorAll("video")].every(v=>v.readyState>=1)')
        page.locator('#play').click()
        page.wait_for_function('[...document.querySelectorAll(".grid video")].every(v=>v.currentTime>.1)')
        page.locator('#pause').click()
        page.locator('input').fill('70')
        assert page.locator('figure').evaluate("el=>el.style.getPropertyValue('--left')")=='70%'
        page.goto((out/'performance.html').as_uri())
        assert page.locator('tbody tr').count()==24
        b.close()
    print('gallery OK',hit,'/24')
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
}""")
result=dict(build=next((dist/'assets').glob('home-*.js')).name,errors=errors,rows={})
def record(k,v):
    print(k,v,flush=True)
    result['rows'][k]=v
    (out/(mode+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
def shot(name):
    assert e("!app.renderer.getContext().isContextLost() && (!a.active || !a.stage.renderer.getContext().isContextLost())"),'Lost context '+name
    p.screenshot(path=out/(name+'.jpg'),type='jpeg',quality=90)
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
if mode=='isolate':
    e("""()=>{g.graphics.set('ultra');app.pipeline.dynamicRes.enabled=false;app.pipeline.perf.enable(false);
        hide();s.pitch=.43;s.arm=5.2;s.yaw=0;clim('snow');window.outside=app.ctx.weatherBlocked}""")
    e("frames(80)")
    for i,active in enumerate([True,False,False,True,True,False]):
        row=e("""async enabled=>{
          app.ctx.weatherBlocked=enabled?outside:()=>true;
          s.yaw=0;await frames(24);
          const m=app.scene.getObjectByName('weather-snow'),r=app.renderer,prof=app.pipeline.perf;
          if(m.visible!==enabled||c.weather.cover<.99)throw Error('control');
          const t=[],gpu=[],calls=[];
          for(let j=0;j<=300;j++){
            s.yaw=j<90?0:j<240?(j-90)*.008:1.2-(j-240)*.02;
            t.push(await new Promise(requestAnimationFrame));
            calls.push(r.info.render.calls);gpu.push(prof.gpuFrameMs);
          }
          const d=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);
          return {enabled,p95:+d[284].toFixed(2),median:+d[149].toFixed(2),gpu:+gpu.sort((a,b)=>a-b)[150].toFixed(3),calls:calls.sort((a,b)=>a-b)[150]};
        }""",active)
        record(i,row)
    b.close();pw.stop();sys.exit(int(bool(errors)))
if mode.startswith('perf'):
    if '--resume' in sys.argv:
        earlier=read(mode)
        assert earlier['build']==result['build'] and not earlier['errors']
        result['rows'].update(earlier['rows'])
    record('env',e("""()=>{const r=app.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        app.pipeline.perf.enable(false);return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),timer:app.pipeline.perf.hasGpuTimer,ua:navigator.userAgent}}"""))
    for q in tiers:
        if any(i in sys.argv for i in tiers) and q not in sys.argv:continue
        e("q=>{g.graphics.set(q);app.pipeline.dynamicRes.enabled=false;hide();s.pitch=.43;s.arm=5.2}",q)
        for m in weather:
            if any(t+'-'+w in sys.argv for t in tiers for w in weather) and q+'-'+m not in sys.argv:continue
            e("m=>{s.yaw=0;clim(m);app.pipeline.perf.reset()}",m)
            e("frames(55)")
            rows=[]
            for n in range(3):
                before=e('app.pipeline.perf.frames')
                rows.append(e("""async()=>{
                  let ts=[],dc=[],gpu=[],tri=[],r=app.renderer,prof=app.pipeline.perf;
                  for(let i=0;i<=300;i++){
                    s.yaw=i<90?0:i<240?(i-90)*.008:1.2-(i-240)*.02;
                    ts.push(await new Promise(requestAnimationFrame));
                    dc.push(r.info.render.calls);tri.push(r.info.render.triangles);
                    if(prof.hasGpuTimer&&prof.gpuFrameMs>0)gpu.push(prof.gpuFrameMs);
                  }
                  const pct=(arr,p=.5)=>arr.length?+arr.sort((a,b)=>a-b)[Math.ceil(arr.length*p)-1].toFixed(3):null;
                  const d=ts.slice(1).map((x,i)=>x-ts[i]);
                  return {median:pct(d),p95:pct(d,.95),mean:+((ts[300]-ts[0])/300).toFixed(3),calls:pct(dc),tri:pct(tri),gpu:pct(gpu),memory:{...r.info.memory},buffer:[r.domElement.width,r.domElement.height],pos:[...s.position]};
                }"""))
                assert not errors and e('app.pipeline.perf.frames')-before>=290,errors
            record(q+'-'+m,rows)
    b.close();pw.stop();sys.exit()

def front():
    return e("""()=>{
      const scene=a.active?a.stage.scene:app.scene, counts={};
      for(let key of ['weather-snow','weather-rain','garden-rain-contacts']){
        const item=scene.getObjectByName(key);
        counts[key]=item?.visible?item.geometry.instanceCount:0;
      }
      return {counts,position:s.position,eye:app.camera.position.toArray(),day:c.sky.daylight,rain:c.weather.rain,snow:c.weather.snow,cover:c.weather.cover,wet:c.weather.wet};
    }""")
def eye():
    e("""()=>{hide();s.pitch=.20;s.arm=5.2;s.yaw=0;g.graphics.set('high');app.pipeline.dynamicRes.enabled=false;
    const original=s.camera.bind(s);s.camera=dt=>{original(dt);if(window.look){let cam=app.ctx.camera;cam.position.fromArray(look[0]);cam.lookAt(...look[1]);cam.updateMatrixWorld()}}}""")
if mode=='sample':
    eye()
    for loc in ['home','roof','beijing','norway']:
        if loc=='roof':e('window.look=[[-1,6.95,23],[3,1.65,29]]')
        else:
            e('window.look=null')
            visit(loc)
        e("hide();clim('snow')");e('frames(36)')
        record(loc,front());shot(mode+'-'+loc)
        if errors:break
    b.close();pw.stop();sys.exit(int(bool(errors)))

def film(label,action):
    folder=work/label
    folder.mkdir(parents=True,exist_ok=True)
    cdp=p.context.new_cdp_session(p)
    ticks=[]
    def handler(ev):
        cdp.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
        ticks.append((ev['metadata']['timestamp'],ev['data']))
    cdp.on('Page.screencastFrame',handler)
    cdp.send('Page.startScreencast',dict(format='jpeg',quality=94,maxWidth=1280,maxHeight=720,everyNthFrame=1))
    e(action)
    cdp.send('Page.stopScreencast')
    cdp.remove_listener('Page.screencastFrame',handler)
    p.wait_for_timeout(150)
    cdp.detach()
    ticks=sorted(dict(ticks).items())
    assert len(ticks)>2
    with (folder/'frames.txt').open('w') as f:
        for i,(t,img) in enumerate(ticks):
            file=str(i)+'.jpg'
            (folder/file).write_bytes(base64.b64decode(img))
            f.write('file '+file+'\nduration %.5f\n'%((ticks[i+1][0]-t) if i+1<len(ticks) else .04))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-i',str(folder/'frames.txt'),'-vf','fps=30,format=yuv420p','-c:v','libx264','-threads','4','-crf','17','-movflags','+faststart',str(out/(label+'.mp4'))],check=True)
    record(label,dict(seconds=ticks[-1][0]-ticks[0][0],frames=len(ticks)))
if mode=='final-light':
    p.set_viewport_size(dict(width=1280,height=720))
    eye()
    p.add_style_tag(content='#game-ui,.wa-hud,.wa-controls,.wa-anchor,.wa-prompt{visibility:hidden!important}')
    e("clim('snow',1210)");e("frames(74)")
    shot('night');record('night',front())
    e("clim('snow',900);g.graphics.set('low')");e("frames(48)")
    shot('tier-low');record('low',front())
    e("clim('snow');g.graphics.set('high')")
    for city in ['beijing','norway']:
        visit(city)
        e("hide();clim('snow');s.pitch=.24")
        e("frames(36)")
        shot('after-'+city);record(city,front())
        film('after-'+city,"()=>new Promise(r=>setTimeout(r,3400))")
    b.close();pw.stop();sys.exit(int(bool(errors)))
if mode.startswith('media'):
    tag='before' if mode.endswith('base') else 'after'
    p.set_viewport_size(dict(width=1280,height=720))
    eye()
    p.add_style_tag(content='#game-ui,.wa-hud,.wa-controls,.wa-anchor,.wa-prompt{visibility:hidden!important}')
    for m in weather:
        e("""m=>{clim(m,900);window.look=m==='snow'?null:[[-8,5,26],[13,6,2]]}""",m)
        e('frames(44)')
        shot(tag+'-'+m);record(m,front())
    if tag=='after':
        for q in tiers:
            e("q=>g.graphics.set(q)",q)
            e("frames(32)")
            shot('tier-'+q);record(q,front())
        e("g.graphics.set('high');clim('snow',1210)");e('frames(35)')
        shot('night');record('night',front())
    e("clim('snow');s.yaw=0;s.pitch=.21");e("frames(42)")
    pan="""async()=>{let start=performance.now(),k=0;
        while(k<1){k=Math.min(1,(performance.now()-start)/5100);s.yaw=-.92*(.5-.5*Math.cos(k*Math.PI));await frames(1)}}"""
    film(tag+'-home',pan)
    e("window.look=[[-1,6.95,23],[3,1.65,29]]");e("frames(30)")
    shot(tag+'-roof')
    film(tag+'-roof',"()=>new Promise(r=>setTimeout(r,3100))")
    if tag=='after':
        e("window.look=[[-8,5,26],[13,6,2]];clim('clear',900)");e("frames(34)")
        film('transition',"""async()=>{for(let m of ['clear','cloudy','mist','rain','rainbow','snow','clear']){
          c.mode=m;const start=performance.now();
          while(performance.now()-start<(m==='clear'?3200:5300))await frames(1)
        }}""")
    e("window.look=null;s.yaw=0")
    for city in ['beijing','norway']:
        visit(city)
        e("hide();clim('snow');s.pitch=.24")
        e("frames(36)")
        shot(tag+'-'+city);record(city,front())
        film(tag+'-'+city,"()=>new Promise(r=>setTimeout(r,3400))")
    b.close();pw.stop();sys.exit(int(bool(errors)))

if mode.startswith('regions'):
    targets=[i for i in sys.argv if i in islands+cities] or (islands if 'home' in mode else cities)
    e("g.graphics.set('medium')")
    for loc in targets:
        visit(loc)
        states={}
        for m in ['clear','cloudy','mist','rain','rainbow','snow']:
            e('m=>clim(m)',m);e('frames(4)')
            states[m]=front()
            assert not e('(a.active?a.stage.renderer:app.renderer).getContext().isContextLost()')
            assert not errors,errors
        if loc in samples+islands:
            e('frames(12)');shot('site-'+loc)
        record(loc,states)
        if loc=='beijing':
            e('a.flight(true)')
            p.keyboard.down("Space")
            e('frames(36)')
            p.keyboard.up("Space")
            assert e('a.flying')
            record('flight',front())
            e('a.flight(false)');e('frames(24)')
        if loc in islands and loc!='home':
            e("()=>{o.enterGate(false)}");e("frames(16)")
    if e("a.active"):
        e("()=>{a.home()}");e("frames(18)")
        record('return',e("({active:a.active,ready:s.ready,meshes:app.scene.children.filter(m=>m.name.startsWith('weather-')).length})"))
    b.close();pw.stop();sys.exit(int(bool(errors)))
if mode=='clone':
    eye()
    e("s.yaw=-1.57;s.pitch=.84;s.arm=4.6;clim('snow')");e("frames(42)")
    landed=e("""async()=>{
        const q=g.snow;
        for(let i=0;i<3;i++){
          s.fire();
          for(let j=0;j<120;j++){
            await frames(1);
            for(const [id,tr] of q.strokes){
              if(id===0||q.t-tr.time>.055)continue;
              const [X,Y,Z]=tr.body.center,w=s.world;
              const base=w.support(X,Z,Y,true,true),height=w.support(X,Z,Y,true);
              const ix=Math.floor(X/3),iz=Math.floor(Z/3),tile=w.definition.snow?.tiles.get(ix+65536*iz);
              const pressure=tile?.pressure?.[Math.round((X-3*ix)*20)+61*Math.round((Z-3*iz)*20)]??0;
              if(pressure>0&&height>base)return {id,X,Z,base,height,pressure,radius:tr.body.radius,frame:j,attempt:i+1}
            }
          }
          s.yaw+=.75;await frames(15)
        }
        return null
    }""")
    record('landed',landed)
    assert landed and not errors
    shot('clone-contact')
    b.close();pw.stop();sys.exit()
if mode=='interactions':
    eye()
    e("clim('snow')");e("frames(45)")
    move(60)
    record("snow",e("probe()"))
    assert e("probe().pack>0")
    e("s.fire()");e('frames(56)')
    record('clone',e("probe()"))
    e("clim('rain',750,1.5)");e("frames(4)")
    record('mix',front())
    assert e("c.weather.cover>0&&c.weather.rain>0&&c.weather.snow>0")
    e("clim('rain')");e("frames(48)")
    record("rain",front())
    record('hits',e("""async()=>{let hits=new Set();
        for(let i=0;i<160;i++){for(let v of app.ctx.U.uBodyRainHits.value)if(v.w>0)hits.add(v.w);await frames(1)}
        return hits.size}"""))
    e("clim('clear',750,1.5)");e("frames(5)")
    record('drying',front())
    assert e("c.weather.wet>.3&&c.weather.cover<.01")
    e("clim('rainbow',0)");e("frames(10)")
    record('nightBow',e("c.weather.rainbow"))
    assert e("c.weather.rainbow===0")
    e("clim('snow');s.teleport([-26.72,.216,12.31])");e("frames(22)")
    record('indoor',front())
    assert e('g.cottage.inside') and not front()['counts']['weather-snow']
    e("s.teleport([1.5,0,17]);s.velocity=[0,0,0]");e("frames(24)")
    assert front()['counts']['weather-snow']
    e("""()=>{for(let z=-150;z<=150;z+=5)for(let x=-150;x<=150;x+=5){
       const f=s.world.fluid(x,z);if(f!==null&&f>(s.world.terrain(x,z)??-999)+1){
         window.look=[[x,f-.7,z],[x+5,f-.4,z-6]];return
       }}throw Error('no water')}""")
    e("frames(12)");record('underwater',front())
    assert not front()['counts']['weather-snow']
    e("clim('rain')");e("frames(10)");record('diveRain',front())
    assert not any(front()['counts'].values())
    e("window.look=null;clim('clear')");e("frames(25)")
    record('surface',front())
    b.close();pw.stop();sys.exit(int(bool(errors)))

if mode.startswith('ui'):
    for where in ['home','beijing']:
        if where!='home':visit(where)
        e("clim('snow')");e('frames(40)')
        for w,h in [(390,844),(844,390)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.keyboard.press('8' if w==390 else 'F2')
            if w!=390:p.locator('[data-act=sky]:visible').first.tap(timeout=8000)
            menu=p.locator('[data-weather]:visible').first
            for name in ['rain','snow']:
                menu.select_option(name,timeout=8000)
                assert e('c.mode')==name
            p.locator('[data-act=resume]:visible').last.tap()
            p.wait_for_function("g.state==='play'")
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
