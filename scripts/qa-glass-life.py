"""Run with qa-glass-isles.py --life (isolated headless game)."""
import json,base64,sys,subprocess
if '--merged' in sys.argv:
    out=out/'merged'
    out.mkdir(exist_ok=True)
views={
 'crystal-palace':[[23,3.57,59,26,3.91,52],[14,3.4,51,21,3.6,54],[9,3.6,43,13,3,41],[13,2.82,56.9,16,3,55.6],[1,6,61,-10,10,2],[32,10,72,25,6,39]],
 'cliff-house':[[47,3.62,39,50,4.2,28],[84,4.3,28,79,7,11],[73,2.82,36,70,3.1,31],[38,5,45,49,6,20],[1,5.4,49,44,13,18],[16,18,73,48,9,18]]}
page.evaluate("()=>{__homeCalib.setInstantExposure(true);a.director.mode='clear';a.director.setTime(944);a.director.update(a.director.weather.time+180);frame();frame()}")
rows=[]
def reel(tag):
    stream=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-an','-vcodec','libx264','-threads','3','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out/(tag+'.mp4'))],stdin=subprocess.PIPE)
    for section in range(2):
        for i in range(72 if section==0 else 120):
            data=page.evaluate("""([palace,section,i,subjectIndex])=>{
              const t=i/72;
              if(!section){
                const x=palace?21+4*t:44+4*t;
                eye=move(x,3.46+.59*t,palace?59.6:39.5);
                look=move(x+2.2,4.17+.75*t,palace?52:27);
              }else{
                if(i===0){
                  const actor=site.build.root.getObjectByName('person-guest-'+subjectIndex);
                  window.subject=actor.userData.motion;
                }
                const {x,z,lane}=subject,y=lane[1];
                if(i===24)s.teleport(move(x,y+.03,z+1.9));
                if(i===85)s.teleport(move(x+8,y+.04,z));
                eye=move(x+1.3-.42*t,y+1.45,z+3.85);
                look=move(x,y+1.1,z);
              }
              a.step(1/48);a.step(1/48);
              return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
            }""",[tag=='palace',section,i,index])
            stream.stdin.write(base64.b64decode(data))
    stream.stdin.close()
    assert stream.wait()==0
for key,group in views.items():
    data=page.evaluate('id=>enter(id)',key)
    page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady&&site.build.root.userData.nurseryReady&&site.build.root.userData.headlandReady!==false")
    tag='palace' if key=='crystal-palace' else 'cliff'
    page.evaluate("""v=>{s.teleport(move(...v));for(let i=0;i<20;i++)frame()}""",[23.95,2.44,57] if tag=='palace' else [48.1,2.44,36.4])
    player_view=[22.6,3.89,60.8,25.2,3.59,53] if tag=='palace' else [46,4.15,40.2,50.4,3.78,31.4]
    (out/f'{tag}-grass.jpg').write_bytes(base64.b64decode(page.evaluate('v=>shot(v)',player_view)))
    for i,v in enumerate(group):
        img=page.evaluate('v=>shot(v)',v)
        (out/f'{tag}-{i}.jpg').write_bytes(base64.b64decode(img))
        assert not errors,errors[:1]
    data.update(page.evaluate("""()=>{
      const b=site.build,fields=a.ctx.grassField.native.filter(f=>Math.abs(f.surface.area.min[0]-m.center[0])<130&&Math.abs(f.surface.area.min[1]-m.center[1])<90);
      return {fields:fields.length,flowers:fields.reduce((n,f)=>n+f.count,0),tufts:fields.reduce((n,f)=>n+f.group.userData.activeTufts,0),foot:a.ctx.U.uSlimePos.value.toArray(),plants:b.root.getObjectByName('Island nursery').children.map(c=>[c.name,c.count]),actors:b.root.children.filter(c=>c.name.startsWith('person-')).length}
    }"""))
    print(tag,data,flush=True)
    assert data['fields']==4 and data['flowers']>1000 and data['foot'][3]>0
    expected=(50,25) if '--original-roster' in sys.argv else (36,32)
    assert data['actors']==expected[0 if tag=='palace' else 1]
    index=3 if tag=='palace' else (11 if '--original-roster' in sys.argv else 14)
    page.evaluate("""i=>{
      window.guest=site.build.root.getObjectByName('person-guest-'+i);
      window.walk=guest.userData.motion;
      window.guideShot=()=>[walk.x+.2,walk.lane[1]+1.35,walk.z+3.75,walk.x,walk.lane[1]+1,walk.z];
      shot(guideShot());s.teleport(move(walk.x,walk.lane[1]+.03,walk.z+1.83));
    }""",index)
    data['sequence']=[]
    for label,frames in [('hello',45),('watch',46),('resume',43)]:
        row=page.evaluate("""([label,n])=>{
          if(label==='resume')s.teleport(move(walk.x+7,walk.lane[1]+.02,walk.z));
          for(let i=0;i<n;i++)frame();
          const image=shot(guideShot());
          return {image,state:walk.state,wave:walk.wave,x:walk.x,z:walk.z,speed:walk.speed,feet:s.position}
        }""",[label,frames])
        (out/f'{tag}-{label}.jpg').write_bytes(base64.b64decode(row.pop('image')))
        print(label,row,flush=True)
        data['sequence'].append(row)
    assert [r['state'] for r in data['sequence']]==['greet','watch','walk']
    assert data['sequence'][0]['wave']>.7 and data['sequence'][-1]['speed']>.5
    rows.append(data)
    if '--reel' in sys.argv:
        page.evaluate("()=>{s.teleport(move(0,1.13,96));frame()}")
        reel(tag)
    if '--perf' in sys.argv:
        for preset in ('high','low'):
            sample=page.evaluate("""async ([quality,v])=>{
              g.graphics.set(quality);
              s.teleport(move(v[0],2.44,v[2]));shot(v);
              const gl=a.renderer.getContext(),pixel=new Uint8Array(4),ms=[],counts=[],triangles=[];
              for(let i=-20;i<60;i++){
                eye=move(v[0]+.9*Math.sin(i*.06),v[1],v[2]);
                await new Promise(r=>requestAnimationFrame(r));
                const start=performance.now();
                a.renderer.info.reset();frame();
                gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                if(i>=0){
                  ms.push(performance.now()-start);
                  counts.push(a.renderer.info.render.calls);triangles.push(a.renderer.info.render.triangles);
                }
              }
              const q=(arr,f=.5)=>arr.sort((u,v)=>u-v)[Math.ceil(arr.length*f)-1];
              return {quality,median:q(ms),p95:q(ms,.95),calls:q(counts),triangles:q(triangles),grass:a.ctx.U.uGrassDensity.value,
                buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],ms}
            }""",[preset,group[0]])
            data[preset]=sample
            print(tag,preset,sample['median'],sample['p95'],flush=True)
        page.evaluate("()=>g.graphics.set('high')")
    page.evaluate("""()=>{eye=null;o.enterGate(false);frame();if(site.hasTerrain||
      a.ctx.grassField.native.some(f=>Math.abs(f.surface.area.min[0]-m.center[0])<130&&Math.abs(f.surface.area.min[1]-m.center[1])<90))throw Error('release')}""")
(out/'checks.json').write_text(json.dumps(rows,indent=2))

