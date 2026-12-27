import * as T from 'three';
import {Kit} from './folio-landmarks';
import type {Stage} from '../level/stage';

// Fictional clockwork paper models. Rows follow the two stories and four main gates, never archive order.
export const octoberModels=[
 'hall pine train bridge probe train',
 'bell ship train letter print curtain',
 'letter gate pylon hall shuttle bell',
 'rig probe gate film drum print',
 'bridge disc ridge book hall film',
 'dam mill ship letter probe stadium',
 'pine moon ridge print film plane',
 'rocket pulse ship book bridge rig',
 'hall letter beacon bridge film curtain',
 'hall moon stadium gate pine pine',
 'book ship capsule pine capsule train',
 'pine torch rocket pulse scroll ship',
 'jar globe drum letter dam book',
 'probe plane gate book plane hall',
 'rocket probe bridge book probe book',
 'ridge book orbit grain curtain bridge',
 'jar orbit film bell globe train',
 'ship radio rig book curtain jar',
 'book tower bridge pylon rocket ridge',
 'rocket curtain plane train probe print',
 'scroll curtain train print ship dam',
 'curtain bulb rig letter book probe',
 'bell disc bridge hall film ship',
 'letter plane probe orbit capsule dam',
 'hall curtain grain grain jar plane',
 'ridge stadium bell train mill plane',
 'rocket train bell grain rocket train',
 'rig torch train pine rig drum',
 'hall radio bridge dam stadium curtain',
 'rocket radio plane letter hall plane',
 'shuttle capsule ridge rig probe orbit'
] as const;

export function modelAt(day:string,gate:number){return octoberModels[Number(day.slice(2))-1].split(' ')[gate-1];}

