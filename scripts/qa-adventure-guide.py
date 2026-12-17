"""Isolated local production HUD checks. Never capture the system pointer."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence/arrival-guide'
out.mkdir(parents=True,exist_ok=True)
mode=sys.argv[1] if len(sys.argv)>1 else 'desktop'
base=os.environ.get('ADVENTURE_URL','http://127.0.0.1:5180/')
touch='touch' in mode
en='en' in mode
def shot(name):
 p.wait_for_timeout(500)
 p.screenshot(path=out/(mode+'-'+name+'.jpg'),quality=91)
 print(name,e("a.coach.root.innerText"),flush=True)
def click(css):
 el=p.locator(css+':visible').first
 if touch:el.tap()
 else:el.click()
def load():
 p.goto(base,wait_until='domcontentloaded',timeout=100000)
 wait('window.__slime?.ready&&__game.state==="play"',timeout=260000)
 print(e('()=>{window.g=__game;window.s=__slime;window.d=g.journey;window.a=d.intro;return [document.querySelector("script[src*=home-]").src,a.current?.id]}'),flush=True)
def run():
 load()
 click('[data-action=close]' if mode=='touch' else '[data-action=claim]')
 wait('!g.companions.visible&&!a.coach.root.hidden')
 shot('start')
 if mode=='resume-en':
  wait("a.timer>=8&&a.coach.root.innerText.includes('Try walking')",timeout=60000)
  shot('nudge')
  wait("a.timer>=20&&a.coach.root.dataset.more==='true'",timeout=60000)
  shot('details')
  click('[data-ad=hint]');wait("a.coach.root.dataset.more==='false'")
  click('[data-ad=skip]');wait("g.life.dexOpen&&!a.current");shot('skipped')
  e("a.open('later')");click('[data-lesson=arrival]');wait("a.current?.id==='arrival'&&!g.life.dexOpen")
  click('[data-ad=go]');click('[data-guide-toggle]');key('b')
  wait("a.hidden&&a.coach.root.hidden&&!g.life.dexOpen")
  key('b');click('[data-guide-toggle]');key('b');wait("!a.hidden&&!a.coach.root.hidden")
  p.keyboard.down('w');wait("a.step?.[0]==='look'");p.keyboard.up('w')
  click('[data-ad=close]');wait('a.folded')
  load();wait('a.folded&&!a.coach.root.hidden');shot('restored')
  assert e("a.step?.[0]==='look'&&a.current?.id==='arrival'&&!g.companions.visible")
  return
 if mode=='before':
  click('[data-ad=close]');shot('folded')
  e("a.start('yard')");shot('library')
  click('[data-cat=expand]');shot('expand')
  click('[data-ad=close]');click('[data-cat=library]');shot('resume')
  return
 verify()
def geometry():
 issues=e("""()=>{
 const root=a.coach.root,r=root.getBoundingClientRect();
 const fails=[];
 if(!r.width||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)fails.push(['bounds',r.toJSON()]);
 if(g.state==='play'&&Math.abs(r.left+r.width/2-innerWidth/2)>2)fails.push('centre');
 const avoid=g.state==='build'?'.b-title,.b-tabs,.b-actions,.studio-map,.studio-quote,[data-act=confirm-expand],.jr-design,.build-hints':'.day-pill,.shards,.hud-buttons,.hm-mini,.toast.show,.form-jump,.form-stick,.orchard-stick,.sk-btn,.el';
 for(const el of document.querySelectorAll(avoid)){
 const b=el.getBoundingClientRect();
 if(b.width&&b.height&&getComputedStyle(el).visibility==='visible'&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)fails.push([el.className,b.toJSON()]);
 }
 return fails}""")
 assert not issues,issues
def helpcheck(state):
 if state=='play':click('[data-act=guide]')
 else:click('[data-studio=help]')
 wait("g.state==='guide'&&a.coach.root.hidden")
 e("()=>{for(const el of document.querySelectorAll('#game-ui *'))if(el.scrollHeight>el.clientHeight&&getComputedStyle(el).overflowY==='auto')el.scrollTop=el.scrollHeight}")
 shot('help-'+state+'-'+str(p.viewport_size['width']))
 key('F1');wait("g.state==='"+state+"'&&!a.coach.root.hidden")
def resize(w,h):
 p.set_viewport_size(dict(width=w,height=h))
 p.wait_for_timeout(450)
def verify():
 assert e("a.current.id==='arrival'")
 geometry()
 if touch:
  assert 'Alt' not in e('a.coach.root.innerText')
  helpcheck('play');resize(844,390);shot('wide');geometry();helpcheck('play');resize(390,844)
 else:
  wait("document.querySelector('[data-state=intro]')")
  p.keyboard.down('Alt')
  wait("document.querySelector('[data-state=held]')")
  shot('held')
  p.locator('[data-ad=hint]').click(modifiers=['Alt'])
  wait("a.cursorLearned&&document.querySelector('[data-state=success]')")
  shot('learned');p.keyboard.up('Alt')
  click('[data-ad=hint]')
  wait("document.querySelector('[data-state=brief]')")
  resize(1920,1080);shot('large');geometry();resize(1024,576);shot('scaled');geometry();resize(1280,720)
  helpcheck('play')
 click('[data-ad=close]');wait('a.folded');shot('folded');geometry()
 click('[data-ad=close]');wait('!a.folded')
 if not touch:
  for k,flag in [('b','g.life.dexOpen'),('m','a.h.map.open'),('F3','g.ui.immersive')]:
   key(k);wait(flag+'&&a.coach.root.hidden');key(k);wait('!'+flag+'&&!a.coach.root.hidden')
  e('a.h.pets()');wait('g.companions.visible&&a.coach.root.hidden');click('[data-action=close]');wait('!g.companions.visible&&!a.coach.root.hidden')
  key('v');wait("g.state==='build'&&a.coach.root.hidden");key('v');wait("g.state==='play'&&!a.coach.root.hidden")
  assert e("a.cursorLearned&&localStorage.getItem('slimefable.web.save.v1').includes('learn/cursor')")
 if touch:
  client=p.context.new_cdp_session(p)
  def swipe(x,y,dx,dy):
   def send(event,points):client.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
   send('touchStart',[{'x':x,'y':y}])
   for i in range(1,6):send('touchMove',[{'x':x+dx*i/5,'y':y+dy*i/5}])
   p.wait_for_timeout(550)
   send('touchEnd',[])
  stick=p.locator('.orchard-stick:visible,.form-stick:visible').first.bounding_box()
  swipe(stick['x']+stick['width']/2,stick['y']+stick['height']/2,0,-34)
  wait("d.j.marks.includes('learn/move')")
  swipe(140,369,155,0)
 else:
  p.keyboard.down('w');wait("d.j.marks.includes('learn/move')");p.keyboard.up('w')
  if not e("d.j.marks.includes('learn/look')"):
   p.mouse.move(200,300);p.mouse.down(button='middle');p.mouse.move(350,300,steps=6);p.mouse.up(button='middle')
 wait("a.step?.[0]==='jump'");shot('jump')
 if touch:click('[data-hud-slot=jump]')
 else:key('Space')
 wait("a.step?.[0]==='switch'");shot('switch')
 if touch:click('[data-member="2"]')
 else:key('2')
 wait("a.step?.[0]==='spell'");shot('skill')
 if touch:click('[data-skill=E]')
 else:key('e')
 wait("a.coach.root.querySelector('[data-route=yard]')");shot('routes');geometry()
 click('[data-route=yard]');wait("a.coach.root.closest('[data-build-guide=tools]')")
 shot('library');geometry()
 click('[data-ad=close]');wait('a.folded');shot('resume');geometry()
 click('[data-act=collapse]');wait("a.coach.root.hidden");click('[data-act=collapse]');wait('!a.coach.root.hidden')
 click('[data-ad=close]');wait('!a.folded')
 click('[data-cat=expand]');wait("a.coach.root.closest('[data-reason=pick]')")
 shot('expand');geometry()
 click('.studio-cell.open');wait("a.coach.root.closest('[data-reason=ready]')")
 shot('quote');geometry()
 if mode=='desktop':
  layout=p.locator('[data-studio-field=layout]')
  layout.select_option('beacon')
  wait("a.coach.root.closest('[data-reason=level]')");shot('level')
  layout.select_option('')
  click('.studio-cell.open');click('.studio-cell.open')
  wait("a.coach.root.closest('[data-reason=cost]')");shot('cost')
  click('[data-studio=cancelExpand]');click('[data-cat=expand]');click('.studio-cell.open')
  wait("a.coach.root.closest('[data-reason=ready]')")
 if touch:
  resize(844,390);shot('landscape-quote');geometry()
  assert e("document.querySelector('[data-act=confirm-expand]').getBoundingClientRect().bottom<=innerHeight")
  helpcheck('build');resize(390,844)
 helpcheck('build')
 assert e("!!a.coach.root.closest('[data-reason=ready]')")
 click('[data-act=confirm-expand]');wait("a.step?.[0]==='place'&&a.coach.root.closest('[data-build-guide=tools]')")
 shot('placed');geometry()
 click('[data-act=exit]');wait("g.state==='play'&&a.coach.root.parentNode===document.body")
 shot('exit');geometry()
 if mode=='desktop':other_routes()
def go(pos):
 e("v=>{let [x,y,z]=v;s.teleport([x,(s.world.support(x,z,y+2,true)??y)+.06,z]);s.yaw=0}",pos)
 p.wait_for_timeout(750)
def other_routes():
 e("a.start('arrival')");click('[data-route=welcome]')
 for i in range(3):
  if e("a.step?.[0]!=='shard'"):break
  wait("a.destination");go(e("a.destination"))
 wait("a.step?.[0]==='letter'");shot('letter-route')
 go([3,0,26.9]);wait("g.focus?.spot?.id==='arrival-letter'");key('f')
 wait("g.life.dexOpen&&d.j.marks.includes('learn/letter')");shot('letter')
 e("a.start('arrival')");click('[data-route=sow]')
 wait("a.step?.[0]==='plant'&&a.destination");shot('farm-route');go(e('a.destination'))
 key('f');click('.seed-item[data-pick=seed-radish]')
 wait("a.step?.[0]==='water'");shot('water')
 key('3');p.wait_for_timeout(550);key('f')
 wait("a.step?.[0]==='harvest'")
 e("()=>{const f=g.save.data.life.plots[a.selectPlot];f.grown=180000;f.ripeSince=Date.now();f.weeds=false}")
 p.wait_for_timeout(1300);key('f');wait("!a.step&&g.save.data.life.bag['crop-radish']>0");shot('harvest')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport=dict(width=390,height=844) if touch else dict(width=1280,height=720),has_touch=touch,is_mobile=touch,locale='en-US' if en else 'zh-CN')
 p.set_default_timeout(24000)
 errors=[]
 p.on('pageerror',lambda x: errors.append(str(x)[:300]))
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 e=p.evaluate;wait=p.wait_for_function;key=p.keyboard.press
 try:
  run()
  assert not errors,errors
 except Exception:
  print(errors,flush=True)
  try:
   if e('!!window.a'):shot('failure')
  except Exception:pass
  raise
 finally:b.close()
