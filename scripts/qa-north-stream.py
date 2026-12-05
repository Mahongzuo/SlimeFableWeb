"""Repeatable north traversal. A new Chrome process and isolated save per cold run."""
import argparse, json, runpy, time, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence/north-stream'
probe=runpy.run_path(str(ROOT/'scripts/qa-harbor-meadow-perf.py'))
CHROME=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist']
PATH=[[23,140],[23,222],[0,242],[-45,242],[-86,242],[-46,282],[0,282]]
SETUP="""()=>{
 window.go=(x,z,yaw=0)=>{const y=s.world.support(x,z,Infinity,true)??0;s.teleport([x,y,z]);
 window.view=[[x+1.5,y+1.6,z-3],[x-4+14*Math.sin(yaw),y+1,z-3+10*Math.cos(yaw)]]};
 window.mem=()=>[a.renderer.info.memory.geometries,a.renderer.info.memory.textures,a.renderer.info.programs.length,
 performance.memory?.usedJSHeapSize,g.preserves.chunks.size,g.preserves.wildlife.filter(w=>w.model.current?.ready).length];
 window.stats={};for(let [obj,k] of [[a.pipeline,'renderMirror'],[a.renderer,'compile'],[a.pipeline,'warmupTick']]){
 let f=obj[k];obj[k]=function(...args){let t=performance.now();try{return f.apply(this,args)}finally{
 stats[k]=(stats[k]||0)+performance.now()-t;if(k==='compile'&&args[0]===a.scene)stats.full=1}}}
 a.director.setTime(780);a.director.mode='clear';a.director.update(a.director.weather.time+80);
 go(23,140);step(40);gl.finish();
 return [document.querySelector('script[type=module]').src,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
 !!gl.getExtension('KHR_parallel_shader_compile'),gl.drawingBufferWidth,gl.drawingBufferHeight]
}"""
TRACE="""async path=>{let out=[],prev;for(let j=1;j<path.length;j++){
 let [x,z]=path[j-1],[xx,zz]=path[j],n=Math.ceil(Math.hypot(xx-x,zz-z)*2);
 for(let i=0;i<n;i++){await new Promise(requestAnimationFrame);let t=performance.now(),u=i/n,X=x+(xx-x)*u,Z=z+(zz-z)*u;
 go(X,Z);stats={};let k=a.renderer.info.programs.length;step();
 out.push([performance.now()-t,prev?t-prev:0,X,Z,stats.renderMirror||0,stats.compile||0,stats.warmupTick||0,
 a.renderer.info.programs.length-k,stats.full||0].map(v=>+v.toFixed(2)));prev=t}}
 return out}"""
SETTLE="""async ([x,z,yaw])=>{go(x,z,yaw);for(let i=0;i<150;i++){await new Promise(requestAnimationFrame);step()}
 gl.finish();let out=[];for(let i=0;i<9;i++){let t=performance.now();step(12);gl.finish();out.push((performance.now()-t)/12)}
 return {ms:out,mem:mem(),coverage:g.preserves.wildlife.map(w=>[w.key,w.model.sprite.weight,!!w.model.current?.ready]),
 batches:[...g.preserves.chunks.values()].map(group=>group.children.filter(o=>o.visible).length)}}"""
def summary(rows):
    v=sorted(r[0] for r in rows)
    return dict(median=statistics.median(v),p95=v[int(.95*len(v))],p99=v[int(.99*len(v))],worst=max(v),
                over33=sum(t>33.3 for t in v),full=sum(r[-1] for r in rows),interval99=sorted(r[1] for r in rows)[int(.99*len(v))])

def totals():
    def stats(values):
        v=sorted(values)
        return dict(n=len(v),median=statistics.median(v),p99=v[int(.99*len(v))],
                    worst=v[-1],over33=sum(t>33.3 for t in v))
    result={}
    for label in ['before','after']:
        runs=[json.loads((OUT/f'{label}-{i}.json').read_text(encoding='utf8')) for i in range(1,4)]
        assert all(not r['errors'] and r['preset']=='high' and r['build'][-2:]==[1920,1080] for r in runs)
        data=result[label]=dict(build=runs[0]['build'][0].split('/')[-1],
            startupSeconds=statistics.median(r['startSeconds'] for r in runs),
            wetlandMs=statistics.median(statistics.median(r['views']['wetland']['ms']) for r in runs),
            turnWorkMs=stats(t for r in runs for t in r['turn']))
        for leg in ['first','back','again','all']:
            segments=[v['frames'] for r in runs for k,v in r['route'].items() if leg in (k,'all')]
            data[leg]=dict(workMs=stats(row[0] for rows in segments for row in rows),
                intervalMs=stats(row[1] for rows in segments for row in rows[1:]),
                fullSceneFrames=sum(row[-1] for rows in segments for row in rows))
    (OUT/'totals.json').write_text(json.dumps(result,indent=2),encoding='utf8')