const ivory='#fff0c5',ink='#244452',wood='#84402d',gold='#f3ae49',jade='#328b83',red='#ce5036',blue='#447ba3';
export function paperModel(k:Kit,g:T.Group,kind:string,accent:string){
 const m=k.group(g);
 const signs=[-1,1];
 const dots=(y:number,z:number,n:number,step:number)=>{
   for(let i=0;i<n;i++)k.ball(m,gold,(i-(n-1)/2)*step,y,z,.042,.042,.036,'glow');
 };
 const axis=kind==='disc'||kind==='mill'||kind==='orbit'?'z':'y';
 switch(kind){
 case 'train':case 'plane':case 'shuttle':
   if(kind==='train'){
     for(const x of [-.62,.62]){
       k.box(m,ivory,x,.62,0,1.18,.68,.65);
       k.box(m,accent,x,.45,0,1.19,.13,.68);
       k.box(m,ink,x,.98,0,1.11,.07,.57);
       for(let n=-1;n<=1;n++)k.box(m,blue,x+n*.34,.75,.33,.25,.21,.04);
       for(const d of signs)k.beam(m,ink,[x+d*.34,.2,-.32],[x+d*.34,.2,.32],.16);
     }
     for(const d of signs)k.box(g,wood,0,.04,d*.22,2.86,.08,.11);
   }else{
     k.ball(m,ivory,0,.97,0,1.32,.24,.24);
     k.ball(m,blue,.77,1.07,0,.28,.17,.21);
     for(const d of signs){
       k.box(m,accent,-.17,.97,d*.69,.48,.09,1.22,d*-.38);
       k.box(m,red,-1,.99,d*.29,.32,.07,.54,-d*.3);
     }
     k.put('box',m,'toon',red,-1,1.24,0,.32,.56,.11,0,0,.34);dots(1,.233,5,.19);
     if(kind==='shuttle')k.beam(m,gold,[-1.34,.69,0],[.85,.69,0],.16);
   } break;
 case 'rocket':case 'capsule':case 'probe':case 'moon':case 'orbit':case 'globe':
   if(kind==='rocket'||kind==='capsule'){
     const h=kind==='rocket'?1.37:.65;
     k.cyl(m,ivory,0,h/2+.36,0,.33,h);k.cone(m,accent,0,h+.66,0,.34,.6);
     k.cyl(m,ink,0,.28,0,.36,.16);k.ball(m,blue,0,h+.08,.3,.117);
     for(const d of signs){k.cyl(m,red,.47*d,.61,0,.15,1.05);k.cone(m,gold,.47*d,1.29,0,.15,.31);}
   }else{
     k.ball(g,kind==='moon'?ivory:blue,0,1,0,.66);
     if(kind==='globe')for(const d of signs)k.ball(g,jade,d*.28,1+d*.23,.44,.31,.21,.15);
     k.ring(g,gold,0,1,0,1.08,1.18,.32);
     m.position.y=1;
     if(kind==='probe'){
       k.box(m,gold,0,.1,.85,.54,.56,.46);
       for(const d of signs)for(let i=0;i<3;i++)k.box(m,ink,d*(.5+.285*i),.1,.85,.26,.6,.1);
       k.taper(m,ivory,0,.54,.85,.3,.34,true);
     }else k.ball(m,accent,1,.04,.32,.21);
   } break;
 case 'beacon':
   for(const d of signs){
     const x=d*.77;
     k.taper(m,ivory,x,.71,0,.41,1.42);
     k.cyl(m,red,x,1.47,0,.42,.1);
     k.cyl(m,gold,x,1.74,0,.24,.44,'glow');k.cone(m,red,x,2.1,0,.46,.3);
     for(let i=0;i<3;i++)k.box(m,ink,x,.36+i*.35,.364-i*.041,.095,.19,.057);
   }break;
 case 'bridge':case 'pylon':case 'rig':case 'tower':
   for(const sign of kind==='bridge'?signs:[0]){
     const x=sign*.79;
     for(const d of signs){
       k.beam(m,accent,[x+d*.36,0,0],[x+d*.08,1.78,0],.074);
       for(let i=0;i<3;i++)k.beam(m,gold,[x+d*.08,1.72,0],[x+d*(.27+.15*i),.49,0],.018);
     }
     for(let i=0;i<3;i++)k.box(m,ivory,x,.62+i*.51,0,.75-i*.13,.09,.32);
     k.ball(m,gold,x,1.89,0,.13,.13,.13,'glow');
   }
   if(kind==='bridge')k.box(m,ink,0,.4,0,2.96,.19,.46);
   else k.box(m,ink,0,1.28,0,1.68,.14,.22);
   break;
 case 'hall':case 'gate':case 'bell':case 'curtain':case 'dam':
   for(const d of signs){
     k.cyl(m,wood,d*.94,.81,0,.12,1.62);k.cyl(m,gold,d*.94,.2,0,.16,.23);
     if(kind==='curtain')for(let i=0;i<3;i++)k.ball(m,red,d*(.61+i*.19),.87,.12,.155,.86,.19);
   }
   k.box(m,accent,0,1.64,0,2.57,.2,.83);dots(1.64,.43,7,.34);
   if(kind==='hall'||kind==='gate'){
     for(const d of signs)k.put('box',m,'toon',jade,d*.65,1.91,0,1.38,.17,1.05,0,0,-d*.33);
     k.box(m,gold,0,2.17,0,.23,.18,1.13);
     if(kind==='hall')for(let i=-2;i<=2;i++)k.box(m,red,i*.32,.66,0,.27,1.32,.4);
   }else if(kind==='bell'){
     k.cyl(m,ink,0,1.37,0,.06,.5);k.taper(m,gold,0,.93,0,.45,.75);k.cyl(m,wood,0,.5,0,.49,.11);k.ball(m,gold,0,.35,0,.15);
   }else if(kind==='dam')for(let i=-2;i<=2;i++){k.box(m,ivory,i*.33,.8,0,.28,1.42,.43);k.ball(m,blue,i*.33,.36,.25,.14,.44,.24);}
   break;
 case 'ship':
   k.ball(m,wood,0,.36,0,1.37,.34,.53);k.box(m,ivory,0,.58,0,2.31,.13,.82);
   for(const d of signs){
     k.cyl(m,ink,d*.48,1.25,0,.047,1.58);
     for(let i=0;i<2;i++)k.ball(m,i?ivory:accent,d*.48,1.02+i*.57,.09,.46-i*.12,.27,.16);
   } dots(.37,.53,5,.37);break;
 case 'pine':case 'ridge':case 'grain':
   for(let i=-1;i<=1;i++){
     const h=i===0?1.97:1.31;
     if(kind==='ridge'){k.rock(m,jade,i*.76,h*.26,0,.69,h*.49,.56);k.cone(m,ivory,i*.76,h*.73,0,.37,.52);}
     else if(kind==='grain'){
       k.cyl(m,wood,i*.65,h/2,0,.04,h);
       for(let j=0;j<6;j++)k.ball(m,gold,i*.65+(j%2?.13:-.13),h-.69+j*.15,0,.145,.215,.09);
     }else{
       k.cyl(m,wood,i*.79,.39,0,.12,.77);
       for(let j=0;j<3;j++)k.cone(m,[jade,accent,gold][j],i*.79,h*(.44+j*.2),0,.62-j*.127,h*.51);
     }
   } break;
 case 'mill':case 'disc':case 'stadium':
   m.position.y=1.05;
   if(kind==='mill'){
     k.taper(g,ivory,0,.59,-.32,.53,1.18);
     for(let i=0;i<4;i++){const a=i*Math.PI/2;k.put('box',m,'toon',i%2?red:accent,.61*Math.cos(a),.61*Math.sin(a),0,.91,.24,.12,0,0,a);}
   }else{
     k.beam(m,kind==='disc'?ink:jade,[0,0,-.13],[0,0,.13],.94);
     k.ring(m,ivory,0,0,.16,.77);
     if(kind==='stadium')for(const d of signs)k.box(m,ivory,.57*d,0,.17,.07,.49,.035);
   }
   k.ball(m,gold,0,0,.14,.21);break;
 case 'jar':case 'drum':case 'bulb':case 'torch':
   k.taper(m,accent,0,.59,0,.73,1.1,true);
   if(kind==='bulb'||kind==='torch')k.ball(m,gold,0,1.4,0,.68,.78,.68,'glow');
   else {k.taper(m,accent,0,1.34,0,.73,.4);k.cyl(m,ivory,0,1.6,0,.51,.13);}
   for(let i=0;i<3;i++)k.cyl(m,i===1?ink:gold,0,.64+i*.19,0,.61+.06*i,.081);
   break;
 case 'book':case 'scroll':case 'letter':case 'print':
   for(const d of signs){
     const p=k.group(m,d*.57,1,0,0,d*-.23);
     k.box(p,wood,0,0,0,1.13,1.64,.17);k.box(p,ivory,0,0,.106,1.09,1.53,.11);
     if(kind==='scroll')k.cyl(p,accent,d*.54,0,.08,.096,1.81);
     for(let i=0;i<4;i++)k.box(p,i===0?accent:ink,0,.49-i*.22,.18,i===0?.62:.82,.057,.031);
     if(d>0)k.box(p,red,.23,-.45,.19,.26,.26,.052);
   }
   if(kind==='letter')for(const d of signs)k.beam(m,gold,[0,.71,.35],[d,1.62,.35],.046);
   break;
 case 'pulse':case 'radio':case 'film':
   k.box(m,accent,0,.8,0,2.36,1.33,.59);k.box(m,ink,-.21,.82,.318,1.69,1.03,.09);
   for(const d of signs)k.ball(m,gold,.95,.83+d*.28,.31,.122);
   if(kind==='film')for(const d of signs){k.beam(m,ink,[d*.52,1.81,-.13],[d*.52,1.81,.13],.425);k.ring(m,ivory,d*.52,1.81,.16,.28);}
   else for(let i=-3;i<=3;i++)k.box(m,ivory,i*.21-.21,.83,.39,.092,.21+.61*Math.abs(Math.cos(i*2)),.05);
   break;
 default:throw Error(kind);
 }
 return {m,axis};
}

