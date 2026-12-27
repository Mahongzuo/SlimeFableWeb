// Original mechanical toys. Their proportions and movements are fictional.
import * as T from 'three';
import type {Stage} from '../level/stage';
import {batch,workbench} from './jan01-chapter';
import {exhibits,type Model} from '../../content/august-journal';

const navy='#203654',milk='#fff0c9',brass='#ffc45d',jade='#22958a',aqua='#79ded4',red='#df5742',oak='#844331';
export function centerpiece(stage:Stage,model:Model,n:number){
 const b=workbench(stage),{root,fixed,box,oval,cylinder,part}=b,rotor=b.group(),body=b.group();
 root.name='august-'+model;root.userData.walkThrough=true;
 const accent=[red,'#4683bf','#dc7b32',jade,'#995198'][n%5];
 const hoop=(c:string,x:number,y:number,z:number,r:number,w:number,g=fixed)=>part(new T.TorusGeometry(r,w,8,40),c,x,y,z,1,1,1,g);
 const wheel=(x:number,y:number,r:number,z:number)=>{
   hoop(navy,x,y,z,r*.77,r*.23);
   oval(milk,x,y,z,r*.59,r*.59,r*.17);
   oval(brass,x,y,z+r*.16,r*.23,r*.23,r*.12);
 };
 const pair=[-1,1];
 cylinder(navy,0,.09,0,2.95,3.05,.18);
 cylinder(brass,0,.225,0,2.93,2.95,.09);
 cylinder(jade,0,.33,0,2.8,2.88,.12);
 const pedestal=(x:number,h:number)=>{
   box(oak,x,.37+h/2,0,.26,h,.32);box(brass,x,.53,0,.36,.28,.42);box(brass,x,h+.26,0,.33,.19,.39);
 };
 const blades=(count:number,r:number)=>{
   for(let i=0;i<count;i++){
     const t=i*Math.PI*2/count;
     oval(i%2?milk:accent,Math.sin(t)*r*.61,Math.cos(t)*r*.61,0,.17*r,.53*r,.095,rotor).rotation.z=-t-.2;
   }
   oval(brass,0,0,.14,.28,.28,.16,rotor);
 };
 switch(model){
 case 'sun':case 'moon':case 'satellite':case 'coil':{
   const science=model==='coil',planet=model==='satellite';
   const c=model==='sun'?brass:science?red:aqua;
   hoop(navy,0,2.4,0,1.92,.11);hoop(brass,0,2.4,.1,1.87,.044);
   for(let i=0;i<24;i++){
     const t=i*Math.PI/12;
     box(i%3?milk:brass,1.71*Math.sin(t),2.4+1.71*Math.cos(t),.1,.047,i%3?.13:.26,.07).rotation.z=-t;
   }
   if(science){
     for(const s of pair){
       cylinder(navy,s*.81,1.93,.21,.34,.34,2.7);
       for(let i=0;i<8;i++)hoop(s>0?red:brass,s*.81,1.14+i*.23,.21,.43,.091).rotation.x=Math.PI/2;
     }
     rotor.position.set(0,3.47,.49);blades(4,.51);
   }else{
     oval(c,0,2.4,.23,1.18,1.18,1.18);
     if(model==='moon')for(let i=0;i<6;i++){
       const t=i*2.4;oval('#56aea8',.72*Math.cos(t),2.4+.72*Math.sin(t),1.13,.12+i*.023,.13,.1);
     }
     rotor.position.set(0,2.4,1.54);
     if(planet){
       box(milk,0,1.25,0,.56,.65,.52,rotor);
       for(const s of pair){
         box(navy,s*.88,1.25,0,1.15,.55,.13,rotor);
         for(let i=0;i<4;i++)box('#4562a8',s*(.47+i*.27),1.25,.08,.235,.46,.04,rotor);
       }
     }else{
       box(brass,.74,0,0,1.57,.095,.095,rotor);
       oval(navy,1.25,0,.16,.61,.61,.12,rotor);
       hoop(milk,1.25,0,.16,.62,.027,rotor);
     }
   }
   for(const s of pair)pedestal(s*1.36,.78);
   break;
 }
 case 'car':case 'train':{
   const rail=model==='train';
   box(navy,0,.72,0,4.56,.22,1.32);
   box(accent,0,1.08,0,4.38,.63,1.22);
   if(rail){
     box(milk,0,1.67,0,4.3,.65,1.19);
     box(navy,0,2.06,0,4.42,.14,1.31);
     for(let j=0;j<7;j++)box(navy,j*.58-1.74,1.68,.61,.46,.42,.06);
     cylinder(navy,1.64,2.39,0,.26,.17,.53);
     cylinder(brass,1.64,2.71,0,.3,.3,.12);
     for(let j=0;j<3;j++)oval(milk,1.52-j*.35,2.99+j*.34,0,.16+.12*j,.15+.08*j,.25,body);
     for(let j=-2;j<=2;j++)wheel(j*.86,.77,.38,.72);
   }else{
     oval(accent,.27,1.24,0,2.2,.42,.61);
     oval(navy,-.48,1.64,0,.88,.54,.49);
     oval(milk,-.41,1.92,0,.51,.46,.45);
     oval(navy,-.25,1.91,.22,.43,.18,.3);
     for(const s of pair){
       wheel(s*1.49,.96,.57,.73);box(milk,s*1.88,1.48,0,.09,.54,.84);
       for(let i=0;i<5;i++)for(let j=0;j<3;j++)box((i+j)%2?milk:navy,s*(2.5-i*.22),2.74+j*.22,-.76,.22,.22,.075);
       pedestal(s*2.5,2.34);
     }
     box(accent,-1.94,1.8,0,.56,.13,1.79);box(milk,2.19,1.22,0,.38,.13,1.71);
     oval(milk,0,1.1,.632,.4,.31,.06);
   }
   break;
 }
 case 'plane':case 'ship':case 'rocket':{
   if(model==='rocket'){
     cylinder(milk,0,2.02,0,.61,.61,2.37,body);cylinder(accent,0,3.79,0,.025,.61,1.17,body);
     cylinder(navy,0,.76,0,.48,.54,.23,body);cylinder(brass,0,1.13,0,.635,.635,.16,body);
     for(const s of pair)box(accent,s*.79,1.19,0,.47,1.27,.35,body).rotation.z=s*.4;
     hoop(brass,0,2.47,.63,.32,.064,body);oval(navy,0,2.47,.62,.3,.3,.09,body);
   }else if(model==='plane'){
     pedestal(0,1.32);
     oval(milk,0,2.08,0,2.25,.55,.58,body);
     box(accent,0,2.01,0,.91,.125,4.65,body).rotation.y=-.13;
     box(accent,-1.87,2.47,0,.66,.94,.16,body).rotation.z=.36;
     oval(navy,1.21,2.41,0,.62,.28,.45,body);
     for(let i=0;i<5;i++)oval(navy,-1+i*.34,2.25,.52,.089,.103,.06,body);
     rotor.position.set(2.23,2.09,0);rotor.rotation.y=Math.PI/2;blades(3,.77);
   }else{
     oval(navy,0,.88,0,2.63,.56,.79);box(accent,0,1.18,0,4.44,.24,1.29);
     box(milk,-.35,1.65,0,2.52,.71,1.08);box(brass,-.35,2.07,0,2.75,.13,1.22);
     for(let i=0;i<6;i++)box(navy,-1.37+i*.4,1.73,.55,.27,.32,.08);
     for(const s of pair){cylinder(red,s*.49-.35,2.47,0,.24,.24,.68);cylinder(navy,s*.49-.35,2.89,0,.27,.27,.16);}
     for(let i=0;i<7;i++)oval(aqua,-2.4+i*.8,.51,.75,.45,.16,.41,body);
   }
   break;
 }
 case 'flask':case 'bell':case 'arch':case 'bridge':case 'stage':{
   for(const s of pair){
     pedestal(s*2,3.28);
     if(model==='stage')for(let j=0;j<4;j++)oval(j%2?red:'#b33736',s*(1.52+j*.23),1.94,.25,.22,1.55,.34);
     if(model==='bridge')for(let j=0;j<7;j++){
       const h=.31+1.86*(j/6)**2;
       box(milk,s*(.12+j*.302),1.15+h/2,0,.049,h,.063);
       oval(brass,s*(.12+j*.302),1.15+h,0,.118,.118,.118);
     }
   }
   if(model==='bridge')box(red,0,1.02,0,5.41,.29,1.12);
   else{
     box(model==='bell'?oak:accent,0,3.73,0,4.84,.27,.82);box(navy,0,3.94,0,5.14,.16,1.1);
     if(model==='flask'){
       oval('#62b6be',0,1.61,0,1.19,1.16,1.19);cylinder(aqua,0,2.76,0,.45,.51,.96);
       cylinder(brass,0,3.28,0,.59,.59,.12);oval(milk,-.54,2.14,.89,.17,.28,.09);
       for(let i=0;i<4;i++)oval(milk,.24*Math.sin(i*3),1.2+i*.26,1.15,.09,.09,.09,body);
     }else if(model==='bell'){
       cylinder(brass,0,2.36,0,.55,1.05,1.68,body);cylinder(oak,0,1.51,0,1.11,1.17,.19,body);
       hoop(brass,0,3.32,0,.26,.081,body);oval(navy,0,1.2,0,.24,.3,.24,body);
     }else{
       for(let j=0;j<9;j++)oval(brass,-1.8+j*.45,3.39,.18,.11,.16,.11);
       if(model==='stage'){cylinder(red,0,1.13,0,.8,.8,1.08);cylinder(milk,0,1.76,0,.84,.84,.18);}
       else for(const s of pair)box(jade,s*.91,1.87,0,1.72,2.94,.18,body).rotation.y=s*.43;
     }
   }
   break;
 }
 case 'press':case 'book':case 'pen':{
   for(const s of pair){
     const g=b.group();g.position.set(s*1.08,1.74,0);g.rotation.y=-s*.22;
     box(accent,0,0,0,2.19,2.8,.22,g);box(milk,0,.04,.16,2.01,2.55,.22,g);
     for(let i=0;i<8;i++)box(i?navy:red,-.15*(i%3),1-i*.275,.287,1.65-.29*(i%3),i?.046:.135,.03,g);
     batch(g);
   }
   if(model==='press'){
     box(oak,0,3.4,0,4.68,.24,.82);box(navy,0,3.83,0,.32,.64,.44);
     box(red,0,3.06,.67,3.07,.38,.43,body);rotor.position.set(0,3.8,.39);blades(4,.58);
   }else{
     box(navy,1.76,1.97,.87,.26,3.13,.27,body).rotation.z=-.38;
     box(brass,1.17,.5,.87,.21,.23,.21,body).rotation.z=-.38;
   }
   break;
 }
 case 'camera':case 'screen':case 'film':case 'radio':{
   box(oak,0,1.69,0,4.24,2.4,1.21);box(brass,0,1.69,.63,4.03,2.19,.12);
   box(navy,-.46,1.7,.72,2.79,1.94,.14);
   if(model==='camera'||model==='film'){
     for(const s of pair)wheel(s*.95,3.47,.79,.08);
     hoop(milk,-.46,1.7,.9,.81,.11);oval('#395779',-.46,1.7,.9,.63,.63,.24);
     oval(aqua,-.68,1.9,1.12,.14,.14,.03);
   }else{
     for(let j=0;j<9;j++)box([aqua,brass,accent][j%3],-1.62+j*.29,1.68,.832,.21,model==='radio'?.66+.58*Math.cos(j*3):1.77,.072,body);
     for(const s of pair)box(navy,s*.58,3.37,0,.066,1.71,.066).rotation.z=-s*.78;
   }
   for(const s of pair)wheel(1.47,1.72+s*.48,.36,.76);
   break;
 }
 default:{
   const plant=model==='tree'||model==='flower';
   pedestal(0,1.9);rotor.position.set(0,2.55,.46);
   if(model==='tree'){
     for(let i=0;i<11;i++)oval([jade,'#82b850','#b7d771'][i%3],Math.sin(i*2.4)*1.31,2.9+Math.cos(i*2.4)*.8,(i%4)*.24-.45,.86,.95,.81);
     for(let i=0;i<7;i++)oval(brass,Math.sin(i*2.6)*1.4,2.7+Math.cos(i*2.6),1.02,.16,.16,.15,body);
   }else if(model==='scope'){
     cylinder(navy,0,2.64,0,.66,.42,3.12,body).rotation.z=-1;
     cylinder(brass,1.36,3.51,0,.74,.74,.24,body).rotation.z=-1;
     hoop(brass,0,2.06,.67,.59,.085);
   }else if(model==='ball'||model==='podium'){
     for(let i=0;i<3;i++)box([jade,red,'#5379a2'][i],(i-1)*1.39,[.86,1.12,.73][i],0,1.37,[.94,1.46,.68][i],1.47);
     oval(brass,0,2.82,0,.95,.95,.95,body);
     for(const r of [-.84,0,.84])hoop(navy,0,2.82,0,.95,.028,body).rotation.y=r;
     hoop(milk,0,2.82,0,.96,.032,body).rotation.x=1.56;
   }else{
     blades(model==='turbine'?3:8,1.57);
     if(!plant&&model!=='turbine')hoop(brass,0,2.55,.42,1.81,.12);
   }
 }
 }
 batch(fixed);batch(body);batch(rotor);
 return {root,animate(t:number,progress:number,finish:number){
   const lift=Math.min(1,finish),sweep=Math.sin(lift*Math.PI);
   rotor.rotation.z=t*(model==='turbine'?1.3:model==='moon'||model==='sun'?.32:.57)+progress*2.7;
   body.position.y=model==='rocket'?lift*1.14:model==='press'?-.3*sweep:.076*Math.sin(2.6*t);
   if(model==='plane')rotor.position.y=2.09+body.position.y;
   if(model==='bell')body.rotation.z=.14*sweep*Math.sin(16*t);
   root.rotation.y=(model==='plane'||model==='car'||model==='ship'?-.32:.08)+.12*Math.sin(t*.7)+sweep*.39;
 }};
}

export function summerTable(stage:Stage,day:string){
 const n=+day.slice(2),obj=centerpiece(stage,exhibits[n-1][3],n);
 obj.root.position.set(0,.035,-1.04);obj.root.scale.setScalar(.77);
 const spots=[-1.24,1.24,0].map((x,i)=>new T.Vector3(x,1.2+i*.34,-.48));
 const gems=spots.map(p=>{const gem=new T.Mesh(new T.OctahedronGeometry(.19),stage.toon(brass));gem.position.copy(p);gem.position.z+=1.08;stage.scene.add(gem);return gem;});
 return {destination:(i:number)=>gems[i].position,passed:()=>true,
 update(t:number,progress:number,finish:number){
   obj.animate(t,progress,finish);
   gems.forEach((g,i)=>{g.visible=progress*3>=i+.8;g.rotation.y=t*2;});
 }};
}
