import type {Vec} from '../../../slime/types';
import {SEA_LEVEL} from '../../layout';

export const glassIds=['crystal-palace','cliff-house'] as const;
export type GlassId=typeof glassIds[number];
export const isGlass=(id:string):id is GlassId=>glassIds.some(k=>k===id);
export const palace=glassIds[0],cliff=glassIds[1];
export const deck=2.4,quay=1.1;
export const pools=[
  [-44,9,16,14],[-23,9,18,14],[0,9,20,14],
  [-47,-12,10,18],[-31,-12,16,18],[-12,-12,16,18],[6,-12,12,18],
] as const;
export const siteInfo={
  [palace]:{name:'水晶宫岛',port:'花园港',center:[846,-328]},
  [cliff]:{name:'悬崖城堡岛',port:'海浴港',center:[-710,950]},
};
export function localPoint(id:GlassId,x:number,y:number,z:number):Vec{
  const [cx,cz]=siteInfo[id].center;
  return [cx+x,SEA_LEVEL+y,cz+z];
}
export function radius(id:GlassId,a:number){
  const l=id===palace?119:109;
  const r=Math.pow(Math.pow(Math.cos(a)/l,4)+Math.pow(Math.sin(a)/76,4),-.25);
  // The glass bathhouse stands on a sea wall. Extend the headland only under the red towers.
  if(id===cliff&&Math.sin(a)>.12){
    const front=36+18*Math.min(1,Math.max(0,(Math.cos(a)-.18)/.42));
    return Math.min(r,front/Math.sin(a))+.8*Math.cos(23*a)+.65*Math.sin(33*a);
  }
  return r+2*Math.sin(a*7)+1.8*Math.sin(a*11)+1.2*Math.cos(a*17);
}
export const glassMaps=glassIds.map(id=>({
  ...siteInfo[id],id,yaw:0,arrival:[0,quay,96],berth:[-13,100],
  shore:Array.from({length:256},(_,i)=>radius(id,i*Math.PI/128)),
}));
export const lanes:Record<GlassId,number[][]>={
  [palace]:[[0,-165],[350,-210],[687,-168],[833,-158],[833,-228]],
  [cliff]:[[0,-165],[-370,-190],[-488,530],[-482,985],[-540,1120],[-723,1120],[-723,1050]],
};
