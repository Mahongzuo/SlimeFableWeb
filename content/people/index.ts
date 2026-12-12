/// <reference types="vite/client" />
import {people,books,bookByPerson} from './catalog.generated';
import type {PersonStory} from './types';
export type {Person,PersonIsland,PersonLook,PersonStory} from './types';
export {people};
export const personById=new Map(people.map(p=>[p.id,p]));
let portraitFiles:Record<string,()=>Promise<string>>|undefined;
export async function loadPortrait(id:string,thumbnail=false):Promise<string>{
  const illustrations=import.meta.glob<string>('./atlas/portraits/*.webp',{query:'?url&no-inline',import:'default'});
  const thumbs=import.meta.glob<string>('./atlas/thumbs/*.webp',{query:'?url&no-inline',import:'default'});
  const painted=(thumbnail?thumbs:illustrations)['./atlas/'+(thumbnail?'thumbs':'portraits')+'/'+id+'.webp'];
  if(painted)return painted();
  portraitFiles??=import.meta.glob<string>('./portraits/*.webp',{query:'?url&no-inline',import:'default'});
  const portrait=portraitFiles['./portraits/'+id+'.webp'];
  if(!portrait)throw new Error('Unknown historical portrait: '+id);
  return portrait();
}
export async function loadStory(id:string):Promise<PersonStory>{
  if(!personById.has(id))throw new Error('Unknown historical person: '+id);
  const book=await books[bookByPerson[id]]();
  return book.stories[id];
}
