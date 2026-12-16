"""Headless checks for the island tracker, with a temporary save and no pointer lock."""
import base64
import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('qa/evidence/route-glints')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
    p=browser.new_page(viewport={'width':1280,'height':850},has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:errors.append(msg.text) if 'Shader Error' in msg.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:800,
        meta:{createdAt:1777777777700},life:{home:{ranch:{starter:'capybara',animals:[]}}}}))""")
    p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=150000)
    print(p.evaluate("""()=>{window.g=__game;window.s=__slime;window.a=g.app;window.m=g.historyMap;
      document.querySelector('dialog[open] [data-action=close]')?.click();g.ui.dismissKeysHint();
      a.renderer.setPixelRatio(1);a.renderer.setAnimationLoop(null);
      window.stand=(x,z)=>{m.cancel();s.teleport([x,s.world.support(x,z,s.world.terrain(x,z)+1,true)??0,z]);
        for(let i=0;i<5;i++)a.step(.04);m.update(.6)};
      stand(1.5,17);return [...document.scripts].map(i=>i.src).find(x=>x.includes('/home-'))}"""),flush=True)
    p.keyboard.press('m')
    p.locator('.history-map-dialog select').select_option('sports-basketball')
    p.locator('.hm-card').get_by_role('button',name='追踪',exact=True).click()
    def snapshot(name,pitch,arm,minute):
        result=p.evaluate("""async ([pitch,arm,minute])=>{
          for(let i=0;i<1000&&!m.arrows.visible;i++){
            m.update(.08);await new Promise(r=>setTimeout(r,2));
          }
          if(!m.arrows.visible)throw Error('No route '+m.status.textContent);
          a.director.setTime(minute);a.director.mode='clear';
          const p=s.position,aim=m.segments.slice(m.cursor).find(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>3);
          s.pitch=pitch;s.arm=s.currentArm=arm;s.yaw=Math.atan2(p[0]-aim[0],p[2]-aim[2]);
          s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];
          for(let i=0;i<16;i++){a.step(.04);if(i%4===0)await new Promise(r=>setTimeout(r,20));}
          const mat=a.camera.matrix.clone(),marks=[];
          for(let i=0;i<m.arrows.count;i++){
            m.arrows.getMatrixAt(i,mat);const e=mat.elements;
            marks.push([Math.hypot(...e.slice(0,3)),Math.hypot(e[12]-p[0],e[14]-p[2]),m.arrows.geometry.attributes.color?.getW(i)]);
          }
          return {marks,position:s.position,status:m.status.textContent,frame:a.renderer.domElement.toDataURL('image/jpeg',.94)}
        }""",[pitch,arm,minute])
        (out/(name+'.jpg')).write_bytes(base64.b64decode(result.pop('frame').split(',')[1]))
        print(name,json.dumps(result,ensure_ascii=False),flush=True)
        assert 1<=len(result['marks'])<=5
        assert all(w<=.5 and d<=15.1 and 0<=alpha<=1 for w,d,alpha in result['marks'])
        assert not errors,errors
    snapshot('road',.34,3.5,820)
    p.locator('.hm-status button').tap()
    assert p.evaluate("!m.tracked&&!m.dots.count&&!m.arrows.count")
    p.evaluate("stand(-62,67);m.track('park-swing')")
    snapshot('meadow',.22,2.6,1250)
    snapshot('meadow-day',.34,3.2,735)
    p.evaluate("stand(-45,68);m.track('park-swing')")
    snapshot('grass-night',.24,2.6,1090)
    snapshot('grass',.32,2.6,960)
    if '--walk' in sys.argv:
        # Fixed simulation steps keep the capture independent of encoder speed.
        proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','25',
            '-vcodec','mjpeg','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17',
            '-movflags','+faststart',str(out/'walk.mp4')],stdin=subprocess.PIPE)
        try:
            for frame in range(150):
                shot=p.evaluate("""i=>{
                  const p=s.position,t=m.segments.slice(Math.max(1,m.cursor)).find(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>.36);
                  if(i>=25&&i<132&&m.tracked&&t){
                    const dx=t[0]-p[0],dz=t[2]-p[2],d=Math.hypot(dx,dz),turn=Math.atan2(-dx,-dz)-s.yaw;
                    s.setGardenWalk([dx/d,dz/d]);s.yaw+=.14*Math.atan2(Math.sin(turn),Math.cos(turn));
                  }else s.setGardenWalk(null);
                  a.step(.04);return a.renderer.domElement.toDataURL('image/jpeg',.94)
                }""",frame)
                data=base64.b64decode(shot.split(',')[1])
                proc.stdin.write(data)
                if frame in [40,80,120]:(out/f'walk-{frame}.jpg').write_bytes(data)
        finally:
            proc.stdin.close()
            assert proc.wait()==0
        print('walk',p.evaluate('[s.position,m.tracked,m.status.textContent]'),flush=True)
    p.evaluate("stand(-14,52);m.track('park-swing')")
    snapshot('park',.31,2.6,930)
    p.evaluate("stand(-10,61);m.track('park-swing')")
    snapshot('approach',.30,2.6,800)
    p.evaluate("""()=>{s.teleport(m.spots.find(t=>t.id===m.tracked).position);m.update(.4)}""")
    assert p.evaluate("!m.tracked&&!m.dots.visible&&!m.arrows.visible")
    p.evaluate("stand(1.5,17);m.track('fish-harbor-pier')")
    snapshot('pier',.24,2.6,1020)
    p.set_viewport_size({'width':420,'height':820})
    p.emulate_media(reduced_motion='reduce')
    snapshot('portrait',.34,3.6,775)
    p.screenshot(path=out/'portrait-hud.jpg',quality=90)
    p.evaluate("m.cancel()")
    assert p.evaluate("!m.tracked&&!m.dots.visible&&!m.arrows.visible")
    browser.close()
