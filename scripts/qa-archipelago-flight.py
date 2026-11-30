"""Production flight and gull checks in an isolated, pointer-lock-free Chrome session."""
import functools
import http.server
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root/'qa/evidence'
out.mkdir(exist_ok=True, parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def copyfile(self,src,dst):
        try: super().copyfile(src,dst)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':1100,'height':690},has_touch=True)
    errors=[]
    p.on('pageerror',lambda error: errors.append(str(error)))
    p.on('console',lambda m: errors.append(m.text) if 'Shader Error' in m.text or 'Context Lost' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'medium'}))""")
    p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    p.evaluate("""()=>{Object.assign(window,{o:__ocean,g:__game,s:__slime,a:__app,f:__ocean.flight});
      a.renderer.setAnimationLoop(null);window.frame=()=>a.step(.032);
      window.stepFlight=async(n,until)=>{for(let i=0;i<n;i++){if(until&&f.motion.phase===until)break;
        f.prepare(.05);f.camera(.05);if(i%20===0)await new Promise(r=>setTimeout(r,2));}};
      window.expose=async()=>{for(let i=0;i<8;i++){frame();await new Promise(r=>setTimeout(r,35))}};
      window.place=p=>{s.teleport(p);frame();};
      const spot=o.gates.spots.find(v=>v.id==='outer-chart');place([...spot.position]);
      window.boardChart=()=>{place([...spot.position]);g.interact();};
      boardChart();window.__homeCalib?.setInstantExposure(true);
    }""")
    def button(id):return p.locator('[data-flight="'+id+'"]')
    def check(expr):assert p.evaluate(expr),expr
    def shot(name):
        p.evaluate('expose()')
        p.screenshot(path=out/('archipelago-flight-'+name+'.jpg'),type='jpeg',quality=89)
    def help_check(touch=False):
        before=p.evaluate('[f.motion.x,f.motion.z,f.motion.phase]')
        if touch: button('help').tap()
        else: p.keyboard.press('F1')
        p.locator('.flight-help[open]').wait_for()
        p.evaluate("async()=>{await stepFlight(10);let h=f.controls.help;h.scrollTop=h.scrollHeight}")
        p.locator('.flight-help button').click()
        assert before==p.evaluate('[f.motion.x,f.motion.z,f.motion.phase]')
    p.keyboard.press('f')
    p.get_by_role('button',name='驾驶潮燕号 · 水上飞机').click()
    print('boarded',flush=True)
    check("f.motion.phase==='moored'&&s.onDeck")
    help_check()
    # A three-quarter model inspection complements the gameplay cameras.
    p.evaluate("""()=>{window.inspection=true;a.ctx.onUpdate(()=>{if(!inspection)return;const {x,y,z}=f.motion;
      a.camera.position.set(x+7.4,y+3.35,z+7.1);a.camera.lookAt(x,y+.13,z);a.camera.updateMatrixWorld();});}""")
    shot('plane')
    p.evaluate('window.inspection=false')
    rest=p.evaluate('s.latest.radii[0].slice()')
    p.keyboard.press('Space')
    p.evaluate('stepFlight(88)')
    check("f.motion.phase==='cruise'")
    p.keyboard.down('w');p.keyboard.down('a');p.evaluate('stepFlight(22)')
    p.keyboard.up('a');p.evaluate('stepFlight(30)');p.keyboard.up('w')
    check('f.motion.y>24&&f.motion.yaw>.15')
    shot('home')
    pilot=p.evaluate('({vertices:s.latest.count,particles:s.latest.particleCount,seat:s.position,centers:s.latest.centers[0],generation:s.generation})')
    pilot['radiusChange']=p.evaluate('s.latest.radii[0].slice()')
    pilot['radiusChange']=max(abs(a-b) for a,b in zip(rest,pilot['radiusChange']))
    assert pilot['vertices']>0 and pilot['radiusChange']>.0001
    p.keyboard.press('v');p.evaluate('stepFlight(18)')
    check('f.viewBlend>.9')
    records=[]
    for index,name in [(1,'cangque'),(2,'atlantis'),(3,'four-harbors'),(0,'home')]:
        p.locator('.flight-nav select').select_option(str(index))
        button('land').click()
        p.evaluate("stepFlight(4500,'moored')")
        check("f.motion.phase==='moored'&&f.dock==="+str(index))
        print('moored',name,flush=True)
        records.append(p.evaluate("({port:f.ports[f.dock].name, x:f.motion.x,z:f.motion.z,bed:o.bed(f.motion.x,f.motion.z),water:o.waveHeightAt(f.motion.x,f.motion.z)})"))
        if index:
            button('launch').click();p.evaluate('stepFlight(90)')
            p.keyboard.down('w');p.evaluate('stepFlight(85)');p.keyboard.up('w')
            p.evaluate("""async()=>{for(let j=0;j<160;j++){o.syncSea(f.motion.x,f.motion.z);await new Promise(r=>setTimeout(r,18));}}""")
            shot(name)
        else:
            p.set_viewport_size({'width':412,'height':800})
            help_check(touch=True);shot('portrait')
            button('shore').tap();p.evaluate('frame()')
            check('!f.motion&&!s.inputLock&&!s.onDeck&&Math.hypot(s.position[0]-6.7,s.position[2]-12.4)<1')
    # A second departure checks touch steering and landing at an outer quay on foot.
    p.evaluate('boardChart()')
    p.keyboard.press('f');p.get_by_role('button',name='驾驶潮燕号 · 水上飞机').tap()
    button('launch').tap();p.evaluate('stepFlight(90)')
    box=button('KeyD').bounding_box();assert box
    cdp=p.context.new_cdp_session(p)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+8,'y':box['y']+8}]})
    p.evaluate('stepFlight(18)');cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    check('f.motion.bank<-.4&&f.controls.keys.size===0')
    p.locator('.flight-nav select').select_option('2');button('land').tap();p.evaluate("stepFlight(4500,'moored')")
    button('shore').tap()
    p.evaluate("""async()=>{for(let i=0;i<1650&&o.gateDeadline;i++){o.arriveAtQuay();await new Promise(r=>setTimeout(r,12));}}""")
    check('!s.inputLock&&!s.onDeck&&s.position[0]>400')
    # The arrival quay offers a second boarding point alongside the homeward gate.
    p.evaluate("g.interact()");check("g.focus?.spot?.id==='atlantis-flight'")
    p.keyboard.press('f');check("f.motion.phase==='moored'&&f.dock===2")
    p.keyboard.press('Enter');p.evaluate("""async()=>{for(let i=0;i<1600&&o.gateDeadline;i++){o.arriveAtQuay();await new Promise(r=>setTimeout(r,12));}}""")
    # Return by the existing quay gate and launch the boat at the fishing dock.
    p.set_viewport_size({'width':1050,'height':650})
    p.evaluate("""()=>{o.gates.spots.find(v=>v.id==='atlantis-homeward').act();place([-9.15,0,6.15]);o.update(12,.02)}""")
    p.locator('[data-voyage=launch]').click()
    p.evaluate('o.update(14,.05)')
    p.wait_for_function('o.sea.gulls.birds.length===4',timeout=60000)
    gull=p.evaluate("""async()=>{let b=o.sea.gulls.birds[0],wing=b.root.getObjectByName('wing_3_L');
      const a=wing.quaternion.toArray();for(let i=0;i<12;i++)o.update(15+i*.034,.034);
      const bend=wing.quaternion.toArray(),T=__app.ctx.THREE;
      const saved=a.slice();window.birdView=()=>{o.sea.gulls.update(5.15,.022,o.run.x,o.run.z);let v=b.root.position;__app.camera.position.set(v.x+2.4,v.y+1.1,v.z+2.9);__app.camera.lookAt(v.x,v.y+.2,v.z);__app.camera.updateMatrixWorld();};__app.ctx.onUpdate(birdView);
      return {birds:o.sea.gulls.birds.length,wingDelta:Math.max(...saved.map((x,i)=>Math.abs(x-bend[i]))),mesh:b.root.getObjectByProperty('isSkinnedMesh',true).geometry.index.count/3};}""")
    assert gull['wingDelta']>.001 and gull['mesh']==2246,gull
    shot('gull')
    check("!document.pointerLockElement")
    assert not errors,errors
    (out/'archipelago-flight-checks.json').write_text(json.dumps({'ports':records,'pilot':pilot,'gull':gull,'landscapeKeyboard':True,'portraitTouch':True,'outerDisembark':True},ensure_ascii=False,indent=2),encoding='utf8')
    browser.close()
