import {exhibits,type Move,type Step} from '../../content/march-stages';
import {marchSkirmishSpecs} from './march-skirmish';
import {rpgConfigs} from './january-rpg';
import {tx,L} from '../i18n/locale';
export type Point=[number,number];
export const how:Record<Move,[string,string]>={
 cast:['按 G 投分身，命中后自动回收。','Press G to cast. A hit recalls the clone.'],
 press:['在圈内按一次 C，等印记填满。','Tap C once in the ring. Wait for the seal to fill.'],
 leap:['在圈内按空格弹跳。','Jump in the ring with Space.'],
 pulse:['白针进入绿段时按 F。','Press F when the needle enters green.'],
 charge:['在圈内按 4 切雷通电。','Press 4 in the ring to apply Volt.'],
 recall:['在圈内按 X 收回分身。','Press X in the ring to recall the clone.'],
 finish:['在终点按 F，完成本页。','Press F in the last ring to finish.'],
 choose:['C 稳守，绿段更宽。空格弹跳，节拍更快。','C braces with a wider band. Space jumps for a faster beat.'],
 beat:['白针进绿段按 J，错过就等下一拍。','Press J in green. Missed it? Wait one beat.']
};
export const tr=(pair:[string,string])=>tx(L(...pair));
export function marchSteps(id:string):Step[]{
 const {gate,steps}=exhibits[id],day=id.slice(0,4);
 if(gate===5){
  const s=marchSkirmishSpecs[day];
  return [...s.names.map((name,i):Step=>['cast',name,'Light target '+(i+1)]),['recall','让四道光汇合','Bring the four lights together'],['finish',s.prompt.replace(/^走进.+?金环/,''),'Activate the final beacon']];
 }
 if(gate===6){
  const r=rpgConfigs[day];
  const interlude:Step=['orbit','rocket','train','screen'].includes(exhibits[id].model)?['charge','接通能源','Power up']:
   ['scope','desk','paint','hall'].includes(exhibits[id].model)?['press','稳住台面','Steady the worktop']:
   ['curtain','keys','pipes','film'].includes(exhibits[id].model)?['leap','接住高音','Catch the high note']:
   ['cast','送出接力分身','Cast a relay clone'];
  return [['choose','选择动作','Choose your move'],['beat',r.verb+' · 1','First beat'],interlude,['beat',r.verb+' · 2','Second beat'],['finish',r.ending,'Complete the performance']];
 }
 return steps;
}
export class MarchRun {
 readonly spec;readonly steps;readonly points:Point[];readonly stations:Point[];readonly side:number;
 index=0;clock=0;age=0;end=-1;errors=0;hold=0;flight=0;route=0;stars=0;missed=false;
 view:'play'|'low'|'far'='play';
 constructor(readonly id:string,seed:number){
  this.spec=exhibits[id];this.steps=marchSteps(id);
  const side=this.side=seed%2?1:-1,w=1.56+(seed%4)*.21;
  this.points=this.spec.gate===5?[[0,1.24],[side*w,-.25],[-side*w,-1.38],[side*1.62,-3.52],[0,-1.14],[0,-3.86]]:
   this.spec.gate===6?[[0,2.4],[w*side,1],[0,-.56],[-w*side,-2.1],[0,-3.76]]:
   [[[0,2],[side*w,.2],[-side*w,-1.88],[0,-3.72]],
    [[side*1.24,2.12],[-side*w,.15],[side*.42,-2],[0,-3.72]],
    [[0,2],[-side*w,-.14],[-side*.81,-2.3],[0,-3.72]]][seed%3] as Point[];
  this.stations=this.points.map(([x,z],i)=>this.steps[i][0]==='cast'?[x*.67,z+1.47]:[x,z]);
 }
 get move(){return this.steps[this.index][0];}
 get target(){return this.points[this.index];}
 get timed(){return this.move==='beat'||this.move==='pulse';}
 get pulse(){const period=(this.route<0?3.1:2.5)-(this.move==='beat'?(this.index-1)*.18:0);return this.clock%period/period;}
 get band(){return this.age>5||this.missed ? .08:this.route<0?.24:.36;}
 get ready(){return this.pulse>=this.band&&this.pulse<=1-this.band*.42;}
 get key(){return ({cast:'G',leap:'↑',pulse:'F',charge:'4',press:'C',choose:'C',recall:'X',beat:'J',finish:'F'})[this.move];}
 get label(){const [,zh,en]=this.steps[this.index];return tx(L(zh,en));}
 advance(){
  if(this.end>=0)return;
  if(this.move==='finish')this.end=0;else this.index++;
  this.hold=this.age=this.flight=this.clock=0;this.missed=false;
 }
 tick(dt:number){
  if(this.end>=0){this.end+=dt;return;}
  this.age+=dt;this.clock+=dt;
 }
}
