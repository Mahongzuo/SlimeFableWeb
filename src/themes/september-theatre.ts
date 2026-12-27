// Fictional moving paper models. All coordinates are local to the brass plinth.
import * as T from 'three';
import {batch,workbench} from './jan01-chapter';
import {landmark} from './january-chapters';
import type {Stage} from '../level/stage';
import type {JanuaryDefense} from '../templates/january-defense';
import {septemberModel,type Model} from '../../content/september-book';

type Bench=ReturnType<typeof workbench>;
const ink='#243750',gold='#ffbf58',ivory='#fff0cd',red='#df5440',jade='#298583',blue='#70c6e8';
const orbit=['solar','lunar','mars','moon','saturn','meteor','neptune'];
export const night=(m:Model)=>orbit.includes(m)||['satellite','rocket','disc','atoms','capsule','dish','sub'].includes(m);
function build(b:Bench,m:Model,d:number){
 const stand=b.group(),mobile=b.group(stand);
 const box=(c:string,x:number,y:number,z:number,w:number,h:number,l:number,g=mobile)=>b.box(c,x,y,z,w,h,l,g);
 const ball=(c:string,x:number,y:number,z:number,r:number,h=r,l=r,g=mobile)=>b.oval(c,x,y,z,r,h,l,g);
 const tube=(c:string,x:number,y:number,z:number,r:number,h:number,g=mobile)=>b.cylinder(c,x,y,z,r,r,h,g);
 const hoop=(c:string,x:number,y:number,z:number,r:number,t=.064,g=mobile)=>b.part(new T.TorusGeometry(r,t,8,48),c,x,y,z,1,1,1,g);
 const beam=(c:string,x:number,y:number,u:number,v:number,z:number,r=.09)=>{box(c,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),r,r).rotation.z=Math.atan2(v-y,u-x);};
 let move=(t:number,f:number,p:number)=>{mobile.rotation.y=Math.sin(t*.75)*.16+f*.32;};
 if(orbit.includes(m)){
   const eclipse=m==='solar'||m==='lunar';
   const color=m==='mars'?red:m==='saturn'?gold:m==='neptune'?blue:m==='solar'?'#ffb031':'#d5d8ca';
   ball(color,0,2.04,0,1.36,1.36,1.36,stand);
   if(m==='saturn'||m==='neptune'){
     for(let i=0;i<4;i++){const h=hoop(i%2?ivory:gold,0,2.04,0,1.83+i*.22,.078,stand);h.rotation.set(1.16,.18,-.24,'YXZ');h.rotation.z=.28;h.rotateOnWorldAxis(new T.Vector3(0,0,1),.26);}
   }else if(m!=='solar')for(let i=0;i<8;i++){
     const x=Math.sin(i*2.4)*(.48+i*.085),y=Math.cos(i*2.4)*(.48+i*.085);
     ball(m==='mars'?'#a43937':'#a2afba',x,2.04+y,Math.sqrt(1.84-x*x-y*y),.13+i*.012,.15,.095,stand);
   }
   if(eclipse){
     for(let i=0;i<24;i++){
       const a=i*Math.PI/12;
       box(i%2?gold:ivory,1.77*Math.cos(a),2.04+1.77*Math.sin(a),-.4,i%3?.24:.47,.071,.09,stand).rotation.z=a;
     }
     ball(m==='solar'?ink:'#893f47',0,0,0,1.18,1.18,.18);
     hoop('#ecc87d',0,0,0,1.2,.026);
     move=(t,f,p)=>mobile.position.set((1-p)*1.92+.16*Math.sin(t)+f*.05,2.04+.22*Math.sin(d),1.62);
   }else{
     ball(ivory,0,0,0,.23);box(ink,0,0,0,1.52,.068,.33);
     for(const s of [-1,1])box(blue,s*.57,0,0,.49,.096,.36);
     move=(t,f)=>{const a=t*.62+f*2;mobile.position.set(Math.cos(a)*2.7,2+Math.sin(a)*.94,Math.sin(a)*2.74);mobile.rotation.z=a;};
   }
 }else if(m==='satellite'||m==='capsule'){
   b.cylinder(ivory,0,0,0,.54,.82,1.62,mobile);
   for(const s of [-1,1]){
     tube(s>0?gold:ink,0,s*.79,0,s>0?.59:.86,.18);
     if(m==='satellite'){
       box(ink,s*1.87,0,0,2.54,1.38,.15);
       for(let i=0;i<5;i++)for(let j=0;j<3;j++)box((i+j+d)%3?'#4274ab':blue,s*(.96+i*.46),(j-1)*.41,.094,.405,.36,.075);
     }else{
       beam(ivory,s*.52,.74,s*2.04,2.43,0,.044);
       for(let i=-3;i<=3;i++)ball(i%2?red:ivory,i*.55,2.45-i*i*.035,0,.48,.88-i*i*.035,.91);
     }
   }
   ball(ink,0,.07,.674,.34,.34,.11);hoop(gold,0,.07,.7,.33);
   move=(t,f)=>{mobile.position.y=m==='capsule'?1.88-.91*f:2+.25*Math.sin(t)+f*.62;mobile.rotation.z=.19*Math.sin(t*.8+d);};
 }else if(m==='race'||m==='train'){
   const car=m==='race',body=[red,jade,'#4c86b8'][d%3];
   box(ink,0,.14,0,6.45,.27,1.83,stand);
   for(let j=-5;j<=5;j++)box(ivory,j*.56,.301,.82,.35,.045,.092,stand);
   box(body,0,1.02,0,4.31,.76,1.18);
   if(car){
     ball(body,.3,1.24,0,1.75,.48,.65);ball(blue,-.21,1.64,0,.66,.41,.54);
     box(ink,-1.73,1.59,0,.2,.67,.54);box(ivory,-1.73,1.96,0,.7,.14,1.65);
     box(gold,2.07,.74,0,.71,.16,1.68);
   }else{
     box(ivory,0,1.82,0,4.23,.96,1.13);box(ink,0,2.34,0,4.51,.22,1.45);
     for(let i=-2;i<=2;i++)box(blue,i*.77,1.86,.59,.59,.55,.1);
     tube(ink,1.47,2.68,0,.24,.5);tube(gold,1.47,2.95,0,.31,.14);
   }
   for(const s of [-1,1])for(const j of [-1,1]){
     tube(ink,s*1.37,.77,j*.68,.48,.35).rotation.x=Math.PI/2;
     tube(gold,s*1.37,.77,j*.88,.25,.071).rotation.x=Math.PI/2;
   }
   move=(t,f,p)=>mobile.position.x=-.83+1.35*p+.12*Math.sin(t*2)+f*.51;
 }else if(m==='lily'||m==='flower'){
   for(let i=0;i<11;i++){
     const a=i*Math.PI*2/11;
     ball('#4b9c76',Math.sin(a)*1.39,.26,Math.cos(a)*1.39,.97,.23,.99,stand);
     const petal=ball(i%2?'#ff9384':ivory,Math.sin(a)*1.11,1.18,Math.cos(a)*1.11,.45,1.09,.37);
     petal.rotation.order='YXZ';petal.rotation.y=a;petal.rotation.x=.82;
   }
   ball(gold,0,1.21,0,.7,.54,.7);move=(t,f)=>{mobile.rotation.y=t*.19;mobile.scale.set(1+f*.23,1+.06*Math.sin(t)-f*.31,1+f*.23);};
 }else if(m==='atoms'||m==='disc'||m==='cable'||m==='cycle'||m==='lens'||m==='dish'){
   if(m==='atoms'){
     ball(red,0,0,0,.76);
     for(let i=0;i<3;i++){
       const g=b.group(mobile);g.rotation.set(.94,0,i*Math.PI/3,'ZXY');
       hoop(gold,0,0,0,2,.053,g);ball(blue,2,0,0,.25,.25,.25,g);batch(g);
     }
   }else if(m==='cycle'){
     for(const s of [-1,1]){hoop(ink,s*1.55,-.47,0,.96,.13);beam(red,s*1.55,-.47,s*.68,.82,0);}
     beam(jade,-1.55,-.47,0,-.47,0);beam(jade,0,-.47,1.17,.53,0);beam(jade,0,-.47,-.73,.91,0);
     beam(gold,-.78,.61,1.04,.61,0);box(ink,-.71,.94,0,.91,.18,.27);box(ink,.72,.91,0,.36,.14,.79);
   }else{
     const c=m==='disc'?gold:m==='lens'?blue:ivory;
     ball(c,0,0,0,1.59,1.59,.3);
     for(let i=0;i<6;i++)hoop(m==='cable'?red:ink,0,0,.326,.47+i*.22,.045);
     ball(gold,0,0,.47,.29);
     if(m==='lens')box(ink,1.69,-1.66,0,.35,1.91,.31).rotation.z=.78;
     if(m==='dish'){for(const s of [-1,1])beam(red,s*1.45,.06,0,.79,.55);tube(gold,0,.49,.55,.12,1.35);}
   }
   move=(t,f)=>{mobile.position.y=2.1;mobile.rotation.y=m==='atoms'?t*.67:.27*Math.sin(t)+f*.58;mobile.rotation.z=m==='disc'?t*.65:0;};
 }else if(m==='barn'||m==='burrow'||m==='blocks'){
   for(let i=-3;i<=3;i++){
     const h=m==='blocks'?1.75+i*.43:2.8;
     box(m==='burrow'?jade:i%2?red:'#c47449',i*.63,h*.5,0,.615,h,1.61,stand);
   }
   if(m!=='blocks'){
     for(const s of [-1,1])box(ink,s*1.26,3.18,0,2.76,.27,2.13,stand).rotation.z=-s*.33;
     ball('#633b32',0,1.25,.85,1.19,1.22,.11);hoop(gold,0,1.25,.97,1.18);
     ball(gold,.72,1.27,1.04,.14);
   }else{
     ball(gold,0,0,0,.4);move=(t,f,p)=>mobile.position.set(-1.91+p*3.82,1.34+p*2.48+Math.abs(Math.sin(t*3))*.76,0);
   }
 }else if(m==='pylon'||m==='pen'){
   if(m==='pylon'){
     for(const s of [-1,1])beam(ink,s*1.7,0,0,4.35,0,.19);
     for(let i=0;i<4;i++){box(red,0,.77+i,0,4.23-i*.62,.15,.23);beam(ink,-1.29+i*.33,.78+i,.97-i*.32,1.75+i,.11);}
   }else{
     tube(jade,0,0,0,.42,3.24);tube(gold,0,1.6,0,.47,.31);
     b.cylinder(ivory,0,-1.95,0,.42,.047,.71,mobile);ball(ink,0,-2.31,0,.13);
     move=(t,f)=>{mobile.position.set(Math.sin(t)*1.29,2.22+f,0);mobile.rotation.z=-.49;};
   }
 }else return landmark(b,m);
 batch(mobile);batch(stand);
 return {stand,motion:move};
}

