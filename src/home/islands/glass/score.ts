// 虚构的花园港夜曲。三位工作人员和曲谱不叙述历史事件。
import type {LifeData} from '../../../life/state';
import {changeShells} from '../../../life/shell-wallet';

export const crew=[[3.9,1.1,84.5],[22.25,4.8,25.3],[1.9,7.4,-22]] as const;
export const pressure=[2,1,3];
export const melody=[2,1,3,2,3];
export const progressKey='palace/nocturne';
export const reward=12;
export class Score {
  valves=[1,1,1];
  notes=0;
  missed=false;
  constructor(private life:LifeData, private save:()=>void){}
  get step(){return this.life.records[progressKey]||0;}
  private advance(step:number){
    if(this.step!==step)return;
    this.life.records[progressKey]=step+1;
    this.save();
  }
  accept(){this.advance(0);}
  get balanced(){return this.valves.every((n,i)=>pressure[i]===n);}
  turn(i:number){
    if(this.step!==1||i<0||i>2)return;
    this.valves[i]=this.valves[i]%3+1;
    if(this.balanced)this.advance(1);
  }
  play(note:number){
    if(this.step<2||this.notes===melody.length)return;
    this.missed=melody[this.notes]!==note;
    this.notes=this.missed?0:this.notes+1;
  }
  conduct(){
    if(this.step<2||this.notes!==melody.length)return;
    this.notes=0;
    if(this.step===2){
      if(!changeShells(this.life,reward,'earn','voyage'))return;
      this.advance(2);
      return reward;
    }
    return 0;
  }
}
