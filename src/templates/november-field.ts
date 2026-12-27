import {novemberPage,gestures} from '../../content/november-book';

export type Point=[number,number];
export const distance=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const tracks=[
 [[-1.7,2],[1.62,.48],[-.7,-1.28],[1.45,-2.1]],
 [[1.62,2.2],[1.62,.35],[-1.6,.35],[-1.6,-1.64]],
 [[0,2.12],[-1.9,.35],[1.85,-.65],[0,-1.78]],
 [[1.96,1.7],[-1.65,1.63],[.1,-.85],[1.83,-1.84]]
];
export class NovemberField{
 readonly page;
 index=0; time=0; end=-1; side=1; bonus=0; errors=0; duration=0; remaining=0; flashes=0;
 from:Point=[0,0]; leaves=[false,false,false]; view:'play'|'far'|'low'='play';
 readonly pickups:Point[]=[[-3,1.65],[2.94,-.08],[-2.96,-2.04]];
 constructor(readonly id:string,seed:string){
   const page=novemberPage(id);if(!page?.actions.length)throw Error(id);
   this.page=page;
   for(const c of seed)this.time=(this.time*31+c.charCodeAt(0))%977;
   this.side=this.time%2?1:-1;this.time/=200;
 }
 get action(){return this.page.actions[this.index];}
 get key(){return gestures[this.action][2];}
 get progress(){return this.end>=0?1:this.index/this.page.actions.length;}
 get busy(){return this.remaining>0||this.end>=0;}
 get timed(){return this.action==='J'||this.action==='T'||this.page.gate===5&&this.action==='G';}
 get pulse(){return .5-.5*Math.cos(this.time*2.55);}
 get sweet(){return this.pulse>.29&&this.pulse<.88;}
 get combo(){return this.page.actions.slice(this.index).filter(a=>a==='J').length;}
 get stamps(){return this.leaves.filter(Boolean).length;}
 point(i=this.index):Point{
   const {gate,actions,day}=this.page;
   if(actions[i]==='F')return [0,-2.72];
   if(gate===5){
     if(actions[i]==='X')return [0,-1.88];
     if(i===0)return [-this.side*1.63,2.12];
     if(actions[i]==='G')return [this.side*1.71,-.66];
     return [i===1?0:this.side*1.76,i===1?1.15:.77];
   }
   if(gate===6){
     if(actions[i]==='J'&&actions[i-1]==='J')return this.point(i-1);
     const lane=(i%2?1:-1)*this.side;
     return [lane*(i===2?.76:1.65),2.22-3.88*i/(actions.length-2)];
   }
   const p=tracks[(day+gate)%4][i];return [p[0]*this.side,p[1]];
 }
 target():Point{
   const [x,z]=this.point();
   return [x*.36+(this.page.gate===5?.36*Math.sin(this.time*2):0),z-1.85];
 }
 get land():Point{
   const [x,z]=this.point();
   return this.action==='S'?[x*.24,z-1.04]:[x,z];
 }
 press(key:string,p:Point){
   if(this.busy)return false;
   if(key==='KeyQ'&&!this.index&&this.page.gate>=5){this.side*=-1;return true;}
   if(key!==this.key||distance(p,this.point())>.74){this.errors++;return false;}
   if(this.timed&&this.sweet)this.bonus++;
   this.from=p;
   this.duration=this.remaining={G:.81,X:.52,B:.7,S:.46,C:.74,T:.46,J:.43,F:.01}[this.action];
   return true;
 }
 tick(dt:number,p:Point){
   this.time+=dt;
   if(this.end>=0){this.end+=dt;return;}
   this.pickups.forEach((q,i)=>{if(distance(p,q)<.56)this.leaves[i]=true;});
   if(!this.remaining)return;
   this.remaining=Math.max(0,this.remaining-dt);
   if(this.remaining)return;
   if(this.action==='F')this.end=0;
   else {if(this.action==='J')this.flashes++;this.index++;}
 }
}

