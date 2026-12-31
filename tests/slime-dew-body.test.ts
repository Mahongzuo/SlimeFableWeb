import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import {SlimeSolver} from '../src/slime/solver';
import {SurfaceBuilder} from '../src/slime/surface';
import {MobileBody} from '../src/slime/mobile-body';
import {idlePose,type FrameInput,type MeshFrame,type Quality} from '../src/slime/types';
import {createWorld,flatWorld} from '../src/slime/world';
import {extractContacts} from '../src/slime/contact';
import {SoftMechanics} from '../src/slime/soft-mechanics';

const dt=1/60;
// Pass DEW_METRICS=1 to emit the samples behind the acceptance report.
const metrics=!!process.env.DEW_METRICS;
const evidence:Record<string,unknown>={stepSeconds:dt};
after(()=>{
 if(metrics)console.log('DEW_DATA '+JSON.stringify(evidence,(_,v)=>typeof v==='number'?+v.toFixed(7):v));
});

function topology(f:MeshFrame){
 const result=f.clusterIds.map(id=>({id,triangles:0,boundaryEdges:0,nonManifoldEdges:0,components:0}));
 const vertices=new Map<string,number>(),edges=new Map<number,number>(),parents:number[]=[];
 const root=(i:number)=>{while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i]}return i};
 const vertex=(i:number)=>{
   const j=i*3,p=f.positions;
   const key=[f.slots[i],Math.round(p[j]*1e6),Math.round(p[j+1]*1e6),Math.round(p[j+2]*1e6)].join(',');
   if(!vertices.has(key)){vertices.set(key,parents.length);parents.push(parents.length)}
   return vertices.get(key)!;
 };
 const regions=result.map(()=>new Set<number>()),slots:number[]=[];
 for(let i=0;i<f.count;i+=3){
   const ids=[vertex(i),vertex(i+1),vertex(i+2)];
   const slot=f.slots[i];result[slot].triangles++;
   for(let j=0;j<3;j++){
     const a=ids[j],b=ids[(j+1)%3];slots[a]=slot;
     if(a===b)continue;
     parents[root(a)]=root(b);
     const key=Math.min(a,b)*10000+Math.max(a,b);
     edges.set(key,(edges.get(key)??0)+1);
   }
 }
 for(const [edge,n] of edges){
   const r=result[slots[Math.floor(edge/10000)]];
   if(n<2)r.boundaryEdges++;else if(n>2)r.nonManifoldEdges++;
 }
 for(let j=0;j<parents.length;j++)regions[slots[j]].add(root(j));
 for(let j=0;j<result.length;j++)result[j].components=regions[j].size;
 return {vertices:f.count,overflow:f.overflow,slots:result};
}
function meshComparison(s:SlimeSolver,quality:Quality){
 const actual=s.dewFrame;
 const runs=[new SurfaceBuilder(),new SurfaceBuilder()];
 const costs:number[][]=[[],[]],builds=[0,0],calls=[0,0],vertices=[0,0];
 const support=s.world.support;
 let index=0;
 // Alternate on one frozen particle snapshot with separate adaptive grid caches.
 // Measure the mesh only. No rendering, worker queues or wall-clock FPS here.
 try{
   s.world.support=(...args)=>{calls[index]++;return support(...args)};
   for(let n=0;n<44;n++){
     for(let pass=0;pass<2;pass++){
       index=(n+pass)%2;s.dewFrame=index?actual:undefined;
       const f=runs[index].build(s,quality);
       assert.ok(!f.overflow);
       if(n>=4){costs[index].push(f.meshMs);vertices[index]=f.count}
       builds[index]++;
     }
   }
 }finally{s.dewFrame=actual;s.world.support=support}
 return costs.map((times,index)=>{
   times.sort((a,b)=>a-b);
   return {skin:index?'dew':'classic',quality,frames:times.length,vertices:vertices[index],
     supportQueriesPerBuild:calls[index]/builds[index],medianMs:(times[19]+times[20])/2,p95Ms:times[37]};
 });
}
function input(quality:Quality='high'):FrameInput{
 return {anchor:[0,0,0],velocity:[0,0,0],forward:[0,0,-1],spread:0,grounded:true,recalling:false,
   impact:0,pose:idlePose(),dt,quality,commands:[],generation:0,shapeBlend:1,dew:true};
}

