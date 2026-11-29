import type {Vec} from '../../slime/types';
import type {CollisionWorld} from '../../slime/world';

/** Walk an edge using the same capsule, step height and foot support as exploration. */
export function homeEdge(world:CollisionWorld,from:Vec,x:number,z:number,swim=false):Vec|null{
  const dx=x-from[0],dz=z-from[2],steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14));let p=from;
  for(let i=1;i<=steps;i++){
    const X=from[0]+dx*i/steps,Z=from[2]+dz*i/steps;
    const move=world.moveCapsule(p,[X-p[0],0,Z-p[2]]);
    if(Math.hypot(move.position[0]-X,move.position[2]-Z)>.017)return null;
    const h=world.support(X,Z,p[1]+.325,!swim),water=world.fluid(X,Z);
    if(h===null||h< -1.1||(!swim&&water!==null&&water>h+.14)||Math.abs(h-p[1])>.36)return null;
    p=[X,h,Z];
  }
  return p;
}

/** Directed graph of capsule-tested ground connections. Several heights may share a map cell. */
export class HomeRoads{
  private readonly cells=new Map<number,number[]>();
  readonly count:number;
  constructor(private data:Int32Array){
    this.count=data.length/7;
    for(let i=0;i<this.count;i++){
      const k=this.cell(data[7*i],data[7*i+2]),bucket=this.cells.get(k);
      if(bucket)bucket.push(i);else this.cells.set(k,[i]);
    }
  }
  private cell(x:number,z:number){return (x+512)*1024+(z+512);}
  point(i:number):Vec{return [this.data[i*7],this.data[i*7+1]/10000,this.data[i*7+2]];}
  nearby(p:Vec,radius:number):number[]{
    const ranked:{id:number;dist:number}[]=[];
    for(let x=Math.ceil((p[0]-radius)/2)*2;x<=p[0]+radius;x+=2){
      for(let z=Math.ceil((p[2]-radius)/2)*2;z<=p[2]+radius;z+=2){
        for(const id of this.cells.get(this.cell(x,z))??[]){
          const y=this.data[id*7+1]/10000,dist=Math.hypot(x-p[0],(y-p[1])*1.8,z-p[2]);
          if(dist<=radius)ranked.push({id,dist});
        }
      }
    }
    return ranked.sort((a,b)=>a.dist-b.dist).map(n=>n.id);
  }
  *connect(from:number,goals:Set<number>):Generator<void,number[],void>{
    const parent=new Int32Array(this.count).fill(-1),queue=new Int32Array(this.count);let n=1;
    queue[0]=from;parent[from]=from;
    for(let head=0;head<n;head++){
      if((head&511)===0)yield;
      const id=queue[head];
      if(goals.has(id)){
        const result=[id];while(result.at(-1)!==from)result.push(parent[result.at(-1)!]);
        return result.reverse();
      }
      for(let k=3;k<7;k++){
        const next=this.data[id*7+k];if(next<0||parent[next]!==-1)continue;
        parent[next]=id;queue[n++]=next;
      }
    }
    return [];
  }
}
export function harborSegment(world:CollisionWorld,p:Vec,x:number,z:number):Vec|null{
  return homeEdge(world,p,x,z)??(Math.min(p[2],z)>218?homeEdge(world,p,x,z,true):null);
}
