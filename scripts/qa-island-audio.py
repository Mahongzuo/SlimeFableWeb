"""Render the shipped scores with Web Audio, then exercise the production harbour in headless Chrome."""
import argparse, base64, functools, http.server, json, subprocess, tempfile, threading, wave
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

def preview(browser,temp):
    # Bundle the exact instrument/score sources for faster-than-real-time rendering.
    entry="export * from './src/audio/score';export * from './src/audio/instruments';export * from './src/audio/mix';export * from './src/audio/effects';"
    script=temp/'audio.js'
    subprocess.run(['node','node_modules/esbuild/bin/esbuild','--bundle','--platform=browser','--global-name=music',
                    '--outfile='+str(script)],input=entry.encode(),cwd=ROOT,check=True)
    page=browser.new_page()
    page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page.add_script_tag(path=str(script))
    rows=[]
    pcm=temp/'samples.wav'
    with wave.open(str(pcm),'wb') as wav:
        wav.setparams((2,2,32000,0,'NONE',''))
        for island in ['home','cangque','atlantis','four-harbors']:
            for idx in range(3):
                data=page.evaluate("""async ([island,index])=>{
                  const song=music.songbook[island][index],rate=32000,len=12;
                  const ctx=new OfflineAudioContext(2,len*rate,rate),env=ctx.createGain(),beat=60/song.bpm;
                  env.connect(music.output(ctx,'music'));env.gain.setValueAtTime(.01,0);
                  env.gain.linearRampToValueAtTime(.85,.6);env.gain.setValueAtTime(.85,len-1);
                  env.gain.linearRampToValueAtTime(0,len-.12);
                  for(const n of music.arrange(song)){
                    if(n.beat*beat>=len-.1)break;
                    music.voice(ctx,env,n,n.beat*beat+.035,beat);
                  }
                  const buf=await ctx.startRendering(),dst=new Int16Array(buf.length*2);
                  let peak=0,sum=0;
                  for(let c=0;c<2;c++){const samples=buf.getChannelData(c);
                    for(let i=0;i<samples.length;i++){const v=samples[i];dst[2*i+c]=Math.round(32767*v);
                      peak=Math.max(peak,Math.abs(v));sum+=v*v;}}
                  const bytes=new Uint8Array(dst.buffer);let raw='';
                  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
                  return {title:song.title,duration:music.tuneSeconds(song),peak,rms:Math.sqrt(sum/dst.length),pcm:btoa(raw)};
                }""",[island,idx])
                wav.writeframes(base64.b64decode(data.pop('pcm')))
                assert .015<data['peak']<.9 and data['rms']>.007,data
                rows.append(dict(island=island,offset=len(rows)*12,**data))
    peak=page.evaluate("""async ()=>{
      const ctx=new OfflineAudioContext(1,48000,48000),live=new Proxy(ctx,{get(target,key){
        if(key==='state')return 'running';const value=Reflect.get(target,key,target);
        return typeof value==='function'?value.bind(target):value;
      }});
      music.attachEffects(live,()=>{});let oscillators=0;
      const original=ctx.createOscillator.bind(ctx);ctx.createOscillator=()=>{oscillators++;return original();};
      for(let i=0;i<100;i++)for(const cue of ['harvest','shell','rim','bite','friend'])music.playCue(cue);
      const data=(await ctx.startRendering()).getChannelData(0);let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v));
      return {peak,oscillators};
    }""")
    assert 0<peak['peak']<.92 and peak['oscillators']==11,peak
    meta=temp/'chapters.txt'
    meta.write_text(';FFMETADATA1\n'+''.join('[CHAPTER]\nTIMEBASE=1/1000\nSTART=%d\nEND=%d\ntitle=%s\n'%
        (r['offset']*1000,(r['offset']+12)*1000,r['title']) for r in rows),encoding='utf8')
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(pcm),'-i',str(meta),
                    '-map_metadata','1','-map_chapters','1','-c:a','aac','-b:a','112k','-movflags','+faststart',
                    str(OUT/'island-audio-preview.m4a')],check=True)
    page.close()
    return {'tracks':rows,'stackedCues':peak}

def harbour(browser,url):
    page=browser.new_page(viewport={'width':1024,'height':850})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeClockMinute:800}));""")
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
        info=page.evaluate("""([x,z])=>{
            at(0,-600);at(x,z);
            const titles=[],gaps=[];
            for(let i=0;i<3;i++){a.nextAt=0;a.tick();titles.push(a.playing.title);
              a.playing.end=a.ctx.currentTime-.01;a.tick();gaps.push(a.nextAt-a.ctx.currentTime);
              if(a.playing)throw Error('missing silence');}
            return {island:a.scene.island,titles,gaps};}""",pos)
        assert info['island']==island and len(set(info['titles']))==3 and all(19.9<=d<=40 for d in info['gaps']),info
        tracks[island]=info
    assert page.evaluate("()=>{at(0,-600);return a.scene.island}") is None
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
    page.evaluate("()=>{at(2,17);a.nextAt=0;a.tick();g.pauseGame()}")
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
    page.evaluate("""()=>{window.saved=a.playing;Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));}""")
    page.wait_for_function("a.ctx.state==='suspended'")
    before=page.evaluate('a.ctx.currentTime')
    page.wait_for_timeout(200)
    assert abs(page.evaluate('a.ctx.currentTime')-before)<.01
    page.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}")
    page.wait_for_function("a.ctx.state==='running'")
    assert page.evaluate("a.playing===window.saved")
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
    return {'rotation':tracks,'events':events,'settings':stored,'resumeSameSong':True,'helpSizes':['390x760','960x540']}

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--only',choices=['preview','harbour'])
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
        if args.only!='harbour':
            data=preview(browser,Path(tmp))
            (OUT/'island-audio-samples.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        if args.only!='preview':
            with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist'))) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try: data=harbour(browser,'http://127.0.0.1:%d/'%server.server_port)
                finally: server.shutdown()
                (OUT/'island-audio-browser.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        browser.close()
