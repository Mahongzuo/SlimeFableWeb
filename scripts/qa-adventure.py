"""Adventure acceptance. Isolated headless browser, no persistent profile or pointer lock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os,json,time,subprocess,base64
out=Path(__file__).resolve().parents[1]/'qa/evidence/adventure'
out.mkdir(exist_ok=True,parents=True)
case=sys.argv[1] if len(sys.argv)>1 else 'start'
touch='touch' in sys.argv
en='en' in sys.argv
base=os.getenv('ADVENTURE_URL','http://127.0.0.1:5180/')
tag=case+('-mobile' if touch else '')+('-en' if en else '')
def shot(name):
 p.wait_for_timeout(320)
 p.screenshot(path=out/(tag+'-'+name+'.jpg'),quality=90)
 print(name,flush=True)
def tap(sel):
 v=p.locator(sel+':visible').first
 if touch:v.tap()
 else:v.click()
def go(pos):
 e("v=>{let [x,y,z]=v;s.teleport([x,(s.world.support(x,z,y+2,true)??y)+.06,z]);s.yaw=0}",pos)
 p.wait_for_timeout(650)
def load():
 p.goto(base,wait_until='domcontentloaded',timeout=100000)
 wait('window.__slime?.ready&&__game.state==="play"',timeout=170000)
 e('()=>{window.g=__game;window.s=__slime;window.d=g.journey;window.a=d.intro}')
 print(e("[document.querySelector('script[src*=home-]').src,a.legacy,a.current?.id,a.opened]"),flush=True)
def key(k):
 p.keyboard.press(k)
def checkHelp():
 tap('[data-act=guide]')
 wait("g.state==='guide'")
 p.wait_for_timeout(500)
 e("()=>{for(const el of document.querySelectorAll('#game-ui *'))if(el.scrollHeight>el.clientHeight&&getComputedStyle(el).overflowY==='auto')el.scrollTop=el.scrollHeight}")
 shot('help')
 key('F1');wait("g.state==='play'")
def stamp():
 print(e("()=>({step:a.step?.[0],msg:a.coach.root.innerText,pos:s.position,focus:g.focus?.spot?.id,aim:a.destination,shards:g.save.data.homeDaily?.shards,facts:d.j.marks.filter(m=>m.startsWith('learn/')),pets:[...g.builder.ranch.pets.values()].map(p=>[p.animal.speciesId,p.pos,p.model.group.scale.x,p.model.group.visible]),pin:d.pinId,overlay:g.life.dexOpen})"),flush=True)
def choose(lesson):
 e("id=>a.start(id)",lesson)
 p.wait_for_timeout(600)
def record():
 client=p.context.new_cdp_session(p)
 frames=[]
 def frame(event):
  client.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
  t=event['metadata'].get('timestamp',time.time())
  if not frames or t-frames[-1][0]>=.065:
   frames.append((t,base64.b64decode(event['data'])))
 client.on('Page.screencastFrame',frame)
 client.send('Page.startScreencast',{'format':'jpeg','quality':86,'maxWidth':1280,'maxHeight':720,'everyNthFrame':1})
 def save():
  client.send('Page.stopScreencast')
  client.remove_listener('Page.screencastFrame',frame);p.wait_for_timeout(450)
  assert len(frames)>10
  index=0;movie=[]
  for i in range(round(15*(frames[-1][0]-frames[0][0]))+1):
   while index+1<len(frames) and frames[index+1][0]<=frames[0][0]+i/15:index+=1
   movie.append(frames[index][1])
  subprocess.run(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','15','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',str(out/(tag+'.mp4'))],input=b''.join(movie),check=True)
  print(len(frames),'live frames',len(movie)/15,'seconds',flush=True)
 return save
def run():
 load()
 if case in ('return','later'):
  p.wait_for_timeout(1200);stamp();shot('welcome')
  if case=='return':
   assert e("g.companions.visible")
   tap('[data-action=claim]');p.wait_for_timeout(900)
  else:assert not e("g.companions.visible")
  tap('[data-ad=welcome]');shot('return-page')
  return
 wait("g.companions.visible",timeout=12000)
 assert p.locator('.species-list button').count()==10
 wait("document.querySelector('.pet-preview[data-ready]')",timeout=24000)
 if case in ('film','arrival'):saveFilm=record()
 shot('choose')
 if case=='film':
  p.wait_for_timeout(1150)
  tap('.species-list button[value=ranch-lop-eared-rabbit]')
  wait("document.querySelector('.pet-preview[data-ready]')",timeout=16000)
  p.wait_for_timeout(1300)
 if case=='defer':
  tap('[data-action=close]');tap('[data-ad=skip]');shot('invitations')
  tap('[data-invite=school]');p.wait_for_timeout(600);stamp()
  key('b');tap('[data-adopt-free]');tap('[data-action=claim]')
  shot('claimed');return
 tap('[data-action=claim]')
 p.wait_for_timeout(2100)
 shot('friend');stamp()
 if case in ('arrival','walk'):
  p.keyboard.down('w');wait("d.j.marks.includes('learn/move')");p.keyboard.up('w')
  e('s.yaw+=.5');wait("d.j.marks.includes('learn/look')")
  key('Space');wait("d.j.marks.includes('learn/jump')")
  key('2');wait("d.j.marks.includes('learn/switch')")
  key('e');tap('[data-route=welcome]')
 if case=='arrival':
  # Walk with W and real collisions. Only the camera yaw is steered by the test.
  def walk(x,z,r):
   p.keyboard.down('w')
   try:
    wait("([x,z,r])=>{const dx=s.position[0]-x,dz=s.position[2]-z;s.yaw=Math.atan2(dx,dz);return Math.hypot(dx,dz)<r}",arg=[x,z,r],timeout=22000)
   finally:p.keyboard.up('w')
   p.wait_for_timeout(650);stamp()
  walk(5.3,17.5,.7)
  walk(5.4,21,.7)
  wait("a.step?.[0]==='letter'");shot('piece')
  walk(5.1,24.3,.8);walk(3,26.95,1.15)
  wait("g.focus?.spot?.id==='arrival-letter'");key('f')
  p.wait_for_timeout(1600);shot('choices');tap('[data-invite=school]');p.wait_for_timeout(1500)
  key('Space');p.wait_for_timeout(1100);stamp();shot('school')
  assert e("d.j.marks.includes('learn/letter')&&d.j.marks.includes('learn/jump')")
  saveFilm()
 elif case=='film':
  p.keyboard.down('w');wait("d.j.marks.includes('learn/move')");p.keyboard.up('w')
  p.wait_for_timeout(1100)
  tap('[data-ad=hint]');p.wait_for_timeout(1500)
  tap('[data-ad=skip]');p.wait_for_timeout(2000);shot('choices')
  tap('[data-invite=garden]');p.wait_for_timeout(2000)
  tap('[data-ad=go]');p.wait_for_timeout(1400)
  tap('.jr-tabs button:nth-child(3)');p.wait_for_timeout(1300)
  tap('[data-lesson=arrival]');p.wait_for_timeout(1600)
  saveFilm()
 elif case=='start':
  tap('[data-ad=close]');wait('a.folded');tap('[data-ad=close]');wait('!a.folded')
  checkHelp()
  if touch:
   p.set_viewport_size(dict(width=844,height=390));shot('wide');checkHelp()
   p.set_viewport_size(dict(width=390,height=844))
  tap('[data-ad=go]');shot('book')
  tap('[data-skip]');shot('invites')
  tap('[data-invite=school]');p.wait_for_timeout(500)
  tap('[data-ad=go]')
  tap('[data-guide-toggle]');key('b');p.wait_for_timeout(450);assert e('a.hidden&&a.coach.root.hidden')
  key('b');tap('[data-guide-toggle]');key('b')
  e("a.open('later')");shot('later');tap('[data-lesson=arrival]');stamp()
  load();p.wait_for_timeout(750);stamp()
  assert e('!g.companions.visible&&a.current?.id==="arrival"&&g.save.data.life.home.ranch.animals.length===1')
 elif case=='walk':
  p.keyboard.down('w');p.wait_for_timeout(410);p.keyboard.up('w')
  e('s.yaw+=.5');p.wait_for_timeout(700);stamp();shot('shard')
  for i in range(3):
   if e("a.step?.[0]!=='shard'"):break
   go(e('a.destination'));p.wait_for_timeout(500)
  stamp();go([3,0,26.9]);stamp();key('f');p.wait_for_timeout(500);shot('letter')
  tap('[data-invite=garden]');p.wait_for_timeout(500);stamp();shot('garden')
  print(e("d.h.sites().map(x=>x.id).filter(id=>id.startsWith('farm-'))"),flush=True)
  go(e('a.destination'));stamp();key('f');shot('picker')
  tap('.seed-item[data-pick=seed-radish]');p.wait_for_timeout(800);stamp();shot('seedling')
  assert e("a.step?.[0]==='water'&&g.save.data.life.plots[a.selectPlot].watered<=Date.now()")
  key('3');p.wait_for_timeout(500);key('f');p.wait_for_timeout(900);stamp();shot('watered')
  assert e("a.step?.[0]==='harvest'&&g.save.data.life.plots[a.selectPlot].watered>Date.now()")
  # Fast-forward this crop only. Harvest must still be performed through an interaction.
  e("()=>{const f=g.save.data.life.plots[a.selectPlot];f.grown=180000;f.ripeSince=Date.now();f.weeds=false}")
  p.wait_for_timeout(1200);shot('ripe');key('f');p.wait_for_timeout(800);shot('harvested');stamp()
  assert e("!a.step&&g.save.data.life.bag['crop-radish']>0")
  key('b');tap('.jr-tabs button:nth-child(7)');tap('[data-lesson=sow]');p.wait_for_timeout(500)
  assert e("a.step?.[0]==='plant'&&a.reviewing")
  tap('[data-ad=review]');p.wait_for_timeout(550);stamp();shot('replay')
  assert e("a.step?.[0]==='water'&&g.save.data.life.bag['crop-radish']>0")
 elif case=='sky':
  choose('lift');p.keyboard.down('w');p.keyboard.down('Space')
  wait("d.j.marks.includes('learn/lift')");p.wait_for_timeout(750);shot('rise')
  p.keyboard.up('Space');wait("d.j.marks.includes('learn/glide')");shot('glide')
  p.keyboard.down('a');p.wait_for_timeout(420);p.keyboard.up('a');p.keyboard.up('w')
  key('Space');wait('s.grounded',timeout=11000);stamp();shot('land')
  assert e("d.j.marks.includes('learn/land')&&d.j.marks.includes('learn/steer')")
  choose('beacon');key('m');wait('a.h.map.open');shot('map');key('m');p.wait_for_timeout(700);stamp();shot('beacon')
  go([-78,3.72,9]);wait("d.j.marks.includes('learn/anchor')");key('m');wait('a.h.map.open')
  e("g.historyMap.select('home/farm',true)");shot('warp');tap('.hm-warp')
  wait("d.j.marks.includes('learn/warp')",timeout=20000);stamp();shot('landed')
 elif case=='boat':
  choose('boat');go([-9.15,.3,6.15]);stamp();key('h');p.wait_for_timeout(1300);stamp();shot('aboard')
  if e("g.oceanAdventure.mode==='deck'"):key('f')
  wait("g.oceanAdventure.mode==='boat'")
  p.keyboard.down('w');wait("d.j.marks.includes('learn/sail')",timeout=25000);p.keyboard.up('w')
  p.keyboard.down('w');p.keyboard.down('a');wait("d.j.marks.includes('learn/turn')");p.keyboard.up('a');p.keyboard.up('w')
  p.keyboard.down('s');wait("d.j.marks.includes('learn/brake')");p.keyboard.up('s')
  stamp();shot('sailed');key('f');wait("g.oceanAdventure.mode==='deck'");p.wait_for_timeout(800);stamp();shot('deck')
  key('c');wait("g.oceanAdventure.mode==='diving'");p.wait_for_timeout(1100);stamp();shot('diving')
  assert e("d.j.marks.includes('learn/boatdive')&&d.j.marks.includes('learn/dive')")
  p.keyboard.down('Space');p.wait_for_timeout(450);key('f');p.keyboard.up('Space')
  wait("d.j.marks.includes('learn/board')");stamp();shot('return-deck')
  key('f');p.wait_for_timeout(400)
  if e('g.oceanAdventure.canLand(g.oceanAdventure.run)'):
   key('h');wait("d.j.marks.includes('learn/dock')");shot('docked');stamp()
 elif case=='routes':
  for id in ['strike','lift','yard','fish','match-badminton','watch','friends','boat','dive','space','beacon','party','orders']:
   choose(id);stamp();shot(id)
   if id=='yard':key('v')
  e("a.open('orders')");shot('request-book')
  tap('[data-request]');p.wait_for_timeout(650);stamp()
  go(e("d.h.sites().find(m=>m.id==='request-board').position.map((x,i)=>i===2?x-1.3:x)"))
  wait("g.focus?.spot?.id==='request-board'")
  e('g.save.data.life.bag[a.order.item]=a.order.count;g.save.write()')
  key('f');shot('board')
  assert e('g.save.data.life.bag[a.order.item]===a.order.count')
  tap('[data-deliver]');shot('delivered');stamp()
  assert e("!a.order&&d.j.marks.includes('learn/deliver')")
 elif case=='port':
  # Simulate a saved game with three facilities. The rehearsal still needs manual construction.
  choose('party')
  e("Object.assign(d.j.levels,{porch:1,market:1,park:1});d.commit()")
  go([8.5,.1,59.65]);p.wait_for_timeout(800);stamp();key('f');p.wait_for_timeout(700)
  if not e('g.life.dexOpen'):e("d.open('fair')")
  shot('permit');tap('[data-build=fair]');p.wait_for_timeout(650)
  if not e('g.life.dexOpen'):e("d.open('fair')")
  tap('[data-play=fair]');p.wait_for_timeout(1900);shot('rehearsal');stamp()
  assert e("a.step?.[0]==='fair'&&d.j.levels.fair===1")
  e("Object.assign(d.j.levels,{sky:1,music:1});d.commit()")
  p.wait_for_timeout(800);e("d.open('fair')");shot('open');tap('[data-play=fair]')
  p.wait_for_timeout(2600);stamp();shot('festival')
  assert e("!a.step&&d.j.marks.includes('order/fair')")
 elif case=='travel':
  choose('space');go([21.5,.3,-19.5]);stamp();key('f');p.wait_for_timeout(900);shot('launchpad')
  if e("g.stars.phase==='confirm'"):tap('[data-star=go]')
  wait("g.stars.phase==='chart'",timeout=110000);shot('stars');stamp()
  e("async()=>{const v=g.stars;v.atlasUI.open('sun');let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset)}")
  wait("g.stars.phase==='walk'",timeout=110000);p.wait_for_timeout(1000);stamp();shot('sun')
  assert e("d.j.marks.includes('learn/planet')")
  wait("a.coach.root.innerText.includes('栖息地')&&getComputedStyle(a.coach.root).visibility==='visible'")
  assert e("getComputedStyle(a.coach.root.querySelector('footer button')).color==='rgb(255, 252, 236)'")
  e("g.stars.home()");wait("d.j.marks.includes('learn/return')",timeout=30000);stamp();shot('returned')
 elif case=='terrain':
  tap('[data-ad=close]')
  for label,pos in [('grass',[1,.1,12]),('slope',[-67,3,11]),('indoors',[-26.9,.2,18.3])]:
   if label=='indoors':
    e("s.teleport([-26.84,.213,19.05]);s.yaw=0;s.pitch=.24")
    wait("g.cottage.inside&&g.cottage.parts.length>=32",timeout=45000)
   else:go(pos)
   p.wait_for_timeout(1700);stamp();shot(label)
   print(e("()=>[!!g.builder.ranch.interior,[...g.builder.ranch.pets.values()].map(v=>[v.model.group.parent?.name,v.model.group.position.toArray()])]"))
   assert e("[...g.builder.ranch.pets.values()].some(v=>v.model.group.visible)")
  assert e("!!g.builder.ranch.interior")
 elif case=='pets':
  for name in ['capybara','golden-retriever','chick','duckling','hamster','guinea-pig','orange-tabby','lop-eared-rabbit','hedgehog','budgerigar']:
   e("id=>{const a=g.save.data.life.home.ranch.animals[0];a.speciesId='ranch-'+id;g.builder.ranch.sync();g.builder.ranch.celebrate()}",name)
   p.wait_for_timeout(1100);shot(name);stamp()
  e("a.open('pets')");shot('memories')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport=dict(width=390,height=844) if touch else dict(width=1280,height=720),has_touch=touch,is_mobile=touch,locale='en-US' if en else 'zh-CN')
 p.set_default_timeout(8500)
 p.on('pageerror',lambda x:print('ERROR',str(x)[:240],flush=True))
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 if case in ('return','later'):
  p.add_init_script("localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:"+("'later'" if case=='later' else "undefined")+"}}}}))")
 e=p.evaluate;wait=p.wait_for_function
 try:run()
 except Exception:
  shot('failure')
  if e("Boolean(window.a)"):stamp()
  raise
 finally:b.close()
