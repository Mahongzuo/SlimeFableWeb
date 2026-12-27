"""Audition the supplied recordings and exercise the production mixer in independent headless Chrome."""
import argparse, functools, http.server, json, subprocess, tempfile, threading, wave
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence'
OUT.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def handle(self):
        try: super().handle()
        except (ConnectionError,BrokenPipeError): pass

def preview(temp):
    # Short excerpts in listening order, taken directly from the four masters and the game assets.
    clips=[(ROOT/'src/audio'/(name+'.m4a'),16,7) for name in ['凝露','仓','亚特兰蒂斯','四津']]
    clips += [(ROOT/'public/audio/slime'/name,0,4) for name in
              ['ue-crawl.ogg','jump-jelly.ogg','landing.ogg','attack.ogg','water-in.ogg','water-loop.ogg']]
    clips += [(ROOT/'public/audio/environment'/(name+'.ogg'),0,4) for name in
              ['surf','river','rain-light','rain-close','wind-gust','snow-1','sand-1']]
    pcm=temp/'samples.wav'
    rows=[]
    with wave.open(str(pcm),'wb') as wav:
        wav.setparams((2,2,32000,0,'NONE',''))
        music_trim={'凝露':.295}
        for file,start,seconds in clips:
            data=subprocess.check_output(['ffmpeg','-v','error','-ss',str(start),'-i',str(file),'-t',str(seconds),
                '-af',f'volume={music_trim.get(file.stem,1)},afade=t=in:d=0.015,afade=t=out:st={max(0,seconds-.25)}:d=0.25',
                '-ar','32000','-ac','2','-f','s16le','-'])
            rows.append({'name':file.stem,'offset':round(wav.getnframes()/32000,2),'seconds':len(data)/128000})
            wav.writeframes(data);wav.writeframes(bytes(12800))
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(pcm),'-c:a','aac','-b:a','128k',
                    '-movflags','+faststart',str(OUT/'island-audio-preview.m4a')],check=True)
    return rows

