"""Isolated real WebGL session. All moves use the QA page, never the desktop."""
import json,sys,time,math,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/whale-post'
sites=json.loads((root/'src/whale-post/sites.json').read_text())
dusk='dusk' in sys.argv
before='before' in sys.argv
landscape='landscape' in sys.argv
touch='touch' in sys.argv or landscape
key='before' if before else 'landscape' if landscape else 'touch' if touch else 'after'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':846 if landscape else 420 if touch else 1050,'height':420 if landscape else 846 if touch else 640},has_touch=touch,is_mobile=touch)
 page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));localStorage.setItem('slimefable.locale.v1','"+('en' if touch else 'zh-CN')+"')")
 page.on('console',lambda m:print('WebGL ERROR',m.text[:2200],flush=True) if m.type=='error' and ('Shader' in m.text or 'GL_INVALID' in m.text) else None)
 page.on('pageerror',lambda e:print('ERROR',str(e.stack)[:1200],flush=True))
 page.goto(os.getenv('WHALE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=180000)
 page.wait_for_function('window.__slime?.ready&&__game.state==="play"',timeout=180000)
 E=page.evaluate
 E('()=>{window.g=__game;window.s=__slime;window.o=__ocean;window.w=g.whale}')
 later=page.get_by_text('Not yet' if touch else '暂时不养',exact=True)
 if later.is_visible():later.click()
 results=[]
 def snap(name):
  page.screenshot(path=out/(name+'.jpg'),quality=87,timeout=20000)
 def move(zone):
  E("""a=>{const m=g.anchors.markers().find(q=>q.island===a.island&&q.warp==='main');o.travelTo({...g.anchors.byId(m.id),land:a.at,y:a.at[1]})}""",zone)
  page.wait_for_function("p=>!s.inputLock&&o.islands.siteAt(p[0],p[2])?.bed(p[0],p[2])!==undefined",arg=zone['at'],timeout=70000)
  page.wait_for_timeout(1100)
  E("""a=>{const [x,y,z]=a.at;s.atlasMove([x,y+.1,z]);s.yaw=-a.dir*Math.PI*.5;s.pitch=.12;s.arm=6}""",zone)
  page.wait_for_function("""p=>{const s=o.islands.siteAt(p[0],p[2]),c=s.map?.center??[0,-2273.003],key=Math.floor((p[0]-c[0])/128)+'_'+Math.floor((p[2]-c[1])/128);return (s.tiles?.has(key)||s.districts?.has(key))&&s.queue.length<7}""",arg=zone['at'],timeout=120000)
  page.wait_for_function("p=>o.islands.siteAt(p[0],p[2]).skyline.coverage.value>.99",arg=zone['at'],timeout=75000)
  page.wait_for_timeout(900)
 def view(a,d,h,y,side=.55):
  E("""([a,d,h,y,side])=>{const c=g.app.ctx.camera,[x,t,z]=a.at,r=side-a.dir*Math.PI/2;
  if(!window.oldCam)window.oldCam=s.camera;s.camera=()=>{c.position.set(x+d*Math.sin(r),t+h,z+d*Math.cos(r));c.lookAt(x,t+y,z);c.updateMatrixWorld()};s.camera()}""",[a,d,h,y,side])
  page.wait_for_timeout(420)
 def guide():
    for button in [False,True]:
     if button:page.locator('[data-act="guide"]:visible').first.click()
     else:page.keyboard.press("F1")
     modal=page.locator('.guide-modal')
     modal.locator('[data-guide-sec="whale-post"]').click(timeout=10000)
     assert modal.locator('.g-card').count()>=13
     snap('help-'+key)
     modal.locator('.g-tip').scroll_into_view_if_needed()
     if button:modal.locator('.g-close').click()
     else:page.keyboard.press("F1")
     page.wait_for_function('g.state==="play"&&w.here.active')
    page.keyboard.press("b")
    page.locator('[data-dextab="whale"]:visible').first.click(timeout=10000)
    snap('journal-'+key)
    page.keyboard.press("b")
    page.wait_for_function("!g.life.dexOpen")
 for zone in (sites[8:]+sites[:8] if dusk else sites):
  k=zone['id']
  if len(sys.argv)>2 and k not in sys.argv[2:]:continue
  move(zone)
  if dusk:
   E("""()=>{if(!window.clean){window.clean=document.createElement('style');document.head.append(clean)}clean.textContent='body>*:not(canvas):not(script) :is(button,.wp-goal),.wp-goal,.hud,.slime-hud,.life-hud,.history-mini,.hm-mini,.toast,.prompt{visibility:hidden!important}'}""")
   page.keyboard.press('f')
   E('g.app.director.setTime(1320)')
   view(zone,35,12,4,-.6);page.wait_for_timeout(780)
   print('dusk',k,E('[w.here?.id,w.here?.night,w.here?.active]'),flush=True)
   snap(k+'-night')
   E('()=>{s.camera=window.oldCam;clean.textContent=""}')
   continue
  info=E("""a=>{const [x,y,z]=a.at,D=-a.dir*Math.PI/2;return {id:a.id,p:s.position,player:s.latest?.count,water:[0,4,8,10,12,14,16,18,20,22,24,26,28,30,36].map(d=>{const u=x-Math.sin(D)*d,v=z-Math.cos(D)*d;return [d,s.world.support(u,v,15,true),s.world.fluid(u,v)]}),scene:w?.here?.id,focus:g.focus?.spot?.id}}""",zone)
  print(k,info if k in ('ray','tide','dock') else [info['p'],info.get('scene'),info.get('focus')],flush=True)
  results.append(info)
  if not before:
   snap(k+'-'+key+'-player')
   if touch:page.locator('[data-act="interact"]:visible').last.tap(timeout=7000)
   else:page.keyboard.press('f')
   page.wait_for_timeout(280)
   info['started']=E('w.here?.active')
   info['geometry']=E("""()=>{const field=w.here;let meshes=0,triangles=0;field.root.traverse(m=>{if(!m.isMesh)return;meshes+=m.material.transparent&&m.material.side===2?2:1;triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count??1)});return {meshes,triangles,skyline:o.islands.siteAt(s.position[0],s.position[2]).skyline.coverage.value}}""")
   if touch:
    if k=='kite':guide()
    (out/(key+'.json')).write_text(json.dumps(results,indent=2))
    continue
  E("""()=>{if(!window.clean){window.clean=document.createElement('style');document.head.append(clean)}clean.textContent='body>*:not(canvas):not(script) :is(button,.wp-goal),.wp-goal,.hud,.slime-hud,.life-hud,.history-mini,.hm-mini,.toast,.prompt{visibility:hidden!important}';g.app.director.setTime(765)}""")
  view(zone,44,21,3)
  if not before:
   E("()=>{for(const f of w.fields.values())f.root.visible=false;w.courier.root.visible=false}")
   page.wait_for_timeout(280);snap(k+'-before')
   E("()=>{for(const f of w.fields.values())f.root.visible=true}")
   page.wait_for_timeout(350)
  snap(k+'-'+key)
  if not before:
   if k=='bell':
    view(zone,26,6,6,.24);snap('bell-detail')
    view(zone,16,2.15,2.69,.18);snap('bell-fabric')
   if k=='tea':view(zone,9,1.85,2,-.12)
   elif k=='firefly':view(zone,9,.77,2,.57)
   elif k=='flock':view(zone,10,.76,2,.21)
   elif k=='ray':view(zone,5.9,.88,1.82,.12)
   else:view(zone,15,.65,2,-.52)
   snap(k+'-'+key+'-low')
   view(zone,56,62,0,1.3);snap(k+'-'+key+'-sky')
   E('g.app.director.setTime(1320)')
   view(zone,35,12,4,-.6);page.wait_for_timeout(720);snap(k+'-night')
   E('g.app.director.setTime(765)')
  E('()=>{s.camera=window.oldCam;clean.textContent=""}')
  if k=='kite' and not before:
   guide()
   page.wait_for_timeout(730)
   print('journal-resume',E('[s.position,w.here?.id,w.here?.active]'),flush=True)
  (out/(key+'.json')).write_text(json.dumps(results,indent=2))
 b.close()
