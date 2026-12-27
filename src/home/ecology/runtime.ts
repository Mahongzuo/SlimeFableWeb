import {nearby} from '../../audio/close-wildlife';
import {fixedHabitat,habitat,perchPose} from './guest-habitat';
import {activeAnimal,field,fieldHint} from './seasons';
import {L,tx} from '../../i18n/locale';
import {beijingDay} from '../../life/clock';
import {mobile} from '../../game/mobile';
import {hasPortrait} from '../../art/living/catalog';
import {prepareStream} from '../render/stream-warmup';
import * as T from 'three';
import type {Box,Vec} from '../../slime/types';
import {record, type LifeData} from '../../life/state';
import {changeShells} from '../../life/shell-wallet';
import {addHomeXp} from '../../life/unlocks';
import {recordRoutineAction} from '../../life/daily-routine';
import {LAKE, inland, lakeEdge} from '../../world/map';
import {SEA_LEVEL} from '../layout';
import {riverLevel, riverDistance, valleyHeight} from '../waterway';
import {formatCompassBearing} from '../voyage-controls';
import {ecologyById, ecologyCatalog, ecologyLogKey, ecologyPoint, ecologySeen, ecologyZones, trackEcology,
  trackedEcology, type EcologyPoint, type EcologySpecies} from './catalog';
import {EcologyModels, type EcologyModel} from './models';
import {EcologyObstacles, type AnimalEnvelope} from './obstacles';
import {AnimalNavigation,animalYaw} from '../animal-navigation';
import {waterBirdDraft} from '../ranch-models';
import {FourBehavior,wrapAngle} from './four-behavior';

interface EcologyHost {
  scene:T.Scene;
  camera:T.Camera;
  life:LifeData;
  ground:(x:number,z:number)=>number|undefined;
  snow?: import('../../world/snow/runtime').AnimalSnow;
  terrain?:(x:number,z:number)=>number|null;
  bed:(x:number,z:number)=>number;
  isSea:(x:number,z:number)=>boolean;
  obstacles?:(x:number,z:number)=>Iterable<Box>;
  seed?:number;
  save:()=>void;
  toast:(message:string,ms?:number)=>void;
}
type Station = {species:EcologySpecies; point:EcologyPoint; phase:number};
type Anchor = {x:number;y:number;z:number};
interface Sighting {
  behavior?:FourBehavior;
  support?:ReturnType<typeof habitat>;
  companions?:FourBehavior[];
  previous?:Sighting;
  station:Station; anchor:Anchor; models:EcologyModel[]; group:T.Group;
  far:boolean; pending:boolean; elapsed:number; visibleFor:number;
}
const nearWater=(p:EcologyPoint)=>p.water==='lake'?LAKE.level:p.water==='river'?riverLevel:SEA_LEVEL;
const stationOffsets=[[0,0],[2,0],[-2,0],[0,2],[0,-2],[4,0],[-4,0],[0,4],[0,-4],[5,4],[-5,4],[5,-4],[-5,-4],[9,0],[-9,0],[0,9],[0,-9],[13,9],[-13,9],[13,-9],[-13,-9],[20,0],[-20,0],[0,20],[0,-20]];
const dryIsland=(s:EcologySpecies)=>s.zone==='mudflat'||s.zone==='cangque'||s.zone==='four'||s.zone==='atlantis';
export function ecologySpawnDistance(s:EcologySpecies) {
  return s.zone==='lane'&&s.length>=4?34:s.length>=4?26:21;
}

type EcologyGround=Pick<EcologyHost,'ground'|'bed'|'isSea'|'terrain'>;
export function ecologyStationFloor(s:EcologySpecies,p:EcologyPoint,x:number,z:number,world:EcologyGround) {
  if(s.zone==='mudflat'){
    const bed=world.ground(x,z);
    return bed!==undefined&&bed<SEA_LEVEL+.03?SEA_LEVEL+.18:undefined;
  }
  if(p.water==='lake')return lakeEdge(x,z)<.96?inland(x,z):undefined;
  if(p.water==='river')return riverDistance(x,z)<1.8?valleyHeight(x,z):undefined;
  if(p.water==='ocean'){
    if(!world.isSea(x,z))return undefined;
    return s.zone==='reef'||s.zone==='tide'?world.ground(x,z):world.bed(x,z);
  }
  return dryIsland(s)?world.ground(x,z):world.terrain?.(x,z)??inland(x,z);
}

