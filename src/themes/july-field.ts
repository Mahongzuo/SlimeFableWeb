// Fictional illuminated paper course. Bake the deck and stair before batching the scenery.
import * as T from 'three';
import {workbench,batch,bakeDesk,texture,fibers} from './jan01-chapter';
import {julySculpture} from './july-models';
import {settingFor} from '../../content/july-book';
import type {Stage} from '../level/stage';
import type {JulyRun,Point} from '../templates/july-field';
const aqua='#85ffe6',wood='#814c37';
const gold='#ffbd52',ink='#25374b',milk='#ffeac1',red='#ce5941',jade='#22897e';
export function julyField(stage:Stage,s:JulyRun){
 const b=workbench(stage),{root,fixed,box,cylinder,oval}=b;
 const {day,model,gate}=s.page;
 const setting=settingFor(model),plate=julySculpture(b,day,gate);
 if(day==='0701'&&gate===1){
   for(let i=-4;i<=4;i++){
     const x=i*1.53,h=2.93+1.87*Math.abs(Math.sin(i*1.97)),z=-9.9-Math.cos(i);
     cylinder(i%2?'#517998':'#577e7c',x,h*.4,z,.48,1.65,h*.8);
     cylinder('#fff8e8',x,h*.9,z,.012,.48,h*.2);
   }
   const train=plate.moving;
   for(let i=1;i<=2;i++){
     const x=-i*2.36;
     box(milk,x,1.54,.85,2.21,.95,.76,train);
     box(jade,x,2.05,.85,2.27,.11,.86,train);
     for(let j=-2;j<=2;j++)box(ink,x+j*.39,1.68,1.25,.3,.36,.064,train);
     for(const v of [-1,1])oval(ink,x+.74*v,1.14,1.19,.16,.16,.1,train);
   }
   plate.motion=(_,f)=>{train.position.x=.87+2.24*f;};
 }
 const map=texture(1024,1024,g=>{
   g.fillStyle={stars:'#24416d',town:'#48636d',river:'#267780',study:'#985642',ridge:'#497069',grove:'#38755a'}[setting];
   g.fillRect(0,0,1024,1024);
   fibers(g,1024,1024,6500);
   g.strokeStyle='#fff4c926';g.lineWidth=1.5;
   for(let i=0;i<32;i++){g.beginPath();g.moveTo(0,i*32);g.lineTo(1024,i*32);g.stroke();}
   for(const r of [18,32]){g.strokeStyle='#ffcf87aa';g.lineWidth=3;g.strokeRect(r,r,1024-r*2,1024-r*2);}
   g.save();g.translate(512,512);g.rotate(+day%5);
   if(model==='car'||gate===5){
     for(const w of [164,239,303]){g.beginPath();g.ellipse(0,0,w,w*1.32,0,0,Math.PI*2);g.stroke();}
   }else for(let i=0;i<48;i++){
     g.rotate(Math.PI/24);g.fillStyle='#ffde874d';g.fillRect(-2,319,4,i%4?12:27);
   }
   g.restore();
   for(const x of [82,942])for(const y of [82,942]){
     for(let i=0;i<6;i++){g.save();g.translate(x,y);g.rotate(i*Math.PI/3);g.fillStyle=milk;g.beginPath();g.ellipse(0,22,6,14,0,0,7);g.fill();g.restore();}
   }
 });
 const deck=box(stage.toon('#fff',{map}),0,-.24,-1.76,11,.48,13.52,fixed,'solid-july');deck.userData.walkTarget=true;
 plate.stand.position.set(0,.06,-6.59);
 if(s.page.actions[0]==='w'){
   const [x,z]=s.goal;
   for(let i=0;i<3;i++){
     const h=.2*(i+1);
     box(i%2?jade:ink,x,h/2,z-.68-i*.48,1.7,h,.48,fixed,'solid-stair');
     box(gold,x,h-.05,z-.43-i*.48,1.64,.06,.018);
   }
 }
 const world=bakeDesk(stage,fixed);
 for(const sign of [-1,1]){
   for(let i=0;i<9;i++){
     const x=sign*5.37,z=4.54-i*1.55;
     box(ink,x,.33,z,.17,.66,.18);
     cylinder(gold,x,.69,z,.16,.17,.09);
     if(i<8)box(ink,x,.46,z-.775,.1,.12,1.37);
     if(i%2===0){
       oval(i%4?gold:red,x,.96,z,.18,.29,.18);
       cylinder(ink,x,1.25,z,.04,.26,.14);
     }
   }
   for(let k=0;k<6;k++){
     const x=sign*(4.62+.15*Math.sin(k)),z=-4.75-k*.6;
     box(wood,x,.21,z,.68,.42,.54);
     for(let j=0;j<3;j++)oval(j===1?jade:'#62ac72',x+(j-1)*.16,.66,z,.12,.41,.18).rotation.z=(1-j)*.47;
     oval(k%2?milk:gold,x,1.1,z,.16,.18,.14);
   }
 }
 batch(fixed);
 const targets=b.group(),lights=b.group();

 let signature='';
 const halo=(r:number,c:string,parent:T.Group=root)=>{
   const m=b.part(new T.TorusGeometry(r,.052,7,48),c,0,0,0,1,1,1,parent);
   m.rotation.x=-Math.PI/2;return m;
 };
 function place(){
   const sig=s.side+'/'+s.guard;
   if(sig===signature)return;
   signature=sig;
   for(const g of [targets,lights]){
     g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});g.clear();
   }
   s.page.actions.forEach((a,i)=>{
     const [x,z]=s.point(i),part=b.group(targets);part.position.set(x,0,z);
     cylinder(ink,0,.037,0,.5,.52,.074,part);
     cylinder(a==='f'?red:jade,0,.088,0,.39,.41,.028,part);
     if(a==='g'){
       const [u,v]=s.pad(i);
       cylinder(gold,u-x,.074,v-z,.53,.57,.148,part);
       cylinder(ink,u-x,.17,v-z,.37,.39,.045,part);
       for(let j=0;j<7;j++)oval(gold,(u-x)*(j+1)/8,.24,(v-z)*(j+1)/8,.044,.044,.044,part);
     }
     if(a==='f')for(const sign of [-1,1]){
       box(ink,sign*.91,.43,0,.15,.86,.15,part);oval(gold,sign*.91,.98,0,.19,.24,.19,part);
     }
     if(a==='j'||a==='s')halo(.59,gold,part).position.y=.95;
     if(a==='d')for(const sign of [-1,1])box(milk,.52*Math.sign(-x),.036,.26*sign,1.04,.052,.06,part);
     if(a==='c'||a==='h')for(let j=0;j<6;j++)oval(milk,.43*Math.cos(j*Math.PI/3),.11,.43*Math.sin(j*Math.PI/3),.056,.054,.056,part);
     batch(part);
     const [u,v]=a==='g'?s.pad(i):[x,z];
     const light=oval(a==='g'?aqua:gold,u,.33,v,.28,.21,.28,lights);
     light.geometry=light.geometry.clone();
   });
 }

 const goal=halo(.72,gold),wave=halo(1,aqua);
 const glow=stage.glow('#ffd65d',2.89,.78);root.add(glow);
 const tokens=[-1,1].map(v=>b.part(new T.OctahedronGeometry(.23),gold,v*4.38,.8,v*1.93,1,1,1,root));
 const rival=b.group();
 if(gate===6){
   oval(ink,0,0,0,.69,.54,.48,rival);box(milk,0,.01,.4,.94,.28,.14,rival);
   for(const side of [-1,1]){
     oval(ink,side*.21,0,.5,.052,.086,.034,rival);oval(red,side*.75,.06,0,.21,.24,.24,rival);
   }
   batch(rival);
 }
 const orb=oval(gold,0,0,0,.19,.19,.19,root);
 const burst=new T.InstancedMesh(new T.OctahedronGeometry(.113),stage.toon(gold),32),matrix=new T.Matrix4();
 burst.frustumCulled=false;root.add(burst);
 function update(t:number,p:Point,air:boolean,pop:number){
   place();
   const [x,z]=s.goal;
   const end=Math.min(1,Math.max(0,s.end/1.7)),progress=s.index/(s.page.actions.length-1);
   goal.visible=s.end<0;goal.position.set(x,.18,z);goal.scale.setScalar(1+.042*Math.sin(5*t));
   glow.position.set(x,.24,z);glow.visible=goal.visible;
   lights.children.forEach((o,i)=>{o.visible=i<s.index||s.end>=0;o.position.y=.3+.056*Math.sin(3*t+i);});
   wave.visible=goal.visible&&(s.timed||s.filling);
   wave.position.set(x,s.action==='h'?.63:.24,z);
   wave.scale.setScalar(s.filling?1.12-s.hold:.56+1.8*(1-s.pulse));
   wave.material=stage.toon(s.open?aqua:red);
   rival.visible=s.end<0&&s.action!=='f';
   rival.position.set(Math.cos(t*1.46)*1.52,1+.2*Math.sin(3*t)+pop*.65,-4.74-pop*.72);
   rival.rotation.z=.12*Math.cos(3*t)+pop*.54;
   rival.scale.setScalar(1-.12*s.index);
   orb.visible=gate===6&&rival.visible;
   const u=pop>0?1-pop:s.timed?Math.abs(.62-s.pulse)*1.45:.5+.5*Math.sin(3*t);
   orb.position.set(x+(rival.position.x-x)*u,.65+Math.sin(u*3.14),z+(-4.74-z)*u);
   tokens.forEach(o=>{o.rotation.y=t*2;o.position.y=.79+.12*Math.sin(t*3);
     if(air&&Math.hypot(o.position.x-p[0],o.position.z-p[1])<.71)o.visible=false;});
   plate.motion(t,progress*.29+end*.71,pop);
   plate.stand.scale.setScalar(.88+.07*end+.024*pop);
   burst.visible=pop>0;
   if(pop>0){
     const finale=s.end>=0;
     for(let i=0;i<32;i++){
       const a=i*2.4,r=(1-pop)*(.5+i%6*.15)*(finale?3:1);
       matrix.makeScale(pop,pop,pop).setPosition((finale?0:p[0])+Math.sin(a)*r,.42+Math.sin(pop*3.14)*(finale?3.4:1.2)+.1*(i%4),(finale?-5:p[1])+Math.cos(a)*r);
       burst.setMatrixAt(i,matrix);
     }
     burst.instanceMatrix.needsUpdate=true;
   }
 }
 return {world,root,tokens,update};
}
