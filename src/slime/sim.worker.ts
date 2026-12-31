import {applyDelta,type SnowDelta} from '../world/snow/field';
import {SlimeSolver} from './solver';
import {SurfaceBuilder} from './surface';
import {Box,FrameInput,MeshFrame,Vec} from './types';
import {flatWorld,createWorld,MagicFloor,FluidVolume,GroundSurface,WorldDefinition} from './world';
let solver=new SlimeSolver();
let baseBoxCount=0;
let baseSurfaceCount=0;
const surface=new SurfaceBuilder();
let accumulator=0,lastGeneration=-1;
type WorkerMsg=
  | {terrainWindow:WorldDefinition}
  | {input:FrameInput;world?:WorldDefinition;recycle?:Pick<MeshFrame,'positions'|'normals'|'slots'>}
  | {snowDelta:SnowDelta}
  | {magicFloor:MagicFloor}
  | {boxUpdate:{index:number;min:Vec;max:Vec}}
  | {dynamicBoxes:Box[]}
  | {dynamicSurfaces:{surfaces:GroundSurface[];fluids?:FluidVolume[];bounds?:{min:Vec;max:Vec}}};
self.onmessage=(event:MessageEvent<WorkerMsg>)=>{
 try{
  if('snowDelta' in event.data){const d=solver.world.definition;d.snow=applyDelta(d.snow,event.data.snowDelta);return;}
  if('magicFloor' in event.data){solver.world.definition.magicFloor=event.data.magicFloor;return;}
  if('boxUpdate' in event.data){
   const {index,min,max}=event.data.boxUpdate;
   const box=solver.world.boxes[index];
   if(box){box.min=min;box.max=max;solver.world.refreshBoxes();}
   return;
  }
  if('dynamicBoxes' in event.data){
   solver.world.boxes.length=baseBoxCount;
   for(const b of event.data.dynamicBoxes)solver.world.boxes.push(b);
   solver.world.refreshBoxes();
   return;
  }
  if('terrainWindow' in event.data){
   const w=createWorld(event.data.terrainWindow);
   // Keep the particle state while the nearby geometry streams in.
   if(solver.world===flatWorld)solver=new SlimeSolver([0,0,0],w);
   else Object.assign(solver.world,w);
   baseBoxCount=w.boxes.length;baseSurfaceCount=w.definition.surfaces.length;return;
  }
  if('dynamicSurfaces' in event.data){
   const {surfaces,bounds,fluids}=event.data.dynamicSurfaces;
   if(fluids)solver.world.definition.fluids=fluids;
   solver.world.definition.surfaces.length=baseSurfaceCount;
   for(const s of surfaces)solver.world.definition.surfaces.push(s);
   if(bounds)solver.world.definition.bounds=bounds;
   return;
  }
  const {input,recycle,world}=event.data;
  if(world){
   const w=createWorld(world);
   baseBoxCount=w.boxes.length;
   baseSurfaceCount=w.definition.surfaces.length;
   solver=new SlimeSolver(input.anchor,w);
   lastGeneration=-1;
  }
  if(input.generation!==lastGeneration){solver.reset(input.anchor);accumulator=0;lastGeneration=input.generation}
  if(input.deckAttached)solver.carryBodyTo(input.anchor);
  for(const c of input.commands){
   if(c.type==='launch'&&c.target)solver.launch(c.target,input.forward,c.cannon);
  }
  const start=performance.now();
  accumulator=Math.min(accumulator+input.dt,4/60);
  let steps=0;
  while(accumulator>=1/60&&steps<4){solver.step(1/60,input);accumulator-=1/60;steps++}
  // A paused skin change may request a rebuild with no simulation step.
  if(!steps)solver.dewFrame=input.dew?input:undefined;
  const simMs=performance.now()-start;
  const frame=surface.build(solver,input.quality,recycle,0,!!input.submerged);
  // The event stream and geometry are delivered together, including when the last shot just disappeared.
  frame.impacts=solver.takeImpacts();
  frame.simMs=simMs;
  frame.generation=input.generation;
  (self as any).postMessage(frame,[frame.positions.buffer,frame.normals.buffer,frame.slots.buffer]);
 }catch(e){(self as any).postMessage({error:String(e)})}
};
