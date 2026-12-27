import * as T from 'three';
import {batch,bakeDesk,texture,workbench} from './jan01-chapter';
import {mayModel} from './may-models';
import type {Stage} from '../level/stage';
import type {MayRun} from '../templates/may-field';
import type {MaySpec} from '../../content/may-six';

const gold='#ffca58',ivory='#fff1c6',ink='#253353',jade='#229386';
export function palette(s:MaySpec){
 const space=['orbit','satellite','eclipse','rocket','radio'].includes(s.model);
 const land=['grove','camp','pagoda','train','bridge','plane','ship','rover','lighthouse'].includes(s.model);
 const race=['racer','tractor','car'].includes(s.model);
 const music=['keys','pipes','bells','drum','clock'].includes(s.model);
 return {space,land,race,music,base:space?'#32476e':land?'#397e78':race?'#44647a':music?'#81445b':'#a05b42',
 skyTop:space?'#263062':land?'#4ba6c4':music?'#815b89':'#639fa8',skyHorizon:space?'#c09dad':land?'#ffedc4':'#ffd5a1'};
}
function surroundings(b:ReturnType<typeof workbench>,s:MaySpec){
 const {space,land,race,music}=palette(s);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>b.box(c,x,y,z,w,h,d);
 const oval=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>b.oval(c,x,y,z,w,h,d);
 const n=+s.day;
 // The surrounding water / hills meet the horizon well below the tabletop.
 const sea=space?'#293a65':land?'#589fa9':'#537884';
 box(0,-2.68,-3,82,1.6,67,sea);
 for(let j=0;j<48;j++){
   const x=(j%2?-1:1)*(5.6+(j*19%31)*.44),z=(j*31%53)*.46-16;
   box(x,-1.82,z,.39+(j%7)*.19,.04,.07,j%3?space?'#547aac':'#9adace':ivory);
 }
 for(let i=-14;i<=14;i++){
   const h=2+Math.cos(i*7+n)*1.3;
   if(space){
     for(let j=0;j<6;j++)oval(i*1.63+Math.sin(i*j),h+j*1.82,-14-j,.055,.055,.055,j%2?gold:ivory);
     if(i%5===0)oval(i*1.53,-1.9,-13,5,h+2,3,'#566399');
   }else if(land){
     oval(i*2,-1,-16-(i%3),3,h*1.9+1,3,i%2?'#689f8a':'#84b6a1');
   }else{
     box(i*1.8,h*.5-1,-13-i%3,1.76,h+3,1.81,i%2?'#637d91':'#496480');
     for(let j=0;j<4;j++)box(i*1.8+(j%2-.5)*.63,h*.5+.06-(j>>1)*.67,-12.07-i%3,.33,.43,.09,(i+j)%3?gold:ivory);
   }
 }
 if(s.gate===4)return;
 for(const side of [-1,1])for(let i=0;i<9;i++){
   const z=4.12-i*1.41,x=side*(5.35+.18*Math.sin(i+n));
   if(land){
     box(x,.5,z,.17,1.18,.17,'#85492b');
     for(let j=0;j<3;j++)oval(x+.28*Math.sin(j*2),.89+j*.34,z,.64,.6,.57,j===1?jade:'#86b251');
     for(let j=0;j<3;j++){
       const u=x-side*(.47+j*.29),v=z+.23*Math.sin(j*4+n),y=.22+(j%2)*.13;
       box(u,y/2,v,.03,y,.03,'#5b883b');
       for(let k=0;k<5;k++)oval(u+.092*Math.cos(k*1.257),y,v+.092*Math.sin(k*1.257),.078,.078,.08,j%2?'#fff6d1':'#ff877c');
       oval(u,y+.039,v,.065,.078,.065,gold);
     }
   }else if(space){
     const r=.19+.12*(i%3);
     oval(x,.44+.3*(i%2),z,r,r,r,i%2?'#86cad6':'#cb8565');
     b.part(new T.TorusGeometry(r+.1,.027,5,21),gold,x,.44+.3*(i%2),z,1,1,1).rotation.x=1.14;
   }else{
     const h=music?1.26+.5*Math.cos(i):race?.46:.88;
     box(x,h*.5,z,.88,h,1.28,i%2?ink:race?'#dd5549':'#85432e');
     box(x,h+.065,z,.98,.13,1.34,ivory);
     if(i%2===0){box(x,h+.56,z,.08,.93,.08,ink);oval(x,h+1.13,z,.23,.31,.23,gold);}
   }
 }
}
export function mayField(stage:Stage,run:MayRun){
 const b=workbench(stage),{fixed,root,box,oval}=b,{spec}=run;
 const {space,land,race,music,base}=palette(spec);
 const tile=texture(1024,1280,g=>{
   g.fillStyle=base;g.fillRect(0,0,1024,1280);
   for(let i=0;i<32;i++){
     g.fillStyle=i%3?'#ffffff09':'#00000010';g.fillRect(0,40*i,1024,39);
   }
   g.strokeStyle='#ffe3a4bb';g.lineWidth=3;
   for(const x of [145,155])g.strokeRect(x,42,1024-2*x,1196);
   if(space||land){
     for(let i=1;i<8;i++){
       g.beginPath();g.ellipse(512,704,i*62,i*62,0,0,Math.PI*2);g.strokeStyle='#ffefb942';g.stroke();
     }
   }
   if(race||music){
     for(let j=0;j<2;j++)for(let i=0;i<24;i++){
       g.fillStyle=music?i%7===1||i%7===4?'#29233e':ivory:(i+j)%2?ivory:ink;
       g.fillRect(176+i*28,868+j*28,27,28);
     }
     g.setLineDash([45,25]);g.strokeStyle=ivory;g.lineWidth=6;
     for(const x of [221,803]){g.beginPath();g.moveTo(x,145);g.lineTo(x,1175);g.stroke();}
   }
   g.fillStyle='#fff1cd50';g.font='bold 72px Georgia';g.textAlign='center';g.fillText('V  ·  '+spec.day.slice(2),512,1100);
 });
 const deck=box(stage.toon('#fff',{map:tile}),0,-.23,-1.5,12,.46,15,fixed,'solid-journal');deck.userData.walkTarget=true;
 box(ink,0,-.64,-1.5,12.25,.36,15.28);
 surroundings(b,spec);
 const art=mayModel(b,spec);art.stand.position.set(0,.04,-6.34);
 for(let i=0;i<3;i++)b.cylinder([ink,gold,base][i],0,.075+i*.15,-6.34,3.72-i*.14,3.72-i*.14,.15).scale.z=.56;
 art.stand.position.y=.45;
 if(spec.model==='bridge'){
   for(const s of [-1,1])box(ink,3.85*s,.225,-6.34,.51,.45,.54);
 }
 const world=bakeDesk(stage,fixed);batch(fixed);
 const rings=run.points.map(()=>{const m=b.part(new T.TorusGeometry(.55,.065,8,48),ivory,0,0,0,1,1,1,root);m.rotation.x=-Math.PI/2;return m;});
 const live=stage.toon(gold),done=stage.toon('#63ffcb'),later=stage.toon('#b0b9ad');
 const burst=b.part(new T.TorusGeometry(.74,.052,7,44),gold,0,.13,0,1,1,1,root);
 burst.rotation.x=-Math.PI/2;
 const arrow=b.group();
 for(const k of [-1,1])for(const j of [0,1,2]){
   box(ivory,k*.13,.125,-j*.35,.35,.062,.089,arrow).rotation.y=-k*.57;
 }
 batch(arrow);
 const star=b.part(new T.OctahedronGeometry(.28),gold,0,0,0,1,1.35,1,root);
 const lamp=b.group();
 b.cylinder(ink,0,.21,0,.31,.45,.42,lamp);b.cylinder(gold,0,.53,0,.12,.16,.24,lamp);
 oval('#fff2b1',0,.81,0,.25,.28,.25,lamp);batch(lamp);
 const litBeacons=run.spec.actions.map(a=>a==='cast'?b.group():null);
 for(const peg of litBeacons)if(peg){
   b.cylinder(ink,0,.15,0,.15,.25,.3,peg);oval('#69ffc5',0,.44,0,.165,.18,.165,peg);batch(peg);peg.visible=false;
 }
 let prev=0,flash=-1;
 // A clockwork sparring partner sends a pulse; a buffered strike returns it.
 const partner=b.group(),pulse=b.group();
 if(spec.gate===6){
   oval('#cb4c37',0,.67,0,.48,.51,.43,partner);
   oval(ivory,0,.64,.28,.37,.33,.2,partner);
   for(const sign of [-1,1]){
     oval(ink,sign*.13,.7,.47,.045,.079,.04,partner);
     oval(gold,sign*.39,1,0,.1,.24,.14,partner).rotation.z=-sign*.44;
     oval(ink,sign*.22,.16,.07,.17,.1,.21,partner);
     oval(gold,sign*.5,.52,0,.17,.17,.17,partner);
   }
   b.part(new T.TorusGeometry(.21,.047,6,20),gold,0,0,0,1,1,1,pulse);
   oval('#f7f1ac',0,0,0,.11,.11,.11,pulse);batch(partner);batch(pulse);
 }
 const sparks=b.group();
 for(let i=0;i<34;i++){
   const a=i*2.4;
   b.part(new T.OctahedronGeometry(.106),[gold,ivory,'#5ae3ce'][i%3],Math.cos(a)*3.4,Math.sin(a)*2.9,i%4*.29,1,1.75,1,sparks).rotation.z=a;
 }
 batch(sparks);sparks.position.set(0,2.21,-5.21);
 function update(){
   const t=run.clock,f=Math.min(1,Math.max(0,run.end)/1.24);
   art.motion(t,f,run.index/(rings.length-1));
   sparks.visible=run.end>=0;sparks.rotation.z=t*.49;sparks.scale.setScalar(.04+1.15*Math.sin(f*2.14));
   rings.forEach((m,i)=>{
     const [x,z]=run.points[i];m.position.set(x,.104,z);
     m.material=i<run.index||run.end>=0?done:i===run.index?live:later;
     m.scale.setScalar(i===run.index?1+.068*Math.sin(t*5):.68);
   });
   const [x,z]=run.point;
   if(prev!==run.index){
     flash=t;const [u,v]=run.points[prev];burst.position.set(u,.13,v);prev=run.index;
   }
   const beat=run.action==='beat';
   if(spec.gate===6){
     const returning=run.spec.actions[prev-1]==='beat'&&t-flash<.46;
     const target=run.points[returning?prev-1:prev],sign=run.lane||run.side;
     partner.position.set(-sign*2.64,.04+.1*Math.abs(Math.sin(t*3))+.46*(returning?Math.sin((t-flash)*6.82):0),target[1]-.48);
     partner.rotation.z=returning?Math.sin((t-flash)*6.82)*.72:.08*Math.sin(t*3);
     pulse.visible=beat||returning;
     const u=returning?(t-flash)/.46:1-run.pulse;
     pulse.position.set(target[0]*(1-u)+partner.position.x*u,.52+.21*Math.sin(u*Math.PI),target[1]-.48*u);
     pulse.rotation.z=t*4;
   }
   burst.visible=t-flash<.39||beat;
   if(beat)burst.position.set(x,.155,z);
   burst.scale.setScalar(beat?1.11+.45*(1-run.pulse):.86+(t-flash)*2);
   burst.material=beat&&!run.lit?live:done;
   arrow.visible=run.action==='dash';
   if(arrow.visible){const [u,v]=run.next;arrow.position.set(x,.02,z);arrow.rotation.y=Math.atan2(x-u,z-v);}
   star.visible=run.end<0&&!arrow.visible&&!beat;
   star.position.set(x,run.action==='jump'?.78:.52+.09*Math.cos(t*3),z);star.rotation.y=t*2;
   lamp.visible=run.action==='cast';
   if(lamp.visible){
     const [u,v]=run.beacon;lamp.position.set(u,.03,v);
     litBeacons[run.index]!.position.copy(lamp.position);
   }
   litBeacons.forEach((peg,i)=>{if(peg)peg.visible=i<run.index;});
 }
 update();return {world,root,update};
}

