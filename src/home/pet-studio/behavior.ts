import type {RanchPose} from '../ranch-models';
import {starterIds} from '../../life/companion-catalog';

const models=new Set([...starterIds,'ranch-hen','ranch-pekin-duck']);
export function companionAsset(id:string){
  const near=id.replace(/-far$/,'');
  return models.has(near)&&near!=='ranch-capybara'?'ranch-buddy-'+near.slice(6):id;
}


type RestingPose='idle'|'sit'|'sniff'|'stretch'|'sleep'|'notice';
const routines:Record<string,RestingPose[]>={
  'golden-retriever':['sit','notice','idle','sniff','stretch','sit'],
  'orange-tabby':['sniff','sit','stretch','idle','sleep','stretch'],
  'budgerigar':['notice','sniff','idle','stretch','notice','sit'],
  'hedgehog':['sniff','idle','sniff','sit','sleep','stretch'],
  capybara:['sit','sniff','idle','sleep','stretch','notice'],
};
const common:RestingPose[]=['sniff','idle','notice','sit','stretch','sleep'];
const duration:Record<RestingPose,number>={idle:3.1,sit:4.3,stretch:1.65,sniff:2.1,notice:1.45,sleep:6.6};

/** Transient per companion. Never writes to care, hunger or save clocks. */
export class CompanionMind {
  private routine:RestingPose[];
  private index=0;
  private remaining=0;
  private affection=0;
  private action:RestingPose='idle';
  constructor(id:string,seed:number){
    this.routine=routines[id.slice(6)]??common;
    this.index=Math.floor(seed*this.routine.length);
    this.remaining=1.6+seed*2;
  }
  pet(){this.affection=2.4;}
  step(dt:number,request:RanchPose,resting:boolean):RanchPose{
    if(request!=='idle'&&request!=='sit'){
      this.remaining=1.65;this.action='idle';
      if(request!=='notice'||this.affection<=0)return request;
    }
    if(resting)return 'sleep';
    if(this.affection>0){this.affection=Math.max(0,this.affection-dt);return 'happy';}
    this.remaining-=dt;
    if(this.remaining<=0){
      this.action=this.routine[this.index++%this.routine.length];
      this.remaining=duration[this.action];
    }
    return this.action==='idle'?request:this.action;
  }
}

