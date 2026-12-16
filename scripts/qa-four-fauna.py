"""Exercise the island's actual stream, ecology, renderer and saves in a private Chrome context."""
import base64
import subprocess
import json
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
out=root/'qa/evidence/four-fauna'
out.mkdir(exist_ok=True,parents=True)

def local(route):
    url=urlparse(route.request.url)
    path=(dist/(unquote(url.path).lstrip('/') or 'index.html')).resolve()
    if url.hostname!='127.0.0.1' or not path.is_relative_to(dist) or not path.is_file():
        route.fulfill(status=404)
        return
    route.fulfill(path=path,content_type={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}.get(path.suffix))

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1060,'height':660})
    p.route('**/*',local)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:800]) if 'Shader Error' in m.text or 'Context Lost' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,homeClockMinute:825,homeWeather:'clear',quality:'medium',
    life:{home:{ranch:{starter:'later'}},sailing:{waters:307,flag:4205,reserve:0,run:null}}}));""")
    p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    p.wait_for_function("window.__ocean?.ecology && window.__slime?.ready && __game.state==='play'",timeout=150000)
    ev=p.evaluate
    artifact=ev("""()=>{Object.assign(window,{a:__app,o:__ocean,e:__ocean.ecology,g:__game,s:__slime,site:__ocean.islands.outer[1],eye:null});
      a.renderer.setAnimationLoop(null);g.ui.setImmersive(true,false);a.director.setTime(815);a.director.mode='clear';
      window.__homeCalib?.setInstantExposure(true);
      a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
      window.frame=()=>a.step(.032);
      window.find=async id=>{
        eye=null;const {x,z}=e.snapshot.find(d=>d.id===id).point;
        s.teleport([x,8,z]);
        for(let i=0;i<1000;i++){
          o.syncSea(x,z);
          if(i>18&&site.manifest&&!site.pending.size&&!site.queue.length&&!site.dirty)break;
          await new Promise(r=>setTimeout(r,14));
        }
        g.syncHomeBoxes();
        const y=site.bed(x,z);
        if(!Number.isFinite(y))throw Error('missing island '+id);
        if(y<-.7){
          o.mode='diving';s.teleport([x+1,Math.min(-.85,y+.7),z]);
          s.swimming=true;s.submerged=true;a.pipeline.setUnderwater?.(true);
        }else s.teleport([x+3,y+.24,z]);
        for(let i=0;i<100;i++){
          frame();const v=e.active.get(id);
          if(v?.behavior&&!v.far&&!v.pending&&v.models[0].root.visible){
            window.actor=v.models[0].root;window.size=v.station.species.length;window.height=v.models[0].height;
            return {state:v.behavior.state,at:actor.position.toArray(),far:v.far};
          }
          await new Promise(r=>setTimeout(r,25));
        }
        throw Error('missing actor '+id+' '+JSON.stringify(e.snapshot.filter(d=>d.active)));
      };
      window.snap=([side,boost])=>{
        const dir=actor.rotation.y+side;
        look=actor.position.toArray();look[1]+=height*.51;
        eye=[look[0]+Math.sin(dir)*size*boost,look[1]+size*(look[1]<-.4?.66:.23),look[2]+Math.cos(dir)*size*boost];
        a.camera.fov=45;a.camera.updateProjectionMatrix();
        for(let i=0;i<3;i++)frame();
        return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
      };
      return performance.getEntriesByType('resource').map(r=>r.name).find(n=>n.includes('/home-')&&n.endsWith('.js'));
    }""")
    print(artifact,flush=True)
    report={'build':artifact}
    for name in ['elephant','lion','zebra','ostrich','woolly-mammoth','megaloceros']:
        data=ev('find',name)
        print(name,data,flush=True)
        report[name]=data
        (out/(name+'.jpg')).write_bytes(base64.b64decode(ev('snap',[.79,1.49])))
        data['discovered']=ev("""id=>{
          const v=e.active.get(id),near=actor.position.toArray();near[0]+=.84;
          let states=new Set(), travel=v.behavior.travel, t=e.lastScan;
          for(let i=0;i<240;i++){
            const player=i<51?near:[v.anchor.x+7,v.anchor.y+.2,v.anchor.z];
            e.update(t+=.04,.04,player,1,i<51);
            states.add(v.behavior.state);
          }
          return {seen:!!e.host.life.dex['ecology-'+id],states:[...states],walk:v.behavior.travel-travel};
        }""",name)
        print(data['discovered'],flush=True)
        assert data['discovered']['seen'] and data['discovered']['walk']>0, data
    # Follow a live turn and walk with a fixed camera heading.
    frames=root/'qa/shots/four-fauna'
    frames.mkdir(exist_ok=True,parents=True)
    ev('find','zebra')
    ev("""()=>{
      const at=actor.position;
      s.teleport([at.x+.94,at.y+.12,at.z]);
      window.trail=()=>{
        look=actor.position.toArray();look[1]+=.47*height;
        eye=[look[0]-.6,look[1]+.38,look[2]+3.86];
        a.step(.04);
        return [a.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1],e.active.get('zebra').behavior.state,actor.position.toArray()];
      };
    }""")
    trail=[]
    for i in range(110):
        jpg,state,point=ev('trail()')
        trail.append([state,point])
        (frames/f'step{i:03}.jpg').write_bytes(base64.b64decode(jpg))
    report['trail']=trail
    print('sequence',set(s for s,_ in trail),trail[0],trail[-1],flush=True)
    subprocess.run(['ffmpeg','-v','error','-y','-framerate','25','-i',str(frames/'step%03d.jpg'),
                    '-frames:v','110','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',str(out/'walk.mp4')],check=True)
    report['swap']=ev("""async()=>{
      let t=e.lastScan;
      const get=()=>e.active.get('zebra'), start=get(), {x,y,z}=start.anchor;
      const result=[];
      for(const d of [19,6]){
        for(let i=0;i<80;i++){
          const last=get(),before=(last.pending?last.previous:last).models[0].root.position.clone();
          e.update(t+=.26,.032,[x+d,y,z],1,false);
          frame();
          await new Promise(r=>setTimeout(r,20));
          const v=get();
          if(v&&!v.pending&&v.far===(d===19)){
            result.push({far:v.far,same:v.behavior===start.behavior,
              delta:before?before.distanceTo(v.models[0].root.position):null});
            break;
          }
        }
      }
      return result;
    }""")
    print('swap',report['swap'],flush=True)
    assert [r['far'] for r in report['swap']]==[True,False] and all(r['same'] and r['delta']<.18 for r in report['swap'])
    for name in ['lobster','long-spined-urchin']:
        report[name]=ev('find',name)
        report[name]['tilt']=ev('actor.rotation.toArray()')
        print(name,report[name],flush=True)
        (out/(name+'.jpg')).write_bytes(base64.b64decode(ev('snap',[.88,1.33])))
    print(errors,flush=True)
    assert not errors,errors
    (out/'run.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    b.close()
