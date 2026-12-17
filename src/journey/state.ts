/** Only player decisions and permanent milestones. No copied inventory or wallet. */
export const projects = ['porch','market','park','music','sky','fair'] as const;
export type Project = typeof projects[number];
export type Choice = {value:string; at:number};
export interface JourneyState {
  steps:number;
  levels:Partial<Record<Project,number>>;
  marks:string[];
  choices:Record<string,Choice>;
}
const safe = (s:unknown):s is string => typeof s==='string' && /^[a-zA-Z0-9_./:-]{1,128}$/.test(s) && !['constructor','__proto__','prototype'].includes(s);
const cap=(n:unknown,max:number)=>typeof n==='number'&&Number.isSafeInteger(n)?Math.min(max,Math.max(n,0)):0;
export function readJourney(raw?:Partial<JourneyState>):JourneyState{
  const j:JourneyState={steps:cap(raw?.steps,5),levels:{},marks:[],choices:{}};
  for(const id of projects)if(raw?.levels?.[id])j.levels[id]=cap(raw.levels[id],3);
  if(Array.isArray(raw?.marks))j.marks=[...new Set(raw.marks.filter(safe))].slice(0,4096);
  for(const [id,x] of Object.entries(raw?.choices??{})){
    if(safe(id)&&/^(learn\/|pin\/|show\/|hide$|skip$|title$|design$|theme$|program$|decoration$|last$)/.test(id) && x && (x.value===''||safe(x.value)))
      j.choices[id]={value:x.value,at:cap(x.at,Number.MAX_SAFE_INTEGER-1)};
  }
  return j;
}
export function choose(j:JourneyState,id:string,value:string){
  j.choices[id]={value,at:Math.max(Date.now(),(j.choices[id]?.at??0)+1)};
}
export function mergeJourney(a?:JourneyState,b?:JourneyState){
  const j=readJourney(a),other=readJourney(b);
  j.steps=Math.max(j.steps,other.steps);
  j.marks=[...new Set([...j.marks,...other.marks])].sort();
  for(const k of projects)if(other.levels[k])j.levels[k]=Math.max(j.levels[k]??0,other.levels[k]!);
  for(const [id,x] of Object.entries(other.choices)){
    const old=j.choices[id];
    if(!old||x.at>old.at||x.at===old.at&&x.value>old.value)j.choices[id]=x;
  }
  return j;
}
export function mark(j:JourneyState,id:string){
  if(!safe(id)||j.marks.includes(id))return false;
  j.marks.push(id);return true;
}
