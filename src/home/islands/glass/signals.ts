import * as T from 'three';

// Shared by the game and its streamed island. Reloading a chunk keeps the current cues.
export class Cues {
  step=0;
  readonly lantern={value:new T.Vector3(0,-100,0)};
  readonly jets={value:new T.Vector3(1,1,1)};
  readonly music={value:0};
  hit=0;
  show=0;
}
const cache=new WeakMap<object,Cues>();
export function cues(ctx:object){
  if(!cache.has(ctx))cache.set(ctx,new Cues());
  return cache.get(ctx)!;
}
