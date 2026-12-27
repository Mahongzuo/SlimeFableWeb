import * as T from 'three';
import {workbench,bakeDesk,batch,texture} from './jan01-chapter';
import {exhibit} from './june-exhibits';
import type {Stage} from '../level/stage';
import {juneModel} from '../../content/june-book';
import type {JuneField,Point} from '../templates/june-field';

const honey='#ffbb47',ink='#293b54',ivory='#fff4c6',sea='#1f877d',berry='#cc4935';
export function juneDisplay(stage:Stage,day:string,gate:number){
 const b=workbench(stage),d=Number(day.slice(2)),model=juneModel(day,gate);
 const art=exhibit(b,model,d),table=gate===4,tower=gate===3;
 const size=table?.62:tower?1.13:.98,z=table?-1.15:tower?-8.01:-6.87;
 art.stand.position.set(0,table?.035:.04,z);art.stand.scale.setScalar(size);
 if(table)art.stand.rotation.y=.38;
 const {box,oval,root,fixed}=b;
 // A parent named "train" matches the bake filter for rain. Name only the display.
 root.name='june-'+day+'-'+gate;
 art.stand.name='june-exhibit-'+model;art.stand.userData.walkThrough=true;
 root.userData.model=model;
 const cosmic=['eclipse','orbit','rocket','lander','compass','coil'].includes(model);
 const racing=['motor','race','train','goal','tennis'].includes(model);
 const coast=['sub','boat','ship','dam','bridge'].includes(model);
 const studio=['keys','paint','loom','type','curtain','desk','tv','film','dress','bells'].includes(model);
 const color=cosmic?'#486588':racing?'#458877':studio?'#a86443':coast?'#438e9f':'#568f82';
 const edge=cosmic?'#7289ad':studio?'#d69660':'#8cccb4';
 for(let i=-12;i<=12;i++){
   const h=3.5+2.2*Math.sin(i*8.7+d)+1.17*Math.cos(4*i);
   if(cosmic){
     const r=.06+Math.abs(i%4)*.034;
     for(let j=0;j<3;j++)oval(j?ivory:honey,i*2.18+j*.62,1+h+5*j,-19-j,r,r,r);
   }else if(studio){
     box(i%2?'#ab684c':'#835044',i*2.4,2,-20,2.39,14,1);
     for(let j=0;j<5;j++)box([sea,ink,berry,'#c28953',ivory][(d+Math.abs(i)+j)%5],i*2.4+j*.46-1,1+h*.37,-19,.44,5+h*.74,.93);
   }else oval(i%2?edge:'#619c99',i*2.83,-2.1,-20-(i%3)*2.42,4.39,h+3.3,5.22);
 }
 if(!tower){
   box(cosmic?'#253457':coast?'#66babb':studio?'#bc8057':'#78b4a5',0,-1.64,0,110,.83,100);
   for(let i=0;i<58;i++){
     const x=6.9+(i*53%43),k=i%2?1:-1;
     box(i%3?edge:ivory,x*k,-1.2,-16+i*.63,.32+i%6*.46,.04,.13);
   }
 }
 if(!table){
   box(ink,0,-.38,z,10.2,.76,3.52);
   box(honey,0,-.2,z+1.78,9.92,.075,.049);
   for(const side of [-1,1]){
     for(let i=0;i<7;i++){
       const x=side*((tower?10.3:6.38)+i%3*.86),zz=-9.73+i*1.85;
       const h=1.91+.79*Math.cos(i*7.32+d);
       box(ink,x,h*.5-1.16,zz,.23,h,.23);
       if(cosmic||racing){
         for(let j=0;j<3;j++)b.cylinder(j===1?honey:ivory,x,h-1.04+j*.26,zz,.29,.29,.25);
         b.cylinder(ink,x,h-.29,zz,.03,.51,.43);
       }else{
         oval(i%2?sea:edge,x,h-.95,zz,.97,1.33,.88);
         for(let j=-1;j<=1;j++)oval(j?ivory:berry,x-side*.88,h-.92+j*.41,zz+j*.16,.13,.13,.13);
       }
     }
   }
 }
 if(table||tower)batch(fixed);
 let displayed=0;
 function animate(t:number,f:number,p=0){
   displayed+=Math.min(.085,Math.max(-.085,(f-displayed)*.16));
   art.motion(t,displayed,p);
 }
 return {b,animate,color,cosmic,racing,studio};
}

