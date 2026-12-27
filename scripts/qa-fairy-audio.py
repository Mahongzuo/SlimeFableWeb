"""Isolated home runtime test. Uses real event handlers and records actual Web Audio regions."""
from pathlib import Path
import json, runpy, sys
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
qa=root/'qa/evidence/fairy-audio'
qa.mkdir(parents=True,exist_ok=True)
regions=json.loads((root/'src/audio/fairy-clips.json').read_text())
probe=runpy.run_path(str(root/'scripts/qa-element-audio.py'))['PROBE']
base=next((arg for arg in sys.argv[1:] if arg.startswith('http')),'http://127.0.0.1:5190/')
report={}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
    p=b.new_page(viewport={'width':1120,'height':700})
    p.add_init_script(probe+"""
      window.meters=[];const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(to,...args){
        if(to instanceof AudioDestinationNode){
          const a=this.context.createAnalyser();a.fftSize=4096;connect.call(this,a);meters.push(a);
        }
        return connect.call(this,to,...args);
      };
      window.peak=()=>Math.max(0,...meters.map(a=>{
        const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return Math.max(...v.map(Math.abs))
      }));
    """)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)[:200]))
    p.on('response',lambda r:errors.append(r.url) if '/audio/' in r.url and r.status>=400 else None)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=160000)
    p.keyboard.press('Shift')
    e=p.evaluate
    e("""()=>{Object.assign(window,{s:__slime,g:__game,app:__app,o:__game.oceanAdventure,c:__game.companions,
      life:__game.save.data.life,sp:__game.sports,mix:__game.sound,frame:()=>__app.step(.035)});
      app.renderer.setAnimationLoop(null);window.f=o.flight;window.rod=o.angling;
      window.clickPet=(name)=>{const b=c.root.querySelector('[data-action="'+name+'"]');if(!b)throw Error(name);b.click()};
      window.delay=t=>new Promise(r=>setTimeout(r,t));
    }""")
    p.wait_for_function("mix.ctx?.state==='running'&&decoded.has('attack.ogg')")
    def event(label,js,expect='',ms=490):
        try:
            v=e('async()=>{notes.length=0;'+js+'}')
            p.wait_for_timeout(ms)
            takes=e('notes.slice()')
            keys=[k for file,t,d in takes for k,(bank,at,dur) in regions.items()
                  if file==bank+'.ogg' and abs(at-t)<.0001 and abs(dur-d)<.0001]
            report[label]=dict(cues=keys,value=v,peak=e('peak()'),required=expect.split())
            print(label,report[label],flush=True)
        except Exception as ex:
            errors.append(label+' '+str(ex)[:220]); print(errors[-1],flush=True)
    if '--pets' in sys.argv:
        e("()=>{c.open('starter')}")
        pets={'capybara':'capy','golden-retriever':'pup','orange-tabby':'kit','chick':'chick',
              'duckling':'duck','hamster':'ham','guinea-pig':'pig','lop-eared-rabbit':'rabbit',
              'hedgehog':'hedge','budgerigar':'budgie'}
        for pet,key in pets.items():
            event(pet,"c.root.querySelector('[data-action=select][value=ranch-"+pet+"]').click()",key,1000)
            event(pet+'Joy',"c.root.querySelector('[data-action=try][value=happy]').click()",key+'Joy',1000)
        event('claim',"clickPet('claim')",'adopt',1250)
        e("()=>{c.open('pets');clickPet('bond')}")
        for pose,key in [('eat','feed'),('sleep','sleep'),('walk','run'),('run','run2'),('notice','budgie'),
                         ('sit','settle'),('sniff','sniff'),('stretch','stretch'),('swim','petSwim'),('float','petSwim')]:
            event(pose,"c.root.querySelector('[data-action=try][value="+pose+"]').click()",key,580)
        report['errors']=errors
        (qa/'pets.json').write_text(json.dumps(report,indent=2),encoding='utf8')
        b.close()
        assert not errors,errors
        for k,v in report.items():
            if k!='errors':assert set(v['required'])<=set(v['cues']),(k,v)
        sys.exit()
    if '--world' in sys.argv:
        e("""()=>{if(c.visible)c.close();window.at=(x,z)=>{s.teleport([x,2,z]);g.updateSound(.21)}}""")
        tracks={'home':[2,17]}
        folder=root/'src/home/islands'
        tracks['cangque']=[-1,json.loads((folder/'cangque/placement.json').read_text())['z']+476]
        for k in ['atlantis','four-harbors']:
            tracks[k]=json.loads((folder/k/'placement.json').read_text())['center']
        for name,pos in tracks.items():
            e('([x,z])=>at(x,z)',pos)
            p.wait_for_function("id=>mix.current===id&&mix.media.readyState>=2&&!mix.media.paused&&mix.media.currentTime>.12",arg=name)
            row=e("""async()=>{const a=mix.ctx.createAnalyser();mix.trackGain.connect(a);
              mix.media.currentTime=16;const v=new Float32Array(a.fftSize);let peak=0;
              for(let i=0;i<66&&peak<.008;i++){await delay(90);a.getFloatTimeDomainData(v);peak=Math.max(...v.map(Math.abs))}
              mix.trackGain.disconnect(a);return {file:decodeURIComponent(mix.media.src).split('/').pop(),rotation:!mix.media.loop&&typeof mix.media.onended==='function',peak}}""")
            print(name,row,flush=True)
            assert row['rotation'] and row['peak']>.001
            report[name]=row
        report['weather']=e("""async()=>{notes.length=0;const w=app.director.weather;
          Object.assign(w,{rain:1,wind:.92,snow:0,cover:0,wet:1});at(-6.4,-5);
          await delay(800);return notes.map(v=>v[0])}""")
        report['snow']=e("""async()=>{notes.length=0;const w=app.director.weather;
          Object.assign(w,{rain:0,wind:0,snow:0,cover:1,wet:0});
          const x=5,z=62;s.teleport([x,s.world.terrain(x,z)+.22,z]);s.inputLock=false;s.keys.add('KeyW');
          for(let i=0;i<68;i++){w.cover=1;frame();if(i%3===0)await delay(26)}
          s.keys.clear();await delay(400);return {sounds:notes.map(v=>v[0]),pos:s.position,grounded:s.grounded}}""")
        print(report['weather'],report['snow'],flush=True)
        event('basket',"""app.director.weather.cover=0;sp.open(g.sportsPark.courts.find(c=>c.sport==='basketball'));sp.start();
          const m=sp.match;function shot(x){m.launch(0,{x,z:0},'shot',1,.5,3.05);m.advanceFlight(1);return m.flight.kind}
          const a=shot(12.425);await delay(500);return [a,shot(12.68)]""",'basketball net rim')
        event('transfer',"""sp.stop();const port=f.ports.find(v=>v.map?.id==='crystal-palace');
          o.enterGate(true,port.map);for(let i=0;i<500&&o.gateDeadline;i++){frame();await delay(35)}
          for(let i=0;i<9;i++)frame();return [s.position,mix.scene.special,o.gateDeadline]""",'portal through exit',ms=700)
        report['errors']=errors
        (qa/'world.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        b.close()
        assert not errors,errors
        assert {'river.ogg','rain-close.ogg','wind-gust.ogg','thunder.ogg'}<=set(report['weather'])
        assert any(k.startswith('snow-') for k in report['snow']['sounds'])
        for key in ['basket','transfer']:
            assert set(report[key]['required'])<=set(report[key]['cues'])
        sys.exit()
    event('adoption',"""c.open('starter');clickPet('claim');window.pet=life.home.ranch.animals[0];
       return pet?.speciesId""",'adopt capyJoy',1150)
    event('feeding',"""life.bag['crop-pumpkin']=3;g.save.write();c.open('pets');clickPet('favorite');
       return life.bag['crop-pumpkin']""",'feed',1000)
    event('preview',"""clickPet('bond');c.root.querySelector('[data-action="try"][value="sleep"]').click()""",'sleep')
    event('sowing',"""c.close();life.bag['seed-radish']=4;let farm=g.farmRegistry;
      for(const id of farm.plots.keys())if(farm.plantSeed(id,'seed-radish'))return id;return farm.plots.size""",'plant')
    event('sports',"""sp.open(g.sportsPark.courts.find(c=>c.sport==='tennis'));sp.start();
      for(let i=0;i<21;i++)sp.update(.1);return sp.match.sport""",'whistle')
    event('rally',"""const m=sp.match;m.launch(0,{x:0,z:2},'rally',.7,2,0,true);return m.hitSeq""",'tennis')
    event('score',"""sp.match.point(0);return sp.match.score""",'point')
    event('quickVolley',"""let top=0;for(let i=0;i<12;i++){
      sp.match.launch(0,{x:0,z:2},'rally',.7,2,0,true);
      for(let j=0;j<5;j++){await delay(20);top=Math.max(top,peak())}
    }return top""",'tennis tennis2')
    event('sailing',"""sp.stop();s.teleport([-9.15,.3,6.15]);o.action('launch');
       for(let i=0;i<8;i++){frame();await delay(20)}return o.mode""",'board depart')
    event('rod',"""o.startBoatFishing();rod.action();return [rod.site?.onBoat,rod.session?.phase]""",'cast')
    event('float',"""for(let i=0;i<40&&rod.session?.phase==='cast';i++)rod.update(i*.05,.05);return rod.session?.phase""",'float')
    event('bite',"""for(let i=0;i<900&&rod.session?.phase==='wait';i++)rod.update(i*.05,.05);return [rod.session?.phase,mix.biteUntil>mix.ctx.currentTime]""",'bite',180)
    event('reel',"""rod.action();return rod.session?.phase""",'reel')
    event('dock',"""rod.stop();o.action('land');return o.mode""",'dock')
    event('flight',"""f.board(0);f.action('launch');return f.motion.phase""",'start accelerate')
    event('cruise',"""for(let i=0;i<260&&f.motion.phase==='takeoff';i++)f.prepare(.08);
       g.updateSound(.2);return [f.motion.phase,mix.scene.special]""",'lift',900)
    def track(name):
        row=e("""()=>{const a=mix.score.live?.audio;return [mix.score.live?.song,!a?.loop&&typeof a?.onended==='function',a?.currentTime,!a?.paused,peak()]}""")
        report[name]=row; print(name,row,flush=True)
        if row[0]!=name or not row[1] or not row[2] or not row[3]:errors.append('missing '+name)
    track('flight')
    event('cliffArrival',"""f.stop();s.teleport([-710,8,950]);app.ctx.camera.position.set(-710,12,950);g.updateSound(.2);
       g.journey.frame(18,.4);g.journey.frame(18.4,.4);return [mix.scene.special,g.journey.region]""",'discover',ms=2450)
    track('cliff')
    event('palaceArrival',"""s.teleport([846,8,-328]);app.ctx.camera.position.set(846,12,-328);g.updateSound(.2);
       g.journey.frame(21,.4);g.journey.frame(21.4,.4);return [mix.scene.special,g.journey.region]""",'discover',ms=2550)
    track('palace')
    event('concert',"""const n=g.nocturne,q=n.score;q.accept();for(const v of [0,2,2])q.turn(v);
      for(const v of [2,1,3,2,3])q.play(v);n.conduct();return [q.step,n.playing]""",'nocturne',680)
    report['duck']=e('mix.duck.gain.value')
    e('g.pauseGame()')
    e("""()=>{for(const [k,v] of Object.entries({music:33,ambient:21,effects:42})){
      const input=document.querySelector('[data-sound="'+k+'"]');input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));}
      window.mute=()=>document.querySelector('[data-sound-mute]').click();mute()}""")
    p.wait_for_timeout(470)
    report['silent']=e('peak()')
    report['settings']=e("JSON.parse(localStorage.getItem('slimefable.sound.v1'))")
    e("()=>{mute();g.resume(false)}")
    p.wait_for_timeout(460)
    report['resumePeak']=e("peak()")
    e("""()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}""")
    p.wait_for_timeout(220)
    report['background']=e('[mix.ctx.state,mix.score.live.audio.paused]')
    e("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}""")
    p.wait_for_timeout(350)
    report['foreground']=e('[mix.ctx.state,mix.score.live.audio.paused]')
    p.wait_for_timeout(7900)
    report['restored']=e('mix.duck.gain.value')
    report['errors']=errors
    print('mix',list(report.items())[-9:],flush=True)
    (qa/'play.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
    b.close()
    assert not errors,errors
    assert .005<report['quickVolley']['value']<1
    assert report['silent']<.001 and report['resumePeak']>.001
    assert report['settings']==dict(music=.33,ambient=.21,effects=.42,muted=True)
    assert report['background']==['suspended',True] and report['foreground']==['running',False]
    assert report['duck']<.28 and report['restored']>.4
    for k,v in report.items():
        if isinstance(v,dict) and 'required' in v:assert set(v['required'])<=set(v['cues']),(k,v)