function box(f:MeshFrame,slot=0){
 const a=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(let i=0;i<f.count;i++)if(f.slots[i]===slot){
   for(let k=0;k<3;k++){
     const v=f.positions[i*3+k];a[k]=Math.min(a[k],v);a[k+3]=Math.max(a[k+3],v);
   }
 }
 return a;
}
function checkMesh(f:MeshFrame){
 assert.ok(f.count>0&&!f.overflow);
 assert.ok(f.normals.subarray(0,f.count*3).every(Number.isFinite));
 assert.equal(f.dewBounds?.length,f.clusterIds.length);
 for(let s=0;s<f.clusterIds.length;s++){
   const actual=box(f,s);assert.ok(actual.every(Number.isFinite));assert.deepEqual(f.dewBounds![s],actual);
 }
}
function section(f:MeshFrame,y:number){
 const p=f.positions;
 let left=Infinity,right=-Infinity;
 for(let k=0;k<f.count*3;k+=9){
   for(let a=0;a<3;a++){
     const i=k+a*3,j=k+((a+1)%3)*3;
     if((p[i+1]-y)*(p[j+1]-y)>0||p[i+1]===p[j+1])continue;
     const x=p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1]);
     left=Math.min(left,x);right=Math.max(right,x);
   }
 }
 return right-left;
}
test('Dew: a paused arena preview uses the settled silhouette before its first PBF step',()=>{
 const s=new SlimeSolver([0,0,15.32]),b=new SurfaceBuilder(),i=input();
 i.anchor=[0,0,15.32];i.dt=0;s.dewFrame=i;
 const preview=b.build(s,'high');checkMesh(preview);
 const [x,lo,z,X,H,Z]=box(preview);
 assert.ok(Math.abs(lo+.004)<.0001,'the arena sole must follow the floor, not the voxel grid');
 assert.ok(Math.abs(H/(X-x)-.74)<.03&&Math.abs(H/(Z-z)-.74)<.03);
 assert.deepEqual(preview.dewFloor,[0]);
 const rows=[44,94,134].map(px=>section(preview,H*(1-px/180))*243/(X-x));
 for(const [j,v] of [176,229,243].entries())assert.ok(Math.abs(v-rows[j])<6,rows.join(','));
 evidence.preview={bounds:box(preview),widthAt243:rows,ratio:H/(X-x),mesh:topology(preview)};
});

test('Dew: rounded shoulder, sole narrower than the lower body, original physics and sheet',()=>{
 const s=new SlimeSolver(),b=new SurfaceBuilder(),i=input(),mobile=new MobileBody();
 for(let j=0;j<90;j++){s.step(dt,i);mobile.frame(i)}
 const modes=[b.build(s,'high'),b.build(s,'balanced'),mobile.frame(i)];
 const rests:unknown[]=[];
 for(const m of modes){
   checkMesh(m);
   const [x,lo,z,X,H,Z]=box(m),w=X-x;
   assert.ok(lo>=-.0041&&lo<.001);
   assert.ok(Math.abs(H/w-.74)<.03&&Math.abs(H/(Z-z)-.74)<.03);
   const rows=[44,94,134].map(px=>section(m,H*(1-px/180))*243/w);
   for(const [j,v] of [176,229,243].entries())assert.ok(Math.abs(v-rows[j])<6,rows.join(','));
   assert.ok(section(m,H*.03)<section(m,H*.23)*.97);
   assert.equal(extractContacts(m,0,true).length,1);
   assert.deepEqual(m.dewFloor,[0]);
   if(metrics)rests.push({bounds:box(m),widthAt243:rows,ratio:H/w,mesh:topology(m)});
 }
 if(metrics)evidence.rest={routes:['high','balanced','mobile'],rest:rests,meshCosts:meshComparison(s,'high')};
 s.dewFrame=undefined;
 const classic=b.build(s,'high');
 assert.equal(classic.dewBounds,undefined);
 assert.deepEqual(modes[0].radii,classic.radii);
 assert.deepEqual(modes[0].centers,classic.centers);
 for(const spread of [.05,.20,.6,1]){
   i.spread=spread;i.dewLanding={age:.1,speed:7.5};
   for(let j=0;j<15;j++)s.step(dt,i);
   const f=new SurfaceBuilder().build(s,'high');checkMesh(f);
   if(spread>=.2){
     s.dewFrame=undefined;
     const old=new SurfaceBuilder().build(s,'high');
     assert.equal(f.count,old.count);
     assert.ok(f.positions.subarray(0,f.count*3).every((v,k)=>v===old.positions[k]));
   }
 }
});

