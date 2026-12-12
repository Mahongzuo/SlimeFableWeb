/* Author a walkable workshop route by following ordinary movement and sampling the actual footprint. */
(outside)=>{
 const s=window.__slime,a=window.__game.atlas,g=window.__game,field=outside?g.people.workshops:a.local.workshops;
 const area=field.area,spawn=[...s.position],reference=field.entries.find(q=>q.site===2&&q.slot===0).pos;
 const aim=Math.atan2(reference[0]-spawn[0],reference[2]-spawn[2])+(window.traceTurn||0);
 const goal=[spawn[0]+450*Math.sin(aim),spawn[1],spawn[2]+450*Math.cos(aim)];
 const samples=[spawn],sites=[],seen=new Map(),positions=[],reserve=outside?g.people.visits.filter(v=>v.island===area).map(v=>g.people.position(v)):[...a.local.residents.entries,...a.local.goods.entries,...(a.local.plot?[a.local.plot]:[])].map(q=>[q.x,q.y,q.z]);
 const occupied=(x,z)=>reserve.some(q=>Math.hypot(q[0]-x,q[2]-z)<7);
 const cell=(x,z)=>Math.round(x/4)+','+Math.round(z/4);
 let bearing=Math.atan2(goal[0]-spawn[0],goal[2]-spawn[2]),traveled=0,previous=[...spawn],target=[...spawn],stall=0,previousY=s.position[1];
 let elapsed=0;
 for(let frame=0;frame<24*180&&sites.length<4;frame++){
   const [x,y,z]=s.position;
   if(outside){if(frame%12===0)g.oceanAdventure.syncSea(x,z);}else{if(Math.hypot(a.center[0]-x,a.center[2]-z)>13)a.stream(s.position);a.local.contacts();}
   if(frame%8===0||Math.hypot(x-target[0],z-target[2])<.4){
     const made=Math.hypot(x-previous[0],z-previous[2]);stall=made<.19?stall+1:0;previous=[x,y,z];
     let score=-Infinity,dir=bearing,far=0;
     for(let i=0;i<20;i++){
       const ang=bearing+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/10,dx=Math.sin(ang),dz=Math.cos(ang);
       let px=x,py=y,pz=z,hops=0,fresh=0;
       for(let j=1;j<=10;j++){
         const nx=x+dx*j*.65,nz=z+dz*j*.65,ny=s.world.support(nx,nz,py+.5,true);
         if(ny===null||Math.abs(ny-py)>.42||(s.world.fluid(nx,nz)??-Infinity)>ny-.10)break;
         const q=s.world.moveCapsule([px,py+.08,pz],[nx-px,Math.max(0,ny-py),nz-pz],.39,1.1).position;
         if(Math.hypot(q[0]-nx,q[2]-nz)>.11)break;
         hops++;px=nx;py=ny;pz=nz;fresh+=1/(1+(seen.get(cell(nx,nz))??0));
       }
       if(!hops)continue;
       const intent=Math.atan2(goal[0]-x,goal[2]-z);
       const v=hops*.34+fresh*.42+Math.cos(ang-intent)*.95+Math.cos(ang-bearing)*1.05-(stall>1&&i<3?3:0);
       if(v>score){score=v;dir=ang;far=Math.min(3,hops*.65);}
     }
     if(far===0||stall>18)break;
     bearing=dir;target=[x+far*Math.sin(dir),y,z+far*Math.cos(dir)];
   }
   s.yaw=Math.atan2(x-target[0],z-target[2]);s.keys.add('KeyW');s.update((outside?performance.now()/1000:a.time)+frame/24,1/24);elapsed=(frame+1)/24;
   traveled+=Math.hypot(s.position[0]-x,s.position[2]-z);
   if(Math.hypot(x-samples.at(-1)[0],z-samples.at(-1)[2])>2.2){
     samples.push([x,y,z]);seen.set(cell(x,z),1+(seen.get(cell(x,z))??0));
   }
   if(traveled<[8,76,154,231][sites.length]||Math.abs(previousY-y)>.15||!s.grounded||s.swimming){previousY=y;continue;}
   if(sites.some(v=>Math.hypot(v.pos[0]-x,v.pos[2]-z)<(sites.length===1?38:42)))continue;
   if(occupied(x,z))continue;
   if(!outside){const t=a.terrain;const near=[...t.r.boxes,...t.activity,...t.extra,...t.orchard].some(b=>b.max[1]>y+.38&&b.min[1]<y+2.3&&x>b.min[0]-3.8&&x<b.max[0]+3.8&&z>b.min[2]-3.8&&z<b.max[2]+3.8);
      if(near||t.trees(x,z,3).length||a.local.patches.some(p=>Math.hypot(x-p.position[0],z-p.position[2])<p.radius+4))continue;}
   const probes=[[0,-1.05],[3.4,1.1],[-3.4,1.1],[1.4,-1.2],[-1.4,.8]];
   if(probes.some(([dx,dz])=>{const h=s.world.support(x+dx,z+dz,y+.62,true);
     return h===null||Math.abs(h-y)>.42||(s.world.fluid(x+dx,z+dz)??-Infinity)>h-.1||(!outside&&Math.abs(a.terrain.top(x+dx,z+dz,a.terrain.height(x+dx,z+dz),850)-h)>.45);}))continue;
   sites.push({pos:[x,y,z],sample:samples.length-1,seconds:elapsed});
 }
 s.keys.delete('KeyW');return {area,sites,samples,elapsed,traveled};
}
