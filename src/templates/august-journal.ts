import {elementShortcut} from '../slime/elements';
import {pages,type Action,type Step} from '../../content/august-journal';
import {L,tx} from '../i18n/locale';

export type Point=[number,number];
const controls={
 jump:['Space','弹跳','Jump'],press:['KeyC','摊开','Flatten'],surf:['KeyC','滑行','Slide'],cast:['KeyG','投分身','Cast'],
 recall:['KeyX','回收','Recall'],hit:['KeyJ','出击','Strike'],dash:['ShiftLeft','冲刺','Dash'],align:['KeyF','对准','Align'],
 gather:['KeyF','拾取','Pick up'],finish:['KeyF','完成','Finish'],tune:['Digit','切换','Switch']
} satisfies Record<Action,string[]>;
export function command(step:Step):[string,string]{
 const [key,cn,en]=controls[step.act],e=step.element;
 return e===undefined?[key,tx(L(cn,en))+' '+(key==='Space'?tx(L('空格','Space')):key==='ShiftLeft'?'Shift':key.slice(-1))]:
  ['Digit'+elementShortcut(e),tx(L(['水','风','火','雷','暗','物'][e],['Water','Wind','Fire','Thunder','Dark','Physical'][e]))+' '+elementShortcut(e)];
}
export function title(step:Step){
 const original=step.label['zh-CN'],translated=tx(original);
 return original===translated?tx(step.label):translated;
}
export const timed=(s:Step)=>s.act==='hit'||s.act==='align';
export class SummerRun{
 readonly page;
 index=0;second=false;elapsed=0;wait=0;misses=0;stars=0;end=-1;
 view:'play'|'low'|'far'='play';
 readonly path:Point[];
 constructor(readonly id:string,seed:number){
   this.page=pages[id];
   const n=+id.slice(2,4),mirror=(seed%2&&id!=='0815-1985')?-1:1;
   const lines=[[1.62,-1.48,1.35,-1.1,.92],[-1.67,-1.34,1.48,1.3,-.94],[-.3,1.8,.22,-1.76,-.8],[1.8,.36,-1.8,-.4,1.66]];
   const xs=lines[(n+this.page.gate)%4],last=this.steps.length-1;
   this.path=this.steps.map((s,i)=>i===last?[0,-3.48]:[
     s.act==='cast'?(i?-1:1)*(id==='0815-1985'?-1:mirror)*.88:xs[i]*mirror,2.14-5.62*i/last]);
 }
 get steps(){return this.second?this.page.alternate!:this.page.steps;}
 get step(){return this.steps[this.index];}
 get goal(){return this.path[this.index];}
 get cycle(){return this.wait/(2.3+Number(this.id[3])%4*.16)%1;}
 get band(){return Math.max(0,Math.min(1,(4.2-this.wait)/1.75));}
 get ready(){return !timed(this.step)||this.cycle>=.19*this.band&&this.cycle<=1-.16*this.band;}
 get radius(){return this.step.act==='cast'?2.62:0;}
 get aim():Point{
   const [x,z]=this.goal;
   return [x+Math.sign(x)*this.radius,z-.7];
 }
 switchRoute(){
   if(!this.page.alternate||this.index||this.end>=0)return false;
   for(const p of this.path)p[0]*=-1;
   this.second=!this.second;this.wait=0;return true;
 }
 tick(dt:number){
   this.elapsed+=dt;this.wait+=dt;
   if(this.end>=0)this.end+=dt;
 }
 advance(){
   if(this.end>=0)return;
   if(this.step.act==='finish')this.end=0;
   else this.index++;
   this.wait=0;
 }
}