export function resolveEcologyAnchor(s:EcologySpecies,p:EcologyPoint,world:EcologyGround):Anchor|undefined {
  const surface=nearWater(p), bottom=s.motion==='bottom';
  for(const [dx,dz] of stationOffsets){
    const x=p.x+dx,z=p.z+dz;
    if(s.zone==='mudflat'&&(dx||dz))continue;
    const floor=ecologyStationFloor(s,p,x,z,world);
    if(floor===undefined||!Number.isFinite(floor))continue;
    const radius=Math.min(3,Math.max(.45,s.length*.31));
    if(!p.water){
      if(s.id==='little-egret'&&lakeEdge(x,z)>1.03)continue;
      if(floor<SEA_LEVEL+(s.id==='little-egret'?-.28:.12))continue;
      const sides=[[x+radius,z],[x-radius,z],[x,z+radius],[x,z-radius]];
      if(sides.some(([a,b])=>{
        const adjacent=ecologyStationFloor(s,p,a,b,world);
        return adjacent===undefined||Math.abs(adjacent-floor)>Math.max(.36,s.length*.19);
      }))continue;
      return {x,y:floor,z};
    }
    const minimum=Math.min(4.8,Math.max(.31,s.length*.48));
    const surrounding=[[x+radius,z],[x-radius,z],[x,z+radius],[x,z-radius]];
    if(surface-floor<minimum||surrounding.some(([a,b])=>{
      const y=ecologyStationFloor(s,p,a,b,world);
      return y===undefined||surface-y<minimum*.82;
    }))continue;
    if(bottom){
      if(surface-floor>(s.zone==='deep'?46:14)||surrounding.some(([a,b])=>
        Math.abs(ecologyStationFloor(s,p,a,b,world)!-floor)>Math.max(.6,s.length*.42)))continue;
      return {x,y:floor+.025,z};
    }
    const y=s.motion==='float'?surface-(s.kind==='guest'?s.length*.212:waterBirdDraft[s.id]?s.length*waterBirdDraft[s.id]:.055):Math.max(floor+Math.max(.26,s.length*.28),surface-p.depth);
    return {x,y,z};
  }
  return undefined;
}

export class ArchipelagoEcology {
  readonly root=new T.Group();
  private modelPool=new EcologyModels();
  private readonly stations:Station[];
  private readonly stationById:Map<string,Station>;
  private readonly obstacles=new EcologyObstacles();
  private active=new Map<string,Sighting>();
  private readonly chaser:HTMLElement;
  private readonly chaserText:HTMLElement;
  private readonly button:HTMLButtonElement;
  private readonly look=new T.Vector3();
  private readonly normal=new T.Vector3();
  private readonly projected=new T.Vector3();
  private readonly lastCamera=new T.Vector3();
  private failed=new Map<string,number>();
  private lastScan=-Infinity;
  private conditions='';
  private revisit=false;
  private lastTrim=-Infinity;
  private stopped=false;
  private generation=0;
  private lastPosition:Vec|null=null;

