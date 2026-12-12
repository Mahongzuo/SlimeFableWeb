# Use M and the standard action keys, no position or progress writes.
p.set_default_timeout(8500)
key=p.keyboard.press
wait=p.wait_for_timeout
def action():
 key('f');wait(230)
def walk(x,z,tol=.65,leap=False,limit=15):
 start=time.monotonic();left=False;jumped=False
 try:
  while time.monotonic()-start<limit:
   dx,dy,dz,active,ground=e("""([x,z])=>{const [u,y,v]=s.position;s.yaw=Math.atan2(u-x,v-z);return [x-u,y,z-v,c.playing,s.grounded]}""",[x,z])
   dist=(dx**2+dz**2)**.5
   if dist<tol:return
   if not left:p.keyboard.down('w');left=True
   if leap and not jumped and dist<4.2 and ground:key('Space');jumped=True
   wait(66)
  raise RuntimeError('stuck '+str([x,z]))
 finally:p.keyboard.up('w');wait(140)
def step(k):
 p.wait_for_function('k=>c.main.state.step===k',arg=k,timeout=10000)
 print('step',k,e('[s.position,s.renderer.mesh.geometry.drawRange.count]'),flush=True)
def clone():
 p.keyboard.down('g');wait(380);p.keyboard.up('g');wait(710)
def phase():
 p.wait_for_function('Math.abs(c.main.wind)<.22')
try:
 key('m');p.locator('.paper-map button').first.click();wait(500);action();step(1)
 path=e('c.path')
 if i==0:
  walk(1176.28,-26.5);walk(1176.28,-34.32,.45);walk(1174,-34.32,.7);walk(*[path[1][j] for j in (0,2)]);step(2)
  walk(1166.35,-32.4);p.wait_for_function('c.main.wind<-.3');action();step(3)
  walk(1173.6,-30.12,.85,True);p.wait_for_function('c.main.wind>.3');action()
 if i==1:
  walk(path[1][0],-194,1,True);step(2);clone();step(3)
  walk(path[3][0],-190,1)
 if i==2:
  walk(1208.55,12,.8);clone();step(2);walk(1207,17.6,.85);step(3);walk(1201.3,17.6,.86)
 if i==3:
  p.keyboard.down('w');step(2);p.keyboard.down('c');step(3);p.keyboard.up('c');step(4);p.keyboard.up('w')
 if i==4:
  for k in range(1,4):
   walk(1180,path[k][2],.85);p.keyboard.down('c');wait(500);p.keyboard.up('c');step(k+1)
  walk(1180,0,.85)
 if i==7:
  walk(1251,26.77);walk(1245,12);step(2);walk(1242,-13);clone();step(3);walk(1251,9);step(4);walk(1251,26.8);walk(1260,26.8);wait(5500)
 step(4)
 if i in (1,4):phase()
 action()
 p.wait_for_function('c.main.state.completions>0')
 print('PASS',name,e("c.main.state"),flush=True);wait(1000);snap('finish')
except Exception as exc:
 print('FAIL',name,str(exc)[:100],e("({p:s.position,step:c.main.state.step,spot:h.spot?.prompt().title,swim:s.swimming,shots:s.latest?.shots.map(v=>v.center)})"),flush=True);snap('error')
finally:
 for k in ['w','g','c']:p.keyboard.up(k)
