// Miniature exhibits, including movable fictional stage props.
import * as T from 'three';
import {workbench,batch} from './jan01-chapter';
import {landmark} from './january-chapters';
import type {Stage} from '../level/stage';
import {marchModels} from '../../content/march-stages';

export function marchExhibit(stage:Stage,id:string){
 const model=marchModels[id],b=workbench(stage);
 const {root,box,oval,cylinder,group,part}=b;
 root.name='march-'+model;root.userData.walkThrough=true;
 const brass='#efad48',jade='#227e71',red='#be4233',milk='#fff0bf',steel='#203453',ink='#382433';
 const stand=group(),rotor=group(stand);
 const ring=(r:number,y:number,z=0,g=stand,col=brass,t=.056)=>part(new T.TorusGeometry(r,t,8,48),col,0,y,z,1,1,1,g);
 const base=(r:number)=>{cylinder(steel,0,.16,0,r,r+.16,.32,stand);cylinder(brass,0,.39,0,r-.05,r,.14,stand);};
 let move:(t:number,f:number,p:number)=>void=()=>{};
 if(id==='0301-defense'||id==='0329-defense'){
  base(1.86);
  for(const s of [-1,1]){
   for(const z of [-.78,.78])cylinder(jade,1.12*s,1,z,.23,.17,1.08,stand);
   ring(.37,3.16,.12,stand,jade,.115).position.x=1.18*s;
  }
  box(jade,0,2.14,0,2.98,1.42,2.1,stand);
  for(const y of [1.54,2.88])box(brass,0,y,0,3.18,.19,2.29,stand);
  for(let j=-3;j<=3;j++){
   const glyph=box(brass,j*.4,2.19,1.08,.23,.23,.08,rotor);
   glyph.rotation.z=Math.PI/4;
  }
  move=(t,f,p)=>rotor.position.y=.064*Math.sin(t+3*p)+.14*f;
 }else if(model==='bronze'){
  base(1.94);
  const shape=[[.78,.46],[.75,.82],[1.39,1.04],[1.69,1.82],[1.64,2.55],[1.34,2.92],[.87,3.15],[.81,3.34],[.02,3.68]];
  part(new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),48),'#327063',0,0,0,1,1,1,stand);
  for(const [r,y] of [[1.41,1.1],[1.68,1.84],[1.65,2.51],[1.39,2.9],[.84,3.31]])ring(r,y).rotation.x=Math.PI/2;
  oval(brass,0,3.73,0,.23,.24,.23,stand);
  for(let i=0;i<8;i++){
   const head=group(stand);head.rotation.y=i*Math.PI/4;
   oval(jade,0,2.26,1.74,.34,.37,.43,head);
   oval(brass,0,2.12,2.06,.32,.14,.23,head);
   for(const s of [-1,1]){
    oval(milk,s*.21,2.38,2.02,.078,.078,.08,head);
    box(brass,s*.19,2.64,1.78,.07,.42,.08,head).rotation.z=-s*.46;
   }
   cylinder('#ab5d35',0,.59,2.08,.4,.19,.45,head);
   if(i)oval(brass,0,1.9,2.08,.12,.12,.12,head);
   batch(head);
  }
  oval('#ffe482',0,1.9,2.08,.13,.13,.13,rotor);
  move=(_,f)=>rotor.position.y=-.98*Math.min(1,f*f*3);
 }else if(model==='lotus'||model==='geyser'){
  base(2.18);
  cylinder('#56b4ae',0,.53,0,2.06,2.1,.14,stand);
  for(let i=0;i<11;i++){
   const a=i*2.4,r=1.4+.38*Math.sin(i);
   oval(model==='lotus'?'#478959':'#826450',Math.sin(a)*r,.67+i*.012,Math.cos(a)*r,.54,.17,.43,stand);
  }
  if(model==='lotus'){
   cylinder(jade,0,1.32,0,.085,.12,1.46,stand);
   rotor.position.y=2.09;
   for(let i=0;i<16;i++){
    const petal=group(rotor);petal.rotation.y=i*2.4;
    oval(i<8?'#f06c82':'#ffc1bc',0,.38+i*.036,i<8?.93:.51,.44,.98,.28,petal).rotation.x=i<8?.99:.48;
   }
   oval(brass,0,2.88,0,.49,.41,.49,stand);
   move=(t,f)=>{rotor.rotation.y=t*.12+f;rotor.scale.setScalar(.78+.32*f);};
  }else{
   for(let i=0;i<15;i++)oval(i%2?'#a9ecff':'#fff9db',Math.sin(i*2.4)*.46,1.22+i*.17,Math.cos(i*2.4)*.46,.17,.68,.17,rotor);
   move=(t,f)=>rotor.scale.y=.88+.15*Math.sin(t*3)+f*.6;
  }
 }else if(model==='film'||model==='phone'){
  base(1.35);
  box(jade,0,1.59,0,2.84,2.16,1.31,stand);
  box(ink,0,1.53,.69,2.55,1.76,.12,stand);
  for(const s of [-1,1]){
   const g=group(rotor);g.position.set(s*1.05,3.49,0);
   cylinder(steel,0,0,0,.96,.96,.32,g).rotation.x=Math.PI/2;
   for(let i=0;i<6;i++)oval(brass,.62*Math.sin(i*Math.PI/3),.62*Math.cos(i*Math.PI/3),.18,.2,.2,.05,g);
   batch(g);
  }
  if(model==='phone'){
   box(steel,0,3.74,0,2.24,.24,.29,stand);
   ring(.66,1.54,.82);
   for(let i=0;i<10;i++)oval(milk,.49*Math.sin(i*.628),1.54+.49*Math.cos(i*.628),.82,.093,.093,.065,stand);
  }else{
   cylinder(brass,1.83,1.78,0,.63,.28,.81,stand).rotation.z=-Math.PI/2;
   for(let i=0;i<7;i++)box(milk,-.97+.31*i,1.49,.8,.19,1.01,.07,stand);
  }
  move=(t,f)=>{for(const wheel of rotor.children)wheel.rotation.z=t*.5+f*4;};
 }else if(['0302-match','0324-rpg','0330-1979'].includes(id)){
  base(1.35);
  const arc=part(new T.TorusGeometry(1.24,.22,10,28,Math.PI),jade,-.26,1.87,-.26,1,1,1,stand);
  arc.rotation.z=Math.PI/2;
  box(steel,.07,1.43,.16,2.18,.15,1.48,stand);
  box('#89d6da',.35,1.54,.29,1.17,.065,.71,stand);
  oval('#b7474b',.39,1.61,.31,.21,.063,.14,stand);
  for(const z of [-.66,.2])cylinder(brass,-1.42,2.11,z,.32,.32,.32,stand).rotation.x=Math.PI/2;
  cylinder(steel,.42,.87,.16,.29,.48,.76,stand);
  box(jade,-.04,3.1,0,1.19,.32,.41,stand);
  rotor.position.set(.39,3.12,.23);
  cylinder(brass,0,.18,0,.34,.34,1.56,rotor);
  cylinder(steel,0,1.15,0,.28,.22,.41,rotor);
  cylinder(jade,0,-.77,0,.33,.13,.34,rotor);
  move=(t,f,p)=>rotor.position.y=3.18+.04*Math.sin(t)-p*.18-f*.14;
 }else if(id==='0325-match'){
  for(const s of [-1,1]){
   box(ink,s*2.66,2.05,0,.27,4.1,.59,stand);
   box('#854937',0,2.05+s*1.9,0,5.05,.27,.59,stand);
  }
  box(ink,0,2.56,0,5.05,.18,.56,stand);
  for(let j=-4;j<=4;j++){
   cylinder(brass,j*.54,2.05,0,.046,.046,3.62,stand);
   oval(red,j*.54,3.36,0,.248,.18,.258,stand);
   for(let k=0;k<4;k++)oval(j%2?jade:brass,j*.54,.52+k*.38,0,.248,.17,.25,rotor);
  }
  move=(_,f,p)=>rotor.position.y=.28*p+.18*f;
 }else if(model==='scope'){
  base(1.33);rotor.position.y=2.64;
  for(const s of [-1,1])box(steel,s*.63,1.47,0,.18,2.61,.18,stand).rotation.z=s*.48;
  cylinder(brass,0,0,0,.58,.27,3.92,rotor).rotation.z=-Math.PI/2;
  for(const x of [-1.8,.42,1.84])cylinder(jade,x,0,0,x<0?.39:.64,x<0?.39:.64,.22,rotor).rotation.z=Math.PI/2;
  oval('#73dfe5',1.99,0,0,.14,.55,.55,rotor);
  move=(t,f)=>{rotor.rotation.z=.39+.12*Math.sin(t)+f*.45;rotor.rotation.y=-.31;};
 }else if(model==='train'){
  for(const z of [-.46,.46])box(steel,0,.13,z,8,.18,.18,stand);
  for(let i=0;i<3;i++){
   const x=(i-1)*2.16;
   box(i===0?red:jade,x,1.25,0,2.09,1.32,1.2,rotor);
   box(milk,x,1.98,0,2.12,.14,1.24,rotor);
   for(const s of [-1,1]){
    box('#9edceb',x+s*.46,1.47,.62,.71,.53,.08,rotor);
    cylinder(ink,x+s*.62,.5,.49,.29,.29,.22,rotor).rotation.x=Math.PI/2;
    oval(brass,x+s*.62,.5,.61,.13,.13,.04,rotor);
   }
  }
  move=(_,f,p)=>rotor.position.x=-.95+p*.91+f*3.75;
 }else if(model==='go'){
  box('#d29954',0,2.27,0,4.38,4.38,.29,stand);
  for(let i=-4;i<=4;i++){
   box(ink,i*.48,2.27,.16,.023,3.88,.019,stand);
   box(ink,0,2.27+i*.48,.183,3.88,.023,.018,stand);
   oval(i%2?milk:ink,i*.48,2.27+Math.round(2*Math.sin(i))*.48,.24,.218,.218,.12,rotor);
  }
  move=(_,f)=>rotor.position.z=(1-f)*.24;
 }else{
  const art=landmark(b,model);move=art.motion;
 }
 batch(stand);batch(rotor);
 const badges:T.Mesh[]=[];
 for(const s of [-1,0,1]){
  const gem=part(new T.OctahedronGeometry(.19),brass,s*.78,.37,2.62,1,1,1,root);
  badges.push(gem);
 }
 return {root,passed:()=>true,destination:(i:number)=>badges[i].getWorldPosition(new T.Vector3()),update(t:number,progress:number,finale:number){
  const f=Math.min(1,Math.max(0,finale)/1.35);
  move(t,f,progress);
  badges.forEach((m,i)=>{m.visible=progress*3+.001>=i+1;m.rotation.y=t+i;m.position.y=.52+.09*Math.sin(t*3+i)+f*.22;});
 }};
}
