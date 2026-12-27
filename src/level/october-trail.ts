import * as T from 'three';
import type {Vec} from '../slime/types';
import type {SlimeCharacter} from '../slime/character';
import type {Stage} from './stage';
import {bindHelpHint} from './help-state';
import {L,tx} from '../i18n/locale';

export const words=(zh:string,en:string)=>tx(L(zh,en));
export type Target={point:Vec; text:string; button?:string; act?:()=>void; ready?:boolean; token:number; jump?:boolean};
export function autumnTrail(stage:Stage,actor:SlimeCharacter,read:()=>Target){
 const note=document.createElement('div'),copy=document.createElement('span'),action=document.createElement('button');
 note.className='oct-note';note.hidden=true;action.type='button';note.append(copy,action);document.body.append(note);
 const group=new T.Group();stage.scene.add(group);group.name='october-route-fx';group.userData.walkThrough=true;
 const gem=new T.Mesh(new T.OctahedronGeometry(.2),new T.MeshBasicMaterial({color:'#ffe594'}));
 const rim=new T.Mesh(new T.TorusGeometry(.43,.038,6,20),new T.MeshBasicMaterial({color:'#ffe19c'}));
 const dots=new T.InstancedMesh(new T.OctahedronGeometry(1),gem.material,17);
 dots.frustumCulled=false;group.add(gem,rim,dots);group.layers.set(1);
 const mat=new T.Matrix4();
 let walking:number|null=null,stall=0,last=Infinity,nextJump=0;
 function stop(){
   if(walking!==null)actor.keys.delete('KeyW');
   walking=null;last=Infinity;stall=0;
 }
 bindHelpHint(()=>note.hidden?'':copy.textContent+' · '+action.textContent);
 function go(){
   if(note.hidden)return;
   const target=read();
   if(target.act){stop();target.act();}
   else if(walking!==null)stop();
   else walking=target.token;
   action.blur();
 }
 action.onclick=go;
 addEventListener('keydown',e=>{
   if(document.querySelector('#gate-help[open]'))return;
   if(/^Key[WASD]$|^Arrow/.test(e.code))stop();
   if(e.code==='KeyT'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey)go();
 },true);
 return (active:boolean,t:number,dt:number)=>{
   group.visible=active;note.hidden=!active;
   if(!active){stop();return;}
   const goal=read(),[x,y,z]=goal.point,[px,py,pz]=actor.position;
   const dx=x-px,dz=z-pz,d=Math.hypot(dx,dz);
   if(walking!==null){
     if(goal.act||walking!==goal.token||d<.26&&Math.abs(y-py)<1.15)stop();
     else{
       // Level movement reads WASD. The garden input is only sampled by harbour actors.
       actor.yaw=Math.atan2(-dx,-dz);
       actor.keys.add('KeyW');
       if(d<last-.045){last=d;stall=0;}else stall+=dt;
       if((stall>.27||goal.jump||y>py+.86&&d<2.72)&&actor.grounded&&t>nextJump){
         actor.jump();nextJump=t+.46;
       }
       if(stall>1.95)stop();
     }
   }
   const tag=goal.button??(walking===null?words('跟上 T','Follow T'):words('停下 T','Stop T'));
   if(copy.textContent!==goal.text)copy.textContent=goal.text;
   if(action.textContent!==tag)action.textContent=tag;
   action.classList.toggle('ready',!!goal.ready);
   const h=y+1.03+Math.sin(t*3)*.11;
   gem.position.set(x,h,z);gem.rotation.y=t*2;rim.position.set(x,h,z);rim.quaternion.copy(stage.camera.quaternion);
   rim.material.color.set(goal.ready?'#63ffd2':'#ffcd60');
   dots.count=Math.min(17,Math.floor(d/.59));
   for(let i=0;i<dots.count;i++){
     const u=(i+1)/(dots.count+1),s=.058+.023*Math.sin(t*5-i*.73);
     mat.makeScale(s,s,s).setPosition(px+dx*u,py+.2+(y-py)*u+.23*Math.sin(u*Math.PI),pz+dz*u);
     dots.setMatrixAt(i,mat);
   }
   dots.instanceMatrix.needsUpdate=true;
 };
}
