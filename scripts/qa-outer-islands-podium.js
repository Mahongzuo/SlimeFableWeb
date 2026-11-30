async function testPodium(){
  const walls=[];
  for(const [r,y] of [[85,6.45],[70.5,20.1],[58,30.1],[21,39.8],[15.5,42.2]]){
    for(const theta of [.16,1.92,3.25,5.03]){
      const cos=Math.cos(theta),sin=Math.sin(theta);
      const start=await at((r+2.4)*cos,y,(r+2.4)*sin);
      const goal=point((r-1.6)*cos,y,(r-1.6)*sin);
      const hit=s.world.moveCapsule(start,[goal[0]-start[0],0,goal[2]-start[2]],.22,.52);
      walls.push({r,y,theta,offset:+(Math.hypot(hit.position[0]-m.center[0],hit.position[2]-m.center[1])-r).toFixed(3)});
    }
  }
  const wallPoint=await at(61.2*Math.cos(.16),30,61.2*Math.sin(.16)),wallCentre=point(0,30,0);
  s.yaw=Math.atan2(wallPoint[0]-wallCentre[0],wallPoint[2]-wallCentre[2]);
  s.keys.add('KeyW');
  for(let i=0;i<150;i++)s.movement(1/60,a.ctx.U.uTime.value+i/60);
  s.keys.clear();
  const walkIntoWall=Math.hypot(s.position[0]-wallCentre[0],s.position[2]-wallCentre[2])-58;
  const theta=.48,cos=Math.cos(theta),sin=Math.sin(theta);
  const start=await at(45*cos,40.01,45*sin),center=point(0,40,0);
  const startTime=a.ctx.U.uTime.value;
  let t=startTime,jumped=false,swam=false,backOnLand=false;
  const radius=()=>Math.hypot(s.position[0]-center[0],s.position[2]-center[2]);
  const tick=()=>{t+=1/60;a.ctx.U.uTime.value=t;s.movement(1/60,t);g.fx.update(1/60,s);};
  for(let i=0;i<12;i++)tick();
  const rim=[radius(),s.position[1]],initialY=s.position[1],water=a.ctx.waterWaves;
  const contacts=()=>water.events.filter(e=>e.z>=t-10&&Math.hypot(e.x-center[0],e.y-center[2])<44&&e.w>.08);
  s.yaw=Math.atan2(start[0]-center[0],start[2]-center[2]);s.keys.add('KeyW');s.jump();
  const samples=[];
  for(let i=0;i<200;i++){
    tick();jumped ||= s.position[1]>initialY+.5;
    if(i%20===0)samples.push([radius(),s.position[1],s.world.fluid(s.position[0],s.position[2]),s.swimming]);
    if(s.swimming&&radius()<40){swam=true;break;}
  }
  const ripples=contacts().length;
  if(swam){
    eye=point(43.6*cos+2.2*sin,41.8,43.6*sin-2.2*cos);
    look=[s.position[0],s.position[1]+.16,s.position[2]];
    // Transfer the contact ages from the movement clock to the draw clock.
    for(const e of contacts())e.z-=t-startTime;
    for(let j=0;j<3;j++)a.step(.016);
    window.poolPhoto=a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
  }
  s.yaw+=Math.PI;
  for(let i=0;i<360;i++){
    if(radius()>41&&radius()<44.1&&s.grounded)s.jump();
    tick();
    if(radius()>44.8&&s.grounded&&!s.swimming){backOnLand=true;break;}
  }
  s.keys.clear();return {walls,walkIntoWall,rim,samples,jumped,swam,ripples,backOnLand,end:[radius(),s.position[1]]};
}
