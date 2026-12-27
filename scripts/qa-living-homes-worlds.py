"""Use a shared blueprint in an atlas district and on a spherical planet."""
from pathlib import Path
import os
import json,sys
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/living-homes')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':820})
 p.route_web_socket('**/*',lambda ws:None)
 p.set_default_timeout(60000)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:700}))""")
 e=p.evaluate
 def start():
  p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=100000)
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=190000)
  later=p.get_by_text('暂时不养',exact=True)
  if later.is_visible():later.click()
  e("""()=>{window.g=__game;window.a=__app;window.s=g.slime;window.life=g.save.data.life;window.v=g.stars;window.at=g.atlas;
    window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}}}""")
 def shot(name):p.screenshot(path=out/(name+'.jpg'),quality=90)
 start()
 p.keyboard.press('v')
 p.locator('[data-studio=house]').first.click()
 e("""()=>{const w=g.builder.workshop;Object.assign(w.d,{style:1,wall:1,trim:1,window:1,accent:1,roof:1,width:7,depth:7,height:3,floors:2,partition:0,draft:{version:1,levels:{0:{rooms:[],walls:[],changes:{},blank:true,paint:2}}},porch:false});w.action('save');w.close()}""")
 p.keyboard.press('v')
 print('plan',e('life.housePlans?.length'),flush=True)
 if '--star' not in sys.argv:
  print('atlas',e("""async()=>{at.book.open();at.book.r=undefined;at.book.v=3;at.book.paint();at.book.dialog.querySelectorAll('.wa-card')[0].click();let r=at.book.r;at.book.close();await at.go(r,r.points[0]);return at.active}"""),flush=True)
  p.wait_for_timeout(1200)
  e("at.local.toggle();at.local.life.home.creative=true")
  p.locator('[data-studio=house]').first.click()
  result=e("""async()=>{
    const b=at.local.builder,w=b.workshop;w.action('load/0');
    for(let k=0;k<2500;k++){
      const x=s.position[0]+Math.cos(k)*(.36*k+9),z=s.position[2]+Math.sin(k)*(.36*k+9),y=at.terrain.height(x,z);
      w.pos.set(x,y,z);if(w.issue())continue;
      b.camFocus=[x+2,y+1,z];b.camPitch=.5;b.camDist=17;b.camYaw=.4;w.refresh();w.action('confirm');
      return [x,y,z,at.local.data.home.placed.at(-1)?.house?.design]
    }return w.issue()
  }""")
  print('district',result,flush=True)
  p.wait_for_timeout(1100);shot('district')
  assert isinstance(result,list) and result[-1]['floors']==2
  route=e("""async()=>{
    at.local.toggle();a.renderer.setAnimationLoop(null);await draw(4);
    const p=at.local.data.home.placed.at(-1);
    at.move([p.x,p.y+.36,p.z+4.21]);let time=s.elapsed;
    let trace=[];
    for(const [x,z] of [[0,2],[0,.6],[-2.61,.6],[-2.61,-2.65],[-1.15,-2.65],[-1.15,1],[-1.15,-2.65],[-2.61,-2.65],[-2.61,.6],[0,.6],[0,4.14]]){
     for(let i=0;i<235;i++){
       const dx=p.x+x-s.position[0],dz=p.z+z-s.position[2];
       if(Math.hypot(dx,dz)<.075)break;
       s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);
     }
     s.keys.clear();for(let i=0;i<15;i++)s.movement(.016,time+=.016);
     trace.push([x,z,...[s.position[0]-p.x,s.position[1]-p.y,s.position[2]-p.z].map(a=>+a.toFixed(2))]);
    }return trace
  }""")
  print('district path',route,flush=True)
  (out/'district-route.json').write_text(json.dumps(route))
  e('at.home()')
  start()
  assert e('life.housePlans.length')==1
  assert e("""async()=>{
    const key=Object.values(g.save.data.worldAtlas.districts)[0];
    const db=await new Promise(r=>{const q=indexedDB.open('slimefable.atlas',1);q.onsuccess=()=>r(q.result)});
    const data=await new Promise(r=>{const q=db.transaction('districts').objectStore('districts').get(key);q.onsuccess=()=>r(q.result)});
    return data.home.placed.at(-1).house.design.floors===2
  }""")
 print('star starting',flush=True)
 e("""async()=>{await v.pad.ready;a.renderer.setAnimationLoop(null);v.open();v.atlasUI.open('sun');const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99;await draw(4);window.f=v.field;life.home.creative=true;f.builder.open();await draw(2)}""")
 p.locator('[data-studio=house]').first.click()
 result=e("""async()=>{
   const b=f.builder,w=b.workshop;w.action('load/0');
   for(let j=0;j<4500;j++){
    const n=f.w.n.clone().setFromSphericalCoords(1,Math.acos(1-2*(j+.5)/4500),j*2.4);
    w.pos.copy(f.g.point(n));if(w.issue())continue;
    b.center.copy(n);b.basis.setFromUnitVectors(n.clone().set(0,1,0),n);b.zoom=19;b.pitch=.55;b.angle=.55;
    w.refresh();w.action('confirm');await draw(5);
    const obj=f.s.built.at(-1),foot=f.g.height(n);
    return [obj.house?.design,foot,f.g.rooms(n,foot+.25),f.g.rooms(n,foot+3.3)];
   }return w.issue()
 }""")
 print('planet',result,flush=True);shot('planet')
 assert isinstance(result,list) and result[0]['floors']==2 and abs(result[3]['floor']-result[2]['floor']-3)<.02
 starpath=e("""()=>{
 const obj=f.objects.find(o=>o.site.house).node,w=f.w,g=f.g;
 const inv=obj.quaternion.clone().invert();
 const pos=()=>g.point(w.n,w.alt).sub(obj.position).applyQuaternion(inv);
 w.reset(obj.position.clone().set(0,0,4.25).applyQuaternion(obj.quaternion).add(obj.position).normalize());
 let trace=[];
 for(const [x,z] of [[0,2],[0,.6],[-2.61,.6],[-2.61,-2.65],[-1.15,-2.65],[-1.15,1],[-1.15,-2.65],[-2.61,-2.65],[-2.61,.6],[0,.6],[0,4.14]]){
   for(let i=0;i<235;i++){
     const foot=pos(),delta=foot.clone().set(x-foot.x,0,z-foot.z).applyQuaternion(obj.quaternion).applyQuaternion(w.q.clone().invert());
     if(delta.length()<.04)break;
     delta.normalize();w.step(.016,delta.x,delta.z,false,false,false,false);
   }
   for(let i=0;i<18;i++)w.step(.016,0,0,false,false,false,false);
   trace.push([x,z,...pos().toArray().map(a=>+a.toFixed(2))]);
 }return trace
 }""")
 print('star path',starpath,flush=True)
 (out/'planet-route.json').write_text(json.dumps(starpath))
 start()
 assert e('life.stars.sun.built.at(-1).house.design.floors===2')
 for path in ([starpath] if '--star' in sys.argv else [route,starpath]):
  assert abs(path[5][3]-3.23)<.12 and path[-1][4]>4
 assert not errors
 b.close()
