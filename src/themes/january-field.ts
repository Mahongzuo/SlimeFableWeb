import * as T from 'three';
import {batch,bakeDesk,texture,workbench} from './jan01-chapter';
import {februaryModel} from './february-models';
import {paperFlight} from './january-paper';
import {landmark} from './january-chapters';
import type {Stage} from '../level/stage';
import type {FieldRun,Point} from '../templates/january-field';

export function createField(stage:Stage,s:FieldRun){
 const b=workbench(stage),{fixed,root,box,oval}=b;
 const {model,gate,family,steps}=s.spec;
 const art=s.feb?februaryModel(b,model,s.id.slice(0,4)):landmark(b,model);art.stand.position.set(0,.06,-6.56);
 const night=['satellite','lander','prism','helix','orbit','rocket','bells','raven'].includes(model),ice=['ski','curling','hockey','flame','dome'].includes(model);
 const sport=family==='sport',oak=['desk','type','keys','curtain','press','paint','raven','dress','hall','bells','museum','plans'].includes(model);
 const jade='#349487';
 const base=s.feb?(ice?'#6ba5ba':night?'#303d68':model==='grotto'||model==='canyon'?'#ad6249':
   oak||['diner','violin','tea','stamp'].includes(model)?'#934f38':model==='court'?'#b46c42':['#2d7273','#325a73','#477766'][+s.id.slice(2,4)%3]):model==='tennis'?'#3485cc':model==='field'?'#378977':model==='court'?'#b86b39':ice?'#92cce1':night?'#324167':oak?'#a85b3b':model==='canyon'?'#bd6449':'#377e82';
 const gold='#ffc55a',cedar='#573749',cream='#ffeac0',blue='#19365b';
 const tile=texture(1024,1024,g=>{
   g.fillStyle=base;g.fillRect(0,0,1024,1024);
   for(let i=0;i<24;i++)for(let j=0;j<12;j++){
     const x=j*100+(i%2)*50-80,y=i*44;
     g.fillStyle=(i*37+j*43)%5<2?'#15284a14':'#fff2cb0b';g.fillRect(x,y,99,43);
     g.strokeStyle='#14244022';g.strokeRect(x,y,100,44);
   }
   g.strokeStyle=sport?'#ffffff':gold;g.lineWidth=sport?6:3;
   for(const r of [29,41])g.strokeRect(r,r,1024-2*r,1024-2*r);
   if(s.feb&&ice){
     g.strokeStyle='#fffcdb';g.lineWidth=5;
     g.beginPath();g.roundRect(121,72,782,880,189);g.stroke();
     for(const y of [220,804])for(const r of [37,86,136]){
       g.strokeStyle=r===86?'#b74645':'#e5ffff';
       g.beginPath();g.arc(512,y,r,0,Math.PI*2);g.stroke();
     }
     g.fillStyle='#ffffff65';g.fillRect(124,508,776,8);
     for(let j=0;j<83;j++){g.strokeStyle='#ffffff26';g.lineWidth=2;g.beginPath();g.arc(86+j*179%843,j*129%1024,72,1.7,2.5);g.stroke();}
   }else if(sport){
     g.strokeRect(112,43,800,938);
     if(model==='tennis'){
       g.fillStyle='#15347655';g.fillRect(116,47,792,929);
       g.strokeRect(210,43,604,938);g.strokeRect(210,241,604,534);
       g.fillStyle=cream;g.fillRect(509,242,6,534);
     }else if(model==='field'){
       g.fillStyle='#173560aa';g.fillRect(115,46,794,112);g.fillRect(115,862,794,116);
       g.fillStyle=cream;
       for(let j=0;j<=10;j++){
         g.fillRect(115,156+j*70,794,5);
         for(let k=1;k<5;k++)for(const x of [139,393,610,856])if(j<10)g.fillRect(x,156+j*70+k*14,18,3);
       }
       for(let j=0;j<13;j++)g.fillRect(139+j*59,67,29,64);
     }else{
       g.fillStyle='#913e29aa';g.fillRect(310,46,404,280);
       g.strokeRect(307,42,410,287);
       for(const [y,r] of [[329,123],[66,387],[978,148]]){
         g.beginPath();g.arc(512,y,r,y===978?Math.PI:0,y===978?2*Math.PI:Math.PI);g.stroke();
       }
       for(let i=0;i<5;i++)for(const x of [278,717])g.fillRect(x,96+i*48,29,5);
     }
   }else if(family==='relay'){
     g.lineWidth=4;g.strokeStyle='#ffecaf70';
     for(const k of [-1,1]){
       g.beginPath();g.moveTo(512,855);g.lineTo(512+k*228,666);g.lineTo(512+k*228,253);g.lineTo(512,398);g.stroke();
       for(const y of [666,510,253]){g.beginPath();g.arc(512+k*228,y,55,0,2*Math.PI);g.stroke();}
     }
   }else if(family==='echo'){
     g.strokeStyle='#ffdd9577';
     for(let j=1;j<=11;j++){g.beginPath();g.arc(512,-65,j*96,.23,Math.PI-.23);g.stroke();}
     g.fillStyle='#ffdda555';
     for(let i=0;i<87;i++){const h=9+83*Math.abs(Math.sin(i*.36)*Math.cos(i*.09));g.fillRect(82+10*i,512-h*.5,5,h);}
   }else if(family==='orbit'||model==='rocket'||model==='orbit'){
     g.strokeStyle='#a8e6ff73';
     for(let j=0;j<5;j++){g.beginPath();g.ellipse(512,512,433,178,j*Math.PI/5,0,2*Math.PI);g.stroke();}
     g.fillStyle='#ffedb1b0';
     for(let i=1;i<184;i++){g.beginPath();g.arc(70+i*163%878,65+i*i*123%882,1+i%3,0,Math.PI*2);g.fill();}
   }else if(oak&&model!=='bells'){
     g.fillStyle='#51293148';g.fillRect(91,83,842,858);g.strokeStyle='#ffd699a0';g.strokeRect(108,101,808,822);
     for(const x of [171,853])for(const y of [164,860]){
       g.save();g.translate(x,y);g.rotate(Math.PI/4);g.strokeRect(-46,-46,92,92);g.strokeRect(-30,-30,60,60);g.restore();
     }
   }else{
     g.strokeStyle='#ffe2a74a';
     for(let i=0;i<4;i++){g.beginPath();g.arc(512,480,123+i*78,0,7);g.stroke();}
     for(let j=0;j<48;j++){
       g.save();g.translate(512,480);g.rotate(j*Math.PI/24);g.fillStyle='#fff1c378';
       g.fillRect(-1,351,3,j%6?9:26);g.restore();
     }
     g.fillStyle='#fff6d32f';
     for(let i=0;i<9;i++){g.beginPath();g.moveTo(512,460);g.lineTo(503,190);g.lineTo(521,190);g.fill();g.translate(512,480);g.rotate(Math.PI*2/9);g.translate(-512,-480);}
   }
 });
 const floor=box(stage.toon('#ffffff',{map:tile}),0,-.19,0,11.4,.38,10,fixed,'solid-deck');
 floor.userData.walkTarget=true;
 box(cedar,0,-.29,-6.82,11.4,.58,3.64,fixed,'solid-plinth');
 const platforms=new Set<number>();
 steps.forEach(([action],i)=>{
   const [x,z]=s.point(i);
   if(action!=='climb')return;
   platforms.add(i);
   for(const sign of gate===5?[-1,1]:[1])for(let j=0;j<3;j++){
     const h=.22*(3-j),k=z+j*.56;
     const stair=box([blue,'#42888b',cedar][j],x*sign,h/2,k,1.65,h,.56,fixed,'solid-step');
     stair.userData.walkTarget=true;
     box(gold,x*sign,h-.06,k+.29,1.56,.047,.016);
   }
 });
 const world=bakeDesk(stage,fixed);
 for(const side of [-1,1]){
   for(let i=0;i<10;i++){
     const z=4.29-i*1.28,x=5.63*side;
     const h=i<5?.48:1.04;
     box(cedar,x,h*.5,z,.17,h,.17);
     box(gold,x,h,z,.25,.065,.25);
     if(i!==9)box(blue,x,h*.76,z-.64,.1,.1,1.11);
     if(i>=4&&i%2===0){
       box(gold,x,h+.29,z,.35,.48,.35);
       b.cylinder(blue,x,h+.64,z,.04,.42,.22);
       const glow=stage.glow('#ffbc5a',1.44,.7);glow.position.set(x,h+.3,z+.21);root.add(glow);
     }
   }
   for(let i=0;i<5;i++){
     const x=side*(4.6+.23*(i%2)),z=-5.28-i*.63;
     if(!oak&&!sport){
       box(cedar,x,.59,z,.16,1.18,.16);
       for(let j=0;j<3;j++)b.cylinder(ice?'#e8faff':j%2?'#1d5961':'#3c917a',x,.84+.51*j+i*.08,z,.06,.71-j*.13,1.21);
     }else{
       const h=1.1+.48*Math.sin(i);
       box(blue,x,h/2,z,.62,h,.55);box(cream,x,h+.08,z,.71,.16,.62);
       for(let k=0;k<4;k++)box(k%2?gold:'#d36648',x-.22+k*.15,h+.33,z,.12,.34+.12*(k%2),.42);
     }
   }
 }
 // The prop on each station shows what it operates, before the prompt is read.
 const hardware=b.group();
 const messenger=s.id.startsWith('01')?paperFlight(stage,root,s):null;
 const originalSide=s.side;
 const pieces=steps.map(([action],i)=>{
   const [x,z]=s.point(i),h=platforms.has(i)?.66:0;
   const part=b.group(hardware);part.position.set(x,h,z);
   if(action==='surf'){
     for(let j=0;j<10;j++){
       const u=j/10;
       box(j%2?cream:gold,-.83*x*u,.042,-.58*Math.sin(Math.PI*u),.086,.04,.26,part).rotation.y=Math.atan2(1.82*Math.cos(Math.PI*u),-.83*x);
     }
   }else if(action==='pin'||action==='cast'||action==='recall'){
     b.cylinder(blue,0,.037,0,.45,.51,.074,part);
     b.cylinder(gold,0,.087,0,.37,.37,.028,part);
     b.cylinder(cedar,0,.112,0,.27,.27,.028,part);
     for(let j=0;j<6;j++)oval(cream,.4*Math.cos(j*Math.PI/3),.09,.4*Math.sin(j*Math.PI/3),.04,.04,.04,part);
   }else if(action==='slide'){
     for(const v of [-1,1])box(blue,-.425*x,.052,.26*v,Math.abs(x)*.85,.054,.078,part);
     for(let j=0;j<=8;j++)box(gold,-x*.10625*j,.038,0,.059,.06,.52,part);
   }else if(action==='finish'){
     for(const side of [-1,1]){
       const pole=side*.91;
       box(cedar,pole,.42,0,.12,.84,.12,part);
       box(gold,pole,.87,0,.27,.09,.27,part);
       oval(cream,pole,1.04,0,.14,.18,.14,part);
     }
   }else if(model==='keys'||action==='flat'&&oak){
     for(let j=-2;j<=2;j++){
       box(cream,j*.236,.043,0,.219,.086,.92,part);
       if(j!==2&&j!==0)box(blue,j*.236+.11,.118,-.19,.13,.064,.53,part);
     }
   }else if(action==='time'||action==='charge'||family==='workshop'){
     b.cylinder(cedar,0,.035,0,.38,.38,.07,part);
     for(let j=0;j<12;j++){
       const angle=j*Math.PI/6;
       box(gold,.44*Math.cos(angle),.037,.44*Math.sin(angle),.24,.074,.089,part).rotation.y=-angle;
     }
     b.cylinder(jade,0,.09,0,.22,.26,.04,part);
   }else if(action==='bounce'||action==='glide'||action==='jump'){
     for(const j of [-1,0,1])for(const side of [-1,1])
       box(ice?blue:cream,side*.15,.036,j*.25,.34,.032,.073,part).rotation.y=-side*.42;
   }
   batch(part);return part;
 });
 if(gate===5){
   // A clear centre aisle separates the two casting lanes.
   for(const side of [-1,1]){
     for(let j=0;j<4;j++){
       const x=side*(.69+j*.37);
       box(j%2?jade:blue,x,.36,-1.31,.36,.72,.2,fixed,'fx-shutter');
       box(gold,x,.77,-1.31,.34,.1,.24);
     }
     for(const x of [2.93,3.26,3.59])b.cylinder(cedar,x*side,.5,-1.31,.09,.13,1);
   }
 }
 batch(fixed);
 const halo=(c:string,r:number,h=.04)=>{
   const mesh=new T.Mesh(new T.TorusGeometry(r,h,7,48),new T.MeshBasicMaterial({color:c}));
   mesh.rotation.x=-Math.PI/2;root.add(mesh);return mesh;
 };
 const stamps=s.feb?steps.slice(0,-1).map((_,i)=>{
   const g=b.group();
   b.cylinder(jade,0,.235,0,.18,.18,.088,g);
   oval(cream,0,.29,0,.081,.044,.081,g);
   batch(g);g.position.set((i-(steps.length-2)/2)*.48,0,-4.68);
   return g;
 }):[];
 const goal=halo(gold,.67,.063),land=halo('#99ffed',.55),wave=halo('#fd9266',1,.033);
 const block=box(gold,0,.11,0,.71,.22,.49,root);
 const sweep=box('#fc7259',0,.44,0,3.2,.078,.094,root);
 const opponent=b.group();
 if(sport){
   box(blue,0,.68,0,.7,1.24,.48,opponent);
   box(gold,0,1.19,0,1.52,.17,.23,opponent);
   oval('#ef7862',0,1.63,0,.37,.42,.33,opponent);
   box(cream,0,1.64,.29,.53,.19,.13,opponent);
   batch(opponent);
 }
 const memory=[0,1].map(()=>{
   const stamp=b.group();
   // Keep the impression within its brass seat. Animate its parent, preserving
   // the shallow relief and the little face even as the clone is recalled.
   oval('#359f98',0,-.075,0,.41,.105,.4,stamp);
   oval('#72f7ee',0,0,0,.385,.16,.37,stamp);
   for(const side of [-1,1])oval('#183948',side*.115,.115,.17,.028,.03,.043,stamp);
   oval('#e4fff1',-.157,.133,-.066,.074,.022,.04,stamp);
   batch(stamp);return stamp;
 });
 const tokens=([-1,1] as const).map(k=>{
   const light=b.part(new T.OctahedronGeometry(.22),gold,4.32*k,.85,1.65*k,1,1,1,root);return light;
 });
 const glow=stage.glow('#ffe697',3,.67);root.add(glow);
 // Track the ball from the player's actual release point, independently of later movement.
 let release:Point=[0,0],releasedAt=-10,previous=0;
 const terrain=(i:number)=>platforms.has(i)?.66:0;
 function update(t:number,player:Point,air:boolean,pop:number){
   const [x,z]=s.goal,h=terrain(s.action==='cast'&&!s.feb?1:s.index);
   const f=Math.min(1,Math.max(0,s.end/1.64)),pulse=s.pulse;
   hardware.scale.x=s.side*originalSide;
   stamps.forEach((m,i)=>{m.visible=i<s.index;m.position.y=.08*Math.sin(4*t+i);});
   if(s.feb)art.stand.rotation.y=.08*Math.sin(t*.76)+.08*pop;
   pieces.forEach((piece,i)=>{
     const a=steps[i][0];
     if(a==='time')piece.rotation.y=i===s.index?pulse*Math.PI*2:0;
     if(a==='flat'||a==='pin'||a==='cast')piece.position.y=(i<s.index?-.06:0);
     if(a==='finish')piece.scale.y=i===s.index?1.45:.63;
   });
   goal.visible=s.end<0;goal.position.set(x,h+.092,z);goal.scale.setScalar(1+.08*Math.sin(5*t));
   glow.position.set(x,h+.24,z);glow.visible=goal.visible;
   goal.material.color.set(s.timed&&!s.open?'#ffc75f':'#94ffde');
   block.visible=s.action==='slide';block.position.set(s.sliding?player[0]:x,.14,z);
   land.visible=!s.feb&&s.action==='cast';const [tx,tz]=s.point();land.position.set(tx,.14,tz);
   sweep.visible=s.action==='cast'||family==='orbit'&&s.end<0;
   sweep.position.set(x+Math.sin(pulse*6.283)*1.41,.76,z-1);sweep.rotation.y=pulse*3.14159;
   if(s.action==='cast'){
     sweep.position.set(x+(s.open?Math.sign(x)*1.15:0),.67,-1.31);
     sweep.rotation.y=0;sweep.scale.z=1.4;
   }
   sweep.scale.x=s.open?.25:1;
   wave.visible=s.end<0&&(family==='echo'||family==='orbit'||s.timed&&s.action!=='cast');
   wave.position.set(x,s.action==='shield'?.54:.16,z);
   if(family==='echo'){
     wave.position.set(0,s.action==='shield'?.59:.17,-5.05);
     wave.scale.setScalar(Math.max(.04,Math.hypot(x,z+5.05)*pulse/.66));
   }
   else wave.scale.setScalar(Math.max(.1,2.65-pulse*3.07));
   wave.material.color.set(s.open?'#91faff':'#ffab64');
   opponent.position.set(s.point(s.lap*3)[0]*Math.min(1,s.index%3===0?s.hold*1.4:1),0,-3.94);
   opponent.rotation.y=.25*Math.sin(t*3);
   memory.forEach((m,i)=>{
     const returning=gate===5&&s.action==='finish'&&pop>0;
     m.visible=!!s.imprints[i]||returning;
     if(!m.visible)return;
     const from=s.imprints[i]??s.point(i*2),u=returning?1-pop:0;
     m.position.set(from[0]*(1-u)+player[0]*u,.26+.94*Math.sin(Math.PI*u),from[1]*(1-u)+player[1]*u);
     m.scale.setScalar(1-u*.83);
   });
   tokens.forEach(m=>{m.rotation.y=t*2;m.position.y=.79+.13*Math.sin(t*3);
     if(air&&Math.hypot(m.position.x-player[0],m.position.z-player[1])<.65)m.visible=false;});
   messenger?.(t);
   art.motion(t,f,pop);
   const scale=(s.feb&&model==='grotto'?.84:model==='windmill'||model==='eiffel'||model==='skytree'?.73:.93)+.07*f+.025*pop;
   art.stand.scale.setScalar(scale);
   if(sport){
     if(previous!==s.index&&steps[previous][0]==='shot'){release=[...player];releasedAt=t;}
     previous=s.index;
     const u=Math.min(1,(t-releasedAt)/.92),ball=art.moving;
     const tennis=model==='tennis',hoop=model==='court';
     let bx=player[0]+.42,by=s.feb&&!hoop?.16:hoop?.36+.56*Math.abs(Math.sin(t*5)):.63,bz=player[1]-.1;
     if(u<1){
       const endX=s.feb&&!hoop?0:tennis?-Math.sign(release[0])*2.65:hoop?0:release[0];
       const endZ=s.feb&&!hoop?-6.52:hoop?-6.56+.32*scale:tennis?-8.18:-4.65;
       bx=release[0]*(1-u)+endX*u;bz=release[1]*(1-u)+endZ*u;
       by=(s.feb&&!hoop?.16:1.19)*(1-u)+(s.feb&&!hoop?.16:hoop?3*scale+.06:.39)*u+4*u*(1-u)*(hoop?1.94:tennis?2.08:s.feb?.02:.56);
     }else if(tennis&&s.action==='shot'){
       const v=Math.min(1,pulse/.52);
       bx=-x*(1-v)+x*v;bz=-7.3*(1-v)+z*v;by=.59+5.71*v*(1-v);
     }
     ball.visible=s.end<0&&(u<1||s.action!=='finish');
     ball.position.set(bx/scale,(by-.06)/scale,(bz+6.56)/scale);
     ball.rotation.x=t*(hoop?3:7);
   }
 }
 return {root,world,update,tokens};
}
