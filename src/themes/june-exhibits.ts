// Fictional miniature exhibits. Moving parts live in their own batch.
import * as T from 'three';
import {workbench,batch} from './jan01-chapter';
import {landmark} from './january-chapters';
import type {JuneModel} from '../../content/june-book';

type Bench=ReturnType<typeof workbench>;
const ink='#233753',red='#d74f42',cream='#ffedbd',gold='#ffb946',jade='#218b82',sky='#84cddd',wood='#9c5537';
const palette=[jade,red,gold,sky,cream,ink];
export function exhibit(b:Bench,model:JuneModel,day:number){
 const stand=b.group(),moving=b.group(stand);
 const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,g=stand)=>b.box(c,x,y,z,w,h,d,g);
 const oval=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,g=stand)=>b.oval(c,x,y,z,w,h,d,g);
 const hoop=(c:string,x:number,y:number,z:number,r:number,t:number,g=stand)=>b.part(new T.TorusGeometry(r,t,8,48),c,x,y,z,1,1,1,g);
 const disk=(c:string,x:number,y:number,z:number,r:number,t:number,g=stand)=>{const m=b.cylinder(c,x,y,z,r,r,t,g);m.rotation.x=Math.PI/2;return m;};
 const post=(x:number,y:number,w:number,c=wood)=>box(c,x,y/2,0,w,y,.38);
 const sides=[-1,1],accent=palette[day%4],pi=Math.PI;
 let motion:(t:number,f:number,p:number)=>void=()=>{};
 switch(model){
 case 'race':case 'train':case 'motor':{
   const car=model!=='train',race=model==='race',c=car?accent:jade;
   box(ink,0,.29,0,8.7,.36,1.64);
   for(let j=-6;j<=6;j++)box(cream,j*.65,.32,.83,.39,.09,.05);
   box(c,0,1.24,0,5.4,.83,1.07,moving);
   box(cream,0,1.32,.56,5.39,.16,.08,moving);
   if(car){
     box(c,-.46,1.82,0,2,.4,1,moving);
     oval(ink,-.32,2.06,0,.62,.49,.48,moving);oval(gold,-.1,2.12,.34,.44,.16,.18,moving);
     box(c,2.87,1.07,0,.78,.4,.81,moving);
     box(ink,3.21,.85,0,.47,.13,1.7,moving);
     box(ink,-2.58,1.89,0,.17,.84,.14,moving);
     box(c,-2.65,2.38,0,.73,.17,1.76,moving);
     if(race)for(let i=0;i<18;i++)for(let j=0;j<2;j++)box((i+j)%2?cream:ink,(i-8.5)*.43,3.98-j*.43,0,.43,.43,.19);
   }else{
     box(c,0,2.18,0,5.35,1.1,1.06,moving);
     box(ink,0,2.84,0,5.63,.22,1.33,moving);
     for(let i=-3;i<=3;i++)box(cream,i*.72,2.18,.58,.56,.72,.12,moving);
     for(const s of sides)box(gold,s*2.74,1.3,0,.13,.38,.54,moving);
   }
   for(const s of sides)for(const u of sides){
     disk(ink,s*1.87,1.05,u*.69,.59,.48,moving);
     disk(gold,s*1.87,1.05,u*.96,.33,.088,moving);
     disk(red,s*1.87,1.05,u*1.02,.185,.06,moving);
   }
   for(const s of sides){post(s*3.9,race?4.24:3.46,.16,ink);oval(gold,s*3.9,race?4.46:3.68,0,.21,.21,.21);}
   motion=(t,f,p)=>{moving.position.set(-.61+1.28*f+.11*Math.sin(t),.035+.025*Math.sin(t*7)+.1*p,0);};break;
 }
 case 'compass':case 'eclipse':case 'coil':{
   const sun=model==='eclipse';
   disk(ink,0,2.69,-.3,2.53,.41);hoop(gold,0,2.69,-.055,2.48,.08);
   for(let i=0;i<48;i++){
     const a=2*pi*i/48;
     box(i%4?cream:gold,2.14*Math.sin(a),2.69+2.14*Math.cos(a),0,.055,i%4?.16:.36,.13).rotation.z=-a;
   }
   if(model==='compass'){
     moving.position.y=2.69;
     for(const s of sides){const needle=b.cylinder(s===1?red:sky,0,.87*s,.18,0,.41,1.76,moving);needle.rotation.z=s<0?pi:0;}
     disk(gold,0,0,.59,.24,.18,moving);
     motion=(t,f)=>moving.rotation.z=Math.sin(t*1.65)*.88*(1-f)+.42;
   }else if(sun){
     disk('#ff9938',0,2.69,.11,1.63,.18);disk('#ffdd71',0,2.69,.24,1.5,.1);
     disk('#343058',0,2.69,.42,day%3===0?1.33:1.45,.19,moving);
     motion=(t,f)=>{moving.position.set((day%2?1:-1)*(1.32+.15*Math.sin(t))*(1-f),day%4*.14,0);};
   }else{
     for(let i=0;i<11;i++)hoop(i%2?gold:red,(i-5)*.26,2.65,.85,.91,.088).rotation.y=1.35;
     box(sky,0,2.65,.86,3,.4,.55,moving);motion=t=>moving.position.x=.7*Math.sin(t*3);
   }
   break;
 }
 case 'dam':case 'goal':case 'loom':case 'go':case 'tv':case 'film':case 'blocks':case 'paint':{
   const sport=model==='goal',water=model==='dam',screen=['tv','film','paint','blocks'].includes(model);
   for(const s of sides)post(3.38*s,4.06,.32,sport?cream:wood);
   box(water?ink:gold,0,4.01,0,7.3,.27,.59);
   box(sport?jade:screen?ink:water?sky:'#d99755',0,2,-.41,6.68,3.88,.28);
   if(sport||model==='go'){
     for(let i=-5;i<=5;i++)box(sport?cream:wood,i*.6,2,-.23,.026,3.68,.032);
     for(let i=-3;i<=3;i++)box(sport?cream:wood,0,2+i*.57,-.19,6.34,.026,.034);
     if(sport){
       oval(cream,0,0,0,.51,.51,.51,moving);disk(ink,0,0,.48,.19,.07,moving);
       motion=(t,f,p)=>moving.position.set(1.82*Math.sin(t),.65+1.75*p+f,1.25-.7*f);
     }else for(let i=0;i<17;i++)disk(i%2?cream:ink,((i*3)%9-4)*.6,2+((i*5)%7-3)*.57,.06,.225,.14,i<11?stand:moving);
   }else if(water){
     for(let j=-2;j<=2;j++){
       box(jade,j*1.28,1.53,0,1.08,2.83,.28,moving);
       for(let i=0;i<5;i++)box(cream,j*1.28,.39+i*.56,.18,.94,.06,.11,moving);
       box(ink,j*1.28,3.26,0,.12,1.41,.18,moving);
       oval('#54bcce',j*1.26,.29,.61,.71,.28,.56);
     }
     motion=(_,f)=>moving.position.y=1.36*f;
   }else if(model==='tv'||model==='film'){
     box('#326881',-.22,2.02,-.16,5.24,3,.18);
     for(let i=0;i<13;i++)box(palette[i%5],(i-6)*.34-.22,2,.09,.24,1.05+.84*Math.cos(i*2),.19,moving);
     for(let i=0;i<3;i++)disk(i?cream:red,2.86,1.2+i*.75,.02,.21,.23);
     if(model==='film')for(const s of sides)for(let i=-8;i<=8;i++)box(cream,i*.36,2+s*1.68,-.12,.21,.14,.09);
     motion=(t,f)=>{moving.scale.y=.78+.21*Math.sin(t*3)+f*.26;moving.position.y=2*(1-moving.scale.y);};
   }else{
     for(let i=0;i<13;i++)for(let j=0;j<7;j++){
       if(model==='blocks'&&j>1+(i*7)%5)continue;
       const k=model==='loom'?i+j%2:model==='paint'?Math.floor(3+2*Math.sin(i*.65+day)+j*.6):i*7+j;
       box(palette[k%6],(i-6)*.475,.46+j*.49,-.088,.46,.47,.21,j>3?moving:stand);
     }
     motion=(_,f,p)=>moving.position.z=.04+.28*p+.12*f;
   }
   break;
 }
 case 'balloon':case 'lander':{
   if(model==='balloon'){
     for(let i=0;i<12;i++){const a=i*pi/6;oval(i%2?red:gold,.89*Math.cos(a),3.13,.89*Math.sin(a),.76,1.93,.76,moving);}
     for(const s of sides)box(wood,.54*s,1.25,0,.061,1.5,.061,moving).rotation.z=-s*.22;
     box(wood,0,.5,0,1.06,.72,.89,moving);box(gold,0,.84,0,1.18,.16,.96,moving);
   }else{
     b.cylinder(gold,0,1.66,0,.96,1.32,1.24,moving);
     b.cylinder(cream,0,2.69,0,.69,.98,.92,moving);
     disk(ink,0,2.72,.81,.43,.24,moving);disk(sky,0,2.72,.96,.33,.09,moving);
     for(const s of sides){
       box(ink,1.4*s,.84,0,.14,2.05,.18,moving).rotation.z=s*.62;
       box(gold,2*s,.12,0,.76,.19,.56,moving);
       box('#324586',s*2.14,2,0,2.22,.17,1.62,moving);
       for(let i=0;i<5;i++)box(sky,s*(1.2+i*.43),2.11,0,.042,.064,1.52,moving);
     }
   }
   motion=(t,f)=>moving.position.y=model==='balloon'?.12+.11*Math.sin(t)+f*1.27:(1-f)*(1.35+.09*Math.cos(t));break;
 }
 case 'weight':case 'pylon':case 'vase':case 'rice':case 'forest':{
   if(model==='weight'){
     box(cream,0,0,0,7,.21,.21,moving);
     for(const s of sides)for(let i=0;i<3;i++)b.cylinder([red,jade,gold][i],s*(2+i*.41),0,0,1-i*.17,1-i*.17,.38,moving).rotation.z=pi/2;
     motion=(t,f,p)=>moving.position.y=1.17+2*f+.27*p+.1*Math.sin(t);
   }else if(model==='vase'){
     const profile=[[0,0],[.96,0],[1,.31],[1.58,1.67],[1.44,2.63],[.63,3.23],[.55,3.86],[.82,4.1],[.67,4.1],[.4,3.93],[0,3.27]];
     b.part(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32),cream,0,0,0,1,1,1,moving);
     for(const [r,y] of [[1.56,1.7],[1.44,2.5],[.57,3.56]])hoop(ink,0,y,0,r,.09,moving).rotation.x=pi/2;
   }else if(model==='pylon'){
     for(const s of sides)box(ink,.71*s,2.37,0,.15,4.92,.26).rotation.z=s*.21;
     for(let i=0;i<5;i++){
       box(gold,0,.72+i*.89,0,3.82-i*.47,.16,.29);
       box(jade,0,1+i*.78,0,2.14-i*.26,.12,.17).rotation.z=(i%2?1:-1)*.55;
     }
   }else for(let i=-5;i<=5;i++){
     const h=2.48+Math.sin(i*3.7+day)*.96;
     post(i*.69,h,.135,model==='rice'?jade:wood);
     if(model==='rice')for(let j=0;j<7;j++)oval(gold,i*.69+j*.06,h+.58-j*.104,.12,.115,.21,.1,moving);
     else b.cylinder(i%2?jade:'#79b66a',i*.69,h,0,0,.96,2.51,moving);
   }
   break;
 }
 default:stand.removeFromParent();return landmark(b,model==='boat'?'ship':model==='bell'?'bells':model);
 }
 batch(stand);batch(moving);return {stand,moving,motion};
}
