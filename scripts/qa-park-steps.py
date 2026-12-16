from pathlib import Path
import json
import math
import subprocess
from playwright.sync_api import sync_playwright

out = Path('qa/evidence/park-steps')
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1000,'height':660})
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.clock.set_fixed_time('2026-12-02T12:00:00+08:00')
    errors = []
    page.on('pageerror',lambda exc: errors.append(str(exc)))
    page.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play' && __game.forms.locations.size===3",timeout=150000)
    ev = page.evaluate
    ev("""async()=>{
      window.g=__game;window.s=g.slime;window.a=g.app;window.f=g.forms;window.T=a.ctx.THREE;
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);a.director.setTime(790);a.director.mode='clear';
      __homeCalib.setInstantExposure(true);
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld();}});
      window.rings=Array.from({length:8},(_,i)=>a.scene.getObjectByName('park-ring-'+(i+1)+'-fx'));
      window.go=(x,z)=>s.teleport([x,s.world.terrain(x,z)+.09,z]);go(-12,33);a.step(.025);
    }""")
    print(ev("[rings.map(r=>r?.position.toArray()),[...f.locations],performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/home-'))]"),flush=True)
    result = {}
    result['removed'] = ev("""()=>!a.scene.getObjectByName('zone-park').getObjectByName('garden-build-teahall') &&
      s.world.support(24.8,52.6,10,true)-s.world.terrain(24.8,52.6)<.12""")
    assert result['removed']
    assert ev("rings.every(r=>!r) && !a.scene.getObjectByName('park-start-slab')")
    assert ev("!g.zones.interactables.some(i=>i.id==='park-rings')")
    page.keyboard.press('F3')
    page.wait_for_timeout(2400)
    ev("""()=>{window.view=(camera)=>{window.shot=camera;a.step(.025)};}""")
    for name, eye, target in [
        ('road',[16,3.4,49],[24.8,1.5,52.6]),
        ('stairs',[28,1,47],[23,1.8,55]),
        ('hill',[7,12,45],[23,2,55]),
        ('mushrooms',[-28,6.5,31],[-16,1.3,43]),
        ('start',[-8,2.3,32],[-18,1.3,38])]:
        ev('p=>go(...p)',[target[0],target[2]])
        ev('p=>view(p)',[eye,target])
        page.wait_for_timeout(550)
        ev("a.step(.025);a.step(.025)")
        page.screenshot(path=out/f'{name}.jpg',quality=90)
    result['actors']={}
    video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','17',str(out/'turns.mp4')],stdin=subprocess.PIPE)
    for name in ['phoebe','florolo','guardian']:
        ev("""async id=>{
          window.p=f.locations.get(id);const [x,y,z]=p;
          s.teleport([x,y,z+2.8]);window.shot=[[x+2.15,y+1.13,z+1.8],[x,y+.77,z]];
          f.update(.02);await f.load(id,f.npcs);window.actor=f.npcs.get(id).actor;
          for(let i=0;i<100&&!actor.root.visible;i++){
            a.step(.025);await new Promise(r=>setTimeout(r,30));
          }
          for(let i=0;i<100;i++)f.update(.02);
          a.step(.02);
        }""",name)
        print(name,ev("[p,actor.root.visible,actor.root.rotation.y,g.state,f.available(),f.npcs.get('"+name+"').preparing]"),flush=True)
        assert ev('actor.root.visible')
        page.wait_for_timeout(2500)
        ev("a.step(.02)")
        video.stdin.write(page.screenshot(type='jpeg',quality=92)*8)
        ev("""()=>{const [x,y,z]=p;s.teleport([x+2.6,y,z-1.5]);
          const feet=['Left','Right'].map(k=>actor.root.getObjectByName('mixamorig'+k+'Foot'));
          window.readFeet=()=>[actor.root.rotation.y,...feet.map(o=>o.getWorldPosition(new T.Vector3()).sub(actor.root.position).toArray())];
          window.frames=[readFeet()];}""")
        for i in range(1,66):
            if not i%2:
                ev("a.step(.02);frames.push(readFeet())")
                frame=page.screenshot(type='jpeg',quality=92)
                video.stdin.write(frame)
                if i in (6,18,56):
                    (out/f'{name}-{i}.jpg').write_bytes(frame)
            else:
                ev('f.update(.02);frames.push(readFeet())')
        samples=ev('frames')
        result['actors'][name]=samples
        print('feet',samples[0],samples[6],samples[18],samples[-1],flush=True)
        assert samples[6][1][1]-samples[0][1][1]>.075
        assert samples[18][2][1]-samples[0][2][1]>.075
        assert math.dist(samples[6][2],samples[0][2])<.005
        assert math.dist(samples[18][1],samples[12][1])<.005
        assert abs(samples[-1][0]-math.atan2(2.6,-1.5))<.03
        assert max(abs(b[0]-a[0]) for a,b in zip(samples,samples[1:]))<.12
    video.stdin.close()
    assert video.wait()==0
    (out/'results.json').write_text(json.dumps(result,indent=2))
    print(errors)
    assert not errors
    browser.close()
