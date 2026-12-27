import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {output} from '../../audio/mix';
import {playFormCue} from '../../audio/effects';
import type {Vec} from '../../slime/types';
import {swordMoves,type FormId,type FormChoice,type MoveName} from './moves';
import type {FormPose,FormEvent} from './combat';
import {FormLocomotion,type MotionBody} from './locomotion';
import {StandingTurn} from './standing-turn';
import {enemyAnimator} from './vendor/enemy-performance.js';
import {enemyEffects} from './vendor/enemy-effects.js';
import {createElementStudy} from './vendor/element-studies.js';
import {makeActor} from './vendor/actor.js';
import {guardianAnimator} from './vendor/guardian-performance.js';
import {conductorPose} from './vendor/florolo-performance.js';
import {spells} from './vendor/guardian-combat.js';
import {FLOROLO_MOVES} from './vendor/florolo-combat.js';
import {applyCharacterNPR} from './vendor/character-npr.js';
import {guardianEffects} from './vendor/guardian-vfx.js';
import {floroloEffects} from './vendor/florolo-effects.js';
import {dodgeAfterimage} from './vendor/dodge-afterimage.js';
import {fighterTrails,createEffects,duelAudio} from './vendor/duel-effects.js';
import {signatureEffects} from './vendor/duel-signatures.js';
import {createBellfallShot} from './vendor/bellfall-shot.js';
import {MorphEffect,detailLayer} from './visual-morph';
import {comboMotion} from './combo-motion';

const moves=new Set(['slash1','slash2','slash3','slash4','light','heavy','skill','technique','ultimate','dodge']);
const files={phoebe:'Phoebe',guardian:'Qgirl',florolo:'Florolo',bell:'bellfall'};
type AssetKey=keyof typeof files;
type Resource={dispose:()=>void};
type Rig=ReturnType<typeof makeActor>;
type Signature=Awaited<ReturnType<typeof signatureEffects>>;
type Shot=Awaited<ReturnType<typeof createBellfallShot>>;

function resources(root:T.Object3D){
  const all=new Set<Resource>();
  root.traverse(object=>{
    const mesh=object as T.Mesh;
    if(mesh.geometry && !(object as T.Sprite).isSprite)all.add(mesh.geometry);
    if((object as T.InstancedMesh).isInstancedMesh)all.add(object as T.InstancedMesh);
    if((object as T.SkinnedMesh).isSkinnedMesh)all.add((object as T.SkinnedMesh).skeleton);
    if(!mesh.material)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      all.add(material);
      for(const value of Object.values<any>(material))if(value?.isTexture)all.add(value);
      for(const u of Object.values<any>((material as T.ShaderMaterial).uniforms??(material as any).filmUniforms??{}))
        if(u?.value?.isTexture)all.add(u.value);
    }
  });
  return all;
}

function assetClone(asset:GLTF){return {scene:cloneRig(asset.scene),animations:asset.animations};}

