"""Capture the east quay from the production build without touching the desktop."""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
tag = sys.argv[1] if len(sys.argv)>1 else 'after'
out = root/'qa/evidence/east-quay-market'
out.mkdir(parents=True, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128

with Server(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'dist'))) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1440,'height':864})
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:1400]) if m.type=='error' and '404' not in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'high',homeWeather:'clear',homeClockMinute:760}));""")
    p.goto('http://127.0.0.1:%d/'%server.server_port,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__app.pipeline.time>1.3&&__game.state==='play'",timeout=180000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    e=p.evaluate
    e("""()=>{const app=__app,g=__game;
    g.ui.setImmersive(true,false);
    const c=app.director;c.mode='clear';c.setTime(760);c.update(c.weather.time+600);
    app.ctx.onUpdate(()=>{if(window.pose){
      const [x,y,z,a,h,d]=pose;
      app.camera.position.set(x-2813.883,y+9.74,z);
      app.camera.lookAt(a-2813.883,h+9.74,d);app.camera.updateMatrixWorld();
    }});
    g.oceanAdventure.travelTo(g.anchors.byId('four-harbors/east'))}""")
    p.wait_for_function("!__slime.inputLock&&__slime.grounded&&Math.abs(__slime.position[0]+2432.883)<1",timeout=110000)
    p.wait_for_timeout(1900)
    print(e('__slime.position'),errors,flush=True)
    def shot(name,pose):
        e('v=>{window.pose=v}',pose)
        p.wait_for_timeout(650)
        p.screenshot(path=out/(tag+'-'+name+'.jpg'),quality=94)
    shot('arrival',None)
    shot('plan',[400,76,1,400,0,0])
    shot('port',[386,13,61,399,1,9])
    shot('walk',[381,2.6,33,403,1.8,12])
    shot('low',[387,.72,8,395,2,4])
    shot('street',[429,3,-4,393,2,-4])
    shot('clock',[390,6.8,19,407,4.8,12])
    shot('counter',[401,1.64,6.6,405,1.69,1.9])
    shot('arcade',[423,2,-29,400,2,-29])
    shot('lane',[386,.58,-2,386,1.05,11])
    shot('quay',[376,10,47,405,1.9,10])
    if '--night' in sys.argv:
        e("""()=>{const c=__app.director;c.setTime(1220);c.update(c.weather.time+260);__homeCalib.setInstantExposure(true)}""")
        p.wait_for_timeout(2200)
        shot('night',[389,4.2,26,409,3,11])
        shot('night-clock',[398,3,10,407,4,13])
    e("""()=>{window.pose=null;__game.ui.setImmersive(false,false)}""")
    for w,h in [(844,390),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        if w>h:p.keyboard.press('F1')
        else:p.locator('button[data-act="guide"]:visible').first.click(timeout=6000)
        p.locator('.g-scroll').evaluate('e=>e.scrollTop=e.scrollHeight')
        if w>h:p.locator('.g-close').click()
        else:p.keyboard.press('F1')
        p.wait_for_function("__game.state==='play'&&Math.abs(__slime.position[0]+2432.883)<1")
    result=e("""async()=>{
      const s=__slime,g=__game,o=g.oceanAdventure,sites=o.islands;
      __app.renderer.setAnimationLoop(null);
      const route=[[390,25],[394,18],[398,14],[386,6],[386,-4.3],[405,-4.3],[434,-4.3],[472,-4.3]];
      let p=s.position.slice(),n=0;
      const samples=[];
      for(const [x,z] of route){
        for(let j=0;j<500;j++){
          const dx=x-2813.883-p[0],dz=z-p[2],d=Math.hypot(dx,dz);
          if(d<.1)break;
          const step=Math.min(.13,d);
          const to=s.world.moveCapsule(p,[dx*step/d,0,dz*step/d]).position;
          const y=s.world.support(to[0],to[2],p[1]+.325,true);
          if(y==null||Math.abs(y-p[1])>.38||j===499||Math.hypot(to[0]-p[0],to[2]-p[2])<.002)
            return {blocked:[x,z],p,samples};
          p=[to[0],y,to[2]];
          if(++n%70===0){
            s.teleport(p);o.syncSea(p[0],p[2]);
            const site=sites.siteAt(p[0],p[2]);
            for(let k=0;k<250&&(site.dirty||site.pending.size||site.queue.length);k++){
              await new Promise(resolve=>setTimeout(resolve,20));o.syncSea(p[0],p[2]);
            }
            g.syncHomeBoxes();
          }
        }
        samples.push(p);
      }
      return {n,samples,blocked:null};
    }""")
    print(result,flush=True)
    assert not result['blocked']
    (out/'walk.json').write_text(json.dumps(result,indent=2))
    print(errors)
    b.close()
    assert not errors
