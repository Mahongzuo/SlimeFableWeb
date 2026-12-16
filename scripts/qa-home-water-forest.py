"""Headless production regression. No input or storage access to a player's browser."""
from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright
out=Path("qa/evidence/home-water-forest")
out.mkdir(exist_ok=True,parents=True)
errors=[]
result={}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
 p=b.new_page(viewport={'width':1100,'height':650})
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',homeWeather:'clear',life:{home:{ranch:{starter:'later'}}}}));""")
 if '--en' in sys.argv:p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
 p.clock.set_fixed_time('2026-12-13T13:33:00+08:00')
 p.on("pageerror",lambda exc: errors.append(str(exc)))
 p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready && window.__game?.state==='play' && __game.wild.arena",timeout=160000)
 e=p.evaluate
 result['build']=e("""async()=>{
 Object.assign(window,{g:__game,s:__slime,a:__game.app,w:__game.wild,T:__game.app.ctx.THREE});
 await g.sportsPark.ready; a.renderer.setAnimationLoop(null); a.director.setTime(815);a.director.mode='clear';
 __homeCalib.setInstantExposure(true);g.ui.dismissKeysHint();
 a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
 window.go=(x,z,y=s.world.terrain(x,z))=>{s.keys.clear();s.teleport([x,y,z]);s.velocity=[0,0,0];s.cling=null;s.clingCooldown=0;s.swimming=false;s.yaw=Math.PI;s.pitch=.18};
 window.tick=(n=1,dt=.025)=>{for(let i=0;i<n;i++)a.step(dt)};
 window.probe=(dt)=>{s.update(s.elapsed+dt,dt)};
 window.statusAt=()=>[...s.position,s.grounded,s.swimming,!!s.cling?.ladder];
 return [...document.scripts].map(v=>v.src).find(u=>u.includes('/home-'))
 }""")
 print(result['build'],flush=True)
 def snap(name,cam,target):
  e('val=>{window.shot=val;a.step(.025)}',[cam,target])
  for _ in range(10):
   p.wait_for_timeout(25)
   e("a.step(.025)")
  p.screenshot(path=out/(name+'.jpg'),quality=91)
 def record(key,val):
  result[key]=val
  print(key,str(val)[:1100],flush=True)
  (out/('run-en.json' if '--en' in sys.argv else 'run.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf8')
 record('ladders',e('s.world.ladders'))
 e('tick(6)')
 p.wait_for_timeout(3200)
 for width,height in [(844,390),(390,844)]:
  p.set_viewport_size(dict(width=width,height=height))
  if width>height:p.keyboard.press('F1')
  else:p.locator('button[data-act="guide"]:visible').first.click(timeout=3500)
  p.locator('[data-guide-sec="movement"]').click(timeout=4000)
  e('tick(5)')
  p.locator('.g-scroll').evaluate('el=>el.scrollTop=el.scrollHeight')
  p.wait_for_timeout(420)
  record('guide'+str(width),('ladder' if '--en' in sys.argv else '梯子') in p.locator('.g-main').inner_text())
  p.screenshot(path=out/('guide-'+str(width)+('-en' if '--en' in sys.argv else '')+'.jpg'))
  p.locator('.g-close').click()
  e('tick(2)')
  assert e("g.state==='play'")
 if '--en' in sys.argv:
  assert result['guide844'] and result['guide390']
  b.close()
  sys.exit(0)
 p.set_viewport_size(dict(width=1100,height=650))
 p.keyboard.press('F3')
 for _ in range(18):e('a.step(.04)')
 for i,L in enumerate(result['ladders']):
  x,z,h,face=L['x'],L['z'],L['top'],L['out']
  entry=e("""i=>{window.L=s.world.ladders[i];const {x,z,out,bottom,pool}=L;
    go(x,z+out*1.1,pool?bottom:s.world.terrain(x,z+out*1.1));tick(8);s.yaw=out===1?0:Math.PI;
    s.keys.add('KeyW');for(let t=0;t<135;t++){tick();if(s.cling?.ladder&&s.position[1]>=(bottom+L.top)/2)break}
    s.keys.clear();return statusAt()}""",i)
  hold=e('()=>{tick(14);return statusAt()}')
  snap('ladder-'+str(i),[x+3,h+1,z+face*4],[x,(h+L['bottom'])/2,z])
  up=e("""()=>{s.keys.add('KeyW');for(let t=0;t<150;t++){tick();if(!s.cling&&s.grounded&&Math.abs(s.position[1]-L.top)<.1)break}
    s.keys.clear();tick(9);return statusAt()}""")
  if x==-70:snap('deck',[x+2.5,h+2,z-3.5],[x,h+.3,z+.8])
  down=e("""()=>{s.keys.add('KeyS');let climb=false;for(let t=0;t<180;t++){tick();if(s.cling?.ladder)climb=true;
    if(climb&&!s.cling)break} s.keys.clear();tick(8);return [climb,...statusAt()]}""")
  record('climb'+str(i),dict(entry=entry,hold=hold,up=up,down=down))
 record('jump',e("""()=>{go(-70,90.8);s.keys.add('KeyW');tick(48);s.keys.clear();
  const was=!!s.cling?.ladder;s.jumpRequest=true;tick();return [was,s.cling===null,...s.velocity]}"""))
 record('forest',e("""()=>{
   const rows=[];for(const z of [60,64,66,68,70,72,75,78])for(const dir of [-1,1])for(const dt of [.016,.05]){
    const x=dir<0?-24:-31;go(x,z);s.yaw=-dir*Math.PI/2;s.keys.add('KeyW');s.keys.add('ShiftLeft');
    let min=0,prev=s.position.slice(),snap=0;
    for(let i=0;i<1.38/dt;i++){probe(dt);const [x,y,z]=s.position;
     min=Math.min(min,y-s.world.terrain(x,z));snap=Math.max(snap,Math.hypot(x-prev[0],z-prev[2]));prev=s.position.slice()}
    s.keys.clear();rows.push({z,dir,dt,min,snap,end:s.position.slice()})
   }return rows}"""))
 record('diagonal',e("""()=>{
   const rows=[];
   for(const mode of ['jump','dash'])for(const dir of [-1,1])for(const dt of [.016,.05]){
    go(-30-dir*2,68-dir*.7);s.yaw=Math.atan2(-dir,-dir*.35);
    s.keys.add('KeyW');s.keys.add('ShiftLeft');probe(dt);
    if(mode==='jump')s.jump();else if(!s.startHomeDash())throw Error('Dash did not start');
    let min=0,air=0,crossed=false;
    for(let i=0;i<1.3/dt;i++){
     probe(dt);const [x,y,z]=s.position,dy=y-s.world.terrain(x,z);
     min=Math.min(min,dy);air=Math.max(air,dy);crossed||=(x+30)*dir>0;
    }
    s.keys.clear();rows.push({mode,dir,dt,min,air,crossed})
   }return rows}"""))
 e('s.lastRequest=-Infinity;go(-27,68);tick(4)')
 for name,cam in [('slope',[-21,4.6,76]),('slope-low',[-23,1.1,70]),('slope-far',[-10,11,81])]:
  snap(name,cam,[-28,1,68])
 record('steps',e("""()=>{go(2,131);s.keys.add('KeyW');const path=[];for(let t=0;t<64;t++){tick();if(t%6===0)path.push(statusAt())}s.keys.clear();return path}"""))
 for name,cam in [('pavilion',[-2,2.5,129]),('pavilion-low',[6,.48,131.6]),('pavilion-far',[9,7,124])]:
  snap(name,cam,[2,1.65,135])
 record('rays',e("""()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0)),res={};
  for(const [key,mesh,points] of [
   ['slope','ground-park',Array.from({length:180},(_,i)=>[-29.98+(i%15)*.39,61.25+Math.floor(i/15)*1.5])],
   ['stairs','north-pavilion-entry',s.world.boxes.filter(b=>b.name.startsWith('lake-pavilion-step-')).map(b=>[2,(b.min[2]+b.max[2])/2])],
   ['floor','north-pavilion-plinth',[[2,135],[2,136],[2.5,134.3]]]]){
    let err=0,miss=0;const obj=a.scene.getObjectByName(mesh);
    for(const [x,z] of points){ray.ray.origin.set(x,8,z);const hit=ray.intersectObject(obj,false)[0];if(!hit){miss++;continue}
     const h=key==='slope'?s.world.terrain(x,z):s.world.support(x,z,hit.point.y,true,true);
     err=Math.max(err,Math.abs(h-hit.point.y))}
    res[key]={err,miss,n:points.length};
  }return res}"""))
 e("""()=>{window.shot=null;go(16,234.8);w.check=0;a.step(.04)}""")
 p.wait_for_function('w.pack&&w.pack.units.every(u=>u.actor.model)',timeout=15000)
 record('shoreStart',e("""()=>{window.orig=w.pack;window.identities=w.pack.units.map(u=>u.actor);
  window.checkWild=()=>[...statusAt(),w.phase,w.root.visible,w.canAct,w.pack===orig&&w.pack.units.every((u,i)=>u.actor===identities[i]&&u.actor.root.visible),g.forms.combat.wildActive];
  window.walkWater=(into)=>{let ok=true;s.yaw=into?Math.PI/2:-Math.PI/2;s.keys.add('KeyW');
    for(let t=0;t<75;t++){a.step(.04);ok=ok&&w.root.visible&&w.pack===orig;
      if(into?s.position[0]<11.4:s.position[0]>15)break}
    s.keys.clear();for(let i=0;i<6;i++)a.step(.04);return [checkWild(),ok]};
  return [w.arena.center,checkWild()]}"""))
 for phase in ['watch','fight']:
  if phase=='fight':
   e("""()=>{w.act();for(const u of orig.units)u.cd=20;orig.units[0].t.health-=30;g.forms.combat.player.hp-=50}""")
  for into in [True,False]:
   key=phase+('Water' if into else 'Land')
   record(key,e("val=>[...walkWater(val),orig.units[0].t.health,g.forms.combat.player.hp]",into))
   snap(key,[9,3.4,241],[14,.86,234.6])
 record('errors',errors)
 assert not errors and result['guide844'] and result['guide390']
 assert len(result['ladders'])==4
 for i,L in enumerate(result['ladders']):
  q=result['climb'+str(i)]
  assert q['entry'][5] and q['entry']==q['hold'] and q['up'][3] and abs(q['up'][1]-L['top'])<.2
  assert q['down'][0] and not q['down'][-1] and abs(q['down'][2]-L['bottom'])<.2
 assert result['jump'][:2]==[True,True] and result['jump'][3]>0
 assert all(row['min']>=-.001 and row['snap']<.5 for row in result['forest'])
 assert all(row['min']>=-.001 and row['crossed'] and (row['mode']!='jump' or row['air']>.1) for row in result['diagonal'])
 assert all(not row['miss'] and row['err']<.001 for row in result['rays'].values())
 assert result['steps'][-1][2]>135 and all(row[3] for row in result['steps'])
 for phase in ['watch','fight']:
  wet,dry=result[phase+'Water'],result[phase+'Land']
  assert wet[0][4] and not dry[0][4] and wet[2:]==dry[2:]
  assert all(row[0][7] and row[0][9] and row[1] and row[0][-1]==(phase=='fight') for row in (wet,dry))
 b.close()
