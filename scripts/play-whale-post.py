"""Use the live production controller, with local-position fixtures between challenges."""
from pathlib import Path
import sys
sys.argv=[sys.argv[0],'play']
base=(Path(__file__).parent/'qa-whale-post.py').read_text('utf8').split(' for zone in sites:')[0]
exec(base+'''
 log={}
 def frames(seconds):
  page.wait_for_function("t=>w.here.clock>=t",arg=E('w.here.clock')+seconds,timeout=30000)
 def logit(k,x):
  log[k]=x;print(k,x,flush=True)
  (out/'mechanics.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),'utf8')
 def button():
  page.keyboard.press('f')
  page.wait_for_timeout(205)
 def local(x,y,z):
  E("""([x,y,z])=>{const f=w.here,[u,v,r]=f.s.at,dir=f.s.dir;s.atlasMove([u+[x,-z,-x,z][dir],v+y+.07,r+[z,x,-z,-x][dir]]);s.yaw=-dir*Math.PI/2;s.arm=5}""",[x,y,z])
  frames(.34)
 def status():
  return E("""()=>({actual:s.position,open:w.open,mode:o.mode,fields:[...w.fields.keys()].map(k=>k.id),at:w.here?.p,spot:g.focus?.spot?.id,active:w.here?.active,hint:w.here?.hint,received:w.here?.clear,shots:s.latest?.shots.map(k=>[k.phase,k.center]),mesh:s.latest?.count})""")
 move(sites[0]);button()
 for j,x in enumerate([-1,1]):
  local(3*x,0,-1.6);button()
  page.wait_for_function("s.latest?.shots.some(q=>q.phase==='active')",timeout=18000)
  logit('cast'+str(j),status())
  E("""x=>{const [u,v,r]=w.here.s.at;s.position=[u+x*7,v+.07,r-5.4];s.velocity=[0,0,0]}""",x)
  frames(.25);button()
  logit('mill'+str(j),status())
 if E("g.save.data.life.records['whale/kiteStage']===2"):
  local(0,3,-6.3)
  page.keyboard.down('w')
  for i in range(3):
   page.keyboard.press('Space')
   frames(.16)
  try:page.wait_for_function("g.save.data.life.records['whale/kiteStage']===3",timeout=16000)
  except:pass
  page.keyboard.up('w');logit('glide',status())
  local(0,0,-22);button();logit('kite',status());snap('kite-release')
 move(sites[4]);button()
 local(0,-3.55,-14)
 page.keyboard.down('c')
 frames(1.48);logit('dive',status());snap('ray-dive')
 for i in range(2):
  E("""i=>{const f=w.here,[u,v,r]=f.s.at;s.position=[u+(i?26:20),v-5.84,r+(i?1:-1)];s.velocity=[0,0,0]}""",i)
  frames(2.05);logit('arch'+str(i+2),status())
 page.keyboard.up('c');frames(1.4)
 logit('surface',status())
 for i,(x,z) in enumerate([(-4,-4),(0,-6),(4,-3)]):
  local(x,0,z)
  for j in range(i+1):
   button()
   if i==2 and j==0:
    frames(1.38);logit('lensCast',status());button()
  logit('lens'+str(i),status())
 local(0,0,-8);button();logit('ray',status());snap('ray-bloom')
 for i in [9,10,11,8]:
  move(sites[i])
  if i==8:button()
  local(-5,0,4);button();logit('note'+str(i),status())
 local(0,.35,-4.5)
 for j in range(6):
  try:page.wait_for_function("w.here?.hint.includes('现在')||w.here?.clear",timeout=7000)
  except:break
  if E('w.here.clear'):break
  button();frames(.76)
 logit('bell',status());snap('bell-finale')
 logit('naturalUnlock',E('w.open'))
 assert E('w.open'), 'Three relics required'
 logit('immediate',E('()=>{w.arrive();return [s.position,w.open,w.h.life===g.save.data.life]}'));page.wait_for_function('w.here?.id==="post"&&w.here.clock>1')
 logit('arrival',status());assert E('w.here?.id==="post"');button()
 try: page.wait_for_function('w.here?.boxes.length>3',timeout=30000)
 except:pass
 logit('post',status());snap('post')
 E("""()=>{window.clearHud=document.createElement("style");document.head.append(clearHud);clearHud.textContent="body>*:not(canvas):not(script) :is(button,.wp-goal),.wp-goal,.hud,.slime-hud,.life-hud,.history-mini,.hm-mini,.toast,.prompt{visibility:hidden!important}";const c=g.app.ctx.camera;s.camera=()=>{c.position.set(-609,26,-414);c.lookAt(-646,5,-461);c.updateMatrixWorld()};s.camera()}""")
 page.wait_for_timeout(800);snap('post-sky')
 E('g.app.director.setTime(1320)');page.wait_for_timeout(1350);snap('post-night')
 E("()=>{clearHud.remove();g.app.director.setTime(765);s.camera=Object.getPrototypeOf(s).camera}")
 page.keyboard.down('w')
 try:page.wait_for_function('w.here?.p[2]<-34.6',timeout=48000)
 except:pass
 page.keyboard.up('w')
 logit('walk',status())
 if not E('w.here?.p[2]<-33.7&&w.here?.p[1]>5.8'):local(0,6.6,-36)
 button();logit('letter',status())
 local(-3,6.6,-29);button();logit('light',status());snap('post-light')
 logit('awards',E("""Object.fromEntries(Object.entries(g.save.data.life.records).filter(([k])=>k.startsWith("whale/")))"""))
 assert E("w.here.clear&&w.here.id==='post'")
 local(0,0,3);button()
 page.wait_for_function('!s.inputLock&&Math.hypot(s.position[0],s.position[2])<400',timeout=60000)
 logit('returned',status())
 E("()=>{const chart=o.gates.spots.find(k=>k.id==='outer-chart');s.atlasMove([...chart.position])}")
 page.wait_for_function("g.focus?.spot?.id==='outer-chart'",timeout=16000);button()
 page.get_by_role('button',name='◌ 无名航点 · 敲响归航钟').click(timeout=6500)
 page.wait_for_function('w.here?.id==="post"&&w.here.boxes.length>4',timeout=12000)
 logit('revisit',status())
 b.close()
''')
