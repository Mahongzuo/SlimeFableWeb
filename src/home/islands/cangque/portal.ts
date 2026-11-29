import * as T from 'three';
import type {Interactable} from '../../../zones/types';
import type {Vec} from '../../../slime/types';
import {SEA_LEVEL} from '../../layout';
import {maps,toWorld,type SiteMap} from '../outer/maps';
import placement from './placement.json';

export const homeGate:Vec=[5.7,0,9.5];
const quay=SEA_LEVEL+10.12;
const islandGate:Vec=[-5,quay,placement.z+477];
export const gateArrivals={home:[6.7,0,12.4] as Vec,island:[-1,quay,placement.z+476] as Vec};

// Both portals share their frame and ripple geometry. The inscription stays readable from either bank.
export function islandGates(scene:T.Scene,go:(toIsland:boolean,map?:SiteMap)=>void,available:()=>boolean,menu:(active:boolean)=>void=()=>{}){
  const frame=new T.BoxGeometry(1,1,1),ring=new T.TorusGeometry(1,.095,8,40);
  const stone=new T.MeshStandardMaterial({color:0x544a43,roughness:.83});
  const bronze=new T.MeshStandardMaterial({color:0xc09757,metalness:.56,roughness:.39});
  const veil=new T.MeshBasicMaterial({color:0x69d8cb,transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide});
  const disc=new T.CircleGeometry(.91,40);
  const owned:(T.Material|T.Texture)[]=[];
  function make(position:Vec,label:string,yaw:number){
    const group=new T.Group();group.name=label+'·海路传送门';group.position.fromArray(position);group.rotation.y=yaw;
    const beam=(x:number,y:number,w:number,h:number,d:number,m:T.Material)=>{
      const part=new T.Mesh(frame,m);part.position.set(x,y,0);part.scale.set(w,h,d);part.castShadow=true;part.receiveShadow=true;group.add(part);
    };
    for(const x of [-1.11,1.11]){beam(x,.14,.46,.28,.55,stone);beam(x,1.18,.23,1.8,.3,bronze);}
    beam(0,2.24,2.78,.32,.42,stone);
    const rim=new T.Mesh(ring,bronze),water=new T.Mesh(disc,veil);rim.position.y=water.position.y=1.08;group.add(rim,water);
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=88;
    const g=canvas.getContext('2d')!;g.fillStyle='#283832';g.fillRect(0,0,384,88);g.strokeStyle='#c6a971';g.lineWidth=4;g.strokeRect(4,4,376,80);
    g.textAlign='center';g.textBaseline='middle';g.font='bold 56px "Microsoft YaHei",sans-serif';g.fillStyle='#ffe9aa';g.fillText(label,192,45);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const mat=new T.SpriteMaterial({map:texture,depthWrite:false});owned.push(mat,texture);
    const sign=new T.Sprite(mat);sign.position.y=2.61;sign.scale.set(1.87,.43,1);group.add(sign);
    group.traverse(o=>o.layers.set(1));scene.add(group);return group;
  }
  const chartModel=make(homeGate,'外海航图',.35);
  const island=make(islandGate,'凝露港',Math.PI/2);
  const spots:Interactable[]=[{
    id:'cangque-homeward',position:islandGate,radius:2.45,
    prompt:()=>available()?{title:'返回凝露港',sub:'按 F 或点按 · 返回家园广场'}:null,
    act:()=>{if(available())go(false);},
  }];
  const panel=document.createElement('dialog');panel.setAttribute('aria-label','外海航图');
  panel.style.cssText='color:#f0ead2;background:#213b3a;border:2px solid #c6a971;border-radius:10px;padding:1.25rem;max-width:90vw';
  const title=document.createElement('h2');title.textContent='外海航图';panel.append(title);
  function button(label:string,act:()=>void){
   const b=document.createElement('button');b.textContent=label;b.style.cssText='display:block;width:100%;margin:.6rem 0;padding:.65rem 1rem;font:inherit;cursor:pointer';
   b.onclick=act;panel.append(b);
  }
  button('沧阙岛 · 南港',()=>{panel.close();go(true);});
  for(const m of maps)button(m.name+' · '+m.port,()=>{panel.close();go(true,m);});
  button('收起航图',()=>panel.close());panel.onclose=()=>menu(false);document.body.append(panel);
  spots.push({id:'outer-chart',position:homeGate,radius:2.45,prompt:()=>available()?{title:'查看外海航图',sub:'按 F 或点按 · 选择目的港'}:null,
    act:()=>{if(!available()||panel.open)return;menu(true);panel.showModal();}});
  const returns=maps.map(m=>{
    const [x,y,z]=m.arrival,position=toWorld(m,x+(m.id==='atlantis'?3:0),y,z+(m.id==='atlantis'?0:3));
    spots.push({id:m.id+'-homeward',position,radius:2.8,prompt:()=>available()?{title:'返回凝露港',sub:'按 F 或点按 · 返回家园广场'}:null,act:()=>{if(available())go(false);}});
    return make(position,'凝露港',m.yaw);
  });
  return {spots,dispose(){if(panel.open)panel.close();panel.remove();chartModel.removeFromParent();returns.forEach(m=>m.removeFromParent());island.removeFromParent();for(const r of [frame,ring,disc,stone,bronze,veil,...owned])r.dispose();}};
}
