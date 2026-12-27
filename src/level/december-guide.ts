import {markerText,approach} from './january-cue';
import * as T from 'three';
import {L,tx} from '../i18n/locale';
import type {Stage} from './stage';
import type {YearendRun} from '../templates/yearend-chapters';
import type {MonthendRun} from '../templates/monthend-chapters';
import type {Vec} from '../slime/types';

export type WinterChapter=YearendRun|MonthendRun;
type Point=[number,number];
export type Cue={point:Point,key:string,meter?:number[],ready?:boolean,height?:number};
export const distance=(p:Vec,q:Point)=>Math.hypot(p[0]-q[0],p[2]-q[1]);
export function chapterCue(s:WinterChapter,p:Vec,air:boolean):Cue{
 const alt=s.alternative,point=alt&&distance(p,alt)<distance(p,s.goal)?alt:s.goal;
 const f: Cue={point,key:'F'};
 if(s.ready)return f;
 if(s.spec.pin&&!s.pin)return {point:s.spec.pin,key:'G'};
 const side=point[0]>0?1:0;
 const flat=s.flat?'F':'C',jump=s.flat?'C':air?'F':'↑ F',up=s.flat?'C':'F';
 const bar=(value:number,lo:number,hi=1,key='F'):Cue=>({point,key,meter:[value,lo,hi],ready:value>=lo&&value<=hi});
 const band=(value:number,target:number,width:number,key='F')=>bar(value,target-width,target+width,key);
 const walk=(key:string):Cue=>({point,key:key==='F'?'➜':key});
 if('shake' in s){
   switch(s.story){
    case 'boat':if(s.step)return {point,key:s.flat===(s.step===1)?'➜':'C'};break;
    case 'flyer':return bar((s.cycle+1)/2,.485,1,side?jump:flat);
    case 'locks':if(s.step)return band(s.water,s.targetWater,.087,s.onLevel?'F':(s.water<s.targetWater)===s.flat?'…':'C');break;
    case 'broadcast':return s.step===2?bar((1+Math.cos(s.t*1.43))/2,.825):bar((1+Math.cos(s.needle-(side?.55:2.58)))/2,.855,1,flat);
    case 'balance':if(!s.step)return bar(1-s.shake,.9,1,flat);break;
    case 'bulbs':if(!s.stock)return {point,key:flat};break;
    case 'lotus':if(s.carry>=0)return walk('F');
      return side?bar((s.cycle+1)/2,0,.45,jump):bar((s.cycle+1)/2,.55,1,flat);
    case 'clock':{const v=(s.pendulum+1)/2;
      return s.step===2?band(v,.5,.165):side?bar(v,.72,1,jump):bar(v,0,.28,flat);}
    case 'compass':return s.step===2?{point,key:flat}:band((s.aim+1)/2,side?.33:.67,.125,side?jump:flat);
    case 'earthrise':if(s.step===1)return band((s.horizon+1)/2,.5,.17,flat);
      if(s.step===2)return bar(s.rise,.73,1,jump);
   }
   return f;
 }
 const signal=(i:number,key:string)=>i?bar((s.wave+1)/2,.625,1,key):bar((s.wave+1)/2,0,.375,key);
 switch(s.story){
   case 'rubbing':return s.step===2?walk(flat):{point,key:flat};
   case 'concert':if(s.step===1)return bar(s.meter,.7,1,flat);if(s.step===2)return signal(side,s.count?up:'F');break;
   case 'arch':return {point,key:flat};
   case 'contacts':case 'layers':case 'galaxy':
     if(s.carry>=0)return {point,key:!s.flat?'C':s.aligned?'F':'➜'};
     if(s.story==='galaxy'&&s.step===2)return {point,key:jump};break;
   case 'mirrors':if(s.step===2||s.carry>=0){
     const focus=s.step===2,v=focus?s.focusDepth:s.wings[s.carry],target=focus?s.bestFocus:s.mirrorGoal;
     const ok=focus?s.focused:s.spotJoined,press=(v<target)===(focus||!s.carry);
     return band(v,target,focus?.071:.076,ok?'F':s.flat===press?'…':'C');
   }break;
   case 'binding':if(s.step===2&&!s.count)return walk('F');if(s.carry>=0)return {point,key:flat};break;
   case 'archive':if(s.carry>=0)return signal(s.carry,flat);if(s.step===2)return {point,key:up};break;
   case 'dispatch':if(s.carry>=0)return bar((Math.cos(s.t*1.49)+1)/2,.69,1,flat);break;
   case 'phonics':if(s.step)return {point,key:s.step===1?flat:jump};break;
   case 'cabinet':if(!s.step)return bar(Math.min(1,s.hold),.66,1,flat);
     if(s.step===2)return {point,key:flat};break;
   case 'sketch':if(s.step!==1)return {point,key:!s.step&&side?jump:flat};break;
   case 'aqueduct':if(s.step)return band(s.meter,s.targetMark,.073,s.inBand?'F':(s.meter<s.targetMark)===s.flat?'…':'C');break;
   case 'station':case 'stagePhoto':return signal(side,s.story==='stagePhoto'&&side?jump:flat);
   case 'projector':if(s.step===1)return {point,key:s.count?up:flat};if(s.count===2)return walk('F');break;
   case 'lattice':if(s.step&&s.count<4)return walk(s.step===1?flat:up);break;
   case 'studio':if(s.step===1)return signal(side,flat);break;
   case 'countdown':if(s.step)return band(s.meter,s.targetMark,.053,s.count===2?flat:'F');
 }
 return f;
}

