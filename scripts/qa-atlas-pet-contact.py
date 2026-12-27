"""Run against the local production build in an isolated headless profile."""
import json, re, sys
sys.stdout.reconfigure(encoding='utf-8')
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'qa/evidence/atlas-pet-contact'
out.mkdir(parents=True,exist_ok=True)
cities=sys.argv[1:] or ['beijing','japan','france','norway','new-york']
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=browser.new_page(viewport=dict(width=1120,height=700),has_touch=True)
    p.set_default_timeout(240000)
    errors=[]
    def report_error(err):
        if len(errors)<5:
            errors.append(str(err.stack or err)[:900])
            print(errors[-1],flush=True)
    p.on('pageerror',report_error)
    p.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' and 'shader' in m.text.lower() else None)
    p.add_init_script("""
      Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:810,
        journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later',animals:[
          {id:'probe',speciesId:'ranch-capybara',name:'Test',adoptedAt:Date.now(),affection:60,mood:100,following:true}
        ]}}}}));
    """)
    p.goto('http://127.0.0.1:5180/?city='+cities[0],wait_until='domcontentloaded')
    try:
        p.wait_for_function('window.__game?.atlas?.active && __game.atlas.local && !__game.atlas.loading',timeout=240000)
    except Exception:
        print(p.evaluate("document.body.innerText.slice(-550)"),flush=True)
        raise
    e=p.evaluate
    p.keyboard.press('Shift')
    e("""()=>{
      Object.assign(window,{g:__game,a:__game.atlas,s:__slime,c:__app.director,eye:null,draws:{}});
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.clim=m=>{c.mode=m;c.setTime(810);c.update(c.weather.time+600);a.stage.climate.draw()};
      window.cam=(pos,target)=>{eye=pos;window.aim=target};
      const camera=s.camera.bind(s);
      s.camera=dt=>{camera(dt);if(eye){const v=a.ctx.camera;v.position.fromArray(eye);v.lookAt(...aim);v.updateMatrixWorld()}};
      for(const mesh of s.updraftVfx.root.children)mesh.onBeforeRender=(renderer,scene)=>{
        if(renderer===a.stage.renderer&&scene===a.local.scene)draws[mesh.name]=(draws[mesh.name]||0)+1;
      };
      const press=g.snow.pressFoot.bind(g.snow),foot=g.snow.footstep.bind(g.snow);
      let isPet=false;
      g.snow.footstep=(actor,...args)=>{
        isPet=actor===window.pet?.model.group;
        try{foot(actor,...args)}finally{isPet=false}
      };
      g.snow.pressFoot=(...args)=>{
        const sum=()=>{let n=0;for(const t of g.snow.field.tiles.values())if(t.pressure)for(const v of t.pressure)n+=v;return n};
        const prev=isPet?sum():0;press(...args);
        if(isPet&&sum()>prev)prints.push(args.slice(0,2));
      };
      window.setPet=(x,z,yaw)=>{pet.pos=[x,z];pet.yaw=yaw;pet.navigation.reset();pet.trailing=false};
    }""")
    build=e("document.querySelector('script[src*=home-]').src.split('/').pop()")
    print(build,flush=True)
    mask=p.add_style_tag(content='.wa-hud,.wa-mini,.wa-prompt,.wa-controls,.wa-anchor,.wa-title,.wa-banner,.wa-side,.wa-status,#toast{visibility:hidden!important}')
    for i,city in enumerate(cities):
        if i:e("id=>{eye=null;clim('clear');if(!a.visitCity(id))throw Error(id)}",city)
        p.wait_for_function("id=>!a.loading && a.region?.id.endsWith('/'+id)&&s.grounded",arg=city)
        info=dict(build=build)
        def record(k,v):
            info[k]=v
            print(city,k,v,flush=True)
            (out/(city+'.json')).write_text(json.dumps(info,indent=2))
        def shot(name):
            e("frames(3)")
            p.screenshot(path=out/(city+'-'+name+'.jpg'),quality=91)
        record('entry',e("""()=>{
          window.prints=[];window.draws={};window.ranch=a.local.builder.ranch;
          window.pet=ranch.pets.get('probe');window.originPoint=[...s.position];g.ui.setImmersive(true,false);
          return [a.region.id,originPoint,!!pet,s.mode];
        }"""))
        assert info['entry'][2]
        if city=='beijing':
            record('posts',e("""async()=>{
              let min=Infinity,max=-Infinity,n=0;
              for(const sign of [-1,1]){
                a.stream([1137,3,sign*28]);
                for(let j=0;j<6;j++)for(let k=0;k<=20;k++){
                  const r=k===20?0:.28,x=1137+r*Math.cos(k*Math.PI/10),z=sign*(13+j*6)+r*Math.sin(k*Math.PI/10);
                  const h=s.world.cast([x,5,z],[x,3,z])?.point[1]??0;
                  min=Math.min(min,h);max=Math.max(max,h);n++;
                }
              }
              a.move([1137,5.72,13]);await frames(65);
              return {min,max,n,posts:a.terrain.animalPosts.size,land:s.position,ground:s.grounded,verts:s.latest?.count};
            }"""))
            assert info['posts']['min']>4.23 and abs(info['posts']['land'][1]-4.24)<.01 and info['posts']['ground']
            e("cam([1132.8,5.1,13.3],[1137,4.1,13])")
            shot('cap')
            e("cam([1134.7,3.43,11.6],[1137,4.04,13])")
            shot('side')
            e("cam([1119,9.3,22],[1138,3.8,14])")
            shot('court')
            e("eye=null")
            p.keyboard.press('Space',delay=115)
            e("frames(65)")
            record('return',e("({position:s.position,ground:s.grounded,vertices:s.latest?.count})"))
            assert abs(info['return']['position'][1]-4.24)<.01 and info['return']['ground']
            record('detour',e("""async()=>{
              a.move([1139.4,3.08,13.46]);s.yaw=0;await frames(18);
              setPet(1134.6,13,Math.PI/2);pet.navigation.side=1;
              let min=Infinity,max=0,start=a.time;
              for(let j=0;j<850&&a.time-start<7;j++){
                await frames(1);let [x,z]=pet.pos;
                min=Math.min(min,Math.hypot(x-1137,z-13));
                max=Math.max(max,Math.abs(z-13));if(x>1138.4)break;
              }
              const route={min,max,end:pet.pos,visible:pet.model.group.visible,elapsed:a.time-start,target:pet.target,
                yaw:pet.yaw,nav:{...pet.navigation}};
              const trials=[];
              for(const side of [-1,1]){
                setPet(1134.6,13,Math.PI/2);pet.navigation.side=side;

                for(let n=0;n<250;n++){
                  ranch.update(a.time+n*.025,.025,s.position);
                }
                const stop=[...pet.pos];
                let gap=Infinity;
                for(let n=0;n<210;n++){
                  const x=1139.4+Math.min(n,120)*.065;
                  ranch.update(a.time+(n+250)*.025,.025,[x,3,13.46]);
                  gap=Math.min(gap,Math.hypot(pet.pos[0]-1137,pet.pos[1]-13));
                }
                const forward=[...pet.pos];
                for(let n=0;n<180;n++){
                  const z=13.46+Math.min(n,50)*.07;
                  ranch.update(a.time+(n+460)*.025,.025,[1147.2,3,z]);
                  gap=Math.min(gap,Math.hypot(pet.pos[0]-1137,pet.pos[1]-13));
                }
                const turn=[...pet.pos];
                for(let n=0;n<190;n++){
                  ranch.update(a.time+(n+640)*.025,.025,[1147.2+n*.065,3,16.96]);
                  gap=Math.min(gap,Math.hypot(pet.pos[0]-1137,pet.pos[1]-13));
                }
                trials.push({side,stop,forward,turn,gap,end:pet.pos});
              }
              const near=s.world.boxes.filter(b=>b.max[0]>1134&&b.min[0]<1141&&b.max[2]>9&&b.min[2]<17);
              return {...route,trials,near:near.slice(0,8)};
            }"""))
            assert info['detour']['min']>.78 and info['detour']['end'][0]>1138.4
            assert all(t['gap']>.78 and t['end'][0]>1153 for t in info['detour']['trials'])
            e("a.move([1139.4,3.08,13.46]);setPet(1134.6,13,Math.PI/2);pet.navigation.side=1;cam([1133,5.2,10],[1137,3.8,12.4])")
            p.wait_for_function("pet.pos[0]>1136.6",timeout=9000)
            shot('detour')
        e("""async()=>{
          if(a.region.id.endsWith('beijing'))a.move([1132,3.08,13]);
          else {
            const [x,y,z]=s.position,site=a.terrain.sites[0],dx=x-site.x,dz=z-site.z;
            const length=Math.hypot(dx,dz),u=x+dx*8/length,v=z+dz*8/length;
            const h=s.world.support(u,v,y+.5,true,true);
            if(h!==null&&Math.abs(y-h)<1.5)a.move([u,h+.1,v]);
          }
          clim('snow');await frames(44);
          const [x,y,z]=s.position;window.prints=[];s.yaw=0;
          const body={radius:.65,bottom:.035,top:1.12},space=ranch.host.animalSpace;
          for(let dir of [-1,1]){
            const u=x+dir*4,v=z-.5;
            if(space.probe([u,ranch.host.ground(u,v),v],x+1.3,v,body,ranch.host.ground)){
              setPet(u,v,-dir*Math.PI/2);break;
            }
          }
          const focus=(pet.pos[0]+x+1.3)/2;cam([focus,y+4,z+2.3],[focus,y,z-.5]);
        }""")
        record('snow',e("""async()=>{
          const start=a.time;
          while(a.time-start<2.4)await frames(1);
          const [x,z]=pet.pos;
          return {cover:g.snow.field.cover,prints:prints.length,first:prints[0],last:prints.at(-1),
            pet:pet.model.group.position.toArray(),player:s.position,depth:g.snow.depth(x,z,s.world.support(x,z,s.position[1],true,true))};
        }"""))
        shot('prints')
        assert info['snow']['prints']>=2
        e("eye=null;clim('clear');frames(16)")
        p.keyboard.press('1')
        p.keyboard.down('Space')
        p.wait_for_function('s.umbrella.lifting&&s.umbrella.updraftAmount>.9',timeout=7000)
        record('wind',e("""async()=>{
          await frames(4);return {draws,element:s.element,lifting:s.umbrella.lifting,vertices:s.latest?.count,restored:s.updraftVfx.root.parent===a.ctx.scene};
        }"""))
        shot('wind')
        p.keyboard.up('Space')
        e("frames(45)")
        record('released',e("!s.updraftVfx.root.visible&&!s.umbrella.lifting&&!g.snow.surface"))
        assert info['released'] and info['wind']['draws']['updraft-air']>0 and info['wind']['restored']
        if city=='beijing':
            p.wait_for_function('s.grounded')
            mask.evaluate('v=>v.remove()')
            e('g.ui.setImmersive(false,false)')
            for w,h in [(844,390),(390,844)]:
                p.set_viewport_size(dict(width=w,height=h))
                if w>h:p.keyboard.press('F1')
                else:
                    p.keyboard.press('m')
                    p.locator('dialog.wa-book').get_by_role('button',name=re.compile('F1')).first.click(timeout=10000)
                p.wait_for_function('a.book.help && a.book.dialog.open',timeout=10000)
                region=e('a.region.id')
                assert p.locator('.wa-help-main').evaluate('v=>{v.scrollTop=v.scrollHeight;return v.scrollHeight-v.scrollTop-v.clientHeight<2}')
                p.keyboard.press('Escape')
                p.wait_for_function("!a.book.dialog.open&&g.state==='play'",timeout=10000)
                assert e('a.region.id')==region
            record('help',True)
            touch=p.locator('.wa-flight-touch [data-key=Space]')
            if touch.count() and touch.first.is_visible():
                bounds=touch.first.bounding_box()
                session=p.context.new_cdp_session(p)
                session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=bounds['x']+bounds['width']/2,y=bounds['y']+bounds['height']/2)]))
                e('frames(40)')
                lifted=e('s.umbrella.lifting')
                session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                e('frames(42)')
                record('touch',dict(lifted=lifted,released=e('!s.jumpHeld&&!s.umbrella.lifting')))
            p.set_viewport_size(dict(width=1120,height=700))
        assert not errors,errors
    browser.close()
