import * as T from 'three';
import {batch,bakeDesk,texture,workbench,fibers} from './jan01-chapter';
import {night,theatre} from './september-theatre';
import type {Stage} from '../level/stage';
import type {SeptemberRun} from '../templates/september-field';

export function septemberField(stage:Stage,s:SeptemberRun){
 const {model,day,gate,d}=s.route;
 const b=workbench(stage),{root,fixed,box,oval,cylinder,part}=b;
 const dark=night(model),sky=dark?'#2e486b':'#277f78',gold='#ffd475',paper='#ffefc3',ink='#28374c',blue='#8de5ff';
 const hue=dark?'#385778':model==='race'?'#53667b':['#32877d','#b06043','#468891'][d%3];
 const show=theatre(b,day,gate);
 show.frame.position.set(0,.56,-8.82);
 if(model==='sub'||model==='plane'||model==='ship')show.frame.scale.setScalar(.86);
 const map=texture(1024,1024,g=>{
   g.fillStyle=hue;g.fillRect(0,0,1024,1024);
   for(let i=0;i<24;i++){
     g.fillStyle=i%2?'#143b5322':'#ffd58a0f';g.fillRect(0,i*43,1024,42);
   }
   fibers(g,1024,1024,7400);
   g.strokeStyle='#ffe6a9';g.lineWidth=3;for(const r of [16,24])g.strokeRect(r,r,1024-r*2,1024-r*2);
   g.beginPath();g.moveTo(512,867);
   for(const [x,z] of s.points)g.lineTo(512+x*102.4,512+z*102.4);
   g.lineJoin='round';g.lineCap='round';g.lineWidth=model==='race'?156:88;g.strokeStyle='#132b473a';g.stroke();
   g.setLineDash([9,14]);g.lineWidth=3;g.strokeStyle='#ffedc593';g.stroke();g.setLineDash([]);
   for(const [i,[x,z]] of s.points.entries()){
     const u=512+x*102.4,v=512+z*102.4;
     g.beginPath();g.arc(u,v,51,0,Math.PI*2);g.strokeStyle='#ffdb8eae';g.stroke();
     g.fillStyle=paper;g.font='bold 36px Georgia';g.textAlign='center';g.fillText(String(i+1),u,v+12);
   }
   if(model==='race')for(let i=0;i<36;i++)for(let j=0;j<2;j++){
     g.fillStyle=(i+j)%2?paper:ink;g.fillRect(80+i*24,74+j*24,24,24);
   }
 });
 const mat=stage.toon('#ffffff',{map});
 const deck=box(mat,0,-.18,0,10,.36,10,fixed,'solid-page');deck.userData.walkTarget=true;
 box(gold,0,-.427,0,10.15,.116,10.15);box(ink,0,-.679,0,10.33,.36,10.33);
 // The bands are solid loops, raised clear of the printed path.
 for(let i=-4;i<=4;i++)part(new T.TorusGeometry(.32,.066,7,22),gold,-5.04,-.21,i,1,1,1);
 const world=bakeDesk(stage,fixed);
 box(sky,0,-2.47,0,112,.64,108);
 for(let i=0;i<42;i++){
   const angle=2.4*i,r=17+i%6*3;
   const x=Math.sin(angle)*r,z=Math.cos(angle)*r,y=-.52+Math.sin(i*1.71)*1.38;
   cylinder(i%2?sky:dark?'#3a5475':'#779c8c',x,y-2,z,.18,4.38,7.86);
   if(dark)part(new T.OctahedronGeometry(.12),i%2?paper:gold,x,5.4+i%9,z,1,1.82,1);
   else oval('#fff1cf',x,y+5,z,2.41,.72,1.28);
 }
 for(const side of [-1,1]){
   for(let i=0;i<8;i++){
     const x=side*(6.63+Math.sin(i)*.4),z=4.8-i*1.82;
     const h=1.4+Math.sin(i*2+d)*.54;
     cylinder(ink,x,-.69,z,.17,.26,3.42);
     for(let j=0;j<3;j++)oval((dark?['#2c6e87','#548495','#588f9a']:['#bc543c','#e99c49','#ffcb60'])[(i+j)%3],x+.46*Math.sin(j*2),h-.35*j,z+.38*Math.cos(j*2),.81,.99,.78);
   }
   for(let i=0;i<5;i++){
     const x=side*4.42,z=4-i*2;
     cylinder(ink,x,.25,z,.125,.16,.5);oval(gold,x,.63,z,.181,.24,.181);cylinder(ink,x,.86,z,.14,.24,.12);
   }
   for(let i=0;i<22;i++){
     const z=4.3-i*.42,x=side*(3.78+.26*Math.sin(4*i));
     oval(i%3?'#ffb056':'#ffcfa1',x,.067,z,.19,.052,.09).rotation.y=i;
   }
 }
 batch(fixed);
 const stars=[-1,1].map((k,i)=>part(new T.OctahedronGeometry(.25),gold,k*3.16,.5,i?-1.61:1.42,1,1.32,1,root));
 const goal=part(new T.TorusGeometry(.64,.065,8,48),gold,0,.093,0,1,1,1,root);
 goal.rotation.x=Math.PI/2;
 const seals=s.points.map(([x,z])=>{
   const stamp=b.group();stamp.position.set(x,.088,z);
   part(new T.TorusGeometry(.52,.044,7,36),'#79ffd3',0,0,0,1,1,1,stamp).rotation.x=Math.PI/2;
   for(const k of [-1,1])box(paper,k*.11,0,.06,.34+.12*k,.06,.075,stamp).rotation.y=k*.79;
   batch(stamp);return stamp;
 });
 const lamp=b.group(),ring=part(new T.TorusGeometry(.41,.058,7,32),'#7af9ff',0,.45,0,1,1,1,lamp);
 oval(blue,0,.46,0,.28,.29,.26,lamp);
 function target(){const [x,z]=s.goal;return [x>0?-3.18:3.18,.23,z-.6] as [number,number,number];}
 const fog=b.group();
 for(let i=-2;i<=2;i++)oval('#895c93',i*.41,.92-Math.abs(i)*.12,0,.56,.69,.55,fog);
 for(const k of [-1,1]){oval(paper,k*.34,.98,.55,.16,.19,.08,fog);oval(ink,k*.32,.96,.62,.065,.091,.045,fog);}
 batch(fog);
 const ripple=part(new T.TorusGeometry(.67,.074,8,42),'#f69785',0,.26,0,1,1,1,root);
 const shield=part(new T.TorusGeometry(.74,.084,8,42),'#71ffe4',0,.4,0,1,1,1,root);
 const beams=b.group();
 for(let i=0;i<9;i++){
   part(new T.OctahedronGeometry(.09),i%2?paper:blue,0,.41+.22*Math.sin(i*.39),-i*.26,1,1,1,beams);
 }
 batch(beams);
 const echoes=s.points.map(([x,z],i)=>{
   const mark=b.group();mark.position.set(x>0?-3.18:3.18,.51,z-.6);
   oval(blue,0,0,0,.29,.31,.29,mark);
   for(const k of [-1,1])oval(ink,k*.092,.07,.265,.035,.054,.035,mark);
   batch(mark);return mark;
 });
 const recalled=s.route.steps.indexOf('X');
 const bell=b.group();cylinder(gold,0,0,0,.16,.33,.38,bell);oval(ink,0,-.23,0,.092,.092,.092,bell);batch(bell);
 const burst=b.group();
 for(let i=0;i<13;i++)part(new T.OctahedronGeometry(.073),i%2?gold:paper,Math.cos(i*2.4),.4,Math.sin(i*2.4),1,1.95,1,burst);
 batch(burst);
 return {root,world,target,update(t:number){
   const [x,z]=s.goal,u=1-s.anim/s.duration,f=Math.max(0,Math.min(1,s.end/1.42));
   show.update(t,s.progress,f);
   goal.visible=s.end<0;goal.position.set(x,.122,z);goal.scale.setScalar(1+.084*Math.sin(t*5));
   seals.forEach((m,i)=>m.visible=i<s.index||s.end>=0);
   stars.forEach((m,i)=>{m.visible=!(s.stars&(1<<i));m.rotation.y=t*2;m.position.y=.54+.12*Math.sin(t*3+i);});
   lamp.visible=s.action==='G'||s.action==='P';if(lamp.visible)lamp.position.fromArray(target());ring.rotation.y=.37*Math.sin(t*2);
   fog.visible=gate===6&&s.action!=='F';fog.position.set(0,1.28+.16*Math.sin(t*2),-4.84);
   fog.scale.setScalar(1-.24*s.seals-(s.anim&&s.action==='J'?.24*u:0));
   if(gate===6){
     const travel=s.anim?1:s.pulse;
     ripple.visible=s.action==='H'&&!s.anim;
     ripple.position.set(x*travel,.35,-4.75+(z+4.75)*travel);
     shield.visible=s.action==='H'&&!!s.anim;
     shield.position.set(x,.42,z-.31);shield.scale.setScalar(.75+.48*u);
   }else ripple.visible=shield.visible=false;
   echoes.forEach((mark,i)=>{
     mark.visible=i<s.index&&s.route.steps[i]==='G'&&(recalled<0||s.index<=recalled);
     mark.position.y=.55+.09*Math.sin(t*3+i);
     mark.scale.setScalar(s.action==='X'&&s.anim?1-u:1);
   });
   beams.visible=!!s.anim&&['J','P','G','E'].includes(s.action);
   if(beams.visible){
     const [tx,,tz]=s.action==='J'?[0,0,-4.72]:target();
     beams.position.set(x,.02,z);beams.rotation.y=Math.atan2(x-tx,z-tz);
     beams.scale.z=Math.hypot(tx-x,tz-z)*Math.min(1,u*2)/2.08;
   }
   bell.visible=s.action==='B';bell.position.set(x,1.64+(s.anim?.5*Math.sin(u*Math.PI):0),z);bell.rotation.z=.22*Math.sin(t*6);
   burst.visible=!!s.anim;burst.position.set(x,.14+u*.85,z);burst.scale.setScalar(.32+u*.84);burst.rotation.y=t;
 }};
}
