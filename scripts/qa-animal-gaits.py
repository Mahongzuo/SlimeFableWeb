"""Sample real ecology rigs in an isolated headless production session."""
import base64, json, subprocess, os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path("qa/evidence/animal-gaits")
out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport=dict(width=960,height=540))
    p.on("pageerror",lambda err: errors.append(str(err)))
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',
      journey:{marks:['free-start','first/hint/meet']},homeClockMinute:760,life:{home:{ranch:{starter:'later'}},sailing:{waters:385,flag:4205,reserve:0,run:null}}}))""")
    p.goto(os.getenv("GAIT_URL","http://127.0.0.1:5180/"),wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=170000)
    ev=p.evaluate
    report=dict(build=ev("document.querySelector('script[src*=home-]').src"))
    print(report,flush=True)
    for w,h in [(844,390),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        if w>h:
            p.keyboard.press('F1')
        else:
            p.locator('[data-act=guide]:visible').first.click(timeout=8000)
        p.wait_for_function("__game.state==='guide'",timeout=8000)
        p.locator('.g-scroll').evaluate("v=>v.scrollTop=v.scrollHeight")
        if w>h:
            p.locator('.g-close').click()
        else:
            p.keyboard.press('F1')
        p.wait_for_function("__game.state==='play'",timeout=8000)
    report["help"]=True
    p.set_viewport_size(dict(width=960,height=540))
    ev("""async()=>{
      Object.assign(window,{a:__app,g:__game,s:__slime,e:__ocean.ecology});
      await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null);__homeCalib.setInstantExposure(true);
      g.ui.setImmersive(true,false);
      const c=a.director;c.mode='clear';c.setTime(780);c.update(c.weather.time+600);
      a.ctx.onUpdate(()=>{if(window.cam){
        a.camera.position.fromArray(cam[0]);a.camera.lookAt(...cam[1]);a.camera.updateMatrixWorld();
      }});
      window.findAnimal=async id=>{
        const {x,z}=e.stationById.get(id).point;
        s.teleport([x+4,s.world.terrain(x+4,z)+.24,z]);
        for(let i=0;i<130;i++){
          a.step(.04);
          const live=e.active.get(id);
          if(live?.models[0]?.root.visible&&!live.pending&&!live.far){
            window.live=live;window.animal=live.models[0].root;
            return [live.anchor,live.models[0].height,live.models[0].substitute??false];
          }
          await new Promise(r=>setTimeout(r,30));
        }
        throw Error('Missing '+id+': '+JSON.stringify([...e.active.keys()]));
      };
      window.measure=()=>{
        const m=live.behavior,bird=live.station.species.motion==='float';
        const bone=animal.getObjectByName(bird?'Toes_L':'Front_Paw_L');
        const point=animal.position.clone(),states=new Set(),feet=[],heights=[];
        let distance=0,backward=0;
        for(let i=0;i<600;i++){
          point.copy(animal.position);
          e.pose(live,.025,i*.025,s.position);
          if(!animal.visible)continue;
          animal.updateMatrixWorld(true);
          states.add(m.state);
          const dx=animal.position.x-point.x,dz=animal.position.z-point.z;
          const step=Math.hypot(dx,dz);
          if(step>.001){
            distance+=step;
            if(dx*Math.sin(animal.rotation.y)+dz*Math.cos(animal.rotation.y)<.95*step)backward++;
            const toe=bone.getWorldPosition(point);
            heights.push(toe.y);
            feet.push(animal.worldToLocal(toe).z);
          }
        }
        return {distance,states:[...states],backward,range:Math.max(...feet)-Math.min(...feet),maxY:Math.max(...heights)};
      };
      window.frame=()=>{
        const {x,y,z}=animal.position,h=live.models[0].height;
        if(!window.cam){
          const q=animal.rotation.y;
          const side=live.station.species.motion==='float'?-1.8:1.8;
          window.view=[Math.cos(q)*side+Math.sin(q)*.54,-Math.sin(q)*side+Math.cos(q)*.54];
        }
        const r=Math.max(.48,h);
        window.cam=[[x+view[0]*r,y+.84*r,z+view[1]*r],[x,y+.53*h,z]];
        a.step(.04);
        return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
      };
    }""")
    for name in ['mute-swan','dog','great-crested-grebe','hamster','rabbit']:
        info=ev('findAnimal',name)
        print(name,info,flush=True)
        report[name]=dict(location=info,**ev('measure()'))
        print(report[name],flush=True)
        if name in ['mute-swan','dog']:
            # Seed the dog's goal on a clear path after the free-roam measurements.
            if name=='dog':
                ev("""()=>{
                    const x=-25,z=54.13,y=s.world.terrain(x,z);
                    s.teleport([-24,s.world.terrain(-24,48)+.26,48]);
                    Object.assign(live.anchor,{x,y,z});
                    animal.position.set(x,y,z);animal.rotation.y=Math.atan2(3,1.6);
                    live.models[0].navigation.reset();
                    Object.assign(live.behavior,{state:'travel',time:6,cooldown:5,stuck:0,goal:[x+3,y,z+1.6]});
                }""")
            ev("""()=>{window.cam=null;for(let i=0;i<450;i++){
                e.pose(live,.025,i*.025,s.position);
                if(live.behavior.state==='travel'&&live.behavior.speed>.3&&Math.abs(live.behavior.pivot)<.05&&live.behavior.walk>.8)break;
            }frame();}""")
            start=ev('animal.position.toArray()')
            f=out/(name+'.mp4')
            enc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','-','-vcodec','libx264','-crf','17','-pix_fmt','yuv420p',str(f)],stdin=subprocess.PIPE)
            for i in range(75):
                data=base64.b64decode(ev('frame()'))
                enc.stdin.write(data)
                if i in (6,24,53):
                    (out/(name+str(i)+'.jpg')).write_bytes(data)
            enc.stdin.close()
            assert enc.wait()==0
            report[name]['clip']=[start,ev('animal.position.toArray()'),ev('cam')]
            print('clip',report[name]['clip'],flush=True)
    report['partner']=ev("""()=>{
      const ranch=g.builder.ranch;
      const id='probe',time=Date.now();
      g.save.data.life.home.ranch.animals.push({id,speciesId:'ranch-golden-retriever',
        name:id,adoptedAt:time,affection:60,mood:100,following:true});
      ranch.sync();
      const pet=ranch.pets.get(id),set=pet.model.setPose;
      const seen=new Set();let pose,steps=0,sliding=0;
      pet.model.setPose=(v,speed)=>{pose=v;seen.add(v);set(v,speed)};
      pet.pos=[-25,54.13];pet.yaw=-Math.PI/2;pet.navigation.reset();
      pet.mealSeconds=2;pet.reaction=1;ranch.journeyTarget=undefined;
      for(let j=0;j<180;j++){
        const [x,z]=pet.pos;
        ranch.update(80+j*.025,.025,[-22,.24,55]);
        if(Math.hypot(pet.pos[0]-x,pet.pos[1]-z)>.0001){
          steps++;if(!['run','walk','swim'].includes(pose))sliding++;
        }
      }
      return {steps,sliding,poses:[...seen]};
    }""")
    print('partner',report['partner'],flush=True)
    report['detour']=ev("""()=>{
      const ranch=g.builder.ranch,pet=ranch.pets.get('probe');
      const stove=s.world.boxes.find(b=>b.name==='cook-stove');
      const cx=(stove.min[0]+stove.max[0])/2,cz=(stove.min[2]+stove.max[2])/2;
      const c=Math.cos(stove.yaw),sn=Math.sin(stove.yaw);
      const point=d=>[cx+d*c,cz-d*sn];
      pet.pos=point(-3.15);pet.target=[...pet.pos];pet.navigation.reset();
      pet.yaw=Math.atan2(-c,sn);ranch.viewYaw=0;
      let time=100,contacts=0,backward=0,stopped=0;
      const radius=Math.max(.15,pet.model.group.scale.x*1.24*.43)+.055;
      function sample(d,frames){
        const [x,z]=point(d),player=[x,s.world.terrain(x,z),z];
        let steps=0;
        for(let j=0;j<frames;j++){
          const [u,v]=pet.pos;
          ranch.update(time+=.025,.025,player);
          const dx=pet.pos[0]-u,dz=pet.pos[1]-v;
          const gap=Math.hypot(dx,dz);
          if(gap>.001){
            steps++;stopped=0;
            if(dx*Math.sin(pet.yaw)+dz*Math.cos(pet.yaw)<.95*gap)backward++;
          }else stopped++;
          const ax=pet.pos[0]-cx,az=pet.pos[1]-cz;
          if(Math.abs(ax*c-az*sn)<1.23+radius&&Math.abs(ax*sn+az*c)<.5+radius)contacts++;
        }
        return {steps,stopped,gap:Math.hypot(pet.pos[0]-x,pet.pos[1]-z)};
      }
      const route=sample(4.5,340);
      const [x,z]=pet.pos,y=s.world.terrain(x,z),r=radius+.075;
      const wall=(a,b,c,d)=>({name:'test-wall',min:[x+a,y,z+b],max:[x+c,y+1,z+d]});
      const walls=[wall(-2,r,2,r+.2),wall(-2,-r-.2,2,-r),wall(r,-2,r+.2,2),wall(-r-.2,-2,-r,2)];
      s.world.boxes.push(...walls);time+=.3;
      const blocked=sample(7.5,100);
      s.world.boxes.splice(-4);time+=.3;
      const released=sample(7.5,160);
      return {route,blocked,released,contacts,backward,radius};
    }""")
    print('detour',report['detour'],flush=True)
    b.close()
report['errors']=errors
(out/'report.json').write_text(json.dumps(report,indent=2))
assert not errors,errors
assert report['partner']['steps']>5 and report['partner']['sliding']==0,report['partner']
route=report['detour']
assert route['route']['steps']>15 and route['route']['gap']<1.9 and route['route']['stopped']>80,route
assert route['contacts']==route['backward']==route['blocked']['steps']==0,route
assert route['released']['steps']>5 and route['released']['gap']<1.9,route
for name in ['mute-swan','dog','great-crested-grebe','hamster','rabbit']:
    v=report[name]
    assert v['distance']>.2 and v['backward']==0 and v['range']>.045 and len(v['states'])>1,v
    if name in ['mute-swan','great-crested-grebe']:
        assert v['maxY']<-.45,v
