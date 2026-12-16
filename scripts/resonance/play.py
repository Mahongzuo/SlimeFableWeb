"""Real renderer, temporary save, fixed encounters. No pointer capture."""
import importlib.util,base64,json,sys,time,os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/resonance')
spec=importlib.util.spec_from_file_location('qa','scripts/qa-slime-arpg.py')
qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
build=sys.argv[1]
def launch(browser,city=False,guardian=False,en=False,baseline=None):
 ctx=browser.new_context(viewport={'width':960,'height':540},has_touch=True)
 ctx.add_init_script(qa.NO_LOCK+';localStorage.setItem("slimefable.web.save.v1",'+json.dumps(json.dumps(qa.SAVE))+');')
 ctx.add_init_script(qa.AUDIO)
 if en:ctx.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
 ctx.add_init_script("addEventListener('pointerdown',()=>window.armBeat?.(),true)")
 if baseline:
    from urllib.parse import urlparse
    def asset(route):
        rel=urlparse(route.request.url).path.lstrip('/') or 'index.html'
        local=(baseline/rel).resolve()
        if local.is_relative_to(baseline.resolve()) and local.is_file():route.fulfill(path=local)
        else:route.continue_()
    ctx.route('http://127.0.0.1:5180/**',asset)
 p=ctx.new_page();p.set_default_timeout(125000)
 p.on('pageerror',lambda e:print('ERROR',e.stack[:640],flush=True))
 p.on('console',lambda m:print(m.text[-650:],flush=True) if 'Shader Error' in m.text else None)
 if guardian:p.clock.set_fixed_time(qa.DAY)
 p.goto(os.getenv('RESONANCE_URL','http://127.0.0.1:5180/')+('?city=jinan' if city else '?style=classic' if guardian else '?date=0925'),wait_until='domcontentloaded')
 p.wait_for_function("window.__game?.state==='play'&&__slime.ready")
 p.evaluate("""()=>{Object.assign(window,{g:__game,s:__slime,f:__game.forms,w:__game.wild,a:__game.app});document.querySelector('dialog[open] [data-action=close]')?.click();a.director.setTime(810);a.director.mode='clear';a.renderer.setPixelRatio(1);s.yaw=0;s.pitch=.2;s.arm=4.6}""")
 print(p.evaluate("[...document.scripts].map(x=>x.src).find(x=>x.includes('/home-'))"),flush=True)
 return p
def start(p):
 p.evaluate("""async()=>{await qaResume();
 const osc=qaAudio.context.createOscillator(),silence=qaAudio.context.createGain();silence.gain.value=0;
 osc.connect(silence).connect(qaAudio);osc.start();
 const renderer=g.atlas?.active?g.atlas.stage?.renderer:a.renderer;
 const canvas=renderer?.domElement??[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
 const stream=canvas.captureStream(30);stream.addTrack(qaAudio.stream.getAudioTracks()[0].clone());
 const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:4200000}),chunks=[];rec.ondataavailable=e=>chunks.push(e.data);
 window.stopFilm=()=>new Promise(resolve=>{rec.onstop=()=>{osc.stop();const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks,{type:'video/webm'}))};rec.stop()});rec.start(500)}""")
def stop(p,name):
 movie=base64.b64decode(p.evaluate('stopFilm()'))
 if len(movie)>2048:(out/(build+'-'+name+'.webm')).write_bytes(movie)
 else:print('No video frames',name,flush=True)
def sample(browser):
 p=launch(browser);e=p.evaluate
 e("""()=>{const t=s.combat.targets[0];Object.assign(window,{t,origin:[...t.position]});for(const other of s.combat.targets.slice(1)){other.health=0;other.respawnAt=Infinity;}t.maxHealth=t.health=1e7;
 window.place=(d=2.9)=>{t.maxHealth=t.health=1e7;t.aura=null;const [x,y,z]=origin;s.teleport([x,s.world.support(x,z+d,y+1,true)??y,z+d]);s.yaw=0;s.forward=[0,0,-1];s.velocity=[0,0,0];t.position=[...origin];s.battleAim={target:t,hard:true,denied:()=>{}}};place()}""")
 p.wait_for_timeout(1300);p.mouse.click(480,280);p.wait_for_timeout(500)
 start(p);data=[]
 for id in [1,0,5,2,3,4,'phoebe','florolo','guardian']:
    if isinstance(id,int):
        e("id=>{place();s.setElement(id,true)}",id)
    else:
        e('async id=>{place();await f.choose(id)}',id)
        p.wait_for_function('id=>!f.changing&&f.combat.form===id',arg=id,timeout=25000)
    row=e("""async id=>{let t0=s.elapsed,hp=t.health,h=t.hits,n=0,frames=[],dist=()=>Math.hypot(s.position[0]-origin[0],s.position[2]-origin[2]);
    for(let i=0;i<500&&s.elapsed-t0<2.2;i++){
      const age=s.elapsed-t0;if(age>=n*.18&&n<9){n++;if(typeof id==='string')f.combat.command('light');else s.attack()}
      await new Promise(requestAnimationFrame);
      frames.push([age,dist(),hp-t.health,s.renderer.geometry.drawRange.count]);
    }return {id,hits:t.hits-h,damage:hp-t.health,frames}}""",id)
    print(id,row['hits'],row['damage'],len(row['frames']),flush=True);data.append(row)
 stop(p,'nine');(out/(build+'-nine.json')).write_text(json.dumps(data))
 if build!='before': trials(p)
 p.context.close()
def trials(p):
 e=p.evaluate
 e('''()=>{const r=s.resonance;window.ledger=[];
 const beat=r.onBeat;r.onBeat=x=>{let hp=t.health;beat(x);ledger.push([x.body,x.el,x.kind,s.grounded,hp-t.health])};
 window.logSwing=()=>{if(f.combat.form==='slime')s.attack();else f.combat.command('light')};
 window.restore=()=>{place(1.65);s.forward=[0,0,-1];s.yaw=0;s.arm=3.1};
 window.sleepFrames=async time=>{const start=s.elapsed;for(let k=0;k<300&&s.elapsed-start<time;k++)await new Promise(requestAnimationFrame)};
 }''')
 start(p)
 for name in ['guardian','florolo','phoebe',1,0,5,2,3,4]:
    e('restore()')
    if isinstance(name,str) or name==1:
        body=name if isinstance(name,str) else 'slime'
        e('async id=>{await f.choose(id)}',body)
        p.wait_for_function('id=>!f.changing&&f.combat.form===id',arg=body,timeout=20000)
    if isinstance(name,int):e('el=>s.setElement(el,true)',name)
    row=e('''async()=>{await sleepFrames(.14);const i=ledger.length, hp=t.health;
    s.jumpHeld=true;s.jump();await sleepFrames(.168);logSwing();await sleepFrames(.15);logSwing();
    await sleepFrames(.186);logSwing();s.jumpHeld=false;await sleepFrames(.86);
    s.resonance.ready();logSwing();await sleepFrames(.62);
    return [ledger.slice(i),hp-t.health,s.grounded]}''')
    print('trial',name,row,flush=True)
 stop(p,'techniques')
 (out/'nine-techniques.json').write_text(json.dumps(e('ledger')))
if __name__=='__main__':
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
    sample(b)
    b.close()
