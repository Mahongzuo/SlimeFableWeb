import type {MaySpec,MayAction} from '../../content/may-six';

export type Point=[number,number];
export const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
export const nearRing=.7;
export class MayRun{
 index=0;clock=0;errors=0;end=-1;lane=0;perfect=0;
 busy:MayAction|null=null;
 elapsed=0;warn=0;retry=false;
 readonly points:Point[];
 readonly side:number;
 readonly rate:number;
 constructor(readonly spec:MaySpec,seed:string){
   const hash=[...seed].reduce((v,c)=>(v*33+c.charCodeAt(0))>>>0,+spec.day);
   this.side=hash%2?1:-1;this.rate=2.3+hash%7*.12;
   const count=spec.actions.length;
   const bend=1.38+(hash%5)*.16;
   this.points=spec.actions.map((_,i)=>[i&&i<count-1?this.side*(i%2?1:-1)*bend:0,2.65-5.86*i/(count-1)]);
 }
 get action(){return this.spec.actions[this.index];}
 get point(){return this.points[this.index];}
 get pulse(){return .5+.5*Math.sin(this.clock*this.rate);}
 get lit(){return this.pulse>=.43;}
 get next(){return this.points[this.index+1];}
 // The launch ring is a safe distance from the beacon even at the outer lanes.
 get beacon():Point{
   const [x,z]=this.point;
   return [x+(x>0?-2.05:2.05),z-1.74];
 }
 begin(action:MayAction,p:Point){
   if(this.end>=0||this.busy)return false;
   if(dist(p,this.point)>nearRing||!(action===this.action||this.action==='choose'&&['press','jump'].includes(action))){
     this.warn=1.35;this.errors++;return false;
   }
   if(this.action==='choose'){
     this.lane=action==='jump'?-1:1;
     for(const point of this.points)point[0]=this.lane*Math.abs(point[0]);
     this.points[2][0]*=.33;
   }
   if(action==='beat'&&this.lit)this.perfect++;
   this.busy=action;this.elapsed=this.warn=0;this.retry=false;
   return true;
 }
 tick(dt:number,contact:boolean,inFlight=false){
   this.clock+=dt;this.warn=Math.max(0,this.warn-dt);
   if(this.end>=0){this.end+=dt;return;}
   if(!this.busy)return;
   this.elapsed+=dt;
   const done=this.busy==='beat'?this.lit:this.busy==='cast'||this.busy==='press'||this.busy==='jump'?contact:this.elapsed>=.43;
   if(done){
     if(this.busy==='finish')this.end=0;
     else this.index++;
     this.busy=null;
   }else if(this.elapsed>(this.busy==='cast'?(inFlight?15:3.5):2.25)){
     this.retry=true;this.warn=1.6;this.errors++;this.busy=null;
   }
 }
}
