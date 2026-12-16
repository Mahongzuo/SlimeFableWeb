// Run inside a disposable production game. Preserve extremal skinned vertices
// for each bone, then look for a plane between each pair every combat tick.
({hulls,until=510,begin=true,hz=30,press=false})=>{
 const arena=w.arena, hero=arena.slime, combat=arena.forms.combat, units=w.pack.units;
 if(begin){
   if(w.phase==='watch')w.act();
   if(!w.fighting)throw Error('Challenge not ready');
   const probes=units.map(u=>{
     const meshes=[],v=u.actor.root.position.clone();
     u.actor.root.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m)});
     if(!meshes.length||meshes.length!==hulls[u.id].length)throw Error('GLB missing '+u.id);
     const parts=meshes.map((mesh,i)=>{
       const [count,indices]=hulls[u.id][i];
       if(count!==mesh.geometry.attributes.position.count)throw Error('GLB changed '+u.id);
       return {mesh,indices};
     });
     const vertices=new Float32Array(parts.reduce((s,o)=>s+o.indices.length*3,0));
     const stats={id:u.id,casts:[],turn:0,flips:0,vertical:0,rapid:0,bob:0,walk:0,reach:0,closest:100,changes:0};
     let last=null,reverse=0,lastMotion=-10,prior='';
     function step(i){
       const root=u.actor.root;
       root.parent.updateWorldMatrix(true,false);
       root.updateMatrixWorld(true);
       const inv=root.parent.matrixWorld.clone().invert();
       let j=0,max=0;
       for(const {mesh,indices} of parts){
         const mat=mesh.matrixWorld.clone().premultiply(inv);
         for(const index of indices){
           mesh.getVertexPosition(index,v).applyMatrix4(mat);
           const x=v.x-u.p[0],z=v.z-u.p[2];
           vertices[j++]=x; vertices[j++]=v.y; vertices[j++]=z;
           max=Math.max(max,x*x+z*z);
         }
       }
       if(!Number.isFinite(max))throw Error('Invalid pose');
       if(Math.sqrt(max)>stats.reach){stats.reach=Math.sqrt(max);stats.widest=[i,u.actor.name]}
       if(u.spell&&u.spell.time===0)stats.casts.push(u.spell.k);
       const [x,y,z]=u.p,dx=last?x-last.x:0,dz=last?z-last.z:0;
       const travel=Math.hypot(dx,dz);
       stats.walk+=travel;
       stats.closest=Math.min(stats.closest,Math.hypot(x-hero.position[0],z-hero.position[2]));
       if(last&&(press||i!==69)){
         stats.turn=Math.max(stats.turn,Math.abs(u.yaw-last.yaw));
         stats.bob=Math.max(stats.bob,Math.abs(root.position.y-last.y));
         const rise=root.position.y-last.y;
         if(rise*last.rise<-.003&&last.verticalFlip)stats.vertical++;
         last.verticalFlip=rise*last.rise<-.003;
         last.rise=rise;
         if(travel>.006&&last.travel>.006&&(dx*last.dx+dz*last.dz)<-.68*travel*last.travel){
           if(++reverse>=2){stats.flips++;stats.flipAt??=[i,u.actor.name]}
         }else reverse=0;
         if(last.motion!==u.actor.name){
           if(i-lastMotion<3&&prior===u.actor.name){stats.rapid++;stats.rapidAt??=[i,prior,last.motion]}
           prior=last.motion;lastMotion=i;stats.changes++;
         }
       }
       last={rise:last?.rise??0,verticalFlip:last?.verticalFlip??false,x,y:root.position.y,z,dx,dz,travel,yaw:u.yaw,motion:u.actor.name};
     }
     function extent(x,y,z){
       let max=-Infinity;
       for(let i=0;i<vertices.length;i+=3)max=Math.max(max,vertices[i]*x+vertices[i+1]*y+vertices[i+2]*z);
       return max;
     }
     return {u,step,extent,stats,reset:()=>{last=null;reverse=0;prior=""}};
   });
   window.sample={probes,i:0,info:{place:w.place,ids:units.map(u=>u.id),stats:probes.map(p=>p.stats),min:100,space:100,unsafe:0,hits:0,loss:0}};
 }
 const {probes,info}=sample,start=[...hero.position],dt=1/hz;
 info.hz=hz;
 info.press=press;
 for(;sample.i<until;sample.i++){
   const i=sample.i;
   if(!w.fighting)throw Error('early exit '+w.phase+' '+i);
   const t=i*30/hz,angle=t*.034,range=t<40?2.15:t<140?.42:t<330?1.48:.65;
   const x=arena.center[0]+Math.sin(angle)*range,z=arena.center[2]+Math.cos(angle)*range;
   const at=frame=>i===Math.round(frame*hz/30);
   if(press&&(at(0)||at(72)||at(144)||at(216))){
     // Stress fixture only: line both scouts up at the edge of the boss's
     // clearance disc. Sweep the forward and lateral axes on separate casts.
     const [main]=units,side=at(72)||at(216);
     const face=Math.atan2(x-arena.center[0],z-arena.center[2]);
     for(const [j,u] of units.entries()){
       u.clearSpell();
       const d=j===0?0:main.radius+u.radius+.003;
       const theta=face+(side?Math.PI/2:0)+(j===2?Math.PI:0);
       const px=arena.center[0]+Math.sin(theta)*d,pz=arena.center[2]+Math.cos(theta)*d;
       u.t.position=[px,hero.world.support(px,pz,arena.center[1]+1.2,true)??arena.center[1],pz];
       u.floorY=undefined;u.stride=undefined;
       u.yaw=j===0?face:theta+Math.PI;u.face=u.yaw;
       u.cast(j===0?(at(0)?2:at(72)?4:at(144)?6:1):4,[x,arena.center[1],z]);
       const probe=probes[j];
       probe.reset();
     }
   }
   const y=hero.world.support(x,z,arena.center[1]+1.2,true);
   if(y!=null&&Math.abs(y-arena.center[1])<1.3)hero.position.splice(0,3,x,y,z);
   if(at(220))units[0].t.health=Math.ceil(units[0].t.maxHealth*.6);
   if(at(315))units[0].t.health=Math.ceil(units[0].t.maxHealth*.35);
   if(at(13*Math.floor((t+.51)/13)+7)){
     const target=units[Math.floor(t/13)%3].t;
     hero.combat.applyHitToTarget(target,3,1,hero.elapsed,()=>{});
     info.hits++;
   }
   if(at(173)||at(346))for(const u of units.slice(1))u.t.onPressure?.(8,[Math.sin(angle),0,Math.cos(angle)],true);
   const hp=combat.hp;
   w.battle(dt);
   info.loss+=Math.max(0,hp-combat.hp);
   for(const p of probes)p.step(i);
   for(let a=0;a<2;a++)for(let b=a+1;b<3;b++){
     const A=probes[a],B=probes[b],dx=B.u.p[0]-A.u.p[0],dz=B.u.p[2]-A.u.p[2],d=Math.hypot(dx,dz);
     const separation=(x,y,z)=>dx*x+dz*z-A.extent(x,y,z)-B.extent(-x,-y,-z);
     info.space=Math.min(info.space,d-A.u.radius-B.u.radius);
     let gap=separation(dx/(d||1),0,dz/(d||1));
     if(gap<.025){
       const theta=Math.atan2(dz,dx);
       for(const angle of [0,.15,-.15,.3,-.3,.56,-.56,.84,-.84,1.16,-1.16])for(const slope of [0,.25,-.25,.6,-.6,1.1,-1.1,Math.PI/2,-Math.PI/2]){
         const scale=Math.cos(slope);
         gap=Math.max(gap,separation(Math.cos(theta+angle)*scale,Math.sin(slope),Math.sin(theta+angle)*scale));
       }
     }
     if(gap<info.min){info.min=gap;info.nearest=[i,A.u.id,B.u.id,A.u.actor.name,B.u.actor.name]}
     if(gap<=0)info.unsafe++;
   }
 }
 hero.position.splice(0,3,...start);
 info.frames=sample.i;
 return info;
}