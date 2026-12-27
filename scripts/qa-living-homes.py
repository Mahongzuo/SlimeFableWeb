"""Headless workshop acceptance. Only disposable local browser profiles are used."""
from pathlib import Path
import os
import sys,json,time
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/living-homes')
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
  p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5279/'),wait_until='domcontentloaded',timeout=120000)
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
 act('edit/test');e("draw(2)");shot('interior'+tag)
 for width,height,key in [(390,844,'portrait'),(844,390,'landscape')]:
  p.set_viewport_size({'width':width,'height':height});e('draw(2)')
  before=e('JSON.stringify(w.data)')
  p.locator('.house-workshop [data-op=help]').tap()
  assert p.locator('.house-guide[open]').is_visible()
  assert ('Design a home' if tag else '自由建房') in p.locator('.house-guide[open]').inner_text()
  p.locator('.house-guide[open] button').scroll_into_view_if_needed()
  shot(key+'-help'+tag)
  p.keyboard.press('F1')
  p.keyboard.press('F1');p.locator('.house-guide[open] button').tap()
  assert before==e("JSON.stringify(w.data)")
  shot(key+'-rooms'+tag)
 p.set_viewport_size({'width':1344,'height':810})
 if tag:
  assert not errors
  browser.close();sys.exit(0)
 act('floor/1');e('draw(3)');shot('terrace');act('floor/0');act('edit/room')
 box=p.locator('canvas.room-grid').bounding_box()
 def tap(x,z):
  k=298/9
  p.touchscreen.tap(box['x']+(260+x*k)*box['width']/520,box['y']+(160+z*k)*box['height']/320)
 tap(1.4,1.5);tap(4.4,4)
 print('hand',e("[w.data.design.draft.levels[0].rooms,w.note]"),flush=True)
 assert e("w.data.design.draft.levels[0].rooms.length===1")
 act('edit/collect');act('undo');assert e("!w.data.design.draft.levels[0].rooms.length")
 act('redo');assert e("w.data.design.draft.levels[0].rooms.length")
 act('undo')
 act('tab/3');act('save');act('confirm')
 print('commit',e("[life.home.placed.length,b.workshop?.issue(),life.housePlans?.length]"),flush=True)
 assert e('life.home.placed.at(-1)?.house?.design.draft?.retreat===1.7')
 e('b.restore(false)');assert not e('life.home.placed.some(t=>t.house)')
 e('b.restore(true)');assert e('life.home.placed.some(t=>t.house)')
 e("""async()=>{
 window.put=(type,p,w,more={})=>b.writeStroke({id:crypto.randomUUID(),p:p.map(([x,z])=>[X+x,Z+z]),type,w,linked:true,...more},'',true)
 put('brook',[[-11,11],[11,11]],3.2,{level:Y-.10,bed:.78});
 put('courtyard-wall',[[-9,7.6],[9,7.6]],1);
 put('stonepath',[[0,5.8],[0,15]],2.45);
 put('yard-platform',[[-8,8],[-5,11]],1);
 put('yard-platform',[[-5,8],[-3,11]],1);
 window.view=async(yaw,pitch,dist,z)=>{b.camFocus=[X,Y+1,Z+z];b.camYaw=yaw;b.camPitch=pitch;b.camDist=dist;await draw(4)};
 await view(.44,.63,29,4);
 }""")
 print('yard',e("""[life.home.strokes.map(s=>s.type),b.frontier.structuralBoxes().filter(t=>t.name.startsWith('drawn-footbridge')).length,b.living.list.length]"""),flush=True)
 shot('garden');e('view(.38,.23,12,8.5)');shot('gate-low');e('view(-.42,.61,13,8.5)');shot('gate-side');e('view(.68,.7,43,4)');shot('garden-far')
 if '--walk' in sys.argv:
  road=e("""async()=>{const original=life.home.strokes.find(p=>p.type==='stonepath'),results=[];
  for(const dx of [1,-1,2,-2,0]){
    let t=performance.now();
    b.writeStroke({...original,p:original.p.map(([x,z])=>[x+dx,z])},'',true);
    const boxes=b.frontier.structuralBoxes(),boards=boxes.filter(b=>b.name.startsWith('drawn-footbridge-'));
    const fences=boxes.filter(b=>b.name.startsWith('drawn-fence-'));
    await draw(1);
    const clear=fences.every(t=>t.max[0]<X+dx-.65||t.min[0]>X+dx+.65);
    results.push([dx,clear,boards.length,Math.round(performance.now()-t)]);
  }
  b.restore(false);const left=life.home.strokes.find(s=>s.id===original.id).p[0][0]-X;
  b.restore(true);const right=life.home.strokes.find(s=>s.id===original.id).p[0][0]-X;
  const count=life.home.strokes.length;
  put('brook',[[-4,0],[4,0]],3.2,{level:Y-.1,bed:.78});
  return {results,left,right,protected:life.home.strokes.length===count&&b.host.fluid(X,Z)===null&&Math.abs(b.host.ground(X,Z)-Y)<.04};
  }""")
  print('relocate',road,flush=True)
  (out/'relocate.json').write_text(json.dumps(road,indent=1))
  p.keyboard.press('v')
  route=e("""async()=>{const s=g.slime;s.teleport([X,Y+.2,Z+14.4]);await draw(8);
   const later=[...document.querySelectorAll('button')].find(t=>t.textContent.trim()==='暂时不养'&&t.getClientRects().length);
   if(later){later.click();await draw(4)}
   if(s.inputLock||b.active)throw Error('Input is still reserved by an open menu');
   let time=s.elapsed;const pts=[];
   for(const [x,z] of [[0,11],[0,7.6],[0,3],[0,1.65],[-2.75,1.35],[-4.1,1.18],[-4.1,-3.65],[-2.65,-3.65],[-2.65,1],[0,1],[0,3.77]]){
    for(let i=0;i<250;i++){
     const dx=X+x-s.position[0],dz=Z+z-s.position[2];
     if(Math.hypot(dx,dz)<.075)break;
     s.yaw=Math.atan2(-dx,-dz);s.keys.add('KeyW');s.movement(.016,time+=.016);
    }
    s.keys.clear();for(let j=0;j<14;j++)s.movement(.016,time+=.016);
    pts.push([x,z,...[s.position[0]-X,s.position[1]-Y,s.position[2]-Z].map(t=>+t.toFixed(3))]);
   }
   await draw(4);return pts
  }""")
  print('walk',route,flush=True)
  (out/'slime-route.json').write_text(json.dumps(route,indent=1))
  shot('balcony')
  assert all(a[1] and a[2] for a in road['results']) and road['left']==-2 and road['right']==0 and road['protected']
  assert all(abs(x-a)<.25 and abs(z-c)<.25 for x,z,a,y,c in route) and route[-1][3]>3
  assert not errors
  browser.close();sys.exit(0)
 p.keyboard.press('v')
 e("""async()=>{window.s=g.slime;window.l=b.living;window.table=l.list.find(o=>o.kind==='table');s.teleport([table.point[0],table.point[1]+.18,table.point[2]+1.21]);s.yaw=.1;await draw(6)}""")
 later=p.get_by_text('暂时不养',exact=True)
 if later.is_visible():later.click();e("draw(4)")
 print('play',e("[g.state,l.site.enabled(),l.spots(s.position).map(t=>t.id),s.position,g.focus?.spot?.id]"),flush=True)
 p.keyboard.press('f')
 if not p.locator('.home-invite[open]').count():e("l.spots(s.position).find(a=>a.id==='living-'+table.id).act()")
 p.keyboard.press('F1');shot('visitor-help');p.keyboard.press('F1')
 assert p.locator('[data-visit-home=demo]').count()==1
 p.locator('[data-visit-home=auto]').click()
 assert e("life.records['living-auto']===1")
 p.locator('[data-visit-home=auto]').click()
 assert not e("life.records['living-auto']")
 sealed=e("""()=>{const boxes=l.site.boxes(),screen={name:'furniture-screen',min:[X-1.16,Y,Z+4.35],max:[X+1.16,Y+2,Z+4.65]};
 boxes.push(screen);l.invite(table,true);boxes.pop();
 for(let i=0;i<220&&l.active?.stage==='search';i++)l.update(.04,s.position);
 const stage=l.active?.stage;l.clear();return stage}""")
 print('sealed door',sealed,flush=True)
 assert sealed=='return'
 assert not e("life.records['living-visits']")
 e("l.spots(s.position).find(a=>a.id==='living-'+table.id).act()")
 p.locator('[data-visit-home=demo]').click()
 print('cross-section',e("""()=>{const out=[];for(let j=0;j<=70;j++){
 const z=Z+13.364-j*.1,v=l.active.probe(X,z,Y+.03);out.push([+(z-Z).toFixed(2),v.reason||+(v.point[1]-Y).toFixed(3),v.bridge||false,l.host.fluid(X,z),l.host.ground(X,z)])}return out}"""),flush=True)
 path=e("""async()=>{const pts=[];let search=0;for(let i=0;i<700;i++){
 const v=l.active;if(!v)break;
 if(i%3===0)pts.push([i,v.stage,...v.actor.group.position.toArray().map((t,k)=>+(t-[X,Y,Z][k]).toFixed(3))]);
 if(v.stage==='sit')break;const t=performance.now();l.update(.04,s.position);if(v.stage==='search')search+=performance.now()-t}
 await draw(3);return {pts,stage:l.active?.stage,bridge:l.active?.bridge,search} }""")
 print('path',path.get('stage'),path.get('bridge'),path['pts'][:2],path['pts'][-2:],flush=True)
 (out/'tea-route.json').write_text(json.dumps(path,indent=1))
 shot('guest')
 assert path.get('stage')=='sit' and path['bridge']
 e("l.spots(s.position).find(a=>a.id==='living-'+table.id).act()")
 p.locator('[data-visit-home=plain]').click();e("draw(8)");shot('tea')
 assert e("!!life.records['living-wish-0']")
 print('activities',e("""async()=>{
 const use=(kind,key,floor)=>{const f=l.list.find(o=>o.kind===kind&&o.floor===floor);l.focus=f;l.paint();if(!l.dialog.querySelector('[data-visit-home='+key+']'))throw Error(kind+' missing '+key);l.action(key)};
 for(let i=0;i<520&&l.active;i++)l.update(.04,s.position);
 if(l.active)throw Error('did not depart');
 use('bed','night',0);use('lamp','lamp2',1);use('desk','read',1);
 await draw(3);
 g.save.write();return [l.site.hour(),life.records['living-wish-1'],life.records['living-visits']];
 }"""),flush=True)
 assert e("!!life.records['living-wish-1']")
 shot('night')
 p.keyboard.press('v')
 e("""async()=>{b.studioAction('house');const w=b.workshop;w.action('living/1');
 for(const dx of [14,-14,12,-12]){
 w.pos.set(X+dx,b.host.ground(X+dx,Z),Z);w.refresh();if(!w.issue()){w.action('confirm');break}}
 if(b.workshop)throw Error('second '+w.issue());await draw(2)}""")
 p.keyboard.press('v')
 print('nest',e("""async()=>{const bowl=l.list.find(o=>o.kind==='bowl');s.teleport([bowl.point[0],bowl.point[1]+.23,bowl.point[2]+.92]);await draw(5);
 l.invite(bowl,true);const steps=new Set();
 for(let i=0;i<780&&l.active;i++){steps.add(l.active.stage);if(l.active.stage==='sleep')break;l.update(.04,s.position)}
 await draw(4);return [[...steps],life.records['living-wish-2']]}"""),flush=True)
 shot('nest');assert e("!!life.records['living-wish-2']")
 e("l.clear();g.save.write()")
 start()
 print('reloaded',e("[life.home.strokes.length,life.roomPlans?.length,life.housePlans?.length,life.home.placed.find(t=>t.house)?.house?.design.draft?.retreat]"),flush=True)
 assert e("life.home.placed.some(t=>t.house?.design.draft?.retreat===1.7)&&life.roomPlans?.length===1&&[0,1,2].every(i=>life.records['living-wish-'+i]>0)")
 assert not errors,errors
 browser.close()
