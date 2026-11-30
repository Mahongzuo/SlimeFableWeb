import {gardenLayouts,villageLayouts,coastLayouts} from '../../world/linqi/scene-designs.js';
import {BUILD_ITEMS} from '../build-catalog';
import {studioItemId} from './model-catalog';
import type {ExpansionSlot} from '../../world/expansion';
import type {ExpandedTile} from '../../life/state';
import {makeStroke,type BrushPoint,type StudioStroke} from './terrain';

export const STUDIO_LAYOUTS=[
  {id:'canal',name:'沿河水巷'}, {id:'court',name:'围池庭院'}, {id:'mill',name:'水轮磨坊'},
  {id:'pasture',name:'林缘牧场'}, {id:'beacon',name:'海岬灯塔'}, {id:'tidepool',name:'礁岸潮池'}
];
interface SceneLayout {objects:[string,number,number,number?,number?][];strokes:[string,BrushPoint[],number][]}
const layouts={...gardenLayouts,...villageLayouts,...coastLayouts} as Record<string,SceneLayout>;
export function studioLayoutItems(id:string) {
  return [...new Set((layouts[id]?.objects??[]).map(([type])=>studioItemId(type)))].map(itemId=>BUILD_ITEMS[itemId]);
}
export function studioLayoutCost(layoutId:string,creative=false) {
  if(creative)return 0;
  return (layouts[layoutId]?.objects??[]).reduce((sum,[type])=>sum+(BUILD_ITEMS[studioItemId(type)]?.price??0),0);
}
export function createStudioLayout(id:string,slot:ExpansionSlot,ground:(x:number,z:number)=>number|null) {
  const layout=layouts[id],cx=(slot.min[0]+slot.max[0])/2,cz=(slot.min[1]+slot.max[1])/2;
  const objects:{type:string;x:number;z:number;scale:number;yaw:number}[]=[],strokes:StudioStroke[]=[];
  if(!layout)return {objects,strokes};
  // Each source scene is 30 × 22.8 m. Keep metre units so entrances, banks and bridge ends still align.
  for(const [type,x,z,scale=1,yaw=0] of layout.objects)objects.push({type,x:cx+x,z:cz+z,scale,yaw});
  const tile:ExpandedTile={id:slot.id,gx:slot.gx,gz:slot.gz,theme:'farmland',blank:true,unlockedAt:0};
  const profiles=layout.strokes.map(([type,p,width])=>({type,p,width}));
  if(id==='beacon'||id==='tidepool'){
    const sea=profiles.find(s=>s.type==='pond'&&s.width>=6);
    if(sea){
      const east=sea.p.every(([x])=>x>0);
      const shore=sea.p.map(([x,z]):BrushPoint=>east?[x-1.8,z]:[x,z-1.8]);
      profiles.push({type:'sea-area',width:1,p:[...shore,...shore.slice().reverse().map(([x,z]):BrushPoint=>east?[14.98,z]:[x,11.38])]});
    }
  }
  for(const {type,p,width} of profiles){
    const stroke=makeStroke(type,p.map(([x,z])=>[x+cx,z+cz]),{width},[tile],ground);
    if(stroke)strokes.push(stroke);
  }
  return {objects,strokes};
}
