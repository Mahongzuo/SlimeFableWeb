"""Headless workshop acceptance. Only disposable local browser profiles are used."""
from pathlib import Path
import os
import sys,json,time
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/house-workshop')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=browser.new_page(viewport={'width':1344,'height':810},has_touch=True)
 p.set_default_timeout(35000)
 p.route_web_socket('**/*',lambda ws:None)
 errors=[]
 p.on('response',lambda r:print('asset',r.status,r.url[:160],flush=True) if r.status>=400 else None)
 p.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE',e.stack,flush=True)))
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:650,homeWeather:'clear',quality:'low'}))""".replace("'zh-CN'", "'en'" if '--en' in sys.argv else "'zh-CN'"))
 e=p.evaluate
 def shot(name):
  p.screenshot(path=out/(name+'.jpg'),quality=89,timeout=60000)
 def act(key):p.locator('.house-workshop [data-op="'+key+'"]').first.click()
 def start():
  p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=120000)
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=200000)
  later=p.get_by_text('暂时不养',exact=True)
  if '--en' in sys.argv:
   import re
   later=p.get_by_text(re.compile('^(Not now|Later|Maybe later|Skip|No thanks|Not yet)$',re.I)).first
  if later.is_visible():later.click()
  e("""()=>{window.g=__game;window.a=__app;window.b=g.builder;window.life=g.save.data.life;
    a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}}}""")
 start()
 print('entered',flush=True)
 p.keyboard.press('v')
 e('draw()')
 if not p.locator('[data-studio=house]').count():shot('diagnostic');raise Exception('missing workshop')
 if not e('life.home.creative'):p.locator('[data-studio=creative]').first.click()
 p.locator('[data-studio=house]').first.click()
 e('draw()')
 print('opened',e('b.workshop?.d'),flush=True)
 p.mouse.move(520,305);p.mouse.down();p.mouse.move(760,515,steps=4);p.mouse.up()
 print('draft',e('b.workshop.d.width'),flush=True)
 p.keyboard.press('F1')
 assert p.locator('.house-guide').is_visible()
 if '--en' in sys.argv:
  assert 'Design a home' in p.locator('.house-guide').inner_text()
  shot('english-help')
 p.keyboard.press('F1')
 for width,height,key in [(390,844,'portrait'),(844,390,'landscape')]:
  p.set_viewport_size({'width':width,'height':height})
  p.locator('.house-workshop [data-op=help]').tap()
  p.locator('.house-guide button').tap()
  p.locator('.house-workshop [data-op="tab/1"]').tap()
  p.locator('.house-workshop [data-op="roll/face"]').tap()
  e('draw(1)');shot(key+('-en' if '--en' in sys.argv else ''))
 if '--en' in sys.argv:
  assert not errors
  browser.close()
  sys.exit(0)
 p.set_viewport_size({'width':1344,'height':810})
 act('tab/3')
 assert p.locator('.house-workshop [data-op^="sample/"]').count()==36
 act('sample/4')
 assert e('b.workshop.d.width===18 && b.workshop.d.shape===4 && !b.workshop.drawing')
 act('tab/0')
 result=e("""async()=>{
  const w=b.workshop;Object.assign(w.d,{width:9,depth:8,height:3,floors:2,style:0,shape:0,window:0,roof:4,door:1.7,offset:0,partition:0,porch:true,balcony:false,tower:false});
  for(let z=32;z<220;z+=3)for(let x=-72;x<72;x+=3){
    const y=b.host.ground(x,z);if(y===null)continue;
    w.pos.set(x,y,z);
    if(!w.issue()){
      b.camFocus=[x+3,y+2,z];b.camPitch=.52;b.camDist=18;b.camYaw=.55;
      w.refresh();await draw(3);return [x,y,z]
    }
  }return w.issue()
 }""")
 print('site',result,flush=True)
 act('frame');e('draw(3)');shot('desktop')
 assert isinstance(result,list)
 act('tab/2');act('add/chair')
 p.locator('.house-workshop canvas').click(position={'x':185,'y':85})
 print('furniture',e('b.workshop.data.items'),flush=True)
 e('draw()');shot('rooms')
 act('tab/3');e('draw(3)');shot('plans');act('save');act('confirm')
 print('placed',e('[life.home.placed.length,life.housePlans?.length,b.workshop?.issue()]'),flush=True)
 assert e('life.home.placed.at(-1).house.design.floors===2')
 e('b.restore(false)');assert not e('life.home.placed.some(t=>t.house)')
 e('b.restore(true)');assert e('life.home.placed.some(t=>t.house)')
 e("""()=>{window.obj=life.home.placed.find(p=>p.house);b.selectedProp=obj.id;b.host.onChange()}""")
 p.locator('[data-studio=remodel]').click()
 act('tab/1');act('roll/roof');act('confirm')
 e('draw()')
 p.keyboard.press('v');e('draw()')
 print('exit',e('g.state'),flush=True)
 print('supports',e("""()=>{const p=life.home.placed.find(p=>p.house);
 return [g.slime.world.support(p.x,p.z,p.y+.3),g.slime.world.support(p.x,p.z,p.y+3.3),Object.keys(g.slime).filter(k=>k.includes('move'))]}"""),flush=True)
 route=e("""async()=>{
 const p=life.home.placed.find(p=>p.house),s=g.slime;
 s.teleport([p.x,p.y+.36,p.z+6]);s.yaw=0;
 let time=s.elapsed,trace=[];
 for(const [x,z] of [[0,2],[0,.2],[-3.61,.2],[-3.61,-3.05],[-2.15,-3.05],[-2.15,.5],[-1,.5]]){
   for(let i=0;i<210;i++){
    const dx=p.x+x-s.position[0],dz=p.z+z-s.position[2];
    if(Math.hypot(dx,dz)<.1)break;
    s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);
   }
   s.keys.clear();for(let i=0;i<12;i++)s.movement(.016,time+=.016);
   trace.push([x,z,...[s.position[0]-p.x,s.position[1]-p.y,s.position[2]-p.z].map(a=>+a.toFixed(2))]);
 }
 s.yaw=.48;await draw(5);return trace
 }""")
 print('route',route,flush=True);shot('walk')
 (out/'route.json').write_text(json.dumps(route))
 assert abs(route[-1][3]-3.23)<.1 and abs(route[0][3]-.23)<.1
 p.keyboard.press('v');e('draw()')
 balances=e("""()=>{
 const p=life.home.placed.find(p=>p.house);
 life.home.creative=false;
 const money=life.coins,bals=[0],mark=()=>bals.push(money-life.coins);
 b.selectedProp=p.id;b.studioAction('delete');mark();
 const plan=(mode,width)=>{
   b.studioAction(mode);const w=b.workshop;
   Object.assign(w.d,{width,depth:4,shape:0,floors:1,porch:false});
   w.pos.set(p.x,p.y,p.z);w.refresh();
   if(w.issue())throw Error(w.issue());
   w.action('confirm');mark();
 };
 plan('house',4);plan('remodel',5);plan('remodel',3);
 b.studioAction('delete');mark();
 return bals;
 }""")
 print('wallet',balances,flush=True)
 assert balances==[0,0,16,20,12,0]
 (out/'wallet.json').write_text(json.dumps(balances))
 print('errors',errors,flush=True)
 assert not errors
 browser.close()
