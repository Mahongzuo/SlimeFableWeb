from record import *
base=json.loads(Path('qa/evidence/build-upgrade/doors/legacy.json').read_text('utf8'))
prop=base['life']['home']['placed'].pop(0)
base.update(quality='high',homeClockMinute=940,homeWeather='clear')
base['life'].update(coins=8000,earnedShells=8000,bag={'seed-tomato':30})
def house(p,e,clip):
 e("""()=>{window.b=g.builder;window.view=null;a.ctx.onUpdate(()=>{if(view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld()}})}""")
 if 'farm' not in sys.argv:
  p.keyboard.press('v')
  e("draw(4);if(!life.home.creative)b.studioAction('creative');b.studioAction('house');draw(3)")
  print('open',e("!!b.workshop"))
  print('site',e("""d=>{window.w=b.workshop;Object.assign(w.d,d,{partition:0,floors:1,roof:1});w.pos.set(-86,.65,162);b.camFocus=[-83,2.5,162];b.camYaw=.44;b.camDist=22;b.camPitch=.52;w.refresh();draw(5);return w.issue()}""",prop['house']['design']))
  clip('plan',5.2,"""if(i===30||i===63||i===94||i===125){Object.assign(w.d,i===30?{width:10,depth:9}:i===63?{width:12,depth:10}:i===94?{floors:2}:{porch:true});w.refresh()}b.camYaw=.44-t*.66;""",True)
  e("w.action('tab/1');draw(3)")
  clip('facade',5.4,"""if(i===25||i===64||i===101||i===127){Object.assign(w.d,i===25?{roof:4}:i===64?{wall:2,trim:2}:i===101?{chimney:true,balcony:true}:{wall:0,trim:0});w.refresh()}b.camYaw=-.22-t*.59;b.camPitch=.52-t*.27""",True)
  print('facade',e('w.issue()'))
  e("""()=>{w.action('tab/2');w.action('floor/0');b.camPitch=.85;b.camYaw=.3;b.camDist=19;window.add=(kind,x,z)=>{
   w.action('add/'+kind);const c=document.querySelector('.house-workshop canvas'),r=c.getBoundingClientRect(),k=Math.min(492/w.d.width,298/w.d.depth);
   c.dispatchEvent(new MouseEvent('click',{clientX:r.x+r.width*(260+k*x)/520,clientY:r.y+r.height*(160+k*z)/320,bubbles:true}))};draw(5)}""")
  clip('interior',7.2,"""if(i%20===10){const item=[['bed',3.6,-2.9],['shelf',1,-4.2],['desk',-1.2,-4],['lamp',4.9,-.4],['table',2,1.5],['chair',2,2.8],['chair',2,.25],['bench',-2.4,1.8],['rug',-1.9,-.6],['lamp',-4.8,3.5],['nature-bonsai',2,1.5]][(i-10)/20];if(item)add(...item)}b.camYaw=.3-t*.45""",True)
  print('interior',e("[w.issue(),w.data.items.map(x=>[x.kind,x.stored])]"))
  e("w.action('tab/3');w.action('save');draw(3)")
  clip('blueprint',2.6,"b.camYaw=-.15-.4*t;b.camPitch=.85-.47*t",True)
  e("w.action('confirm');if(b.workshop&&w.approveStorage===w.last)w.action('confirm');draw(4)")
  print('built',e("life.home.placed.map(h=>h.house?.items.length)"))
  assert e("life.home.placed.some(t=>t.house)")
  p.keyboard.press('v')
  e("""()=>{window.h=life.home.placed.find(t=>t.house);window.xyz=(x,y,z)=>[h.x+x,h.y+y,h.z+z];s.teleport(xyz(0,.36,10));s.yaw=0;s.pitch=.2;draw(14)}""")
  clip('exterior',5.2,"let u=-.88+1.48*t;view=[xyz(Math.sin(u)*22,11-6*t,Math.cos(u)*22),xyz(0,3,0)]")
  e("view=null;s.teleport(xyz(0,.36,9));s.yaw=0;s.pitch=.21;s.arm=5;draw(20)")
  clip('door',4.3,"if(s.position[2]>h.z+1)s.keys.add('KeyW');else{s.keys.clear();s.yaw-=.016}",False)
  print('door',e("[s.position,h.x,h.z]"))
  e("s.keys.clear();s.teleport(xyz(0,.33,2.8));s.yaw=0;s.pitch=.18;draw(20)")
  clip('inside',4.2,"view=[xyz(-3.8+6*t,2.12,3.95),xyz(1.7,1,-1.4)]")
  e("view=null;s.teleport(xyz(3,3.52,0));s.yaw=.22;s.pitch=.2;s.arm=4;draw(22)")
  clip('upstairs',3.5,"s.yaw=.22-t*1.72")
  e('s.keys.clear();view=null')
 if 'house' in sys.argv:return
 e("""()=>{window.fr=g.farmRegistry;window.pl=fr.plots.get('farm-2-1');const {x,z,id}=pl.spec,y=pl.group.getWorldPosition(new s.T.Vector3()).y;
 window.bed=(dx,dy,dz)=>[x+dx,y+dy,z+dz];s.teleport(bed(2.34,.25,0));s.yaw=Math.PI/2;s.setElement(1,true);
 view=[bed(.75,2.25,4.2),bed(.5,.35,0)];window.sow=()=>{if(!fr.plantSeed(id,'seed-tomato'))throw Error('sow');window.crop=life.plots[id]};
 life.bag['seed-tomato']=20;life.plots[id]=null;fr.draw(pl);draw(10)}""")
 clip('sow',3.6,"if(i===30)sow();view=[bed(1.5-t,2.5-t*.25,4.4),bed(.65,.34,0)]",True)
 print('planted',e("life.plots[pl.spec.id]"))
 clip('growth',5.4,"""let t0=Date.now();crop.planted=t0-360001*t;crop.grown=t*360000;crop.watered=t0+1000;crop.weeds=false;
 fr.draw(pl);view=[bed(.5-2*t,2.25-t*.9,4.4-.93*t),bed(.35,.44,0)]""")
 print('ripe',e("[pl.accentMesh.count,life.bag['crop-tomato']]"))
 e("s.setElement(2,true);window.harvestCount=life.bag['crop-tomato']||0")
 clip('harvest',4.4,"if(i===46)pl.interactable.act();view=[bed(-1.5+3.4*t,1.35+1.25*t,3.47+t),bed(.35,.44,0)]",True)
 print('harvest',e("life.bag['crop-tomato']-harvestCount"))
 assert e("life.bag['crop-tomato']>harvestCount")
run(house,base)
