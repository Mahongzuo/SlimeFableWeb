import type {LifeData} from '../life/state';

// The first guided crop waits for the player to water it.
export const teachingSowing=new WeakMap<LifeData,()=>boolean>();
export const signals=new WeakMap<LifeData,(event:string,detail?:string)=>void>();
export function report(life:LifeData,event:string,detail?:string){signals.get(life)?.(event,detail)}