export function mayTable(stage:Stage,s:MaySpec){
 const b=workbench(stage),model=mayModel(b,s);
 model.stand.position.set(0,.16,-1.43);model.stand.scale.setScalar(.61);
 b.cylinder(ink,0,.075,-1.43,2.54,2.57,.15).scale.z=.56;
 const lamps=[-1,0,1].map(i=>{
   b.cylinder('#955035',i*1.87,.23,.23,.32,.41,.46);
   return b.oval(gold,i*1.87,.73,.23,.27,.3,.27,b.root);
 });
 surroundings(b,s);batch(b.fixed);
 const lit=stage.toon('#62f6c2'),off=stage.toon('#bb9062');
 return {destination:(i:number)=>lamps[i].position.clone(),passed:()=>true,update(t:number,p:number,end:number){
   model.motion(t,Math.min(1,end),p);
   lamps.forEach((m,i)=>{m.material=p*3>i+.01?lit:off;m.scale.y=.3+.06*Math.sin(t*3+i);});
 }};
}
export function mayWatch(stage:Stage,s:MaySpec){
 const b=workbench(stage),model=mayModel(b,s);
 model.stand.position.set(.35,.28,-9.55);model.stand.scale.setScalar(1.12);
 b.cylinder(ink,.35,-.29,-9.55,4.3,4.48,1.14).scale.z=.41;
 for(const side of [-1,1])for(let i=0;i<4;i++){
   const x=side*(5+i*1.86),h=1.5+(i*7+ +s.day)%4;
   if(['rover','camp','rocket','satellite','grove'].includes(s.model)){
     const mars=s.model==='rover',park=s.model==='grove';
     b.oval(mars?'#bb563a':park?'#439057':'#62718e',x,-.34,-11,1.48,h*.77,1.36);
     b.oval(mars?'#e17b45':park?'#91bc56':'#9bafc9',x+.28,.13,-10.8,1.11,h*.71,.96);
     continue;
   }
   b.box('#325172',x,h*.5-1,-11,1.81,h+2,2);
   for(let j=0;j<4;j++)b.box(j%3?gold:ivory,x+(j%2-.5)*.72,h-.59-(j>>1)*.8,-9.98,.37,.41,.07);
 }
 batch(b.fixed);return model.motion;
}
