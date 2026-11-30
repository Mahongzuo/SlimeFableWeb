"""Headless production QA. Sample the same streaming boundaries by boat and by aircraft."""
import functools
import argparse
import http.server
import json
import math
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import io
import numpy as np

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
out.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def copyfile(self,src,dst):
        try:super().copyfile(src,dst)
        except (ConnectionResetError,BrokenPipeError,ConnectionAbortedError):pass
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--dist',type=Path,default=root/'dist')
dist=parser.parse_args().dist
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(dist)))
threading.Thread(target=server.serve_forever,daemon=True).start()

def chart(id):
    return json.loads((root/'src/home/islands'/id/'placement.json').read_text(encoding='utf8'))
def position(id,inset):
    m=chart(id)
    cx,cz=m.get('center',[0,m.get('z',0)])
    yaw=m.get('yaw',0)
    if id=='cangque':
        edge=max(180,-cz-m['shore'][len(m['shore'])//4]-1450)
        return [0,-edge-inset]
    angle=(math.atan2(cx*math.sin(yaw)*-1-cz*math.cos(yaw),-cx*math.cos(yaw)+cz*math.sin(yaw))/(2*math.pi))%1
    t=angle*len(m['shore']);i=int(t);r=m['shore'][i]*(1+i-t)+m['shore'][(i+1)%len(m['shore'])]*(t-i)
    length=math.hypot(cx,cz);d=length-r-900+inset
    return [cx*d/length,cz*d/length]

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1024,'height':620},has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text) if 'Shader Error' in e.text or 'Context Lost' in e.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:870,homeWeather:'clear'}));
      const original=window.fetch;window.holdId='';window.releaseFetch=null;window.fetch=async(...args)=>{
      const url=String(args[0]);if(holdId&&url.includes('/'+holdId+'/manifest.gz'))await new Promise(r=>window.releaseFetch=r);
      return original(...args);};""")
    p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    p.evaluate("""()=>{Object.assign(window,{g:__game,a:__app,s:__slime,o:__ocean,f:__ocean.flight,T:__app.ctx.THREE});
      a.renderer.setAnimationLoop(null);window.__homeCalib?.setInstantExposure(true);
      // A saved clear preset eases out of the weather front active at page creation.
      a.director.update(a.director.weather.time+360);
      window.sites=[o.islands.cangque,...o.islands.outer];window.id=i=>i.map?.id??'cangque';
      window.peak=i=>{const mesh=i.skyline.mesh,attr=mesh.geometry.attributes.position;let k=0;
        for(let j=1;j<attr.count;j++)if(attr.getY(j)>attr.getY(k))k=j;
        return mesh.localToWorld(new T.Vector3().fromBufferAttribute(attr,k));};
      window.point=null;a.ctx.onUpdate(()=>{if(point){const [pos,look]=point;a.camera.position.fromArray(pos);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
      window.frame=()=>a.step(.025);window.renderStill=()=>a.step(0);
      window.setView=(i,x,y,z)=>{const mesh=i.skyline.mesh,top=peak(i);
        point=[[x,y,z],[top.x*.64+mesh.position.x*.36,top.y*.38,top.z*.64+mesh.position.z*.36]];};
      window.siteById=name=>sites.find(i=>id(i)===name);
      window.dock=()=>{const chart=o.gates.spots.find(v=>v.id==='outer-chart');s.teleport([...chart.position]);frame();g.interact();};
      window.advance=n=>{for(let j=0;j<n;j++){f.prepare(.05);f.camera(.05);}};
      window.turn=n=>{for(let j=0;j<n;j++)f.camera(.035);};
      window.pose=()=>[f.motion.yaw,f.motion.throttle,f.motion.bank];}""")
    def check(expr):assert p.evaluate(expr),expr
    def shot(s):
        p.evaluate('renderStill();renderStill()')
        p.screenshot(path=out/('island-horizon-'+s+'.jpg'),type='jpeg',quality=88)
    def land_samples(name):
        return p.evaluate("""name=>{
          const mesh=siteById(name).skyline.mesh, ray=new T.Raycaster(), ndc=new T.Vector2(), points=[];
          ray.layers.enableAll();
          for(let y=.20;y<.73;y+=.016)for(let x=.04;x<.96;x+=.022){
            ndc.set(x*2-1,1-y*2);ray.setFromCamera(ndc,a.camera);
            const hit=ray.intersectObject(mesh,false)[0];
            if(hit&&hit.point.y>mesh.position.y+5)points.push([x,y]);
          }
          return points;
        }""",name)
    def sample_rgb(file,points):
        im=np.asarray(Image.open(out/('island-horizon-'+file+'.jpg')).convert('RGB'),dtype=float)
        xy=(np.array(points)*[im.shape[1],im.shape[0]]).astype(int)
        return im[xy[:,1],xy[:,0]]
    ids=['cangque','atlantis','four-harbors']; report={'home':{},'routes':{}}
    check("sites.every(i=>i.skyline.mesh.parent===a.scene&&i.skyline.mesh.visible&&!i.controller)")
    for id in ids:
        dest=chart(id)
        x,z=dest.get('center',[0,dest.get('z',0)]);r=math.hypot(x,z)
        p.evaluate('([id,x,z])=>setView(siteById(id),x,8,z)',[id,330*x/r,330*z/r])
        p.evaluate('g.ui.setImmersive(true,false)');shot('from-harbor-'+id)
        baseline=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
        p.evaluate("id=>{siteById(id).skyline.mesh.visible=false;renderStill()}",id)
        off=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
        p.evaluate("id=>{siteById(id).skyline.mesh.visible=true}",id)
        diff=ImageChops.difference(baseline,off).convert('L')
        pixels=sum(diff.histogram()[6:])
        assert pixels>100,(id,pixels)
        report['home'][id]=pixels
        rgb=sample_rgb('from-harbor-'+id,land_samples(id))
        assert len(rgb)>20,(id,len(rgb))
        # Clear midday land must retain visible pigment against the bright horizon.
        # Limestone can legitimately be neutral. Check the pigmented part of the
        # island as well as its overall brightness, excluding the sea and sky.
        chroma=float(np.percentile(rgb.max(axis=1)-rgb.min(axis=1),75))
        luma=float(np.median(rgb@[.2126,.7152,.0722]))
        assert chroma>15 and luma<190,(id,chroma,luma)
        report.setdefault('clearLand',{})[id]={'upperQuartileChroma':round(chroma,1),'medianLuma':round(luma,1)}
    p.evaluate('g.ui.setImmersive(false,false);point=null;dock()');p.keyboard.press('f')
    p.get_by_role('button',name='驾驶潮燕号 · 水上飞机').click()
    p.keyboard.press('Space');p.evaluate('advance(95)')
    p.evaluate('''async()=>{for(let i=0;i<12;i++){frame();await new Promise(r=>setTimeout(r,35));}}''')
    before=p.evaluate('pose()')
    p.mouse.move(735,295);p.mouse.down();p.mouse.move(386,282,steps=10);p.mouse.up()
    p.evaluate('turn(60)');check("f.smoothYaw>1.45&&f.smoothYaw<1.7");shot('mouse-side')
    check("""(()=>{const m=f.motion,x=a.camera.position.x-m.x,z=a.camera.position.z-m.z;
        return Math.abs((x*Math.sin(m.yaw)+z*Math.cos(m.yaw))/Math.hypot(x,z))<.16;})()""")
    pilot=p.evaluate("""()=>{const off=s.surfaceOffset(),center=s.latest.centers[0];
      return {center:center.map((a,i)=>a+off[i]-s.position[i]),radius:s.latest.radii[0],vertices:s.latest.count};}""")
    pilot_image=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
    p.evaluate("s.render=()=>{};renderStill();renderStill()")
    without_pilot=Image.open(io.BytesIO(p.screenshot())).convert('RGB')
    p.evaluate("delete s.render;renderStill()")
    cockpit=ImageChops.difference(pilot_image,without_pilot).crop((445,250,575,332)).convert('L')
    pilot['visiblePixels']=sum(cockpit.histogram()[8:])
    assert pilot['visiblePixels']>35,pilot
    report['pilot']=pilot
    print('pilot',pilot,flush=True)
    p.mouse.move(745,285);p.mouse.down();p.mouse.move(397,302,steps=8);p.mouse.up()
    p.evaluate('turn(60)');check('f.smoothYaw>3.0');shot('look-back')
    assert before==p.evaluate('pose()')
    def helpcheck(touch):
        if touch:
            button=p.locator('[data-flight=help]').bounding_box()
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[
                {'x':button['x']+button['width']/2,'y':button['y']+button['height']/2,'id':1}]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:p.keyboard.press('F1')
        p.wait_for_function('f.controls.help.open',timeout=4000)
        check("f.controls.help.open&&f.controls.help.textContent.includes('驾驶舱')")
        angles=p.evaluate('[f.orbitYaw,f.orbitPitch,f.motion.x,f.motion.z]')
        p.evaluate('advance(20);f.controls.help.scrollTop=f.controls.help.scrollHeight')
        p.locator('.flight-help button').click()
        assert angles==p.evaluate('[f.orbitYaw,f.orbitPitch,f.motion.x,f.motion.z]')
    helpcheck(False)
    p.keyboard.press('c');p.evaluate('turn(80)');check('Math.abs(f.smoothYaw)<.001')
    p.set_viewport_size({'width':412,'height':820});p.evaluate('frame()')
    cdp=p.context.new_cdp_session(p)
    left=p.locator('[data-flight=KeyA]').bounding_box();pt={'x':left['x']+8,'y':left['y']+8,'id':1}
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[pt,{'x':320,'y':320,'id':2}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[pt,{'x':70,'y':355,'id':2}]})
    p.evaluate('advance(13)');check('f.orbitYaw>1.4&&f.motion.bank>.4')
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    check('f.controls.keys.size===0&&!f.controls.drag');shot('touch-side');helpcheck(True)
    p.locator('[data-flight=center]').tap();p.evaluate('turn(80)');check('Math.abs(f.smoothYaw)<.001')
    p.keyboard.press('v');p.evaluate('turn(70)');check('f.viewBlend>.99')
    p.set_viewport_size({'width':960,'height':580})
    p.evaluate("""()=>{window.visit=(name,x,z,vehicle)=>{const i=siteById(name);
      if(vehicle==='plane'){Object.assign(f.motion,{x,z,y:110});f.prepare(0);f.camera(.04);}
      else{Object.assign(o.run,{x,z});o.prepareHull(22,.02);o.update(22,.02);}
      return {near:i.skyline.coverage.value,visible:i.skyline.mesh.visible,ready:!!i.controller};};
      window.setPoint=(name,x,y,z)=>{const site=siteById(name),center=site.skyline.mesh.position;
        const dx=center.x-x,dz=center.z-z,d=Math.hypot(dx,dz);
        setView(site,x+dx*16/d,y+1,z+dz*16/d);};
      window.sample=(name)=>{const i=siteById(name);return {near:i.skyline.coverage.value,visible:i.skyline.mesh.visible,ready:!!i.controller};};
    }""")
    for vehicle in ['plane','boat']:
        if vehicle=='boat':
            p.evaluate("""()=>{point=null;f.stop();o.enterGate(false);s.teleport([-9.15,0,6.15]);frame();o.update(9,.02);}""")
            p.locator('[data-voyage=launch]').click()
        for id in ids:
            key=vehicle+'-'+id;print(key,flush=True);rec={}
            def visit(inset):
                x,z=position(id,inset)
                return p.evaluate("v=>visit(...v)",[id,x,z,vehicle])
            outpos=visit(-60);assert outpos['visible'] and not outpos['ready'],(key,outpos)
            p.evaluate("id=>{window.holdId=id;window.releaseFetch=null}",id)
            visit(164)
            p.wait_for_function('!!releaseFetch',timeout=15000)
            cold=visit(164);assert cold['near']==0 and cold['visible'],(key,cold)
            rec['waitingForManifest']=cold
            p.evaluate("holdId='';releaseFetch()")
            def settle(inset,condition):
                x,z=position(id,inset)
                return p.evaluate("""async([name,x,z,vehicle,want])=>{let start=performance.now(),sample;
                  do{sample=visit(name,x,z,vehicle);if(want==='blend'?sample.near>.44&&sample.near<.73:sample.near>.999)return sample;
                  await new Promise(r=>setTimeout(r,22));}while(performance.now()-start<90000);return sample;}""",[id,x,z,vehicle,condition])
            rec['blend']=settle(164,'blend')
            assert .44<rec['blend']['near']<.73,(key,rec)
            x,z=position(id,164)
            p.evaluate("v=>setPoint(...v)",[id,x,110 if vehicle=='plane' else 4,z])
            shot(key+'-blend')
            if vehicle=='plane':
                # Hold camera and terrain streaming constant to compare both endpoints.
                p.evaluate("""name=>{const h=siteById(name).skyline;h.update=()=>{};h.coverage.value=0;h.mesh.visible=true;}""",id)
                shot(key+'-proxy')
                p.evaluate("name=>{const h=siteById(name).skyline;h.coverage.value=1;h.mesh.visible=false;}",id)
                shot(key+'-detail')
                points=land_samples(id)
                proxy=sample_rgb(key+'-proxy',points)
                detail=sample_rgb(key+'-detail',points)
                difference=np.abs(proxy.mean(axis=0)-detail.mean(axis=0))
                assert difference.max()<34,(id,difference)
                rec['meanColorDeltaRGB']=np.round(difference,1).tolist()
                p.evaluate("name=>{const h=siteById(name).skyline;delete h.update;}",id)
            rec['close']=settle(360,'near')
            assert rec['close']['near']>.999,(key,rec)
            rec['returnBlend']=settle(164,'blend')
            assert .44<rec['returnBlend']['near']<.73,(key,rec)
            rec['out']=visit(-60);assert rec['out']['near']==0 and rec['out']['visible'],rec
            report['routes'][key]=rec
    assert not errors,errors[:2]
    check('!document.pointerLockElement')
    report['mouseAndTouch']=True
    (out/'island-horizon-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    b.close()