export function waypoint(stage:Stage,host:HTMLElement){
 const january=document.body.classList.contains('january-journal'),relay=host.classList.contains('season-course');
 const december=document.body.classList.contains('december-journal');
 const clickable=december||january&&(relay||host.classList.contains('jan-chapter'));
 const april=document.body.classList.contains('april-journal');
 const tag=document.createElement(april||clickable||host.classList.contains('jan-chapter')?'button':'div');tag.className='dec-point';tag.hidden=true;
 tag.innerHTML='<b></b><i><span></span><em></em></i>';host.append(tag);
 const title=tag.querySelector('b')!,bar=tag.querySelector('i')!,band=tag.querySelector('span')!,tick=tag.querySelector('em')!;
 const dot=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:'#ffe882'}),14);
 dot.frustumCulled=false;dot.layers.set(1);stage.scene.add(dot);
 const pos=new T.Vector3(),mat=new T.Matrix4();
 return (cue:Cue|null,p:Vec,t:number)=>{
   if(!cue){tag.hidden=true;dot.count=0;return;}
   const {point:[x,z],meter,key}=cue;
   const d=distance(p,cue.point);
   dot.count=Math.min(14,Math.max(0,Math.floor((d-.65)/.28)));
   for(let i=0;i<dot.count;i++){
     const u=(i+1)/(dot.count+1),r=.036+.018*Math.cos(t*5-u*6);
     mat.makeScale(r,r,r).setPosition(p[0]+(x-p[0])*u,(cue.height===undefined?0:p[1]+(cue.height-p[1])*u)+.168+.11*Math.sin(Math.PI*u),p[2]+(z-p[2])*u);
     dot.setMatrixAt(i,mat);
   }
   dot.instanceMatrix.needsUpdate=true;
   stage.camera.updateMatrixWorld();
   pos.set(x,clickable?Math.max(.85,p[1]+.55,cue.height??0):.76+(cue.height??0),z).project(stage.camera);
   const px=(pos.x+1)*innerWidth/2,py=(1-pos.y)*innerHeight/2;
   tag.hidden=pos.z>1||pos.z<0;
   tag.style.transform='translate('+Math.round(Math.max(december?81:56,Math.min(innerWidth-(december?81:56),px)))+'px,'+Math.round(Math.max(december?(innerWidth<620?212:139):78,Math.min(innerHeight-(december?96:70),py)))+'px) translate(-50%,-100%)';
   const feb=document.body.classList.contains('february');
   const text=april?(key==='➜'?tx(L('走这里','Go here')):key==='…'?tx(L('等金段','Wait')):key==='↑ J'?tx(L('跳 → J','Jump → J')):key):december&&key==='…'&&cue.ready===false&&!meter?tx(L('等分身落稳','Wait for landing')):december&&key==='↑ G'?tx(L('跳起投分身','Jump + cast')):december&&key==='Shift J'&&d<.4?tx(L('冲刺出手','Dash + J')):december&&key==='…'&&(relay||d<.4)?tx(L('停在这里','Stay here')):feb?markerText(cue,d,host.dataset.flat==='true',key==='G'):clickable?markerText(cue,d,host.dataset.flat==='true',relay):tag.tagName==='BUTTON'&&d>(key==='G'?4.1:.39)?tx(L('前往','Go'))+'  '+(key==='➜'||key==='…'?'◆':key==='↑ F'?'↑ F':key):key==='↑ F'?tx(L('跳 → F','Jump → F')):key==='↑ J'?tx(L('跳 → J','Jump → J')):key==='…'?tx(L('等一下','Wait')):key==='➜'?tx(L('走这里','Move here')):key;
   if(december){
     const go=key==='➜'||!relay&&approach(cue,d);
     const action=go?'move':key;
     if(tag.dataset.action!==action)tag.dataset.action=action;
     const ready=String(go||cue.ready!==false||key==='C');
     if(tag.dataset.ready!==ready)tag.dataset.ready=ready;
   }
   if(title.textContent!==text)title.textContent=text;
   tag.classList.toggle('lit',feb&&key==='G'?cue.ready!==false:clickable?(relay?key!=='➜':!approach(cue,d))&&cue.ready!==false:(cue.ready??d<.66));bar.hidden=!meter;
   if(meter){
     const [value,lo,hi]=meter;
     band.style.left=lo*100+'%';band.style.width=(hi-lo)*100+'%';tick.style.left=Math.min(1,Math.max(0,value))*100+'%';
   }
 };
}

