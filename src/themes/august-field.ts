import * as T from 'three';
import {exhibits} from '../../content/august-journal';
import type {SummerRun} from '../templates/august-journal';
import type {Stage} from '../level/stage';
import {batch,bakeDesk,texture,workbench,fibers} from './jan01-chapter';
import {centerpiece} from './august-models';

const ink='#243954',cream='#fff1ce',gold='#ffc352',tomato='#e65547',mint='#53dab3';
function harbour(stage:Stage,n:number,night:boolean,width:number,depth:number){
 const {fixed,box,oval,cylinder}=workbench(stage);
 fixed.name='fx-summer-shore';fixed.userData.walkThrough=true;
 box(night?'#26416a':'#56b8ba',0,-1.7,0,156,.38,147);
 for(let i=0;i<46;i++){
   const x=(i%2?1:-1)*(width+1+(i*13%19)*1.1);
   box(night?'#85b2cf':'#a4ded7',x,-1.476,(i*19%37)-20,.83+i%4,.019,.074);
 }
 for(let i=0;i<19;i++){
   const x=(i-9)*4.1,z=-depth-12-(i*7%12),h=6+(i*17+n)%8;
   oval(night?'#29406b':i%2?'#639c99':'#7fa9a0',x,-2,z,5.4,h,6);
   if(night)oval(cream,x,h+2,z,.102,.102,.102);
 }
 for(const s of [-1,1])for(let i=0;i<8;i++){
   const x=s*(width+2.45+1.4*Math.sin(i*2.5)),z=4-i*2.8,h=1.7+(i*7+n)%4;
   cylinder(night?'#295467':'#659a75',x,-1.29,z,1.54,1.89,1.7);
   if((i+n)%3){
     cylinder('#7e5744',x,.72,z,.13,.24,2.4);
     for(let j=0;j<3;j++)oval([night?'#287277':'#459677','#69b67c','#aecf65'][j],x-.51+j*.46,h*.42+j*.32,z+.31*Math.sin(j*3.7),1,1.15,.98);
   }else{
     box(cream,x,h*.5-.45,z,1.89,h,1.98);
     cylinder(i%2?'#cf6543':ink,x,h+.05,z,.04,1.75,1.03);
     for(const a of [-1,1])box(night?gold:ink,x+.45*a,h-1.22,z+1,.51,.73,.09);
   }
 }
 batch(fixed);
}
export function summerWatch(stage:Stage,day:string){
 const n=Number(day.slice(2)),m=exhibits[n-1][2],toy=centerpiece(stage,m,n);
 harbour(stage,n,m==='satellite',12,12);
 toy.root.scale.setScalar(.67);toy.root.position.set(8.25,.06,-5.66);
 return toy.animate;
}
export function fieldArt(stage:Stage,run:SummerRun,night:boolean){
 const {model,day,gate}=run.page,n=Number(day.slice(2)),memorial=run.id==='0815-1985';
 const b=workbench(stage),{root,fixed,part,box,cylinder,oval}=b;
 const art=centerpiece(stage,model,n);art.root.position.set(0,0,-8.16);
 harbour(stage,n,night,6,10);
 const race=model==='car',sport=model==='podium'||model==='ball',paper=['press','pen','book','bell','stage'].includes(model);
 const ground=night?'#334f7c':race?'#47756e':sport?'#bd6646':paper?'#a46347':'#298e90';
 const mat=stage.toon('#ffffff').clone();
 mat.map=texture(1024,1024,g=>{
   g.fillStyle=ground;g.fillRect(0,0,1024,1024);fibers(g,1024,1024,4100);
   for(let i=0;i<24;i++){
     g.fillStyle=i%2?'#ffffff09':'#1623400b';g.fillRect(0,i*43,1024,42);
   }
   g.strokeStyle=cream;g.lineWidth=3;
   for(const d of [24,38])g.strokeRect(d,d,1024-d*2,1024-d*2);
   if(race||sport){
     const track=new Path2D();track.moveTo(512,1024);track.bezierCurveTo(260,702,787,350,512,0);
     g.strokeStyle=cream;g.lineWidth=422;g.stroke(track);g.strokeStyle=race?'#3a4958':'#aa5037';g.lineWidth=403;g.stroke(track);
     g.lineWidth=4;g.strokeStyle=cream;g.setLineDash([26,18]);g.stroke(track);
     for(let i=0;i<20;i++)for(let j=0;j<3;j++){g.fillStyle=(i+j)%2?cream:ink;g.fillRect(375+i*20,128+j*20,20,20);}
   }else{
     g.translate(512,512);
     for(let i=0;i<36;i++){
       g.rotate(Math.PI/18);g.fillStyle='#fff1c955';g.fillRect(-2,315,4,i%3?12:27);
       if(i%9===0){g.beginPath();g.moveTo(0,295);g.lineTo(15,156);g.lineTo(-15,156);g.fill();}
     }
     for(const r of [90,129,307,355]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle='#fff6cb67';g.stroke();}
   }
 });
 box(ink,0,-.47,0,10.22,.42,10.14);
 box(gold,0,-.225,0,10.12,.07,10.08);
 box(mat,0,-.095,0,10,.19,10,fixed,'solid-playing-surface');
 for(const s of [-1,1]){
   for(let i=0;i<6;i++){
     const z=-4.64+1.82*i;
     cylinder(ink,4.82*s,.31,z,.092,.14,.62);
     cylinder(gold,4.82*s,.67,z,.145,.135,.1);
     oval(cream,4.82*s,.87,z,.149,.22,.149);
     if(i!==5)box('#b9744f',4.82*s,.45,z+.91,.135,.14,1.69);
     if(i%2===0){
       box(ink,s*5.26,.1,z+.66,.63,.54,1.16);
       for(let j=0;j<5;j++){
         const x=s*(5.17+.15*Math.cos(2*j)),y=.51+j*.055,az=z+.25+j*.21;
         oval('#679752',x,y-.14,az,.21,.2,.18);oval(memorial?cream:[gold,cream,tomato][j%3],x,y,az,.16,.13,.15);
       }
     }
   }
 }
 const world=bakeDesk(stage,root);batch(fixed);
 const rings=run.path.map(()=>{
   const ring=part(new T.TorusGeometry(.57,.052,7,36),stage.toon(cream),0,.068,0,1,1,1,root);
   ring.rotation.x=Math.PI/2;return ring;
 });
 const beacon=part(new T.OctahedronGeometry(.21),gold,0,.6,0,1,1,1,root);
 const bulbs=run.path.map((_,i)=>oval(ink,0,.16,0,.18,.16,.18,root));
 const spark=new T.InstancedMesh(new T.OctahedronGeometry(1),stage.toon(memorial?cream:gold),33);
 const matrix=new T.Matrix4();spark.frustumCulled=false;root.add(spark);
 const buddy=b.group();
 if(gate===6){
   oval(tomato,0,.59,0,.6,.58,.5,buddy);
   for(const s of [-1,1]){
     oval(cream,.19*s,.71,.435,.095,.14,.067,buddy);
     oval(ink,.19*s,.71,.491,.048,.089,.036,buddy);
     oval(gold,s*.58,.48,.11,.21,.21,.22,buddy);
   }
   box(ink,0,1,.1,.97,.093,.53,buddy);batch(buddy);
 }
 const gems=[-1,1].map((s,i)=>part(new T.OctahedronGeometry(.19),memorial?cream:gold,2.87*s,.46,i?-.83:1.21,1,1,1,root));
 const obstacle=b.group();
 for(const s of [-1,1])box(ink,s*.88,.46,0,.1,.88,.14,obstacle);
 const rail=box(tomato,0,.56,0,1.73,.13,.16,obstacle);
 const hit=stage.toon(mint),lit=stage.toon(gold),idle=stage.toon('#8caca8');
 return {root,world,gems,update(t:number,progress:number){
   art.animate(t,progress,Math.max(0,run.end));
   const [x,z]=run.goal,act=run.step.act;
   rings.forEach((ring,i)=>{
     const q=run.path[i],active=run.index===i&&run.end<0;
     ring.position.set(q[0],.068,q[1]);ring.material=active?lit:i<run.index?hit:idle;
     ring.scale.setScalar(active?1+.086*Math.cos(t*4):.67);
     const bulb=bulbs[i],cast=run.steps[i].act==='cast';
     bulb.position.set(cast?q[0]+Math.sign(q[0])*2.62:q[0],cast?.21:.39,cast?q[1]-.7:q[1]);
     bulb.visible=cast||run.steps[i].act==='gather'&&i>=run.index;
     bulb.material=cast?(i<run.index?hit:lit):stage.toon(cream);
   });
   obstacle.visible=act==='jump'||act==='surf';obstacle.position.set(x,0,z-.73);
   rail.position.y=act==='jump'?.27:.81;
   buddy.visible=act==='hit';buddy.position.set(x+.42*Math.sin(t*2),.087*Math.sin(5*t),z-1.13);
   buddy.rotation.z=(run.ready?0:.23)*Math.sin(t*6);
   beacon.visible=run.end<0;beacon.position.set(x,.56+.08*Math.cos(t*4),z);beacon.rotation.y=t*2;
   gems.forEach((g,i)=>{g.rotation.y=t*2;g.position.y=.49+.1*Math.cos(t*3+i);});
   spark.count=run.end>=0?33:run.index&&run.wait<.72?12:0;
   for(let i=0;i<spark.count;i++){
     const last=run.path[Math.max(0,run.index-1)],finish=run.end>=0,u=finish?(run.end*.67+i/33)%1:run.wait/.72;
     const r=finish?2.4+u:1.11*u;
     matrix.makeRotationY(t*4+i).scale(scale.setScalar((finish?.109:.081)*(1-u)));
     matrix.setPosition((finish?0:last[0])+r*Math.cos(i*2.4),finish?.6+u*4.4:.23+Math.sin(u*Math.PI), (finish?-6.4:last[1])+r*Math.sin(i*2.4));
     spark.setMatrixAt(i,matrix);
   }
   if(spark.count)spark.instanceMatrix.needsUpdate=true;
 }};
}
const scale=new T.Vector3();