test('Dew: five uncharged full-height jumps land at 65% on both desktop qualities and mobile',()=>{
 const s=new SlimeSolver(),b=new SurfaceBuilder(),classic=new SurfaceBuilder(),mobile=new MobileBody(),i=input();
 const rawSoft=new SoftMechanics(),dewSoft=new SoftMechanics();
 const routes=['high','balanced','mobile','classic'] as const;
 const trace:number[][]=[];
 const transition:number[][]=[];
 let lastAir:number[][]=[];
 function sample(){
   s.step(dt,i);
   const frames=[b.build(s,'high'),b.build(s,'balanced'),mobile.frame(i)];
   s.dewFrame=undefined;
   const raw=classic.build(s,'high');frames.push(raw);
   assert.deepEqual(frames[0].radii,raw.radii);
   assert.deepEqual(frames[0].centers,raw.centers);
   rawSoft.step(dt,raw,0,i.grounded,i.impact);dewSoft.step(dt,frames[0],0,i.grounded,i.impact);
   assert.equal(rawSoft.damageReduction(),dewSoft.damageReduction());
   assert.equal(rawSoft.squishCharge,dewSoft.squishCharge);
   if(i.dewLanding?.age===0){rawSoft.onLand(i.dewLanding.speed);dewSoft.onLand(i.dewLanding.speed)}
   for(const f of frames)assert.ok(!f.overflow&&f.count>0);
   if(i.dewLanding&&i.dewLanding.age<.07){
     const [,bottom,,,top]=box(frames[0]);
     if(i.dewLanding.age===0){
       assert.ok(lastAir.length===3);
       transition.push(...lastAir);
       const d1=lastAir.at(-2)![3]-lastAir.at(-1)![3],d2=lastAir.at(-1)![3]-top;
       assert.ok(d2>=0&&d2<=d1*1.6,'continuous crown descent '+JSON.stringify({d1,d2}));
       const b1=lastAir.at(-2)![2]-lastAir.at(-1)![2],b2=lastAir.at(-1)![2]-bottom;
       assert.ok(b2>0&&b2<=b1*1.6,'continuous sole descent '+JSON.stringify({b1,b2}));
     }
     transition.push([lastAir[0][0],Math.round(i.dewLanding.age/dt),bottom,top]);
   }
   return frames.map(f=>box(f)[4]-i.anchor[1]);
 }
 for(let j=0;j<90;j++){s.step(dt,i);mobile.frame(i)}
 const rest=sample();
 const results:number[][]=[];
 for(let jump=1;jump<=5;jump++){
   const elastic=dewSoft.consumeElasticJump();assert.deepEqual(elastic,rawSoft.consumeElasticJump());
   assert.equal(elastic.multiplier,1);
   i.dewLanding=undefined;i.grounded=false;
   lastAir=[];
   let vy=6.6;
   i.impact=.08;i.jumpStretch=.30;
   for(let tick=0;tick<100&&!i.grounded;tick++){
     i.impact*=Math.exp(-dt*12);i.jumpStretch*=Math.exp(-dt*13);
     vy-=(vy<0?20.5:15.7)*dt;
     i.anchor[1]+=vy*dt;i.velocity[1]=vy;
     if(i.anchor[1]<=.04&&vy<0){
       i.grounded=true;i.anchor[1]=i.velocity[1]=0;i.impact=-vy*.038;
       i.dewLanding={age:0,speed:-vy};
     }else{
       s.step(dt,i);mobile.frame(i);
       if(vy<0&&i.anchor[1]<.6){
         const bb=box(b.build(s,'high'));
         lastAir.push([jump,0,bb[1],bb[4]]);if(lastAir.length>3)lastAir.shift();
         for(let j=0;j<lastAir.length;j++)lastAir[j][1]=j-lastAir.length;
       }
       rawSoft.step(dt,null,0,false,i.impact);dewSoft.step(dt,null,0,false,i.impact);
     }
   }
   assert.ok(i.grounded);
   const low=routes.map(()=>Infinity),peak=routes.map(()=>0);
   for(let f=0;f<=40;f++){
     if(f){i.impact*=Math.exp(-dt*12);i.dewLanding!.age=f*dt}
     const heights=sample();
     trace.push([jump,f*dt,...heights]);
     for(let k=0;k<routes.length;k++){
       low[k]=Math.min(low[k],heights[k]/rest[k]);
       if(f>=10)peak[k]=Math.max(peak[k],heights[k]/rest[k]);
     }
   }
   for(let k=0;k<3;k++){
     assert.ok(Math.abs(low[k]-.65)<.03,routes[k]+' min '+low[k]);
     assert.ok(peak[k]>1&&peak[k]<1.09,routes[k]+' rebound '+peak[k]);
   }
   results.push([...low,...peak]);
 }
 evidence.jumps={routes,rest,results,trace,columns:'jump, secondsSinceTouch, highMetres, balancedMetres, mobileMetres, classicMetres',
   transition,transitionColumns:'jump, frameRelativeToContact, bottomY, topY',
   resultOrder:'four minimum-to-rest ratios then four rebound-to-rest ratios, in routes order',unchargedLaunchSpeed:6.6,
   unchanged:['radii','centers','damageReduction','squishCharge','nextJumpMultiplier']};
});

