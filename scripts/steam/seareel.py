from record import *
def sea(p,e,clip):
 e("""()=>{window.o=__ocean;window.eye=window.look=null;window.move=(x,y,z)=>[x+m.center[0],y-.38,z+m.center[1]];
 a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld()}});
 window.enter=id=>{eye=look=null;window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map;
 const animate=site.animate.bind(site);site.animate=(t,p)=>{if(eye)a.camera.position.fromArray(eye);animate(t,p)};
 o.enterGate(true,m);o.arriveAtQuay();g.syncHomeBoxes();draw(5);
 a.camera.fov=53;a.camera.updateProjectionMatrix();s.yaw=0;s.arm=6;s.pitch=.16;draw(12);return [m.center,s.position]}}""")
 for place in ['crystal-palace','cliff-house']:
  print('enter',place,e("id=>enter(id)",place),flush=True)
  p.wait_for_function("site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
  if place=='crystal-palace':p.wait_for_function("site.build.root.userData.palaceReady===true")
  p.wait_for_timeout(950)
  e("draw(10)")
  clip('quay-'+place,4.2,"s.keys.add('KeyW');s.pitch=.16-.05*t;s.yaw=.08*Math.sin(t*5)",place=='crystal-palace')
  e('s.keys.clear()')
  if place=='crystal-palace':
   clip('palace',5.2,"eye=move(57-92*t,31-9*t,141-47*t);look=move(0,14,-18)")
   clip('garden',4.2,"eye=move(40-10*t,8.3-1.65*t,46-14*t);look=move(27,6.5,19)")
   clip('hall',3.8,"eye=move(-3+t*5,10+2*t,5-t*15);look=move(0,16,-34)")
  else:
   clip('cliffs',5.2,"eye=move(-47+93*t,33-12*t,143-35*t);look=move(7,11,-7)")
   clip('coast',4.4,"eye=move(-51+10*t,5.5-2.1*t,58-11*t);look=move(-16-13*t,1.6,33)")
   clip('swim',4,"""if(!i){s.teleport(move(14,1.86,116));s.grounded=false;s.swimming=false;s.yaw=0;s.keys.add('KeyW')}
   let z=s.position[2]-m.center[1];eye=move(16+t,1.5,z+2.84);look=move(14,.25,z-.69)""")
   clip('reef',5.4,"s.keys.clear();eye=move(16+4*t,-2.6-1.1*t,110+7*t);look=move(24,-4.1,125)")
   clip('sail',6.4,"""if(!i){o.begin(m.center[0]-25,m.center[1]+134,0,true);o.keys.add('KeyW')}
    const r=o.run;eye=[r.x+10+6*t,6.3+t*2,r.z-14];look=[r.x,.55,r.z-3]""")
run(sea)
