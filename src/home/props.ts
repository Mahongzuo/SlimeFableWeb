import type {DailySpot} from '../game/home-rewards';
import {Vec, distance} from '../slime/types';
import {plazaCenter, ShardSpot} from './layout';
import {buildHistoryLectern} from './history-book-art';

/** The history book at the centre of the six doors. */
export class Lectern {
  readonly position: Vec = [...plazaCenter];
  private readonly art=buildHistoryLectern();
  constructor(ctx: any) {
    const g=this.art.group;
    g.name='history-lectern';g.userData.skipHeightBake=true;
    g.position.fromArray(plazaCenter);g.rotation.y=-Math.PI/2;
    ctx.scene.add(g);
  }
  update(t:number){this.art.update(t);}
}
interface Shard {spot: ShardSpot; group: any; base: number; taken: boolean; fade: number}
/** Twelve collectible time shards hidden around the harbour; ids persist in the save. */
export class Shards {
  readonly list: Shard[] = []; onCollect?: (spot: ShardSpot, count: number) => void;
  private geo:any;private mat:any;
  constructor(private ctx:any){
    this.geo=new ctx.THREE.OctahedronGeometry(.17,0);
    this.mat=ctx.mats.toon(0xf2c14e,{emissive:0xf2a33a,emissiveIntensity:.45});
  }
  arrange(spots:DailySpot[],taken:string[]){
    const {ctx}=this;
    for(const item of this.list)item.group.visible=false;
    spots.forEach((spot,i)=>{
      let item=this.list[i];
      if(!item){
        const group=new ctx.THREE.Group(),gem=new ctx.THREE.Mesh(this.geo,this.mat);
        gem.scale.set(1,1.5,1);group.add(gem,ctx.mats.glowSprite(0xf7d77a,1,.5));ctx.scene.add(group);
        item=this.list[i]={group,spot,base:0,taken:false,fade:1};
      }
      item.spot=spot;item.base=spot.y+.58;item.taken=taken.includes(spot.id);item.fade=item.taken?0:1;
      item.group.name='time-shard-'+spot.id;item.group.scale.setScalar(1);
      item.group.position.set(spot.x,item.base,spot.z);item.group.visible=!item.taken;
    });
    for(const unused of this.list.splice(spots.length))unused.group.removeFromParent();
  }
  get count() { return this.list.filter(s => s.taken).length; }
  update(t: number, dt: number, body: Vec) {
    for (const s of this.list) {
      if (s.taken) { if (s.fade > 0) { s.fade = Math.max(0, s.fade - dt * 2.5); s.group.position.y += dt * 2.2; s.group.scale.setScalar(.4 + s.fade); if (!s.fade) s.group.visible = false; } continue; }
      s.group.position.y = s.base + Math.sin(t * 2 + s.spot.x) * .08; s.group.rotation.y = t * 1.4;
      const p: Vec = [s.spot.x, s.group.position.y - .35, s.spot.z];
      if (distance(p, body) < .85) { s.taken = true; this.onCollect?.(s.spot, this.count); }
    }
  }
}
