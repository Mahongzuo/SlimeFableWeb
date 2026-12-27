import {gardenLayouts} from '../world/linqi/scene-designs.js';
import {createRoadCoverage} from '../world/linqi/road-coverage.js';
import {BUILD_ITEMS, propCollisionParts} from './build-catalog';
import {spawnPackModel} from './model-pack';
import {inland,LAKE} from '../world/map';
import {riverLevel} from './waterway';
import {valleyWater} from '../zones/lake-water';
import type {PlacedProp} from '../life/state';
import type {Box} from '../slime/types';

type Spot=[id:string,x:number,z:number,width:number,yaw?:number];
const scale=1.22;
const aliases:Record<string,string>={'water-stilt':'waterside-stilt-house',willow:'nature-willow',reeds:'waterside-reeds',
  'water-lily':'waterside-lily','shore-stones':'waterside-shore-stones',rock:'tidal-rocks',mallard:'fauna-mallard'};
const lanes=gardenLayouts.canal.strokes.filter(([id])=>id==='stonepath'||id==='dirtpath').map(([type,points,w])=>({
  type,p:points.map(([x,z])=>[-6+x*scale,-5+z*scale]),w:w*scale,
}));
export const gardenRoads=createRoadCoverage([...lanes,
  {type:'stonepath',p:[[-17,0],[-18,8],[-14,16],[-7,21],[1,19],[10,17]],w:1.8},
  {type:'stonepath',p:[[2,17],[6,21],[8,24],[8.2,28.5],[10.4,33.5],[12.4,37.5]],w:2.1},
  {type:'dirtpath',p:[[-27,5],[-19,3],[-15,-3]],w:1.9},
  {type:'dirtpath',p:[[17,13],[21,6],[20,-6],[15,-15],[13,-23]],w:1.65}
]);

const canal:Spot[]=[];
for(const [name,lx,lz,ratio,yaw] of gardenLayouts.canal.objects){
  const id=aliases[name]??name;
  if(name==='lantern'||name==='mallard')continue;
  const def=BUILD_ITEMS[id];
  const width=name==='build-covered-bridge'?10.8:(def?.width??1.5)*ratio*1.35;
  canal.push([id,-6+lx*scale,-5+lz*scale,width,yaw]);
}
const scenery:Record<string,Spot[]>={
  harbor:[...canal,['build-teahall',19,-9,6.1,-.9],['build-huizhou',24,-2,5,-1.2],
    ['pack-pavilion',13,-23,4],['pack-ginkgo',11,-21,3.8],['build-red-pagoda',-21,-21,5.1,.3],
    ['nature-bamboo',-19,-18,3.4],['nature-willow',-11,12,4.6],['waterside-reeds',-9,14,1.5],
    ['nature-wisteria',-32.8,13.3,3.3],['nature-bamboo',25,8,3.6]],
  park:[['pack-windmill',20,64,5.5,Math.PI],['pack-pavilion',-18.5,65.0,4.5,.45],['nature-wisteria',-22.5,63.5,3],['build-moon-gate',2,77,3.9],
    ['nature-bamboo',5,77,2.9],['pack-ginkgo',-8,74,3.7]],
  lake:[['waterside-stilt-house',-19,102,5.9,.8],['build-teahall',-22,98,5.5,-.4],
    ['pack-pavilion',20,123,4.3,-.6],['nature-willow',18,121,4.2],['nature-willow',-16,102,4.8],
    ['waterside-reeds',-15,104,2],['waterside-lily',-11,104,1.8],['nature-wisteria',20,130,3.2],
    ['nature-willow',-12,99,4.5,.4],['nature-willow',14,98,4.8,-.2],['nature-willow',20,101,3.7,.8],
    ['waterside-reeds',15.7,101.8,2.2],['waterside-shore-stones',17.8,101.9,2.8],
    ['waterside-lily',12.8,101.3,1.7],['waterside-reeds',-3.8,98.5,2.2],['waterside-shore-stones',-5.6,99,2.4]],
  farm:[['pack-greenhouse',-46,26.8,4.1,.2],['pasture-shelter',-55,26.6,4.2],['nature-bamboo',-51,28.1,3.1],
    ['build-huizhou',-72,18,5.5,.15],['pack-ginkgo',-76,20,4],['watermill',-100,-4,5.7,1.35],
    ['build-thatch',-91,-23,4],['nature-willow',-86,-19,3.3]],
  forest:[['pasture-shelter',-54,75,4.6,.4],['nature-fern',-53,78,2.4],['nature-bamboo',-49,70,3.6],
    ['nature-bamboo',-48,74,4],['nature-bamboo',-52,72,3.3],['build-moon-gate',-92,102,3.5,1.2],
    ['pack-ginkgo',-94,99,4],['nature-wisteria',-89,104,3.4],['waterside-shore-stones',-98,108,3.9]],
};
/** Native tree/bamboo trunk centers per zone so meadow grass & wildflowers never poke through bark. */
const QUAY_TREES: [number, number, number][] = [
  [-0.4, 25.5, 1.05], [0.7, 30.3, 0.95], [2.2, 11.3, 1.05],
  [24.8, 12.2, 1.1], [25.4, 17.2, 1.15], [25.4, 23.3, 1.15], [24.7, 28.8, 1.05],
];