  constructor(private host:EcologyHost) {
    this.stations=ecologyCatalog.map((species,index)=>{
      const point=ecologyPoint(species,host.seed);
      return {species,point,phase:(index*.683+point.heading)%8};
    });
    this.stationById=new Map(this.stations.map(station=>[station.species.id,station]));
    this.root.name='archipelago-ecology';
    host.scene.add(this.root);
    this.chaser=document.createElement('aside');
    this.chaser.className='ecology-chaser';this.chaser.hidden=true;
    this.chaserText=document.createElement('span');
    this.button=document.createElement('button');this.button.type='button';this.button.textContent='×';
    this.button.setAttribute('aria-label','取消动物追踪');
    this.button.addEventListener('click',()=>{
      trackEcology(null);this.chaser.hidden=true;
    });
    this.chaser.append(this.chaserText,this.button);document.body.append(this.chaser);
  }
  private remove(id:string) {
    const sighting=this.active.get(id);
    if(!sighting)return;
    this.active.delete(id);
    this.release(sighting);
  }
  private release(sighting:Sighting){
    if(sighting.previous)this.release(sighting.previous);
    sighting.group.removeFromParent();
    sighting.support?.dispose();
    for(const model of sighting.models)model.dispose();
  }
  private begin(station:Station,anchor:Anchor,far:boolean,time:number,schoolSize:number) {
    const {species}=station, generation=this.generation,group=new T.Group();
    group.name='ecology-'+species.id;group.userData.species=species.id;
    const sighting:Sighting={station,anchor,far,group,models:[],pending:true,elapsed:0,visibleFor:0,previous:this.active.get(species.id)};
    this.active.set(species.id,sighting);
    const count=species.motion==='school'||species.id==='greylag-goose'?schoolSize:
      species.id==='long-tailed-tit'||species.id==='spot-billed-duck'?2:1;
    Promise.allSettled(Array.from({length:count},
      (_,i)=>this.modelPool.create(species,far,station.phase+i*.77))).then(results=>{
      const models=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
      if(!activeAnimal(species.id)||this.stopped||generation!==this.generation||this.active.get(species.id)!==sighting||models.length!==results.length){
        models.forEach(model=>model.dispose());
        if(this.active.get(species.id)===sighting){
          this.remove(species.id);this.failed.set(species.id,time+8);
        }
        return;
      }
      if(models.some(m=>m.substitute))this.failed.set(species.id,time+8)
      Object.assign(sighting,{models});
      for(const model of models){model.root.visible=false;group.add(model.root);}
      if(fixedHabitat(species.id)){
        const support=sighting.support=habitat(species.id,station.phase);
        support.root.position.set(anchor.x,anchor.y,anchor.z);
        support.root.visible=false;
        group.add(support.root);
      }
      this.root.add(group);
      const ready=()=>{
        if(this.active.get(species.id)!==sighting||!activeAnimal(species.id))return;
        if(species.kind==='guest'||species.zone==='four'||species.zone==='tide'||species.motion==='land'||species.motion==='hop'||waterBirdDraft[species.id]){
          const old=sighting.previous?.models[0], model=models[0];
          sighting.behavior=sighting.previous?.behavior??new FourBehavior(species,anchor,station.phase);
          if(count>1)sighting.companions=models.map((_,i)=>new FourBehavior(species,anchor,station.phase+i*.77));
          if(species.motion==='bottom')model.root.rotation.order='YXZ';
          if(old){
            model.root.position.copy(old.root.position);
            model.root.rotation.copy(old.root.rotation);
            model.root.visible=old.root.visible;
            model.navigation=old.navigation;
            sighting.visibleFor=sighting.previous!.visibleFor;
          }else model.root.rotation.y=station.point.heading;
          model.update(0,time,false,sighting.behavior);
        }
        sighting.pending=false;
      };
      // These local rigs have one shared shader, no images and no asynchronous GLTF.
      if(species.kind==='guest')ready();
      else prepareStream(group,ready);
    });
  }
  private scan(t:number,pos:Vec,quality:number) {
    const [x,y,z]=pos,tracking=trackedEcology();
    this.obstacles.reset(this.host.obstacles?.(x,z)??[],x,z,67);
    let pending=0;
    const cap=quality<.5?7:quality<.85?10:13;
    const nearby=this.stations.flatMap(station=>{
      const {point,species}=station;
      const d=Math.hypot(point.x-x,point.z-z);
      const max=ecologySpawnDistance(species);
      const surface=nearWater(point);
      if(d>max+21||!activeAnimal(species.id))return [];
      if(point.water==='ocean'&&(y<surface-8||species.zone==='deep')&&species.motion!=='bottom'&&
        Math.abs(y-(surface-point.depth))>13)return [];
      if(species.zone==='deep'&&y>surface-3.5)return [];
      return [{station,weight:d-(tracking===species.id?70:0)-(this.active.has(species.id)?4:0)}];
    }).sort((a,b)=>a.weight-b.weight);
    const desired=new Set<string>();
    for(const {station} of nearby){
      if(desired.size>=cap)break;
      const s=station.species;
      const old=this.active.get(s.id);
      // Keep an available stand-in in the normal distance budget during retry backoff.
      const waiting=(this.failed.get(s.id)??-Infinity)>t;
      if(waiting&&!old)continue;
      let anchor=old?.anchor??resolveEcologyAnchor(s,station.point,this.host)??
        resolveEcologyAnchor(s,ecologyPoint(s),this.host);
      if(!anchor)continue;
      if(fixedHabitat(s.id)&&s.zone!=='mudflat'){
        const body={radius:s.id==='barn-swallow'?1.05:.86,bottom:.07,top:s.motion==='fly'?2.1:.72};
        const blocked=({x,y,z}:Anchor)=>this.obstacles.blocked([x,y,z],[x,y,z],body);
        if(blocked(anchor)){
          anchor=undefined;
          for(const [dx,dz] of stationOffsets.slice(1,13)){
            const p=station.point;
            const candidate=resolveEcologyAnchor(s,{...p,x:p.x+dx,z:p.z+dz},this.host);
            if(candidate&&!blocked(candidate)){anchor=candidate;break;}
          }
          if(old)this.remove(s.id);
          if(!anchor)continue;
        }
      }
      const actualDistance=Math.hypot(anchor.x-x,anchor.y-y,anchor.z-z);
      if(actualDistance>ecologySpawnDistance(s)+(old?7:0))continue;
      if(station.point.water&&Math.abs(y-anchor.y)>Math.max(12,s.length*2.1))continue;
      desired.add(s.id);
      const canFar=s.kind==='guest'||hasPortrait(s.id)||s.motion==='school'||!!s.far;
      const far=canFar&&tracking!==s.id&&actualDistance>(old?.far?13:17)*Math.max(1,Math.sqrt(s.length/2));
      if(old?.pending&&old.anchor===anchor){pending++;continue;}
      if(waiting||old&&old.anchor===anchor&&old.far===far&&!old.models.some(m=>m.substitute))continue;
      if(pending>=(mobile?1:3))continue;
      // Keep the previous animal visible while its replacement links.
      pending++;
      this.begin(station,anchor,far,t,quality<.5?2:3);
    }
    for(const id of this.active.keys())if(!desired.has(id))this.remove(id);
    if(t-this.lastTrim>4){this.lastTrim=t;this.modelPool.trim();}
    const wanted=tracking?ecologyById.get(tracking):undefined;
    this.chaser.hidden=!wanted;
    if(wanted&&!activeAnimal(wanted.id)){
      this.chaserText.textContent=tx(wanted.name)+' · '+fieldHint(wanted.id);
    }else if(wanted){
      const p=this.active.get(wanted.id)?.anchor??this.stationById.get(wanted.id)!.point;
      this.host.camera.getWorldDirection(this.look);
      const bearing=formatCompassBearing(x,z,Math.atan2(this.look.x,this.look.z),p.x,p.z);
      const distance=Math.hypot(x-p.x,z-p.z);
      const depth='y' in p?Math.max(0,SEA_LEVEL-p.y):p.depth;
      const hint=depth>1.7&&ecologyPoint(wanted).water==='ocean'?(' · 约 '+Math.round(depth)+' 米深'):'';
      this.chaserText.textContent=`${tx(wanted.name)} · ${bearing.label}${distance>10?'':' · 留意视野'}${hint}`;
    }
  }

