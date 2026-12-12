"""Invoke via qa-glass-isles.py --gardens --capture before|after --preset high."""
import base64,json,sys,subprocess,time
phase=sys.argv[sys.argv.index('--capture')+1]
quality=sys.argv[sys.argv.index('--preset')+1]
out=root/'qa/evidence/glass-gardens'/phase
out.mkdir(parents=True,exist_ok=True)
if '--paired' in sys.argv:
    out=out/('paired-'+str(repeat+1))
    out.mkdir(exist_ok=True)
views={
'palace':[[0,24,162,0,15,-18],[-1,3,91,-6,9,16],[1,6,61,-10,10,2],[39,10,49,4,18,-4],[13,6.5,30,36,11,15],[9,3.6,43,13,3,41],[4,5.7,38,14,8,6],[26,10.36,-20.6,50,12.74,-21],[0,11,2,0,15,-34],[36,6.63,32.7,30,6.32,22],[84,6,47,66,8,21],[64,94,96,0,4,6]],
'cliff':[[28,28,144,7,11,-7],[-1,3,91,12,11,2],[1,5.4,49,44,13,18],[59,11,30,62,23,0],[111,23,30,66,19,-7],[84,4.3,28,79,7,11],[62,12.2,9,62,15,-10],[-4,8,18,-42,6,-4],[-14,4.6,17,-24,3.6,11],[-51,5,59,-14,5,31],[29,4,45,58,7,36],[-45,86,114,4,3,-6]]}
page.evaluate("""()=>{performance.setResourceTimingBufferSize(8000);__homeCalib.setInstantExposure(true);window.clock=m=>{a.director.mode='clear';a.director.setTime(m);a.director.update(a.director.weather.time+180);frame();frame()};}""")
rows=[]
for key,group in views.items():
    page.evaluate('clock(944)')
    start=time.monotonic()
    page.evaluate('id=>enter(id)','crystal-palace' if key=='palace' else 'cliff-house')
    page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
    latency=round((time.monotonic()-start)*1000)
    print(key,quality,latency,flush=True)
    page.evaluate("v=>shot(v)",group[2])
    if '--matrix' in sys.argv:
        page.wait_for_timeout(180)
    if '--still' not in sys.argv and '--movie' not in sys.argv:
        stats=page.evaluate("""async v=>{
          const samples=[],calls=[],tris=[],r=a.renderer,gl=r.getContext();
          const pixel=new Uint8Array(4);
          for(let i=-35;i<100;i++){
            eye=move(v[0]+2*Math.sin(i*.05),v[1],v[2]);look=move(...v.slice(3));
            await new Promise(resolve=>requestAnimationFrame(resolve));
            const t=performance.now();r.info.reset();frame();
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            if(i>=0){samples.push(performance.now()-t);calls.push(r.info.render.calls);tris.push(r.info.render.triangles)}
          }
          const q=(a,k=.5)=>a.sort((x,y)=>x-y)[Math.ceil(a.length*k)-1];
          return {p50:q(samples),p95:q(samples,.95),calls:q(calls),triangles:q(tris),density:a.ctx.U.uGrassDensity.value,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],samples}
        }""",group[2])
        stats.update(page.evaluate('''()=>{
            const d=site.build.root.getObjectByName('Botanical layers');
            const leaf=d?d.children.filter(c=>c.visible).map(c=>[c.name,c.count]):[];
            const high=performance.getEntriesByType('resource').some(e=>e.name.includes('canopy-high.webp'));
            const points=[[-44,9],[-23,9],[0,9],[-47,-12],[-31,-12],[-12,-12],[6,-12]];
            const levels=m.id==='cliff-house'?points.map(([x,z])=>s.world.fluid(m.center[0]+x,m.center[1]+z)):[];
            return {leaf,high,levels,water:a.pipeline.waters.length,entry:document.querySelector('script[type=module]').src.split('/').pop()};
        }'''))
        if phase=='after':
            assert stats['leaf']
            assert stats['high']==(quality in ('high','ultra')),(quality,stats['high'])
        if key=='cliff':assert len(stats['levels'])==7 and all(abs(y-3.26)<.001 for y in stats['levels'])
        rows.append(dict(island=key,loadMs=latency,**stats))
        print({k:v for k,v in rows[-1].items() if k not in ('samples','leaf','levels')},flush=True)
        (out/(quality+'.json')).write_text(json.dumps(rows,indent=2))
    if quality=='high' and '--bench' not in sys.argv and '--movie' not in sys.argv:
        for light,minute in [('day',944),('dusk',1070),('night',1320)]:
            if light=='dusk':
                minute=page.evaluate('''()=>{let lo=900,hi=1100;for(let i=0;i<8;i++){const t=Math.floor((lo+hi)*.5);clock(t);if(a.ctx.U.uDaylight.value>.48)lo=t;else hi=t}return lo}''')
            page.evaluate('clock',minute)
            print(light,page.evaluate('a.ctx.U.uDaylight.value'),flush=True)
            for i,cam in enumerate(group):
                data=page.evaluate('v=>shot(v)',cam)
                (out/f'{key}-{light}-{i}.jpg').write_bytes(base64.b64decode(data))
                assert not errors,errors[:1]
            if '--quick' in sys.argv:break
    if '--movie' in sys.argv:
        # Continuous camera moves rendered by the game at a fixed simulation step.
        clips={
          'palace':[
            (944,[19,23,143,0,14,5],[9,12,108,0,12,2]),
            (944,[1,6,61,-10,10,2],[0,6.8,41,-2,12,1]),
            (944,[9,3.79,44,16,3.4,41],[15,3.65,44,23,3.34,41]),
            (944,[21,10.2,-20,49,12,-21],[33,9.87,-20,49,11,-21]),
            (1320,[42,10,50,4,17,-4],[32,8,42,6,16,-4]),
            (1320,[1,12,-3,0,14,-36],[-1,10,-13,0,15,-36])],
          'cliff':[
            (944,[40,26,145,9,11,0],[13,16,108,11,12,0]),
            (944,[-50,6,60,-18,6,27],[-32,7,49,-7,7,26]),
            (944,[-9,7.9,18,-39,6,-4],[-19,5.5,18,-42,6,1]),
            (944,[62,9,35,62,23,0],[62,12.6,15,62,19,3]),
            (944,[62,12.7,10,62,15,-11],[62,12.4,1,62,14,-11]),
            (1320,[28,24,129,15,12,-4],[45,19,104,28,12,-4])]}
        movie=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-an','-vcodec','libx264','-threads','4','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out.parent/(key+'.mp4'))],stdin=subprocess.PIPE)
        for idx,(minute,start,end) in enumerate(clips[key]):
            page.evaluate('clock',minute)
            page.evaluate('v=>shot(v)',start)
            for i in range(72):
                data=page.evaluate('''([src,dst,u])=>{
                    const t=u*u*(3-2*u);
                    const v=src.map((x,i)=>x+(dst[i]-x)*t);
                    eye=move(...v.slice(0,3));look=move(...v.slice(3));a.step(1/48);a.step(1/48);
                    return a.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
                }''',[start,end,i/71])
                movie.stdin.write(base64.b64decode(data))
            print(key,'clip',idx,flush=True)
        movie.stdin.close()
        assert movie.wait()==0
    page.evaluate("()=>{eye=null;o.enterGate(false);frame();if(site.hasTerrain)throw Error('release')}")
    if '--matrix' in sys.argv:
        rows[-1]['returnWater']=page.evaluate('a.pipeline.waters.length')
        (out/(quality+'.json')).write_text(json.dumps(rows,indent=2))