def run(w,base,label,num,preset):
    b=w.chromium.launch(channel='chrome',headless=True,args=CHROME)
    errors=[]
    t=time.perf_counter()
    p=probe['open_case'](b,base+'/?dynres=0','current',preset,[1920,1080],errors)
    result=dict(startSeconds=time.perf_counter()-t,build=p.evaluate(SETUP),errors=errors,preset=preset,chrome=CHROME,
                columns='work interval x z mirror compile warmup programDelta fullSceneCompile',route={},views={})
    print(label,num,result['startSeconds'],result['build'],flush=True)
    file=OUT/f'{label}-{num}.json'
    for name,path in [('first',PATH),('back',PATH[::-1]),('again',PATH)]:
        rows=p.evaluate(TRACE,path)
        result['route'][name]=dict(summary=summary(rows),frames=rows,mem=p.evaluate('mem()'))
        print(name,summary(rows),flush=True)
        file.write_text(json.dumps(result),encoding='utf8')
    for name,pos in [('wetland',[8,235,0]),('sign',[23,142,0]),('redwoods',[-79,239,0]),('bamboo',[-47,278,0]),('water',[0,242,2.2])]:
        if num!=1 and name!='wetland':continue
        view=p.evaluate(SETTLE,pos)
        result['views'][name]=view
        print(name,round(statistics.median(view['ms']),2),view['mem'],flush=True)
        if num==1:p.screenshot(path=OUT/f'{label}-{name}.jpg',quality=91)
    result['turn']=p.evaluate("""async()=>{let frames=[];for(let i=0;i<160;i++){await new Promise(requestAnimationFrame);
      go(8,235,i*.09);let t=performance.now();step();frames.push(performance.now()-t)}return frames}""")
    file.write_text(json.dumps(result),encoding='utf8')
    b.close()
    assert not errors,errors
def winter(w,base):
    b=w.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    class English:
        def new_context(self,**kwargs):
            ctx=b.new_context(**kwargs)
            ctx.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
            return ctx
    errors=[]
    p=probe['open_case'](English(),base+'/','current','high',[2475,1005],errors)
    build=p.evaluate(SETUP.replace("mode='clear'","mode='snow'"))
    p.keyboard.press('F3')
    p.evaluate("""async()=>{go(23.3,142);view=[[24.2,2,139.1],[15,1.1,149.1]];
      for(let i=0;i<150;i++){await new Promise(requestAnimationFrame);step()}}""")
    p.screenshot(path=OUT/'winter-sign.jpg',quality=94)
    rows=p.evaluate(TRACE,PATH[:3])
    report=dict(build=build,summary=summary(rows),frames=rows,errors=errors,
                weather=p.evaluate('a.director.weather'),buffer=p.evaluate('[gl.drawingBufferWidth,gl.drawingBufferHeight]'))
    (OUT/'winter.json').write_text(json.dumps(report),encoding='utf8')
    print(report['summary'],errors,flush=True)
    b.close()
    assert not errors,errors

def comparison():
    from PIL import Image,ImageDraw,ImageFont
    sheet=Image.new('RGB',(1464,2232),'#15252c')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype('msyh.ttc',24)
    for col,title in enumerate(['优化前','优化后']):
        draw.text((16+728*col,10),title,font=font,fill='#fff6d9')
    for row,(key,title) in enumerate([('sign','北行路牌'),('wetland','芦影沼泽'),('water','栈道与倒影'),('redwoods','原始森林'),('bamboo','青竹溪谷')]):
        y=52+row*435
        for col,stage in enumerate(['before','after']):
            with Image.open(OUT/f'{stage}-{key}.jpg') as shot:
                sheet.paste(shot.resize((720,405),Image.Resampling.LANCZOS),(8+728*col,y))
        draw.text((12,y+404),title,font=ImageFont.truetype('msyh.ttc',18),fill='#d1e9ea')
    sheet.save(OUT/'comparison.jpg',quality=93)