  private clearance(station:Station,anchor:Anchor,preferred:Vec,model:EcologyModel,body:AnimalEnvelope,player:Vec) {
    const candidates=[[preferred[0],preferred[2]],...stationOffsets.map(([dx,dz])=>[anchor.x+dx,anchor.z+dz])];
    if(station.species.id==='little-egret'){
      const angle=Math.atan2((anchor.z-LAKE.center[1])/LAKE.rz,(anchor.x-LAKE.center[0])/LAKE.rx);
      for(const offset of [.05,-.05,.1,-.1,.15,-.15])candidates.push([LAKE.center[0]+LAKE.rx*.92*Math.cos(angle+offset),LAKE.center[1]+LAKE.rz*.92*Math.sin(angle+offset)]);
    }
    for(const [x,z] of candidates){
      const target=this.positionAt(station,anchor,model,x,z,preferred[1]);
      if(target&&Math.hypot(target[0]-player[0],target[1]-player[1],target[2]-player[2])<=ecologySpawnDistance(station.species)+2&&
        !this.obstacles.blocked(target,target,body))return target;
    }
    return undefined;
  }

  private positionAt(station:Station,anchor:Anchor,model:EcologyModel,x:number,z:number,y:number):Vec|undefined {
    const {species:s,point}=station, floor=ecologyStationFloor(s,point,x,z,this.host);
    if(floor===undefined)return undefined;
    if(s.id==='little-egret'&&(floor>LAKE.level+.075||floor<LAKE.level-.252))return undefined;
    if(!point.water||s.motion==='bottom'){
      const foot=s.motion!=='fly',room=Math.max(.46,s.length*.20);
      if(Math.abs(floor-anchor.y)>room||!point.water&&floor<SEA_LEVEL+(s.id==='little-egret'?-.28:.12))return undefined;
      if(foot){
        const r=Math.max(.12,Math.min(2.4,model.radius*.65));
        for(const [px,pz] of [[x+r,z],[x-r,z],[x,z+r],[x,z-r]]){
          const adjacent=ecologyStationFloor(s,point,px,pz,this.host);
          if(adjacent===undefined||Math.abs(adjacent-floor)>room||!point.water&&adjacent<SEA_LEVEL+(s.id==='little-egret'?-.42:.07))return undefined;
        }
      }
      const lift=s.motion==='fly'||s.motion==='hop'?Math.max(0,y-anchor.y):0;
      const depth=foot&&!point.water?this.host.snow?.depth(x,z,floor)??0:0;
      return [x,floor+depth+lift+(s.zone==='tide'?.004:point.water?.035:0),z];
    }
    const surface=nearWater(point), floorClearance=model.height*(s.motion==='float'?.10:.55);
    if(s.motion==='float'||s.motion==='whale')return floor+floorClearance<y?[x,y,z]:undefined;
    const max=surface-model.height*.26, min=floor+Math.max(.14,floorClearance);
    return min<=max?[x,Math.max(min,Math.min(y,max)),z]:undefined;
  }

