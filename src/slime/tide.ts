import type {Combat,CombatTarget,ResolvedContact,TargetHitCallback} from './combat';
import type {SkillDef} from './skills';
import type {Vec} from './types';

export const TIDE={range:10,duration:2.5,opening:36,finish:18,perDrop:10,max:4,interval:.2} as const;
export type TideSound='open'|'burst'|1|2|3|4;
export interface TideView {
  open(center:Vec,radius:number,targets:CombatTarget[]):void;
  drop(target:CombatTarget,point:Vec,count:number):void;
  release():void;
  update(dt:number,left:number,marks:ReadonlyMap<CombatTarget,Mark>):void;
  reset():void;
}
interface Mark {drops:number;last:number}

/** References deliberately belong to one fight. Reusing an enemy ID cannot inherit a mark. */
export class Tide {
  private marks=new Map<CombatTarget,Mark>();
  private finish?:TargetHitCallback;
  private center:Vec=[0,0,0];
  private excluded:Set<CombatTarget>;
  private lastChime=-Infinity;
  private left=0;
  constructor(private combat:Combat,private view?:TideView,private sound?:(stage:TideSound)=>void,training:CombatTarget[]=[]){
    this.excluded=new Set(training);
  }
  get remaining(){return this.left;}
  get hasEnemies(){return this.combat.targets.some(this.hostile);}
  readonly hostile=(t:CombatTarget)=>t.health>0&&!this.excluded.has(t);
  frozen(t:CombatTarget){return t.health>0&&this.marks.has(t);}
  count(t:CombatTarget){return this.marks.get(t)?.drops??0;}
  open(center:Vec,def:SkillDef,now:number,onOpen:TargetHitCallback,onFinish:TargetHitCallback){
    this.reset();
    this.center=[...center];
    this.combat.hitTargetsInRadius(center,def.radius,0,TIDE.opening,now,(t,d,e,r,res)=>{
      onOpen(t,d,e,r,res);
      if(res.kind!=='block'&&t.health>0&&this.combat.targets.includes(t)){
        t.aura=0;t.auraUntil=now+8;
        this.marks.set(t,{drops:0,last:-Infinity});
      }
    },true,'Q',t=>this.hostile(t)&&!this.combat.blocked(this.combat.attackOrigin?.()??center,t.position));
    this.sound?.('open');
    this.view?.open(center,def.radius,[...this.marks.keys()]);
    if(!this.marks.size){this.view?.release();return;}
    this.left=TIDE.duration;
    this.finish=onFinish;
  }
  /** Only called by the player's basic/skill hit callbacks, never pets or these two Q hits. */
  strike(t:CombatTarget,res:ResolvedContact,point:Vec){
    const mark=this.marks.get(t);
    if(!mark||!t.health||res.kind==='block'||res.damage<=0||mark.drops>=TIDE.max)return;
    const age=TIDE.duration-this.left;
    if(age-mark.last+1e-8<TIDE.interval)return;
    mark.last=age;
    mark.drops++;
    this.view?.drop(t,point,mark.drops);
    if(age-this.lastChime>=.06){this.sound?.(mark.drops as 1|2|3|4);this.lastChime=age;}
  }
  burst(now:number){
    if(!this.finish)return;
    const finish=this.finish,targets=[...this.marks],center=this.center;
    this.left=0;this.finish=undefined;this.marks.clear();
    this.view?.release();this.sound?.('burst');
    for(const [t,mark] of targets){
      if(t.health<=0||!this.combat.targets.includes(t))continue;
      this.combat.applyHitToTarget(t,TIDE.finish+mark.drops*TIDE.perDrop,0,now,finish,center,'Q');
    }
  }
  update(dt:number,now:number){
    if(this.left>0){
      for(const t of this.marks.keys())if(t.health<=0||!this.combat.targets.includes(t))this.marks.delete(t);
      if(!this.marks.size){this.reset();return;}
      this.left-=dt;
      if(this.left<=1e-8)this.burst(now);
    }
    this.view?.update(dt,this.left,this.marks);
  }
  reset(){
    this.finish=undefined;this.left=0;this.lastChime=-Infinity;
    this.marks.clear();this.view?.reset();
  }
}
