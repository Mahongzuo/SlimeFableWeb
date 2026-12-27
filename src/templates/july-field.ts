import {julyPage,moves} from '../../content/july-book';

export type Point=[number,number];
export const distance=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const paths:Point[][]=[
 [[-1.76,2.28],[1.7,1.04],[-1.58,-.7],[1.26,-2.08]],
 [[1.97,2.36],[2.04,.17],[-1.92,-.38],[-1.37,-2.22]],
 [[-.62,2.18],[2.02,.84],[.14,-.8],[-2.06,-1.94]],
 [[-2.03,2.35],[.16,1.03],[2.11,-.3],[.25,-1.93]]
];
export class JulyRun{
 page;
 side:number;
 index=0;clock=0;end=-1;errors=0;guard=false;
 busy=0;miss=false;hold=0;
 view:'play'|'low'|'far'='play';
 constructor(readonly id:string,seed:number){
   this.page=julyPage(id)!;this.side=seed%2?-1:1;this.clock=(seed%17)*.1;
 }
 get action(){return this.page.actions[this.index];}
 get pulse(){return this.clock%(this.guard?3.6:2.8)/(this.guard?3.6:2.8);}
 get timed(){return this.action==='b'||this.action==='t';}
 get open(){return !this.timed||this.pulse>=.27&&this.pulse<=.87;}
 point(i=this.index):Point{
   if(this.page.actions[i]==='f')return [0,-3.45];
   const [x,z]=paths[(+this.page.day+this.page.gate)%paths.length][i];
   return [x*this.side,z];
 }
 pad(i=this.index):Point{
   const [x,z]=this.point(i);
   return [Math.sign(x)*3.6,z-1.32];
 }
 get goal(){return this.point();}
 get filling(){return this.action==='c'||this.action==='h';}
 get flying(){return this.action==='j'||this.action==='s'||this.action==='w';}
 press(key:string,at:Point){
   if(this.end>=0||this.busy>0)return false;
   if(key==='KeyQ'&&!this.index&&this.page.gate>=5){
     if(this.page.gate===6){this.guard=!this.guard;this.page=julyPage(this.id,this.guard)!;}
     this.side*=-1;return false;
   }
   if(distance(at,this.goal)>.72||key!==moves[this.action][2]||!this.open){
     this.miss=true;this.errors++;return false;
   }
   this.miss=false;this.busy=this.action==='g'?2.35:this.filling?.9:this.flying?.92:this.action==='d'?.52:.32;
   return true;
 }
 tick(dt:number,flat:boolean,air:boolean,shots:readonly Point[]){
   this.clock+=dt;
   if(this.end>=0){this.end+=dt;return false;}
   if(this.busy<=0)return false;
   this.busy=Math.max(0,this.busy-dt);
   if(this.filling&&flat)this.hold+=dt;
   if(this.flying&&air)this.hold+=dt;
   const landed=this.action==='g'&&shots.some(p=>distance(p,this.pad())<.83);
   if(this.busy&&!landed&&!(this.filling&&this.hold>.48)&&!(this.flying&&this.hold>.18))return false;
   this.busy=0;
   const failed=this.action==='g'&&!landed||this.filling&&this.hold<.25||this.flying&&this.hold<.04;
   this.hold=0;
   if(failed){this.errors++;this.miss=true;return false;}
   if(this.action==='f')this.end=0;else this.index++;
   return true;
 }
}
