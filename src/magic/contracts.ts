/** Optional full-screen spell pass. Idle scenes use their usual render targets. */
export interface MagicScreenHook {
  readonly active: boolean;
  stageInput(width: number, height: number): any;
  copyScene(color: any, depth: any, width: number, height: number): any;
  resolve(color: any, depth: any, camera: any, width: number, height: number, screen?: boolean): any;
}
const screens = new WeakMap<object, MagicScreenHook>();
export function bindMagicScreen(renderer: object, hook: MagicScreenHook) {
  screens.set(renderer, hook);
  return () => { if (screens.get(renderer) === hook) screens.delete(renderer); };
}
export function activeMagicScreen(renderer: object) {
  const pass = screens.get(renderer);
  return pass?.active ? pass : undefined;
}

import type {BufferGeometry,Matrix4} from 'three';
export interface IslandMagicPlant {
  kind?:'tree'|'rock'|'wood';
  id:string;
  x:number;
  y:number;
  z:number;
  height:number;
  radius:number;
}

export interface IslandMagicSite {
  plantImpulse?(kind:string,x:number,y:number,z:number,radius:number):void;
  breeze?(x:number,z:number):void;
  bed(x:number,z:number):number|undefined;
  plantsNear(x:number,z:number,radius:number):IslandMagicPlant[];
  paintPlant(id:string,burn:number,frost:number,broken?:boolean):void;
  solid?(id:string):{geom:BufferGeometry;m:Matrix4}|undefined;
  soilCover?(x:number,z:number):number|undefined;
  waterLevel?(x:number,z:number):number|undefined;
}
