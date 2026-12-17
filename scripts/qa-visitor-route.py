"""Measure the park return route against the production collision world."""
from pathlib import Path
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / 'qa/evidence/visitor-route'
out.mkdir(parents=True,exist_ok=True)
base = next((v for v in sys.argv if v.startswith('http')), 'http://127.0.0.1:5284')
baseline = '--before' in sys.argv
tag = 'before' if baseline else 'after'
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1160,'height':780},locale='zh-CN')
    page.set_default_timeout(120000)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',
      journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}},
      homeWeather:'clear',homeClockMinute:930,meta:{createdAt:1777777777700},selectedDay:'0101'}))""")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/?date=0101',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready&&__game.state==='play'&&__game.forms.locations.size===3")
    page.evaluate("""()=>{
      Object.assign(window,{g:__game,f:__game.forms,s:__slime,a:__game.app});
      document.querySelector('dialog[open] [data-action=close]')?.click();
      window.floor=(x,z)=>[x,s.world.support(x,z,s.world.terrain(x,z)+.18,true),z];
      s.teleport(floor(13,55.8));s.pitch=.3;s.yaw=Math.PI;
      f.checkIn=999;f.locations.clear();f.locations.set('guardian',floor(8,48));
      a.director.mode='snow';a.director.setTime(820);
    }""")
    page.wait_for_function("f.available()&&f.npcs.get('guardian')?.actor?.root.visible&&s.latest?.count>0")
    page.evaluate("""()=>{
      a.renderer.setAnimationLoop(null);
      a.director.weather.cover=.78;
      window.selectVisitor=async id=>{
        f.locations.clear();
        window.visitor=id;
        window.root=(await f.load(id,f.npcs)).root;window.slot=f.npcs.get(id);
      };
      window.visitor='guardian';window.slot=f.npcs.get(visitor);window.root=slot.actor.root;
      window.step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++)f.update(f.prepare(dt))};
      window.place=(start,end,won=false)=>{
        f.checkIn=999;f.locations.set(visitor,floor(...end));
        f.start(visitor);
        if(!f.scene)throw Error(JSON.stringify([visitor,s.position,f.available(),g.state,s.inputLock]));
        f.scene.skip();step(20);
        root.position.fromArray(floor(...start));
        f.finish(won,1);
        if(won){f.scene.skip();step(20);if(!f.controls.panel?.won)throw Error('Victory panel missing')}
        f.controls.close();
      };
      window.route=(start,end,hz,won=false)=>{
        place(start,end,won);
        const path=[root.position.toArray()],frames=hz*10;
        let reversals=0,travel=0,maxStep=0,dx=0,dz=0,arrived=null,worst=0;
        for(let i=0;i<frames;i++){
          const p=path.at(-1),t=performance.now();
          step(1,1/hz);worst=Math.max(worst,performance.now()-t);
          const q=root.position.toArray();path.push(q);
          const x=q[0]-p[0],z=q[2]-p[2],d=Math.hypot(x,z);
          if(d>.0001){
            if(dx*x+dz*z<-.75*Math.hypot(dx,dz)*d)reversals++;
            dx=x;dz=z;
          }
          travel+=d;maxStep=Math.max(maxStep,d);
          if(!slot.returning&&arrived===null)arrived=i/hz;
        }
        return {start,end,hz,travel,reversals,maxStep,arrived,worst,finish:path.at(-1),path:path.filter((_,i)=>!(i%Math.max(1,hz/10)))};
      };
      window.eye=[11,3.6,49.7];
      a.ctx.onUpdate(()=>{
        const offset=window.follow?Math.min(0,root.position.z-55):0;
        a.camera.position.fromArray(window.follow?[7.8,4.5,50]:eye);a.camera.position.z+=offset;
        a.camera.lookAt(10,1.25,55.2+offset);a.camera.updateMatrixWorld()
      });
    }""")
    data={'build':page.evaluate("document.querySelector('script[src*=home-]').src"),'cases':[]}
    print(data['build'],flush=True)
    for start,end in [([10.45,55.72],[8,48]),([10.38,56.15],[8,48]),([9.1,56.8],[8,48]),
                      ([10.5,56.7],[12,52]),([11.2,56.4],[8,48]),([10.35,54.3],[10,58])]:
        for hz in [30,60,120]:
            rec=page.evaluate("args=>route(...args)",[start,end,hz])
            print(start,end,hz,rec['arrived'],rec['reversals'],rec['maxStep'],rec['finish'],flush=True)
            data['cases'].append(rec)
    if not baseline and (out/'before.json').exists():
        data['contacts']=[]
        for case in json.loads((out/'before.json').read_text(encoding='utf8'))['cases']:
            if case['arrived'] is not None:
                continue
            x,_,z=case['finish']
            rec=page.evaluate("args=>route(...args)",[[x,z],case['end'],case['hz']])
            print('contact',x,z,rec['hz'],rec['arrived'],rec['reversals'],rec['finish'],flush=True)
            data['contacts'].append(rec)
    if not baseline:
        data['victories']={}
        for visitor in ['florolo','phoebe','guardian']:
            page.evaluate('id=>selectVisitor(id)',visitor)
            page.evaluate("f.locations.set(visitor,floor(8,48))")
            page.wait_for_function("()=>{a.step(.01);return !slot.preparing&&root.visible}",timeout=25000)
            rec=page.evaluate("route([10.45,55.72],[8,48],60,true)")
            print('victory',visitor,rec['arrived'],rec['reversals'],flush=True)
            data['victories'][visitor]=rec
    (out/(tag+'.json')).write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
    page.evaluate("place([10.45,55.72],[8,48]);a.step(.01)")
    for name,n in [('start',0),('turn',32),('pass',49),('end',310)]:
        page.evaluate("n=>{step(n);a.step(.01)}",n)
        page.screenshot(path=out/(tag+'-'+name+'.jpg'),quality=91)
    if not baseline:
        if '--video' in sys.argv:
            page.keyboard.press('F3')
            page.wait_for_timeout(2000)
            page.evaluate("place([10.45,55.72],[8,48]);window.follow=true")
            with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30',
                                   '-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-crf','17','-pix_fmt',
                                   'yuv420p','-movflags','+faststart',str(out/'return.mp4')],stdin=subprocess.PIPE) as video:
                for i in range(185):
                    page.evaluate('a.step(1/30)')
                    video.stdin.write(page.screenshot(type='jpeg',quality=92))
            assert video.returncode==0
            assert page.evaluate("!slot.returning")
            page.evaluate("window.follow=false")
            page.keyboard.press('F3')
        page.evaluate("place([10.45,55.72],[8,48]);step(14);a.step(.01)")
        pos=page.evaluate("root.position.toArray()")
        assert page.evaluate("f.spots().find(p=>p.id==='invite-guardian').position")==pos
        page.keyboard.press('f')
        panel=page.locator('.form-dialog[open]')
        panel.wait_for(timeout=5000)
        for width,height,click in [(1160,780,True),(412,860,False)]:
            page.set_viewport_size({'width':width,'height':height})
            if click:
                panel.locator('.form-dialog-head button').click(timeout=5000)
            else:
                page.keyboard.press('F1')
            body=panel.locator('.form-dialog-body')
            assert '开场与胜利' in body.inner_text()
            assert body.evaluate("e=>{e.scrollTop=e.scrollHeight;return e.scrollTop+e.clientHeight>=e.scrollHeight-1}")
            page.evaluate("step(60)")
            page.keyboard.press('F1')
            assert page.evaluate("root.position.toArray()")==pos
        panel.locator('.form-dialog-foot button').first.click(timeout=5000)
        assert page.evaluate("!!f.scene&&!slot.returning&&!!f.match")
        assert page.evaluate("f.combat.foe.position")==pos
        print('Invite, help and rematch OK',flush=True)
        for rec in data['cases']+data.get('contacts',[])+list(data['victories'].values()):
            assert rec['arrived'] is not None and rec['reversals']==0 and rec['maxStep']<=1.81/rec['hz'],str(rec)[:260]
    assert not errors,errors
    browser.close()
