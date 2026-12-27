import * as T from 'three';
import {batch,workbench} from './jan01-chapter';
type Bench=ReturnType<typeof workbench>;
const gold='#ffbf59',dark='#253658',cream='#fff2c9',wood='#995139',jade='#248c8c',red='#c24245',ink='#2d2030',ice='#a8e6ff';
export function landmark(b:Bench,model:string){
 const stand=b.group(),moving=b.group(stand);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,g=stand)=>b.box(c,x,y,z,w,h,d,g);
 const ball=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,g=stand)=>b.oval(c,x,y,z,w,h,d,g);
 const drum=(x:number,y:number,z:number,top:number,base:number,h:number,c:string,g=stand)=>b.cylinder(c,x,y,z,top,base,h,g);
 const ring=(x:number,y:number,z:number,r:number,c=gold,g=stand,t=.04)=>b.part(new T.TorusGeometry(r,t,7,36),c,x,y,z,1,1,1,g);
 const bar=(x1:number,y1:number,x2:number,y2:number,z:number,r:number,c:string,g=stand)=>{
   const m=box((x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),r,r,c,g);
   m.rotation.z=Math.atan2(y2-y1,x2-x1);return m;
 };
 const posts=(w:number,h:number,c=wood)=>{
   for(const s of [-1,1]){
     box(s*w,h/2,0,.27,h,.35,c);
     for(const y of [.24,h-.22])box(s*w,y,0,.4,.16,.46,gold);
     ball(s*w,h+.14,0,.18,.22,.18,gold);
   }
 };
 const truss=(w:number,y:number,count:number,h:number)=>{
   for(const k of [0,h])box(0,y+k,0,2*w,.15,.37,dark);
   for(let i=0;i<count;i++){
     const x=-w+i*2*w/count;
     bar(x,y+(i%2)*h,x+2*w/count,y+((i+1)%2)*h,0,.115,jade);
     for(const v of [0,h])ball(x,y+v,.2,.06,.06,.04,gold);
   }
 };
 function book(x:number,y:number,z:number,c:string,g=stand){
   box(x,y,z,.86,.16,.79,cream,g);
   for(const v of [-1,1])box(x,y+v*.1,z,.92,.042,.83,c,g);
   box(x-.43,y,z,.09,.19,.84,c,g);
 }
 let motion:(t:number,f:number,p:number)=>void=()=>{};
 switch(model){
 case 'bells':case 'hall':{
   posts(3.5,4.35,red);
   for(let row=0;row<2;row++){
     const y=2.22+row*1.85,n=row?10:7;
     box(0,y,0,7.55,.23,.39,wood);
     for(const d of [-1,1])box(0,y+d*.08,.2,7.5,.035,.035,gold);
     for(let i=0;i<n;i++){
       const x=(i-(n-1)/2)*6.65/n,r=(row?.218:.33)*(1.15-i*.043),h=r*3.5;
       const g=b.group(stand);g.position.set(x,y-.04,0);
       ring(0,-.2,0,.13,gold,g);
       drum(0,-.32-h*.5,0,r*.72,r,h,'#42796b',g);
       for(const k of [.06,.29,.82,.97])drum(0,-.32-h*k,0,r*(.78+.28*k),r*(.78+.28*k),.044,gold,g);
       for(let a=-1;a<=1;a++)for(let j=0;j<3;j++)ball(a*r*.44,-.32-h*(.41+.13*j),r*(a?.7:.87),.04,.04,.04,gold,g);
       ball(0,-.34-h,0,.086,.11,.086,wood,g);batch(g);
     }
   }
   bar(-.9,.3,.4,1.15,.7,.13,wood,moving);ball(.4,1.15,.7,.3,.21,.2,red,moving);
   motion=(t,f,p)=>{moving.position.x=Math.sin(t*1.3)*2.1;moving.position.y=p*.62+f*1.4;};break;
 }
 case 'windmill':{
   drum(0,1.78,0,.86,1.25,3.56,cream);drum(0,4.08,0,.08,1.24,1.16,red);
   box(0,.63,1.17,.72,1.26,.15,wood);box(0,1.97,1.07,.45,.5,.13,jade);
   moving.position.set(0,3.23,1.56);
   for(let i=0;i<4;i++){
     const vane=b.group(moving);vane.rotation.z=i*Math.PI/2;
     box(0,1.55,0,.11,3.1,.11,wood,vane);box(.29,1.92,0,.48,2.17,.054,cream,vane);
     for(let j=0;j<7;j++)box(.29,.91+j*.34,.047,.58,.035,.026,wood,vane);
     batch(vane);
   }
   ball(0,0,.05,.3,.3,.22,gold,moving);
   for(const side of [-1,1])for(let i=0;i<4;i++)book(2.5*side,.14+i*.25,.3,i%2?jade:red);
   // A platen and two leaves pivot around the same sewn spine.
   const press=b.group(stand);press.position.set(-2.62,0,.56);
   for(const side of [-1,1]){
     box(.89*side,1.2,0,.17,2.4,.46,wood,press);
     box(.89*side,2.22,0,.26,.14,.52,gold,press);
   }
   box(0,2.12,0,2.29,.26,.38,wood,press);box(0,.63,0,2.16,.21,1.16,wood,press);
   drum(0,1.93,0,.103,.103,1.61,dark,press);
   box(0,2.69,0,1.17,.073,.12,gold,press);
   const platen=box(0,1.2,0,1.53,.19,.95,dark,press);
   const open=b.group(stand);open.position.set(2.58,1.16,1.04);open.rotation.x=-.39;
   const leaf=b.group(open);
   for(const parent of [open,leaf]){
     box(.57,0,0,1.15,1.59,.12,red,parent);
     const front=parent===leaf?-1:1;
     box(.57,0,.098*front,1.06,1.51,.081,cream,parent);
     for(let j=0;j<8;j++)box(.57,.44-j*.136,.15*front,j===7?.52:.83,.029,.019,j?wood:gold,parent);
     box(.56,.62,.15*front,.33,.064,.018,red,parent);
   }
   box(.57,0,.084,1,1.44,.03,wood,leaf);
   ring(.57,.1,.107,.23,gold,leaf,.025);
   drum(0,0,0,.063,.063,1.66,gold,open);
   batch(open);batch(leaf);
   motion=(t,f,p)=>{
     moving.rotation.z=t*.47+f*2;platen.position.y=1.22-p*.36;
     leaf.rotation.y=-Math.PI*f;leaf.position.z=.24*(1+Math.cos(Math.PI*f))*.5+.09;
     open.position.y=1.16+.63*f;open.position.x=2.58-.55*f;
   };break;
 }
 case 'bridge':case 'station':{
   truss(4,1.03,10,1.74);posts(3.85,3.2,dark);
   for(let i=-3;i<=3;i++)box(i,1.9,.13,.07,1.7,.1,ice);
   box(0,.88,.54,8.7,.18,1.48,wood);
   box(0,1.54,.85,2.1,.95,.76,red,moving);box(0,2.05,.85,2.27,.11,.86,gold,moving);
   for(let i=-2;i<=2;i++)box(i*.39,1.7,1.25,.31,.4,.06,cream,moving);
   for(const s of [-1,1])ball(s*.69,1.11,1.19,.16,.16,.1,ink,moving);
   motion=(_,f)=>{moving.position.x=-2.72+5.48*f;};break;
 }
 case 'eiffel':{
   for(const s of [-1,1])for(let j=0;j<5;j++){
     const a=2.2*Math.pow(.57,j),v=a*.57;
     for(const w of [1,.63])bar(s*w*a,j*1.16,s*w*v,(j+1)*1.16,0,.095,dark);
     bar(s*a,j*1.16,s*.63*v,(j+1)*1.16,.08,.052,gold);
     if(s>0)box(0,(j+1)*1.16,-.11,v*2.44,.1,.5,jade);
   }
   ring(0,.02,0,1.13,dark,stand,.1);box(0,5.91,0,.07,1.06,.07,dark);
   moving.position.y=6.38;ball(0,0,0,.17,.17,.17,gold,moving);
   for(let j=1;j<=3;j++)ring(0,0,0,j*.28,gold,moving,.025);
   motion=(t,f)=>moving.scale.setScalar(.8+.22*Math.sin(t*3)+f);break;
 }
 case 'dome':case 'camp':case 'flame':case 'canyon':{
   for(let i=-4;i<=4;i++){
     const h=1.3+.68*Math.abs(i)+Math.cos(i*4)*.7;
     if(model==='canyon'){
       for(let k=0;k<5;k++)drum(i*1.04,h*(k+.5)/5,-1.6-Math.sin(i),.74-k*.046,.76-k*.046,h/5,['#813937','#b44f30','#eaa263','#b95336','#d57644'][k]);
     }else{
       drum(i*1.24,h*.47,-1.8,.39,1.22,h*.94,'#4c78a1');
       drum(i*1.24,h*1.18,-1.8,.01,.402,h*.48,cream);
     }
   }
   if(model==='dome'){
     ball(0,.58,0,2.2,1.85,1.59,ice);drum(0,.4,0,2.24,2.24,.8,dark);
     for(let i=-3;i<=3;i++)box(i*.47,1.04,1.5-i*i*.04,.38,.33,.17,jade).rotation.y=i*.17;
     box(0,.58,1.99,.72,1.16,.6,gold);
     box(2.62,1.78,0,.09,3.56,.09,dark);moving.position.set(2.62,3.4,0);
     drum(0,0,0,.75,.17,.39,cream,moving).rotation.z=.91;
     motion=t=>{moving.rotation.y=Math.sin(t);};
   }else if(model!=='canyon'){
     if(model==='camp'){
       for(const s of [-1,1])box(s*2.65,.91,0,2.2,.14,2.12,red).rotation.z=-s*.97;
       for(let j=0;j<5;j++)box(0,.23+j*.095,.5,1.68,.18,.19,wood).rotation.y=j*.73;
     }else {drum(0,1,0,.37,.72,2,dark);drum(0,2,0,1.39,.47,.69,gold);}
     moving.position.y=model==='camp'?.52:2.25;
     for(let i=-2;i<=2;i++)drum(i*.31,.55,.26,.01,.34,1.39-.24*Math.abs(i),i%2?red:gold,moving).rotation.z=-i*.21;
     motion=(t,f)=>{moving.scale.y=.42+.12*Math.cos(t*7)+f;};
   }
   break;
 }
 case 'sub':case 'plane':case 'ship':{
   const plane=model==='plane',ship=model==='ship';
   moving.position.y=1.14;
   ball(0,0,0,3.72,.67,.78,plane?cream:ship?wood:dark,moving);
   for(let i=-4;i<5;i++)ball(i*.59,.1,.78-i*i*.013,.115,.115,.078,gold,moving);
   if(plane){
     for(const s of [-1,1]){
       box(.22,.22,s*1.95,1.29,.13,4.34,'#7198b7',moving).rotation.y=-s*.29;
       for(let i=1;i<=2;i++)drum(.44,-.16,s*i*1.55,.32,.31,1.05,dark,moving).rotation.z=Math.PI/2;
     }
     box(-2.88,.77,0,1.09,1.89,.15,jade,moving).rotation.z=.42;moving.rotation.y=.55;
   }else if(ship){
     for(const s of [-1,1]){
       box(s*1.25,1.84,0,.11,3.72,.11,wood,moving);
       for(let i=0;i<2;i++)box(s*1.25,1.35+1.27*i,0,2.26-.34*i,1.1,.14,cream,moving).rotation.z=-.07;
     }
   }else{box(.2,.95,0,1.4,.83,.69,jade,moving);bar(.38,1.32,.38,2.13,0,.1,dark,moving);box(.56,2.13,0,.4,.15,.15,dark,moving);}
   motion=(t,f)=>{moving.position.y=1.14+.12*Math.sin(t)+f*(plane?2.8:-.48);moving.position.x=f*2.1;};break;
 }
 case 'deer':{
   for(let i=-6;i<=6;i++){
     const x=i*.61;box(x,.68-.011*i*i,-1.76,.61,1.48-.022*i*i,.93,'#83969b');
     for(let k=0;k<3;k++)bar(x,.1,x+.15*k,.65+.21*k,.6+.12*i,.045,jade);
   }
   ball(0,1.19,0,1.05,.55,.46,'#ac5b32',moving);
   for(const s of [-1,1])for(const j of [-1,1])bar(s*.68,.98,s*.82,0,j*.21,.13,wood,moving);
   bar(.68,1.25,1.1,2.18,0,.46,wood,moving);ball(1.28,2.2,0,.56,.33,.33,'#cf8946',moving);
   ball(1.41,2.29,.31,.063,.063,.045,ink,moving);ball(1.8,2.14,0,.11,.09,.14,dark,moving);
   for(const s of [-1,1]){
     bar(1.1,2.41,1.1+s*.91,3.65,s*.1,.1,wood,moving);
     for(let j=0;j<3;j++)bar(1.1+s*(.21+.22*j),2.7+j*.3,1.1+s*(.09+.28*j),3.18+j*.32,s*.1,.077,wood,moving);
   }
   motion=(t,f)=>moving.position.x=-.65+f*1.34+.075*Math.sin(t);break;
 }
 case 'orbit':case 'rocket':case 'gear':case 'meter':{
   for(let j=0;j<3;j++)ring(0,2.6,-.22*j,1.46+j*.47,j%2?jade:gold,stand,.036).rotation.y=j*.44;
   moving.position.y=2.6;
   if(model==='rocket'){
     drum(0,0,0,.51,.51,3.6,cream,moving);drum(0,2.37,0,.02,.52,1.15,red,moving);
     for(const s of [-1,1]){drum(s*.72,-.79,0,.21,.24,2.15,ice,moving);drum(s*.72,-2.05,0,.19,.32,.37,dark,moving);}
     for(let i=-1;i<2;i++)drum(0,i*1.2,0,.524,.524,.19,jade,moving);
     motion=(_,f)=>moving.position.y=2.6+f*f*4;
   }else{
     ball(0,0,0,1.04,1.04,1.04,model==='orbit'?jade:dark,moving);
     if(model==='orbit')for(let j=0;j<2;j++)ball(j?-2.1:1.55,.6,.4,.28,.28,.28,j?gold:ice,moving);
     else for(let i=0;i<14;i++){const v=i*Math.PI/7;box(1.28*Math.sin(v),1.28*Math.cos(v),0,.31,.72,.26,gold,moving).rotation.z=-v;}
     motion=(t,f)=>moving.rotation.z=t*.68+f*2;
   }
   break;
 }
 default:buildRoom();
 }
 function buildRoom(){
   if(['court','tennis','field'].includes(model)){
     if(model==='court'){
       box(0,1.9,-.8,.23,3.8,.22,dark);box(0,3.54,-.46,3.4,1.92,.2,cream);box(0,3.39,-.33,1.29,.76,.08,red);box(0,3.39,-.26,1.12,.6,.08,cream);
       ring(0,3,.32,.63,red,stand,.063).rotation.x=Math.PI/2;
       for(let i=0;i<14;i++){const a=i*Math.PI/7;box(.56*Math.sin(a),2.62,.32+.56*Math.cos(a),.026,.76,.026,cream);}
     }else if(model==='tennis'){
       posts(3.8,1.48,dark);
       for(let j=-21;j<=21;j++)box(j*.17,.69,0,.018,1.36,.018,cream);
       for(let j=1;j<=8;j++)box(0,.17*j,0,7.58,j===8?.09:.017,.019,cream);
       posts(4.55,2.76,jade);box(4.55,2.49,0,1,.17,1,red);box(4.55,2.98,-.41,1,.9,.17,red);
     }else {posts(2.35,4.6,gold);box(0,2.33,0,4.58,.16,.18,gold);}
     if(model==='field'){
       ball(0,0,0,.46,.245,.245,'#9e482a',moving);
       for(let i=-2;i<=2;i++)box(i*.054,.236,0,.021,.019,.12,cream,moving);
       for(const x of [-.28,.28])ring(x,0,0,.197,cream,moving,.021).rotation.y=Math.PI/2;
     }else if(model==='tennis'){
       ball(0,0,0,.19,.19,.19,'#e6ff42',moving);
       ring(0,0,0,.187,cream,moving,.013).rotation.y=.77;
     }else{
       ball(0,0,0,.29,.29,.29,'#f67936',moving);
       for(const angle of [0,Math.PI/2])ring(0,0,0,.289,ink,moving,.012).rotation.y=angle;
       ring(0,0,0,.289,ink,moving,.012).rotation.x=Math.PI/2;
     }
     motion=(t,f,p)=>{
       const u=1-p;
       moving.position.set(Math.sin(t)*1.7*p,.5+u*(model==='court'?2.42:.58)+2.15*Math.sin(u*Math.PI)+f,.37+p*5.28);
     };return;
   }
   if(model==='curtain'){
     posts(3.8,4.45);box(0,4.28,0,7.6,.28,.35,gold);
     for(const s of [-1,1]){
       ring(s*3.36,3.94,.3,.28,gold);box(s*3.62,2.56,.3,.04,2.75,.04,cream);
       drum(s*3.62,1.22,.3,.19,.19,.61,dark);
       for(let j=0;j<7;j++)drum(s*(.23+j*.48),2.14,-.16,.29,.32,4.05,j%2?'#af1f46':'#d5424a',moving);
     }
     motion=(_,f)=>{moving.scale.y=1-.79*f;moving.position.y=3.31*f;};return;
   }
   if(['museum','gate','lighthouse'].includes(model)){
     const wall=model==='gate'?red:cream;
     if(model==='lighthouse'){drum(0,2,0,.71,1.2,4,cream);drum(0,2.41,0,.89,1.01,.84,red);drum(0,4.4,0,.69,.69,.85,gold);drum(0,5.17,0,0,1,.71,dark);return;}
     box(0,2,-.68,7.6,4,1,wall);box(0,4.06,-.22,8.48,.26,2.2,dark);
     for(const s of [-1,1]){
       bar(0,5.46,s*4.14,4.21,.6,.27,dark);
       for(let j=0;j<3;j++){
         const x=s*(1.5+j*1.04);drum(x,2,.34,.24,.28,3.78,wall);
         for(const y of [.23,3.77])box(x,y,.34,.72,.26,.72,gold);
       }
     }
     // Recessed, lit entrance with hinged panels. The lintel stays fixed.
     box(0,1.5,-.12,2.41,3,.11,dark);
     box(0,1.42,-.046,2.13,2.84,.045,'#ffca76');
     for(let j=-4;j<=4;j++)box(j*.22,1.42,-.008,.025,2.83,.018,wood);
     for(let j=0;j<5;j++)box(0,.48+j*.46,.012,2.14,.028,.018,wood);
     for(const side of [-1,1]){
       const door=side<0?moving:b.group(stand);
       door.position.set(1.08*side,0,.19);
       box(-side*.53,1.42,0,1.06,2.84,.15,model==='gate'?'#a62e2c':wood,door);
       for(let j=0;j<3;j++)box(-side*.53,.55+j*.87,.09,.83,.73,.052,model==='gate'?red:'#804831',door);
       for(const h of [.15,1,1.88,2.72])box(-side*.53,h,.132,1.05,.055,.072,gold,door);
       ring(-side*.8,1.52,.19,.148,gold,door,.03);
       if(side>0)batch(door);
       const prior=motion;
       motion=(t,f,p)=>{prior(t,f,p);door.rotation.y=side*1.42*f*f*(3-2*f);};
     }
     if(model==='gate'){
       for(let j=-8;j<=8;j++){
         const tip=Math.pow(Math.abs(j/8),4);
         box(j*.5,4.27+tip*.46,.67,.52,.21,1.34,dark).rotation.z=Math.sign(j)*tip*.33;
         drum(j*.5,4.22+tip*.46,1.36,.084,.084,.13,gold);
       }
       for(const x of [-3.91,3.91]){
         box(x,3.82,.87,.044,.82,.046,wood);ball(x,3.25,.87,.25,.34,.25,red);drum(x,2.93,.87,.16,.16,.11,gold);
       }
     }else{
       for(let i=-5;i<=5;i++)box(i*.51,4.51,.47,.34,.28+.66*(1-Math.abs(i/5)),.17,cream);
     }
     return;
   }
   posts(3.65,3.32);
   box(0,1.83,-.47,7,3.52,.37,dark);box(0,1.83,-.24,6.67,3.18,.13,jade);
   box(0,.6,.34,7.48,.25,1.51,wood);
   if(model==='keys'){
     for(let j=-10;j<=10;j++){
       box(j*.29,1,.49,.27,.19,1.64,cream,moving);
       if(![1,4].includes((j+14)%7))box(j*.29+.14,1.18,.13,.13,.16,.93,ink,moving);
     }
     for(let j=0;j<5;j++)box(0,2+j*.21,0,5.5,.026,.045,cream);
     for(let j=-3;j<=3;j++)ball(j*.67,2.4+.4*Math.sin(j*1.4),.07,.17,.11,.09,gold);
     motion=(t,f,p)=>moving.rotation.x=.04*Math.cos(t*6)+p*.16;return;
   }
   if(model==='pipes'){
     for(let i=-4;i<=4;i++){drum(i*.62,1.85,.27,.22,.22,2.8,[red,ice,gold][(i+6)%3],moving);ring(i*.62,2.5,.47,.18,cream,moving);}
     motion=(t,f)=>moving.position.y=.3*Math.sin(t)*(.5+f);return;
   }
   for(const s of [-1,1])for(let j=0;j<4;j++)book(s*2.57,.86+j*.25,.48,j%2?red:gold);
   if(model==='raven'){
     ball(-1.03,2.1,.46,.51,.79,.4,ink);ball(-.78,2.87,.45,.44,.39,.34,ink);
     ball(-.59,2.94,.78,.066,.065,.043,gold);bar(-.48,2.84,-.06,2.79,.48,.15,gold);
     moving.position.set(.93,3.18,.26);box(0,-.91,0,.06,1.82,.06,gold,moving);ball(0,-1.84,0,.22,.22,.11,gold,moving);
     motion=t=>moving.rotation.z=.56*Math.sin(t*2.31);return;
   }
   if(model==='dress'){drum(0,1.71,.39,.42,.98,1.52,red,moving);ball(0,2.73,.39,.68,.71,.44,cream,moving);motion=t=>moving.rotation.y=t;return;}
   if(model==='paint'||model==='plans'){
     for(const s of [-1,1])bar(s*.44,3.66,s*1.26,.76,.21,.12,wood);
     box(0,2.17,.43,3.56,2.43,.1,cream,moving);box(0,2.18,.51,3.24,2.12,.04,ice,moving);
     ball(.81,2.6,.58,.39,.39,.05,gold,moving);
     for(let j=-1;j<=1;j++)drum(j*.72,1.68,.67+j*.06,0,.73,1.1+j*.28,j===0?jade:dark,moving);
   }else if(model==='desk'||model==='screen'){
     for(const s of [-1,1]){
       box(s*.81,2,.35,1.58,2.16,.17,model==='desk'?cream:dark,moving);
       for(let j=0;j<7;j++)box(s*.81,1.42+j*.21,.46,1.17-.17*(j%3),.046,.03,model==='desk'?wood:ice,moving);
     }
     motion=(t,f)=>moving.rotation.y=.1*Math.sin(t)+f*.6;
   }else{
     for(let x=-2;x<=2;x++)for(let y=0;y<3;y++){
       box(x*.65,1.46+y*.66,.24,.58,.58,.52,cream,moving);
       bar(x*.65-.17,1.45+y*.66,x*.65+.17,1.45+y*.66,.53,.07,dark,moving);
       if((x+y)%2)box(x*.65,1.45+y*.66,.59,.061,.43,.07,red,moving);
     }
     motion=(t,f)=>moving.position.y=.13*Math.sin(t*3)+.46*f;
   }
 }
 batch(stand);batch(moving);
 return {stand,moving,motion};
}
