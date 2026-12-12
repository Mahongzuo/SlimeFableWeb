"""Capture the live harbor with a fixed date, camera and weather."""
import base64, json, math, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1]/'qa/evidence/portal-relief'
out.mkdir(exist_ok=True, parents=True)
before = '--before' in sys.argv
low = '--low' in sys.argv
if before: out=out/'v2'
night = '--night' in sys.argv
prefix = 'low-' if low else 'night-' if night else ''
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    p = b.new_page(viewport={'width':1800,'height':900},has_touch=True)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:1400]) if m.type=='error' or 'Shader Error' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'%s',homeWeather:'clear',homeClockMinute:%d}));""" % ('low' if low else 'medium' if night else 'high',1320 if night else 835))
    p.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
    p.goto('http://127.0.0.1:5180/?date=1212',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=150000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.tap()
    if '--help-test' in sys.argv:
        for w,h in [(1200,680),(422,830)]:
            p.set_viewport_size(dict(width=w,height=h))
            for touch in (False, True):
                if touch:p.locator('[data-act="guide"]:visible').first.tap()
                else:p.keyboard.press('F1')
                modal=p.locator('.guide-modal')
                modal.locator('[data-guide-sec="portals"]').tap(timeout=5000)
                modal.locator('.g-card:visible').last.scroll_into_view_if_needed(timeout=5000)
                if touch:modal.locator('.g-close').tap()
                else:p.keyboard.press('F1')
                p.wait_for_function("__game.state==='play'")
        p.set_viewport_size(dict(width=1800,height=900))
        print('F1 and touch guide passed',flush=True)
    print(p.evaluate("""()=>{
        Object.assign(window,{a:__app,g:__game,s:__slime,eye:null,look:null});
        a.renderer.setAnimationLoop(null); g.ui.setImmersive(true,false);
        a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld()}});
        window.shot=([x,y,z,X,Y,Z,fov,focus])=>{
            eye=[x,y,z];look=[X,Y,Z];a.camera.fov=fov;a.camera.updateProjectionMatrix();
            if(focus){
                let {position:[px,,pz],yaw}=g.portals[focus-1].slot;
                s.teleport([px+Math.sin(yaw)*2,.07,pz+Math.cos(yaw)*2]);s.velocity=[0,0,0];
            }
            a.pipeline.time=18;
            for(let j=0;j<(focus?15:5);j++)a.step(.04);
            if(focus&&g.portals[focus-1].hover<.9)throw Error('No focus '+focus);
            return a.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
        };
        for(let i=0;i<23;i++)a.step(.04);
        return [performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/home-')),g.portals.map(p=>p.gate?.kind||p.gate?.type)]
    }"""),flush=True)
    def snap(name,*cam):
        data=p.evaluate('cam=>shot(cam)',cam)
        (out/(prefix+name+'.jpg')).write_bytes(base64.b64decode(data))
        print(name,errors[:1],flush=True)
        assert not errors
    if before:
        assert p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('home-BvVFNT97'))"),'Preserve the previous release'
    if '--window' in sys.argv or '--travel' in sys.argv or '--coverage' in sys.argv:
        # Freeze all gates at the same timestamp across the sweep, independently of elapsed load time.
        p.set_viewport_size(dict(width=1440,height=810))
        p.evaluate('''()=>{
          window.phase=17.82
          a.ctx.onUpdate(()=>{
            for(const q of g.portals)q.update(phase,.04)
            g.portalParticles.sync(phase,g.portals)
          })
          window.frameAt=([i,theta,r,phaseIn,h=2.07,fov=40])=>{
            phase=phaseIn
            const q=g.portals[i-1],{position:[x,,z],yaw}=q.slot
            eye=[x+r*Math.sin(yaw+theta),h,z+r*Math.cos(yaw+theta)]
            look=[x,2.07,z]
            a.camera.fov=fov;a.camera.updateProjectionMatrix()
            a.step(1/24)
            return a.renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1]
          }
        }''')
        if '--coverage' in sys.argv:
            report=p.evaluate('''()=>{
              const T=a.ctx.THREE,r=a.renderer,original=r.render, list=g.portals
              const stages=list.map(q=>q.sculpture.root.parent), drawn=new Set(), captures=[]
              let view=null
              r.render=function(s,c){
                let current=view
                if(s===a.ctx.scene)view=c
                const i=stages.indexOf(s)
                if(i>=0 && view===a.camera){drawn.add(i);captures[i]=c.clone()}
                try{return original.call(r,s,c)}finally{view=current}
              }
              const rt=new T.WebGLRenderTarget(1024,512)
              const pixels=new Uint8Array(1024*512*4)
              const bg=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
              const results=[]
              // Expand only the horizontal bounds of the real off-axis frustum.
              // Its central quarter is the original gate aperture, without trim or edge fade.
              for (const idx of [5,4]){
                const {hub,orbit,ring,root}=list[idx].sculpture,stage=stages[idx]
                for(const angle of [0,30,45,60,78,-45]){
                  drawn.clear()
                  frameAt([idx+1,angle*Math.PI/180,4.6,17.82])
                  if(!drawn.has(idx))throw Error('missing interior '+idx+' '+angle)
                  const c=captures[idx],prev=r.getRenderTarget()
                  const visible=stage.children.map(o=>o.visible)
                  stage.children.forEach(o=>o.visible=o===root)
                  orbit.visible=ring.visible=false
                  c.projectionMatrix.premultiply(new T.Matrix4().makeScale(.25,1,1))
                  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
                  r.setRenderTarget(rt);r.setClearColor(0,0);r.clear()
                  original.call(r,stage,c)
                  r.readRenderTargetPixels(rt,0,0,1024,512,pixels)
                  r.setRenderTarget(prev);r.setClearColor(bg,alpha)
                  orbit.visible=ring.visible=true
                  stage.children.forEach((o,i)=>o.visible=visible[i])
                  let total=0,inside=0,clear=0
                  // Project rays from the opening to the front of the two lacquer
                  // posts in plaza-art.ts (center +/-1.15, width and depth .374).
                  const t=.187/c.position.z
                  for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
                    total++
                    const x=(i>>2)%1024
                    if(x<384||x>=640)continue
                    inside++
                    const sx=((x+.5-384)/128-1)*.94, sy=.28+((i>>12)+.5)/512*3.58
                    const px=sx+(c.position.x-sx)*t,py=sy+(c.position.y-sy)*t
                    if(Math.abs(px)<.963 || py<.46 || py>2.84)clear++
                  }
                  if(!total)throw Error('empty reference')
                  results.push({door:idx+1,angle,inside,total,coverage:+(inside/total).toFixed(4),afterPosts:+(clear/total).toFixed(4)})
                }
              }
              rt.dispose()
              drawn.clear()
              const q=list[5]
              q.group.visible=false
              frameAt([6,0,4.6,17.82])
              const hiddenSkipped=!drawn.has(5)
              q.group.visible=true
              drawn.clear()
              eye=[1,3,17];look=[-8,3,17];a.step(.04)
              const awayCount=drawn.size
              const {position:[x,,z],yaw}=q.slot, crossing=[]
              look=[x-3*Math.sin(yaw),1.78,z-3*Math.cos(yaw)]
              for(let j=0;j<=44;j++){
                const d=(31-j)*.05
                eye=[x+d*Math.sin(yaw),1.78,z+d*Math.cos(yaw)]
                phase+=1/24
                drawn.clear()
                a.step(1/24)
                const mat=q.group.getObjectByName('fx-portal-membrane').material
                crossing.push({d:+d.toFixed(2),rendered:drawn.has(5),window:q.uniforms.uWindow.value,
                  blending:mat.transparent&&!mat.depthWrite})
              }
              frameAt([6,0,4.6,17.82])
              const texture=q.uniforms.uInterior.value
              r.render=original
              return {results,hiddenSkipped,awayCount,crossing,width:texture.image.width,height:texture.image.height,
                time:q.uniforms.uTime.value,gl:r.getContext().getError()}
            }''')
            print({k:v for k,v in report.items() if k!='crossing'},flush=True)
            (out/(prefix+'coverage.json')).write_text(json.dumps(report,indent=2),encoding='utf8')
            assert report['hiddenSkipped'] and not report['awayCount'] and not report['gl'] and not errors,errors
            assert all(row['afterPosts'] >= .98 if row['angle']==0 else
                       0 < row['afterPosts'] < 1 if row['angle']==30 else
                       row['afterPosts'] < .5 if abs(row['angle'])==45 else
                       row['afterPosts'] < .1 for row in report['results'])
            assert all(0<=row['window']<=1 and (row['d']>.22 or not row['rendered']) and
                       (not .15<=row['d']<=.45 or row['blending']) for row in report['crossing'])
        if '--window' in sys.argv:
            for door in [6,5,1,2,3,4]:
                for angle in [0,30,45,60,78,-45,180] if door>=5 else [0,45]:
                    data=p.evaluate('frame=>frameAt(frame)',[door,math.radians(angle),4.6,17.82])
                    (out/(prefix+f'frame-{door}-{angle}.jpg')).write_bytes(base64.b64decode(data))
                print(door,errors[:1],flush=True)
            if not before:
                for j,r in enumerate([1.55,.65,.42,.32,.24,.19,.15,.07,.015,-.015,-.07,-.15,-.19,-.24,-.32,-.42,-.65,-1.55]):
                    data=p.evaluate('frame=>frameAt(frame)',[6,0,r,17.82,2.04,68])
                    (out/(prefix+f'pass-{j}.jpg')).write_bytes(base64.b64decode(data))
        if '--travel' in sys.argv:
            pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','24','-i','-','-an','-vcodec','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'travel.mp4')],stdin=subprocess.PIPE)
            for door in [6,5]:
                for step in range(144):
                    k=step/143
                    angle=math.radians(67)*math.cos(math.pi*k)
                    data=p.evaluate('frame=>frameAt(frame)',[door,angle,4.6,17.82+step/24,2.23,40])
                    pipe.stdin.write(base64.b64decode(data))
                print('travel',door,flush=True)
            pipe.stdin.close()
            assert pipe.wait()==0
        assert not errors,errors
        b.close()
        sys.exit(0)
    assert not before,'Use --before only with the old build and --window or --travel'
    if not before:
        p.evaluate('''()=>{
            const dials=new Set(), crests=new Set()
            for (const gate of g.portals) {
                const disc=gate.group.getObjectByName('fx-portal-membrane'), u=disc.material.uniforms
                if (gate.group.getObjectByName('fx-mode-symbol')) throw Error('legacy model')
                if(gate.group.getObjectByName('fx-portal-sculpture'))throw Error('world-space emblem')
                const rig=gate.sculpture.root
                if(!rig.parent.isScene || rig.parent===a.ctx.scene)throw Error('not isolated')
                const mesh=rig.getObjectByName('fx-portal-dial')
                dials.add(mesh.geometry)
                const parts=[]
                rig.traverse(o=>{if(o.isMesh){if(!o.userData.walkThrough)throw Error('collider');parts.push(o.name)}})
                crests.add(parts.join(','))
                const initial=gate.gate
                gate.setGate(null,false);gate.update(17,2)
                if (disc.visible || rig.visible) throw Error('gate did not close')
                gate.setGate(initial,false);gate.update(18,2)
                if (!disc.visible || !rig.visible || u.uOpen.value<.99) throw Error('gate did not recover')
            }
            const textures=new Set(g.portals.map(gate=>gate.uniforms.uInterior.value).filter(Boolean))
            if(textures.size!==1)throw Error('atlas sharing')
            if (dials.size!==1||crests.size!==6) throw Error('art mismatch')
        }''')
        print('isolated stages, shared atlas, unique emblems, close/reopen passed',flush=True)
    if '--movie' in sys.argv or '--orbit' in sys.argv:
        p.set_viewport_size(dict(width=1440,height=810))
        pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','24','-i','-','-an','-vcodec','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out/('orbit.mp4' if '--orbit' in sys.argv else 'plaza.mp4'))],stdin=subprocess.PIPE)
        if '--orbit' in sys.argv:
            for ix,door in enumerate([6,5,3,1,2,4]):
                x,_,z=p.evaluate('i=>g.portals[i-1].slot.position',door)
                yaw=math.atan2(10-x,17-z)
                for step in range(84):
                    t=step/83
                    angle=yaw+(-1)**ix*1.08*math.cos(math.pi*t)
                    pos=[x+3.75*math.sin(angle),2.48+.56*math.cos(math.pi*t),z+3.75*math.cos(angle)]
                    target=[x,2.07,z]
                    data=p.evaluate('''([eyePos,target])=>{
                      eye=eyePos;look=target;a.camera.fov=39;a.camera.updateProjectionMatrix();
                      a.step(1/24)
                      return a.renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
                    }''',[pos,target])
                    pipe.stdin.write(base64.b64decode(data))
                print('orbit',door,flush=True)
        for i in range(168 if '--movie' in sys.argv else 0):
            k=(1-math.cos(math.pi*i/167))/2
            angle=-1.19+2.38*k
            data=p.evaluate('''([x,y,z,X,Y,Z])=>{
               eye=[x,y,z];look=[X,Y,Z];a.camera.fov=43;a.camera.updateProjectionMatrix();
               a.step(1/24)
               return a.renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
            }''',[10+1.95*math.cos(angle),2.9-.9*math.sin(k*math.pi),17+1.95*math.sin(angle),10+8*math.cos(angle),2.05,17+8*math.sin(angle)])
            pipe.stdin.write(base64.b64decode(data))
        pipe.stdin.close()
        assert pipe.wait()==0 and not errors,errors
        b.close()
        sys.exit(0)
    if '--angle-test' in sys.argv:
        snap('shield-left',13.76,2.58,22.02,10.39,2.05,24.55,32)
        for ix in range(9):
            data=p.evaluate('''i=>{
                eye=[6.58,2.96,22.5];look=[12.1,2.18,24.42]
                a.camera.fov=32;a.camera.updateProjectionMatrix()
                for(let j=0;j<8;j++)a.step(.041)
                return a.renderer.domElement.toDataURL('image/jpeg',.98).split(',')[1]
            }''',ix)
            (out/('sweep-'+str(ix)+'.jpg')).write_bytes(base64.b64decode(data))
        assert not errors, errors
        b.close()
        sys.exit(0)
    snap('player',7.1,3.03,22.55,12.1,2.23,24.4,32)
    snap('reverse',12.2,2.08,27.5,10.41,2.10,24.99,55)
    snap('side',10.6,2.97,19.25,13.04,2.13,24.55,41)
    snap('oblique',14.36,2.95,22.14,10.41,2.16,24.99,40)
    snap('pairs',9.5,2.57,17.72,12.83,2.04,24.2,36)
    snap('plaza',1,5.6,17,14,1.65,17,56)
    snap('east',5.7,3.55,14.7,15,2,21,36)
    snap('west',5.7,3.55,19.3,15,2,13,36)
    if not before:
        snap('low',12,.46,15.5,16,2.05,20.1,50)
        snap('far',-5,6,17,13,1.95,17,45)
        for i in range(1,7):
            x,_,z=p.evaluate('i=>g.portals[i-1].slot.position',i)
            snap('gate-'+str(i),10+(x-10)*.48,2.8,17+(z-17)*.48,x,2.05,z,37,i)
    print('errors',errors,flush=True)
    assert not errors
    b.close()
