// Fictional moving miniatures outside the playable deck. Bake only the playing surface.
import * as T from 'three';
import {batch,workbench} from './jan01-chapter';
import type {Stage} from '../level/stage';

export function januaryMiniatures(stage:Stage,day:string,gate:number,theme:string,base:number){
 const {root,box,oval,group,cylinder,part}=workbench(stage);
 root.name='fx-january-miniatures';root.userData.walkThrough=true;
 const ink='#19334c',gold='#e8a443',ivory='#fff1bf',jade='#26867e',red='#bc463c';
 const hue=[jade,red,'#366697','#8a4865'][(Number(day)+gate)%4];
 const early=gate<3&&day<'0111',long=gate===5&&day<'0111'||gate===6&&day==='0101';
 const [x,z,size]=day==='0101'&&gate===5?[15.25,-12.25,1.52]:gate===3?[7.5,-7.58,1.47]:gate===4?[3.24,-3.71,.77]:
   long?[5.95,-8.9,1.42]:early?[5.38,-5.32,1.22]:[6.99,-5.22,1.15];
 const ring=new T.TorusGeometry(1,.055,6,36);
 const motions:((t:number)=>void)[]=[];
 for(const side of [-1,1]){
   const stand=group(),moving=group(stand);
   stand.position.set(side*x,base,z);stand.scale.setScalar(size);stand.rotation.y=-side*.32;
   cylinder(ink,0,.16,0,.72,.8,.32,stand);
   cylinder(gold,0,.365,0,.72,.72,.09,stand);
   cylinder(hue,0,.5,0,.6,.67,.18,stand);
   const orbit=theme==='observatory-night',water=theme==='winter-harbor'||theme==='coastal-pier';
   if(orbit||theme==='bronze-night'){
     cylinder(gold,0,.82,0,.09,.24,.46,stand);
     moving.position.y=1.87;
     part(ring,gold,0,0,0,.82,.82,.82,moving);
     part(ring,ivory,0,0,0,.66,.66,.66,moving).rotation.x=1.17;
     oval(jade,0,0,0,.4,.4,.4,moving);
     oval(gold,.66,0,0,.12,.12,.12,moving);
     for(let i=0;i<12;i++){
       const a=i*Math.PI/6;
       oval(ivory,.82*Math.cos(a),.82*Math.sin(a),0,.065,.065,.065,moving);
     }
     moving.rotation.z=side*.39;
     motions.push(t=>moving.rotation.y=side*(.46+t*.39));
   }else if(water){
     for(let i=0;i<4;i++)cylinder(i%2?ivory:red,0,.79+i*.4,0,.51-i*.063,.573-i*.063,.4,stand);
     cylinder(ink,0,2.25,0,.49,.49,.12,stand);
     cylinder(ivory,0,2.59,0,.32,.32,.56,stand);
     cylinder(ink,0,2.98,0,.07,.52,.28,stand);
     oval(gold,0,3.16,0,.075,.105,.075,stand);
     moving.position.y=2.59;
     for(let i=0;i<6;i++)box(gold,.355*Math.cos(i*1.0472),0,.355*Math.sin(i*1.0472),.045,.56,.045,moving);
     const beam=stage.glow('#ffe187',1.9,.85);beam.position.z=.44;moving.add(beam);
     motions.push(t=>moving.rotation.y=t*1.26+side);
   }else if(theme==='classic-hall'||theme==='atelier-studio'){
     // Clothbound volumes, ribbed ink bottle and a rocking feather pen.
     for(let i=0;i<3;i++){
       const y=.71+i*.24,c=[red,ink,jade][i];
       box(ivory,0,y,0,1.07,.16,.72,stand);
       for(const d of [-1,1])box(c,0,y+.1*d,0,1.19,.04,.83,stand);
       box(c,0,y,.39,1.19,.18,.056,stand);
       for(const x of [-.49,-.41,.41,.49])box(gold,x,y,.426,.035,.17,.016,stand);
     }
     cylinder(ink,0,1.53,0,.245,.33,.44,stand);
     cylinder(gold,0,1.81,0,.19,.19,.12,stand);
     moving.position.y=1.87;
     box(gold,0,.7,0,.043,1.4,.044,moving);
     for(let i=0;i<9;i++)for(const k of [-1,1]){
       const w=.12+.15*Math.sin(i*.37);
       box(i%3?ivory:'#ffc86a',k*w*.48,.36+i*.13,0,w,.116,.061,moving).rotation.z=k*.56;
     }
     motions.push(t=>moving.rotation.z=side*(.38+Math.sin(t*1.45)*.11));
   }else if(['polar-ice','stadium-snow','alpine-ridge','desert-canyon'].includes(theme)){
     cylinder(ink,0,1.48,0,.12,.25,1.78,stand);
     box(gold,0,2.31,.14,.23,.24,.32,stand);
     moving.position.set(0,2.31,.38);
     for(let j=0;j<4;j++){
       const a=j*Math.PI/2;
       box(j%2?ivory:hue,.57*Math.cos(a),.57*Math.sin(a),0,.9,.256,.08,moving).rotation.z=a+.16;
       oval(gold,.94*Math.cos(a+.068),.94*Math.sin(a+.068),.073,.07,.07,.042,moving);
     }
     oval(red,0,0,.08,.22,.22,.14,moving);
     motions.push(t=>moving.rotation.z=t*.76+side*.39);
   }else{
     cylinder(ink,0,1.14,0,.15,.23,1.1,stand);
     for(const y of [.72,1.45])cylinder(gold,0,y,0,.29,.29,.11,stand);
     oval(ink,0,2.28,0,.77,.77,.29,stand);
     oval(ivory,0,2.28,.21,.66,.66,.18,stand);
     part(ring,gold,0,2.28,.295,.64,.64,.64,stand);
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6;
       box(ink,.51*Math.cos(a),2.28+.51*Math.sin(a),.35,.105,.034,.028,stand).rotation.z=a;
     }
     moving.position.set(0,2.28,.425);
     box(red,0,.19,0,.052,.52,.045,moving);
     box(ink,.12,0,.05,.32,.065,.045,moving);
     oval(gold,0,0,.1,.08,.08,.06,moving);
     motions.push(t=>moving.rotation.z=-t*.38-Number(day));
   }
   batch(stand);batch(moving);
 }
 root.traverse(o=>{o.layers.set(1);o.castShadow=false;});
 return (t:number)=>{for(const animate of motions)animate(t);};
}