  private advance(station:Station,anchor:Anchor,model:EcologyModel,aim:Vec,dt:number,player:Vec,motion?:FourBehavior) {
    const root=model.root,s=station.species,centered=!!station.point.water&&s.motion!=='float'&&s.motion!=='bottom';
    const body:AnimalEnvelope={radius:model.radius+.07,bottom:centered?-model.height*.57:.035,
      top:Math.max(.09,model.height*(centered?.59:1.1))};
    const from:Vec=root.position.toArray();
    if(root.visible&&this.obstacles.blocked(from,from,body)){
      root.visible=false;
      model.navigation.reset();
      model.recoverIn=.48;
      return false;
    }
    if(!root.visible){
      model.recoverIn-=dt;
      if(model.recoverIn>0)return false;
      const clear=this.clearance(station,anchor,motion?[anchor.x,aim[1],anchor.z]:aim,model,body,player);
      root.visible=!!clear;
      if(clear)root.position.fromArray(clear);
      model.recoverIn=.48;
      return false;
    }
    const speed=motion?.speed??Math.max(.30,Math.min(7,s.length*(s.motion==='fly'?3.1:1.42)));
    const ground=(!station.point.water||s.motion==='bottom')&&s.motion!=='fly';
    const probe=(x:number,z:number)=>{
      if(Math.hypot(x-anchor.x,z-anchor.z)>21)return;
      const to=this.positionAt(station,anchor,model,x,z,aim[1]);
      if(!to||this.obstacles.blocked(from,to,body))return;
      if(ground){
        const rise=Math.max(.28,s.length*.28);
        if(Math.abs(to[1]-from[1])>rise)return;
        if(Math.hypot(x-from[0],z-from[2])>.55){
          const mid=this.positionAt(station,anchor,model,(x+from[0])*.5,(z+from[2])*.5,aim[1]);
          if(!mid||Math.abs(mid[1]-from[1])>rise)return;
        }
      }
      return to;
    };
    const to=model.navigation.advance(from,[aim[0],aim[2]],speed,dt,Math.max(.09,Math.min(.43,s.length*.1)),probe);
    if(to){
      const yaw=Math.atan2(to[0]-from[0],to[2]-from[2])+(s.id==='fiddler-crab'?Math.PI/2:0);
      if(motion){
        const delta=wrapAngle(yaw-root.rotation.y), limit=(s.length>2.5?1.65:3.3)*Math.min(dt,.055);
        root.rotation.y+=Math.max(-limit,Math.min(limit,delta));
        const tolerance=s.zone==='four'||s.zone==='tide' ? .48 : .23;
        if(Math.abs(delta)>tolerance){
          if(s.motion!=='fly')return false;
          const step=speed*Math.min(dt,.055);
          const arc=probe(from[0]+Math.sin(root.rotation.y)*step,from[2]+Math.cos(root.rotation.y)*step);
          if(!arc)return false;
          root.position.fromArray(arc);
          return true;
        }
      }else root.rotation.y=animalYaw(root.rotation.y,yaw,dt);
      root.position.fromArray(to);
      return true;
    }
    const atRest=this.positionAt(station,anchor,model,from[0],from[2],s.motion==='hop'?anchor.y:aim[1]);
    if(!atRest){
      root.visible=false;
      model.navigation.reset();
      model.recoverIn=.48;
    }else{
      if(!ground||s.motion==='hop')atRest[1]=from[1]+(atRest[1]-from[1])*Math.min(1,dt*7);
      if(!this.obstacles.blocked(from,atRest,body))root.position.fromArray(atRest);
    }
    return false;
  }

