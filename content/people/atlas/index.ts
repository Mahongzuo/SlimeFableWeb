import profiles from './profiles.json';
import { baseLook, type Person, type PersonLook } from '../types';

export interface AtlasProfile {
  id:string; en:string; zh:string; region:string; old:boolean; field:string[]; greeting:string[];
  source:string; reference?:string; look:Partial<PersonLook>; role?:string;portraitBasis?:string;
}
export type AtlasTopic={title:string[];text:string[];source?:string};
export const atlasProfiles = profiles as AtlasProfile[];
export const atlasById = new Map(atlasProfiles.map(p=>[p.id,p]));
export type ActorAppearance=Pick<Person,'id'|'look'>;
export function atlasActor(p:AtlasProfile, original?:ActorAppearance):ActorAppearance {
  return {id:p.id,look:{...baseLook,...original?.look,...p.look}};
}
export async function loadAtlasTopics(p:AtlasProfile):Promise<AtlasTopic[]>{
  const regions=import.meta.glob<Record<string,AtlasTopic[]>>('./stories/*.json',{import:'default'});
  const stories=await regions['./stories/'+p.region+'.json']();
  return stories[p.id];
}
export type FaceSurface={xyz:number[];color:number[]};
export function facialSurface(id:string){
  // The old standalone model exporter runs esbuild without Vite's asset plugin.
  try {
    const faceFiles=import.meta.glob<FaceSurface>('./faces/*.json',{import:'default'});
    return faceFiles['./faces/'+id+'.json']?.();
  }catch{return undefined;}
}
