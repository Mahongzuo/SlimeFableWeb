async function sailOuterIsland(){
  s.teleport([-9.15,1,6.15]);o.action('launch');if(o.mode!=='boat'){o.deckFoot.set(.05,1.29,-2.68);o.action('helm');}
  if(o.mode!=='boat')throw Error('helm');
  const coords=(x,z)=>{const p=point(x,0,z);return [p[0],p[2]];};
  const route=m.id==='atlantis'?[[0,-165],[335,-210],[397,75],[397,387],coords(0,820),coords(22,660),coords(26,626),coords(26,501)]:
    [[0,-165],[-370,-190],[-825,-120],coords(1680,0),coords(770,0),coords(530,0),coords(...m.berth)];
  let steps=0,minDepth=Infinity,blocked=null;
  for(const [x,z] of route){
    let stuck=0;
    for(let i=0;i<4200;i++){
      const r=o.run,dx=x-r.x,dz=z-r.z;if(Math.hypot(dx,dz)<2)break;
      const desired=Math.atan2(dx,dz),err=Math.atan2(Math.sin(desired-r.yaw),Math.cos(desired-r.yaw));
      o.keys.clear();if(Math.abs(err)>.025)o.keys.add(err>0?'KeyA':'KeyD');if(Math.abs(err)<.45)o.keys.add('KeyW');
      const old=[r.x,r.z];o.prepareHull(steps++*.05,.05);
      if(!(steps%14)){o.syncSea(r.x,r.z);await new Promise(done=>setTimeout(done,4));}
      if(Math.abs(err)<.2&&Math.hypot(old[0]-r.x,old[1]-r.z)<.0002)stuck++;else stuck=0;
      minDepth=Math.min(minDepth,-.38-o.bed(r.x,r.z));
      if(stuck>150||i===4199){blocked={x,z,hull:[r.x,r.z],depth:-.38-o.bed(r.x,r.z)};break;}
    }
    if(blocked)break;
  }
  o.keys.clear();const berth=[o.run.x,o.run.z];
  o.action('helm');o.action('leave');
  const exit=o.mode;
  if(!blocked){await settle(...berth);spot(m.id+'-homeward').act();}
  return {route,steps,minDepth,blocked,berth,exit};
}
