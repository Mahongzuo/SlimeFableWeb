import {degree,workerById,type Worker} from '../../content/workshops';
import {meetPerson} from '../life/people';
import {beijingDay} from '../life/clock';
import {changeShells} from '../life/shell-wallet';
import type {LifeData} from '../life/state';
export const stageOf=(life:LifeData,p:Worker)=>Math.min(3,life.records['studio-stage/'+p.id]??0);
export function meetWorker(life:LifeData,p:Worker){
  const first=meetPerson(life,p.id,beijingDay());
  if(first)life.records['studio-met/'+p.id]=1;
  return first;
}
export function finishStep(life:LifeData,p:Worker,expected:number){
  const stage=stageOf(life,p);
  if(stage!==expected||stage>=3)return 0;
  life.records['studio-stage/'+p.id]=stage+1;
  if(stage<2||life.records['studio-paid/'+p.id])return 0;
  const coins=degree(p);life.records['studio-paid/'+p.id]=1;changeShells(life,coins,'earn','people');return coins;
}
export function mergeWorkshopAward(target:LifeData,key:string){
  const [kind,id]=key.split('/'),p=workerById.get(id);
  if(!p||target.records[key]||!['studio-paid','studio-met'].includes(kind))return;
  changeShells(target,kind==='studio-met'?3:degree(p),'earn','people');target.records[key]=1;
}
