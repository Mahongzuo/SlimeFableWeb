"""Check native media endings and actual production music gains in an isolated save."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/voyage-album')
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/'
book=json.loads(Path(__file__).with_name('scorebook.json').read_text(encoding='utf8'))
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--disable-pointer-lock','--autoplay-policy=no-user-gesture-required'])
    p=b.new_page(viewport={'width':900,'height':600},locale='zh-CN')
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeClockMinute:720,
        life:{home:{ranch:{starter:'later'}}}}))""")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.url) if '/audio/' in r.url and r.status>=400 else None)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
    if p.locator('[data-entry-later]').is_visible():p.locator('[data-entry-later]').click()
    p.keyboard.press('Shift')
    p.wait_for_function("__game.sound.ctx?.state==='running'&&__game.sound.current==='home'")
    ev=p.evaluate
    ev("""async()=>{
      await __game.sportsPark.ready;__app.renderer.setAnimationLoop(null);
      const m=__game.sound,score=m.score;
      const source=()=>score.live?.audio??m.media;
      const delay=t=>new Promise(r=>setTimeout(r,t));
      const until=async pred=>{
         for(let i=0;i<330;i++){if(pred())return;await delay(22)}
         throw Error([source().src,source().paused,source().readyState,source().error?.message].join(','))
      };
      const read=async probe=>{
         const a=source();
         await until(()=>a.readyState>=3&&!a.paused&&a.currentTime>0);
         const file=decodeURIComponent(a.currentSrc.split('/').pop());
         let peak=0;
         if(probe){
           const bus=score.live?.gain??m.trackGain;
           const tap=m.ctx.createAnalyser(),data=new Float32Array(tap.fftSize);
           bus.connect(tap);
           a.currentTime=16;
           await until(()=>a.currentTime>16.08&&!a.seeking);
           for(let i=0;i<70&&peak<.001;i++){
             await delay(24);
             tap.getFloatTimeDomainData(data);
             for(const v of data)peak=Math.max(peak,Math.abs(v));
           }
           bus.disconnect(tap);
         }
         return {file,seconds:a.duration,peak};
      };
      const finish=async()=>{
         const a=source(),old=a.src;
         let ended=false;
         a.addEventListener('ended',event=>ended=event.isTrusted,{once:true});
         a.currentTime=a.duration-.16;
         await until(()=>ended&&a.src!==old&&a.readyState>=3&&!a.paused);
      };
      const set=(island,special)=>m.update({...m.scene,island,special,submerged:false});
      window.check=async ([id,cluster])=>{
         if(cluster>=0){
           if(!m.away)m.travel(true,'stars');
           __game.stars.musicDestination(cluster+'/'+id);
           await until(()=>score.live?.key==='stars/'+cluster+'/'+id);
         }else if(id==='palace'||id==='cliff'){
           set(null,id);await until(()=>score.live?.song===id);
         }else{
           set(id,undefined);await until(()=>m.current===id&&!score.live);
         }
         const tracks=[];
         for(let i=0;i<4;i++){
           tracks.push(await read(i<3));
           if(i<3)await finish()
         }
         return tracks
      };
      window.pauseAndReturn=async()=>{
        const a=source();a.currentTime=12;await until(()=>!a.seeking);
        score.pause();await delay(100);
        if(!a.paused)throw Error('pause');
        score.resume();await until(()=>!a.paused&&a.currentTime>12.1);
        m.encounter('fight');await until(()=>score.live?.song==='pursuit');
        m.encounter(null);await until(()=>source()===a&&!a.paused);
        __game.stars.musicDestination('');await until(()=>score.live?.key==='stars/');
        const cruise=await read(false);
        m.travel(false);set('home',undefined);
        await until(()=>m.current==='home'&&!score.live);
        const home=[await read(false)];
        for(let i=0;i<3;i++){await finish();home.push(await read(false))}
        return {cruise,home}
      };
    }""")
    report={'build':ev("[...document.scripts].find(x=>x.src.includes('/home-')).src"),'locations':{},'errors':errors}
    for place in book:
        loc,cluster=place['id'],place['cluster']
        tracks=ev('args=>check(args)',[loc,cluster])
        files=[row['file'] for row in tracks]
        print(loc,files,flush=True)
        pair=[t['file']+'.ogg' for t in place['tracks']]
        assert files[3]==files[0] and len(set(files))==3
        if cluster>=0:
            assert files[:3]==pair+['stars.mp3'],files
        else:
            expected={'palace':'palace.mp3','cliff':'cliff.mp3','cangque':'仓-','atlantis':'亚特兰蒂斯-','four-harbors':'四津-'}[loc]
            assert files[0].startswith(expected) and files[1:3]==pair,files
        assert all(row['peak']>.0001 and row['seconds']>65 for row in tracks[:3]),tracks
        report['locations'][loc]=tracks
        (out/'playback.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    report.update(ev('pauseAndReturn()'))
    assert report['cruise']['file']=='stars.mp3'
    assert all(t['file'].startswith(s) for s,t in zip(['凝露-','凝露-廊下晴光-','凝露-归港灯火-','凝露-'],report['home']))
    assert report['home'][0]['file']==report['home'][3]['file']
    assert not errors,errors
    (out/'playback.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    b.close()
