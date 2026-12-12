/* Installed only in the isolated QA page. Follow walkable ground with the game's normal WASD movement. */
([id,outer])=>{
 const s=window.__slime,a=window.__game.atlas,e=window.field.entries.find(q=>q.p.key===id);
 const start=[...s.position],dt=1/24;
 const metric=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
 const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 const reroute=(dest=e.pos)=>{
   const p=[...s.position],dist=metric(p,dest),step=1.15,best=new Map(),grid=[{p,g:0,score:dist,ix:0,iz:0,prev:null}];
   let nearest=grid[0],found=null;
   for(let checks=0;grid.length&&checks<1200;checks++){
     grid.sort((a,b)=>b.score-a.score);const node=grid.pop();
     const d=metric(node.p,dest);if(d<metric(nearest.p,dest))nearest=node;
     if(d<2||Math.hypot(node.ix,node.iz)*step>24&&d<dist-4){found=node;break;}
     for(const [dx,dz] of dirs){
       const ix=node.ix+dx,iz=node.iz+dz,key=ix+'/'+iz,g=node.g+Math.hypot(dx,dz)*step;
       if(Math.abs(ix)>17||Math.abs(iz)>17||(best.get(key)??Infinity)<=g)continue;
       const x=p[0]+ix*step,z=p[2]+iz*step,y=s.world.support(x,z,node.p[1]+.55,true);
       if(y===null||Math.abs(y-node.p[1])>.62||(s.world.fluid(x,z)??-Infinity)>y+.1)continue;
       const movement=s.world.moveCapsule([node.p[0],node.p[1]+.10,node.p[2]],[x-node.p[0],Math.max(0,y-node.p[1]),z-node.p[2]],.34,1.05).position;
       if(Math.hypot(movement[0]-x,movement[2]-z)>.19)continue;
       best.set(key,g);const q=[x,y,z];grid.push({p:q,g,score:g+metric(q,dest)*1.17,ix,iz,prev:node});
     }
   }
   let n=found??nearest,result=[];while(n.prev){result.push(n.p);n=n.prev;}return result.reverse();
 };
 field.update(s.position,outer?performance.now()/1000:a.time);
 let guide=field.trail?.(id)??[],guideIndex=0;
 let route=[],ticks=0,first=null,visible=null,gap=0,worst=0,travel=0,replans=0,nearest=Infinity,last=[...s.position],stuck=0;
 for(;ticks<24*180;ticks++){
   const [x,y,z]=s.position,d=Math.hypot(x-e.x,z-e.z);nearest=Math.min(nearest,d);
   if(d<1.05&&Math.abs(y-e.y)<2.4||d<3.3&&field.update(s.position,ticks*dt)?.id===e.p.key)break;
   if(!outer&&Math.hypot(a.center[0]-x,a.center[2]-z)>13)a.stream(s.position);
   if(outer&&ticks%16===0)window.__game.oceanAdventure.syncSea(x,z);
   if(ticks%12===0){if(metric(s.position,last)<.29)stuck++;else stuck=0;last=[...s.position];}
   while(route.length&&metric(s.position,route[0])<.65)route.shift();
   while(guideIndex<guide.length&&Math.hypot(x-guide[guideIndex][0],z-guide[guideIndex][1])<.47)guideIndex++;
   if(stuck>=2&&guideIndex<guide.length){
     const n=Math.min(guide.length-1,guideIndex+2),p=guide[n];route=reroute([p[0],y,p[1]]);
     if(route.length)guideIndex=n+1;else guideIndex++;stuck=0;replans++;
   }
   if(guideIndex>=guide.length&&!route.length){route=reroute();replans++;}
   if(replans>85)break;
   const wp=guide[guideIndex],target=route[0]??(wp?[wp[0],y,wp[1]]:e.pos);
   if(!wp&&!route.length&&d>3.3)break;
   s.yaw=Math.atan2(x-target[0],z-target[2]);s.keys.add('KeyW');
   if(!outer)a.local.contacts();s.update((outer?performance.now()/1000:a.time)+ticks*dt,dt);
   travel+=Math.hypot(s.position[0]-x,s.position[2]-z);
   const nearby=Math.min(...field.entries.map(q=>Math.hypot(x-q.x,z-q.z)));
   if(nearby<30&&first===null)first=ticks*dt;
   if(visible===null&&ticks%4===0){const cam=s.ctx.camera;cam.updateMatrixWorld();const eye=cam.position.toArray();
     for(const q of field.entries){if(Math.hypot(x-q.x,z-q.z)>90)continue;const target=[q.x,q.y+(q.slot<0?1.5:1.2),q.z];
       const screen=cam.position.clone().fromArray(target).project(cam);
       if(Math.abs(screen.x)<.98&&Math.abs(screen.y)<.94&&screen.z<1&&screen.z>-1&&!s.world.cast(eye,target,.02)){visible=ticks*dt;break;}
     }}
   if(nearby<5)gap=0;else gap+=dt;worst=Math.max(worst,gap);
 }
 s.keys.delete('KeyW');return {seconds:ticks*dt,travel,visibleSeconds:visible,firstNear30:first,longestWithout5:worst,reached:field.update(s.position,ticks*dt)?.id===e.p.key||metric(s.position,e.pos)<1.1,start,end:[...s.position],nearest,replans};
}
