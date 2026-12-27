// Fictional tabletop sculptures. Animated parts have their own pivots and are batched separately.
import * as T from 'three';
import type {Stage} from '../level/stage';
import {workbench,batch} from './jan01-chapter';
import {landmark} from './january-chapters';
import {julyModel} from '../../content/july-book';

const ink='#1b3550',sea='#218e8c',milk='#fff1c9',red='#d44b3e',sun='#ffba48',blue='#3263a2',aqua='#88e6de',wood='#974936';
const classic=['station','desk','paint','flame','dome','rocket','windmill','plane','sub','ship','bells','orbit'];
type Bench=ReturnType<typeof workbench>;
export function julySculpture(b:Bench,day:string,gate:number){
 const m=julyModel(day,gate),seed=Number(day)+gate;
 if(classic.includes(m))return landmark(b,m);
 const stand=b.group(),moving=b.group(stand);
 const color=[sea,red,blue,'#91476c'][seed%4];
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,g=stand)=>b.box(c,x,y,z,w,h,d,g);
 const ball=(x:number,y:number,z:number,r:number,h:number,d:number,c:string,g=stand)=>b.oval(c,x,y,z,r,h,d,g);
 const drum=(x:number,y:number,z:number,r:number,v:number,h:number,c:string,g=stand)=>b.cylinder(c,x,y,z,r,v,h,g);
 const ring=(x:number,y:number,z:number,r:number,c:string,g=stand,t=.06)=>b.part(new T.TorusGeometry(r,t,8,48),c,x,y,z,1,1,1,g);
 function beam(x:number,y:number,a:number,h:number,z:number,w:number,c:string,g=stand){
   box((x+a)/2,(y+h)/2,z,Math.hypot(a-x,h-y),w,w,c,g).rotation.z=Math.atan2(h-y,a-x);
 }
 const sides=[-1,1];
 let motion=(t:number,f:number,p:number)=>{moving.rotation.y=.13*Math.sin(t)+f*.54;moving.position.y=p*.16;};
 switch(m){
 case 'moon':case 'sun':case 'star':case 'earth':case 'target':{
   const target=m==='target',night=m==='moon',orb=m==='earth',star=m==='star';
   for(const s of sides)beam(.86*s,.04,.23*s,1.72,-.5,.18,wood);
   box(0,.22,0,3.82,.33,1.16,ink);
   ring(0,2.41,0,1.86,sun);ring(0,2.41,0,1.67,sea);
   for(let i=0;i<36;i++){
     const a=i*Math.PI/18;
     box(1.75*Math.cos(a),2.41+1.75*Math.sin(a),0,.14,i%3?.025:.062,.063,milk).rotation.z=a;
   }
   if(target){
     for(let i=0;i<5;i++)drum(0,2.41,i*.09,1.52-i*.29,1.52-i*.29,.09,[milk,ink,blue,red,sun][i]).rotation.x=Math.PI/2;
     beam(0,2.41,.64,2.82,.53,.085,ink,moving);ball(.64,2.82,.53,.16,.16,.12,red,moving);
     motion=(_,f)=>{moving.position.x=1.1*(1-f);};break;
   }
   ball(0,2.41,0,1.36,1.36,.38,night?milk:orb?blue:sun);
   if(orb||night)for(let i=0;i<7;i++){
     const a=i*2.39;
     ball(Math.cos(a)*.85,2.41+Math.sin(a)*.89,.29,.17+i*.02,.22,.066,orb?sea:'#c9bba1');
   }
   if(star){
     moving.position.y=2.41;
     for(let i=0;i<4;i++)box(0,0,.44+i*.08,.12,3.12-i*.27,.078,milk,moving).rotation.z=i*.785;
     motion=(t,f)=>{moving.rotation.z=t*.34;moving.scale.setScalar(.65+.08*Math.sin(4*t)+f*.58);};
   }else{
     ball(0,0,.83,orb?.29:1.29,orb?.29:1.29,.31,orb?milk:night?'#a55649':ink,moving);
     motion=(t,f)=>{moving.position.set((orb?1.64:1.8)*((1-f)*(.85+.12*Math.sin(t))-(orb?f:0)),2.41+.17*Math.sin(seed)*(1-f),0);};
   }
   break;
 }
 case 'car':case 'truck':case 'rover':{
   const truck=m==='truck',rover=m==='rover',paint=rover?milk:color;
   box(0,.15,0,7.7,.3,2.28,ink);
   for(let i=-5;i<=5;i++)box(i*.68,.24,1.16,.52,.095,.05,i%2?milk:red);
   for(const x of sides)for(let i=0;i<4;i++)for(let j=0;j<3;j++)
     box(x*(2.66+i*.29),1.03+j*.29,-.9,.29,.29,.13,(i+j)%2?ink:milk);
   box(0,1.03,0,4,.5,1.24,paint,moving);
   box(-.45,1.56,0,1.46,.63,1.03,ink,moving);
   if(truck){box(-1.14,1.74,0,1.8,.99,1.28,wood,moving);box(.72,1.69,0,1.28,1.15,1.21,paint,moving);box(.83,1.92,.62,.78,.49,.07,aqua,moving);}
   else if(rover){box(.8,2,0,.08,1.9,.08,sun,moving);drum(.8,2.97,0,.64,.14,.45,milk,moving).rotation.z=-.76;}
   else{box(-1.87,1.65,0,.12,1,.11,ink,moving);box(-1.87,2.15,0,.56,.12,1.5,paint,moving);ball(-.49,1.89,0,.36,.35,.38,sun,moving);}
   for(const s of sides)for(const x of rover?[-1.46,0,1.46]:[-1.37,1.37]){
     drum(x,.81,s*.72,.5,.5,.37,ink,moving).rotation.x=Math.PI/2;
     drum(x,.81,s*.93,.25,.25,.075,sun,moving).rotation.x=Math.PI/2;
   }
   motion=(t,f,p)=>moving.position.set(-1.38+2.96*f+p*.29,.042*Math.sin(t*6),0);break;
 }
 case 'satellite':case 'dish':case 'telescope':case 'lander':case 'blimp':{
   drum(0,.18,0,1.64,1.89,.36,ink);drum(0,.42,0,1.52,1.61,.12,sun);
   if(m==='satellite'){
     box(0,0,0,1.3,1.45,1.26,sun,moving);
     for(const s of sides){
       box(s*2,0,0,2.7,.18,.18,milk,moving);
       for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)box(s*(1.14+i*.61),j*.52,.12,.57,.48,.12,(i+j)%2?blue:ink,moving);
     }
     drum(0,.96,0,.86,.22,.48,milk,moving);ball(0,1.32,0,.13,.13,.13,red,moving);
     motion=(t,f)=>{moving.position.y=2.14+.14*Math.cos(t)+f*.62;moving.rotation.z=.14*Math.sin(t)+f*.38;moving.rotation.y=.42*Math.cos(t*.45);};
   }else if(m==='lander'){
     ball(0,0,0,1.19,1.12,.97,milk,moving);box(0,-.71,0,2.32,1.02,1.66,sun,moving);
     for(const s of sides){box(s*.45,.34,.87,.53,.39,.22,ink,moving);beam(s*.94,-.77,s*1.78,-1.73,.44,.11,milk,moving);drum(s*1.78,-1.74,.44,.37,.41,.15,red,moving);}
     motion=(t,f)=>{moving.position.y=3.12-.85*f+.09*Math.sin(t)*(1-f);};
   }else if(m==='blimp'){
     ball(0,0,0,3.56,1.08,1.1,milk,moving);
     for(let i=-3;i<=3;i++)ring(.81*i,0,0,1.1*Math.sqrt(1-(.81*i/3.56)**2),wood,moving,.029).rotation.y=1.57;
     box(0,-1.22,0,1.26,.4,.48,wood,moving);box(-3,0,0,.84,2.55,.12,red,moving);
     motion=(t,f)=>moving.position.set(-.77+1.55*f,2.32+.16*Math.sin(t)+f,0);
   }else{
     for(const s of sides)beam(s*1.05,.46,0,2.31,0,.2,sea);
     if(m==='dish'){drum(0,0,0,2.07,.44,.9,milk,moving);drum(0,.46,0,1.79,1.8,.04,blue,moving);box(0,.92,0,.1,.97,.1,ink,moving);ball(0,1.44,0,.19,.19,.19,sun,moving);}
     else for(let i=-2;i<=2;i++)drum(0,i*.79,0,.53+i*.09,.53+i*.09,.79,i%2?sun:ink,moving);
     motion=(t,f)=>{moving.position.y=2.56;moving.rotation.z=(m==='dish'?-.39:-1.07)+.12*Math.sin(t)+f*.33;moving.rotation.x=.38;};
   }
   break;
 }
 case 'tape':case 'type':case 'press':case 'keys':case 'guitar':case 'gear':{
   box(0,1.79,0,4.79,3.48,.92,m==='tape'?blue:wood);
   box(0,1.88,.48,4.19,2.51,.14,milk);
   if(m==='keys'||m==='type'||m==='press'){
     for(let j=0;j<4;j++)box(-.23,2.64-j*.32,.58,2.86-j*.24,.06,.031,ink);
     for(let i=-6;i<=6;i++){
       box(i*.34,.48,.86,.32,.3,.78,milk);
       if(i%3)box(i*.34-.16,.68,.72,.19,.13,.47,ink,moving);
     }
     motion=(t,f,p)=>moving.position.y=.07*Math.cos(t*5)+p*.16+f*.23;
   }else if(m==='guitar'){
     for(const s of sides)ball(-1.21+s*.48,1.76,.7,.79,.84+s*.21,.23,red,moving);
     box(.82,1.78,.99,3.74,.45,.25,ink,moving);
     for(let j=-2;j<=2;j++)box(.36,1.78+j*.08,1.13,4.15,.016,.02,sun,moving);
   }else{
     box(0,1.88,.56,3.66,1.94,.16,ink);
     const hubs=sides.map(s=>{
       const g=b.group(stand);g.position.set(s*.93,1.89,.68);
       ring(0,0,0,.68,m==='gear'?sun:milk,g,.117);
       for(let i=0;i<6;i++)box(0,0,.023*i,.11,1.36,.02,sea,g).rotation.z=i*Math.PI/6;
       ball(0,0,.16,.27,.27,.1,red,g);batch(g);return g;
     });
     for(let i=-2;i<=2;i++)box(i*.64,3.6,0,.49,.16,.6,i===2?red:milk);
     motion=(t,f,p)=>hubs.forEach((g,i)=>g.rotation.z=(t*.72+f*5+p)*(m==='gear'&&i?-1:1));
   }
   break;
 }
 case 'palace':case 'tower':case 'gate':case 'peaks':case 'bridge':{
   const bridge=m==='bridge',peaks=m==='peaks';
   if(peaks)for(let i=-3;i<=3;i++)drum(i,1.36,-.46,.31,.79,2.88+Math.sin(i*4),i%2?sea:ink);
   for(const s of sides){
     const x=s*(bridge?2.34:1.66);
     box(x,1.96,0,.38,3.92,.58,bridge?milk:red);
     if(bridge)for(let i=-3;i<=3;i++)beam(x,3.62,x+i*.52,1.36,.36,.045,sun);
     else for(let j=0;j<3;j++){
       box(x,1.16+j,.34,.58,.17,.22,sun);
       if(m==='tower')drum(x,1.63+j,0,.19,.88,.45,sea);
     }
   }
   box(0,1.24,0,7.86,.26,1.22,wood);
   if(!bridge&&!peaks){
     for(const s of sides){beam(0,4.23,s*3.44,3.59,0,.47,sea);ball(s*2.36,3.04,0,.31,.46,.32,red);}
     box(0,3.5,0,6.24,.34,.72,red);
     box(0,2.98,.34,1.7,.69,.19,sun,moving);
   }else{box(0,1.75,0,1.63,.68,.72,red,moving);for(let i=-1;i<=1;i++)box(i*.48,1.86,.38,.34,.28,.07,milk,moving);
     motion=(_,f,p)=>moving.position.x=-2.74+f*5.4+.36*p;}
   break;
 }
 case 'field':case 'pool':case 'court':case 'tennis':{
   for(const s of sides)box(s*2.64,1.52,0,.19,3.04,.21,milk);
   box(0,2.97,0,5.36,.19,.21,milk);
   for(let j=-8;j<=8;j++)box(j*.3,1.48,-.24,.028,2.84,.027,aqua);
   for(let j=0;j<9;j++)box(0,.17+j*.32,-.19,5.31,.027,.027,aqua);
   if(m==='pool')for(let j=-4;j<=4;j++)ball(j*.71,.4,.1,.53,.48,.46,j%2?aqua:blue);
   ball(0,0,0,.49,.49,.49,m==='field'?milk:sun,moving);
   ring(0,0,0,.49,ink,moving,.03);
   motion=(t,f,p)=>moving.position.set(1.65*Math.sin(t)*(1-f),.63+.83*Math.abs(Math.cos(t*2))+p,.94-f*.45);break;
 }
 case 'bird':case 'panda':case 'flower':{
   drum(0,.23,0,2.36,2.5,.46,sea);
   for(let i=-3;i<=3;i++){const x=i*.94;box(x,1,-.74,.085,2.03+Math.sin(i),.085,sea);ball(x,1.84+Math.sin(i)*.5,-.76,.46,.14,.12,aqua).rotation.z=i;}
   if(m==='flower'){
     moving.position.y=2.36;
     for(let i=0;i<5;i++){const a=i*Math.PI*.4;ball(Math.sin(a),Math.cos(a),0,.61,1.09,.32,red,moving).rotation.z=-a;}
     ball(0,0,.43,.48,.48,.27,sun,moving);
     motion=(t,f)=>{moving.rotation.z=t*.17+f;moving.scale.setScalar(.77+.25*f);};
   }else{
     ball(0,1.42,0,1.23,.97,.84,milk,moving);
     if(m==='bird'){beam(.6,1.56,1.13,3.36,.1,.24,milk,moving);ball(1.16,3.41,.1,.38,.29,.32,red,moving);box(1.87,3.37,.1,1.06,.12,.11,sun,moving);}
     else {ball(0,2.76,0,1.36,1.11,.93,milk,moving);for(const s of sides){ball(s*.99,3.58,0,.47,.45,.43,ink,moving);ball(s*.58,2.87,.82,.29,.37,.16,ink,moving);ball(s*.53,2.93,.98,.06,.06,.04,milk,moving);}}
   }break;
 }
 case 'compass':case 'stone':case 'vial':case 'bread':case 'cone':{
   drum(0,.26,0,1.8,2.07,.52,ink);
   if(m==='cone'){drum(0,1.67,0,.97,.15,2.31,sun);ball(0,3.13,0,1.12,1.02,1.12,'#ff998f',moving);ball(.2,4.1,0,.23,.24,.23,red,moving);}
   if(m==='vial'){drum(0,1.53,0,.48,1.24,2,aqua);drum(0,2.93,0,.43,.43,.8,blue);drum(0,3.44,0,.57,.57,.22,sun,moving);}
   if(m==='bread')for(let i=-3;i<=3;i++)ball(i*.52,1.43,0,.28,1.13,.79,i===3?milk:sun,moving);
   if(m==='stone'){box(0,2,0,2.8,3.04,.65,ink);for(let i=-5;i<=5;i++)box(0,2+i*.21,.36,1.83+i%3*.22,.064,.06,sun,moving);}
   if(m==='compass'){ring(0,2.29,0,1.74,sun,stand,.15);moving.position.y=2.29;drum(0,.71,0,0,.33,1.42,red,moving);drum(0,-.71,0,.33,0,1.42,milk,moving);motion=(t,f)=>moving.rotation.z=(1-f)*Math.sin(t);}
   break;
 }
 default:throw Error('Missing July sculpture '+m);
 }
 batch(stand);batch(moving);
 return {stand,moving,motion};
}

export function julyDisplay(stage:Stage,day:string,gate:3|4){
 const b=workbench(stage),sculpt=julySculpture(b,day,gate),watch=gate===3;
 const k=watch?1.02:.63;
 b.root.name='fx-july-display';b.root.userData.walkThrough=true;
 b.root.position.set(watch?-3.6:0,watch?.26:0,watch?-9.8:-1.48);
 b.root.scale.setScalar(k);b.root.rotation.y=watch?.18:.46;
 b.cylinder(ink,0,.11,0,2.3,2.54,.22);
 sculpt.stand.position.y=.22;
 const lamps=[-1,0,1].map(x=>b.oval(sun,x*.68,.43,1.59,.17,.17,.17,b.root));
 batch(b.fixed);
 return {destination:(n:number)=>lamps[Math.min(2,n)].getWorldPosition(new T.Vector3()),passed:()=>true,
   update(t:number,progress:number,end:number){
     lamps.forEach((lamp,i)=>lamp.scale.setScalar((progress*3>=i+1?.21:.085)+.014*Math.sin(t*3)));
     sculpt.motion(t,Math.min(1,progress*.65+end*.43),.15*Math.sin(t*3));
   }};
}
