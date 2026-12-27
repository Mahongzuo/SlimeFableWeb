// Miniature props are fictional. Reuse the workshop carpentry for shared historic sets.
import * as T from 'three';
import {batch,workbench} from './jan01-chapter';
import {landmark} from './january-chapters';
import type {MaySpec} from '../../content/may-six';

const navy='#21395d',ink='#32273a',gold='#ffc75b',ivory='#fff1cb',red='#c94742',jade='#17867a',sky='#7dd7e0';
export function mayModel(b:ReturnType<typeof workbench>,spec:MaySpec){
 const m=spec.model,n=+spec.day;
 const custom='satellite eclipse camera bird car racer train rover tractor clock radio post obelisk pagoda grove reactor capsule cup lantern drum loom'.split(' ');
 if(!custom.includes(m))return landmark(b,m);
 const stand=b.group(),moving=b.group(stand);
 const bar=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,parent=stand)=>b.box(c,x,y,z,w,h,d,parent);
 const oval=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,parent=stand)=>b.oval(c,x,y,z,w,h,d,parent);
 const drum=(y:number,r:number,h:number,c:string,top=r,parent=stand)=>b.cylinder(c,0,y,0,top,r,h,parent);
 const ring=(x:number,y:number,z:number,r:number,c:string,parent=stand,t=.056)=>b.part(new T.TorusGeometry(r,t,8,48),c,x,y,z,1,1,1,parent);
 const accent=[red,jade,'#536fc4','#ec7940','#955884'][n%5];
 let motion:(time:number,finish:number,progress:number)=>void=()=>{};
 switch(m){
 case 'satellite':
   moving.position.y=2.4;
   bar(0,0,0,1.36,1.42,1.12,gold,moving);
   for(const k of [-1,1]){
     bar(k*1.75,0,0,2.14,.13,.18,ivory,moving);
     bar(k*2.24,0,.15,2.5,1.57,.16,navy,moving);
     for(let i=0;i<5;i++)for(let j=-1;j<=1;j++)bar(k*(1.29+i*.47),j*.48,.25,.425,.42,.06,(i+j)%2?'#537ed0':'#375799',moving);
   }
   drum(.97,.18,.6,ivory,.92,moving);drum(1.43,.04,.53,ink,.04,moving);
   oval(0,1.74,0,.12,.12,.12,red,moving);ring(0,0,.6,.43,ivory,moving);
   oval(0,0,.57,.37,.37,.19,navy,moving);
   motion=(t,f)=>{moving.position.y=2.36+.15*Math.sin(t)+f;moving.rotation.z=Math.sin(t*.68)*.16;moving.scale.x=.74+.26*f;};break;
 case 'eclipse':case 'clock':{
   const clock=m==='clock',lunar=n===530||n===506||n===508||n===510||n===524||n===528;
   if(clock){bar(0,2.3,0,2.86,4.6,1.4,'#a65e3c');drum(5.5,2.15,1.9,navy,0);for(const k of [-1,1])bar(1.32*k,2,.76,.14,4,.18,gold);}
   else{drum(.2,1.52,.4,navy,1.4);drum(.61,.61,.45,gold,.4);ring(0,2.56,0,1.96,sky);}
   oval(0,2.56,.78,1.36,1.36,.1,clock?ivory:lunar?'#ef9375':gold);
   ring(0,2.56,.83,1.4,gold);
   for(let i=0;i<24;i++){
     const a=i*Math.PI/12,r=clock?1.18:1.64;
     bar(Math.sin(a)*r,2.56+Math.cos(a)*r,.92,.066,i%2?.11:.26,.08,clock?ink:ivory).rotation.z=-a;
   }
   moving.position.set(0,2.56,1.08);
   if(clock){bar(0,.48,0,.08,1,.09,navy,moving);bar(.34,0,.11,.81,.13,.1,ink,moving);motion=(t,f)=>moving.rotation.z=-.2*t-f*5;}
   else{oval(0,0,0,1.28,1.28,.13,'#192440',moving);motion=(t,f,p)=>{moving.position.x=(1-f)*(-1.4+p+.14*Math.sin(t));moving.position.y=2.56+([503,527,530].includes(n)?0:.5);};}
   break;
 }
 case 'camera':
   for(const k of [-1,1])bar(k*.88,.78,0,.14,1.86,.18,ink).rotation.z=k*.49;
   bar(0,2.49,0,3.9,2.25,1.16,navy);bar(0,3.41,.1,4.1,.41,1.32,ivory);
   bar(-1.14,3.78,0,.61,.27,.52,red);bar(.2,3.85,0,1,.48,.82,ink);
   for(let i=0;i<4;i++)ring(0,2.37,.67+i*.16,.89-i*.108,i%2?gold:ink,stand,.1);
   oval(0,2.37,1.13,.54,.54,.16,jade);oval(-.19,2.57,1.31,.13,.13,.045,ivory,moving);
   motion=(t,f)=>moving.scale.setScalar(1+.13*Math.sin(t)+.43*Math.sin(Math.PI*f));break;
 case 'bird':
   oval(0,1.88,0,.87,1.41,.7,jade,moving);oval(.49,3,0,.7,.7,.62,navy,moving);
   oval(1.24,3,0,.47,.18,.3,gold,moving);oval(.71,3.14,.58,.09,.12,.08,ivory,moving);
   for(const k of [-1,1])for(let j=0;j<5;j++)oval(k*(.7+j*.4),2.6-j*.18,-.16,.3,.92,.28,j%2?sky:jade,moving).rotation.z=-k*.7;
   motion=(t,f)=>{moving.rotation.z=.1*Math.sin(t);moving.position.y=1.7*f;};break;
 case 'racer':case 'car':case 'train':case 'rover':case 'tractor':{
   const race=m==='racer',rail=m==='train',mars=m==='rover',farm=m==='tractor';
   bar(0,.94,0,4.84,.68,1.33,mars?ivory:rail?sky:accent,moving);
   bar(-.29,1.52,0,rail?4.07:race?1.02:1.87,race?.49:.96,1.09,navy,moving);
   if(!race)for(let i=0;i<(rail?6:3);i++)bar((rail?-1.95:-.9)+i*.63,1.67,.57,.48,.5,.08,sky,moving);
   for(const k of [-1,1]){
     const r=farm&&k<0?.75:.5;
     for(const z of [-.74,.74]){oval(k*1.49,.54,z,r,r,.27,ink,moving);oval(k*1.49,.54,z*1.32,r*.52,r*.52,.1,gold,moving);}
   }
   if(race){
     bar(-2.12,1.64,0,.12,.79,.24,ink,moving);bar(-2.12,2.06,0,.65,.11,1.62,navy,moving);
     oval(-.23,1.92,0,.36,.38,.37,gold,moving);
     for(const side of [-1,1]){
       bar(side*3.15,1.59,-.72,.14,3.18,.18,navy);
       bar(side*3.15,.16,-.72,.44,.32,.43,gold);
     }
     for(let i=0;i<18;i++)for(let j=0;j<2;j++)bar((i-8.5)*.36,3.36+j*.36,-.72,.36,.36,.12,(i+j)%2?ink:ivory);
   }
   if(mars||farm){bar(-.81,2.41,0,.12,1.2,.14,ink,moving);bar(-.81,3.1,0,.87,.26,.41,gold,moving);}
   bar(2.45,.96,.39,.13,.25,.31,ivory,moving);
   motion=(t,f,p)=>{moving.position.x=-.75+.9*p+1.5*f;moving.position.y=.046*Math.abs(Math.sin(t*6));};break;
 }
 case 'grove':
   for(let i=-2;i<=2;i++){
     const h=1.6+.34*((i+n)%4);
     bar(i*1.3,h/2,0,.22,h,.26,'#80412a');
     for(let j=-1;j<=1;j++)oval(i*1.3+j*.48,h+(j?0:.61),0,.78,.95,.72,(i+j)%2?jade:'#85b85d');
     for(let j=0;j<6;j++)oval(i*1.3+.82*Math.sin(j*1.9),h+.68*Math.cos(j*2),.7,.12,.13,.14,j%2?gold:'#ff9f9a',moving);
   }
   motion=(t,f)=>moving.position.y=.045*Math.sin(t)+f*1.27;break;
 case 'pagoda':case 'obelisk':
   for(let i=0;i<3;i++)bar(0,.18+i*.36,0,4.3-i*.64,.36,2.5-i*.38,ivory);
   if(m==='obelisk'){bar(0,3.02,0,1.36,3.88,1,ivory);bar(0,3.38,.53,.52,2.17,.09,gold);bar(0,5.08,0,1.5,.24,1.12,ivory);}
   else for(let i=0;i<4;i++){const r=1.32-i*.2;drum(1.44+i*.95,r,.72,red);drum(1.915+i*.95,r+.44,.23,navy,r-.21);}
   break;
 case 'reactor':case 'capsule':
   drum(.76,1.63,1.52,ivory,1.04);drum(1.64,1.09,.22,accent);drum(2.09,1,.68,navy,1.35);
   if(m==='reactor')drum(2.56,1.37,.26,ivory,1.46);
   else{for(const k of [-1,1])bar(k*.65,3,0,.05,2,.06,ivory,moving).rotation.z=-k*.53;
     oval(0,4,0,1.98,.75,.97,red,moving);}
   for(let i=0;i<5;i++)oval(Math.sin(i-2),2.84+i*.32,0,.23,.21,.24,sky,moving);
   motion=(t,f)=>moving.position.y=.21*Math.sin(t)+f*.46;break;
 default:{
   const pole=m==='radio',post=m==='post',loom=m==='loom',cup=m==='cup',lamp=m==='lantern';
   drum(.21,1.52,.42,navy,1.35);drum(.63,.7,.42,gold,.4);
   if(pole){drum(2.34,.44,3,navy,.09);oval(0,4,0,.22,.22,.22,red);
     for(let i=1;i<=3;i++)ring(0,3.4,.3,i*.54,sky,moving);motion=(t,f)=>moving.scale.x=.82+.18*Math.sin(t*3)+f*.14;}
   else if(loom){for(const k of [-1,1])bar(k*2,2,0,.23,4,.32,ink);
     for(let i=0;i<17;i++)bar((i-8)*.22,2.1,0,.16,3.3,.1,i%2?jade:gold);
     for(let i=0;i<8;i++)bar(0,.66+i*.4,.08,3.74,.17,.08,i%3?red:navy);
     bar(0,2,.38,4.32,.29,.37,ivory,moving);motion=t=>moving.position.y=1.38*Math.sin(t*1.6);}
   else{drum(2,post?1:cup?.38:1.21,2.32,post?red:cup?gold:lamp?sky:accent,cup?1.45:post?1:1.21);
     drum(3.26,post?1.16:1.48,.2,gold);
     if(post)bar(0,2.63,1,1.21,.22,.19,ink);
     if(lamp||cup)ring(0,lamp?3.43:2.5,0,lamp?.61:1.62,navy);
     if(m==='drum')for(const k of [-1,1])bar(k*.8,3.88,0,.11,1.51,.12,ink,moving).rotation.z=k*-.84;
     motion=t=>moving.position.y=.24*Math.sin(t*5);}
 }
 }
 batch(stand);batch(moving);return {stand,moving,motion};
}