def extra(w,base):
    b=w.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    errors=[]
    p=probe['open_case'](b,base+'/?dynres=0','current','high',[1920,1080],errors)
    result=dict(build=p.evaluate(SETUP.replace('go(23,140)','go(23,100)')),errors=errors,cycles=[])
    result['approach']=p.evaluate(TRACE,[[23,100],[23,141]])
    print('approach',summary(result['approach']),flush=True)
    file=OUT/'gameplay.json'
    def save():file.write_text(json.dumps(result,indent=2),encoding='utf8')
    p.evaluate("()=>{go(23,141);view=null;s.yaw=Math.PI;step(8)}")
    p.keyboard.down('w')
    try:
        result['walk']=p.evaluate("""async()=>{const rows=[];let last=performance.now();
          const trail=z=>23+3.85*Math.sin((z-142)*Math.PI/20)+.8*Math.sin((z-142)*Math.PI/10);
          for(let i=0;i<1850&&s.position[2]<223;i++){
            await new Promise(requestAnimationFrame);let [x,y,z]=s.position;
            s.yaw=Math.atan2(x-trail(z+1.3),-1.3);let t=performance.now();step();
            rows.push([x,y,z,performance.now()-t,t-last,s.grounded]);last=t;
          }return rows}""")
    finally:p.keyboard.up('w')
    print('walk',len(result['walk']),result['walk'][-1],flush=True);save()
    p.screenshot(path=OUT/'walk.jpg',quality=90)
    session=p.context.new_cdp_session(p)
    for i in range(4):
        row=[]
        for x,z in [(8,235),(0,40)]:
            p.evaluate("""async ([x,z])=>{go(x,z);for(let i=0;i<190;i++){await new Promise(requestAnimationFrame);step()}}""",[x,z])
            session.send('HeapProfiler.collectGarbage')
            row.append([p.evaluate('mem()'),session.send('Runtime.getHeapUsage')['usedSize'],p.evaluate('a.pipeline.stream.jobs.length')])
        result['cycles'].append(row);save();print('resources',row,flush=True)
    p.evaluate("()=>{go(8,235);step(5)}")
    p.wait_for_function("()=>{step();return g.preserves.wildlife.find(w=>w.id==='ranch-grey-heron').model.current?.tier==='near'&&!a.pipeline.stream.jobs.length}",timeout=90000)
    p.screenshot(path=OUT/'birds.jpg',quality=92)
    result['motion']=p.evaluate("""()=>{
      step(40);const bird=g.preserves.wildlife.find(w=>w.id==='ranch-grey-heron'),bones=[];
      bird.model.current.model.group.traverse(o=>{if(o.isBone)bones.push(o)});
      const reeds=g.preserves.chunks.get('marsh').getObjectByName('grove-reeds');
      const mat=Array.isArray(reeds.material)?reeds.material[0]:reeds.material;
      const uniforms=a.renderer.properties.get(mat).uniforms;
      const snap=()=>[bird.x,bird.z,bones.map(o=>o.quaternion.toArray()),uniforms?.preserveTime?.value,a.pipeline.reflFrame];
      const before=snap();step(24);const after=snap();
      return {bones:bones.length,animated:JSON.stringify(before[2])!==JSON.stringify(after[2]),wind:[before[3],after[3]],
       moving:[before.slice(0,2),after.slice(0,2)],reflection:[before[4],after[4]],support:s.world.support(8,235,Infinity,true)}
    }""");save()
    p.evaluate("()=>{window.l=g.save.data.life;window.wild=g.preserves.wildlife.find(w=>w.id==='ranch-zebra');l.bag['crop-wheat']=1;go(wild.x,wild.z);step(3);g.interact()}")
    p.keyboard.press('f')
    result['gift']=p.evaluate("l.home.ranch.discovered.includes('ranch-zebra')&&!g.preserves.wildlife.includes(wild)")
    save();print(result['motion'],result['gift'],errors,flush=True)
    assert result['walk'][-1][2]>220 and result['gift'] and not errors
    assert all(row[1][0][4:]==[0,0] and not row[1][2] for row in result['cycles'])
    assert result['motion']['wind'][1]>result['motion']['wind'][0]
    assert result['motion']['reflection'][1]>result['motion']['reflection'][0]
    assert result['motion']['animated'] or result['motion']['moving'][0]!=result['motion']['moving'][1]
    b.close()

