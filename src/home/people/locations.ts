import type {Vec} from '../../slime/types';
import {SEA_LEVEL,portalSlots} from '../layout';
import {inland} from '../../world/map';
import cq from '../islands/cangque/placement.json';
import {homeGate} from '../islands/cangque/portal';
import {palace,cliff,localPoint,siteInfo,lanes,type GlassId} from '../islands/glass/sites';
import {voyageMaps as maps,coastMargin,toWorld} from '../islands/outer/maps';
import bakedSlots from './map-slots.json';

export type OuterId='cangque'|'atlantis'|'four-harbors';
export type MapRegion=OuterId|GlassId|'home'|'sea';
export type MarkerKind='unknown'|'known'|'companion'|'animal'|'activity'|'travel'|'landmark';
export interface MapMarker {id:string;label:string;position:Vec;kind:MarkerKind;island?:MapRegion;detail?:string;radius?:number;portrait?:string;searchArea?:{radius:number;destination:Vec};warp?:'main'|'beacon';warpLit?:boolean}
export const islandSlots=bakedSlots as Record<OuterId,Vec[]>;
const districtNames:Record<OuterId,string[]>={
  cangque:['南港候船台','照潮门','海门石道','南城大街','护城河南岸','南门内街','殿前西庭','殿前东庭'],
  atlantis:['南港上层广场','港湾花地','外环堤岸','花园外街','花园内街','市民环道','莲座南桥','水晶莲台'],
  'four-harbors':['东钟港','钟港上阶','港边草地','钟港大道','市集主街','东桥外街','朝圣桥','中央圣庭'],
};
export const islandSlotNames:Record<OuterId,string[]>=Object.fromEntries((Object.keys(districtNames) as OuterId[]).map(island=>{
  const base=districtNames[island],points=islandSlots[island];
  return [island,points.map((at,index)=>{
    if(index<base.length)return base[index];
    const dx=at[0]-points[0][0],dz=at[2]-points[0][2],dist=Math.hypot(dx,dz);
    let nearest=0,best=Infinity;
    for(let i=0;i<base.length;i++){
      const p=points[i],d=(p[0]-at[0])**2+(p[2]-at[2])**2;
      if(d<best){best=d;nearest=i;}
    }
    if(dist<80)return base[nearest]+'旁';
    const dirs=['北','东北','东','东南','南','西南','西','西北'];
    const dir=dirs[(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))%8+8)%8];
    return base[0]+'往'+dir+Math.round(dist)+'步';
  })];
})) as Record<OuterId,string[]>;
export const regionNames:Record<MapRegion,string>={home:'凝露港',cangque:'沧阙岛',atlantis:'亚特兰蒂斯','four-harbors':'四津岛',[palace]:siteInfo[palace].name,[cliff]:siteInfo[cliff].name,sea:'外海'};
export const regions=Object.keys(regionNames) as MapRegion[];
export const centres:Record<MapRegion,[number,number]>={home:[20,82],cangque:[0,cq.z],atlantis:[maps[0].center[0],maps[0].center[1]],'four-harbors':[maps[1].center[0],maps[1].center[1]],[palace]:siteInfo[palace].center as [number,number],[cliff]:siteInfo[cliff].center as [number,number],sea:[-200,-150]};
export function mapRegion([x,,z]:Vec):MapRegion{
  if(x<450&&x>-420&&z>-145&&z<470)return 'home';
  for(const m of maps){
    const dock=toWorld(m,m.arrival[0],m.arrival[1],m.arrival[2]);
    if(Math.hypot(x-dock[0],z-dock[2])<85||coastMargin(m,x,z)<30)return m.id as MapRegion;
  }
  const a=(Math.atan2(z-cq.z,x)/Math.PI/2+1)%1*cq.shore.length;
  if(Math.hypot(x,z-cq.z)<cq.shore[Math.floor(a)]+20)return 'cangque';
  return 'sea';
}
const mark=(id:string,label:string,position:Vec,kind:MarkerKind,island:MapRegion,detail:string,radius=2):MapMarker=>({id,label,position,kind,island,detail,radius});
export const fixedMarkers:MapMarker[]=[
  mark('outer-chart','外海航图',homeGate,'travel','home','可直达五座外岛的码头。'),
  mark('palace-hall','穹顶音乐厅',localPoint(palace,0,7.4,-26),'landmark',palace,'沿双泉中轴登上露台。'),
  mark('cliff-towers','红塔观海厅',localPoint(cliff,62,10.4,-5),'landmark',cliff,'沿右侧长坡登上悬崖。'),
  mark('cliff-baths','七池浴场',localPoint(cliff,0,3.9,19),'landmark',cliff,'由正门入池，沿左侧坡道上滑梯。'),
  ...[palace,cliff].map(id=>mark(id+'-reef','深蓝礁区',localPoint(id,5,1.1,103),'landmark',id,'从栈桥东侧下海，按 C 潜水。')),
  mark('cangque-homeward','返回凝露港',[-5,SEA_LEVEL+10.12,cq.z+477],'travel','cangque','在此返回家园广场。'),
  ...maps.map(m=>mark(m.id+'-homeward','返回凝露港',toWorld(m,m.arrival[0]+(m.id==='atlantis'?3:0),m.arrival[1],m.arrival[2]+(m.id==='atlantis'?0:3)),'travel',m.id as MapRegion,'在此返回家园广场。')),
  ...portalSlots.map(p=>mark('time-gate-'+p.slot,p.slot+' 号时光门',p.position,'travel','home','凝露港广场 · 时光门')),
  mark('park-swing','草地秋千',[-9.5,inland(-9.5,68.8),68.8],'activity','home','风车公园 · 在秋千旁和同行伙伴交换位置。'),
  mark('park-mushrooms','蘑菇跳床',[-17.3,inland(-17.3,39),39],'activity','home','风车公园 · 踏上蘑菇伞面弹跳。'),
  mark('harbor-dock','柳岸出海码头',[-9.15,.3,6.15],'travel','home','在这里登上史莱姆号。'),
  mark('atlantis-lotus','水晶莲台',islandSlots.atlantis[7],'landmark','atlantis','沿南桥和台阶登台。'),
  mark('four-court','中央圣庭',islandSlots['four-harbors'][7],'landmark','four-harbors','从东钟港沿主街过桥。'),
  mark('four-gallery','穹厅观景廊',[centres['four-harbors'][0],SEA_LEVEL+46.8,27],'landmark','four-harbors','经大厅东侧六折楼梯登上观景廊。'),
  mark('cangque-court','沧阙殿前庭',islandSlots.cangque[6],'landmark','cangque','从南港经照潮门和南桥前往。'),
];
// The upper gallery and ground floor overlap in XZ. Preserve the landings separately.
export const galleryRoute:Vec[]=(()=>{
  const cx=centres['four-harbors'][0],y=18+SEA_LEVEL;
  const out:Vec[]=[[cx+14,y,22.7]];
  for(let i=0;i<6;i++){
    const end=(i+1)*4.8+y,z=i%2?23.5:3.5;
    out.push([cx+(i%2?18.2:14),end,z]);
    if(i<5)out.push([cx+(i%2?14:18.2),end,z]);
  }
  return [...out,[cx+18.2,y+28.8,27],[cx,y+28.8,27]] as Vec[];
})();
export const seaLanes:Record<Exclude<MapRegion,'sea'>,Vec[]>={
  [palace]:lanes[palace].map(([x,z])=>[x,SEA_LEVEL,z]),
  [cliff]:lanes[cliff].map(([x,z])=>[x,SEA_LEVEL,z]),
  home:[[0,SEA_LEVEL,-165],[-9.15,SEA_LEVEL,-116]],
  cangque:[[0,SEA_LEVEL,-165],[0,SEA_LEVEL,-550],[0,SEA_LEVEL,cq.z+1370],[6,SEA_LEVEL,cq.z+945],[61,SEA_LEVEL,cq.z+640],[60,SEA_LEVEL,cq.z+474],[55,SEA_LEVEL,cq.z+421],[76,SEA_LEVEL,cq.z+417]],
  atlantis:[[0,SEA_LEVEL,-165],[335,SEA_LEVEL,-210],[397,SEA_LEVEL,75],[397,SEA_LEVEL,387],...[[0,820],[22,660],[26,626],maps[0].berth].map(([x,z])=>toWorld(maps[0],x,0,z))],
  'four-harbors':[[0,SEA_LEVEL,-165],[-370,SEA_LEVEL,-190],[-825,SEA_LEVEL,-120],...[[1680,0],[770,0],[530,0],maps[1].berth].map(([x,z])=>toWorld(maps[1],x,0,z))],
};
export function transferMarker(from:MapRegion,to:MapRegion){
  if(from===to)return;
  return fixedMarkers.find(m=>m.id===(from==='home'?'outer-chart':from+'-homeward'));
}

