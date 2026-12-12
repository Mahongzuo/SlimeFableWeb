"""Isolated production smoke and route checks. Positioning aids are explicit."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json,os,time
out=Path(__file__).resolve().parents[1]/'qa/evidence/first-steps'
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
  def translate_path(self,url):
   path=Path(super().translate_path(url))
   if path.exists():return str(path)
   return str(Path('public')/path.relative_to(isolated))
 class Server(http.server.ThreadingHTTPServer):
  request_queue_size=128
  def handle_error(self,*args):pass
 isolated='qa/shots/first-steps-dist' if Path('qa/shots/first-steps-dist/index.html').exists() else 'dist'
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
  try:
   p.wait_for_function('([x,z])=>{const dx=s.position[0]-x,dz=s.position[2]-z;s.yaw=Math.atan2(dx,dz);return Math.hypot(dx,dz)<1.24||(x< -8&&z<7&&g.focus?.spot?.id==="fish-harbor-pier")||(x===51&&g.focus?.spot?.id?.startsWith("sports-"))||(x===21.5&&g.focus?.spot?.id==="star-pad")}',arg=[x,z],timeout=10000)
  except Exception:
   info()
   key('Space');wait(220);key('Space');wait(300);key('Space')
   p.wait_for_function('([x,z])=>{const dx=s.position[0]-x,dz=s.position[2]-z;s.yaw=Math.atan2(dx,dz);return Math.hypot(dx,dz)<1.65}',arg=[x,z],timeout=12000)
  finally:p.keyboard.up('w')
  wait(340);legs.append(round(time.monotonic()-start,2))
  info()
 def info():
  print(e("()=>[g.state,s.position,g.focus?.spot?.id,d.region,d.current?.id,d.j.steps,d.note.innerText,g.life.dexOpen,g.historyMap.tracked]"),flush=True)
 def load():
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=115000)
  e("Object.assign(window,{g:__game,s:__slime,d:__game.journey,v:__game.stars,a:__game.atlas});void 0")
  later=p.get_by_text('暂时不养' if lang=='zh-CN' else 'Not yet',exact=True)
  if later.is_visible():
   assert mode=='before';later.click()
  wait(950)
 try:
  p.goto(os.getenv('JOURNEY_BASE','http://127.0.0.1:5180/'),wait_until='domcontentloaded')
  load();info()
  if mode=='before':
   e('s.pitch=.35;s.arm=5;void 0');wait(700);shot('plaza')
  if mode!='before':
   assert e("!g.companions.visible&&!d.spots().some(x=>x.id.startsWith('site-'))&&!g.historyMap.trackedId")
   print(e("()=>d.localMarkers().filter(x=>/^(sports-|farm-|fish-|star-pad|harbor-dock|practice)/.test(x.id)).map(x=>[x.id,x.position])"))
   e("""()=>{window.log=[];const t=performance.now();const record=()=>{if(d.note.hasAttribute('data-guide')&&log.at(-1)?.[1]!==d.line.textContent)log.push([(performance.now()-t)/1000,d.line.textContent])};record();new MutationObserver(record).observe(d.note,{attributes:true,childList:true,subtree:true})}""")
   start=time.monotonic()
   if mode=='home':
    e('s.pitch=.35;s.arm=5;void 0');wait(470);shot('plaza')
    print(e("""Array.from(document.querySelectorAll('[data-skill],[data-el],[data-form-action],[data-member]')).filter(x=>x.offsetWidth).map(x=>[x.outerHTML.slice(0,70)])"""))
    if touch:
     p.set_viewport_size({'width':390,'height':844});wait(350);shot('portrait')
     tap('[data-skill=E]');wait(360);tap('[data-member="2"]')
    else:
     p.keyboard.down('a');wait(410);p.keyboard.up('a');wait(450);info();shot('dash')
     key('e');wait(500);key('2')
    wait(750);print(e('[s.element,d.j.marks,g.state,s.skills.getCooldown(1,"E")]'));shot('switch')
    assert e("d.j.marks.includes('first/cast/1/E')&&d.j.marks.includes('first/switch')")
    key('b');wait(350);tap('.jr-tabs button:nth-child(3)');shot('first')
    key('Escape');wait(450);key('F1');wait(580);tap('[data-guide-sec=journey]');shot('help');key('Escape');wait(350)
    if touch:
     p.set_viewport_size({'width':844,'height':390});tap('[data-act=guide]');tap('[data-guide-sec=journey]');shot('help-wide');key('F1');wait(350)
    key('b');tap('.jr-tabs button:nth-child(2)');shot('ideas');tap('[data-design=garden]');wait(860);shot('build')
    print(e('[g.state,g.builder.active,document.querySelector(".jr-design").innerText]'))
    assert e("g.builder.active&&!!document.querySelector('[data-piece]')")
    if not touch:
     # Place a bed and flowers beside the cottage, leaving the nearby lamp clear.
     for i,id in enumerate(['farm-bed-wood','facility-flowerbed','build-thatch']):
      tap('[data-piece="'+id+'"]');wait(470)
      if i==1:key('q');wait(300)
      xy=e('''i=>{const b=g.builder,[x,y,z]=b.camFocus,{camera,renderer}=b.host.ctx,r=renderer.domElement.getBoundingClientRect(),p=camera.position.clone().set(x+[-2.4,1.3,3][i],y,z+[2.4,3,-1.2][i]).project(camera);return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2]}''',i)
      print('piece',id,xy);p.mouse.move(*xy);wait(400);print(e('g.builder.currentGhostStatus'))
      p.mouse.click(*xy);wait(700)
      assert e('id=>d.s.life.home.placed.some(v=>v.itemId===id)',id)
     shot('garden');key('v');wait(900);assert e("d.j.marks.includes('first/designer')")
     key('b');tap('.jr-tools button:first-child');key('b');wait(750)
     assert e("d.hidden&&!d.note.hasAttribute('data-guide')")
     key('b');tap('.jr-tools button:first-child');key('b');wait(450)
     assert not e('d.hidden')
   if mode=='sites':
    # Recovered save. Check that built projects leave the plaza and disappear when unbuilt.
    e("()=>{Object.assign(d.j.levels,{porch:2,market:1,park:1,music:1,sky:1,fair:1});d.j.steps=5;d.commit()}")
    p.reload(wait_until='domcontentloaded');load();shot('old')
    assert e("d.j.levels.porch===2&&d.spots().filter(q=>q.id.startsWith('site-')).length===6")
    for site in ('porch','market','park','music','sky','fair'):
     pt=e("site=>d.markers().find(v=>v.id==='site-'+site).position",site)
     assert ((pt[0]-10)**2+(pt[2]-17)**2)**.5>9
     goto([pt[0],pt[1]+.2,pt[2]+1.29])
     p.wait_for_function('id=>g.focus?.spot?.id==="site-"+id',arg=site,timeout=4000)
     assert e('!s.swimming&&!s.submerged')
     for label,pitch,arm in [('play',.25,4),('low',.07,3.8),('far',.62,10)]:
      e('([p,a])=>{s.pitch=p;s.arm=a}',[pitch,arm]);wait(410);shot(site+'-'+label)
   if mode=='skills':
    trials=e("""()=>{let a=[];s.inputLock=true;s.castSkill('E');s.inputLock=false;if(d.j.marks.includes('first/cast/1/E'))throw Error('locked');
     for(let id of [1,2,0,3,5,4])for(let k of ['E','R','Q']){
      s.setElement(id,true);s.skills.energy=0;const ok=!!s.castSkill(k),cd=s.skills.getCooldown(id,k),energy=s.skills.energy;
      if(s.magic?.cutting)s.magic.cut('cancel',0,0);s.skills.energy=100;const second=s.castSkill(k);a.push([id,k,ok,cd,energy,!!second,s.skills.getCooldown(id,k),s.skills.energy])
     }return a}""")
    print(trials);assert all(v[2] and not v[3] and not v[4] and v[5] and v[6] for v in trials)
    wait(800);key('b');tap('.jr-tabs button:nth-child(3)');tap('[data-title=six]');wait(350);shot('titles')
    p.reload(wait_until='domcontentloaded');load();assert e("d.j.choices.title.value==='six'&&d.j.marks.filter(x=>x.startsWith('first/cast/')).length===18")
   if mode=='pet':
    key('r');wait(450);key('2');p.wait_for_function('d.intro.inviting',timeout=18000);wait(1500);shot('encounter')
    tap('.jr-objective');tap('[data-action=claim]');wait(1400);shot('friend')
    assert e('!g.companions.visible&&!!d.s.life.home.ranch.animals.find(x=>x.following)')
    print(e("g.builder.ranch.getInteractables().map(x=>x.id).slice(0,12)"))
   if mode in ('life','ocean','combat','sports','stars','pet'):
    op=round(time.monotonic()-start+.95,2)
    if mode in ('combat','sports'):
     walk(5.3,24.3);walk(7.5,33);walk(10.2,45)
     if mode=='combat':
      e('s.yaw=Math.PI');key('r');wait(600);key('3');wait(400);key('e')
     else:
      spots=e("d.localMarkers().filter(x=>x.id.startsWith('sports-')).map(x=>[x.id,x.position])")
      walk(28,48);walk(42,54);u=min(spots,key=lambda v:v[1][2])[1];walk(u[0],u[2]);action()
      if p.get_by_text('开始比赛',exact=True).first.is_visible():
       p.get_by_text('开始比赛',exact=True).first.click();wait(900);key('Space')
    if mode in ('life','pet','ocean'):
     walk(-4.4,10.2)
     if mode=='ocean':walk(-9.15,6.15)
     else:
      u=e("d.localMarkers().find(x=>x.id==='fish-harbor-pier').position");walk(u[0],u[2])
     if mode=='ocean':
      key('h');wait(740)
      if e("g.oceanAdventure.mode==='deck'"):key('f');wait(380)
      p.keyboard.down('w');wait(1200);p.keyboard.up('w')
     else:action()
    if mode=='stars':
     walk(1,4);walk(5,-7);walk(16,-14);walk(21.5,-19.5);action()
     if e("v.phase==='confirm'"):
      tap('[data-star=go]');p.wait_for_function("v.phase==='chart'",timeout=100000);shot('chart')
      e("""async()=>{v.atlasUI.open('sun');let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset)}""");p.wait_for_function("v.phase==='walk'",timeout=100000)
    wait(620);info();shot('route')
    data=dict(firstInput=op,legs=legs,longestWalk=max(legs),hints=e('log'),position=e('s.position'),state=e('[g.state,g.oceanAdventure.mode,v.phase,g.focus?.spot?.id]'))
    (out/(tag+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
  assert not errors,errors
 except Exception:
  if e('!!window.g'):info();shot('issue')
  raise
 finally:b.close()
