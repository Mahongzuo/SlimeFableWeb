// Fictional mechanical exhibits. All panels and ornaments have separate depth.
import * as T from 'three';
import {batch,workbench} from './jan01-chapter';
import {landmark} from './january-chapters';
import {exhibits} from '../../content/february-field';
import type {Stage} from '../level/stage';

type Bench=ReturnType<typeof workbench>;
const ink='#203049',gold='#f4b444',paper='#ffedc2',red='#be4038',blue='#3982ac',jade='#238880',wood='#914632';
const sharedModels=['desk','type','keys','curtain','press','paint','hall','museum','plans','orbit','gear','meter','flame','dome','ship','sub','plane','canyon','bridge','gate','court','rocket'];
export function februaryModel(b:Bench,model:string,day:string){
 if(sharedModels.includes(model))return landmark(b,model);
 const stand=b.group(),moving=b.group(stand),n=Number(day)%4;
 const trim=[red,blue,jade,'#8b507b'][n];
 const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,g=stand)=>b.box(c,x,y,z,w,h,d,g);
 const ball=(c:string,x:number,y:number,z:number,w:number,h=w,d=w,g=stand)=>b.oval(c,x,y,z,w,h,d,g);
 const ring=(c:string,x:number,y:number,z:number,r:number,t=.06,g=stand)=>b.part(new T.TorusGeometry(r,t,8,40),c,x,y,z,1,1,1,g);
 const disc=(c:string,x:number,y:number,z:number,r:number,depth:number,g=stand)=>{
   const m=b.cylinder(c,x,y,z,r,r,depth,g);m.rotation.x=Math.PI/2;return m;
 };
 const bar=(c:string,x:number,y:number,u:number,v:number,z:number,r:number,g=stand)=>{
   const m=box(c,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),r,r,g);
   m.rotation.z=Math.atan2(v-y,u-x);return m;
 };
 const sides=[-1,1];
 let motion=(t:number,f:number,p:number)=>{moving.position.y=.04*Math.sin(2*t)+f*.53+p*.17;};
 switch(model){
 case 'skytree':{
   // Cross-braced legs, two glazed observation decks and an extending broadcast mast.
   const stone='#dce9ee',glass='#488cbb';
   const tube=(c:string,r:number,r0:number,y:number,h:number,g=stand)=>b.cylinder(c,0,y,0,r,r0,h,g);
   tube(ink,1.46,1.57,.12,.24);
   tube(stone,1.39,1.47,.31,.14);
   tube(blue,.24,.48,1.88,3.08);
   const joint=(n:number,i:number)=>{
     const a=Math.PI*i/3+.1*n,r=1.22-.15*n;
     return new T.Vector3(r*Math.cos(a),.36+n*.498,r*Math.sin(a));
   };
   const strut=(a:T.Vector3,z:T.Vector3,w:number)=>{
     const m=b.cylinder(stone,0,0,0,w,w,a.distanceTo(z),stand);
     m.position.copy(a).lerp(z,.5);
     m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),z.sub(a).normalize());
   };
   for(let n=0;n<6;n++)for(let i=0;i<6;i++){
     strut(joint(n,i),joint(n+1,i),.044);
     strut(joint(n,i),joint(n+1,i+(n%2?1:-1)),.026);
   }
   tube(stone,.26,.32,4.09,1.1);
   for(const [y,r] of [[3.34,.92],[4.46,.58]]){
     tube(stone,r,.46*r,y,.34);
     tube(glass,r,r,y+.29,.24);
     tube(gold,r+.03,r+.03,y+.44,.06);
     tube(stone,r*.7,r,y+.52,.1);
   }
   tube(ink,.15,.23,5.19,.32);
   tube(stone,.072,.12,5.55,.94,moving);
   for(let i=0;i<3;i++)tube(red,.122,.126,5.52+i*.19,.068,moving);
   ball('#ffda76',0,6.055,0,.138,.138,.138,moving);
   for(const r of [.32,.6])ring(gold,0,6.055,0,r,.026,moving);
   motion=(t,f,p)=>{moving.position.y=f*.32+.045*p;moving.rotation.y=.36*Math.sin(t*2);};
   break;
 }
 case 'palace':case 'grotto':case 'crown':{
   const cave=model==='grotto',expo=model==='crown',count=cave?9:expo?5:3;
   if(cave)for(let i=-5;i<=5;i++){
     const h=3+Math.cos(i*.52)*1.1+.45*Math.sin(i*3);
     b.part(new T.DodecahedronGeometry(1),i%2?'#c4784b':'#d59157',i*.85,h*.36,-1.1,.97,h*.75,.72,stand);
   }
   for(let i=0;i<count;i++){
     const step=cave?.52:expo?.58:1.09,y=.22+i*step,w=cave?3.35-i*.207:expo?2.3+i*.85:5.6-i*1.27;
     box(expo?red:'#883d33',0,y+.37*step,0,w*.77,.74*step,1.1);
     for(let j=-2;j<=2;j++){
       box(expo?'#e75d36':gold,j*w*.14,y+.35*step,.59,w*.055,.63*step,.1);
       if(!expo)box('#ffda79',j*w*.14,y+.36*step,.655,w*.034,.42*step,.04,moving);
     }
     box(expo?'#d83323':cave?jade:gold,0,y+step*.87,0,w,.26*step,1.53);
     for(const s of sides)bar(expo?red:gold,s*w*.42,y+step*.83,s*w*.54,y+step*1.11,.79,.094);
   }
   box(wood,0,.11,0,6,.22,1.62);
   motion=(t,f,p)=>{moving.scale.x=.6+.38*f+.02*Math.sin(t*3);moving.position.z=.08*f+p*.06;};
   break;
 }
 case 'bus':case 'train':case 'diner':{
   const cafe=model==='diner',rail=model==='train';
   box(ink,0,.19,0,6.5,.38,1.66);
   box(cafe?jade:rail?ink:'#dba73c',0,1.56,0,5.4,2.01,1.35,moving);
   box(paper,0,2.7,0,5.64,.27,1.53,moving);
   box(red,0,1.09,.707,5.39,.22,.08,moving);
   for(let i=-2;i<=2;i++){
     const x=i*1.02;
     box(wood,x,1.95,.71,.93,.96,.1,moving);
     box(cafe?'#ffdc83':'#8fd5e5',x,1.95,.78,.78,.8,.064,moving);
     box(paper,x,2.12,.83,.78,.042,.044,moving);
     if(cafe){
       box(i%2?red:paper,x,2.71,1,.98,.19,.8,moving).rotation.x=.29;
       b.cylinder(ink,x,.52,1.49,.062,.1,.9,stand);
       b.cylinder(red,x,1.02,1.49,.32,.28,.17,stand);
     }
   }
   if(cafe)box(wood,0,1.37,1,5.8,.19,.57);
   else for(const x of [-1.8,1.8]){
     disc(ink,x,.69,.68,.42,.24,moving);disc(gold,x,.69,.816,.21,.052,moving);
   }
   if(rail){b.cylinder(wood,-1.85,3.16,0,.38,.25,.67,moving);b.cylinder(ink,-1.85,3.59,0,.49,.49,.19,moving);}
   motion=(t,f,p)=>{moving.position.x=cafe?0:1.66*f;moving.position.y=.04*p;};
   break;
 }
 case 'camera':case 'radio':case 'phone':case 'screen':{
   box(wood,0,.26,0,4.9,.52,1.65);
   box(model==='phone'?red:ink,0,1.69,0,3.7,2.36,1.24);
   box(gold,0,1.64,.67,3.47,2.02,.12);
   if(model==='camera'){
     for(const x of [-.91,.91]){
       disc(ink,x,3.42,0,.87,.44);ring(gold,x,3.42,.26,.78);
       for(let j=0;j<6;j++)disc(paper,x+.49*Math.cos(j*1.047),3.42+.49*Math.sin(j*1.047),.24,.17,.06);
     }
     disc(ink,0,1.66,.85,.95,.33);ring(paper,0,1.66,1.08,.79);
     disc(blue,0,1.66,1.13,.66,.14);ball(paper,-.22,1.88,1.23,.14,.14,.04,moving);
   }else if(model==='phone'){
     disc(ink,0,1.66,.83,.91,.2);
     for(let j=0;j<10;j++)disc(paper,.68*Math.cos(j*.628),1.66+.68*Math.sin(j*.628),.97,.13,.102);
     box(ink,0,3.36,0,3.47,.38,.63,moving);
     for(const x of sides)ball(ink,x*1.55,3.18,0,.53,.42,.5,moving);
   }else{
     box('#336a79',-.38,1.65,.78,2.43,1.73,.16);
     for(let j=0;j<13;j++)box('#86f2d7',-1.43+j*.173,1.65,.899,.097,.28+.95*Math.abs(Math.sin(j)),.04,moving);
     for(const y of [1.2,2.02])disc(ink,1.19,y,.82,.32,.19);
     if(model==='radio')for(const side of sides)bar(ink,0,2.87,1.62*side,4.13,-.16,.068);
     motion=(t,f,p)=>{moving.scale.y=.66+.28*Math.sin(t*5)+.2*f;moving.position.y=1.65*(1-moving.scale.y);};
   }
   break;
 }
 case 'satellite':case 'lander':case 'helix':case 'prism':{
   const dna=model==='helix',light=model==='prism';
   b.cylinder(ink,0,.25,0,1.5,1.84,.5,stand);b.cylinder(gold,0,.56,0,1.46,1.46,.12,stand);
   moving.position.y=2.48;
   if(dna){
     for(let j=0;j<17;j++){
       const angle=j*.47,y=(j-8)*.21;
       box(paper,0,y,0,2.07,.08,.09,moving).rotation.y=angle;
       for(const s of sides)ball(s===1?red:jade,s*1.03*Math.cos(angle),y,-s*1.03*Math.sin(angle),.173,.173,.173,moving);
     }
   }else if(light){
     b.part(new T.CylinderGeometry(1.6,1.6,1.3,3),blue,0,0,0,1,1,1,moving).rotation.x=Math.PI/2;
     for(let i=0;i<6;i++)bar([red,'#ff993e',gold,jade,blue,'#8c50ac'][i],.25,2.4,3.11,1.5+i*.4,.84,.104);
     bar(paper,-3.1,2.4,0,2.4,.9,.13);
   }else{
     b.cylinder(gold,0,0,0,.57,.83,1.5,moving);
     for(const s of sides){
       box(paper,s*1.6,0,0,2,.14,.16,moving);
       for(let j=0;j<4;j++)for(let k=-1;k<=1;k++)
         box((j+k)%2?blue:'#395699',s*(1+j*.48),k*.46,.13,.45,.43,.1,moving);
       if(model==='lander')bar(paper,s*.37,-.49,s*1.16,-1.41,.34,.11,moving);
     }
     b.cylinder(paper,0,1.04,0,.91,.17,.59,moving);
     ball(red,0,1.48,0,.14,.14,.14,moving);
   }
   motion=(t,f,p)=>{moving.rotation.y=dna?t*.56:.32*Math.sin(t)+f*1.08;moving.rotation.z=light?0:.09*Math.cos(t);moving.position.y=2.48+.1*Math.sin(t*2)+(model==='lander'?-.69:1.02)*f;};
   break;
 }
 case 'ski':case 'curling':case 'hockey':{
   for(const s of sides){
     b.part(new T.ConeGeometry(1,1,7),blue,2.26*s,1.6,-1.3,1.74,3.2,1.22,stand);
     b.part(new T.ConeGeometry(1,1,7),paper,2.26*s,2.88,-1.3,.78,1.32,.61,stand);
     box(red,s*1.79,1.34,0,.16,2.68,.18);
     if(model==='ski'){
       box(trim,s*2.2,2.23,.11,.73,.72,.09);
       for(const j of [0,1])box(paper,s*1.79,.64+j*.73,.01,.18,.33,.21);
     }
   }
   if(model==='ski'){
     bar(paper,-2.34,3.13,2.34,3.13,0,.35);
     for(let i=-4;i<=4;i++)box(i%2?ink:gold,i*.42,3.13,.21,.406,.29,.09);
     ring(gold,0,1.84,0,.73,.11,moving);
     // A different centre emblem and finishing gesture on each type of ice course.
     const jump=['0204','0214','0215'].includes(day),dance=['0219','0220','0225'].includes(day);
     const spokes=jump?3:dance?6:4;
     for(let i=0;i<spokes;i++){
       const a=i*Math.PI*2/spokes;
       bar(paper,.1*Math.cos(a),1.84+.1*Math.sin(a),.56*Math.cos(a),1.84+.56*Math.sin(a),0,.069,moving);
       ball(trim,.54*Math.cos(a),1.84+.54*Math.sin(a),.06,.085,.085,.085,moving);
     }
     motion=(t,f,p)=>{
       moving.position.y=jump?f*1.62:.12*Math.sin(t*2)+.3*p;
       moving.rotation.y=dance?t*.77+f*3.14:.29*Math.sin(t*2)+f*Math.PI;
     };
   }else{
     box(red,0,2.72,0,3.8,.16,.2);
     for(let i=-6;i<=6;i++)box(paper,i*.27,1.31,-.14,.037,2.62,.04);
     for(let i=1;i<=9;i++)box(paper,0,i*.28,-.19,3.47,.036,.043);
     b.cylinder(ink,0,0,0,.35,.36,.18,moving);
     if(model==='curling')ball(red,0,.13,0,.22,.12,.21,moving);
     motion=()=>{};
   }
   break;
 }
 case 'stele':case 'mill':case 'reeds':{
   if(model==='stele'&&day==='0207'){
     // The memorial is a quiet lantern and a track, distinct from the obelisk.
     box(ink,0,.21,0,4.75,.42,1.65);
     box('#8c8981',0,.54,0,3.48,.24,1.27);
     box('#c3ad8f',0,1.99,0,1.49,2.66,.84);
     box(ink,0,2.08,.47,.83,1.95,.16);
     box(gold,0,3.42,0,1.68,.20,1);
     box('#ffe3a8',0,3.86,0,.67,.68,.58);
     box(ink,0,4.26,0,1.02,.12,.88);
     for(const side of sides){
       box(wood,side*.33,3.86,.32,.067,.68,.067);
       box('#7d694c',side*.18,2.06,.59,.053,1.48,.063);
     }
     for(let j=0;j<7;j++)box(gold,0,1.42+j*.21,.646,.57,.056,.044);
     motion=(_,f)=>{moving.position.y=.1*f;};
   }else if(model==='stele'){
     for(let i=0;i<3;i++)box(ink,0,.14+.28*i,0,3.1-i*.54,.28,1.8-i*.28);
     b.part(new T.CylinderGeometry(.61,.88,3,4),paper,0,2.34,0,1,1,1,stand).rotation.y=Math.PI/4;
     b.part(new T.ConeGeometry(.61,.73,4),gold,0,4.205,0,1,1,1,stand).rotation.y=Math.PI/4;
   }else if(model==='mill'){
     b.cylinder(paper,0,1.4,0,.77,1.22,2.8,stand);
     b.cylinder(red,0,3.18,0,0,1.08,.76,stand);
     moving.position.set(0,2.64,1.18);
     for(let i=0;i<4;i++){const a=i*Math.PI/2;box(wood,1.12*Math.cos(a),1.12*Math.sin(a),0,1.97,.39,.1,moving).rotation.z=a;}
     disc(gold,0,0,.07,.32,.21,moving);
     motion=(t,f)=>{moving.rotation.z=-t*.55-f*2;};
   }
   for(let i=-9;i<=9;i++){
     const x=i*.31,h=(model==='reeds'?1.4:.4)+.32*(1+Math.sin(i*7));
     bar(jade,x,0,x+.12,h,1.21,.056);
     if(model==='stele'){
       for(let j=0;j<5;j++)ball(paper,x+.12+.10*Math.cos(j*1.257),h+.10*Math.sin(j*1.257),1.21,.081,.089,.05,moving);
       ball(gold,x+.12,h,1.28,.065,.065,.045,moving);
     }else ball(gold,x+.12,h,1.21,.12,.24,.12);
   }
   break;
 }
 case 'tea':{
   b.cylinder(wood,0,.3,0,2.31,2.6,.6,stand);
   b.cylinder(jade,0,.68,0,1.94,1.23,.16,stand);
   b.cylinder(paper,0,1.44,0,1.69,.83,1.36,stand);
   b.cylinder(blue,0,2.17,0,1.73,1.69,.1,stand);
   for(let i=-4;i<=4;i++)ball(jade,1.28*Math.sin(i*.34),1.48,1.28*Math.cos(i*.34),.18,.28,.16);
   b.cylinder(paper,0,2.48,0,.62,1.48,.43,moving);
   b.cylinder(blue,0,2.86,0,.44,.31,.34,moving);
   motion=(t,f)=>{moving.position.y=.12+.09*Math.sin(t*2)+f;moving.rotation.z=-.34*f;};
   break;
 }
 case 'stamp':case 'maple':case 'chess':{
   box(wood,0,.23,0,4.6,.46,1.4);
   box(model==='stamp'?red:paper,0,2.12,0,4.08,3.25,.24,moving);
   if(model==='chess'){
     for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i+j)%2)box(ink,(i-3.5)*.39,2.12+(j-3.5)*.39,.16,.39,.39,.1,moving);
   }else if(model==='maple'){
     for(let i=-3;i<=3;i++)bar(red,0,1.45,1.25*Math.sin(i*.68),2.2+Math.cos(i*.68),.18+i*.012,.32,moving);
   }else{
     for(let i=-7;i<=7;i++)for(const s of sides)ball(paper,i*.26,2.12+s*1.54,.14,.088,.088,.06,moving);
     for(const x of [-.82,.82])disc(gold,x,2.26,.16,.44,.12,moving);
     disc(ink,0,2.16,.22,.94,.16,moving);disc(gold,0,1.85,.34,.56,.1,moving);
     for(const x of [-.36,.36])disc(paper,x,2.43,.35,.115,.11,moving);
   }
   break;
 }
 case 'violin':{
   for(const s of sides)box(wood,s*.63,.34,0,.14,.68,.86);
   for(const y of [1,2.22])ball(wood,0,y,0,y===1?1.18:.91,.96,.33);
   box(ink,0,3.28,.23,.39,2.63,.24);
   for(let j=0;j<4;j++)box(paper,(j-1.5)*.07,2.64,.39,.023,3.55,.031);
   for(let j=0;j<4;j++)ball(gold,j%2?.31:-.31,3.82+j*.19,.23,.17,.079,.087);
   bar(gold,-1.92,1.31,2.02,2.15,.55,.09,moving);
   motion=(t,f,p)=>{moving.position.x=(.36+p)*Math.sin(t*3);moving.position.y=f*.72;};
   break;
 }
 case 'gong':case 'record':{
   for(const s of sides)box(wood,s*2,1.94,0,.19,3.88,.55);
   box(wood,0,3.9,0,4.52,.22,.65);
   disc(model==='gong'?gold:ink,0,2,0,1.73,.31,moving);
   for(const r of [.65,1.39,1.62])ring(paper,0,2,.178,r,.034,moving);
   disc(trim,0,2,.23,.51,.16,moving);ball(gold,0,2,.36,.27,.27,.22,moving);
   motion=(t,f,p)=>{moving.rotation.y=(.09+p*.45)*Math.sin(t*6)+f*.68;};
   break;
 }
 default:throw Error('Missing February model '+model);
 }
 batch(stand);batch(moving);
 return {stand,moving,motion};
}

