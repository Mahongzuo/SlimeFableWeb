import type {Box} from '../../slime/types';
import type {HeightFieldData} from '../../slime/height-field';
import {createWorld,type CollisionWorld,type WorldDefinition} from '../../slime/world';
import {BASE,SIZE} from './field';

// The general height atlas includes trees, furniture, jumping mushrooms and
// roof colliders. Only opt-in paths from the bake can raise the snow floor.
export const deckFaces=new WeakMap<HeightFieldData,number[]>();
// Atlas mesh batches contain roads, buildings and small objects together.
// Omitted indices are kept only by the main thread for the current window.
export const noSnowFaces=new WeakMap<number[],Set<number>>();
function exposedTerrain(triangles?:number[]){
  if(!triangles)return;
  const omit=noSnowFaces.get(triangles);
  if(!omit?.size)return triangles;
  const out:number[]=[];
  for(let i=0;i<triangles.length;i+=9)
    if(!omit.has(i))for(let k=i;k<i+9;k++)out.push(triangles[k]);
  return out;
}
export const walkMesh=/^(?:creek-stone-bridge|pier-deck-planks|terrace-stairs|park-stairs-stone|drying-yard|cabin-doorstep|treehouse-platform|fishing-pier-deck|walkway-planks)$/;
const groundPart=/(?:^|[-_:])(?:bridge|floor|deck|planks|stair[s]?|step[s]?|paving|road|path|quay|pier|platform|landing)(?:-?\d+)?$/;
const roof=/(?:^|[-_:])roof(?:-top)?(?:$|-)/;
function receives(b:Box){
  if(b.walkable===false||roof.test(b.name))return false;
  if(groundPart.test(b.name)&&!/(?:slide|stall|portal|scenery)/.test(b.name))return true;
  // Imported harbour quays are split into foundation strips down to
  // the seabed. Their upper storeys and props use the same generic name.
  return (b.name.endsWith('岛建筑')||b.name==='亚特兰蒂斯建筑')
    ? b.min[1]<-1 && b.max[1]<=(b.name==='沧阙岛建筑'?10:2.5) && Math.max(b.max[0]-b.min[0],b.max[2]-b.min[2])>2
    : false;
}
// The painted courts sit only 14 cm above the turf. Their own finish shows
// the snow, so even a full-depth drift must stay below the playing surface.
const courtFloor=/^sport-\w+-(Ground|Deck)$/;
type Shelter={box:Box;court:boolean};
const shelters=new WeakMap<CollisionWorld,Shelter[]>();
export function underRoof(w:CollisionWorld,x:number,z:number,y:number){
  for(const {box:b,court} of shelters.get(w)??[]){
    if(court){
      if(b.max[1]<y)continue;
      // Include the adjoining vertices so interpolation cannot lift the
      // snow through a corner between samples on the 25 cm grid.
      const pad=SIZE/BASE;
      if(x>=b.min[0]-pad&&x<=b.max[0]+pad&&z>=b.min[2]-pad&&z<=b.max[2]+pad)return true;
      continue;
    }
    if(b.max[1]<y+.25)continue;
    const dx=x-(b.min[0]+b.max[0])*.5,dz=z-(b.min[2]+b.max[2])*.5;
    const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
    if(Math.abs(c*dx-s*dz)*2<b.max[0]-b.min[0]&&Math.abs(s*dx+c*dz)*2<b.max[2]-b.min[2])return true;
  }
  return false;
}
export function snowGround(w:CollisionWorld){
  if(shelters.has(w))return w;
  return prepareGround(w.definition);
}
export function prepareGround(d:WorldDefinition){
  const triangles=d.heights?.flatMap(h=>deckFaces.get(h)??[])??exposedTerrain(d.triangles);
  const view=createWorld({...d,snow:undefined,heights:undefined,triangles:triangles?.length?triangles:undefined,
    boxes:d.boxes.filter(receives),indexBoxes:true});
  const covers:Shelter[]=[];
  for(const box of d.boxes){
    const court=courtFloor.test(box.name);
    if(court||roof.test(box.name)&&!/(portal|stall)/.test(box.name))covers.push({box,court});
  }
  shelters.set(view,covers);
  return view;
}
