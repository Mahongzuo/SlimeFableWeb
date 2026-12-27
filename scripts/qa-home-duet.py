"""Exercise production media transitions without any OS input or pointer lock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib,json,sys

out=Path('qa/evidence/home-duet')
masters=json.loads((out/'masters.json').read_text(encoding='utf8'))
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/'
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-pointer-lock','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    page=b.new_page(viewport={'width':960,'height':600},locale='zh-CN')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeClockMinute:720,life:{home:{ranch:{starter:'later'}}}}));""")
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    if page.locator('[data-entry-later]').is_visible():page.locator('[data-entry-later]').click()
    page.keyboard.press('Shift')
    page.wait_for_function("__game.sound.current==='home'&&__game.sound.ctx?.state==='running'")
    ev=page.evaluate
    ev("""async()=>{
      await __game.sportsPark.ready;__app.renderer.setAnimationLoop(null);
      const m=__game.sound,a=m.media;
      Object.assign(window,{m,a,ended:[],probe:m.ctx.createAnalyser()});
      a.addEventListener('ended',e=>ended.push(e.isTrusted));
      m.trackGain.connect(probe);
      window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
      window.peak=async()=>{
        const data=new Float32Array(probe.fftSize);let peak=0;
        for(let i=0;i<14;i++){await sleep(45);probe.getFloatTimeDomainData(data);
          for(const x of data)peak=Math.max(peak,Math.abs(x))}
        return peak;
      };
      window.visit=id=>m.update({...m.scene,island:id,special:undefined,submerged:false})
    }""")
    build=ev("[...document.scripts].find(x=>x.src.includes('/home-')).src")
    def read():
        page.wait_for_function("a.readyState>=3&&!a.paused&&a.currentTime>.78")
        return ev("""async()=>({file:decodeURIComponent(a.currentSrc.split('/').pop()),duration:a.duration,
          gain:m.trackGain.gain.value,loop:a.loop,peak:await peak(),island:m.current})""")
    def finish():
        src=ev("a.src")
        ev("()=>{a.currentTime=a.duration-.55}")
        page.wait_for_function("prev=>a.src!==prev&&a.readyState>=3&&!a.paused",arg=src)
    rows=[]
    for i in range(4):
        row=read()
        print(row,flush=True)
        rows.append(row)
        expected=masters[i%3]
        assert row['island']=='home' and not row['loop'] and row['peak']>.0001
        assert abs(row['duration']-expected['seconds'])<.1
        assert abs(row['gain']-10**(expected['trim']/20))<.002
        assert hashlib.sha256((Path('dist/assets')/row['file']).read_bytes()).hexdigest()==expected['sha256']
        if i==1:
            saved=ev("()=>{m.travel(true);return [a.src,a.currentTime]}")
            page.wait_for_timeout(250)
            assert ev("a.paused")
            ev('m.travel(false)')
            page.wait_for_function('!a.paused')
            assert ev("a.src")==saved[0] and ev("a.currentTime")>=saved[1]-.01
        if i<3:finish()
    ev("visit('cangque')")
    page.wait_for_function("m.current==='cangque'")
    other=read()
    assert other['file'].startswith('仓-') and other['gain']==1
    finish()
    assert '/audio/variations/' in ev('a.src')
    ev("visit('home')")
    page.wait_for_function("m.current==='home'")
    back=read()
    assert back['file']==rows[0]['file']
    events=ev('ended')
    assert events==[True]*4 and not errors,(events,errors)
    b.close()
    (out/'playback.json').write_text(json.dumps(dict(build=build,tracks=rows,other=other,back=back,events=events,
        travelResume=True,errors=errors),indent=2,ensure_ascii=False),encoding='utf8')
