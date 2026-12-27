import * as T from 'three';
import type {Stage} from '../level/stage';
import {aprilModel,type Model} from '../templates/april-gallery';

// A clockwork display on a turned walnut plinth. All measurements are in
// model space. Only the central spindle and the progress lamps move.
const shapes={
 box:new T.BoxGeometry(),tube:new T.CylinderGeometry(1,1,1,20),
 cone:new T.ConeGeometry(1,1,16),ball:new T.SphereGeometry(1,16,10),
 ring:new T.TorusGeometry(1,.065,6,36),gem:new T.OctahedronGeometry()
};
const cream='#ffedc3',gold='#efa847',ink='#26384b',wood='#93462e',jade='#60d6b3',red='#e65e43';
const half=Math.PI/2;
function miniature(stage:Stage,model:Model,day:number,gate:number){
 const base=new T.Group(),wheel=new T.Group(),needle=new T.Group();
 base.add(wheel);wheel.add(needle);
 base.name='fx-april-'+model;base.userData.walkThrough=true;
 const color=['#288b91','#526fb5','#b14359','#46775e','#d66939'][(day+gate)%5];
 const batches=new Map<T.Group,Map<keyof typeof shapes,T.Object3D[]>>();
 let parent=needle;
 function part(shape:keyof typeof shapes,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
   const node=new T.Object3D();node.position.set(x,y,z);node.scale.set(w,h,d);node.rotation.set(rx,ry,rz);node.updateMatrix();
   if(!batches.has(parent))batches.set(parent,new Map());
   const set=batches.get(parent)!;
   if(!set.has(shape))set.set(shape,[]);
   const list=set.get(shape)!;node.userData.color=new T.Color(c).multiplyScalar(1+.045*Math.sin(day+list.length*5));list.push(node);
 }
 const box=part.bind(null,'box'),ball=part.bind(null,'ball');
 const tube=(c:string,x:number,y:number,z:number,r:number,h:number,rx=0,rz=0)=>part('tube',c,x,y,z,r,h,r,rx,0,rz);
 const ring=(c:string,x:number,y:number,z:number,r:number,rx=0,ry=0)=>part('ring',c,x,y,z,r,r,r,rx,ry);
 const cone=(c:string,x:number,y:number,z:number,r:number,h:number)=>part('cone',c,x,y,z,r,h,r);
 const sides=[-1,1];
 const row=(n:number,fn:(x:number,i:number)=>void)=>{for(let i=0;i<n;i++)fn((i-(n-1)/2)*1.52/Math.max(1,n-1),i);};
 const screen=(x:number,y:number,z:number,w:number,h:number)=>{
   box(wood,x,y,z,w,h,.46);box(cream,x,y,z+.25,w-.1,h-.09,.06);box(ink,x,y,z+.29,w-.22,h-.19,.052);
 };
 switch(model){
 case 'organ':case 'harp':case 'piano':
   box(wood,0,.33,0,1.84,.45,.72);
   row(11,(x,i)=>{
     box(cream,x,.59,.19,.13,.09,.38);
     if(i%4!==2)box(ink,x+.068,.658,.09,.074,.07,.22);
     const h=model==='piano'?.6:model==='organ'?.75+.68*Math.abs(x):.71+.6*x;
     tube(model==='harp'?cream:i%2?gold:color,x,.55+h/2,-.12,model==='harp'?.016:.063,h);
     if(model==='organ')tube(cream,x,.53+h,-.12,.072,.055);
   });
   if(model==='harp')box(gold,0,1.26,-.12,1.89,.105,.19,0,0,.54);
   else if(model==='piano')box(wood,0,1.2,-.12,1.85,.12,.51);
   break;
 case 'train':case 'racer':case 'rover':
   box(color,0,.46,0,1.84,.31,.79);
   for(const s of sides)row(model==='racer'?2:3,(x,i)=>{
     const r=model==='train'&&i===0?.29:.223;
     tube(ink,x,.26,s*.41,r,.2,half);tube(gold,x,.26,s*.52,r*.61,.045,half);tube(wood,x,.26,s*.55,r*.28,.042,half);
   });
   if(model==='train'){
     box(red,-.52,.88,0,.64,.69,.73);box(cream,-.52,1,.38,.39,.31,.05);
     box(ink,-.52,1.27,0,.83,.12,.96);tube(ink,.33,.78,0,.29,.99,0,half);
     tube(gold,.85,.78,0,.24,.07,0,half);tube(wood,.56,1.17,0,.112,.33);tube(gold,.56,1.36,0,.16,.08);
   }else if(model==='rover'){
     tube(ink,.34,1,0,.046,1);screen(.34,1.53,0,.62,.4);box('#3b6199',-.47,.83,0,.92,.06,1.3,0,0,.24);
   }else{
     ball(gold,-.14,.62,0,.38,.22,.32);box(red,-.78,.81,0,.35,.1,1.08);box(ink,-.78,.67,0,.08,.31,.2);
     box(cream,.91,.35,0,.22,.08,1.16);
   }
   break;
 case 'atom':case 'orbit':case 'satellite':
   if(model==='satellite'){
     box(gold,0,.98,0,.55,.72,.54);tube(cream,0,1.42,0,.18,.18);
     for(const s of sides){box(ink,.72*s,.96,0,.84,.65,.1);
       for(let j=0;j<3;j++)for(let k=0;k<2;k++)box('#4869b1',s*(.46+j*.26),.81+k*.3,.068,.228,.264,.044);}
     tube(ink,0,.95,.35,.19,.22,half);tube(jade,0,.95,.48,.14,.06,half);
   }else{
     ball(model==='atom'?red:gold,0,1,0,.4,.4,.4);
     ring(cream,0,1,0,.92,.38,.17);ring(jade,0,1,0,.81,1.24,-.53);
     if(model==='atom')ring(gold,0,1,0,.85,.3,1.29);
     ball(cream,.86,1.15,-.19,.14,.14,.14);
     if(model==='orbit')ball(ink,.18,1,.35,.36,.36,.36);
   }break;
 case 'rocket':case 'beacon':case 'torch':
   if(model==='torch'){
     tube(wood,0,.6,0,.13,1.12);tube(gold,0,1.09,0,.36,.19);
     for(const s of [-1,0,1])part('gem',s?red:gold,.17*s,1.36,0,.16,s?.36:.66,.21,0,0,-s*.31);
   }else{
     tube(cream,0,.78,0,.32,1.34);tube(red,0,.66,0,.336,.28);cone(red,0,1.82,0,.335,.74);
     if(model==='rocket'){
       for(const s of sides){tube(color,.42*s,.54,0,.124,.76);cone(gold,.42*s,1.02,0,.124,.2);}
       tube(ink,0,1.19,.32,.142,.09,half);ring(gold,0,1.19,.38,.144);
     }else {tube(ink,0,1.34,0,.52,.13);tube(gold,0,1.61,0,.28,.41);cone(ink,0,1.95,0,.52,.35);}
   }break;
 case 'easel':case 'monitor':case 'camera':case 'radio':case 'case':
   screen(0,.92,0,1.68,1.12);
   if(model==='camera'){
     box(ink,-.4,1.53,0,.51,.19,.34);tube(color,0,.9,.49,.39,.41,half);ring(gold,0,.9,.71,.36);ball(ink,0,.9,.7,.27,.27,.12);
   }else if(model==='case'){
     box(cream,0,.92,.33,1.41,.88,.08);box(red,0,.92,.39,.66,.16,.09);box(red,0,.92,.39,.16,.66,.11);ring(wood,0,1.44,0,.26);
   }else if(model==='radio'){
     tube(cream,-.39,.93,.36,.28,.1,half);ring(wood,-.39,.93,.43,.22);
     for(const s of sides)tube(gold,.4,.92+s*.21,.37,.15,.12,half);
     tube(gold,.49,1.67,0,.023,.89,0,-.51);
   }else if(model==='monitor'){
     for(let j=0;j<4;j++)box(jade,-.26+j*.05,1.18-j*.14,.34,.64+.1*j,.044,.04);
     box(cream,0,.23,.42,1.58,.12,.46);row(9,x=>box(ink,x,.31,.43,.13,.054,.13));
   }else{
     box('#92d4d5',0,.9,.34,1.4,.85,.07);ball(gold,-.36,1.11,.4,.13,.13,.062);
     for(const s of sides){cone(s>0?color:jade,.24*s,.76,.44,.29,.56);box(wood,s*.53,.27,0,.09,.46,.18,0,0,s*.3);}
   }break;
 case 'tree':case 'flower':case 'vase':case 'crystal':
   if(model==='vase'){ball(color,0,.64,0,.54,.58,.54);tube(jade,0,1.13,0,.29,.52);tube(gold,0,1.4,0,.34,.08);}
   else row(5,(x,i)=>{
     const h=1.64-Math.abs(x)+.13*Math.sin(day+i);
     if(model==='crystal')part('gem',i%2?jade:color,x,h/2,0,.23,h/2,.29,0,0,-x*.42);
     else{
       tube(model==='tree'?wood:color,x,h/2,0,.034,h);
       if(model==='tree'){cone(color,x,h-.28,0,.44,.87);cone(jade,x,h+.09,0,.31,.68);}
       else {for(let j=0;j<5;j++)ball(i%2?cream:'#ff9381',x+.146*Math.sin(j*1.257),h+.146*Math.cos(j*1.257),.06,.101,.103,.067);
         ball(gold,x,h,.13,.089,.089,.076);ball(jade,x+.1,h*.61,0,.16,.062,.091);}
     }
   });break;
 case 'canopy':case 'kite':case 'wing':case 'ship':
   if(model==='ship'){
     ball(color,0,.41,0,1.11,.32,.45);box(cream,0,.68,0,1.59,.12,.68);tube(wood,0,1.22,0,.045,1.62);
     for(const s of sides)box(s===1?cream:red,s*.33,1.23,0,.57,s===1?1.15:.76,.078,0,0,s*.1);
   }else if(model==='wing'){
     ball(cream,0,1,0,.26,.24,1);box(color,0,1,.18,2.29,.1,.54);box(red,0,1.22,-.74,.105,.55,.37);
     box(color,0,1.07,-.71,1.01,.08,.28);for(const s of sides)tube(ink,.72*s,.81,.25,.143,.44,half);
   }else if(model==='kite'){
     part('gem',red,0,1.26,0,.84,.79,.125);for(const s of sides)part('gem',gold,s*.47,1.31,.05,.33,.29,.155);
     for(let j=0;j<4;j++)ball(jade,.11*Math.sin(j),.48-j*.132,0,.09,.07,.05);
   }else{
     for(let i=-2;i<=2;i++)ball(i%2?cream:red,i*.35,1.41-i*i*.046,0,.34,.43,.58);
     for(const s of sides)tube(cream,s*.44,.81,0,.017,1.26,0,-s*.57);
     ball(wood,0,.27,0,.3,.22,.3);
   }break;
 case 'city':case 'school':case 'dam':case 'bridge':case 'stage':
   row(5,(x,i)=>{
     const h=model==='city'?.67+((day+i*7)%13)*.094:model==='bridge'?i%2?1.62:.45:1.12;
     box(model==='school'||model==='stage'?red:color,x,h/2,0,.312,h,.54);
     for(let j=0;j<Math.floor(h/.29);j++)box(cream,x,.19+j*.29,.28,.16,.128,.045);
   });
   if(model==='bridge'||model==='dam'){box(wood,0,.54,0,2.22,.13,.68);for(const s of sides)box(gold,.7*s,1,.36,.042,1.46,.04,0,0,s*.54);}
   else if(model!=='city'){box(ink,0,1.19,0,2.16,.17,.87);for(const s of sides)box(gold,s*.48,1.49,0,1.09,.13,.8,0,0,-s*.33);
     tube(cream,0,1.25,.47,.23,.086,half);ring(wood,0,1.25,.53,.226);}
   break;
 case 'book':
   for(const s of sides){
     box(color,.48*s,.84,0,.98,1.46,.14,0,s*.22);box(cream,.49*s,.84,.09,.89,1.34,.13,0,s*.22);
     for(let j=0;j<5;j++)box(j===0?red:ink,.49*s,1.29-j*.195,.165,j===4?.42:.68,.044,.022,0,s*.22);
   }tube(gold,0,.85,.14,.045,1.44);break;
 case 'record':case 'compass':case 'ball':
   if(model==='ball'){
     for(const s of sides){tube(s===1?red:ink,s*.49,1.07,0,.417,.15,half);box(wood,s*.49,.48,0,.19,.62,.13);}
     ball(cream,0,1.55,.28,.175,.175,.175);
   }else{
     tube(model==='record'?ink:cream,0,1,0,.88,.19,half);
     for(const r of [.24,.66,.87])ring(gold,0,1,.11,r);
     if(model==='compass')for(const s of sides)part('gem',s===1?red:color,.14*s,1+.31*s,.18,.13,.414,.08,0,0,-.427);
     else tube(red,0,1,.14,.18,.1,half);
   }break;
 case 'helix':case 'coil':
   for(let i=0;i<12;i++){
     const y=.2+i*.14;
     if(model==='coil'){tube(ink,0,y,0,.27,.134);ring(gold,0,y,0,.49,half);}
     else{box(cream,0,y,0,1,.04,.04,0,i*.37);for(const s of sides)ball(s===1?color:red,s*.5*Math.cos(i*.37),y,-s*.5*Math.sin(i*.37),.085,.085,.085);}
   }break;
 default:{const missing:never=model;throw Error(missing);}
 }
 parent=base;
 tube(wood,0,-.19,0,1.18,.25);tube(gold,0,-.046,0,1.12,.051);tube(ink,0,.013,0,1.06,.065);
 for(const s of sides)for(let j=0;j<3;j++)ball(j===1?gold:cream,s*(.62+j*.19),-.178,.96-j*.19,.044,.044,.044);
 // A brass axle keeps the showpiece above the dial while it spins.
 tube(gold,0,.115,0,.115,.16);
 if(gate!==1){
   tube(ink,0,-1.75,0,.28,2.9);
   tube(gold,0,-.42,0,.47,.14);
   for(const s of sides)box(wood,.42*s,-.76,0,.126,1.14,.15,0,0,-.85*s);
 }
 const mat=stage.toon('#ffffff');
 for(const [group,types] of batches)for(const [shape,parts] of types){
   const mesh=new T.InstancedMesh(shapes[shape],mat,parts.length);
   parts.forEach((obj,i)=>{mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,obj.userData.color);});
   group.add(mesh);
 }
 const lamps=Array.from({length:3},(_,i)=>{
   const m=new T.Mesh(shapes.gem,stage.toon('#ffe498',{emissive:'#ffb446',emissiveIntensity:.65}));
   m.position.set((i-1)*.24,-.185,1.19);m.scale.setScalar(.09);base.add(m);return m;
 });
 return {base,wheel,needle,lamps};
}