if '--reference' in sys.argv:
    page.evaluate("""map=>{
        const n=Math.sin(map.yaw),c=Math.cos(map.yaw);
        const point=(x,y,z)=>[map.center[0]+c*x+n*z,y-.38,map.center[1]-n*x+c*z];
        const island=o.islands.outer.find(i=>i.map.id==='atlantis');
        window.atlantis=async v=>{
            clock(944);eye=point(...v.slice(0,3));look=point(...v.slice(3));
            a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();
            const [x,,z]=eye;s.teleport([x,island.bed(x,z)??12,z]);
            for(let n=0;n<2200;n++){
                o.syncSea(x,z);await new Promise(done=>setTimeout(done,24));
                if(n>32&&island.skyline.coverage.value===1&&!island.queue.length&&!island.pending.size&&!island.dirty)break;
            }
            if(!island.manifest||island.pending.size||island.queue.length)throw Error('Atlantis streaming');
            for(let i=0;i<14;i++)frame();
            return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
        };
    }""",json.loads((root/'src/home/islands/atlantis/placement.json').read_text()))
    for i,v in enumerate([[20,25,245,-15,10,224],[14,9,217,-17,6.8,190],[8,7.55,469,24,5.7,463],[31,12,232,51,10,220]]):
        data=page.evaluate('atlantis',v)
        (out/f'atlantis-{i}.jpg').write_bytes(base64.b64decode(data))
        print('Atlantis',i,flush=True)