export class FormActor {
  readonly root=new T.Group();
  readonly fxRoot=new T.Group();
  private readonly trailsRoot=new T.Group();
  private rig:Rig;
  private recoilPivot=new T.Group();
  private locomotion:FormLocomotion;
  private standingTurn?:StandingTurn;
  get locomotionState(){return this.locomotion.motion.state;}
  get contact(){return this.locomotion.motion.contact;}
  collectAtlasObjects(objects:T.Object3D[]){
    objects.push(this.root,this.fxRoot,this.trailsRoot);
    // During Bellfall the animated duelist replaces the normal rig in a sibling group.
    if(this.shot?.scene.visible)objects.push(this.shot.scene);
    if(this.elemental?.root.visible)objects.push(this.elemental.root);
  }
  private readonly headTop?:T.Object3D;
  private shotHeadTop?:T.Object3D;
  private shotBones:{shot:T.Bone;live:T.Object3D;position:T.Vector3;rotation:T.Quaternion}[]=[];
  private poseBlended=false;
  private shotMatrix=new T.Matrix4();
  private shotFeet=new T.Vector3();
  private shotFacing=new T.Quaternion();
  private shotScale=new T.Vector3();
  private guardian?:ReturnType<typeof guardianAnimator>;
  private stroke?:ReturnType<typeof comboMotion>;
  private focus?:T.Object3D;
  private releaseFlash=0;
  private magic?:ReturnType<typeof guardianEffects>;
  private flowers?:ReturnType<typeof floroloEffects>;
  private ghosts?:ReturnType<typeof dodgeAfterimage>;
  private trails?:ReturnType<typeof fighterTrails>;
  private fx?:ReturnType<typeof createEffects>;
  private signature?:Signature;
  private shot?:Shot;
  private warming?:Promise<void>;
  private loadingShot?:Promise<void>;
  private residual=0;
  private localPoint=new T.Vector3();
  private guardAnchor={x:0,z:0,broken:0};
  private clock=0;
  private steps=0;
  private action:any=null;
  private disposed=false;
  private groundY=0;
  private movedBefore=false;
  private lastX=0; private lastZ=0;
  constructor(readonly id:FormId,private host:FormVisuals,asset:GLTF){
    [this.root,this.fxRoot,this.trailsRoot].forEach(detailLayer);
    this.root.name='幻形 · '+files[id];
    this.root.add(this.recoilPivot);
    this.rig=makeActor(assetClone(asset),this.recoilPivot,id==='phoebe',host.daylight);
    this.locomotion=new FormLocomotion(this.rig.root,this.rig.model,asset.scene,asset.animations);
    this.headTop=this.rig.model.getObjectByName('mixamorigHeadTop_End');
    if(id!=='florolo')this.stroke=comboMotion(this.rig.model,id);
    if(id==='guardian'){
      this.guardian=guardianAnimator(this.rig,this.root);
      this.focus=this.rig.model.getObjectByName('FrostFocus');
    }
    host.scene.add(this.root,this.fxRoot,this.trailsRoot);
    this.pose(.1,0);
  }
  private echoOpacity={value:0};
  makeEcho(){
    // The NPR materials are unique to this rig. Preserve its original texture and outline.
    this.rig.model.traverse((obj:T.Object3D)=>{
      const m=(obj as T.Mesh).material;
      if(!(m instanceof T.ShaderMaterial))return;
      // A back-face outline relies on an opaque depth pass. On a translucent
      // body it would cover the face and clothing with a second grey silhouette.
      if(obj.name.endsWith('_ink')){obj.visible=false;return;}
      obj.castShadow=false;m.transparent=true;m.depthWrite=false;
      m.uniforms.echoOpacity=this.echoOpacity;
      const end=m.fragmentShader.lastIndexOf('}');
      m.fragmentShader='uniform float echoOpacity;\n'+m.fragmentShader.slice(0,end)+
        'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.5,1.,.95),.22);gl_FragColor.a*=echoOpacity;}';
      m.needsUpdate=true;
    });
  }
  echo(alpha:number){this.echoOpacity.value=alpha;this.rig.root.visible=alpha>0;}
  get displayedHead():T.Object3D|undefined{
    if(!this.root.visible)return;
    if(this.rig.root.visible)return this.headTop;
    if(this.shot?.scene.visible&&this.shot.objects.Duelist.visible)return this.shotHeadTop;
  }
  // Only active combatants allocate the detached ribbons, ghosts and spell pools.
  private enableEffects(){
    if(this.fx)return;
    this.fx=createEffects(this.fxRoot);
    this.ghosts=dodgeAfterimage(this.fxRoot,{root:this.root,model:this.rig.model});
    if(this.id==='phoebe')this.trails=fighterTrails(this.trailsRoot,this.root);
    if(this.id==='florolo')this.flowers=floroloEffects(this.fxRoot);
    if(this.id==='guardian')this.magic=guardianEffects(this.fxRoot);
    this.warming=this.host.makeSignature(this.fxRoot).then(value=>{
      if(this.disposed){value.dispose();this.host.clearTree(this.fxRoot);return;}
      this.signature=value;
    }).catch(err=>console.warn('幻形钟壳特效加载失败',err));
  }
  private elemental?:{
    root:T.Group;warnings:ReturnType<typeof enemyEffects>;motion:ReturnType<typeof enemyAnimator>;
    study?:Awaited<ReturnType<typeof createElementStudy>>;
  };
  prepareElements(){
    if(this.elemental||this.disposed)return;
    const root=new T.Group();detailLayer(root);root.visible=false;this.host.scene.add(root);
    this.elemental={root,warnings:enemyEffects(root,this.id),motion:enemyAnimator(this.rig,this.root)};
    void createElementStudy(root,this.host.renderer,this.id,this.rig,[this.rig]).then(study=>{
      if(this.disposed){this.host.clearTree(root);return;}
      this.elemental!.study=study;
    }).catch(error=>console.warn('挑战特效加载失败，保留地面预警',error));
  }
  private prepareShot(){
    if(!this.loadingShot){
      this.loadingShot=this.host.makeShot().then(shot=>{
        if(this.disposed){this.host.clearTree(shot.scene);return;}
        this.shot=shot;
        this.shotHeadTop=shot.objects.Duelist.getObjectByName('mixamorigHeadTop_End');
        shot.objects.Duelist.traverse(bone=>{
          if(!bone.isBone)return;
          const live=this.rig.model.getObjectByName(bone.name);
          if(live)this.shotBones.push({shot:bone,live,position:bone.position.clone(),rotation:bone.quaternion.clone()});
        });
      }).catch(err=>{this.loadingShot=undefined;console.warn('钟裂终式素材加载失败',err);});
    }
    return this.loadingShot;
  }
  async warm(){
    this.enableEffects();
    await Promise.all([this.warming,this.id==='phoebe'?this.prepareShot():undefined]);
  }
  private cinematic(p:FormPose){
    void this.prepareShot();
    if(!this.shot || !p.cutCast)return;
    const cast=p.cutCast,group=this.shot.scene;
    group.visible=true;
    group.position.set(cast.originX,p.target?.[1]??this.root.position.y,cast.originZ);
    group.rotation.y=Math.atan2(cast.sin,cast.cos);
    group.updateWorldMatrix(true,false);
    this.localPoint.copy(this.root.position);
    group.worldToLocal(this.localPoint);
    if(this.poseBlended){
      for(const b of this.shotBones){b.shot.position.copy(b.position);b.shot.quaternion.copy(b.rotation);}
      this.poseBlended=false;
    }
    this.shot.draw(p.shotTime??0,0,this.localPoint,false,cast);
    // The challenged character (including the player's slime) stays in the island scene.
    this.shot.objects.Guardian.visible=false;
    const blend=T.MathUtils.smootherstep(p.shotTime??0,13.12,14.18);
    if(blend){
      // Both meshes represent the same fighter. Hand back the actual in-world
      // skeleton and orientation while the shards disperse, before hiding the shot.
      const duelist=this.shot.objects.Duelist;
      this.rig.model.updateWorldMatrix(true,false);
      this.shotMatrix.copy(group.matrixWorld).invert().multiply(this.rig.model.matrixWorld);
      this.shotMatrix.decompose(this.shotFeet,this.shotFacing,this.shotScale);
      duelist.position.lerp(this.shotFeet,blend);duelist.quaternion.slerp(this.shotFacing,blend);
      for(const b of this.shotBones){
        b.position.copy(b.shot.position);b.rotation.copy(b.shot.quaternion);
        b.shot.position.lerp(b.live.position,blend);b.shot.quaternion.slerp(b.live.quaternion,blend);
      }
      this.poseBlended=true;
    }
    this.rig.root.visible=false;
  }
  private stepGuardian(dt:number,speed:number,p:FormPose|undefined,dx:number,dz:number){
    const spell=spells[p?.name??''];
    const yaw=this.root.rotation.y;
    const vx=dx*Math.cos(yaw)-dz*Math.sin(yaw);
    const vz=dx*Math.sin(yaw)+dz*Math.cos(yaw);
    const t=p?.t??0, stunned=p?.stun??0, dodge=p?.name==='dodge';
    this.guardian!({time:this.clock,
      foe:{x:0,z:0,yaw:0,broken:p?.broken??0,recover:p?.recovery??0,windup:p?.windup??0},
      ranged:{state:dodge?'闪避':stunned?'受击':p?.phase??'待机',speed,step:this.steps/(Math.PI*2),vx,vz,stagger:stunned,
        forward:speed?vz/speed:0,strafe:speed?vx/speed:0,lastSpell:spell?p!.name:null,cast:spell&&t<=spell.wind?{t}:null,
        dash:dodge?Math.max(0,.27-t):0,dx:vx/(speed||1),dz:vz/(speed||1),phaseTime:t}
    },dt);
  }
  private armAxis=new T.Vector3();
  private shoulderFrame=new T.Quaternion();
  /** Raise the arm in actor space, independent of the different local axes of the three rigs. */
  private liftArm(arm:T.Object3D,forward:number,outward:number){
    const angle=Math.hypot(forward,outward);
    if(!angle)return;
    this.armAxis.set(-forward,0,outward).normalize().applyQuaternion(this.root.quaternion);
    arm.parent!.getWorldQuaternion(this.shoulderFrame);
    this.armAxis.applyQuaternion(this.shoulderFrame.invert());
    arm.quaternion.premultiply(this.shoulderFrame.setFromAxisAngle(this.armAxis,angle));
  }
  /** Layer a greeting over the freshly sampled idle clip. The feet remain on their marks. */
  salute(t:number,weight:number,bow:boolean){
    const model=this.rig.model,spine=model.getObjectByName('mixamorigSpine')!;
    const chest=model.getObjectByName('mixamorigSpine2')!,head=model.getObjectByName('mixamorigHead')!;
    const right=model.getObjectByName('mixamorigRightArm')!,left=model.getObjectByName('mixamorigLeftArm')!;
    if(bow){
      spine.rotateX(.26*weight);chest.rotateX(.16*weight);head.rotateX(.18*weight);
    }else if(this.id==='florolo'){
      const beat=Math.sin(12*t)*weight;
      chest.rotateY(.32*beat);head.rotateZ(-.17*beat);
      this.liftArm(left,.36*weight,.58*weight);
      this.liftArm(right,(1.16+.36*Math.sin(15*t))*weight,-.36*weight);
    }else if(this.id==='guardian'){
      chest.rotateX(-.14*weight);head.rotateX(.22*weight);
      this.liftArm(left,.45*weight,.25*weight);this.liftArm(right,.86*weight,-.17*weight);
    }else{
      chest.rotateY(-.47*weight);head.rotateY(.34*weight);
      this.liftArm(right,.82*weight,-.57*weight);this.liftArm(left,.14*weight,.21*weight);
    }
  }
  pose(dt:number,speed:number,p?:FormPose,body?:MotionBody,watchYaw?:number|null){
    if(this.disposed)return;
    if(watchYaw===undefined)this.standingTurn=undefined;
    this.clock+=dt;
    const pos=this.root.position;
    const dx=this.movedBefore&&dt>0?(pos.x-this.lastX)/dt:0,dz=this.movedBefore&&dt>0?(pos.z-this.lastZ)/dt:0;
    this.lastX=pos.x;this.lastZ=pos.z;this.movedBefore=true;
    this.steps+=dt*(2+Math.min(12,speed*2.2));
    const active=p&&moves.has(p.name);
    const previous=this.action;
    if(active){
      if(!this.action||p.name!==this.action.name||p.t+1e-5<this.action.t)
        this.action={name:p.name,duration:p.duration,t:0,swept:false};
      Object.assign(this.action,{t:p.t,duration:p.duration,path:this.id==='phoebe'&&p.name==='skill',
        target:{x:p.target?.[0]??pos.x,z:p.target?.[2]??pos.z},yaw:this.root.rotation.y});
    } else this.action=null;
    const a=this.action;
    if(a||p?.hazards?.length)this.enableEffects();
    this.rig.root.visible=true;
    if(this.shot)this.shot.scene.visible=false;
    const repertoire=p?.repertoire;
    if(repertoire)this.prepareElements();
    const layer=this.elemental;
    layer?.motion.restore();
    const animated=this.locomotion.begin(dt,speed,p,body);
    if(repertoire?.cast)layer!.motion.animate({challenge:repertoire},dt);
    else if(!animated&&this.id==='guardian')this.stepGuardian(dt,speed,p,dx,dz);
    else if(!animated){
      const stride=Math.min(1,speed/6);
      const m=this.id==='florolo'?FLOROLO_MOVES[a?.name]:swordMoves[a?.name as MoveName];
      const u=a?Math.min(1,a.t/a.duration):0,beat=m?.impact?Math.min(1,a.t/m.impact):0;
      let sample=2.1+.5*Math.sin(this.clock*1.64);
      if(a?.path)sample=4.95+3.27*T.MathUtils.smoothstep(a.t,0,.72);
      else if(m?.pose)sample=m.pose[0]+(m.pose[1]-m.pose[0])*Math.min(1,beat*.83+u*.17);
      else if(a)sample=5.3+Math.sin(u*Math.PI)*.38;
      this.rig.pose(this.id==='florolo'?4+Math.sin(this.clock)*.24:sample,dt,stride,this.steps,
        this.id==='florolo'?conductorPose(m||a?.name==='dodge'?a:null,this.clock,!!p?.stun):null);
      const arc=Math.sin(u*Math.PI);
      this.rig.root.position.y=stride*.048*Math.abs(Math.cos(this.steps))+(a?.name==='dodge' ? .09*arc : 0);
      const twist=m?Math.sin(beat*Math.PI*1.28)*(a?.name==='slash2'?-.48:a?.name==='slash3'?.08:a?.name==='slash4'?.26:.79):0;
      this.rig.root.rotation.set(p?.stun?-.23:a?.name==='dodge' ? .25*arc : 0,twist*(this.id==='florolo' ? .22 : 1),0,'YXZ');
      if(this.id==='phoebe'&&a&&m?.impact&&!a.path&&!a.swept&&a.t>=m.impact*(a.name==='slash4'?1:.65)){
        this.fx?.sweep({x:pos.x,z:pos.z,yaw:this.root.rotation.y},a.name);a.swept=true;
      }
    }
    if(a&&!animated&&this.stroke){
      const impact=this.id==='guardian'?spells[a.name]?.wind:swordMoves[a.name as MoveName]?.impact;
      if(impact)this.stroke(a.name,a.t,impact,a.duration);
    }
    this.locomotion.finish();
    this.locomotion.accent(p,this.id);
    this.paintSpells(this.root.visible?repertoire:undefined);
    const recoil=p?.recoil;
    if(recoil){
      const yaw=this.root.rotation.y, [x,,z]=recoil.direction;
      const tilt=.36*recoil.amount;
      this.recoilPivot.rotation.set(tilt*(z*Math.cos(yaw)+x*Math.sin(yaw)),0,-tilt*(x*Math.cos(yaw)-z*Math.sin(yaw)));
    }else this.recoilPivot.rotation.set(0,0,0);
    if(p?.strike){
      const s=p.strike,u=Math.min(1,s.t/s.duration),arc=Math.sin(u*Math.PI);
      const k=this.id==='phoebe'?1:this.id==='florolo'?.74:.52;
      this.recoilPivot.rotation.set(s.kind==='plunge'&&!s.released?.62*k:arc*.32*k,
        s.side*k*arc*(s.kind==='air2'?2.8:1.15),s.side*k*arc*.35);
    }
    const compression=p?.landing?Math.sin(Math.PI*p.landing/.32):0;
    this.recoilPivot.scale.y=1-.21*compression;
    if(p?.launch)this.recoilPivot.rotation.x-=Math.sin(Math.PI*p.launch/.29)*.29;
    if(watchYaw!==undefined){
      this.standingTurn??=new StandingTurn(this.rig.model);
      this.standingTurn.update(this.root,this.rig.root,dt,watchYaw);
    }
    if(!a || a!==previous)this.groundY=pos.y;
    this.fxRoot.position.y=this.groundY;
    if(a && a!==previous && this.flowers){
      const hand=this.rig.model.getObjectByName('mixamorig'+(a.name==='slash2'?'Left':'Right')+'Hand');
      hand.getWorldPosition(this.localPoint);this.localPoint.y-=this.groundY;
      this.flowers.start(a,pos,this.localPoint,p?.notes??0);
    }
    if(this.fx){
      const foe={x:pos.x,z:pos.z,yaw:this.root.rotation.y,hp:this.id==='guardian'&&!!p?1:0,broken:p?.broken??0,windup:p?.windup??0,recover:p?.recovery??0,recoil:0};
      this.fx.update(dt,{foe,time:this.clock});
      if(this.magic&&this.focus){
        // Sample after all bone blending and recoil, in the elevated effects group's space.
        const focus=this.fxRoot.worldToLocal(this.focus.getWorldPosition(this.localPoint));
        if(this.releaseFlash){
          this.signature?.flash(focus.x,focus.y,focus.z,0xffd07b,this.releaseFlash);
          this.releaseFlash=0;
        }
        this.magic.update({foe,focus,groundY:this.groundY,time:this.clock,ranged:{hazards:p?.hazards??[],cast:a&&spells[a.name]&&a.t<=spells[a.name].wind?a:null}});
      }
      this.flowers?.update(dt,a);this.signature?.update(dt,this.guardAnchor);this.ghosts?.update(dt);this.trails?.update(dt,a);
    }
    if(this.id==='phoebe'&&p?.name==='ultimate'&&p.cutCast)this.cinematic(p);
    this.fxRoot.visible=this.trailsRoot.visible=this.root.visible;
  }
  event(e:FormEvent){
    if(this.disposed)return;
    this.enableEffects();
    this.residual=4;
    const {type,name,x,z}=e, pos=this.root.position;
    this.fxRoot.position.y=Number.isFinite(e.y)?e.y:pos.y;
    const sig=this.signature, fx=this.fx!;
    const large=name==='skill'||name==='ultimate';
    const at={x:pos.x,z:pos.z,yaw:this.root.rotation.y};
    const summon=(x:number,z:number)=>{this.guardAnchor={x,z,broken:0};sig?.summon(this.guardAnchor);};
    if(type==='move'||type==='bellDash'){
      if(name==='dodge'||type==='bellDash')this.ghosts?.capture();
      if(this.id==='phoebe'&&name==='dodge')fx.ring(x,z,.85,0xb5e7f4);
      if(this.id==='phoebe'&&name==='skill'){sig?.flash(x,1.05,z,0xcfeaff,2.5);sig?.ripple(x,z,0x99c6ff,3.8);}
    }
    if(type==='returnCut'||type==='cut'){
      if(Number.isFinite(e.fromX)){sig?.scar(e);if(type==='returnCut')sig?.cutRibbon(e);}
      fx.sweep(at,e.returning||e.index%2===0?'slash2':'skill');sig?.flash(x,1.06,z,0xcdeaff,1.7);
    }
    if(type==='scoreBeat')this.flowers?.beat(e);
    if(type==='flowerReturn')this.flowers?.returnPhrase(e);
    if(type==='bellCharge'&&large)summon(pos.x,pos.z);
    if(type==='bellRelease'||type==='bellDash'){
      if(type==='bellRelease')this.releaseFlash=large?2.5:name==='slash4'?1.85:1.25;
      else sig?.flash(x,1.1,z,0xffd07b,1.25);
      sig?.ripple(x,z,0xffcc73,large?2.3:1.1);
    }
    if(type==='bellLand'){fx.burst(x,z,0xff9a42,true);sig?.ripple(x,z,0xffbd63,(e.radius??2)*2);}
    if(['hit','block','break','bellHit'].includes(type)){
      if(!e.native)fx.burst(x,z,type==='block'?0xffc26b:this.id==='florolo'?0xffa0ac:0xb8faff,type==='break'||large);
      if(type==='block')summon(x,z);
      if(type==='break')sig?.shatter(x,z);
    }
    if(type==='wave')fx.ring(x,z,3.35,0xff8657);
    if(type==='resonant'){
      const tint=this.id==='phoebe'?0x8df5ff:this.id==='guardian'?0xffcc62:0xffacc6;
      const dive=e.name==='plunge';
      sig?.flash(x,dive?.18:.92,z,tint,dive?2:1.2);
      if(dive||e.name==='counter')sig?.ripple(x,z,tint,dive?2.85:1.68);
      if(this.id==='phoebe')fx.sweep(at,dive?'slash4':e.name==='air2'?'slash2':'slash3');
      else if(this.id==='guardian')fx.ring(x,z,dive?2.65:1.28,tint);
      else if(dive)this.flowers?.returnPhrase({...e,x:e.target[0],z:e.target[2],toX:x,toZ:z});
    }
    if(type==='perfect'){this.ghosts?.show(e);sig?.flash(x,1.1,z,0xc7d9ff,1.5);}
    const sound=type==='ultimateCue'?e.sound:type==='returnCut'?'cut':type==='bellCharge'?'warning':type==='bellRelease'?'block':type==='bellLand'?'wave':type==='bellHit'?'hurt':type;
    if(!e.native&&!playFormCue({form:this.id,type,name,index:e.index,sound:e.sound,finale:e.finale,voices:e.voices}))
      this.host.play({...e,type:sound,index:e.index??1},this.id==='florolo');
  }
  /** Keep released projectiles and ground effects alive after swapping. */
  private paintSpells(r?:FormPose['repertoire']){
    const layer=this.elemental;if(!layer)return;
    layer.root.visible=!!r;
    if(!r)return;
    layer.root.position.y=r.ground;layer.root.userData.elevation=r.elevation;
    const state={challenge:r,time:r.time};
    layer.warnings.update(state);layer.study?.update(state);
  }
  residue(dt:number,hazards:FormPose['hazards']=[],r?:FormPose['repertoire']){
    this.paintSpells(r);
    this.root.visible=this.trailsRoot.visible=false;
    if(this.shot)this.shot.scene.visible=false;
    this.residual=Math.max(0,this.residual-dt);
    this.fxRoot.visible=this.residual>0||hazards.length>0;
    if(!this.fxRoot.visible)return;
    this.clock+=dt;
    if(this.action)this.action.t=this.action.duration;
    this.action=null;
    const pos=this.root.position,foe={x:pos.x,z:pos.z,yaw:this.root.rotation.y,hp:0,broken:0,windup:0,recover:0,recoil:0};
    this.fx?.update(dt,{foe,time:this.clock});
    this.flowers?.update(dt,null);
    this.signature?.update(dt,this.guardAnchor);
    this.ghosts?.update(dt);
    this.magic?.update({foe,time:this.clock,groundY:this.groundY,ranged:{cast:null,hazards}});
  }
  suspend(){
    if(this.elemental){
      this.elemental.root.visible=false;this.elemental.motion.restore();
      this.elemental.warnings.reset();this.elemental.study?.reset();
    }
    this.root.visible=this.fxRoot.visible=this.trailsRoot.visible=false;
    this.rig.root.visible=true;
    if(this.shot)this.shot.scene.visible=false;
    this.action=null;this.residual=0;this.releaseFlash=0;
    this.fx?.reset();this.trails?.reset();this.ghosts?.reset();this.flowers?.reset();this.magic?.reset();this.signature?.reset();
  }
  dispose(){
    if(this.disposed)return;
    this.suspend();this.disposed=true;
    if(this.elemental)this.host.clearTree(this.elemental.root);
    this.rig.mixer.stopAllAction();this.rig.mixer.uncacheRoot(this.rig.model);
    this.flowers?.dispose();this.fx?.dispose();this.magic?.dispose();this.signature?.dispose();
    for(const root of [this.root,this.fxRoot,this.trailsRoot,this.shot?.scene])if(root)this.host.clearTree(root);
    this.host.release(this);
  }
}