// Small scenery outside the playable surface. All leaves, windows and rivets
// share one batch per primitive; the moving display stays independent.
function surround(stage:Stage,model:Model,day:number,gate:number){
 const root=new T.Group();root.name='fx-april-scenery';root.userData.walkThrough=true;
 const space=['orbit','atom','rocket','satellite','rover','helix','coil'].includes(model);
 const town=['train','city','dam','bridge','school','radio','monitor','racer','beacon'].includes(model);
 const salt=day*127+gate*83;
 let state=salt;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const tone=['#287976','#596da6','#be5f47','#637f65'][salt%4];
 const edge=[0,6.9,6.3,10.4,5.55,7.6,7.95][gate];
 const back=[0,73,12,9,6.7,15,15][gate];
 const batches=new Map<keyof typeof shapes,T.Object3D[]>();
 function put(shape:keyof typeof shapes,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0){
   const obj=new T.Object3D();obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.z=rz;obj.updateMatrix();
   obj.userData.color=new T.Color(c).multiplyScalar(.95+rnd()*.1);
   if(!batches.has(shape))batches.set(shape,[]);
   batches.get(shape)!.push(obj);
 }
 function tree(x:number,z:number,h:number){
   const base=h*.56;
   put('tube',wood,x,base*.5-.5,z,.12,base+1,.12);
   for(let j=-1;j<=1;j++){
     const cx=x+j*h*.18,cy=base+(j===0?.27:.09)*h;
     put('tube',wood,x+j*h*.083,base,z,.075,.48*h,.075,-j*.59);
     const blossom=(salt%3===1||!j)&&gate!==6;
     put('ball',blossom?'#da8275':'#448071',cx,cy,z,.215*h,.23*h,.195*h);
     put('ball',blossom?'#ffbea5':'#97c682',cx-.05*h,cy+.112*h,z+.045*h,.184*h,.18*h,.185*h);
     for(let k=0;k<4;k++)put('ball',blossom?'#ffe4cf':jade,cx+(rnd()-.5)*.26*h,cy+.2*rnd()*h,z+.209*h,.086,.065,.064);
   }
 }
 function house(x:number,z:number,h:number){
   put('box',tone,x,h/2-.64,z,1.82,h+1.28,1.78);
   for(const s of [-1,1]){
     put('box',ink,x+s*.54,h+.32,z,1.31,.14,2.2,-s*.46);
     put('box',wood,x+s*.88,h*.5,z+.91,.13,h+.03,.15);
     for(let j=.5;j<h-.12;j+=.72){
       put('box',ink,x+s*.41,j,z+.91,.62,.54,.096);
       put('box',rnd()>.3?cream:gold,x+s*.41,j,z+.98,.484,.4,.088);
       put('box',wood,x+s*.41,j,z+1.04,.058,.43,.046);
     }
   }
   put('tube',gold,x,h+.62,z,.1,.18,.1);
 }
 if(space){
   for(let i=0;i<100;i++){
     const r=.024+.058*rnd();
     put('gem',i%3?cream:jade,(rnd()-.5)*45,rnd()*13-1,-back-rnd()*11,r,r*1.48,r);
   }
   const x=gate===4?-.7:edge*.83;
   put('ball','#53779a',x,5.4,-back-7,2.67,2.67,2.67);
   put('ring',gold,x,5.4,-back-7,4.23,1.23,1.2,.37);
   for(let i=0;i<11;i++)put('ball','#c9c3ad',-edge+rnd()*edge*2,1+rnd()*2,-back-rnd()*3,.21,.16,.23);
 }else{
   for(let i=0;i<7;i++){
     const x=(i-3)*3.32,z=-back-1.45-rnd()*2.1;
     if(town||gate===6)house(x,z,2.6+rnd()*3.75);
     else tree(x,z,3.65+rnd()*3.5);
   }
 }
 for(const s of [-1,1])for(let i=0;i<(gate===1?13:gate===4?2:5);i++){
   const x=s*(edge+rnd()*.51),z=(gate===1?0:gate===4?1:4)-i*(gate===1?4.9:3.22);
   if(space){
     const h=1.22+(i%3)*.53;
     put('tube',ink,x,h*.5-1,z,.195,h+2,.195);
     put('tube',gold,x,h,z,.266,.13,.266);
     put('gem',jade,x,h+.36,z,.23,.43,.23);
     put('ring',cream,x,h+.39,z,.48,.48,.46);
   }else if(i%2||gate===4)tree(x,z,2.33+rnd()*1.76);
   else{
     put('tube',wood,x,.22,z,.083,3.8,.083);
     put('box',ink,x,2.06,z,1.34,.13,.17);
     for(const j of [-1,1]){
       put('tube',gold,x+j*.43,1.88,z,.029,.36,.029);
       put('ball',j===s?red:cream,x+j*.43,1.64,z,.225,.281,.218);
       put('tube',gold,x+j*.43,1.31,z,.058,.19,.058);
     }
   }
 }
 const mat=stage.toon('#ffffff');
 for(const [shape,list] of batches){
   const mesh=new T.InstancedMesh(shapes[shape],mat,list.length);
   list.forEach((o,i)=>{mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,o.userData.color);});root.add(mesh);
 }
 stage.scene.add(root);
}
export function aprilDisplay(stage:Stage,day:string,gate:number){
 const model=aprilModel(day,gate);
 if(!model)return;
 document.body.classList.add('april-journal','december-play');
 surround(stage,model,+day,gate);
 const {base,wheel,needle,lamps}=miniature(stage,model,+day,gate);
 const [x,y,z,size]=[
  [3.95,1,-5,1.05],[-3.8,.76,-4.86,1.04],[.15,1.87,-6.82,1.24],
  [-.33,.92,1.27,.67],[0,3.78,-10.8,1.65],[-3.76,1.26,-7.5,1.28]
 ][gate-1];
 base.position.set(x,y,z);base.scale.setScalar(size);stage.scene.add(base);
 const rot=gate===4?.65:x>0?-.52:.38;
 let prior=0,flash=-10;
 return (time:number,progress=0,travel=0)=>{
   if(progress>prior)flash=time;
   prior=progress;
   const u=Math.min(1,Math.max(0,(time-flash)/1.24));
   wheel.rotation.y=rot+.19*Math.sin(time*.88)+(u<1?Math.PI*2*u*u*(3-2*u):0);
   needle.position.y=.1+.055*Math.sin(time*1.88)+.32*Math.sin(Math.PI*u);
   if(model==='orbit'||model==='atom'||model==='satellite'||model==='wing')needle.rotation.z=.25*Math.sin(time*1.14);
   if(model==='record'||model==='compass')needle.rotation.z=Math.sin(time*.67)*.71;
   if(gate===4){
     const portrait=innerWidth<760&&innerHeight>innerWidth;
     base.position.x=portrait?1.69:x;base.position.y=portrait?1.58:y;
   }
   if(gate===1){base.position.z=z-travel;base.position.x=x+Math.sin(time*.52)*.16;}
   for(let i=0;i<3;i++){lamps[i].visible=progress*3>=i+1;lamps[i].rotation.y=time*2.4;}
 };
}