def harbour(browser,url):
    page=browser.new_page(viewport={'width':1024,'height':850})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeClockMinute:800}));""")
    page.add_init_script("""const urls=new WeakMap(),buffers=new WeakMap();
      window.soundStarts=[];window.readySounds=[];
      const read=Response.prototype.arrayBuffer;
      Response.prototype.arrayBuffer=async function(){const bytes=await read.call(this);urls.set(bytes,this.url);return bytes};
      const decode=BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData=async function(bytes){const buffer=await decode.call(this,bytes);
        const url=urls.get(bytes);if(url){buffers.set(buffer,url);readySounds.push(url.split('/').pop())};return buffer};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){const url=buffers.get(this.buffer);
        if(url)soundStarts.push(url.split('/').pop());return start.apply(this,args)};
    """)
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=180000)
    print('Harbour ready',flush=True)
    decline=page.get_by_text('暂时不养',exact=True)
    if decline.is_visible():decline.click()
    page.keyboard.press('Shift')
    page.wait_for_function("__game.sound.ctx?.state==='running'",timeout=10000)
    page.evaluate("""()=>{__app.renderer.setAnimationLoop(null);window.g=__game;window.s=__slime;window.a=g.sound;
      window.at=(x,z)=>{s.teleport([x,2,z]);g.updateSound(.21);};}""")
    positions={'home':[2,17]}
    folder=ROOT/'src/home/islands'
    positions['cangque']=[-1,json.loads((folder/'cangque/placement.json').read_text())['z']+476]
    for island in ['atlantis','four-harbors']:
        m=json.loads((folder/island/'placement.json').read_text())
        positions[island]=m['center']
    tracks={}
    for island,pos in positions.items():
        page.evaluate("([x,z])=>at(x,z)",pos)
        page.wait_for_function("id=>a.current===id && a.media.readyState>=2 && !a.media.paused && a.media.currentTime>.12",arg=island,timeout=20000)
        info=page.evaluate("()=>({island:a.scene.island,file:decodeURIComponent(a.media.currentSrc).split('/').pop(),duration:a.media.duration,rotation:!a.media.loop&&typeof a.media.onended==='function'})")
        assert info['island']==island and info['rotation'] and info['duration']>(220 if island=='home' else 90),info
        assert info['file'].startswith({'home':'凝露','cangque':'仓','atlantis':'亚特兰蒂斯','four-harbors':'四津'}[island]),info
        # Read the actual game music bus. An advancing media clock alone can also occur for silence.
        peak=page.evaluate("""async ()=>{
          a.probe??=a.ctx.createAnalyser();a.trackGain.connect(a.probe);
          a.media.currentTime=16;
          const pcm=new Float32Array(a.probe.fftSize);let peak=0;
          for(let i=0;i<24&&peak<.001;i++){
            await new Promise(r=>setTimeout(r,80));a.probe.getFloatTimeDomainData(pcm);
            for(const n of pcm)peak=Math.max(peak,Math.abs(n));
          }
          a.trackGain.disconnect(a.probe);return peak;
        }""")
        assert peak>.001,(island,peak)
        info['busPeakAt16s']=peak
        tracks[island]=info
    page.evaluate("()=>at(0,-600)")
    page.wait_for_function("a.scene.island===null && a.media.paused")
    page.evaluate("""()=>{at(2,17);window.tickSlime=(n)=>{for(let i=0;i<n;i++){s.movement(.016,s.elapsed+i*.016);g.updateSound(.016);s.renderCombat(()=>{});}};
      s.teleport([2,s.world.support(2,17,100,true)??0,17]);s.grounded=true;s.swimming=false;s.inputLock=false;
      s.jump();tickSlime(90);
      s.keys.add('KeyW');tickSlime(9);
    }""")
    page.wait_for_function("['jump-jelly.ogg','landing.ogg','ue-crawl.ogg'].every(k=>soundStarts.includes(k))")
    before=page.evaluate("soundStarts.filter(k=>k==='ue-crawl.ogg').length")
    page.evaluate("()=>{tickSlime(10);}")
    assert page.evaluate("soundStarts.filter(k=>k==='ue-crawl.ogg').length")==before
    page.evaluate("()=>{s.keys.clear();tickSlime(40);s.setElement(5,true);s.attack();tickSlime(15);}")
    assert page.evaluate("!a.movement.layers.has('slime/ue-crawl.ogg')")
    page.wait_for_function("soundStarts.includes('attack.ogg')")
    page.evaluate("""()=>{const x=2,z=-63,h=s.world.fluid(x,z);if(h===null)throw Error('missing sea test point');
      s.teleport([x,h+.5,z]);s.grounded=false;s.swimming=false;s.velocity=[0,-1,0];s.keys.clear();
      tickSlime(28);s.keys.add('KeyW');tickSlime(12);s.keys.clear();
      if(!s.swimming)throw Error('water contact '+JSON.stringify({h,p:s.position,v:s.velocity,ground:s.grounded}));}""")
    page.wait_for_function("['water-in.ogg','water-loop.ogg'].every(k=>soundStarts.includes(k))")
    page.evaluate("""()=>{const w=__app.director.weather;
      Object.assign(w,{rain:1,wind:.92,snow:0,cover:0,wet:1});at(-6.4,-5);}""")
    page.wait_for_function("soundStarts.includes('river.ogg')")
    page.evaluate("""()=>{const w=__app.director.weather;
      const x=10,z=48;at(x,z);s.position[1]=s.world.support(x,z,100,true)??0;
      s.grounded=true;s.swimming=false;s.velocity=[3,0,0];g.updateSound(1);
      w.cover=1;g.updateSound(1);
    }""")
    page.wait_for_function("['river.ogg','rain-close.ogg','wind-gust.ogg','thunder.ogg'].every(k=>soundStarts.includes(k)) && soundStarts.some(k=>k.startsWith('snow-'))")
    page.evaluate("""()=>{const w=__app.director.weather;w.rain=0;w.wet=0;w.snow=0;w.cover=0;
      const found=g.sound.surface.bind(g.sound);let sand=false;
      g.sound.surface=k=>{if(k==='sand')sand=true;found(k)};
      try{
        for(let z=-62;z<30&&!sand;z+=2)for(let x=0;x<85&&!sand;x+=2){
          const y=s.world.terrain(x,z),water=s.world.fluid(x,z);
          if(y===null||(water!==null&&y<water))continue;
          s.position=[x,y,z];s.grounded=true;s.swimming=false;s.velocity=[3,0,0];g.updateSound(.65);
        }
      }finally{g.sound.surface=found;}
      if(!sand)throw Error('no dry sand contact');
    }""")
    page.wait_for_function("soundStarts.some(k=>k.startsWith('sand-'))")
    sounds=page.evaluate("Array.from(new Set(soundStarts))")
    events=page.evaluate("""()=>{
      const angler=g.oceanAdventure.angling,spot=g.zones.interactables.find(i=>i.id==='fish-harbor-pier');
      const ctx=a.ctx,osc=ctx.createOscillator.bind(ctx),noise=ctx.createBufferSource.bind(ctx);
      let tones=0,noises=0;
      ctx.createOscillator=()=>{tones++;return osc()};ctx.createBufferSource=()=>{noises++;return noise()};
      const results={};function count(fn){const before=tones+noises;fn();return tones+noises-before}
      try{
        s.teleport(spot.position);spot.act();results.cast=count(()=>angler.action());
        const line=angler.session;
        line.timer=0;results.float=count(()=>angler.update(1,.016));
        line.timer=0;results.bite=count(()=>angler.update(2,.016));
        results.duck=a.biteUntil>ctx.currentTime;
        results.reel=count(()=>angler.action());
        line.progress=1;results.caught=count(()=>angler.update(3,.016));angler.stop();
        const game=g.sports;game.open(g.sportsPark.courts.find(c=>c.sport==='basketball'));game.start();
        const match=game.match;
        function shot(x){match.launch(0,{x,z:0},'shot',1,.5,3.05);match.advanceFlight(1);}
        results.net=count(()=>shot(12.425));results.netState=match.flight.kind;
        results.rim=count(()=>shot(12.68));results.rimState=match.flight.kind;game.stop();
      }finally{ctx.createOscillator=osc;ctx.createBufferSource=noise}
      return results;
    }""")
    assert all(events[k]>0 for k in ['cast','float','bite','reel','caught','net','rim']),events
    assert events['duck'] and events['netState']=='netDrop' and events['rimState']=='rebound',events
    page.evaluate("()=>{at(2,17);g.pauseGame()}")
    page.locator('.audio-settings summary:visible').click()
    page.get_by_label('音乐音量',exact=True).focus()
    page.keyboard.press('Home')
    page.keyboard.press('ArrowRight')
    page.get_by_label('总静音',exact=True).check()
    stored=page.evaluate("JSON.parse(localStorage.getItem('slimefable.sound.v1'))")
    assert stored['muted'] and stored['music']==.01,stored
    page.get_by_label('总静音',exact=True).uncheck()
    page.locator('[data-sound="music"]:visible').evaluate("el=>{el.value='64';el.dispatchEvent(new Event('input',{bubbles:true}))}")
    page.screenshot(path=str(OUT/'island-audio-settings.jpg'),type='jpeg',quality=88)
    page.set_viewport_size({'width':390,'height':760})
    assert page.get_by_label('动作音效音量',exact=True).is_visible()
    page.get_by_label('动作音效音量',exact=True).focus()
    page.keyboard.press('End')
    page.evaluate("()=>{g.toTitle()}")
    page.locator('.layer-title .audio-settings summary').click()
    assert page.get_by_label('动作音效音量',exact=True).input_value()=='100'
    page.evaluate("""()=>{window.saved=a.media.currentTime;Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));}""")
    page.wait_for_function("a.ctx.state==='suspended'")
    before=page.evaluate('a.ctx.currentTime')
    page.wait_for_timeout(200)
    assert abs(page.evaluate('a.ctx.currentTime')-before)<.01
    page.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}")
    page.wait_for_function("a.ctx.state==='running'")
    assert page.evaluate("Math.abs(a.media.currentTime-window.saved)<.6")
    # Both routes into the existing help dialog must survive the legacy audio changes.
    page.evaluate("localStorage.setItem('slimefable-match-muted-v1','1')")
    page.goto(url+'level.html?id=0101-match',wait_until='domcontentloaded')
    assert page.locator('[data-mute]').get_attribute('aria-pressed')=='true'
    page.locator('[data-mute]').click()
    assert page.evaluate("localStorage.getItem('slimefable-match-muted-v1')")=='0'
    for w,h in [(390,760),(960,540)]:
        page.set_viewport_size({'width':w,'height':h})
        launch=page.locator('.gate-help-launch')
        launch.wait_for()
        if w==390:launch.click()
        else:page.keyboard.press('F1')
        scroll=page.locator('dialog[open] .gh-scroll')
        page.locator('dialog[open] .gh-steps summary').click()
        scroll.evaluate('(el)=>{el.scrollTop=el.scrollHeight}')
        page.keyboard.press('Escape')
        assert not scroll.is_visible()
    assert not errors,errors
    page.close()
    return {'islands':tracks,'recordings':sounds,'events':events,'settings':stored,'resumeSameSong':True,'helpSizes':['390x760','960x540']}

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--only',choices=['preview','harbour'])
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
        if args.only!='harbour':
            data=preview(Path(tmp))
            (OUT/'island-audio-samples.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        if args.only!='preview':
            with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist'))) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try: data=harbour(browser,'http://127.0.0.1:%d/'%server.server_port)
                finally: server.shutdown()
                (OUT/'island-audio-browser.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        browser.close()
