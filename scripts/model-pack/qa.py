"""Headless only. Usage: python scripts/model-pack/qa.py slim 5191 [play|gate|all|mobile|edge]"""
import base64, hashlib, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

tag,port,mode=sys.argv[1:]
out=Path('qa/evidence/lossless-models')
out.mkdir(parents=True,exist_ok=True)
prefix=tag+'-'+mode
report={}
def log(k,v):
    report[k]=v
    print(k,str(v)[:300],flush=True)
    (out/(prefix+'.json')).write_text(json.dumps(report,indent=2),encoding='utf8')

with sync_playwright() as pw:
    mobile=mode=='mobile'
    b=pw.chromium.launch(channel='msedge' if mode=='edge' else 'chrome',headless=True,
        args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-precise-memory-info'])
    p=b.new_page(viewport=dict(width=390,height=780) if mobile else dict(width=960,height=540),
                 is_mobile=mobile,has_touch=True)
    log('version',b.version)
    p.set_default_timeout(45000)
    e,wait=p.evaluate,p.wait_for_function
    errors=[]
    files=[]
    p.on('pageerror',lambda x:errors.append(str(x)[:260]))
    p.on('console',lambda x:print(x.text[:230]) if 'Shader Error' in x.text or '读取失败' in x.text else None)
    def response(r):
        if r.url.split('?')[0].endswith(('.glb','.sfm')):
            files.append(r.url)
            if not r.ok:errors.append([r.status,r.url])
    p.on('response',response)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem("slimefable.web.save.v1",JSON.stringify({v:1,quality:'low',homeClockMinute:810,
      homeWeather:'clear',meta:{createdAt:1777777777700}}));
      window.peak=0;window.framesQA=[];
      setInterval(()=>peak=Math.max(peak,performance.memory.usedJSHeapSize),100);
      let prev;requestAnimationFrame(function next(t){
        if(prev&&window.__game?.state==='play')framesQA.push(t-prev);prev=t;requestAnimationFrame(next)})""")
    p.goto('http://127.0.0.1:'+port+'/?date=0925',wait_until='domcontentloaded')
    wait("window.__game?.state==='play'&&__slime.ready",timeout=135000)
    log('readyMs',e('performance.now()'))
    p.keyboard.press('Shift')
    e("""()=>{Object.assign(window,{g:__game,s:__slime,a:__app,f:__game.forms,w:__game.wild,c:__game.companions,
      o:__game.oceanAdventure,T:__app.ctx.THREE});
      document.querySelector('dialog[open] [data-action=close]')?.click();a.director.setTime(810);
      a.director.mode='clear';a.renderer.setPixelRatio(1);s.yaw=0;s.pitch=.2;s.arm=4.6;g.ui.dismissKeysHint()}""")
    def metrics():
        values=e("framesQA.filter(x=>x>0).sort((a,b)=>a-b)")
        log('performance',dict(samples=len(values),heapPeakMB=e("peak/1e6"),
            **{'p'+str(q):round(values[int(len(values)*q/100)],2) for q in [50,95] if values}))
    if mode=='gate':
        e("""()=>{window.t0=performance.now();o.enterGate(true,o.flight.ports.find(v=>v.map?.id==='crystal-palace').map)}""")
        wait("!o.gateDeadline&&g.sound.scene.special==='palace'",timeout=57000)
        log('crystalMs',e("performance.now()-t0"))
        metrics()
    if mode in ['play','mobile','edge']:
        e("()=>{c.open('starter')}")
        wait("c.model?.group.getObjectsByProperty('isMesh',true).length>0")
        for pose in ['happy','sleep']:
            e("""pose=>c.root.querySelector('[data-action=try][value='+pose+']').click()""",pose)
            p.wait_for_timeout(450)
            assert e("""pose=>c.root.querySelector('[data-action=try][value='+pose+']').getAttribute('aria-pressed')""",pose)=='true'
        log('companion',e("[c.selected,c.model.group.getObjectsByProperty('isMesh',true).length]"))
        e("()=>c.close()")
        p.wait_for_timeout(350)
        log('form',e("""async()=>{await f.choose('phoebe');return [f.combat.form,f.bodies.get('phoebe')?.actor?.root.visible]}"""))
        assert report['form']==['phoebe',True]
        wait('!f.changing')
    if mode=='play':
        wait("w.place==='home'&&w.arena&&w.arena.center.some(x=>x!==0)")
        e("""()=>{window.t0=performance.now();const [x,y,z]=w.arena.center;
          const [X,Y,Z]=w.clearSpot(s,x,z,y)??[x,y,z],near=[X,s.world.support(X,Z+4,Y+1,true)??Y,Z+4];
          w.check=0;s.teleport(near);s.yaw=0;s.pitch=.22;s.arm=5.9;a.director.setTime(1270)}""")
        wait("w.pack&&w.pack.units.every(u=>u.actor.model&&u.actor.id===u.id)&&w.canAct")
        log('encounterMs',e('performance.now()-t0'))
        e("""()=>{window.boss=w.pack.units.find(u=>u.major);window.homeP=[...boss.p]}""")
        for distance,suffix in [(23,'-mid'),(38,'-far'),(0,'')]:
            e("""d=>{boss.p[0]=homeP[0]+d;boss.render(.016,'Patrol')}""",distance)
            wait("boss.actor.id===boss.id+'"+suffix+"'&&boss.actor.model!=null")
            log('lod'+suffix,e("[boss.actor.id,boss.actor.name]"))
        wait('w.canAct')
        e("window.t0=performance.now()")
        p.keyboard.press('f')
        wait('w.fighting&&w.seconds>0')
        log('enterBattleMs',e('performance.now()-t0'))
        wait('w.seconds>3')
        log('battle',e('w.pack.units.map(u=>[u.actor.id,u.actor.name,u.actor.action?.time])'))
        metrics()
        p.screenshot(path=out/(prefix+'-battle.png'))
    if mode!='gate':
        e("async()=>{a.renderer.setAnimationLoop(null);window.loader=(await f.graphics()).loader}")
    if mode in ['play','mobile','edge']:
        images=e("""async()=>{
          const asset=await loader.loadAsync('/models/invasion/mantis.glb'),obj=asset.scene;
          const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(640,480);
          const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,4/3,.01,1000);
          scene.background=new T.Color(0x91afc3);scene.add(obj,new T.HemisphereLight(0xffffff,0xddccff,2.1));
          const sun=new T.DirectionalLight(0xfff3da,2.3);sun.position.set(4,6,3);scene.add(sun);
          const mixer=new T.AnimationMixer(obj);mixer.clipAction(asset.animations.find(x=>x.name==='Walk')??asset.animations[0]).play();
          const sphere=new T.Box3().setFromObject(obj,true).getBoundingSphere(new T.Sphere());
          cam.position.set(.54,.2,.81).normalize().multiplyScalar(sphere.radius*3.65).add(sphere.center);cam.lookAt(sphere.center);
          const shots=[.08,.37].map(t=>{mixer.setTime(t);r.render(scene,cam);return r.domElement.toDataURL().split(',')[1]});
          r.dispose();return shots}""")
        assert images[0]!=images[1]
        for i,image in enumerate(images):
            data=base64.b64decode(image)
            (out/(prefix+str(i)+'.png')).write_bytes(data)
            log('pose'+str(i),hashlib.sha256(data).hexdigest())
    if mode=='all':
        keys=sorted('/'+x.relative_to('public').as_posix() for x in Path('public').rglob('*.glb'))
        e("""()=>{window.probe=new loader.constructor();probe.parse=(data,path,ok,fail)=>
          crypto.subtle.digest('SHA-256',data).then(buf=>ok(Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')),fail)}""")
        for i in range(0,len(keys),6):
            batch=keys[i:i+6]
            actual=e('keys=>Promise.all(keys.map(k=>probe.loadAsync(k)))',batch)
            for k,digest in zip(batch,actual):
                assert hashlib.sha256(Path('public'+k).read_bytes()).hexdigest()==digest,k
        log('verified',len(keys))
    log('requests',dict(total=len(files),shared=sum('model-pool-' in x for x in files),raw=sum('.glb' in x for x in files)))
    log('errors',errors)
    b.close()
    assert files and not errors
