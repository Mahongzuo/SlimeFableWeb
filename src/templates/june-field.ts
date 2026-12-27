import {juneRoute,command} from '../../content/june-book';
export type Point=[number,number];
export const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
export class JuneField{
 route; side=1; index=0; time=0; end=-1; errors=0; combo=0; perfect=0; hits=0;
 high=false; waiting=0; active=0; from:Point=[0,0]; view:'play'|'low'|'far'='play';
 readonly stars=[false,false];
 constructor(readonly id:string,seed:string){
   this.route=juneRoute(id)!;
   for(const c of seed)this.time=(this.time*31+c.charCodeAt(0))%997;
   this.side=this.time%2===0?1:-1;this.time*=.003;
 }
 get action(){return this.route.actions[this.index];}
 get key(){return command(this.action);}
 get pulse(){return .5-.5*Math.cos(this.time*2.45);}
 get timed(){return ['J','H','A','T'].includes(this.action)||this.route.gate===5&&this.action==='G';}
 get sweet(){return this.pulse>.24&&this.pulse<.88;}
 get progress(){return this.end>=0?1:this.index/this.route.actions.length;}
 point(i=this.index):Point{
   const {actions,gate}=this.route,d=this.side;
   if(actions[i]==='F')return [0,-3.36];
   if(gate===5){
     const lane=i<3?d:-d;
     return [lane*2.06,i<3?1.88:i===3?.36:-1.32];
   }
   if(gate===6){
     const lane=this.high?-d:d;
     return i<2?[lane*2,1.78]:i===2?[0,.1]:[-lane*2,-1.54];
   }
   if(actions[i]==='X'||actions[i]==='J'&&actions[i-1]==='J')return this.point(i-1);
   const x=[1.72,-1.84,.32,1.86,-1.46][i];
   return [d*x,2.1-4.28*i/(actions.length-2)];
 }
 target():Point{
   const [x,z]=this.point();
   const sign=this.index%2===0?1:-1;
   if(this.action==='G')return this.route.gate===5?
     [x+sign*1.4+.22*Math.sin(this.time*2),z-2.1]:[x-Math.sign(x||1)*1.62,z-1.98];
   return [x-Math.sign(x||1)*1.45,z-.83];
 }
 get busy(){return this.waiting>0||this.active>0||this.end>=0;}
 tryKey(key:string,p:Point){
   if(this.busy)return false;
   if(key==='Q'&&!this.index&&(this.route.gate===6||this.route.gate===5)){
     if(this.route.gate===5)this.side*=-1;
     else{this.high=!this.high;this.route=juneRoute(this.id,this.high)!;}
     return true;
   }
   if(key!==this.key||dist(p,this.point())>.88){this.errors++;return false;}
   this.from=p;
   if(this.timed&&this.sweet)this.perfect++;
   // Only alignment needs the window. An early input latches until the pointer enters it.
   if(this.action==='T'&&!this.sweet)this.waiting=1;
   else this.trigger();
   return true;
 }
 private trigger(){
   this.active=({C:.66,H:.56,B:.61,A:.63,S:.39,G:.76,J:.35,F:.01,X:.58} as Record<string,number>)[this.action]??.35;
   if(this.action==='G')this.hits++;
   if(this.action==='J')this.combo++;
 }
 update(dt:number){
   this.time+=dt;
   if(this.end>=0){this.end+=dt;return;}
   if(this.waiting&&this.sweet){this.waiting=0;this.trigger();}
   if(this.active>0){
     this.active=Math.max(0,this.active-dt);
     if(!this.active){
       if(this.action==='F')this.end=0;else this.index++;
     }
   }
 }
}