export function februaryExhibit(stage:Stage,day:string,gate:3|4){
 const bench=workbench(stage),model=exhibits[Number(day)-201][gate-3];
 const art=februaryModel(bench,model,day),def=gate===3;
 const scale=def?1.24:.68;
 bench.root.name=def?'fx-february-defense':'januaryMatchLandmark';
 bench.root.userData.walkThrough=true;
 bench.root.position.set(0,def?-.65:.04,def?-8.6:-1.19);
 bench.root.scale.setScalar(scale);
 const lamps=[-1,0,1].map(i=>{
   const x=i*1.46;
   bench.cylinder(ink,x,.15,1.97,.33,.45,.3);
   bench.cylinder(gold,x,.36,1.97,.29,.3,.12);
   return bench.oval('#86ffcc',x,.56,1.97,.26,.32,.26,bench.root);
 });
 batch(bench.fixed);
 return {
   destination:(i:number)=>lamps[i].getWorldPosition(new T.Vector3()),
   passed:()=>true,
   update(t:number,progress:number,finale:number){
     const f=Math.min(1,finale*.75);
     art.motion(t,f,progress*.48);
     art.stand.rotation.y=.22*Math.sin(progress*Math.PI)+.08*Math.sin(t);
     lamps.forEach((lamp,i)=>{lamp.scale.y=progress*3>=i+.99?.43+.07*Math.sin(t*5):.04;});
   }
 };
}
