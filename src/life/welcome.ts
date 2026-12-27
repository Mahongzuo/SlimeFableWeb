import type {SaveData} from '../game/save-codec';
import type {LifeData} from './state';
import {changeShells} from './shell-wallet';

export const presents={arrival:288,adopt:100,build:200,harvest:100,explore:200} as const;
export type Milestone=keyof typeof presents;
export const milestones=Object.keys(presents) as Milestone[];
export const yardGifts=['bench','pergola','lantern'] as const;
export const received=(l:LifeData,k:Milestone)=>l.records['welcome/'+k]===1;
export const welcomeTotal=(l:LifeData)=>milestones.reduce((sum,k)=>sum+(received(l,k)?presents[k]:0),0);
export const freeRation=(l:LifeData)=>received(l,'arrival')&&!l.records['welcome-used/ration'];
export function freeYardItem(l:LifeData,id:string){
  return !l.home?.creative&&received(l,'arrival')&&yardGifts.some(k=>k===id)&&!l.home?.welcomeUsed?.includes(id);
}
export function spendYardGift(l:LifeData,id:string){
  if(!l.home||!freeYardItem(l,id))return false;
  (l.home.welcomeUsed??=[]).push(id);
  return true;
}

function reached(s:SaveData,step:Milestone){
  const l=s.life,h=l.home,r=h?.ranch,marks=s.journey?.marks??[];
  switch(step){
    case 'arrival':return true;
    case 'adopt':return r?.starter==='claimed'||!!r?.animals.length||marks.includes('first/pet');
    case 'build':return !!h?.placed.length||!!h?.voxels?.length||marks.includes('first/build')||
      Object.values(s.journey?.levels??{}).some(n=>n>0);
    case 'harvest':return (l.cropHarvestRevision??0)>0||marks.includes('first/harvest');
    case 'explore':return marks.includes('first/island')||
      ['cangque','atlantis','four-harbors','crystal-palace','cliff-house'].some(k=>marks.includes('visit/'+k))||
      Object.keys(l.records).some(k=>k.startsWith('island-secret-')&&l.records[k]>0);
  }
}
export function pendingGifts(s:SaveData){
  if(s.island==='studio'||s.life.home?.creative)return [];
  return milestones.filter(k=>!received(s.life,k)&&reached(s,k));
}

// Reapply only a missing receipt to a tab whose wallet is based on the previous
// revision. Never add two balances or count a gift toward earned pet slots.
export function creditGift(l:LifeData,k:Milestone){
  if(received(l,k))return 0;
  const legacy=k==='arrival'&&l.records['home-starter-grant']===1?40:0;
  const amount=presents[k]-legacy;
  if(!changeShells(l,amount,'grant','welcome'))return 0;
  l.records['welcome/'+k]=1;
  return amount;
}
export function mergeWelcome(l:LifeData,other:LifeData){
  for(const k of milestones)if(received(other,k))creditGift(l,k);
  if(l.home&&other.home?.welcomeUsed?.length)
    l.home.welcomeUsed=Array.from(new Set([...(l.home.welcomeUsed??[]),...other.home.welcomeUsed]));
}

// The grant and its receipt are part of the same save write. On failure undo
// just the proposed payout, leaving the underlying player action intact.
export function stageWelcome(s:SaveData){
  const steps=pendingGifts(s);
  if(!steps.length)return;
  const l=s.life,coins=l.coins,wallet=structuredClone(l.wallet),earned=l.earnedShells,floor=l.capacityFloor;
  const amount=steps.reduce((n,k)=>n+creditGift(l,k),0);
  return {steps,amount,rollback(){
    l.coins=coins;l.wallet=wallet;l.earnedShells=earned;l.capacityFloor=floor;
    for(const k of steps)delete l.records['welcome/'+k];
  }};
}
