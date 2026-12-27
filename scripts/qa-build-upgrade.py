"""Headless workshop acceptance. Only disposable local browser profiles are used."""
from pathlib import Path
import os
import sys,json,time
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/build-upgrade')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=browser.new_page(viewport={'width':1344,'height':810},has_touch=True)
 p.set_default_timeout(15000)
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
 act('living/0')
 e("""async()=>{window.w=b.workshop; w.pos.set(X,Y,Z);b.camYaw=.52;b.camPitch=.59;b.camDist=24;w.refresh();await draw(3)}""")
 print('house',e('[w.issue(),w.data.items.filter(t=>t.stored)]'),flush=True)
 tag='-en' if '--en' in sys.argv else ''

 act('tab/5');act('garden');act('night')
 e("""async()=>{b.camPitch=.34;b.camYaw=.18;b.camDist=19;await draw(3);
 window.site=()=>{let h=w.facadePlan.edges.find(h=>h.face===0&&!h.inside&&h.level===0&&h.cuts.some(c=>c.kind==='window'));
 let c=h.cuts.find(c=>c.kind==='window'),r=b.host.ctx.renderer.domElement.getBoundingClientRect();
 let v=w.root.localToWorld(new b.T.Vector3(c.at,1.65,h.at)).project(b.host.ctx.camera);
 return [(v.x+1)*r.width*.5,(1-v.y)*r.height*.5]}}""")
 shot('facade'+tag)
 for pitch,dist,title in [(.13,13,'joint-low'),(.55,39,'joint-far'),(.35,19,'joint-angle')]:
  e(f"async()=>{{b.camPitch={pitch};b.camDist={dist};b.camYaw=.42;await draw(3)}}")
  shot(title+tag)
 e("async()=>{b.camPitch=.34;b.camYaw=.18;b.camDist=19;await draw(3)}")
 act('wallTool/fill');pt=e('site()');print('site',pt)
 p.mouse.click(*pt);e('draw(2)');print(e('[w.hit?.at,w.hit?.edge.id, w.panel.querySelector("small").textContent]'))
 shot('cut'+tag);prior=e('JSON.stringify(w.data)');act('applyWall');e('draw(2)')
 assert e('JSON.stringify(w.data)')!=prior
 act('undo');assert e('JSON.stringify(w.data)')==prior
 act('redo')
 if '--window' in sys.argv:
  act('wallTool/window');p.touchscreen.tap(*pt);e('draw(2)')
  act('applyWall');e('draw(2)')
  assert e("w.facadePlan.edges.find(o=>o.id==='edge3').cuts.filter(c=>c.kind==='window').length===4")
  prior=e("JSON.stringify(w.data)");count=e("w.undo.length")
  p.mouse.move(*pt);p.mouse.down();p.mouse.move(pt[0]+15,pt[1],steps=22);p.mouse.up()
  assert e('w.undo.length')==count and e("JSON.stringify(w.data)")==prior
  print("drag",e("[w.hit?.at,w.moving?.at,w.undo.length]"))
  act('applyWall');e('draw(2)')
  assert e('w.undo.length')==count+1 and e("JSON.stringify(w.data)")!=prior
  moved=e("JSON.stringify(w.data)")
  act('undo');assert e("JSON.stringify(w.data)")==prior
  act('redo');assert e("JSON.stringify(w.data)")==moved
  shot("window-shift")
  keep=e("w.d.draft.levels[0].changes.edge3")
  act('confirm');e('draw(3)')
  assert e('!b.workshop')
  e("""()=>{b.saveSnapshot('window-test');b.selectItem('nature-fern');b.studioAction('kit');b.yardAction('paint');
  b.pointerHit=true;b.points=[[X-4,Z-10],[X,Z-10]];b.ghostPos=[X+4,Y,Z-10];b.endYard(true)}""")
  print('scatter',e('[b.kit.status.textContent,b.pendingYard?.items.length]'))
  assert e('b.pendingYard?.items.length===3')
  e("b.yardAction('apply');window.plants=()=>life.home.placed.filter(p=>p.itemId==='nature-fern').map(p=>[p.x,p.z,p.scale,p.yaw])")
  saved_plants=e("plants()");assert len(saved_plants)==3
  e('b.restore(false)');assert not e("plants()")
  e('b.restore(true)');assert e('plants()')==saved_plants
  e("b.restoreSnapshot(life.home.snapshots.find(s=>s.name==='window-test').id)")
  assert not e("plants()")
  print('scatter redo and snapshot OK')
  start()
  assert e("life.home.placed.find(p=>p.house).house.design.draft.levels[0].changes.edge3")==keep
  print('window shift saved',keep,errors)
  assert not errors
  browser.close()
  sys.exit(0)
 act('undo')
 for width,height,key in [(390,844,'portrait'),(844,390,'landscape'),(1280,720,'desk')]:
  p.set_viewport_size({'width':width,'height':height});e('draw(2)')
  shot(key+tag);p.keyboard.press('F1');assert p.locator('.house-guide[open]').count()
  p.locator('.house-guide[open]').evaluate('(box)=>box.scrollTop=box.scrollHeight')
  p.locator('.house-guide[open] button').last.click();act('help');p.keyboard.press('F1')
  assert e('JSON.stringify(w.data)')==prior
 weather=e('[g.save.data.homeWeather,g.save.data.homeClockMinute,g.app.director.weather.rain]')
 act('photo');e('draw(4)')
 for i,title in enumerate(['morning','day','sunset','night']):
  p.locator('.house-postcard select').first.select_option(index=i);e('draw(4)');shot(title+tag)
 p.locator('.house-postcard select').first.select_option(index=3)
 for i,title in [(1,'rain'),(3,'fog')]:
  p.locator('.house-postcard select').last.select_option(index=i);e('draw(3)');shot(title+tag)
 p.locator('.house-postcard select').last.select_option(index=2);e('draw(3)');shot('postcard'+tag)
 with p.expect_download() as down:
  p.locator('.house-postcard button').first.click();e('draw(3)')
 down.value.save_as(out/('tea'+tag+'.png'))
 p.locator('.house-postcard button').last.click()
 assert e('[g.save.data.homeWeather,g.save.data.homeClockMinute,g.app.director.weather.rain]')==weather
 act('tab/4');act('edit/test');e('draw(2)');shot('layout'+tag)
 print('commit',e('[w.issue(),life.home.placed.length]'));act('confirm');e('draw(4)')
 assert e('!b.workshop&&life.home.placed.some(p=>p.house?.design.garden)')
 e("""async()=>{window.h=life.home.placed.find(p=>p.house);b.studioAction('kit');b.groupIds.add(h.id);b.yardAction('export');window.raw=b.kit.raw;const doc=JSON.parse(raw);doc.paths=[{type:'stonepath',w:1,p:[[-1,6],[1,6]]}];b.kit.raw=JSON.stringify(doc);b.yardAction('import');b.centerYard=[X,Z];b.yardAction('stage');await draw()}""")
 assert not e('b.pendingYard')
 print('conflict',e('b.kit.status.textContent'))
 if '--en' in sys.argv:assert 'Overlaps' in e('b.kit.status.textContent')
 p.locator('[data-kit=help]').click()
 assert e("g.state==='guide'&&b.kit.el.hidden")
 p.keyboard.press("Escape");assert e("g.state==='build'&&!b.kit.el.hidden")
 e("life.home.creative=false;life.coins=0;b.centerYard=[X-14,Z];b.yardAction('stage')")
 assert e("!b.pendingYard&&life.coins===0&&life.home.placed.filter(p=>p.house).length===1")
 e("life.coins=10000")
 print('copy',e("""()=>{for(const x of [X-14,X+14,X-17,X+17]){
  b.centerYard=[x,Z];b.yardAction('stage');if(b.pendingYard)break}
  return [b.kit.status.textContent,b.pendingYard?.cost,raw.length]}"""))
 assert e('!!b.pendingYard&&b.pendingYard.cost>0')
 e('window.fee=b.pendingYard.cost')
 e("draw()");shot('compound'+tag);p.locator('[data-kit=apply]').click()
 assert e('life.home.placed.filter(p=>p.house).length===2&&life.coins===10000-fee&&life.home.strokes.some(s=>s.type==="stonepath")')
 e('b.restore(false)');assert e('life.home.placed.filter(p=>p.house).length===1&&life.coins===10000&&!life.home.strokes.some(s=>s.type==="stonepath")')
 e('b.restore(true)');assert e('life.home.placed.filter(p=>p.house).length===2&&life.coins===10000-fee&&life.home.strokes.some(s=>s.type==="stonepath")')
 e('b.restore(false)');p.keyboard.press('v');e('draw()')
 print('visit',e("""async()=>{window.s=g.slime;window.l=b.living;window.table=l.list.find(o=>o.kind==='table');
 s.teleport([table.point[0],table.point[1]+.18,table.point[2]+1.21]);s.yaw=.1;await draw(6);
 return [g.state,l.site.enabled(),l.theme(table),l.site.hour(),table.home.id]}"""))
 e("l.spots(s.position).find(a=>a.id==='living-'+table.id).act()")
 p.locator('[data-visit-home=welcome]').click();p.locator('.home-invite [data-visit-home=close]').click()
 print('trip',e("""async()=>{window.beforeTea=life.bag['crop-tea']||0;l.streetInterval=0;const steps=new Set();for(let i=0;i<620;i++){
   l.update(.04,s.position);steps.add(l.active?.stage);
   if(l.active?.stage==='sit')break}
   await draw(4);return [[...steps],l.active?.neighbor?.name,life.records['guestbook-'+table.home.id]]}"""))
 later=p.get_by_text('暂时不养',exact=True) if '--en' not in sys.argv else p.get_by_text(__import__('re').compile('^(Not now|Later|Maybe later|Skip|No thanks|Not yet)$',__import__('re').I)).first
 if later.is_visible():later.click()
 e('draw(4)');shot('visitor'+tag)
 assert e('!!l.active?.neighbor&&!!life.records["guestbook-"+table.home.id]')
 e("for(let i=0;i<900&&l.active;i++)l.update(.04,s.position)")
 assert e('!l.active&&!g.neighbors.awayAtTea&&life.bag["crop-tea"]===beforeTea+1')
 e('l.streetInterval=0;l.update(.04,s.position)');assert e('!l.active')
 start();assert e("life.home.placed.some(p=>p.house?.design.garden)&&life.home.placed.filter(p=>p.house).length===1")
 print('reload OK',errors)
 recovery=e("""()=>{const key='slimefable.web.save.v1',raw=localStorage.getItem(key),coins=life.coins;
 const orig=Storage.prototype.setItem;let fail;
 try{Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('simulated','QuotaExceededError');return orig.call(this,k,v)};
 fail=g.save.write()}finally{Storage.prototype.setItem=orig}
 const unchanged=localStorage.getItem(key)===raw,ok=g.save.write().ok;
 return [fail.ok,fail.quotaWarn,unchanged,ok,coins===life.coins,life.home.placed.filter(p=>p.house).length]}""")
 print("quota recovery",recovery)
 assert recovery==[False,True,True,True,True,1]
 assert not errors
 browser.close()
