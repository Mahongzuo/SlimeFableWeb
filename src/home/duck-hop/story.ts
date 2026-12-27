import type {AdoptedAnimal, LifeData} from '../../life/state';
import {L,tx} from '../../i18n/locale';

export const pierGuide=['借你跳一下 · 柳岸码头','从六扇门往西过河，到柳岸钓台旁的金圈。用史莱姆在干岸按住 C 或触屏「摊开」。等鸭子站稳，面对木台左右挪动看提示，按空格或点「跳跃」。中间送上木台，偏左落在头顶，偏右落进浅水。提示会自动收起。小鸭在头顶时可停下合影，按 F3 隐藏界面。起跳或走出金圈让它下来。再玩时先松开，再按住摊开。走远了就回来再摊开，落水也会自己游回来。无需领养。带同一只伙伴离开码头再回来，它会记得第一次的位置。一起玩过的小鸭长大后会在浅水接应。'];

// Local to the dry lip south of Willow Pier. The middle lane straddles the
// seam between two planks. The east lane slopes down towards the water.
export const bank = {x:-10.24, z:8.38};
export type Landing = 'planks' | 'crown' | 'pool';
export type Side = 'left' | 'right';
export type Memory = {landing:Landing; side:Side};
const outcomes:Landing[]=['planks','crown','pool'];
export function aim(x:number):Memory {
  const offset=x-bank.x;
  return {landing:offset<-.43?'crown':offset>.43?'pool':'planks', side:offset<0?'left':'right'};
}
export function inReach(x:number,z:number){
  return Math.abs(x-bank.x)<1.04 && Math.abs(z-bank.z)<.86;
}
export function key(id:string){return 'duck-hop/first/'+id}
export function memory(life:LifeData,id:string):Memory|undefined {
  const v=life.records[key(id)];
  if(!Number.isInteger(v)||v<1||v>6)return;
  return {landing:outcomes[Math.floor((v-1)/2)],side:v%2?'left':'right'};
}
// A first memory never changes when the player tries a different landing later.
export function remember(life:LifeData,id:string,m:Memory,persist:()=>boolean){
  if(memory(life,id))return true;
  const k=key(id),old=life.records[k];
  life.records[k]=outcomes.indexOf(m.landing)*2+(m.side==='left'?1:2);
  if(persist())return true;
  if(old===undefined)delete life.records[k];else life.records[k]=old;
  return false;
}
export function recollection(life:LifeData,pet:AdoptedAnimal){
  const m=memory(life,pet.id);
  if(!m)return '';
  const side=m.side==='left'?tx(L('左边','left')):tx(L('右边','right'));
  const what=m.landing==='crown'?tx(L('那顶会叫的鸭子帽','the hat that quacked')):
    m.landing==='pool'?tx(L('那朵好大的水花','that enormous splash')):tx(L('第一次飞上木台','the first flight onto the pier'));
  return tx(L(`柳岸的回忆 · ${what}。再去码头，它会在${side}等你。`,`Willow Pier · ${what}. Look for your friend on the ${side} next time.`));
}
