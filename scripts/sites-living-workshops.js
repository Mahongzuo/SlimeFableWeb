/* Certify footprints against the loaded island, leaving room around every historical visitor slot. */
async area=>{
 const g=__game,s=__slime,field=g.people.workshops;
 const rows=field.entries.map(e=>({site:e.site,slot:e.slot,pos:[...e.pos]}));
 const seeds=window.workshopOuterSeeds;
 const used=rows.filter(e=>e.site===0&&e.slot>0).map(e=>e.pos),grounds={};
 async function terrain(p){
   g.oceanAdventure.syncSea(p[0],p[2]);s.teleport([p[0],p[1]+.4,p[2]]);
   for(let i=0;i<3;i++)await new Promise(ok=>requestAnimationFrame(ok));
 }
 const foot=(x,z,y)=>s.world.support(x,z,y+1.4,true);
 const occupied=(x,z)=>used.some(q=>Math.hypot(q[0]-x,q[2]-z)<5.1)||seeds.original.some(q=>Math.hypot(q[0]-x,q[2]-z)<3);
 for(let i=0;i<8;i++){
   const aim=i>=5?seeds.new[i-5]:rows.find(e=>e.site===i&&e.slot===0).pos;
   const alternatives=seeds.original.filter(p=>p[1]>7).sort((a,b)=>Math.hypot(a[0]-aim[0],a[2]-aim[2])-Math.hypot(b[0]-aim[0],b[2]-aim[2]));
   let found;
   for(const expected of [aim,...alternatives.slice(0,12)]){
   await terrain(expected);
   for(let j=0;j<550;j++){
     const r=j?2+Math.sqrt(j)*1.17:0,angle=j*2.39996+i,x=expected[0]+r*Math.cos(angle),z=expected[2]+r*Math.sin(angle),y=foot(x,z,expected[1]);
     if(y===null||Math.abs(y-expected[1])>4||occupied(x,z))continue;
     const poses={};let ok=true;
     for(const [slot,dx,dz] of [[-1,0,-1.15],[0,0,0],[1,3.6,1.2],[2,-3.6,1.2]]){
       const u=x+dx,v=z+dz,h=foot(u,v,y);
       if(h===null||Math.abs(h-y)>.42||(s.world.fluid(u,v)??-999)>h-.10||occupied(u,v)){ok=false;break;}
       const q=s.world.moveCapsule([x,y+.08,z],[dx,0,dz],.32,1.0).position;
       if(Math.hypot(q[0]-u,q[2]-v)>.35){ok=false;break;}poses[slot]=[u,h,v].map(n=>+n.toFixed(3));
     }
     if(ok){found=poses;break;}
   }
   if(found)break;}
   if(!found)throw Error('No clear footprint '+area+'/'+i);
   grounds[i]=found;used.push(...Object.values(found));
 }
 for(const slot of [1,2]){
   // These separate viewing points passed the complete in-game story interaction.
   grounds[0][slot]=rows.find(e=>e.site===0&&e.slot===slot).pos.map(n=>+n.toFixed(3));
 }
 return grounds;
}
