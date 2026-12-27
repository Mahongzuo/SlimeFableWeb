// Render frames can arrive much faster than fluid frames on a busy device.
// Allow a throw to settle before offering a retry. Never award a hit here.
export class ThrowClock {
 private before=new Set<number>();
 private start=-Infinity;
 private age=0;
 launch(now:number,shots:readonly {id:number}[]){
   this.before.clear();
   for(const s of shots)this.before.add(s.id);
   this.start=now;this.age=0;
 }
 observe(shots:readonly {id:number;age:number}[]){
   for(const s of shots)if(!this.before.has(s.id))this.age=Math.max(this.age,s.age);
 }
 pending(now:number){
   // Give a lost command a finite timeout, even if no particle comes back.
   return now-this.start<12&&this.age<1.45;
 }
 finish(){this.start=-Infinity;}
}