// A floating brass mobile, mounted outside the walkable area. Each milestone lights one more glass bead.
export function autumn(stage:Stage,day:string,gate:number,x:number,y:number,z:number,size:number,count:number,towerX?:number){
 const glow=new T.MeshBasicMaterial({color:0xffffff}),toon=stage.toon('#ffffff');
 const k=new Kit({toon,glow,lamp:glow,lit:toon,glass:toon},day+'-'+gate);
 const root=k.group(stage.scene,x,y,z,0,gate===4?.46:0,0,size);
 root.name='october-mobile-fx';root.userData.walkThrough=true;
 const accent=[red,jade,blue,'#bc6639','#5b79af'][(Number(day)+gate)%5];
 const model=modelAt(day,gate),{m,axis}=paperModel(k,root,model,accent);
 k.cyl(root,wood,0,-.13,0,1.48,.21);k.cyl(root,gold,0,-.279,0,1.37,.088);
 k.ring(root,gold,0,.96,-.64,1.59);
 const lights=Array.from({length:count},(_,i)=>{
   const a=(i-(count-1)/2)*.32,px=Math.sin(a)*1.46,pz=Math.cos(a)*1.46;
   k.ball(root,ink,px,-.12,pz,.13);
   const light=k.group(root,px,-.12,pz);
   k.ball(light,'#ffe589',0,0,0,.156,.156,.156,'glow');return light;
 });
 for(const d of signsForLeaves)for(let i=0;i<4;i++){
   const a=.52+i*.24,leaf=k.group(root,d*Math.cos(a)*1.66,.96+Math.sin(a)*1.66,-.65,0,0,d*a);
   k.rock(leaf,i%2?gold:accent,0,.14,0,.125,.32,.056);
 }
 if(gate===4){
   // A working book press with a rotating display and three brass shutters.
   const desk=k.group(stage.scene,x,0,z,0,.46);
   k.cyl(desk,ink,0,.095,0,1.83,.19);
   k.cyl(desk,gold,0,.205,0,1.67,.03);
   for(let i=0;i<24;i++){
     const a=i*Math.PI/12;
     k.box(desk,ivory,Math.sin(a)*1.73,.197,Math.cos(a)*1.73,.048,.014,.11,a);
   }
   for(const d of signsForLeaves){
     for(let i=0;i<3;i++){
       const book=k.group(desk,d*2.24,.11+i*.215,-.21,0,d*i*.107);
       k.box(book,[red,jade,wood][i],0,0,0,.96,.195,1.36);
       k.box(book,ivory,0,0,.691,.89,.12,.028);
       k.box(book,gold,-d*.484,0,.32,.016,.168,.073);
     }
     k.cyl(desk,ink,d*2.24,.72,-.21,.235,.15);
     k.taper(desk,accent,d*2.24,.96,-.21,.2,.33,true);
     k.cyl(desk,gold,d*2.24,1.14,-.21,.235,.05);
     for(let j=-1;j<=1;j++){
       const brush=k.group(desk,d*2.24,1.11,-.21,0,0,j*.24);
       k.cyl(brush,wood,0,.42,0,.036,.94);k.cyl(brush,gold,0,.93,0,.047,.12);k.cone(brush,ink,0,1.11,0,.061,.24);
     }
   }
   for(let n=0;n<16;n++){
     const a=n*.371;
     k.rock(desk,n%2?gold:red,Math.sin(a)*3.26,.07,Math.cos(a)*2.03,.16,.043,.087,a);
   }
 }
 if(gate===1&&day==='1001'){
   // The finish is viewed front-on during the flag raise. Each feature has
   // its own physical depth relative to the existing wall and stone terrace.
   if(towerX!==undefined){
     const facade=k.group(stage.scene,towerX,0,0);
     facade.name='october-gate-fx';facade.userData.walkThrough=true;
     for(const z of [-7,-3.5,0,3.5,7]){
       const h=z===0?4:3,r=z===0?1.3:1;
       k.beam(facade,'#392621',[-.07,h,z],[-.018,h,z],r);
       for(const d of signsForLeaves){
         k.box(facade,'#bf7855',-.081,h*.5,z+d*(r+.113),.149,h,.225);
         k.box(facade,ivory,-.113,.26,z+d*(r+.13),.206,.52,.32);
         k.box(facade,gold,-.141,h-.065,z+d*(r+.122),.134,.15,.34);
       }
       for(let j=0;j<16;j++){
         const a=j*Math.PI/16,b=(j+1)*Math.PI/16;
         k.beam(facade,'#d19c69',[-.1,h+Math.sin(a)*(r+.1),z+Math.cos(a)*(r+.1)],
           [-.1,h+Math.sin(b)*(r+.1),z+Math.cos(b)*(r+.1)],.1);
       }
     }
     k.box(facade,'#a56140',-.07,.19,10.25,.14,.38,3.5);
     k.box(facade,'#a56140',-.07,.19,-10.25,.14,.38,3.5);
     for(let i=-10;i<=10;i++){
       const z=i*1.14;
       k.box(facade,ivory,-.41,9.85,z,.24,.7,.2);
       k.ball(facade,ivory,-.41,10.26,z,.14);
       for(const y of [9.67,10.05])k.box(facade,'#dfcfad',-.41,y,z+.57,.13,.115,.94);
     }
     for(let i=-4;i<=4;i++){
       const z=i*2.14;
       if(i){
         k.box(facade,'#442d28',.44,11,z,.12,2.47,1.79);
         for(let j=-2;j<=2;j++)k.box(facade,wood,.34,11,z+j*.315,.08,2.35,.065);
         k.box(facade,gold,.27,11.55,z,.075,.07,1.76);
       }
       for(const d of signsForLeaves){
         const v=z+d*.81;
         k.cyl(facade,'#ae2d20',.12,11.05,v,.122,3.1);
         k.cyl(facade,gold,.12,12.19,v,.159,.11);
       }
       if(i%2===0&&i!==0){
         k.cyl(facade,wood,-.73,12.41,z,.032,.54);
         k.ball(facade,'#ed4224',-.73,11.81,z,.36,.44,.38);
         k.cyl(facade,gold,-.73,11.37,z,.133,.14);
         k.taper(facade,gold,-.73,11.12,z,.068,.35);
       }
     }
     k.box(facade,jade,-.19,12.47,0,.72,.27,20.24);
     k.box(facade,'#91452c',2,13.55,0,2.76,.9,15.8);
     for(let j=-35;j<=35;j++){
       const v=j*.33;
       k.beam(facade,'#e7a32f',[-1.06,13.12,v],[.53,13.95,v*.69],.077);
     }
     for(const d of signsForLeaves){
       k.box(facade,ivory,-6,.19,3.5*d,1.02,.38,1.02);
       k.cyl(facade,'#ebdcc8',-6,.73,3.5*d,.28,.7);
       k.ball(facade,ivory,-6,1.27,3.5*d,.34);
     }
   }
   const alley=k.group(stage.scene);
   for(let row=0;row<4;row++){
     const u=5.6+row*6.8;
     for(const d of signsForLeaves){
       k.beam(alley,wood,[u,3.18,1.79*d],[u,2.91,0],.017);
       const v=1.15*d;
       k.cyl(alley,ink,u,2.89,v,.014,.4);
       k.ball(alley,red,u,2.43,v,.36,.4,.36);
       for(const s of signsForLeaves){
         k.cyl(alley,gold,u,2.43+s*.36,v,.168,.066);
         k.ring(alley,gold,u,2.43+s*.2,v,.32,Math.PI/2);
       }
       k.taper(alley,gold,u,1.88,v,.055,.35);
     }
     k.ball(alley,gold,u,2.8,0,.105,.105,.105,'glow');
   }
   root.rotation.y=-Math.PI/2;
 }
 if(gate===1||gate===2||gate===5&&day!=='1021'||gate===6){
   // Ink, ribbed lantern shades and paired tassels along the actual approach.
   const path=k.group(stage.scene);
   const night=gate===2&&day!=='1001',runner=gate===1&&day==='1001';
   const sides=night?5.4:gate===5?6.65:gate===6?6.36:10.2;
   const count=runner?0:night?6:gate<3?5:3;
   for(let i=0;i<count;i++)for(const d of signsForLeaves){
     const u=d*sides,v=night?17-i*7.1:gate<3?z+2-i*6.13:5-i*5.4;
     const h=gate===5?2.67:night?2.36:2.05;
     k.cyl(path,wood,u,h/2-.67,v,.077,h+1.62);
     k.taper(path,ink,u,.24,v,.39,.64);
     k.box(path,wood,u-d*.29,h+.06,v,.87,.088,.12);
     const bx=u-d*.55;
     k.cyl(path,ink,bx,h-.087,v,.02,.22);
     k.ball(path,night?'#ffc465':ivory,bx,h-.52,v,.27,.39,.27,'glow');
     for(const o of signsForLeaves){
       k.cyl(path,accent,bx,h-.52+o*.342,v,.186,.082);
       k.ring(path,gold,bx,h-.52+o*.177,v,.247,Math.PI/2);
     }
     k.taper(path,red,bx,h-1.003,v,.061,.23);
     if(gate<3){
       for(let l=0;l<5;l++){
         const a=i+l*2.4;
         k.rock(path,[gold,red,jade][(i+l)%3],u+Math.cos(a)*.76,.31,v+Math.sin(a)*.7,.55,.49,.46,a);
       }
     }
   }
 }
 k.flush();
 return (time:number,progress:number)=>{
   root.position.y=y+(gate===4?.091*Math.min(3,progress):Math.sin(time*1.71)*size*.044);
   root.rotation.y=(gate===1&&day==='1001'?-Math.PI/2:gate===4?.46:0)+Math.sin(time*.86)*.18;
   if(axis==='z')m.rotation.z=time*.62;
   else if(model==='ship'||model==='plane')m.rotation.z=Math.sin(time*1.7)*.1;
   else m.rotation.y=Math.sin(time)*.15;
   for(let i=0;i<count;i++)lights[i].visible=i<progress;
   root.scale.setScalar(size*(1+(progress>=count?.08:.025)*Math.sin(time*2)));
 };
}
const signsForLeaves=[-1,1];