def timing(w,base,old):
    # Reverse page creation order and force completion with one pixel read per
    # batch. Pipeline CPU includes driver backpressure, not isolated GPU time.
    b=w.chromium.launch(channel='chrome',headless=True,args=CHROME)
    errors=[];pages={}
    report=dict(errors=errors,columns='totalMs pipelineSubmitMs outsidePipelineMs finalReadMs triangles calls')
    for key,url in [('after',base),('before',old)]:
        p=pages[key]=probe['open_case'](b,url+'/?dynres=0','current','high',[1920,1080],errors)
        report[key]=dict(build=p.evaluate(SETUP),settled=p.evaluate(SETTLE,[8,235,0]),samples=[])
        p.evaluate("""()=>{
          const render=a.pipeline.render, pixel=new Uint8Array(4);
          let submit=0;
          a.pipeline.render=function(...args){let t=performance.now();try{return render.apply(this,args)}
            finally{submit+=performance.now()-t}};
          const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          window.batch=()=>{step(6);sync();submit=0;let t=performance.now(),tri=0,calls=0;
            for(let i=0;i<60;i++){step();tri+=a.renderer.info.render.triangles;calls+=a.renderer.info.render.calls}
            let end=performance.now();sync();let done=performance.now();
            return [done-t,submit,end-t-submit,done-end,tri,calls].map(x=>x/60)};
        }""")
    for i in range(16):
        for key in (['after','before'] if i%2==0 else ['before','after']):
            report[key]['samples'].append(pages[key].evaluate('batch()'))
    for key,p in pages.items():
        report[key]['glError']=p.evaluate('gl.getError()')
        print(key,list(map(statistics.median,zip(*report[key]['samples']))),flush=True)
        session=p.context.new_cdp_session(p)
        session.send('Profiler.enable')
        session.send('Profiler.start')
        p.evaluate('()=>{batch();batch();batch()}')
        profile=session.send('Profiler.stop')['profile']
        session.detach()
        report[key]['hotspots']=[
            [node.get('hitCount',0),node['callFrame']['functionName'],
             node['callFrame']['url'].split('/')[-1][:80],node['callFrame']['lineNumber'],node['callFrame']['columnNumber']]
            for node in sorted(profile['nodes'],key=lambda n:-n.get('hitCount',0))[:40]]
    (OUT/'timing.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    b.close()
    assert not errors and not any(report[k]['glError'] for k in pages),report

def isolate(p):
    # Toggle only the north mirror reuse and grove visibility tests, leaving
    # distance fades, plant placements, sun, weather and camera unchanged.
    p.evaluate(SETTLE,[8,235,0])
    rows=p.evaluate("""()=>{
      const pipe=a.pipeline,mirror=pipe.mirrorDue,groves=pipe.prepareGroves;
      const pixel=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const all={intersectsSphere:()=>true},out=[];
      try{
        for(let i=0;i<8;i++)for(let j=0;j<4;j++){
          const mask=(i%2?3-j:j),reuse=!!(mask&1),cull=!!(mask&2);
          pipe.mirrorDue=reuse?mirror:()=>mirror.call(pipe,false);
          pipe.prepareGroves=cull?groves:(cam,view,level,dt)=>groves(cam,all,level,dt);
          g.preserves.lastView.identity();step(6);sync();
          let t=performance.now(),tri=0,calls=0,reflections=0;
          for(let k=0;k<48;k++){
            const last=pipe.reflFrame;step();if(last!==pipe.reflFrame)reflections++;
            tri+=a.renderer.info.render.triangles;calls+=a.renderer.info.render.calls;
          }
          sync();out.push({reuse,cull,ms:(performance.now()-t)/48,tri:tri/48,calls:calls/48,reflections});
        }
      }finally{
        pipe.mirrorDue=mirror;pipe.prepareGroves=groves;g.preserves.lastView.identity();step();
      }
      return out;
    }""")
    (OUT/'isolate.json').write_text(json.dumps(rows,indent=2),encoding='utf8')

def matched(w,base,old):
    # Alternate whole legs, leaving the other page's game loop paused. This
    # controls for machine load but shares driver caches, unlike the cold runs.
    b=w.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    errors=[];pages={};data=dict(errors=errors,columns='work interval x z mirror compile warmup programDelta fullSceneCompile')
    for key,url in [('before',old),('after',base)]:
        p=pages[key]=probe['open_case'](b,url+'/?dynres=0','current','high',[1920,1080],errors)
        data[key]=dict(build=p.evaluate(SETUP),route={})
    for i,(leg,path) in enumerate([('first',PATH),('back',PATH[::-1]),('again',PATH)]):
        for key in (['before','after'] if i%2==0 else ['after','before']):
            p=pages[key]
            rows=p.evaluate(TRACE,path)
            data[key]['route'][leg]=dict(summary=summary(rows),frames=rows)
            print(key,leg,summary(rows),flush=True)
            (OUT/'matched.json').write_text(json.dumps(data),encoding='utf8')
    p=pages['after']
    isolate(p)
    data['quality']=[]
    for preset in ['low','medium','high','low','high']:
        p.evaluate('q=>g.graphics.set(q)',preset)
        p.evaluate(SETTLE,[8,235,0])
        data['quality'].append([preset,p.evaluate('''()=>[mem(),a.pipeline.reflRT.width,
          a.pipeline.reflValid,a.pipeline.stream.jobs.length,gl.getError()]''')])
    print('quality',data['quality'],errors,flush=True)
    (OUT/'matched.json').write_text(json.dumps(data),encoding='utf8')
    assert all(v[2] and v[4]==0 for _,v in data['quality'])
    b.close()
    assert not errors,errors

def controlled(w,base,old):
    # Keep each cold run in its own process and alternate which version goes first.
    for i in range(3):
        cases=[('before',old),('after',base)]
        for label,url in (cases if i%2==0 else reversed(cases)):
            run(w,url,label,i+1,'high')
    totals()
    comparison()
    timing(w,base,old)

def paired(w,base,old):
    # Alternate settled measurements in a single browser to reduce scheduling and clock drift.
    b=w.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    pages={};errors=[];report={'errors':errors}
    for key,url in [('before',old),('after',base)]:
        p=pages[key]=probe['open_case'](b,url+'/?dynres=0','current','high',[1920,1080],errors)
        report[key]=dict(build=p.evaluate(SETUP),settled=p.evaluate(SETTLE,[8,235,0]),samples=[])
    for i in range(12):
        for k in (['before','after'] if i%2==0 else ['after','before']):
            v=pages[k].evaluate("""()=>{step(5);gl.finish();let t=performance.now(),tri=0,calls=0;
              for(let i=0;i<36;i++){step();tri+=a.renderer.info.render.triangles;calls+=a.renderer.info.render.calls}
              gl.finish();return [(performance.now()-t)/36,tri/36,calls/36]}""")
            report[k]['samples'].append(v)
    for k,p in pages.items():
        print(k,[statistics.median(col) for col in zip(*report[k]['samples'])])
        p.evaluate(SETTLE,[0,242,2.2])
        report[k]['willow']=p.evaluate('''()=>({camera:a.camera.position.toArray(),
          trees:g.preserves.layouts.get('marsh').find(v=>v.asset==='nature-willow').sprites.map(o=>[o.x,o.z,o.weight]),
          batches:g.preserves.chunks.get('marsh').children.filter(o=>o.name==='grove-nature-willow').map(o=>[o.count,o.visible])})''')
    (OUT/'paired.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    b.close()
    assert not errors,errors

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('directory',type=Path)
    parser.add_argument('label')
    parser.add_argument('--runs',type=int,default=3)
    parser.add_argument('--preset',default='high')
    parser.add_argument('--compare',type=Path)
    parser.add_argument('--adapter-luid',help='Optional Windows Chrome adapter, high,low in decimal')
    args=parser.parse_args()
    if args.adapter_luid:CHROME.append('--use-adapter-luid='+args.adapter_luid)
    if args.label=='controlled':OUT=OUT/'controlled'
    OUT.mkdir(parents=True,exist_ok=True)
    if args.label=="totals":totals();raise SystemExit
    if args.label=="comparison":comparison();raise SystemExit
    server=probe['serve'](args.directory.resolve())
    try:
        with sync_playwright() as w:
            base=f'http://127.0.0.1:{server.server_port}'
            if args.compare:
                old=probe['serve'](args.compare.resolve())
                try:
                    compare={'matched':matched,'timing':timing,'paired':paired,'controlled':controlled}[args.label]
                    compare(w,base,f'http://127.0.0.1:{old.server_port}')
                finally:old.shutdown()
            elif args.label=='winter':winter(w,base)
            elif args.label=='gameplay':extra(w,base)
            elif args.label=='delayed':
                suite=runpy.run_path(str(ROOT/'scripts/qa-preserve-foliage.py'))
                suite['game'].OUT=OUT
                browser=w.chromium.launch(channel='chrome',headless=True,args=['--use-gl=angle','--ignore-gpu-blocklist'])
                suite['traverse'](browser,base)
                browser.close()
            else:
                for i in range(1,args.runs+1):run(w,base,args.label,i,args.preset)
    finally:server.shutdown()
