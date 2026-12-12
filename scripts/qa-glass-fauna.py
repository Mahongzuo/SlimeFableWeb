"""Reproducible in-game macro views. Advance the same wildlife clock in both builds."""
from pathlib import Path
import sys
source=Path(__file__).with_name('qa-glass-isles.py').read_text('utf8')
source=source.split('    page=inspection_page(server)')[0].replace("else 'glass-isles')","else 'glass-fauna')").replace('g.ui.setImmersive(true,false)','g.ui.setImmersive(false,false)')
source+="""
    page=inspection_page(server)
    if '--play' in sys.argv:
        page.evaluate("()=>{a.director.mode='clear';a.director.weather.cover=0;a.director.weather.snow=0;frame();frame()}")
        playback=(root/'scripts/nature-glass-holiday.py').read_text('utf8')
        playback=playback.replace('walk([69,10.4,10.5]);act()', 'walk([69,10.4,10.5]);for(let j=0;j<12;j++){frame();await new Promise(done=>requestAnimationFrame(done))}act()').replace('k<105&&!h.clone', 'k<175&&!h.clone')
        exec(compile(playback,'glass-fauna-play','exec'))
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    target=out/('before' if '--before' in sys.argv else 'after')
    target.mkdir(exist_ok=True)
    rows=[]
    reel='--reel' in sys.argv
    if reel:
        import subprocess
        if '--before' in sys.argv:raise ValueError('Use the current production build for the reel')
        pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','25','-i','-', '-pix_fmt','yuv420p','-vcodec','libx264','-preset','fast','-crf','16','-movflags','+faststart',str(out/'wildlife.mp4')],stdin=subprocess.PIPE)
    for key in ['crystal-palace','cliff-house']:
        print(page.evaluate('id=>enter(id)',key),flush=True)
        page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
        page.evaluate('''async()=>{
          if(!location.search.includes('snow')){a.director.mode='clear';a.director.weather.cover=0;a.director.weather.snow=0;frame();frame()}
          window.h=g.holiday.here
          window.run=h.update.bind(h)
          h.update=()=>{}
          await new Promise(resolve=>setTimeout(resolve,1300))
          window.recordAnimal=([i,rare])=>{
           const w=h.wild.list[i],k=w.n,sky=a.director.sky
           const r=[.78,.61,1.05,.61,.595,.385,.57,2.55,1.83,2.65,1.43,.72,1.52,1.45,.56,2.5][k]
           const [x,y,z]=w.origin
           const goal=window.reel?(rare?1.89:6.7):rare?2.66:7.7
           const seed=42+goal-w.phase
           h.clock=999;h.s.event=-1;h.t=seed-3
           s.teleport(move(x+1.35,y,z+2.4));s.velocity=[0,0,0]
           a.camera.position.fromArray(move(x+1,y+1,z+1))
           w.p=[...w.origin];w.fear=0
           for(let q=0;q<75;q++)run(.04,sky,true)
           const [X,Y,Z]=w.p
           const lift=[.196,.1,.22,.09,0,0,0,.51,.052,.21,.22,.07,0,.08,.04,.51][k]
           const a0=w.root.rotation.y+(k===8?.74:k===10?-.77:k===4||k===6?.14:k===0?-.76:k===13?-.68:.84)
           const high=([4,6,14].includes(k)?1.28:k===11?.88:k===5?.71:k===10?.86:k===1?.12:k===3?1:k===0?.65:k===13?.62:.4)
           const below=(k===12||k===9&&!rare||k===8&&!rare)
           const cam=[X+Math.sin(a0)*r,below?(k===12?Y-.6:-1.36):Y+lift+r*high,Z+Math.cos(a0)*r,X,Y+lift,Z]
           if(window.reel) {
             const start=w.p.slice()
             window.rollShot=()=>{
               s.velocity=[0,0,0]
               run(.04,sky,true)
               const delta=w.p.map((x,i)=>x-start[i])
               const v=cam.map((x,i)=>x+delta[i%3])
               eye=move(...v.slice(0,3));look=move(...v.slice(3))
               a.step(.04)
               return a.renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1]
             }
           }
           const data=shot(cam)
           let faces=0,calls=0
           w.root.traverseVisible(o=>{if(o.isMesh){faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;calls++}})
           return {data,n:k,rare,cam,faces,calls,meshes:w.root.children.length}
          }
        }''')
        if reel:
            page.evaluate("()=>{window.reel=true}")
            for i,rare in ([(0,True),(4,True)] if key=='crystal-palace' else [(0,True),(5,False)]):
                page.evaluate('recordAnimal',[i,rare])
                for tick in range(56):
                    pipe.stdin.write(base64.b64decode(page.evaluate('rollShot()')))
                print(key,i,flush=True)
        for i in range(0 if reel else 8):
            for mode in [True,False]:
                obj=page.evaluate('recordAnimal',[i,mode])
                name=str(obj['n'])+('-rest' if mode else '-move')+'.jpg'
                (target/name).write_bytes(base64.b64decode(obj.pop('data')))
                rows.append(obj)
            print('captured',obj['n'],flush=True)
        page.evaluate('()=>{eye=null;h.update=run;o.enterGate(false);frame();if(site.hasTerrain)throw Error("release")}')
    if reel:
        pipe.stdin.close()
        assert pipe.wait()==0
    else:
        (target/'meshes.json').write_text(json.dumps(rows,indent=2),'utf8')
    assert not errors,errors[:2]
    browser.close()
"""
exec(compile(source,'glass-fauna','exec'))

