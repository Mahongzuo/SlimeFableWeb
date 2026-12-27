import {safeLayout} from '../meadow/life';
import {changeShells,initializeWallet} from '../life/shell-wallet';
import {ensureHome, type LifeData} from '../life/state';

/** Only state owned by a build transaction is journalled. Crop clocks and daily quest completions stay intact. */
function capture(life: LifeData) {
  const {placed,paving,strokes,expansions,xp,level,unlocks,souvenirSlots,voxels,machines,fishing}=ensureHome(life);
  return structuredClone({welcomeUsed:life.home?.welcomeUsed,placed,paving,strokes,expansions,xp,level,unlocks,souvenirSlots,voxels,machines,ponds:fishing?.ponds??{},coins:life.coins,earned:initializeWallet(life),plots:life.plots});
}
type Snapshot=ReturnType<typeof capture>;
type Change={before:Snapshot;after:Snapshot};
export class BuildHistory {
  private back:Change[]=[];
  private forward:Change[]=[];
  get canUndo(){return this.back.length>0;}
  get canRedo(){return this.forward.length>0;}
  clear(){this.back=[];this.forward=[];}
  begin=capture;
  commit(life:LifeData,before:Snapshot){
    this.back.push({before,after:capture(life)});this.forward=[];
    if(this.back.length>40)this.back.shift();
  }
  restore(life:LifeData,redo:boolean){
    const change=(redo?this.forward:this.back).pop();
    if(!change)return false;
    const target=redo?change.after:change.before,other=redo?change.before:change.after;
    const {plots,ponds,coins,earned,...home}=structuredClone(target);
    if (!safeLayout(life,home.placed)||!changeShells(life, coins-other.coins, 'refund')) { (redo?this.forward:this.back).push(change); return false; }
    life.earnedShells=Math.max(0,(life.earnedShells??0)+earned-other.earned);
    Object.assign(ensureHome(life),home);
    const livePonds=life.home?.fishing?.ponds;
    if(livePonds)for(const id of new Set([...Object.keys(ponds),...Object.keys(other.ponds)])){
      if(JSON.stringify(ponds[id])===JSON.stringify(other.ponds[id]))continue;
      if(id in ponds)livePonds[id]=ponds[id];else delete livePonds[id];
    }
    for(const id of new Set([...Object.keys(plots),...Object.keys(other.plots)])){
      if(JSON.stringify(plots[id])===JSON.stringify(other.plots[id]))continue;
      if(id in plots)life.plots[id]=plots[id];else delete life.plots[id];
    }
    (redo?this.back:this.forward).push(change);
    return true;
  }
}
