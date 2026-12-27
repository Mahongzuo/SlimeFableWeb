// 虚构微缩展品。所有部件在活动场地外围，不参与碰撞。
import * as T from 'three';
import type {Stage} from '../level/stage';
import {decemberPage} from '../templates/december-journal';

export function keepsakes(stage:Stage,root:T.Group,day:string,gate:number,base:number){
 const kind=decemberPage(day,gate),long=gate>=5,wide=gate===3;
 const x=long?7.75:wide?9.35:gate===4?3.65:4.74;
 const z=long?-9.65:wide?-9.6:gate===4?-3.55:-3.93;
 const ink='#233f51',wood='#864431',paper='#ffedc3',gold='#edb55b',light='#fff5ac';
 const dye=['#ce5040','#288b88','#3a69a2','#ae5158','#308267'][(+day+gate)%5];
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,16),new T.CylinderGeometry(.23,.6,1,8),
   new T.SphereGeometry(.5,16,12),new T.TorusGeometry(.5,.046,6,32),new T.ConeGeometry(.6,1,8)];
 const part=new T.Object3D(),animated:T.Group[]=[];
 for(const side of [-1,1]){
   const g=new T.Group();g.name='fx-keepsake-'+kind;g.position.set(side*x,base,z+(side>0?.29:0));g.rotation.y=-side*.32;
   g.scale.setScalar((long?1.49:wide?1.56:gate===4?.88:1)*(side===1?.91:1));root.add(g);
   const batches=new Map<string,{shape:number,parent:T.Group,items:[T.Matrix4,T.Color][]}>();
   let layer=g;
   function piece(shape:number,color:string,a:number,b:number,c:number,w:number,h:number,d:number,rz=0,rx=0){
     const key=shape+'-'+layer.id;
     if(!batches.has(key))batches.set(key,{shape,parent:layer,items:[]});
     part.position.set(a,b,c);part.scale.set(w,h,d);part.rotation.set(rx,0,rz);part.updateMatrix();
     batches.get(key)!.items.push([part.matrix.clone(),new T.Color(color)]);
   }
   function wheel(y:number,depth:number){
     layer=new T.Group();layer.position.set(0,y,depth);g.add(layer);animated.push(layer);
   }
   const box=(color:string,a:number,b:number,c:number,w:number,h:number,d:number,r=0)=>piece(0,color,a,b,c,w,h,d,r);
   const rod=(color:string,a:number,b:number,c:number,w:number,h:number,r=0)=>piece(1,color,a,b,c,w,h,w,r);
   const ball=(color:string,a:number,b:number,c:number,w:number,h=w)=>piece(3,color,a,b,c,w,h,w);
   const ring=(a:number,b:number,c:number,w:number)=>piece(4,gold,a,b,c,w,w,w);
   const pi=Math.PI;
   rod(ink,0,.18,0,1.77,.36);rod(gold,0,.405,0,1.63,.09);rod(wood,0,.56,0,1.45,.22);
   switch(kind){
    case 'tower':case 'lantern':case 'beacon':case 'polar':{
     const sea=kind==='beacon'||kind==='polar';
     if(sea){
       piece(2,paper,0,1.5,0,1.02,1.66,1.02);
       for(let i=0;i<3;i++)rod(i%2?ink:dye,0,.89+i*.52,0,1.18-i*.245,.17);
     }else{
       for(const a of [-.46,.46])rod(wood,a,1.49,0,.13,1.64);
       ball(dye,0,1.49,0,.87,1.09);
       for(let i=0;i<8;i++)rod(gold,.43*Math.cos(i*pi/4),1.49,.43*Math.sin(i*pi/4),.035,.42);
       rod(gold,0,1,0,.38,.10);rod(dye,0,.83,0,.1,.24);
     }
     rod(ink,0,2.39,0,1.37,.16);rod(light,0,2.76,0,.71,.58);
     for(let i=0;i<6;i++)rod(wood,.41*Math.cos(i*pi/3),2.76,.41*Math.sin(i*pi/3),.052,.58);
     piece(5,sea?dye:ink,0,3.38,0,1.53,.66,1.53);ball(gold,0,3.73,0,.18);
     const glow=stage.glow(light,1.7,.44);glow.position.set(0,2.76,.4);g.add(glow);break;
    }
    case 'rail':case 'tram':case 'alpine':case 'sail':{
     for(const a of [-.57,.57])box(ink,a,1.33,0,.15,1.35,.44);
     box(wood,0,2.08,0,1.84,.16,.69);
     if(kind==='sail'){
       piece(2,dye,0,2.32,0,1.56,.32,.66,pi);rod(wood,0,3,0,.08,1.22);
       for(let i=0;i<5;i++)box(paper,-.12-i*.025,3.42-i*.19,.07,.24+.16*i,.166,.1);
     }else{
       box(paper,0,2.61,0,1.57,.62,.65);box(dye,0,2.97,0,1.7,.1,.75);
       for(let i=-2;i<=2;i++)box(ink,i*.28,2.68,.34,.21,.27,.035);
       for(const a of [-.5,.5])piece(1,ink,a,2.24,0,.24,.6,.24,0,pi/2);
       for(const a of [-1,1])box(ink,a*.15,3.17,0,.055,.42,.05,a*.84);
       box(gold,0,3.33,0,.66,.052,.12);
     }break;
    }
    case 'cedar':case 'ice':{
     rod(wood,0,1.38,0,.28,1.42);
     for(let i=0;i<4;i++){
       const w=1.59-i*.27,h=1.6+i*.51;
       piece(5,i%2?'#377e70':'#215b5a',0,h,0,w,1.26,w);
       if(kind==='ice')piece(5,'#e0f4ff',0,h+.21,0,w*.77,.98,w*.77);
       else if(day!=='1213'||gate!==1)for(const a of [-1,1])ball(i%2?gold:dye,a*w*.32,h-.23,w*.31,.14);
     }break;
    }
    case 'rocket':case 'probe':{
     rod(ink,0,1.13,0,.18,.92);
     if(kind==='rocket'){
       rod(paper,0,2.22,0,.62,1.8);piece(5,dye,0,3.5,0,.54,.76,.54);
       for(const a of [-.46,.46]){rod(dye,a,1.64,0,.28,1.24);piece(5,paper,a,2.47,0,.24,.42,.24);}
       rod(gold,0,2.96,0,.65,.14);
     }else{
       wheel(2.42,0);box(gold,0,0,0,.65,.75,.58);rod(ink,0,.61,0,.07,.47);ball(paper,0,.9,0,.16);
       for(const a of [-1,1]){
         box(ink,a*.64,0,0,.62,1.2,.095);
         for(let i=-2;i<=2;i++)box('#539cc7',a*.64,i*.22,.062,.51,.19,.04);
       }
     }break;
    }
    case 'press':case 'library':case 'chime':case 'reel':{
     box(wood,0,1.97,0,1.48,2.6,.65);
     for(const a of [-.74,.74])box(ink,a,1.98,.05,.1,2.62,.78);
     for(let i=0;i<3;i++){
       const y=.77+i*.79;box(gold,0,y,.36,1.35,.09,.33);
       for(let j=-3;j<=3;j++){
         const h=.39+.06*((j+3+i*2+gate)%5);
         box([dye,paper,ink][(j+3+i)%3],j*.18,y+.045+h/2,.4,.155,h,.19);
         box(gold,j*.18,y+.15,.509,.13,.041,.033);
       }
     }
     if(kind==='library')break;
     wheel(2.56,.56);ring(0,0,0,1.2);
     for(let i=0;i<4;i++)box(paper,0,0,.04+i*.03,1.17,.056,.028,i*pi/4);
     ball(dye,0,0,.14,.29);break;
    }
    default:{
     for(const a of [-1,1])rod(wood,a*.35,1.4,0,.13,1.65,a*.39);
     ring(0,2.57,0,1.79);ball(kind==='orb'?'#599fca':dye,0,2.57,0,1.14);
     if(kind==='lens'||kind==='scope'){
       rod(ink,.09,2.58,.6,.47,1.29,side*1.02);rod(gold,-side*.5,2.94,.6,.57,.19,side*1.02);
     }
     wheel(2.57,.09);piece(4,gold,0,0,0,1.96,1.96,1.96,0,1.12);ball(paper,.99,0,0,.24);
    }
   }
   for(const {shape,parent,items} of batches.values()){
     const mesh=new T.InstancedMesh(shapes[shape],stage.toon('#ffffff'),items.length);
     items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
     mesh.layers.set(1);parent.add(mesh);
   }
 }
 return (t:number)=>{for(const g of animated)g.rotation.z=kind==='probe'?Math.sin(t*.55)*.32:t*.27;};
}
