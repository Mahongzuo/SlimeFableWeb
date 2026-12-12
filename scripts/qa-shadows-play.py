# Location-assisted testing isolates the interactions and saves from route following.
p.set_default_timeout(5000)
wait=p.wait_for_timeout
key=p.keyboard.press
def at(point):
 e("v=>{a.move([v[0],v[1]+.09,v[2]]);s.pitch=.21;s.arm=5}",point)
 wait(380)
def shuttle(j):
 key("m")
 p.locator('.paper-map button').nth(j).click()
 wait(410)
def check():
 print(e("({step:c.main.state.step,done:c.main.state.completions,active:c.playing,p:s.position,clones:s.latest?.shots.map(q=>[q.phase,q.center]),spot:h.spot?.prompt().title,side:c.page.side,vertices:s.renderer.mesh.geometry.drawRange.count})"),flush=True)
def use():
 key("f");wait(220)
try:
 if mode in ('ui','en'):
  for w,d in [(390,844),(844,390)]:
   p.set_viewport_size({'width':w,'height':d});wait(150)
   p.locator('#game-ui .hud-buttons [data-act=guide]').tap()
   assert e("a.book.dialog.open&&a.book.help")
   p.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
   assert e("a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+3")
   p.locator('dialog.wa-book .wa-go').tap()
   key("F1");assert e('a.book.help && a.book.dialog.open');key('F1')
   key('m');p.locator('.paper-map').scroll_into_view_if_needed()
   if i in [0,6]:snap('map'+str(w))
   p.locator('.paper-map button').nth(3).tap();wait(250)
   assert not e('a.book.dialog.open')
  key('b');p.locator('[data-dextab=shadows]').tap();assert p.locator('.shadow-pages article').count()==9
  if i==0:snap('diary')
  key('Escape');print('ui-ok',flush=True)
 if mode in ('sides','check'):
  for n in [0,1]:
   shuttle(1+n)
   for j in range(3):
    q=e('n=>c.sidePoint(n)',n)
    if i==3 and n==0 and j==0:
     p.keyboard.down('c');wait(560)
    elif i==4 and n==1 and j==1:
     at([q[0],0,q[2]]);p.keyboard.down('c');wait(520)
    elif j:at(q)
    if i==2 and n==1 and j==1:p.locator('.wa-flight-touch [data-key=Digit1]').tap();wait(250)
    check();use();p.keyboard.up('c')
    if e('n=>c.page.side[n]',n)!=j+1:print('SIDEFAIL',name,n,j,flush=True);break
  for j,q in enumerate(e('c.secrets')):at(q)
  for j,q in enumerate(e('c.events')):
   at(q);use()
   if i==6 and j==2:p.wait_for_function('!c.life.lift')
  print('paper',e('c.page'),flush=True)
 if mode=='retry':
  assert i==0
  def coins():return e('a.save.data.life.coins')
  shuttle(0);use()
  path=e('c.path')
  at(path[1]);assert e('c.main.state.step')==2
  at(path[2]);p.wait_for_function('c.main.wind>.28');use()
  assert e('c.main.state.step')==2
  print('incorrect wind held at checkpoint',flush=True)
  key('F1');key('F1');assert e('c.main.state.step')==2
  def visit(k):
   e("""async k=>{a.book.open();a.book.v=3;a.book.r=undefined;a.book.paint();
    a.book.dialog.querySelectorAll('.wa-card--reg')[k].click();const r=a.book.r;await a.go(r,r.points[0]);window.s=a.s;window.h=a.local;window.c=h.shadows}""",k)
   wait(550)
  visit(2);visit(0);assert e('c.main.state.step')==2
  start=coins()
  for run in [1,2]:
   shuttle(0);use()
   if run==2:at(path[1])
   check()
   assert e('c.playing&&c.main.state.step===2')
   for k in [2,3]:
    at(path[k]);p.wait_for_function('c.main.wind'+('<-.28' if k==2 else '>.28'));use()
   assert e('c.main.state.step')==4
   use()
   print('completed',run,e('c.main.state'),coins()-start,flush=True)
   assert e('c.main.state.completions')==run and coins()==start+15
  print('resume, retry and one reward OK',flush=True)
 if mode=='roundtrip':
  for n in (1,0):
   shuttle(n+1)
   for j in range(3):
    q=e('n=>c.sidePoint(n)',n)
    if i==3 and n==0 and j==0:p.keyboard.down('c');wait(580)
    if j:
     if i==5 and n==0 and j==1 or i==3 and n==1 and j==2:q=e('n=>c.routes[n][c.i===5?2:1]',n)
     at(q)
    use();p.keyboard.up('c')
    assert e('n=>c.page.side[n]',n)==j+1
   shuttle(n+1);wait(450)
   assert e('n=>c.life.keepsakes.scenes[n]?.visible',n)
   snap('side'+str(n))
  if i in (3,5):assert e('c.page.choice')==1
  print('both scenes visible',name,flush=True)
 if mode=='quests':
  shuttle(0);check();use()
  if i in [5,6]:print('legacy',e('c.playing'),flush=True)
  else:
   path=e('c.path')
   if i==3:
    p.keyboard.down('w')
    for j in range(90):
     wait(230);step=e('c.main.state.step')
     if step==2:p.keyboard.down('c')
     if step>=3:p.keyboard.up('c')
     if step==4:break
    p.keyboard.up('w')
   else:
    for j in range(1,4):
     at(path[j]);check()
     if i==0 and j>=2:
      p.wait_for_function('c.main.wind'+('<-.3' if j==2 else '>.3'));use()
     if (i in [1,7] and j==2) or (i==2 and j==1):
      p.keyboard.down('g');wait(750);p.keyboard.up('g');wait(430);check()
     if i==4:
      p.keyboard.down('c');wait(570);p.keyboard.up('c');wait(830);check()
     if i==7 and j==3:wait(4000)
    at(path[4])
   if i in [4,1]:p.wait_for_function('Math.abs(c.main.wind)<.15')
   if i==7:wait(10400)
   check();use();check()
   if not e('c.main.state.completions'):print('MAINFAIL',name,flush=True)
   snap('outcome')
 if mode=='final':
  e("""()=>{const a=c.h.a;for(const r of a.districts.keys())if(r.includes('vol03/'))a.data.cities[r]={completions:1,step:0,best:20,elapsed:0};c.data.last=c.i;c.updateMask()}""")
  shuttle(6);use()
  for j in range(3):
   at(e('c.finalPoint'))
   if j==2:p.keyboard.down('c');wait(650)
   check();use()
  p.keyboard.up('c');print('final',e('[c.data.final,a.save.data.life.records["shadow-lamp"]]'),flush=True);wait(3900);snap('show')
except Exception as exc:
 print('FAIL',name,str(exc)[:320],flush=True);snap('error')
finally:
 for k in ['w','c','g']:p.keyboard.up(k)
 e('a.book.close();if(__game.life.dexOpen)__game.life.closeDex?.()')
 p.set_viewport_size({'width':1280,'height':800})