test('Dew: landing age belongs to each shot; no second impact on pickup, return, wall or battle hit',()=>{
 const m=new MobileBody(),i=input();
 for(let j=0;j<125;j++){
   i.commands=j<45&&j%9===0?[{type:'launch',target:[j/9-2,0,-3]}]:[];
   m.frame(i);
 }
 const group=m.frame(i);checkMesh(group);
 assert.equal(group.shots.length,5);
 assert.equal(new Set(group.shots.map(s=>s.age-s.landedAtAge!)).size,5);
 assert.ok(group.shots.every(s=>s.supported&&s.landedAtAge!==undefined));
 if(metrics)evidence.mobileGroup={mesh:topology(group),landingTimes:group.shots.map(s=>s.age-s.landedAtAge!)};
 const first=group.shots[0];
 i.paw={id:first.id,center:[0,1,0],deliver:false};i.spread=1;
 const held=m.frame(i);assert.equal(held.dewFloor![1],null);
 assert.equal(held.shots[0].supported,false);
 assert.equal(held.shots[0].landedAtAge,first.landedAtAge);
 assert.deepEqual(held.dewBounds!.slice(2),group.dewBounds!.slice(2));
 i.recalling=true;
 assert.ok(m.frame(i).shots.every(s=>!s.supported));
 const wall=createWorld({boxes:[{min:[-2,0,-2],max:[2,4,-1.2],name:'wall'}],surfaces:flatWorld.definition.surfaces});
 for(const hitWall of [true,false]){
   const actor=new MobileBody(hitWall?wall:flatWorld),j=input();
   j.commands=[{type:'launch',target:[0,1,-4],cannon:{start:[0,1,0],muzzle:[0,1,-.4],velocity:[0,0,-8],gravity:9.8,flightTime:1,aimDistance:4}}];
   if(!hitWall)j.battleTargets=[{id:12,center:[0,1,-1.2],radius:.3}];
   actor.frame(j);j.commands=[];
   for(let k=0;k<28;k++)actor.frame(j);
   const shot=actor.frame(j).shots[0];
   assert.equal(shot.phase,'active');assert.equal(shot.supported,false);assert.equal(shot.landedAtAge,undefined);
 }
});