export function juneStage(stage:Stage,s:JuneField){
 const {b,animate,color,cosmic,racing,studio}=juneDisplay(stage,s.route.day,s.route.gate);
 const {root,box,fixed}=b,d=Number(s.route.day.slice(2));
 const deck=texture(1024,1024,c=>{
   c.fillStyle=color;c.fillRect(0,0,1024,1024);
   for(let j=0;j<24;j++)for(let k=-1;k<9;k++){
     const x=k*128+64*(j%2);c.fillStyle=(k*7+j*37+d)%3?'#ffeda507':'#15355619';
     c.fillRect(x,j*44,127,43);
   }
   c.strokeStyle='#ffeca988';c.lineWidth=4;
   for(const n of [19,31])c.strokeRect(n,n,1024-2*n,1024-2*n);
   c.translate(512,512);c.strokeStyle='#fff8d556';
   if(cosmic){
     for(let i=0;i<6;i++){c.rotate(Math.PI/6);c.beginPath();c.ellipse(0,0,412,143,0,0,Math.PI*2);c.stroke();}
     for(let i=0;i<120;i++){c.fillStyle='#ffebae97';c.fillRect((i*237)%914-457,(i*i*83)%914-457,4,4);}
   }else if(racing){
     c.strokeRect(-378,-363,756,726);c.fillStyle='#fff9be99';
     for(let i=-9;i<=9;i++)for(const j of [-1,1])c.fillRect(i*39-18,j*402+(i%2?0:19),36,18);
     c.fillRect(-377,-2,754,4);c.beginPath();c.arc(0,0,114,0,Math.PI*2);c.stroke();
   }else if(studio){
     c.fillStyle='#55314448';c.fillRect(-419,-413,838,826);c.strokeRect(-407,-401,814,802);
     for(let i=0;i<4;i++){c.rotate(Math.PI*.5);for(const n of [75,105])c.strokeRect(392-n,392-n,n,n);}
   }else{
     for(let i=1;i<10;i++){c.beginPath();c.arc(0,0,47*i,0,Math.PI*2);c.stroke();}
   }
 });
 const floor=box(stage.toon('#ffffff',{map:deck}),0,-.29,0,10.2,.58,10.22,fixed,'solid-june');floor.userData.walkTarget=true;
 const world=bakeDesk(stage,fixed);
 if(!world.height)throw Error('Missing June floor '+s.id);
 for(const k of [-1,1]){
   for(let i=0;i<8;i++){
     const z=-4.76+i*1.31,x=k*5.06;
     box(ink,x,.19,z,.19,.38,.19);
     b.cylinder(honey,x,.41,z,.16,.16,.08);
     if(i<7)box('#965638',x,.21,z+.655,.105,.11,1.12);
   }
   box(ink,k*5.11,-.24,0,.08,.26,10.21);
 }
 batch(fixed);
 const ring=(r:number,t:number,c:string,g:T.Group)=>b.part(new T.TorusGeometry(r,t,8,42),c,0,0,0,1,1,1,g);
 const spot=b.group(),hoop=ring(.72,.057,honey,spot);hoop.rotation.x=Math.PI/2;
 ring(.55,.027,ivory,spot).rotation.x=Math.PI/2;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;box(creamColor(i),.72*Math.cos(a),.09,.72*Math.sin(a),.1,.13,.1,spot);}
 function creamColor(i:number){return i%2?honey:ivory;}
 const target=b.group(),dummy=b.group();
 ring(.54,.064,berry,target);ring(.37,.052,ivory,target);
 b.oval(berry,0,0,0,.21,.21,.15,target);
 b.cylinder('#986440',0,.52,0,.11,.24,1.04,dummy);
 b.oval('#e6a44e',0,1,0,.54,.57,.51,dummy);
 box(ink,0,1.14,.42,.77,.18,.19,dummy);
 for(const k of [-1,1]){
   b.oval(ivory,k*.16,1.14,.53,.05,.07,.04,dummy);
   b.oval(berry,k*.51,.78,.24,.21,.19,.19,dummy);
 }
 for(const g of [spot,target,dummy])batch(g);
 const star=[-1,1].map(k=>b.part(new T.OctahedronGeometry(.28),honey,3.38*k,.47,k*.82,1,1.4,1,root));
 const halo=new T.Mesh(new T.TorusGeometry(.47,.024,6,32),new T.MeshBasicMaterial({color:'#c6fff2'}));
 halo.rotation.x=Math.PI/2;root.add(halo);
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.12),stage.toon(honey),38);
 sparks.frustumCulled=false;root.add(sparks);
 const mat=new T.Matrix4();
 let pop=0,last=0,px=0,pz=0,dx=0,dz=0;
 function update(dt:number,p:Point){
   const t=s.time,[x,z]=s.point(),[a,c]=s.target(),done=s.end>=0;
   const hit=s.active>0&&s.active<.27;
   halo.position.set(p[0],.062,p[1]);halo.visible=!done;
   spot.visible=!done;spot.position.set(x,.095,z);spot.rotation.y=t*.83;
   spot.scale.setScalar(.98+.075*Math.cos(t*4));
   if(!s.active){dx=a;dz=c;}
   target.visible=s.action==='G';target.position.set(dx,.56+(hit?.26:0),dz);target.scale.setScalar(hit?.58:1);
   dummy.visible=['J','H','A'].includes(s.action);
   dummy.position.set(a,0,c-(hit?.25:0));dummy.rotation.x=hit?-.47:.07*Math.cos(t*4);
   dummy.rotation.y=Math.atan2(x-a,z-c)*.57;
   star.forEach((m,i)=>{
     if(Math.hypot(p[0]-m.position.x,p[1]-m.position.z)<.67)s.stars[i]=true;
     m.visible=!s.stars[i];m.rotation.y=t*2;m.position.y=.48+.14*Math.cos(t*3);
   });
   if(last!==(done?-1:s.index)){last=done?-1:s.index;pop=1;[px,pz]=s.from;}
   pop=Math.max(0,pop-dt*(done?.55:1.39));sparks.count=pop?done?38:14:0;
   for(let i=0;i<sparks.count;i++){
     const angle=i*2.4,r=(done?4.4:1.5)*(1-pop);
     mat.makeScale(pop,pop*1.57,pop).setPosition(px+r*Math.sin(angle),.23+(done?4:1.12)*4*pop*(1-pop)+.09*(i%5),pz+r*Math.cos(angle));
     sparks.setMatrixAt(i,mat);
   }
   sparks.instanceMatrix.needsUpdate=true;
   animate(t,s.progress,pop);
 }
 return {root,world,update};
}
