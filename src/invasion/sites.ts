import {mapRegion,type MapRegion} from '../home/people/locations';
import {islandBed,type SeaIsland} from '../home/voyage-islands';
import type {Vec} from '../slime/types';
import {cycle,type Boss} from './book';

export const beach=['sandbar','cape','atoll'] as const;
export const grounds={
 home:[[23,1,224],[10,1,237],[28,1,233]],
 cangque:[[-19,9.62,-2112],[-30.45,9.62,-2106.63],[-6.34,9.62,-2108.03]],
 atlantis:[[1055,9.62,1066],[1043.55,9.62,1071.37],[1067.66,9.62,1069.97]],
 'four-harbors':[[-2612,9.62,5],[-2623.45,9.62,10.37],[-2599.34,9.62,8.97]],
 'crystal-palace':[[892.36,2.02,-289.67],[904.66,4.42,-296.03],[885.05,2.02,-311.99]],
 'cliff-house':[[-772.8,2.02,965.5],[-776.95,2.02,954.01],[-762.59,3.52,949.68]],
} satisfies Partial<Record<MapRegion,Vec[]>>;
export type Shore=keyof typeof grounds;
export const isles=Object.keys(grounds) as Shore[];
export const islandBoss=(id:Shore):Boss=>id==='home'?'mantis':id;
export function coast(p:Vec,waters:()=>SeaIsland[]){
 const region=mapRegion(p);
 if(region!=='sea')return {region};
 const island=waters().find(i=>Math.hypot(p[0]-i.x,p[2]-i.z)<i.r*1.65+16);
 return {region:island?beach[island.kind]:region,island};
}
export function offshore(i:SeaIsland,index:number):Vec{
 const angle=i.phase+index*2*Math.PI/3+(i.kind===1?.92:0),r=i.r*(i.kind===2?.65:i.kind===1?.68:.38);
 const x=i.x+Math.cos(angle)*r,z=i.z+Math.sin(angle)*r;
 return [x,islandBed(i,x,z),z];
}
export function atlasSpot(atlas:any,day:string):Vec|undefined{
 const r=atlas.region;
 const occupied=['residents','goods','workshops'].flatMap(k=>(atlas.local?.[k]?.entries??[]).map((e:any)=>({x:e.x,z:e.z,r:12})));
 for(let i=0;i<3;i++){
   const index=(cycle(day)+i)%3,ref=r.points[index+1],angle=(index+.23)*2.0944;
   const [x,z]=r.id.endsWith('/jinan')?[[1830,315],[1710,350],[1910,484]][index]:[ref.x+Math.cos(angle)*104,ref.z+Math.sin(angle)*104];
   const site={p:{x,z,kind:'main',approach:Math.PI/2},valid:false,land:[0,0,0] as Vec};
   atlas.terrain.place(site,occupied);
   if(site.valid)return site.land;
 }
}
