/* Build a connected ground trail through streamed collision tiles, including small steps. */
async ()=>{
 const a=__game.atlas,t=a.terrain,spawn=[...__slime.position],scene=a.local,area=scene.workshops.area;
 const {createWorld}=await import('/_qa_workshop_physics.js');
 const tiles=new Map(),tile=(x,z)=>{const ix=Math.floor(x/30),iz=Math.floor(z/30),key=ix+'/'+iz;
   if(!tiles.has(key))tiles.set(key,createWorld(t.window([ix*30+15,0,iz*30+15])));return tiles.get(key);};
 const start={x:spawn[0],y:spawn[1],z:spawn[2],ix:0,iz:0,cost:0,prev:null};
 const queue=[start],seen=new Set(['0/0']),step=2.35,dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 const reserve=[...scene.goods.entries,...scene.residents.entries,...(scene.plot?[scene.plot]:[])];
 const safe=q=>{
   if(reserve.some(v=>Math.hypot(v.x-q.x,v.z-q.z)<8)||scene.patches.some(v=>Math.hypot(v.position[0]-q.x,v.position[2]-q.z)<v.radius+3)||t.trees(q.x,q.z,3).length)return false;
   for(const [dx,dz] of [[0,0],[0,-1.2],[3.4,1.1],[-3.4,1.1]]){
     const x=q.x+dx,z=q.z+dz,h=tile(x,z).support(x,z,q.y+.65,true);
     if(h===null||Math.abs(h-q.y)>.47||(t.water(x,z)??-999)>h-.15||Math.abs(t.top(x,z,t.height(x,z),850)-h)>.5)return false;
   }
   return true;
 };
 let far=start,index=0;
 while(index<queue.length&&index<28000){
   const node=queue[index++];
   if(node.cost>far.cost&&safe(node))far=node;
   if(node.cost>248&&Math.hypot(node.x-spawn[0],node.z-spawn[2])>130&&safe(node)){far=node;break;}
   for(const [dx,dz] of dirs){const ix=node.ix+dx,iz=node.iz+dz,key=ix+'/'+iz;if(seen.has(key))continue;
     const x=start.x+ix*step,z=start.z+iz*step;if(x<26||Math.abs(z)>x*.411||Math.abs(x-start.x)>270||Math.abs(z-start.z)>270)continue;
     const world=tile(x,z);let y=node.y,px=node.x,pz=node.z,ok=true;
     for(let j=1;j<=4;j++){const u=node.x+(x-node.x)*j/4,v=node.z+(z-node.z)*j/4,h=world.support(u,v,y+.47,true);
       if(h===null||Math.abs(h-y)>.44||(world.fluid(u,v)??-999)>h+.03){ok=false;break;}
       const q=world.moveCapsule([px,y+.055,pz],[u-px,Math.max(0,h-y),v-pz],.34,1.0).position;
       if(Math.hypot(q[0]-u,q[2]-v)>.12){ok=false;break;}y=h;px=u;pz=v;
     }
     if(ok){seen.add(key);queue.push({ix,iz,x,y,z,cost:node.cost+step*Math.hypot(dx,dz),prev:node});}
   }
 }
 const path=[];for(let p=far;p;p=p.prev)path.push(p);path.reverse();
 const samples=path.map(p=>[p.x,p.y,p.z]),sites=[];
 for(const [i,n] of [Math.min(9,far.cost*.12),far.cost*.36,far.cost*.68,far.cost*.98].entries()){
   const candidates=path.map((p,index)=>({p,index})).sort((a,b)=>Math.abs(a.p.cost-n)-Math.abs(b.p.cost-n));
   const q=candidates.find(({p})=>sites.every(s=>Math.hypot(s.pos[0]-p.x,s.pos[2]-p.z)>Math.min(25,far.cost*.13))&&safe(p));
   if(q)sites.push({pos:samples[q.index],sample:q.index,seconds:q.p.cost/3.3});
 }
 sites.sort((a,b)=>a.sample-b.sample);
 return {area,samples,sites,elapsed:far.cost/3.3,traveled:far.cost,method:'collision graph',nodes:index};
}
