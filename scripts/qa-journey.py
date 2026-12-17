"""Isolated production smoke and route checks. Positioning aids are explicit."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json,os,time
out=Path(__file__).resolve().parents[1]/'qa/evidence/journey'
out.mkdir(exist_ok=True,parents=True)
mode=sys.argv[1] if len(sys.argv)>1 else 'home'
touch='touch' in sys.argv
lang='en' if 'en' in sys.argv else 'zh-CN'
tag=mode+('-touch' if touch else '')+('-en' if lang=='en' else '')
errors=[]
if '--isolated' in sys.argv:
 import functools,http.server,threading
 class Files(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 class Server(http.server.ThreadingHTTPServer):
  request_queue_size=128
  def handle_error(self,*args):pass
 isolated='dist-journey' if Path('dist-journey/index.html').exists() else 'dist'
 server=Server(('127.0.0.1',0),functools.partial(Files,directory=isolated))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 os.environ['JOURNEY_BASE']=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport=dict(width=1280,height=720),has_touch=touch)
 p.set_default_timeout(32000)
 p.set_default_navigation_timeout(110000)
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.locale.v1','"""+lang+"""');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:930}));""")
 p.on('pageerror',lambda ex: (errors.append(str(ex)),print('ERROR',str(ex)[:250],flush=True)) if len(errors)<4 else None)
 p.on('console',lambda msg:print('LOG',msg.text[:140],flush=True) if msg.type=='error' else None)
 p.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
 e=p.evaluate
 key=p.keyboard.press
 wait=p.wait_for_timeout
 def shot(k):p.screenshot(path=out/(tag+'-'+k+'.jpg'),quality=89)
 def tap(sel):
  v=p.locator(sel+':visible').first
  if touch:v.tap()
  else:v.click()
 def action():
  if touch:tap('[data-act=interact]')
  else:key('f')
  wait(350)
 def goto(v,yaw=0):
  e('([v,a])=>{s.teleport(v);s.yaw=a;s.pitch=.19;s.arm=5;s.velocity=[0,0,0]}',[v,yaw]);wait(560)
 legs=[]
 def walk(x,z):
  start=time.monotonic()
  e('([x,z])=>{s.yaw=Math.atan2(s.position[0]-x,s.position[2]-z);s.pitch=.35}',[x,z])
  p.keyboard.down('w')
  try:p.wait_for_function('([x,z])=>{const dx=s.position[0]-x,dz=s.position[2]-z;s.yaw=Math.atan2(dx,dz);return Math.hypot(dx,dz)<1.24}',arg=[x,z],timeout=27000)
  finally:p.keyboard.up('w')
  wait(340);legs.append(round(time.monotonic()-start,2))
  info()
 def info():
  print(e("()=>[g.state,s.position,g.focus?.spot?.id,d.region,d.current?.id,d.j.steps,d.note.innerText,g.life.dexOpen,g.historyMap.tracked]"),flush=True)
 def load():
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=115000)
  e("Object.assign(window,{g:__game,s:__slime,d:__game.journey,v:__game.stars,a:__game.atlas});void 0")
  wait(550)
  if e('g.companions.visible'):tap('[data-action=close]')
  wait(950)
 try:
  p.goto(os.getenv('JOURNEY_BASE','http://127.0.0.1:5180/'),wait_until='domcontentloaded')
  load();info()
  def opt_site(site):
   e("site=>d.findSite(site)",site)
   pt=e("site=>d.markers().find(v=>v.id==='site-'+site).position",site)
   goto([pt[0],pt[1]+.14,pt[2]+.83]);info();action()
  if mode=='walk':
   key('b');tap('[data-journal-page=trails]');tap('[data-trail=wind]');tap('[data-lesson=chime]')
   p.wait_for_function("d.aim?.[0]===5.1")
   walk(5.1,24.3);p.wait_for_function("d.aim?.[0]===3");walk(3,26.95);action()
   assert e('d.j.steps===1')
   walk(5.6,21.1);key('Space');p.wait_for_function('d.j.steps===2&&s.grounded')
   walk(4.6,16.8)
   for i in range(3):key('Space');wait(160)
   p.wait_for_function('d.j.steps===3&&s.grounded')
   walk(6.9,15.4);action()
   assert e('d.j.steps===4')
   walk(3,26.95);action();tap('[data-build=porch]');wait(950);shot('arrival')
   assert e('d.j.steps===5')
   print('walk seconds',legs)
  if mode=='home':
   shot('spawn')
   if touch:p.set_viewport_size(dict(width=410,height=844));wait(500);shot('portrait');tap('[data-ad=go]')
   else:key('b')
   p.wait_for_selector('.jr-body')
   shot('journal')
   tap('[data-guide-toggle]');key('b');wait(530)
   assert e('d.hidden')
   key('b');tap('[data-guide-toggle]');key('b');wait(500)
   assert not e('d.hidden')
   if touch:tap('[data-act=guide]')
   else:key('F1')
   tap('[data-guide-sec=journey]');shot('help');key('F1');wait(430)
   key('b');tap('[data-journal-page=trails]');tap('[data-trail=wind]');tap('[data-lesson=chime]');goto([3,.15,25.85],3.14);info();action()
   assert e('d.j.steps===1')
   for n,pt in [(1,[5.6,.05,21.75]),(2,[4.6,.06,17.3])]:
    goto(pt);p.wait_for_function('s.grounded');info()
    for attempt in range(3):
     p.wait_for_function('s.grounded')
     if e('d.j.steps')>n:break
     for i in range(1 if n==1 else 3):
      if touch:tap('.form-jump:not(.form-dash):not(.planet-flatten)')
      else:key('Space')
      wait(155)
     wait(490)
     if e('d.j.steps')>n:break
    assert e('d.j.steps')>n
   goto([6.9,.08,16.15]);info();action()
   goto([3,.12,25.95],3.14);info();action()
   tap('[data-build=porch]');wait(800);shot('chime')
   assert e('d.j.steps===5&&d.j.levels.porch===1')
   p.reload(wait_until='domcontentloaded');load();info()
   assert e('d.j.steps===5&&d.j.levels.porch===1')
   if touch:
    p.set_viewport_size(dict(width=844,height=410));wait(520)
    key('b');shot('landscape');key('b')
    tap('[data-act=guide]');tap('[data-guide-sec=journey]');shot('help-wide');key('F1')
  if mode=='palace':
   key('b');tap('[data-journal-page=trails]');tap('[data-subpage=news]');tap('[data-goal=crystal-palace]')
   p.wait_for_function("d.region==='crystal-palace'");wait(1700);info();shot('arrival')
   for i in range(3):
    pos=e('i=>g.nocturne.spots[i].position',i)
    goto([pos[0]-.35,pos[1]+.22,pos[2]+2.07]);info();action()
    panel=p.locator('dialog.palace-dialog[open]');panel.wait_for()
    if i==0:tap('.palace-dialog [data-main]');key('Escape')
    if i==1:
     if touch:panel.locator('button').nth(-3).tap()
     else:key('1')
     for k in range(2):panel.locator('button').last.tap() if touch else panel.locator('button').last.click()
     key('Escape')
    if i==2:
     for note in [2,1,3,2,3]:panel.locator('button').nth(note-4).tap() if touch else key(str(note))
     tap('.palace-dialog [data-main]')
    wait(620)
   assert e('g.nocturne.score.step===3&&d.out.music.length===1')
   key('b');tap('[data-goal=home]');p.wait_for_function("d.region==='home'")
   opt_site('music');tap('[data-build=music]');wait(900);shot('stage')
   assert e('d.j.levels.music===1')
  if mode=='beijing':
   key('b');tap('[data-journal-page=trails]');tap('[data-subpage=news]');tap('[data-goal="world-slices/vol03/beijing"]')
   p.wait_for_function("a.local?.shadows&&!a.loading",timeout=120000)
   e("window.c=a.local.shadows;void 0");wait(1000);info();shot('arrival')
   for i in range(3):
    e('i=>a.move(c.events[i])',i);wait(600);action()
   assert e("c.page.kite===7"),e("c.page.kite")
   key('m');tap('.paper-map button:first-of-type');wait(700);action()
   for i in [1,2,3,4]:
    pt=e('i=>c.path[i]',i);e('p=>a.move(p)',pt);wait(460)
    if i==2:p.wait_for_function('c.main.wind<-.3')
    if i==3:p.wait_for_function('c.main.wind>.3')
    if i>1:action()
    print(e('[c.main.state,s.position]'),flush=True)
   assert e('c.main.state.completions>0')
   key('b');tap('[data-goal=home]');p.wait_for_function("d.region==='home'");wait(700);shot('kite')
  if mode=='sun':
   key('b');tap('[data-journal-page=trails]');tap('[data-subpage=news]');tap('[data-goal=sun]');tap('[data-a=go]')
   goto(e('v.spot.position'));e('v.open()');tap('[data-star=go]');e('v.elapsed=9.99')
   p.wait_for_function("v.phase==='chart'",timeout=80000)
   e("""async()=>{v.atlasUI.open('sun');let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset);v.elapsed=5.99}""")
   p.wait_for_function("v.phase==='walk'");wait(1100);info();shot('trail')
   for id in ['alien-sun-0','alien-sun-1','alien-sun-2','ore0']:
    e("id=>{const pt=v.field.sites.find(m=>m.id===id);v.walker.reset(v.walker.n.clone().fromArray(pt.n));v.zoom=6}",id);wait(500)
    if id=='alien-sun-1':key('Space');wait(1800)
    action();wait(460);info()
   assert e("Object.keys(g.save.data.life.stars.sun.found).length>=4")
   key('b');tap('[data-goal=home]');p.wait_for_function("d.region==='home'")
   opt_site('sky');tap('[data-build=sky]');wait(800);shot('sky')
   assert e("!v.field&&!v.walker&&d.world.samples.length===3&&!document.querySelector('#hud-day').textContent.includes('0.75')")
  if mode=='workshop':
   e('''()=>{for(const id of ['local-beijing-douzhi','local-xiaolongbao','local-har-gow','alien-sun-0'])d.s.life.dex[id]={n:1,first:Date.now()};d.j.steps=5;d.commit()}''')
   opt_site('market');tap('[data-build=market]');wait(850)
   action();tap('[data-play=market]');wait(950);shot('tasting')
   action();tap('[data-build=market]');wait(600);action();tap('[data-tour=market]');wait(4800)
   p.wait_for_function("d.world.relay?.round===1",timeout=35000)
   shot('tour')
   opt_site('park');tap('[data-build=park]');wait(850)
   action();tap('[data-play=park]');wait(800)
   for pt in [[8.1,.1,19.7],[6.5,.1,13.95],[12.5,.1,18.3]]:
    goto(pt);info();action()
   assert e("d.j.marks.includes('event/park')&&d.j.marks.includes('event/market')")
   shot('treasure')
  if mode=='festival':
   e("""()=>{Object.assign(d.j.levels,{porch:2,market:1,park:1,music:1,sky:1});d.j.steps=5;d.commit()}""")
   opt_site('fair');tap('[data-build=fair]');wait(420)
   action();tap('[data-play=fair]');wait(1000)
   for label,pitch,arm in [('play',.24,6),('low',.055,4.6),('far',.68,13)]:
    e('([p,a])=>{s.pitch=p;s.arm=a}',[pitch,arm]);wait(530);shot(label)
   assert e("d.j.marks.includes('order/fair')")
   action();tap('[data-build=fair]');wait(700);action();tap('[data-build=fair]');wait(650)
   action();tap('[data-tour=fair]');wait(700);assert e("d.world.relay?.count===6");shot('grand')
  assert not errors,errors
  result=e("()=>({build:Array.from(document.scripts).find(q=>q.src.includes('/home-'))?.src.split('/').pop(),steps:d.j.steps,levels:d.j.levels,marks:d.j.marks,region:d.region,goal:d.current?.id,kite:d.s.worldAtlas?.shadows?.pages[0]?.kite})")
  result.update(legs=legs,assisted=mode!='walk',touch=touch,language=lang)
  (out/(tag+'.json')).write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')
  print('PASS',tag)
 except Exception:
  shot('failure')
  if e('!!window.d'):info()
  raise
 finally:b.close()