function trunkRadius(asset:string,width:number){
  return /bamboo/.test(asset) ? Math.max(1.0,width*.36) : Math.max(.85,width*.24);
}

export function getNativeTreeSpots(zoneId: string): [number, number, number][] {
  const out: [number, number, number][] = zoneId === 'harbor' ? [...QUAY_TREES] : [];
  const spots = scenery[zoneId] ?? [];
  for (const [asset, x, z, width] of spots) {
    if (/willow|ginkgo|bamboo|wisteria|palm/.test(asset)) {
      out.push([x,z,trunkRadius(asset,width)]);
    }
  }
  return out;
}

function placedGarden(zone:string,asset:string,x:number,z:number,width:number,yaw:number):PlacedProp|undefined{
  const def=BUILD_ITEMS[asset];
  if(!def?.solid)return;
  const bridge=asset==='build-covered-bridge';
  const aquatic=/lily|reeds|mallard/.test(asset);
  const ground=inland(x,z),y=bridge?-.1:aquatic?Math.max(ground,zone==='lake'?LAKE.level:riverLevel):ground;
  return {id:`native-${zone}-${asset}-${x}-${z}`,itemId:asset,x,y,z,yaw,scale:width/Math.max(def.width,def.depth)};
}
/** Native houses and solid trunks. `occupied` matches a player build that already replaced the spot. */
export function gardenSolidProps(occupied:{x:number;z:number}[]=[]):PlacedProp[]{
  const props:PlacedProp[]=[];
  for(const [id,spots] of Object.entries(scenery)){
    for(const [asset,x,z,width,yaw=0] of spots){
      if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<width*.58+1))continue;
      const prop=placedGarden(id,asset,x,z,width,yaw);
      if(prop)props.push(prop);
    }
  }
  return props;
}
/** Visual crowns. Bamboo is narrower than a willow of the same span. */
export function gardenPlantPads():{x:number;z:number;r:number}[]{
  const pads:{x:number;z:number;r:number}[]=[];
  for(const spots of Object.values(scenery)){
    for(const [asset,x,z,width] of spots){
      if(!/willow|ginkgo|bamboo|wisteria|palm/.test(asset))continue;
      pads.push({x,z,r:width*(/bamboo/.test(asset)?.34:.42)});
    }
  }
  return pads;
}

export function buildGardenRegions(ctx:any,roots:any[],occupied:{x:number;z:number}[]){
  const T=ctx.THREE,boxes:Box[]=[], footprints:PlacedProp[]=[];
  for(const [id,spots] of Object.entries(scenery)){
    const root=roots.find(r=>r.name==='zone-'+id);
    for(const [asset,x,z,width,yaw=0] of spots){
      if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<width*.58+1))continue;
      const bridge=asset==='build-covered-bridge';
      const aquatic=/lily|reeds|mallard/.test(asset);
      const ground=inland(x,z),y=bridge?-.1:aquatic?Math.max(ground,id==='lake'?LAKE.level:riverLevel):ground;
      // The terrace wheel is driven by its sluice, never by the looping Turn clip.
      const hydraulic=id==='farm'&&asset==='watermill';
      const model=spawnPackModel(T,asset,width,{outline:false,castShadow:width>1.6,clip:hydraulic?false:undefined});
      model.group.position.set(x,y,z);model.group.rotation.y=yaw;model.group.name='garden-'+asset;root.add(model.group);
      const prop=placedGarden(id,asset,x,z,width,yaw);
      if(prop){footprints.push(prop);boxes.push(...propCollisionParts(prop));}
      // Only reserve rendered trees, including walk-through bamboo and wisteria.
      if(BUILD_ITEMS[asset]?.tags.includes('tree'))model.group.userData.trunkRadius=trunkRadius(asset,width);
    }
  }
  const river=valleyWater(ctx,new T.PlaneGeometry(19,54),-7.5,riverLevel,-4,.08,.93);ctx.scene.add(river);
  // Open 360-degree ocean horizon: distant 2D mountain rings are replaced by the infinite FFT ocean & physical atmosphere.
  return {boxes,footprints};
}
