import * as T from 'three';
import type { SlimeCharacter } from '../../slime/character';
import type {CollisionWorld} from '../../slime/world';
import type { Deposit } from '../../slime/contact';
import type { Preset } from '../../game/graphics';
import {SIZE,clamp,key,pawPrint,snowAt,sweep,imprint,recover,fresh,type SnowField,type Track,type Tile} from './field';
import {substrate,type District} from './ground';
import {snowGround,prepareGround} from './receivers';
import {detail,SnowSurface} from './surface';
import {homeSnowEye,islandSnowEye,islandGrassDepth,shadeSand} from './coverage';

type Config={district:District;parent:any;stage?:any;cover:number;preset:Preset;flying:boolean;crunch:(level:number)=>void};
type Stroke={body:Deposit;dx:number;dz:number;time:number;start:number};
// Cull Home's large collision lists before building the snow-only view.
function sampler(w:CollisionWorld,x:number,z:number){
  const d=w.definition;
  if(d.triangles?.length)return snowGround(w);
  const near=(f:{min:number[];max:number[]})=>f.max[0]>=x-42&&f.min[0]<=x+42&&f.max[1]>=z-42&&f.min[1]<=z+42;
  return prepareGround({...d,snow:undefined,indexBoxes:true,fluids:d.fluids?.filter(near),surfaces:d.surfaces.filter(near),
    boxes:d.boxes.filter(b=>{
      const w=b.max[0]-b.min[0],h=b.max[2]-b.min[2],r=84+w+h;
      return Math.abs(b.max[0]+b.min[0]-2*x)<r&&Math.abs(b.max[2]+b.min[2]-2*z)<r;
    })});
}
function snowTile(view:CollisionWorld,d:District,i:number,j:number){
  const tile=substrate(view,d,i,j);
  if(d.id==='sea')shadeSand(tile,view.definition.surfaces);
  return tile;
}
export type AnimalSnow=Pick<SnowRuntime,'depth'|'footstep'>;
type Footfall={x:number;z:number;side:number;time:number};
export class SnowRuntime{
  private feet=new WeakMap<object,Footfall>();
  depth(x:number,z:number,bare:number){
    if(!this.field.cover)return 0;
    const eye=this.surface!.eye.value;
    const fade=clamp((eye.z-Math.hypot(x-eye.x,z-eye.y))/3);
    return fade*fade*(3-2*fade)*snowAt(this.field,x,z,bare);
  }
  // Sample only actual landings. Track distance per actor, never per rendered frame.
  footstep(actor:object,x:number,z:number,size:number){
    if(!this.field.cover)return;
    const eye=this.surface!.eye.value;
    if(Math.hypot(x-eye.x,z-eye.y)>Math.min(11,eye.z-3))return;
    const previous=this.feet.get(actor);
    const dx=x-(previous?.x??x),dz=z-(previous?.z??z),travel=Math.hypot(dx,dz);
    if(!previous||travel>1.5||this.t-previous.time>1.5){
      this.feet.set(actor,{x,z,time:this.t,side:1});return;
    }
    previous.time=this.t;
    if(travel<Math.max(.16,Math.min(.52,size*.39)))return;
    previous.x=x;previous.z=z;previous.side*=-1;
    const ux=dx/travel,uz=dz/travel;
    const r=Math.max(.047,Math.min(.112,size*.105)),offset=previous.side*r*1.35;
    const px=x+uz*offset,pz=z-ux*offset,reach=r*1.3;
    this.pressFoot(px,pz,ux,uz,r,reach);
  }
  // Humanoids do not publish slime-film contacts. Use the animated support
  // foot and the bare floor beneath it, including platforms above snow.
  shoePrint(s:SlimeCharacter,side:number){
    if(!this.field.cover||!s.grounded||s.ridingDeck||s.swimming)return false;
    const [x,y,z]=s.position,[vx,,vz]=s.velocity,speed=Math.hypot(vx,vz);
    const ux=speed>.2?vx/speed:Math.sin(s.yaw),uz=speed>.2?vz/speed:Math.cos(s.yaw);
    let snowy=false;
    for(const foot of side?[side]:[-1,1]){
      const px=x+uz*foot*.115,pz=z-ux*foot*.115;
      const h=s.world.support(px,pz,y,true,true);
      if(h===null||Math.abs(y-h)>.32||snowAt(this.field,px,pz,h)<.003)continue;
      snowy=true;
      this.pressFoot(px,pz,ux,uz,side?.105:.123,.17);
    }
    return snowy;
  }
  private pressFoot(px:number,pz:number,ux:number,uz:number,r:number,reach:number){
    for(let i=Math.floor((px-reach)/SIZE);i<=Math.floor((px+reach)/SIZE);i++){
      for(let j=Math.floor((pz-reach)/SIZE);j<=Math.floor((pz+reach)/SIZE);j++){
        const id=key(i,j),tile=this.field.tiles.get(id);
        if(!tile)continue;
        const track=this.tracks.get(id)??fresh();
        if(!pawPrint(tile,track,px,pz,ux,uz,r,this.t))continue;
        this.tracks.set(id,track);tile.pressure=track.pressure;this.dirty.add(id);
      }
    }
  }
  readonly field:SnowField={cover:0,tiles:new Map()};
  private surface?:SnowSurface;
  private tracks=new Map<number,Track>();
  private strokes=new Map<number,Stroke>();
  private dirty=new Set<number>();
  private missing:number[][]=[];
  private origin='';
  private view?:CollisionWorld;
  private viewX=0;
  private viewZ=0;
  private region='';
  private t=0;
  private lastFall=0;
  private impact=0;
  private epoch=-1;
  private seq=-1;
  private outline?:Deposit;
  private observed=-1;
  private contactX=0;
  private contactZ=0;
  private refill=0;
  private reset=false;
  private invalidateBase=false;
  private pressureTime=0;
  private edits='';
  private lastCheck=-1;
  invalidate(){this.invalidateBase=true;}
  private clearTiles(){
    for(const id of this.field.tiles.keys())this.surface?.release(id);
    this.feet=new WeakMap();
    this.field.tiles.clear();this.dirty.clear();this.missing=[];this.origin='';this.view=undefined;
    this.reset=true;this.invalidateBase=false;
  }
  clear(s:SlimeCharacter){
    if(!this.surface)return;
    if(this.region==='home')homeSnowEye.value.fill(0);
    else {islandSnowEye.value.fill(0);islandGrassDepth.value=0;}
    this.clearTiles();this.surface.dispose();this.surface=undefined;this.strokes.clear();this.tracks.clear();
    this.field.cover=0;this.region='';this.impact=this.lastFall=0;
    this.lastCheck=-1;this.edits='';this.seq=this.epoch=-1;this.outline=undefined;
    if(s.world.definition.snow===this.field){
      delete s.world.definition.snow;s.syncSnow({cover:0,set:[],remove:[],reset:true});
    }
  }
  private stroke(d:Deposit,c:Config,s:SlimeCharacter){
    const [x,y,z]=d.center;
    const h=s.world.support(x,z,y,true,true);
    if(h===null||Math.abs(y-h)>.32||snowAt(this.field,x,z,h)<.002)return;
    const old=this.strokes.get(d.id),prev=old&&this.t-old.time<.32?old:undefined;
    const motion=prev?Math.hypot(x-prev.body.center[0],z-prev.body.center[2]):0;
    const speed=prev?motion/Math.max(.01,this.t-prev.time):0;
    const dx=motion&&prev?(x-prev.body.center[0])/motion:0,dz=motion&&prev?(z-prev.body.center[2])/motion:0;
    const turn=prev?dx*prev.dz-dz*prev.dx:0,impact=d.id?0:this.impact;
    const start=prev&&speed<.2?prev.start:this.t;
    this.strokes.set(d.id,{body:d,dx,dz,time:this.t,start});
    if(!d.id)this.impact=0;
    sweep(prev?.body,d,impact,turn,p=>{
      if(speed<.2&&impact<.1)p.settle=-9+14*clamp((this.t-start)*2.6);
      const r=d.radius+.25;
      for(let i=Math.floor((p.x-r)/SIZE);i<=Math.floor((p.x+r)/SIZE);i++)
        for(let j=Math.floor((p.z-r)/SIZE);j<=Math.floor((p.z+r)/SIZE);j++){
          const id=key(i,j),tile=this.field.tiles.get(id);
          if(!tile)continue;
          let track=this.tracks.get(id);
          if(!track){track=fresh();this.tracks.set(id,track);}
          if(imprint(tile,track,p,this.t)){
            tile.pressure=track.pressure;this.dirty.add(id);
          }
        }
      if(p.x===x&&p.z===z&&(impact>.15||speed>1)&&this.t-this.pressureTime>.045){
        this.surface?.spray(p,speed);this.pressureTime=this.t;
      }
    });
    // Keep snow compression on impact, not a boot crunch every few metres.
    if(!d.id&&impact>.18){
      c.crunch(Math.min(.42,.08+impact*.32+speed*.012+(y-h)*.4));
    }
  }
  tick(s:SlimeCharacter,dt:number,c:Config){
    if(c.cover<.024){this.clear(s);return;}
    const [x,,z]=s.position,w=s.world,def=w.definition;
    if(this.region!==c.district.id||this.surface?.parent!==c.parent)this.clear(s);
    if(!this.surface){
      this.region=c.district.id;
      this.surface=new SnowSurface(c.stage?.T??T,c.parent,c.stage);
      // Match the undisturbed lawn depths in ground.ts. Outer islands with
      // a grass mask evaluate their varying depth at each root instead.
      islandGrassDepth.value=this.region==='crystal-palace'?.136:this.region==='cliff-house'?.154:
        this.region==='cangque'?.165:0;
      this.reset=true;
    }
    this.t+=dt;
    const f=this.field,oldCover=f.cover;
    this.surface.cover.value=f.cover=Math.round(c.cover*500)/500;
    if(def.snow!==f){
      def.snow=f;this.reset=true;this.view=undefined;
      for(const id of f.tiles.keys())this.dirty.add(id);
    }
    // Magic edits mutate the original dictionary in place. Rebuild only the
    // changed columns and their neighbours, preserving the rest of the trail.
    if(this.t-this.lastCheck>.15){
      this.lastCheck=this.t;
      const magic=def.magicFloor;
      const edits=magic?JSON.stringify(magic):'';
      if(this.edits!==edits){
        const old=this.edits?JSON.parse(this.edits):undefined;
        const changed=new Set<string>();
        for(const kind of ['pits','ice'] as const){
          const before=old?.[kind]??{},after=magic?.[kind]??{};
          for(const value of [...Object.keys(before),...Object.keys(after)])
            if(before[value]!==after[Number(value)])changed.add(value);
        }
        for(const value of changed){
          const k=Number(value);
          const q=Math.floor(k/8192),px=k-q*8192-4096,pz=q-4096;
          for(let i=Math.floor((px-1.3)/SIZE);i<=Math.floor((px+1.3)/SIZE);i++)
            for(let j=Math.floor((pz-1.3)/SIZE);j<=Math.floor((pz+1.3)/SIZE);j++){
              const id=key(i,j);
              if(!f.tiles.has(id))continue;
              const tile=snowTile(this.view??w,c.district,i,j),previous=f.tiles.get(id)!;
              // Do not project an old track onto a newly conjured platform.
              if(tile.floor.some((h,k)=>Math.abs(h-previous.floor[k])>.105))this.tracks.delete(id);
              tile.pressure=this.tracks.get(id)?.pressure;
              this.surface.release(id);f.tiles.set(id,tile);this.dirty.add(id);
            }
        }
        this.edits=edits;
      }
    }
    if(this.invalidateBase)this.clearTiles();
    const radius=detail[c.preset][0],u=Math.floor(x/SIZE),v=Math.floor(z/SIZE);
    this.surface.eye.value.set(x,z,radius+3);
    if(!c.stage)this.surface.eye.value.toArray(this.region==='home'?homeSnowEye.value:islandSnowEye.value);
    const origin=[u,v,radius].join('/'),remove:number[]=[];
    if(origin!==this.origin){
      this.origin=origin;this.missing=[];
      for(const [id,b] of f.tiles)if(Math.hypot(b.x-u,b.z-v)*SIZE>radius+5){
        f.tiles.delete(id);this.surface.release(id);remove.push(id);this.dirty.delete(id);
      }
      const n=Math.ceil((radius+4)/SIZE);
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
        const distance=Math.hypot(i,j);
        if(distance*SIZE>radius+4)continue;
        const id=key(u+i,v+j);
        if(!f.tiles.has(id))this.missing.push([u+i,v+j,distance]);
        else if(f.tiles.get(id)?.pressure)this.dirty.add(id);
      }
      this.missing.sort((a,b)=>b[2]-a[2]);
    }
    if(this.missing.length){
      if(!this.view||Math.hypot(x-this.viewX,z-this.viewZ)>12){
        this.view=sampler(w,x,z);this.viewX=x;this.viewZ=z;
      }
      for(let k=0;this.missing.length&&(k<4||this.missing.at(-1)![2]<1.5);k++){
        const [i,j]=this.missing.pop()!,id=key(i,j),tile=snowTile(this.view,c.district,i,j);
        tile.pressure=this.tracks.get(id)?.pressure;f.tiles.set(id,tile);this.dirty.add(id);
      }
    }
    if(this.t>=this.refill){
      this.refill=this.t+1;
      for(const [id,track] of this.tracks){
        if(this.t>=track.expires){
          this.tracks.delete(id);
          const b=f.tiles.get(id);if(b){b.pressure=undefined;this.dirty.add(id);}
        }else if(recover(track,this.t)&&f.tiles.has(id))this.dirty.add(id);
      }
    }
    const film=s.decals;
    if(film.snowEpoch!==this.epoch){this.epoch=film.snowEpoch;this.strokes.clear();this.impact=this.lastFall=0;this.outline=undefined;}
    const airborne=c.flying||s.swimming||s.submerged||s.inputLock||s.cling||s.ridingDeck||s.humanoid;
    if(!s.grounded||airborne){this.lastFall=Math.max(this.lastFall,-s.velocity[1]);this.strokes.delete(0);this.outline=undefined;}
    else if(this.lastFall){this.impact=clamp((this.lastFall-1.3)/6);this.lastFall=0;}
    if(this.seq!==film.snowSequence){
      this.seq=film.snowSequence;
      for(const d of film.snowContacts){
        if(!d.id){
          if(!airborne&&s.grounded){
            this.outline=d;this.observed=this.t;
            const [ox,,oz]=s.surfaceOffset();
            this.contactX=d.center[0]+ox-x;
            this.contactZ=d.center[2]+oz-z;
          }
          continue;
        }
        // A landed clone can be beyond the camera's detail ring. Store its
        // impression immediately so approaching it does not create a new track.
        const [cx,,cz]=d.center;
        if(this.view&&Math.hypot(cx-x,cz-z)<30){
          const reach=d.radius+.24;
          for(let i=Math.floor((cx-reach)/SIZE);i<=Math.floor((cx+reach)/SIZE);i++)
            for(let j=Math.floor((cz-reach)/SIZE);j<=Math.floor((cz+reach)/SIZE);j++){
              const id=key(i,j);
              if(f.tiles.has(id))continue;
              const b=substrate(this.view,c.district,i,j);
              b.pressure=this.tracks.get(id)?.pressure;f.tiles.set(id,b);this.dirty.add(id);
            }
        }
        if(!c.flying)this.stroke(d,c,s);
      }
      for(const [id,stroke] of this.strokes)if(this.t-stroke.time>.32)this.strokes.delete(id);
    }
    // Store the contact relative to the controller when its own mesh arrives.
    // Empty worker frames advance the render anchor but must not pin a still
    // grounded contour to the old world position. Airborne frames break it.
    if(this.outline&&!airborne&&s.grounded&&this.t-this.observed<.55){
      const d=this.outline,px=x+this.contactX,pz=z+this.contactZ;
      const y=w.support(px,pz,s.position[1],true);
      if(y!==null&&Math.abs(y-s.position[1])<.26)
        this.stroke({...d,center:[px,y,pz]},c,s);
    }
    this.surface.animate(dt);
    if(this.dirty.size||remove.length||this.reset||f.cover!==oldCover){
      const set:Tile[]=[];
      for(const id of this.dirty){
        const b=f.tiles.get(id)!;
        this.surface.draw(id,b,c.preset);set.push(b);
      }
      s.syncSnow({cover:f.cover,set,remove,reset:this.reset});this.dirty.clear();this.reset=false;
    }
  }
}