test('Dew: short drops compress less and a second jump, glide, cling, or water contact releases the landing shape',()=>{
 const s=new SlimeSolver(),b=new SurfaceBuilder(),i=input(),mobile=new MobileBody();
 const advance=(ticks:number)=>{
   for(let k=0;k<ticks;k++){s.step(dt,i);mobile.frame(i)}
   const f=b.build(s,i.quality,undefined,0,i.submerged);checkMesh(f);
   return f;
 };
 const reference=box(advance(45))[4];
 i.dewLanding={age:.105,speed:7.5};i.impact=.08;
 const full=box(advance(1))[4];
 i.dewLanding.speed=5.5;
 const short=box(advance(1))[4];
 i.dewLanding.speed=1;
 const light=box(advance(1))[4];
 assert.ok(full+.015<short&&short+.015<light&&light<reference*1.05);

 // Deliberately retain the last impact while moving into each action. A fresh
 // builder makes the comparison independent of previous overflow retries.
 const free=(ticks:number)=>{
   advance(ticks);
   const f=new SurfaceBuilder().build(s,'balanced',undefined,0,i.submerged);
   assert.deepEqual(f.dewFloor,[null]);assert.deepEqual(mobile.frame(i).dewFloor,[null]);
   s.dewFrame=undefined;
   const original=new SurfaceBuilder().build(s,'balanced',undefined,0,i.submerged);
   assert.equal(f.count,original.count);
   assert.ok(f.positions.subarray(0,f.count*3).every((v,k)=>v===original.positions[k]));
   return f;
 };
 i.dewLanding.speed=7.5;
 i.grounded=false;i.anchor=[0,.4,0];i.velocity=[0,6.6,0];i.jumpStretch=.3;free(1);
 i.grounded=true;i.anchor=[0,0,0];i.velocity=[0,0,0];i.jumpStretch=0;
 // A fresh impact starts from the upper body and reaches the same soft stop.
 i.dewLanding.age=0;const next=box(advance(1))[4];
 i.dewLanding.age=.105;assert.ok(box(advance(6))[4]<next*.74);
 i.grounded=false;i.anchor=[0,3,0];i.glideAmount=1;
 const canopy=box(free(15));assert.ok(canopy[3]-canopy[0]>.65);
 i.glideAmount=0;i.cling={point:[-.15,3,0],normal:[1,0,0]};free(6);
 i.cling=null;i.dewWater=true;i.grounded=true;i.waterNormal=[.02,1,0];
 const afloat=box(advance(6));
 assert.deepEqual(b.build(s,'high').dewFloor,[null]);assert.ok(afloat[4]>i.anchor[1]);
 i.waterNormal=null;i.submerged=true;i.grounded=false;free(4);
 evidence.motion={reference,full,short,light,nextJumpContact:next,canopy,afloat,unalteredGeometry:['rapidRejump','glide','cling','dive','spreadAtOrOver0.2']};
});