export class FormVisuals {
  private loader=new GLTFLoader();
  private assets=new Map<AssetKey,Promise<GLTF>>();
  private borrowed=new Set<Resource>();
  private actors=new Set<FormActor>();
  private changes=new Set<MorphEffect>();
  private sound=duelAudio((ctx:AudioContext)=>output(ctx,'effects'));
  private unlock=()=>{if(typeof AudioContext!=='undefined')this.sound.unlock();};
  private disposed=false;
  constructor(readonly scene:T.Scene,private camera:T.Camera,readonly renderer?:T.WebGLRenderer,readonly daylight={value:1}){
    window.addEventListener('pointerdown',this.unlock,{once:true});
    window.addEventListener('keydown',this.unlock,{once:true});
  }
  private load(id:AssetKey){
    let promise=this.assets.get(id);
    if(!promise){
      promise=this.loader.loadAsync('/forms/'+files[id]+'.glb').then(asset=>{
        const all=resources(asset.scene);
        if(this.disposed){all.forEach(r=>r.dispose());throw new Error('场景已释放');}
        for(const r of all)this.borrowed.add(r);
        return asset;
      }).catch(error=>{this.assets.delete(id);throw error;});
      this.assets.set(id,promise!);
    }
    return promise!;
  }
  async actor(id:FormId){
    const asset=await this.load(id);
    if(this.disposed)throw new Error('场景已释放');
    const actor=new FormActor(id,this,asset);
    this.actors.add(actor);return actor;
  }
  async makeSignature(root:T.Group){return signatureEffects(root,(await this.load('bell')).scene);}
  async makeShot(){
    const [bell,guardian,phoebe]=await Promise.all([this.load('bell'),this.load('guardian'),this.load('phoebe')]);
    const shot=await createBellfallShot({scene:this.scene,camera:this.camera},assetClone(bell),assetClone(guardian),assetClone(phoebe));
    applyCharacterNPR(shot.objects.Duelist,true,this.daylight);
    detailLayer(shot.scene);
    return shot;
  }
  clearTree(root:T.Object3D){
    root.removeFromParent();
    for(const r of resources(root))if(!this.borrowed.has(r))r.dispose();
    root.clear();
  }
  release(actor:FormActor){this.actors.delete(actor);}
  play(e:FormEvent,lily:boolean){this.sound.play(e,lily);}
  event(actor:FormActor|null,e:FormEvent){actor?.event(e);}
  transform(actor:FormActor|null,position:Vec,id:FormChoice,from?:FormActor){
    this.changes.add(new MorphEffect(this.scene,position,id,actor?.root,from?.root));
  }
  update(dt:number){
    for(const transition of this.changes)if(transition.step(dt)){transition.dispose();this.changes.delete(transition);}
  }
  dispose(){
    this.disposed=true;
    window.removeEventListener('pointerdown',this.unlock);window.removeEventListener('keydown',this.unlock);
    for(const transition of this.changes)transition.dispose();
    this.changes.clear();
    for(const actor of this.actors)actor.dispose();
    for(const r of this.borrowed)r.dispose();
    this.borrowed.clear();this.assets.clear();this.sound.dispose();
  }
}
