"""Headless workshop acceptance. Only disposable local browser profiles are used."""
from pathlib import Path
import os
import sys,json,time
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/build-upgrade/round')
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
  for _ in range(5):
   response=p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=120000)
   if response.ok:break
   time.sleep(2)
  assert response.ok
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=200000)
  later=p.get_by_text('暂时不养',exact=True)
  if '--en' in sys.argv:
   import re
   later=p.get_by_text(re.compile('^(Not now|Later|Maybe later|Skip|No thanks|Not yet)$',re.I)).first
  if later.is_visible():later.click()
  e("""()=>{window.g=__game;window.a=__app;window.b=g.builder;window.life=g.save.data.life;
    a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}}}""")
 start()

 print('ready',e("performance.getEntriesByType('resource').map(t=>t.name.split('/').at(-1)).filter(t=>/^home-.+js$/.test(t))"),flush=True)
 p.keyboard.press('v')
 print('lot',e("""async()=>{life.home.creative=true; if(!b.confirmExpand('tile_-2_2'))throw Error('no lot');await draw(2);
 window.X=b.camFocus[0];window.Z=b.camFocus[2];window.Y=b.host.ground(X,Z);return [X,Y,Z]}"""),flush=True)
 p.locator('[data-studio=house]').first.click()

 tag='-en' if '--en' in sys.argv else ''
 p.on('console',lambda m: errors.append(m.text[:280]) if m.type=='error' else None)
 def choice(k,v):
  p.locator('.house-workshop [data-key="'+k+'"]').select_option(str(v))
 def number(k,v):
  q=p.locator('.house-workshop [data-key="'+k+'"]');q.fill(str(v));q.press("Tab")
 def view(yaw,pitch,dist,focus=3):
  e("async()=>{b.camYaw=%f;b.camPitch=%f;b.camDist=%f;b.camFocus=[X,Y+%f,Z];await draw(4)}"%(yaw,pitch,dist,focus))
 e('window.w=b.workshop;w.pos.set(X,Y,Z);w.refresh()')
 number('width',12);number('depth',10);number('floors',2);number('partition',0)
 choice('shape',6);number('radius',2.4)
 assert e("w.d.round===1&&w.d.radius===2.4")
 act('tab/1');choice('roof',7)
 view(.69,.36,23);shot('bay'+tag)
 act('tab/0');choice('shape',7);act('undo');assert e("w.d.round===1")
 act('redo');assert e("w.d.round===2&&w.d.roof===7")
 for a,t,r,n in [(.63,.33,25,'tower'),(1.02,.1,18,'low'),(1.33,.86,25,'high'),(.55,.26,80,'far')]:
  view(a,t,r);shot(n+tag)
 act('tab/2');act('floor/0');view(.69,.65,20,1.1);shot('inside'+tag)
 act('tab/4');shot('plan'+tag)
 act('tab/0')
 for width,height in [(390,844),(844,390),(1280,720)]:
  p.set_viewport_size({'width':width,'height':height});e('draw(2)')
  p.keyboard.press("F1")
  guide=p.locator('.house-guide[open]')
  assert ('Round tower' if tag else '圆塔住宅') in guide.inner_text()
  guide.evaluate("t=>t.scrollTop=t.scrollHeight");guide.locator('button').last.click()
  act('help');p.keyboard.press("F1");assert e("w.d.round===2")
 print('F1 dimensions and undo OK')
 act('tab/3');act('save');act('tab/0')
 number('floors',5)
 view(.65,.43,37,7)
 shot('five'+tag)
 # A five-storey draft itself, as distinct from a five-storey neighbour in the shared benchmark.
 trace=e("""async()=>{
 const r=a.renderer,copy=r.copyFramebufferToTexture,groups=[];
 let copies=0;
 r.copyFramebufferToTexture=function(...args){copies++;return copy.apply(this,args)};
 const step=async()=>{a.step(.032);await new Promise(requestAnimationFrame)};
 try{
 for(let rep=0;rep<3;rep++){
 const h=w.handles.getObjectByName('x1').getWorldPosition(new b.T.Vector3());
 const ray=new b.T.Raycaster(h.clone().add(new b.T.Vector3(0,0,1)),new b.T.Vector3(0,0,-1));
 w.begin(h,ray);
 if(w.start?.handle!=='x1'||w.d.floors!==5)throw Error('no five-floor drag');
 const times=[],n=copies;
 for(let j=1;j<=22;j++){
 const begin=performance.now();
 w.drag(h.clone().add(new b.T.Vector3(j*.05,0,0)),0);await step();
 times.push(+(performance.now()-begin).toFixed(2));
 }
 const width=w.d.width,t=performance.now();w.cancel();await step();
 if(w.d.width!==12||a.ctx.houseDrag||!w.preview||width!==14.2)throw Error('cancel failed');
 groups.push({samples:times,p95:[...times].sort((x,y)=>x-y)[20],cancel:performance.now()-t,copies:copies-n});
 }
 return groups;
 }finally{r.copyFramebufferToTexture=copy}
 }""")
 print('five-floor draft',trace)
 assert all(t['copies']==1 for t in trace)
 (out/('drag'+tag+'.json')).write_text(json.dumps(trace,indent=2),encoding='utf8')
 pos=e("""()=>{const pt=w.handles.getObjectByName('x1').getWorldPosition(new b.T.Vector3()).project(a.camera);
 return [(pt.x+1)*innerWidth/2,(1-pt.y)*innerHeight/2]}""")
 print('handle',pos)
 p.mouse.move(*pos);p.mouse.down();p.mouse.move(pos[0]+15,pos[1],steps=5);e("draw(4)")
 print('drag',e('[w.start?.handle,!!a.ctx.houseDrag,w.d.width]'))
 shot('drag'+tag)
 assert e("!!a.ctx.houseDrag&&w.start?.handle==='x1'")
 p.mouse.move(pos[0]+38,pos[1],steps=15);e('draw(3)')
 p.mouse.up();e("draw(3)");assert e("!a.ctx.houseDrag&&w.d.width!==12&&!!w.preview")
 shot('release'+tag)
 act('undo');assert e('w.d.width===12')
 act('tab/3');act('load/0');act('tab/0');assert e('w.d.floors===2&&w.d.round===2')
 choice('shape',3);number('depth',15);view(.66,.72,28);shot('courtyard'+tag)
 choice('shape',4);view(.89,.87,30);shot('ring'+tag)
 act('tab/3');act('load/0');act('tab/0');view(.85,.39,23);print('placing',e('[w.d,w.issue()]'));act('confirm');e('draw(3)')
 assert e('!b.workshop&&life.home.placed.some(p=>p.house?.design.round===2)')
 e("b.restore(false)");assert e("!life.home.placed.some(p=>p.house)")
 e("b.restore(true)");assert e("life.home.placed.some(p=>p.house?.design.round===2)")
 p.keyboard.press('v')
 route=e("""async()=>{const s=g.slime;s.teleport([X-1.92,Y+.2,Z+8]);await draw(6);
 const later=[...document.querySelectorAll('button')].find(t=>['暂时不养','Not yet'].includes(t.textContent.trim())&&t.getClientRects().length);
 if(later){later.click();await draw(4)}
 if(s.inputLock||b.active)throw Error('menu');
 let time=s.elapsed;const pts=[];
 for(const [x,z] of [[-1.92,4],[-1.92,0],[1.5,0],[3.6,0],[4.5,0],[1,0],[-1.92,0],[-1.92,7]]){
   for(let i=0;i<260;i++){
    const dx=X+x-s.position[0],dz=Z+z-s.position[2];
    if(Math.hypot(dx,dz)<.075)break;
    s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);
   }
   s.keys.clear();for(let j=0;j<14;j++)s.movement(.016,time+=.016);
   pts.push([x,z,...[s.position[0]-X,s.position[1]-Y,s.position[2]-Z].map(t=>+t.toFixed(3))]);
 }
 await draw(4);return pts}""")
 print('walk',route)
 assert all(abs(x-u)<.18 and abs(z-v)<.18 for x,z,u,y,v in route)
 start()
 assert e("life.home.placed.some(p=>p.house?.design.round===2&&p.house.design.roof===7&&p.house.design.radius===2.4)&&life.housePlans[0].design.round===2")
 print('reload OK',errors)
 assert not errors
 browser.close()
