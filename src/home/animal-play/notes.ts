export type Encounter='cat'|'lights'|'ice'|'bath';
export const Seen={show:1,hint:2,started:4,played:8,secret:16,lift:32} as const;
export const noteKey=(id:Encounter)=>'island-witness/'+id;
type Records=Record<string,number>;
export function progress(records:Records,id:Encounter){return records[noteKey(id)]||0;}
export function mark(records:Records,id:Encounter,bits:number){
  const before=progress(records,id);
  if((before&bits)===bits)return false;
  records[noteKey(id)]=before|bits;
  return true;
}

// One offer per encounter per save. No wall clock, daily key or visit counter.
export class Attention{
  id?:Encounter;
  dwell=0;
  attempts=0;
  elapsed=0;
  private since=0;
  private shown=false;
  clear(){
    this.id=undefined;this.elapsed=this.dwell=this.attempts=this.since=0;this.shown=false;
  }
  observe(id:Encounter,dt:number,flags:number,attempt:boolean,ready:boolean){
    if(id!==this.id){this.clear();this.id=id;}
    this.dwell+=dt;
    if((this.since+=dt)>6)this.attempts=0;
    if(attempt){this.attempts++;this.since=0;}
    if(flags&Seen.played)return 0;
    if(this.dwell>.6&&this.attempts>=2&&!(flags&Seen.hint))return Seen.hint;
    if(this.shown)this.elapsed+=dt;
    if(!this.shown&&ready&&this.dwell>=1.05&&!this.attempts&&!(flags&(Seen.show|Seen.started|Seen.hint))){
      this.shown=true;this.elapsed=dt;return Seen.show;
    }
    return 0;
  }
}

