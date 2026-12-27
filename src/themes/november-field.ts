import * as T from 'three';
import type {Stage} from '../level/stage';
import {workbench,batch,bakeDesk,deskLight,texture,fibers} from './jan01-chapter';
import {exhibit} from './november-exhibit';
import type {NovemberField} from '../templates/november-field';
import type {Page} from '../../content/november-book';

const gold='#f6b540',jade='#24766e',ink='#36424c',cream='#fff2cf',rust='#c94a33';
const night=(p:Page)=>['orbit','station','satellite','stars','dish','capsule','chip','rocket'].includes(p.model);
const sea=(p:Page)=>['ship','sub','dam','bridge','pond'].includes(p.model);
export const novemberSky=(p:Page)=>({...deskLight,skyTop:night(p)?'#243251':sea(p)?'#639fb8':'#7ebfc1',
 skyHorizon:night(p)?'#bd8882':'#ffe0ac',ink:'#40323a',sunIntensity:2.05});
export function novemberDesk(stage:Stage,page:Page){
 const art=exhibit(stage,page);
 const defense=page.gate===3;
 art.root.position.set(defense?-1.75:0,defense?.45:.32,defense?-7.7:-.98);
 art.root.rotation.y=defense?.17:.46;art.root.scale.setScalar(defense?1.03:.78);
 return art;
}
export function buildField(stage:Stage,state:NovemberField){
 const {root,fixed,box,oval,cylinder,part,group}=workbench(stage),p=state.page;
 const dark=night(p),water=sea(p),pi=Math.PI;
 const model=exhibit(stage,p);
 model.root.position.set(0,.48,-6.81);
 model.root.rotation.y=p.model==='plane'?-.44:.08;
 model.root.scale.setScalar(1.18);
 const paper=texture(1024,1024,g=>{
   const w=1024,h=1024;
   g.fillStyle=dark?'#809da6':water?'#9acebf':'#e3be83';g.fillRect(0,0,w,h);
   g.fillStyle=dark?'#b9c8c0':water?'#ccdec4':'#f4dcaa';
   g.beginPath();g.roundRect(58,40,w-116,h-80,86);g.fill();
   g.strokeStyle='#81573377';g.lineWidth=3;g.stroke();
   g.setLineDash([9,9]);g.strokeRect(31,22,w-62,h-44);g.setLineDash([]);
   for(let y=120;y<h-70;y+=54){g.fillStyle='#36888a30';g.fillRect(64,y,w-128,2);}
   g.save();g.translate(512,512);g.strokeStyle='#ad6c334e';g.lineWidth=4;
   for(const r of [175,193,295]){g.beginPath();g.arc(0,0,r,0,2*pi);g.stroke();}
   for(let i=0;i<32;i++){g.rotate(pi/16);g.fillStyle='#a36b424d';g.fillRect(-3,177,6,i%4?9:34);}
   g.restore();fibers(g,w,h,4800);
 });
 const top=box(stage.toon('#ffffff',{map:paper}),0,-.11,0,8.94,.22,9.24,fixed,'solid-journal');
 top.userData.walkTarget=true;
 box(ink,0,-.39,0,9.25,.34,9.48);
 box(gold,0,-.62,0,9.14,.12,9.36);
 box(jade,0,-.81,0,9.34,.26,9.54);
 box(ink,0,-.51,-6.99,6.91,.72,4.34);
 box(gold,0,-.09,-6.99,6.77,.12,4.26);
 box(jade,0,.11,-6.99,6.64,.28,4.14);
 box('#7caa9d',0,-2.21,0,125,.41,126);
 const autumn=['#ed8c36','#db5942','#f6c342','#f28749'];
 for(const s of [-1,1]){
   for(let i=0;i<9;i++){
     const z=-3.94+i*.98;
     part(new T.TorusGeometry(.27,.062,7,14),gold,s*4.49,-.13,z,1,1,1);
   }
   for(let i=0;i<6;i++){
     const x=s*(5.7+i*.72),z=2.6-i*2.25,H=1.9+(p.day+i*3)%5*.44;
     cylinder('#634034',x,H*.5-1.18,z,.095,.22,H+1.6);
     for(let j=0;j<3;j++)oval(autumn[(i+j+p.day)%4],x+.68*Math.sin(j*2.3),H+j*.44-.93,z+.48*Math.cos(j*2.3),1.04,1.17,.97);
     cylinder(jade,x,-1.73,z,1.47,1.68,.61);
   }
   for(let i=0;i<4;i++){
     const x=s*(4+i*3.71),z=-14-i*1.4;
     oval(dark?'#474762':water?'#599ba0':'#659e8e',x,-2,z,4.6,4+(i+p.day)%5,4.1);
     oval(dark?'#776a78':'#a6c0a0',x+2,-1,z-6,6.3,7+i%3,5);
   }
   for(const z of [-4,3.62]){
     const x=4.98*s;
     cylinder(ink,x,-.42,z,.094,.156,3.46);cylinder(rust,x,1.41,z,.37,.37,.57);
     for(const y of [1.12,1.72])cylinder(gold,x,y,z,.41,.41,.09);
     cylinder(ink,x,1.88,z,.17,.51,.22);
   }
 }
 for(let i=0;i<22;i++){
   const x=12*Math.sin(i*7.2),y=3.7+i%7*.69,z=-14-(i%5);
   if(dark)oval(cream,x,y,z,.085,.15,.085);
   else if(i%3===0)oval(cream,x,y,z,2.5,.38,.62);
 }
 for(const s of [-1,1]){
   for(let j=0;j<3;j++){
     const x=s*(2.43+j*.19),z=-5.56-j*.41,H=.52+.28*((p.day+j)%3);
     cylinder(jade,x,.27+H*.5,z,.1,.13,H);
     cylinder(gold,x,H+.33,z,.16,.16,.1);
     oval(cream,x,H+.48,z,.13,.21,.13);
   }
 }
 const world=bakeDesk(stage,root);batch(fixed);
 const ring=(c:string,r:number,w:number,parent:T.Group)=>{
   const m=part(new T.TorusGeometry(r,w,8,44),c,0,.088,0,1,1,1,parent);
   m.rotation.x=pi*.5;return m;
 };
 const focus=group();ring(jade,.65,.077,focus);ring(gold,.52,.034,focus);
 for(let i=0;i<4;i++)oval(cream,.65*Math.sin(pi*i/2),.173,.65*Math.cos(pi*i/2),.066,.08,.066,focus);
 batch(focus);
 const star=(parent:T.Group,size:number)=>{
   for(let i=-1;i<=1;i++)oval(gold,i*.15*size,0,0,.14*size,.26*size,.07*size,parent).rotation.z=-i*.62;
   box('#875134',0,-.25*size,0,.032*size,.23*size,.036*size,parent);batch(parent);
 };
 const leaves=state.pickups.map(([x,z])=>{const g=group();star(g,1.11);g.position.set(x,.38,z);return g;});
 const orb=group(),enemy=p.gate===6;
 oval(enemy?rust:jade,0,0,0,.51,.44,.43,orb);
 for(const s of [-1,1]){
   oval(cream,s*.18,.07,.39,.093,.115,.045,orb);oval(ink,s*.18,.06,.431,.055,.071,.025,orb);
   box(gold,s*.26,.42,0,.13,.35,.16,orb).rotation.z=-s*.44;
 }
 ring(gold,.62,.045,orb);batch(orb);
 const flare=stage.glow('#fff088',2.21,.55);orb.add(flare);flare.position.z=-.45;
 const sparks=Array.from({length:18},(_,i)=>part(new T.OctahedronGeometry(.11),[rust,gold,cream][i%3],0,0,0,1,1,1,root));
 const seals=Array.from({length:state.page.actions.length},()=>{const g=group();ring(jade,.29,.035,g);return g;});
 let old=-1,burst=-2,bx=0,bz=0;
 function update(){
   const {time:t,index,action,end}=state,[x,z]=state.point();
   if(old!==index||end>=0&&old!==-2){
     if(old>=0){burst=t;[bx,bz]=state.point(old);}
     old=end>=0?-2:index;
   }
   model.update(t,state.progress,end);
   const final=end>=0,u=final?Math.min(1,end/1.6):Math.min(1,(t-burst)/.75);
   for(let i=0;i<sparks.length;i++){
     const m=sparks[i];m.visible=u<1;
     if(m.visible){
       const a=i*2.4,r=u*(final?4.2:1.32);
       m.position.set((final?0:bx)+r*Math.cos(a),.25+(final?4.85:1.3)*Math.sin(pi*u)*(1+i%4*.09),(final?-5.8:bz)+r*Math.sin(a));
       m.scale.setScalar((final?1.88:1)*(1-u*u));m.rotation.z=t+i;
     }
   }
   seals.forEach((m,i)=>{m.visible=i<index&&state.page.actions[i]!=='J';if(m.visible){const [a,b]=state.point(i);m.position.set(a,0,b);}});
   leaves.forEach((m,i)=>{m.visible=!state.leaves[i];m.position.y=.45+.09*Math.sin(t*3+i);m.rotation.y=t+i;});
   focus.visible=!final;focus.position.set(x,0,z);focus.rotation.y=t;
   orb.visible=!final&&['J','G','T','B'].includes(action);
   if(orb.visible){
     const [a,b]=action==='B'?[x,z]:state.target();
     orb.position.set(a,action==='B'?1.46:.8+.13*Math.sin(t*3),b);
     orb.scale.setScalar((action==='B'?.44:1)*(state.remaining?state.remaining/state.duration:1));
     flare.material.opacity=state.sweet?.72:.25;
   }
 }
 return {world,root,update};
}
