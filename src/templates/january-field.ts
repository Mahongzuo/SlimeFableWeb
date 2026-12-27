import {februaryFields} from '../../content/february-field';
import {fields,type FieldAction} from '../../content/january-field';
export type Point=[number,number];
export const range=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const instructions:Record<FieldAction,[string,string]>={
 bounce:['到环内按空格或点弹跳，跳起就能触发。','Press Space or tap Jump inside the ring.'],
 surf:['在起点按一次 C，贴地滑到另一头。','Press C once on the start pad to ride the trail.'],
 pin:['距铜座 1–4 米按 G 投分身，击中后压印会留在座上。','Press G from 1–4 m away. A hit holds the copper pad.'],
 cast:['站在高亮投射线，等扫光离开再按 G。','Stand on the lit line. Press G when the sweep clears.'],
 recall:['到中央按 X，让两道压印一起回流。','Press X in the middle to recall both imprints.'],
 jump:['收身后在金环跳起，空中按 J。','Stand up, jump inside the ring and press J in the air.'],
 flat:['在环内按 C 摊开，稳住到刻度满。','Press C inside the ring and stay flat until full.'],
 slide:['在铜块上按 C 摊开，沿轨推到金标。','Flatten with C on the block and push along the rail to gold.'],
 time:['白针进入绿段时按 F。','Press F when the white needle reaches green.'],
 climb:['沿台阶登上顶面，站稳按 F。','Climb to the top and press F.'],
 glide:['到金环收身，按空格起跳，再按 J 借风滑行。','Stand up in the ring. Jump, then press J to glide.'],
 charge:['在环内按 4 切雷，再按 F 通电。','Press 4 in the ring, then F to supply power.'],
 dash:['向金环靠近，距它三米内按 Shift 滑入。','Move within 3 m, then press Shift to dash into the ring.'],
 shield:['高波到来前按 C 摊开，保持到波纹越过。','Flatten with C and hold until the high wave passes.'],
 beat:['收身，看波纹抵达金环时按 J。','Stand up. Press J as the wave hits the ring.'],
 shot:['收身，等标记变绿按 J 出手。','Stand up and press J in the green window.'],
 finish:['走到终点金环，按 F 亲手收尾。','Walk to the last ring. Press F to finish.']
};
export class FieldRun{
 readonly spec;
 side:number;
 get feb(){return this.id.startsWith('02');}
 index=0;clock=0;errors=0;end=-1;hold=0;sliding=false;flying=false;
 imprints:Point[]=[];view:'play'|'low'|'far'='play';
 constructor(readonly id:string,seed:number){
   this.spec=(februaryFields[id]??fields[id]);
   // Directional instructions for the museum and city gates refer to fixed hinges.
   this.side=id==='0115-1759'?1:id==='0131-1949'?-1:seed%2?1:-1;this.clock=(seed%31)*.07;
 }
 get step(){return this.spec.steps[this.index];}
 get action(){return this.step[0];}
 get lap(){return this.index>=3&&this.spec.gate===6?1:0;}
 get pulse(){return (this.clock/((this.lap?2.18:2.76)+Number(this.id.slice(2,4))%4*.13))%1;}
 get window(){return this.feb?([.29,.88] as const):([.48,.84] as const);}
 get open(){return this.pulse>=this.window[0]&&this.pulse<=this.window[1];}
 get timed(){return ['time','beat','shot','cast','shield'].includes(this.action);}
 point(i=this.index):Point{
   const d=this.side;
   if(i===this.spec.steps.length-1)return [0,-3.58];
   if(this.spec.gate===5)return [[d*2.72,1.48],[-d*2.55,.14],[-d*2.35,-2.58],[0,-1.14]][i] as Point;
   if(this.feb){
     const style=Number(this.id.slice(2,4))%3;
     const arc=this.spec.family==='slalom'||style===1;
     const route=arc?[[1.68,2.29],[-1.64,.79],[1.66,-.91],[-.98,-2.16]]:
       style?[[2.18,2.18],[2.12,-.52],[-1.81,-.75],[-1.47,-2.58]]:
       [[-1.62,2.3],[.84,1.19],[2.03,-1.24],[.14,-2.22]];
     return [route[i][0]*d,route[i][1]];
   }
   if(this.spec.gate===6){
     const side=i>=3?-d:d;
     return [side*[2.2,-2.2,-1.55][i%3],[2.15,.44,-1.55][i%3]-(i>=3?.7:0)];
   }
   const x=[2.6,-2.45,1.7][i]*d;
   return [x,[1.48,-.12,-2.05][i]];
 }
 get goal():Point{
   const [x,z]=this.point();
   if(this.action==='cast'&&!this.feb)return this.point(1);
   if(this.action==='slide'&&this.sliding)return [x*.15,z];
   return [x,z];
 }
 advance(){
   if(this.end>=0)return;
   if(this.action==='finish'){this.end=0;return;}
   this.index++;this.hold=0;this.sliding=this.flying=false;
 }
 update(dt:number,p:Point,flat:boolean){
   this.clock+=dt;
   if(this.end>=0){this.end+=dt;return;}
   const near=range(p,this.goal)<.82;
   if(this.action==='surf'){
     if(!this.sliding&&near&&flat)this.sliding=true;
     if(this.sliding)this.hold=Math.min(1,this.hold+dt*1.35);
     if(this.hold===1)this.advance();
   }else if(this.action==='slide'){
     if(!flat)this.sliding=false;
     else if(near){if(this.sliding)this.advance();else this.sliding=true;}
   }else if(this.action==='flat'||this.action==='shield'){
     this.hold=near&&flat?Math.min(1,this.hold+dt*1.7):0;
     if(this.hold===1&&(this.action==='flat'||this.open))this.advance();
   }
 }
 contact(point:Point){
   if(this.end>=0||!['pin','cast'].includes(this.action)||range(point,this.point())>.8)return false;
   this.imprints.push(this.point());this.advance();return true;
 }
 act(key:string,p:Point,height:number,air:boolean,flat:boolean,volt:boolean){
   if(this.end>=0)return false;
   const d=range(p,this.goal),a=this.action,near=d<.84;
   if(key==='KeyQ'&&this.spec.gate===5&&this.index===0){this.side=-this.side;return true;}
   if(a==='pin'&&key==='KeyG'&&d<=4.1&&d>.58||a==='cast'&&key==='KeyG'&&(this.feb?d>.58&&d<=4.1:near)&&this.open)return true;
   if(a==='dash'&&key==='ShiftLeft'&&d<=3.1)return true;
   if(near){
     if(a==='bounce'&&key==='Space'&&air&&!flat){this.advance();return true;}
     if(a==='glide'&&key==='KeyJ'&&air&&!flat){this.flying=true;return true;}
     if(key==='KeyJ'&&!flat&&(a==='jump'&&air||(a==='shot'||a==='beat')&&this.open)
       ||key==='KeyF'&&(a==='finish'||a==='time'&&this.open||a==='climb'&&height>.47||a==='charge'&&volt)
       ||key==='KeyX'&&a==='recall'&&this.imprints.length===2){
       if(a==='recall')this.imprints.length=0;
       this.advance();return true;
     }
   }
   this.errors++;return false;
 }
}