test('Dew: support follows a slope and the unsupported side of a narrow step can sag',()=>{
 const slope=createWorld({boxes:[],surfaces:[{min:[-2,-2],max:[2,2],height:-.32,slope:[.16,0]}]});
 const ledge=createWorld({boxes:[{min:[-2,-1,-2],max:[.07,0,2],name:'ledge'}],surfaces:[]});
 const terrain:unknown[]=[];evidence.terrain=terrain;
 for(const world of [slope,ledge]){
   const i=input(),s=new SlimeSolver([0,0,0],world),b=new SurfaceBuilder();
   for(let k=0;k<32;k++)s.step(dt,i);
   for(const quality of ['high','balanced'] as const){
     for(const age of [undefined,.11]){
       i.dewLanding=age===undefined?undefined:{age,speed:7.2};
       s.step(dt,i);
       const f=b.build(s,quality);checkMesh(f);
       assert.deepEqual(f.dewFloor,[0]);
       const contact=extractContacts(f,0,true,world);
       assert.equal(contact.length,1);
       let bottom=Infinity,sag=Infinity;
       for(let j=0;j<f.count*3;j+=3){
         const [x,y,z]=f.positions.subarray(j,j+3);
         const g=world.support(x,z,0);
         if(g===null){sag=Math.min(sag,y);continue}
         if(world===slope||x<.01)bottom=Math.min(bottom,y-g);
       }
       assert.ok(bottom>-.009&&bottom<.002,'supported bottom '+bottom);
       if(world===ledge)assert.ok(sag<-.04&&sag>-.45,'unsupported side '+sag);
       if(metrics)terrain.push({surface:world===slope?'slope':'ledge',quality,age:age??null,bottom,sag:world===ledge?sag:null,mesh:topology(f)});
     }
   }
   {
     const mobile=new MobileBody(world);
     for(const age of [undefined,.11]){
       i.dewLanding=age===undefined?undefined:{age,speed:7.2};
       const f=mobile.frame(i);checkMesh(f);
       let bottom=Infinity,sag=Infinity;
       for(let k=0;k<f.count*3;k+=3){
         const g=world.support(f.positions[k],f.positions[k+2],0);
         if(g===null)sag=Math.min(sag,f.positions[k+1]);else bottom=Math.min(bottom,f.positions[k+1]-g);
       }
       assert.ok(bottom>-.009&&bottom<.002,'mobile supported bottom '+bottom);
       if(world===ledge)assert.ok(sag<-.04&&sag>-.25,'mobile unsupported side '+sag);
       terrain.push({surface:world===slope?'slope':'ledge',quality:'mobile',age:age??null,bottom,sag:world===ledge?sag:null,mesh:topology(f)});
     }
   }
 }
});

test('Dew: five PBF droplets retain separate slots until the joining neck forms, then one face remains',()=>{
 const s=new SlimeSolver(),b=new SurfaceBuilder(),i=input();
 for(let k=0;k<5;k++)s.launch([k-2,0,-3],[0,0,-1]);
 for(let k=0;k<60;k++)s.step(dt,i);
 const group=b.build(s,'high');checkMesh(group);
 assert.equal(group.clusterIds.length,6);assert.ok(group.shots.every(shot=>shot.supported));
 if(metrics)evidence.group={mesh:topology(group),meshCosts:meshComparison(s,'high')};
 i.dewLanding={age:.11,speed:7};i.impact=.10;
 for(let k=0;k<3;k++)s.step(dt,i);
 const compressed=b.build(s,'high');checkMesh(compressed);
 assert.ok(box(compressed)[4]<.28);
 for(let k=1;k<=5;k++){
   const a=box(group,k),v=box(compressed,k);
   assert.ok(Math.abs(v[4]-a[4])<.012&&Math.abs(v[3]-v[0]-(a[3]-a[0]))<.016);
 }
 i.dewLanding=undefined;i.impact=0;
 i.paw={id:1,center:[.4,.3,0],deliver:true};s.step(dt,i);i.paw=undefined;
 s.step(dt,i);
 const joining=b.build(s,'balanced');
 if(metrics)evidence.joining=topology(joining);
 assert.ok(!joining.overflow&&joining.shots[0].phase==='merging');
 assert.deepEqual(joining.clusterIds,[0,2,3,4,5]);
 assert.equal(joining.dewBounds!.length,5);
 const main=joining.dewBounds![0];
 assert.ok(Math.abs((main[3]+main[0])*.5-joining.centers[0][0])<.01);
 assert.ok(main[3]-main[0]<.62);
 i.recalling=true;
 for(let k=0;k<225&&s.shots.length;k++){
   s.step(dt,i);
   if(k%15===0){
     const f=b.build(s,'balanced');
     assert.ok(!f.overflow&&f.dewBounds!.flat().every(Number.isFinite));
     assert.equal(f.shots.filter(v=>v.supported).length,0);
   }
 }
 const final=b.build(s,'high');checkMesh(final);
 if(metrics)evidence.recovered=topology(final);
 assert.deepEqual(final.clusterIds,[0]);assert.equal(final.shots.length,0);
});
