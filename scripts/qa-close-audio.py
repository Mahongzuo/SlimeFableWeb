"""Headless production Web Audio test, on a fresh save with no system audio capture."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/close-audio')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-pointer-lock','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':960,'height':600},timezone_id='Asia/Shanghai',locale='zh-CN')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script(r"""(()=>{
      Element.prototype.requestPointerLock=()=>Promise.resolve();
      window.today=Date.UTC(2026,11,16,4);Date.now=()=>today;
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeClockMinute:720,life:{home:{ranch:{starter:'later'}},sailing:{waters:307,flag:4205,reserve:0,run:null}}}));
      localStorage.setItem('slimefable.sound.v1',JSON.stringify({music:0,ambient:.48,effects:.70,muted:false}));
      const buffers=new WeakMap(),edge=new WeakMap(),events=new WeakMap();
      window.logAudio=[];window.meters=[];
      const read=Response.prototype.arrayBuffer;
      Response.prototype.arrayBuffer=async function(){const data=await read.call(this);buffers.set(data,this.url);return data};
      const decode=BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData=async function(data){const b=await decode.call(this,data);buffers.set(b,buffers.get(data));return b};
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(to,...args){edge.set(this,to);return connect.call(this,to,...args)};
      const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop=function(...args){const item=events.get(this);if(item)item.stopped=args[0]??this.context.currentTime;return stop.apply(this,args)};
      AudioBufferSourceNode.prototype.start=function(...args){
        const url=buffers.get(this.buffer);
        if(url && /close\/|water-loop|ue-crawl|pets0\.ogg|care\.ogg/.test(url)){
          const gain=edge.get(this),after=edge.get(gain),stereo=after instanceof StereoPannerNode;
          const row={name:url.split('/').pop(),gain:gain.gain.value,start:this.context.currentTime,offset:args[1],length:args[2],pan:stereo?after.pan.value:undefined,peak:0};
          const meter=this.context.createAnalyser();meter.fftSize=4096;
          connect.call(stereo?after:gain,meter);
          events.set(this,row);logAudio.push(row);meters.push([row,meter,new Float32Array(4096)]);
        }
        return start.apply(this,args)
      };
      setInterval(()=>{for(const [row,meter,data] of meters){
        meter.getFloatTimeDomainData(data);for(const x of data)row.peak=Math.max(row.peak,Math.abs(x))
      }},24)
    })()""")
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=175000)
    ev=page.evaluate
    if page.locator('[data-entry-later]').is_visible():page.locator('[data-entry-later]').click()
    page.keyboard.press('Shift')
    page.wait_for_function("__game.sound.ctx?.state==='running'")
    ev("""async()=>{
      Object.assign(window,{g:__game,s:__slime,a:__app,b:__game.sound,c:__app.director,e:__ocean.ecology});
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);
      b.travel(true);b.travel(false);
      window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
      window.move=(speed,grounded=true,wet=false)=>{
        s.grounded=grounded;s.swimming=wet;s.submerged=false;s.velocity[0]=speed;s.velocity[2]=0;
        g.updateSound(.025)
      };
      window.layer=()=>Object.fromEntries([...b.movement.layers].map(([k,v])=>[k,{gain:v.gain?.gain.value,rate:v.source?.playbackRate.value}]));
      window.clim=(month,hr,weather)=>{today=Date.UTC(2026,month-1,16,4);c.mode=weather;c.setTime(hr*60);c.update(c.weather.time+600);a.step(.04)};
    }""")
    movement=ev("""async()=>{
      const result={};
      for(const [name,args] of Object.entries({slow:[1.8],fast:[6],jump:[5,false],swim:[3,false,true],stop:[0]})){
        for(let n=0;n<(name==='fast'?30:15);n++){move(...args);await sleep(45)}
        result[name]=layer()
      }
      return result
    }""")
    print(movement,ev('logAudio'),errors,flush=True)
    key='close/adhesion.ogg'
    assert .27 < movement['slow'][key]['gain'] < .29
    assert .40 < movement['fast'][key]['gain'] < .42
    assert abs(movement['swim']['slime/water-loop.ogg']['gain']-.42)<.001
    assert movement['fast'][key]['rate']>movement['slow'][key]['rate']
    assert not movement['jump'] and not movement['stop'] and list(movement['swim'])==['slime/water-loop.ogg']
    ev("""()=>{
      window.visit=async(id,month,hour,weather,distance)=>{
        clim(month,hour,weather);clim(month,hour,weather);
        const p=e.stationById.get(id).point,o=__ocean;
        const offshore=id==='fiddler-crab'||id==='mountain-hare';
        if(offshore){
          const map=id==='fiddler-crab'?o.islands.outer.find(v=>v.map.id==='four-harbors').map:undefined;
          o.enterGate(true,map);
          for(let i=0;i<600&&o.gateDeadline;i++){a.step(.035);await sleep(32)}
        }
        o.syncSea(p.x,p.z);o.mode='idle';g.syncHomeBoxes();
        let tm=e.lastScan+.3,pos=[p.x+2,(s.world.terrain(p.x,p.z)??0)+.35,p.z];
        s.teleport(pos);
        for(let k=0;k<90;k++){
          if(offshore){
            o.islands.updateSites(p.x,p.z,.55);o.islands.update(tm,.55);
            if(k%2===0)a.step(.04);
            pos[1]=o.islands.siteBed(p.x,p.z)??pos[1];
          }
          e.update(tm+=.16,.04,pos,1,false);
          if(e.active.get(id)?.models.some(m=>m.detailed&&m.root.visible))break;
          await sleep(50)
        }
        const model=e.active.get(id)?.models.find(m=>m.detailed&&m.root.visible);
        if(!model)return {missing:id,conditions:e.conditions};
        b.travel(true);b.travel(false);
        const start=logAudio.length;
        const tracked=x=>['wildlife.ogg','pets0.ogg','care.ogg'].includes(x.name)&&x.length;
        a.camera.position.copy(model.root.position);a.camera.position.z+=4;a.camera.lookAt(model.root.position);a.camera.updateMatrixWorld();
        for(let k=0;k<32;k++){
          const v=model.root.position;pos=[v.x+distance,v.y+.05,v.z];
          e.update(tm+=.038,.038,pos,1,true);await sleep(38);
          if(k>=8&&logAudio.slice(start).some(x=>tracked(x)&&x.peak>.01))break;
        }
        const calls=logAudio.slice(start).filter(tracked);
        return {id,conditions:e.conditions,calls}
      }
    }""")
    tit=ev("visit('long-tailed-tit',12,12,'snow',1.6)")
    print(tit,flush=True)
    page.wait_for_timeout(400)
    insect=ev("visit('katydid',10,20,'clear',2.3)")
    print(insect,flush=True)
    snow=ev("""async()=>{
        clim(12,12,'snow');await sleep(350);
        return {conditions:e.conditions,insectPresent:e.active.has('katydid')}
    }""")
    examples=[
        (['barn-swallow',4,12,'clear',1.3], ['song','wings']),
        (['land-snail',4,12,'rain',.8], ['dew']),
        (['hawk-moth',7,18,'clear',1.2], ['buzz2','wings']),
        (['stick-insect',7,12,'clear',.8], ['leaf','brush2']),
        (['eurasian-jay',10,12,'clear',1.3], ['jay','brush2']),
        (['striped-mouse',10,16,'clear',1.1], ['brush','leaf']),
        (['white-wagtail',4,12,'clear',1.3], ['song2','song']),
        (['citrus-swallowtail',4,12,'clear',.9], ['wings2']),
        (['little-egret',7,12,'clear',1.7], ['wade','wings']),
        (['greylag-goose',10,12,'clear',1.7], ['goose','goose2','wade']),
        (['spot-billed-duck',12,12,'snow',1.6], ['duck','water']),
        (['siberian-weasel',12,12,'snow',1.5], ['sniff','brush']),
        (['fiddler-crab',7,12,'clear',1.3], ['crab','crab2']),
        (['mountain-hare',12,12,'snow',1.6], ['brush2','sniff']),
    ]
    checked=[(tit,['tit','tit2']),(insect,['chirrs','chirrs2'])]
    for route,variants in examples:
        scene=ev("p=>visit(...p)",route)
        print(scene,flush=True)
        checked.append((scene,variants))
    report=dict(build=ev("[...document.scripts].map(s=>s.src).find(u=>u.includes('/home-'))"),
                movement=movement,visits=[s for s,_ in checked],snow=snow,audio=ev('logAudio'),errors=errors)
    print(snow,report['audio'][-2:],errors,flush=True)
    browser.close()
    clips=json.loads(Path('src/audio/fairy-clips.json').read_text())
    clips.update(json.loads(Path('src/audio/close-clips.json').read_text()))
    assert not errors and not snow['insectPresent']
    for scene,keys in checked:
        assert any((c['name'],c['offset']) in [(clips[k][0]+'.ogg',clips[k][1]) for k in keys] and c['peak']>.002 for c in scene.get('calls',[])),scene
    assert any(x.get('stopped') and x.get('offset')==insect['calls'][0]['offset'] for x in report['audio'])
    assert all(0<x['gain']<.18 for x in report['audio'] if x['name']=='release.ogg')
    assert sum(x['name']=='release.ogg' and x['peak']>.005 for x in report['audio'])>=2
    assert any(x['name']=='adhesion.ogg' and x['peak']>.03 and x.get('stopped') for x in report['audio'])
    (out/'soft-motion.json').write_text(json.dumps(report,indent=2))
