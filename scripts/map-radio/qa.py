"""Production media-element test. Seek near each end and let Chromium dispatch ended."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,runpy
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5190/'
out=Path('qa/evidence/map-radio')
out.mkdir(parents=True,exist_ok=True)
report={}
def record(key,val):
    report[key]=val
    print(key,str(val)[:230],flush=True)
    (out/'browser.json').write_text(json.dumps(report,indent=2),encoding='utf8')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1000,'height':600})
    p.set_default_timeout(250000)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)[:200]))
    p.on('response',lambda r:errors.append(r.url) if '/audio/' in r.url and r.status>=400 else None)
    p.add_init_script(runpy.run_path('scripts/qa-element-audio.py')['PROBE'])
    p.goto(base+'?city=beijing',wait_until='domcontentloaded')
    e=p.evaluate
    p.wait_for_function("window.__game?.atlas?.local&&!__game.atlas.loading")
    p.keyboard.press('Shift')
    e("""()=>{__app.renderer.setAnimationLoop(null);window.m=__game.sound;window.score=m.score;
       window.playing=()=>score.live?.audio??m.media;
       window.trim=src=>decodeURIComponent(src.split('/').pop());
       window.finish=async()=>{
          const a=playing(),was=a.src;
          const until=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,40))}
            throw Error(JSON.stringify([was,a.src,a.readyState,a.duration,a.currentTime,a.paused,a.error?.message]))};
          await until(()=>a.readyState>=3&&a.duration>1&&!a.paused);
          a.currentTime=a.duration-.21;
          await until(()=>a.src!==was&&a.readyState>=3&&!a.paused&&a.currentTime>0);
          return trim(a.src);
       }}""")
    record('build',e("document.querySelector('script[src*=home-]').src"))
    record('entry',e('[m.destination,trim(playing().src),m.away]'))
    assert report['entry'][0].endswith('beijing') and report['entry'][1]=='atlas.mp3'
    def run(key,n=4):
        results=[e("trim(playing().src)")]
        for _ in range(n):
            results.append(e('finish()'))
            record(key,results)
        assert len(set(results[1:4]))==min(3,n)
        assert all(x!=y for x,y in zip(results,results[1:]))
    run('beijing')
    prior=e('playing().src')
    e("m.encounter('fight')")
    p.wait_for_timeout(1500)
    e('m.encounter(null)')
    assert e('playing().src')==prior
    e("m.setDestination('vol01/japan')")
    run('japan',3)
    e("""()=>{m.travel(false);window.scene=(island,special)=>m.update({...m.scene,island,special,submerged:false});
      scene('home')}""")
    for island in ['home','cangque','four-harbors','atlantis']:
        e("k=>scene(k)",island)
        p.wait_for_timeout(650)
        run(island,3)
    for theme in ['palace','cliff','flight']:
        e("k=>scene(null,k)",theme)
        run(theme,3)
    e("""()=>{m.travel(true,'stars');m.setDestination('4/io')}""")
    run('volcanic',3)
    e('score.pause()')
    assert e('playing().paused')
    e('score.resume()')
    p.wait_for_function('!playing().paused')
    rows=json.loads((out/'levels.json').read_text())
    record('decoded',e("""async keys=>{const ctx=m.ctx;let n=0;
        for(const k of keys){
          const resp=await fetch('./audio/variations/'+k+'.ogg');
          const buffer=await ctx.decodeAudioData(await resp.arrayBuffer());
          if(!resp.ok||buffer.duration<45)throw Error(k);n++;
        }return n}""",[r['file'] for r in rows]))
    record('errors',errors)
    assert not errors
    b.close()