export function theatre(b:Bench,day:string,gate:number){
 const model=septemberModel(day,gate),d=Number(day.slice(2)),art=build(b,model,d);
 const frame=b.group();frame.name='september-'+model;frame.add(art.stand);
 // Fit tall props inside the opening camera, leaving space for the launch arc.
 art.motion(0,0,0);
 const bounds=new T.Box3().setFromObject(art.stand,true);
 const height=gate===3?3.28:gate===4?3.56:3.72;
 art.stand.scale.setScalar(Math.min(1,height/Math.max(.1,bounds.max.y)));
 const trim=b.group(frame);
 b.cylinder(ink,0,-.32,0,3.57,3.76,.52,trim);
 b.cylinder(gold,0,-.055,0,3.51,3.58,.094,trim);
 const bulbs=Array.from({length:3},(_,i)=>{
   const x=(i-1)*.83,z=Math.sqrt(3.52**2-x*x);
   b.oval(ink,x,-.26,z,.29,.24,.21,trim);
   return b.oval(gold,x,-.26,z+.16,.16,.15,.12,frame);
 });
 batch(trim);
 const sprouts=b.group(frame);
 for(let i=0;i<15;i++){
   const a=i*2.4;
   b.part(new T.OctahedronGeometry(.122),i%2?gold:ivory,2.97*Math.sin(a),1.72+2.19*Math.cos(a),.5,1,1.7,1,sprouts);
 }
 batch(sprouts);
 return {frame,update(t:number,p:number,f:number){
   art.motion(t,model==='sub'||model==='ship'||model==='plane'?f*.27:f,p);sprouts.visible=f>0;sprouts.rotation.y=t*.54;sprouts.position.y=f*1.71;
   bulbs.forEach((bulb,i)=>bulb.visible=p*3>=i+.95);
 }};
}
export function septemberTable(stage:Stage,day:string){
 const b=workbench(stage),show=theatre(b,day,4);
 show.frame.position.set(0,.42,-1.35);show.frame.scale.setScalar(.66);
 return {passed:()=>true,destination:(i:number)=>new T.Vector3((i-1)*.55,.26,1.08),
   update:(t:number,p:number,f:number)=>show.update(t,p,Math.min(1,f))};
}
export function septemberDefense(stage:Stage,game:JanuaryDefense){
 const b=workbench(stage),show=theatre(b,game.day,3);
 show.frame.position.set(0,.015,-10.18);
 for(const s of [-1,1])for(let i=0;i<6;i++){
   const x=s*(4.7+i*1.54),h=1.4+.68*Math.sin(i*4+Number(game.day));
   b.cylinder(ink,x,.39,-8.75,.18,.22,2.46);
   b.oval(i%2?jade:'#d89049',x,h,-8.75,1.09,h,.94);
 }
 batch(b.fixed);
 let start=-1;
 return (t:number)=>{if(game.phase==='won'&&start<0)start=t;show.update(t,game.steps/6,start<0?0:Math.min(1,t-start));};
}
