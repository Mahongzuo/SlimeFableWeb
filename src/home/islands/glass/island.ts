import {register} from './holiday/mount';
import {furniture} from './holiday/craft';
import {landscape} from './botany';
import {lawns} from './lawns';
import {guests} from './guests';
import * as T from 'three';
import {SEA_LEVEL} from '../../layout';
import type {GroundSurface,FluidVolume} from '../../../slime/world';
import type {Vec} from '../../../slime/types';
import {Build} from './build';
import {coast,bedHeight} from './coast';
import {glassMaps,palace,cliff} from './sites';
import {palaceHall} from './palace';
import {cliffHouse} from './baths';
import {reef} from './reef';

export class GlassIsland{
  private build?:Build;
  private distance=Infinity;
  constructor(readonly map:typeof glassMaps[number],private scene:T.Scene,private ctx:any){}
  get boxes(){return this.build?.boxes??[];}
  get hasTerrain(){return !!this.build;}
  update(x:number,z:number){
    const [cx,cz]=this.map.center;
    this.distance=Math.hypot(x-cx,z-cz);
    if(this.distance>690&&this.build){this.clear();return true;}
    if(this.distance>=580||this.build)return false;
    const b=this.build=new Build(this.map.id,this.ctx);
    coast(b);
    if(this.map.id===palace)palaceHall(b);else cliffHouse(b);
    if(b.ctx&&this.map.id===cliff)guests(b);
    landscape(b);lawns(b,this.scene);reef(b);furniture(b);register(b);b.finish();this.scene.add(b.root);
    return true;
  }
  animate(t:number,p:Vec){
    if(!this.build||this.distance>360)return;
    const [cx,cz]=this.map.center;
    this.build.viewer[0]=p[0]-cx;this.build.viewer[1]=p[1];this.build.viewer[2]=p[2]-cz;
    for(const fn of this.build.animate)fn(t);
  }
  onSlide([x,y,z]:Vec){
    if(!this.build||this.map.id!==cliff)return false;
    x-=this.map.center[0];z-=this.map.center[1];
    const surface=SEA_LEVEL+11.5-(z+14)*8.04/21;
    return Math.abs(x+44)<1.15&&z>=-14&&z<6.8&&Math.abs(y-surface)<.48;
  }
  bed(x:number,z:number){
    x-=this.map.center[0];z-=this.map.center[1];
    if(Math.max(Math.abs(x),Math.abs(z))>180)return;
    if(Math.abs(x)<6&&z>67&&z<=111)return SEA_LEVEL+(z<84?2.57-(z-67)*1.47/17:z<105?1.1:1.1-(z-105)*2.05/6);
    return SEA_LEVEL+bedHeight(this.map.id,x,z)-Math.max(0,Math.max(Math.abs(x),Math.abs(z))-160)*6;
  }
  cityFloor(x:number,z:number){return this.bed(x,z);}
  readyAt(x:number,z:number){return !!this.build&&this.bed(x,z)!>SEA_LEVEL;}
  sceneReady(x:number,z:number){
    if(!this.readyAt(x,z)||!this.build)return false;
    const u=this.build.root.userData;
    if(u.gardenReady===false||u.nurseryReady===false)return false;
    if(this.map.id===palace&&(u.palaceReady===false||u.palaceLightReady===false))return false;
    return true;
  }
  loadingProgress(){
    if(!this.build)return 0.1;
    const u=this.build.root.userData;
    const flags=[u.gardenReady!==false,u.nurseryReady!==false];
    if(this.map.id===palace)flags.push(u.palaceReady!==false,u.palaceLightReady!==false);
    return 0.25+0.75*(flags.filter(Boolean).length/flags.length);
  }
  inlandLevel(x:number,z:number){
    return this.build?.fluids.find(v=>x>=v.min[0]&&x<=v.max[0]&&z>=v.min[1]&&z<=v.max[1])?.level;
  }
  hullObstacle(x:number,z:number){
    return this.boxes.some(b=>b.min[1]<SEA_LEVEL+2.2&&b.max[1]>SEA_LEVEL-.88&&x>b.min[0]-.7&&x<b.max[0]+.7&&z>b.min[2]-.7&&z<b.max[2]+.7);
  }
  restorePoint(x:number,z:number){
    const y=this.bed(x,z);if(y===undefined)return;
    if(y<SEA_LEVEL-.88&&!this.hullObstacle(x,z))return null;
    return {x:this.map.center[0]+this.map.berth[0],z:this.map.center[1]+this.map.berth[1]};
  }
  extend(surfaces:GroundSurface[],fluids:FluidVolume[]){
    if(!this.build)return;
    surfaces.push(...this.build.ground);fluids.unshift(...this.build.fluids);
  }
  clear(){this.build?.dispose();this.build=undefined;}
}