  private pose(sighting:Sighting,dt:number,t:number,pos:Vec) {
    const {station,anchor,models}=sighting,{species:s,point,phase}=station;
    const pace=s.motion==='fly'?.60:s.motion==='school'?.92:s.motion==='bottom'?.31:s.motion==='whale'?.26:.47;
    const cycle=t*pace+phase;
    const radius=s.motion==='bottom'?.42:s.motion==='fly'?3.8:s.motion==='float'?1.3:Math.min(6,Math.max(.6,s.length*.8));
    const ax=anchor.x+Math.cos(cycle)*radius,az=anchor.z+Math.sin(cycle)*radius;
    const stepYaw=Math.atan2(-Math.sin(cycle),Math.cos(cycle));
    const distance=Math.hypot(pos[0]-anchor.x,pos[2]-anchor.z);
    sighting.elapsed+=dt;
    const refresh=sighting.elapsed>=(distance<14?(sighting.behavior?0:.036):mobile?.25:distance<34?.10:.22);
    for(let i=0;i<models.length;i++){
      const model=models[i],root=model.root;
      const motion=sighting.companions?.[i]??sighting.behavior;
      if(sighting.support&&motion){
        const {pos:target,heading}=perchPose(motion,t+phase,pos,i,dt,anchor.x,anchor.y,anchor.z);
        const envelope={radius:model.radius,bottom:.01,top:model.height};
        root.visible=!this.obstacles.blocked(target,target,envelope);
        if(i===0)sighting.support.root.visible=true;
        if(root.visible){
          const old=root.position;
          const moved=Math.hypot(old.x-target[0],old.z-target[2]);
          root.rotation.y=animalYaw(root.rotation.y,heading,dt);
          root.position.fromArray(target);
          motion.moved(Math.min(moved,dt*4),0,dt);
          if(refresh)model.update(sighting.elapsed,t,moved>.001,motion);
        }
        continue;
      }
      const scatter=i===0?0:(i%2?1:-1)*s.length*.83;
      const swing=s.motion==='whale'?Math.sin(cycle*.77)*Math.min(1.6,s.length*.27):
        point.water&&s.motion!=='bottom'?Math.sin(cycle*1.43+i)*Math.min(.28,s.length*.22):0;
      let y=anchor.y+swing;
      if(s.motion==='fly')y+=1.15+s.length*.52+Math.sin(cycle*1.8)*.32;
      const {x,z}=root.position,yaw=root.rotation.y,visible=root.visible;
      const aim:Vec=motion?motion.plan(visible?root.position:anchor,yaw,pos,t+phase,dt):
        [ax+Math.cos(stepYaw)*scatter,y+(i?.09*((i%2)*2-1):0),az-Math.sin(stepYaw)*scatter];
      if(s.kind==='guest'&&s.motion==='float'&&motion){
        const a=(t+phase)*.27+i*.67;
        const radius=2.28+i*.58;
        aim[0]=anchor.x+radius*Math.sin(a);
        aim[2]=anchor.z+radius*Math.cos(a);
        const approach=s.id==='greylag-goose'?Math.max(0,Math.sin((t+phase-i*.55)*.39))**3:0;
        motion.airborne=Math.min(1,approach*6);motion.speed=.76+approach*1.3;
        aim[1]=anchor.y+approach*1.25+.012*Math.sin(a*7.4);
        const target=this.positionAt(station,anchor,model,aim[0],aim[2],aim[1]);
        root.visible=!!target&&!this.obstacles.blocked(target,target,{radius:model.radius,bottom:.03,top:model.height});
        if(root.visible&&target){
          root.position.fromArray(target);root.rotation.y=a+Math.PI/2;
          motion.moved(dt*radius*.27,dt*.27,dt);
          if(refresh)model.update(sighting.elapsed,t,true,motion);
        }
        continue;
      }
      if(motion&&s.motion==='hop'){
        const stride=motion.travel/(s.length*.82);
        aim[1]+=s.length*.19*motion.walk*Math.sin(Math.PI*stride)**2;
      }
      const moving=this.advance(station,anchor,model,aim,dt,pos,motion);
      if(root.visible&&visible&&!point.water&&s.motion!=='fly'&&this.host.snow&&distance<16){
        const {x,y,z}=root.position;
        const h=ecologyStationFloor(s,point,x,z,this.host);
        if(h!==undefined){
          const depth=this.host.snow.depth(x,z,h);
          if(depth>.003&&Math.abs(y-h-depth)<.012)this.host.snow.footstep(root,x,z,s.length);
        }
      }
      if(motion&&visible&&root.visible){
        motion.moved(Math.hypot(root.position.x-x,root.position.z-z),root.rotation.y-yaw,dt);
      }
      if(s.motion==='fly')root.rotation.z=motion?motion.bank:.12*Math.sin(cycle);
      if(refresh&&root.visible){
        if(mobile&&distance>=14){
          this.projected.copy(root.position).project(this.host.camera);
          if(Math.abs(this.projected.x)>1.35||Math.abs(this.projected.y)>1.45||this.projected.z>1)continue;
        }
        if(motion&&s.motion==='bottom'){
          // Resolve the slope of the island heightfield in yaw space so
          // turning on the seabed preserves the normal.
          const {x,z}=root.position,r=Math.max(.08,s.length*.23);
          const bed=(a:number,b:number)=>this.host.ground(a,b)??root.position.y-.004;
          const gx=(bed(x+r,z)-bed(x-r,z))/(2*r),gz=(bed(x,z+r)-bed(x,z-r))/(2*r);
          const c=Math.cos(root.rotation.y),sn=Math.sin(root.rotation.y);
          const pitch=Math.atan(-gx*sn-gz*c);
          root.rotation.x=pitch;
          root.rotation.z=Math.atan((gx*c-gz*sn)*Math.cos(pitch));
        }
        if(motion&&s.zone==='four'&&s.motion==='land'&&distance<14){
          const figure=root.children[0],scale=figure.scale.x,c=Math.cos(root.rotation.y),sn=Math.sin(root.rotation.y);
          let j=0;
          for(const foot of figure.children)if(foot.name==='four-foot'){
            const dx=foot.position.x*scale+figure.position.x,dz=foot.position.z*scale+figure.position.z;
            const fx=root.position.x+c*dx+sn*dz,fz=root.position.z+c*dz-sn*dx;
            const bare=this.host.ground(fx,fz);
            const floor=bare===undefined?undefined:bare+(this.host.snow?.depth(fx,fz,bare)??0);
            const height=Math.max(-.11*scale,Math.min(.11*scale,(floor??root.position.y)-root.position.y));
            motion.feet[j]+=(height-motion.feet[j])*(1-Math.exp(-22*sighting.elapsed));
            j++;
          }
        }
        model.update(sighting.elapsed,t,moving||Math.abs(motion?.pivot??0)>.1,motion);
      }
    }
    if(refresh)sighting.elapsed=0;
    const first=models.find(model=>model.root.visible);
    return first?Math.hypot(pos[0]-first.root.position.x,pos[2]-first.root.position.z):Infinity;
  }
  update(t:number,dt:number,pos:Vec|null,quality=1,watch=true) {
    if(!pos){
      if(this.lastPosition){this.lastPosition=null;this.generation++;for(const id of this.active.keys())this.remove(id);}
      this.chaser.hidden=true;return;
    }
    const jumped=this.lastPosition&&Math.hypot(pos[0]-this.lastPosition[0],pos[2]-this.lastPosition[2])>100;
    this.lastPosition=[...pos];
    const conditions=[field.season,field.hour,field.rain,field.snow,field.wet,trackedEcology()].join('/');
    if(conditions!==this.conditions||jumped||t-this.lastScan>=.24||t<this.lastScan){
      this.conditions=conditions;
      this.lastScan=t;this.scan(t,pos,quality);
      const routine=this.host.life.dailyRoutine;
      this.revisit=!!routine?.tasks.some(q=>q.kind==='ecology_spot'&&!q.done)&&
        !this.stations.some(({species:s})=>activeAnimal(s.id)&&!ecologySeen(this.host.life,s));
    }
    const camera=this.host.camera;
    camera.getWorldPosition(this.lastCamera);camera.getWorldDirection(this.look);
    let discovery:EcologySpecies|undefined,seenDistance=Infinity;
    for(const sighting of this.active.values()){
      if(sighting.pending){
        if(sighting.previous)this.pose(sighting.previous,dt,t,pos);
        continue;
      }
      const distance=this.pose(sighting,dt,t,pos);
      if(sighting.previous){this.release(sighting.previous);sighting.previous=undefined;}
      const model=sighting.models.find(model=>model.root.visible),s=sighting.station.species;
      if(watch&&model?.detailed){
        for(const animal of sighting.models)if(animal.root.visible)
          nearby(s.id,animal.root.position,pos,camera,!!sighting.station.point.water,s.length>1.8);
      }
      if(!watch||!model?.detailed||(!this.revisit&&ecologySeen(this.host.life,s))){sighting.visibleFor=0;continue;}
      const target=model.root.position;
      const radius=Math.min(30,Math.max(5.4,s.length*2.2));
      const visibleInWater=!sighting.station.point.water||pos[1]<SEA_LEVEL+.5||s.motion==='whale'||s.motion==='float';
      this.projected.copy(target);
      if(!sighting.station.point.water||s.motion==='bottom')this.projected.y+=model.height*.52;
      this.normal.copy(this.projected).sub(this.lastCamera).normalize();
      this.projected.project(camera);
      if(distance<radius&&visibleInWater&&Math.abs(target.y-pos[1])<Math.max(3,s.length*1.4)&&
        this.normal.dot(this.look)>.57&&Math.abs(this.projected.x)<.96&&Math.abs(this.projected.y)<.96&&Math.abs(this.projected.z)<1){
        sighting.visibleFor+=Math.min(.1,dt);
      }else sighting.visibleFor=0;
      if(sighting.visibleFor>=.65&&distance<seenDistance){discovery=s;seenDistance=distance;}
    }
    if(discovery&&this.revisit&&ecologySeen(this.host.life,discovery)){
      this.revisit=false;
      const result=recordRoutineAction(this.host.life,'ecology_spot',1,beijingDay());
      if(result.completedTasks.length){
        this.host.save();this.host.toast(tx(L('再次观察 · 今日日常完成！','Observed again · Daily complete!')));
      }
      return;
    }
    if(discovery&&record(this.host.life,ecologyLogKey(discovery))){
      if(trackedEcology()===discovery.id)trackEcology(null);
      changeShells(this.host.life,2,'earn','ecology');
      addHomeXp(this.host.life,4);
      const ev=recordRoutineAction(this.host.life,'ecology_spot');
      this.host.save();
      this.host.toast(`${tx(L('发现','Discovered'))} ${tx(discovery.name)} · ${tx(ecologyZones[discovery.zone])} · ${tx(L('贝壳','Shells'))} +2${ev.completedTasks.length?tx(L(' · 今日日常完成！',' · Daily complete!')):''}`,2600);
    }
  }
  get snapshot() {
    return this.stations.map(({species,point})=>{
      const current=this.active.get(species.id);
      const a=current?.previous??current;
      const actors=a?.models.filter(model=>model.root.visible).length??0;
      return {id:species.id,point,active:actors>0,anchor:a?.anchor,far:a?.far,actors};
    });
  }
  dispose() {
    this.stopped=true;this.generation++;
    for(const id of this.active.keys())this.remove(id);
    this.modelPool.dispose();this.root.removeFromParent();this.chaser.remove();
  }
}
