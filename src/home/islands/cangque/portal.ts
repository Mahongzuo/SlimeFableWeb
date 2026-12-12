import * as T from 'three';
import {trackCanvasText} from '../../../i18n/canvas-text';
import type {Interactable} from '../../../zones/types';
import type {Vec} from '../../../slime/types';
import {SEA_LEVEL,homeGate,outerChartYaw} from '../../layout';
import {buildOuterChart} from '../../outer-chart-art';
import {voyageMaps as maps,toWorld,type VoyageMap as SiteMap} from '../outer/maps';
import placement from './placement.json';

export {homeGate} from '../../layout';
const quay=SEA_LEVEL+10.12;
const islandGate:Vec=[-5,quay,placement.z+477];
export const gateArrivals={home:[6.7,0,12.4] as Vec,island:[-1,quay,placement.z+476] as Vec};

// The island return portals share their frame and ripple geometry.
import {L,tx} from '../../../i18n/locale';
export interface IslandGateHooks {
  post?:()=>undefined|(()=>void);
  stars?:(direct:boolean)=>void;
  trackDock?: () => void;
  hasBoatOut?: () => boolean;
}

export function islandGates(
  scene:T.Scene,
  go:(toIsland:boolean,map?:SiteMap)=>void,
  available:()=>boolean,
  menu:(active:boolean)=>void=()=>{},
  fly?:()=>void,
  hooks?:IslandGateHooks,
){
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
    const g=canvas.getContext('2d')!;
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    trackCanvasText(texture, label, shown => {
      g.clearRect(0,0,384,88);g.fillStyle='#283832';g.fillRect(0,0,384,88);g.strokeStyle='#c6a971';g.lineWidth=4;g.strokeRect(4,4,376,80);
      g.textAlign='center';g.textBaseline='middle';g.font='bold 56px "Microsoft YaHei",sans-serif';g.fillStyle='#ffe9aa';g.fillText(shown,192,45);
    });
    const mat=new T.SpriteMaterial({map:texture,depthWrite:false});owned.push(mat,texture);
    const sign=new T.Sprite(mat);sign.position.y=2.61;sign.scale.set(1.87,.43,1);group.add(sign);
    group.traverse(o=>o.layers.set(1));scene.add(group);return group;
  }
  const chart=buildOuterChart();
  chart.group.name='外海航图·海路传送门';
  chart.group.position.fromArray(homeGate);
  chart.group.rotation.y=outerChartYaw;
  chart.group.traverse(o=>o.layers.set(1));
  scene.add(chart.group);
  const island=make(islandGate,'凝露港',Math.PI/2);
  const homewardPrompt=()=>available()?{
    title:'返回凝露港',
    sub:hooks?.hasBoatOut?.()?'按 F 或点按 · 回家并收回海舟结算':'按 F 或点按 · 返回家园广场',
  }:null;
  const spots:Interactable[]=[{
    id:'cangque-homeward',position:islandGate,radius:2.45,
    prompt:homewardPrompt,
    act:()=>{if(available())go(false);},
  }];
  const panel=document.createElement('dialog');
  panel.className='outer-chart-dialog';
  panel.setAttribute('aria-label','外海航图');
  const head=document.createElement('header');
  const title=document.createElement('h2');title.textContent='外海航图 · 出行选择';
  const subtitle=document.createElement('p');subtitle.textContent='可经航门直达五座外岛，或驾驶飞机、乘海舟自行探索群岛。';
  head.append(title,subtitle);panel.append(head);

  function section(heading:string){
    const box=document.createElement('section');box.className='oc-group';
    const h=document.createElement('h3');h.textContent=heading;box.append(h);panel.append(box);
    return box;
  }
  function button(parent:HTMLElement,label:string,hint:string,act:()=>void,primary=false){
    const b=document.createElement('button');b.type='button';
    b.setAttribute('aria-label',label);
    if(primary)b.className='oc-primary';
    const titleSpan=document.createElement('span');titleSpan.textContent=label;b.append(titleSpan);
    if(hint){
      const small=document.createElement('small');small.textContent=hint;b.append(small);
    }
    b.onclick=act;parent.append(b);
    return b;
  }

  const portalGroup=section('✨ 航门直达（立即抵达码头）');
  button(portalGroup,'沧阙岛 · 南港','古建山城 · 照潮门与潮仪台',()=>{panel.close();go(true);},true);
  const portHints:Record<string,string>={
    'crystal-palace':'双泉花园 · 玻璃穹顶音乐厅',
    'cliff-house':'悬崖红塔 · 七池与滑梯',
    atlantis:'海上花城 · 水晶莲座与环池',
    'four-harbors':'四水拱桥 · 穹厅观景廊',
  };
  for(const m of maps)button(portalGroup,m.name+' · '+m.port,portHints[m.id]??'自由步行探索与施法',()=>{panel.close();go(true,m);});

  const hiddenPort=button(portalGroup,'◌ · · ·','',()=>{panel.close();hooks?.post?.()?.();});
  hiddenPort.hidden=true;
  if(fly){
    const flyGroup=section('✈️ 潮燕号水上飞机（自由飞览六岛）');
    button(flyGroup,'驾驶潮燕号 · 水上飞机','空格起飞 · 选目的港按 L 自动降落 · F/Enter 上岸',()=>{panel.close();fly();});
  }

  if(hooks?.stars){
    const space=section('✦ 凝露星旅 · 星芽号');
    button(space,'前往摘星发射台','直达茶坡旁的观星平台，登舱后确认升空',()=>{panel.close();hooks.stars?.(true)});
    button(space,'导航到发射台','跟随地面光点步行前往',()=>{panel.close();hooks.stars?.(false)});
  }
  const boatGroup=section('⛵ 史莱姆号海舟（柳岸钓台出海）');
  button(
    boatGroup,
    '指引前往柳岸码头（史莱姆号）',
    '在码头按 F 登船启航 · 支持海战夺宝、船钓与深潜',
    ()=>{panel.close();hooks?.trackDock?.();},
  );

  const foot=document.createElement('footer');
  button(foot,'收起航图','',()=>panel.close());
  panel.append(foot);
  panel.onclose=()=>menu(false);document.body.append(panel);
  spots.push({id:'outer-chart',position:homeGate,radius:2.45,prompt:()=>available()?{title:'查看外海航图',sub:'按 F 或点按 · 星球旅行 / 五岛 / 飞机 / 海舟'}:null,
    act:()=>{if(!available()||panel.open)return;hiddenPort.hidden=!hooks?.post?.();hiddenPort.style.display=hiddenPort.hidden?'none':'';
     hiddenPort.textContent=tx(L('◌ 无名航点 · 敲响归航钟','◌ Uncharted · Ring the homecoming bell'));hiddenPort.setAttribute('aria-label',hiddenPort.textContent);
     menu(true);panel.showModal();}});
  const returns=maps.map(m=>{
    const [x,y,z]=m.arrival,position=toWorld(m,x+(m.id==='atlantis'?3:0),y,z+(m.id==='atlantis'?0:3));
    spots.push({id:m.id+'-homeward',position,radius:2.8,prompt:homewardPrompt,act:()=>{if(available())go(false);}});
    return make(position,'凝露港',m.yaw);
  });
  return {spots,dispose(){if(panel.open)panel.close();panel.remove();chart.dispose();returns.forEach(m=>m.removeFromParent());island.removeFromParent();for(const r of [frame,ring,disc,stone,bronze,veil,...owned])r.dispose();}};
}
