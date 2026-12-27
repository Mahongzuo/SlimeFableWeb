// Miniatures are fictional paper theatre props, not reconstructions.
import * as T from 'three';
import type {Stage} from '../level/stage';
import {workbench,batch} from './jan01-chapter';
import type {Page} from '../../content/november-book';

export function exhibit(stage:Stage,page:Page){
 const {root,fixed,group,box,oval,cylinder,part}=workbench(stage);
 const {day,gate,model}=page;
 const ink='#273853',blue='#3c87a1',gold='#ffbd50',paper='#fff1cc',wood='#884535';
 const red=['#d6553b','#e37243','#ba4351','#d1532a'][(day+gate)%4];
 const green=['#259286','#227580','#497b81','#488676'][(day*3+gate)%4];
 const moving=group();
 const b=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,p=fixed)=>box(c,x,y,z,w,h,d,p);
 const o=(c:string,x:number,y:number,z:number,w:number,h=w,d=w,p=fixed)=>oval(c,x,y,z,w,h,d,p);
 const ring=(c:string,x:number,y:number,z:number,r:number,tube:number,p=fixed)=>part(new T.TorusGeometry(r,tube,8,40),c,x,y,z,1,1,1,p);
 const post=(c:string,x:number,y:number,z:number,r:number,h:number,p=fixed)=>cylinder(c,x,y,z,r,r,h,p);
 const halves=[-1,1];
 const pi=Math.PI;
 const pivot=(y:number,z=0)=>moving.position.set(0,y,z);
 const window=(x:number,y:number,z:number)=>{b(ink,x,y,z,.43,.64,.08);b(gold,x,y,z+.06,.32,.53,.055);b(wood,x,y,z+.105,.035,.55,.04);};
 switch(model){
 case 'house':case 'stage':case 'hall':case 'arch':case 'bridge':case 'dam':{
   const spans=model==='bridge'||model==='dam',arch=model==='arch',show=model==='stage';
   b(wood,0,.15,0,5,.3,1.78);b(paper,0,.37,0,4.73,.14,1.64);
   if(!spans){
     b(show?gold:green,0,1.48,-.38,4.08,2.08,.62);
     for(const s of halves){
       for(const x of [1.04,1.92]){
         post(arch?paper:red,s*x,1.44,.48,.14,2);post(gold,s*x,.56,.48,.2,.22);
       }
       window(s*1.47,1.54,-.045);
       b(arch?paper:ink,s*1.12,2.9,0,2.65,.26,1.9).rotation.z=-s*.28;
       for(let i=0;i<5;i++)b(arch?gold:green,s*1.12,3.04,-.79+i*.4,2.64,.085,.082).rotation.z=-s*.28;
       o(red,s*2.22,2.08,.66,.19,.27,.19);post(gold,s*2.22,2.12,.66,.045,.97);
     }
     b(wood,0,2.42,.18,4.9,.18,1.65);
     ring(gold,0,1.47,.05,.79,.075);
     pivot(1.47,.2);o(show?ink:paper,0,0,0,.39,.4,.1,moving);
     for(let i=0;i<8;i++)o(red,.48*Math.sin(i*pi/4),.48*Math.cos(i*pi/4),0,.09,.09,.08,moving);
   }else{
     for(const s of halves){
       for(const z of [-.55,.55])b(red,1.53*s,1.75,z,.26,2.62,.22);
       for(const y of [2.28,2.87])b(gold,s*1.53,y,0,.22,.14,1.05);
     }
     b(ink,0,1,0,5.7,.27,1.45);
     for(let i=-6;i<=6;i++){
       const h=model==='dam'?1.21:.42+1.25*(i/6)**2;
       b(model==='dam'?blue:paper,i*.23,1.14+h*.5,.51,model==='dam'?.215:.047,h,.08);
       o(gold,i*.23,1.14+h,.51,.088);
     }
     pivot(1.31,.46);b(red,0,0,0,.7,.3,.41,moving);b(paper,0,.2,0,.45,.14,.35,moving);
   }
   break;
 }
 case 'ship':case 'sub':case 'plane':case 'car':case 'rover':{
   const air=model==='plane',land=model==='car'||model==='rover';
   pivot(land?.86:1.22);
   o(air?paper:land?green:blue,0,0,0,2.36,.6,.74,moving);
   if(air){
     b(blue,-1.59,.63,0,.5,1.07,.14,moving).rotation.z=.4;
     for(const s of halves){
       b(red,0,0,s*1.36,.78,.14,2.1,moving).rotation.y=-s*.32;
       o(ink,.25,-.22,s*1.44,.61,.3,.3,moving);
     }
   }else{
     b(paper,-.21,.63,0,2.4,.55,.97,moving);
     if(!land){
       post(red,-.66,1.26,0,.29,.78,moving);post(ink,-.66,1.66,0,.32,.14,moving);
       post(gold,.42,1.36,0,.07,1.13,moving);b(ink,.42,1.78,0,.87,.086,.08,moving);
     }else for(const x of [-1.32,0,1.32])for(const s of halves){
       o(ink,x,-.36,s*.63,.48,.48,.23,moving);o(gold,x,-.36,s*.84,.26,.26,.06,moving);
     }
   }
   for(let i=-2;i<=2;i++)o(ink,i*.42,air?.18:.67,air?.69:.49,.14,.13,.08,moving);
   break;
 }
 case 'rocket':case 'capsule':{
   const tall=model==='rocket';
   pivot(.28);const h=tall?2.85:1.53;
   cylinder(paper,0,h/2,0,tall?.43:.66,tall?.45:1.05,h,moving);
   cylinder(red,0,h+.39,0,.06,tall?.43:.66,.78,moving);
   post(ink,0,.06,0,tall?.5:1.16,.26,moving);
   for(const s of halves){
     if(tall){post(blue,s*.69,.72,0,.22,1.44,moving);cylinder(gold,s*.69,1.71,0,.02,.22,.54,moving);}
     else o(gold,s*.58,.9,.68,.18,.18,.13,moving);
   }
   ring(gold,0,h*.68,tall?.43:.86,.24,.06,moving);o(blue,0,h*.68,tall?.43:.86,.22,.22,.09,moving);
   break;
 }
 case 'satellite':case 'station':case 'chip':{
   pivot(1.88);const chip=model==='chip';
   b(chip?ink:paper,0,0,0,1.46,1.5,1.06,moving);
   if(chip){
     b(green,0,0,.59,1.13,1.15,.14,moving);
     for(let i=-2;i<=2;i++)for(const s of halves){
       b(gold,i*.27,s*.91,.03,.13,.44,.22,moving);b(gold,s*.91,i*.27,.03,.44,.13,.22,moving);
     }
   }else for(const s of halves){
     b(gold,s*1.44,0,0,1.62,.12,.15,moving);
     b(ink,s*1.78,0,0,1.66,1.54,.11,moving);
     for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)b((i+j)%2?blue:'#668bc1',s*1.78+i*.52,j*.48,.087,.465,.43,.055,moving);
     if(model==='station')post(red,0,s*.94,0,.4,.42,moving);
   }
   ring(gold,0,0,.72,.43,.075,moving);o(blue,0,0,.72,.37,.37,.13,moving);
   break;
 }
 case 'orbit':case 'stars':case 'balloon':case 'ball':{
   pivot(2.1);const balloon=model==='balloon';
   if(balloon){
     b(wood,0,-1.59,0,.76,.45,.66,moving);
     for(const s of halves)b(gold,s*.45,-1.12,0,.055,.76,.07,moving).rotation.z=-s*.36;
     for(let i=0;i<10;i++)o(i%2?red:gold,.69*Math.cos(i*pi/5),.19,.69*Math.sin(i*pi/5),.45,1.34,.45,moving);
   }else{
     o(model==='ball'?paper:blue,0,0,0,1.08,1.08,1.08,moving);
     for(let i=0;i<3;i++){
       const r=ring(i===1?red:gold,0,0,0,model==='ball'?1.085:1.63+i*.21,.055,moving);
       r.rotation.set(1.08,.4,i);r.rotateY(i*1.08);
     }
     if(model!=='ball')for(let i=0;i<12;i++)o(gold,2.14*Math.sin(i*pi/6),1.64*Math.cos(i*pi/6),.09,.104,.104,.104,moving);
   }break;
 }
 case 'book':case 'strings':{
   const lute=model==='strings';
   pivot(1.48);for(const s of halves){
     const angle=-s*.18;
     b(lute?wood:red,s*1.02,0,0,2.11,2.64,.23,moving).rotation.y=angle;
     b(lute?ink:paper,s*.99,0,.17,1.94,2.45,.17,moving).rotation.y=angle;
     for(let i=-3;i<=3;i++)b(lute?gold:i===3?red:green,s*.94,i*.27,.297,lute?1.85:i===3?.87:1.44,lute?.028:.063,.04,moving).rotation.y=angle;
   }
   post(gold,0,0,-.02,.12,2.77,moving);
   break;
 }
 case 'radio':case 'dice':{
   const dice=model==='dice';pivot(1.52);
   if(dice)for(const s of halves){
     b(s>0?paper:red,s*1.03,s*.32,0,1.78,1.78,1.78,moving);
     for(const x of [-1,0,1])for(const y of halves)o(ink,s*1.03+x*.54,s*.32+y*.41,.9,.14,.14,.05,moving);
   }else{
     b(wood,0,0,0,3.89,2.38,1.42,moving);b(paper,0,0,.73,3.56,2.1,.08,moving);
     b(ink,-.47,0,.81,2.32,1.8,.12,moving);o(blue,-.47,0,.89,1.05,.79,.17,moving);
     for(const s of halves){o(red,1.24,s*.53,.86,.26,.26,.16,moving);b(ink,s*.49,1.66,0,.07,1.54,.065,moving).rotation.z=-s*.7;}
   }break;
 }
 case 'dish':case 'horn':case 'bell':{
   post(wood,0,1.15,0,.19,2.23);post(gold,0,.24,0,.84,.42);
   pivot(2.31);
   const bell=model==='bell';
   cylinder(bell?gold:paper,0,0,0,bell?.52:1.62,bell?1.15:.32,1.53,moving);
   post(bell?red:gold,0,bell?-.74:.74,0,bell?1.23:1.68,.14,moving);
   post(ink,0,.88,0,.074,1.3,moving);o(red,0,1.5,0,.185,.185,.185,moving);
   if(!bell)post(ink,0,.82,0,1.49,.033,moving);
   if(model==='horn')ring(gold,-.78,-.79,.22,.77,.174,moving);
   break;
 }
 case 'lab':case 'pond':{
   pivot(1.02);post(blue,0,-.72,0,2.28,.4);
   for(let i=-1;i<=1;i++){
     const x=i*1.37,y=i===0?.65:0;
     if(model==='lab'){
       o(i?green:red,x,y,0,.64,.81,.64,moving);post(paper,x,y+.94,0,.21,.8,moving);post(gold,x,y+1.38,0,.28,.14,moving);
     }else{
       o(green,x,.59,.12,.87,.14,.67);
       for(let j=0;j<7;j++)o(j%2?paper:red,x+.4*Math.cos(j*.898),y*.44-.08,.44*Math.sin(j*.898),.29,.5,.28,moving);
       o(gold,x,y*.44+.26,0,.27,.25,.27,moving);
     }
   }break;
 }
 }
 // Enamel studs, brass foot and fluted inlay tie the miniature to the binding.
 const height=gate===4?.25:.19;
 post(ink,0,-.075,0,1.77,height);
 post(gold,0,.067,0,1.65,.078);
 post(green,0,.145,0,1.58,.078);
 for(let i=0;i<18;i++){
   const a=i*pi/9;
   o(i%3?paper:gold,1.38*Math.cos(a),.208,1.38*Math.sin(a),.057,.044,.057);
 }
 if(gate===4){
   for(let i=0;i<12;i++){
     const a=i*pi/6;
     const tile=b(i%3?green:gold,2.67*Math.sin(a),-.272,2.67*Math.cos(a),.11,.095,.46);
     tile.rotation.y=a;
   }
 }
 const base=moving.position.clone();
 batch(fixed);batch(moving);root.name='november-'+model;root.userData.walkThrough=true;
 const halo=stage.glow('#ffbe51',5.6,.48);root.add(halo);halo.position.set(0,1.85,-1.15);
 const spin=['orbit','stars','ball','satellite','station','chip'].includes(model);
 const fly=['plane','rocket','balloon','capsule'].includes(model);
 return {root,update(t:number,progress:number,end:number){
   const finish=Math.min(1,Math.max(0,end)),lift=1-(1-finish)**3;
   moving.position.copy(base);
   moving.position.y+=.085*Math.sin(t*1.65)+lift*(fly?1.68:.42);
   moving.rotation.x=model==='dish'||model==='horn'?.88:0;
   moving.rotation.y=spin?(model==='orbit'||model==='stars'||model==='ball'?t*.32:.52*Math.sin(t*.87))+lift*2.3:.22*Math.sin(t*.97)+lift*.43;
   moving.rotation.z=spin?.29*Math.cos(t*.73):model==='bell'?.28*Math.sin(t*3):.04*Math.sin(t);
   if(model==='bridge'||model==='dam')moving.position.x=-1.83+3.66*progress;
   moving.scale.setScalar(.84+.16*progress+.11*Math.sin(pi*finish));
   halo.material.opacity=.17+progress*.34;
 }};
}
