import {importedAnimals} from '../life/companion-catalog';
import { AnimationAction, AnimationClip, AnimationMixer, LoopOnce, LoopRepeat, Object3D } from 'three';

export type RanchPose = 'idle' | 'walk' | 'run' | 'notice' | 'float' | 'swim' | 'fly' | 'sit' | 'eat' | 'sniff' | 'sleep' | 'happy' | 'stretch';

const clipsForPose: Record<RanchPose, string[]> = {
  idle: ['idle','survey','perch','crouch'], walk: ['walk','scuttle','leap','fly'], run: ['run','gallop','trot','walk','scuttle','leap','fly'],
  happy:['gesture','bark','meow','call','idle'], sleep:['sleep','rest','lie','sit','idle'], sniff:['sniff','idle'], stretch:['idle','survey'],
  notice: ['meow','bark','sniff','peck','call','gesture','sit','survey','idle'],
  sit: ['sleep','rest','lie','sit','idle'], eat: ['eat','feed','peck','graze','sniff','idle'], fly: ['fly','glide','walk'], float: ['swimidle', 'idle'], swim: ['swim','walk'],
};

export const isRanchModel = (id: string) => id.startsWith('ranch-');

export function ranchModelUrl(id: string, extension: 'glb' | 'png') {
  const slug=id.slice(6);
  if(slug.startsWith('buddy-'))return '/models/pet-studio/'+slug.slice(6)+'.'+(extension==='png'?'webp':extension);
  if(importedAnimals.has(slug.replace(/-far$/, ''))) return '/models/companions/'+slug+'.'+(extension==='png'?'webp':extension);
  return '/models/ranch/' + id.slice('ranch-'.length) + '.' + extension;
}

export const waterBirdDraft: Record<string, number> = {
  'mute-swan': .30, 'great-crested-grebe': .20, 'pekin-duck': .29, duckling: .38,
};

export function travelPose(speed:number, water:boolean): RanchPose {
  if(water)return speed>.01?'swim':'float';
  return speed>1.05?'run':speed>.01?'walk':'idle';
}

// The waterfowl GLBs have a folded-wing idle and a walking cycle, but no paddle.
// Apply offsets after sampling the folded pose. Restore before the next mixer pass.
function paddleRig(root:Object3D, phase:number) {
  const joints=['Thigh_L','Shin_L','Tarsus_L','Toes_L','Thigh_R','Shin_R','Tarsus_R','Toes_R','Neck1','Chest']
    .map(name=>root.getObjectByName(name));
  if(joints.some(j=>!j))return;
  const bones=joints as Object3D[], base=bones.map(j=>j.quaternion.clone());
  let wet=0,drive=0,angle=phase*Math.PI*2;
  return {
    restore(){
      if(wet)for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(base[i]);
    },
    apply(pose:RanchPose,speed:number,dt:number){
      const target=pose==='swim'||pose==='float'?1:0;
      wet=dt===0?target:wet+(target-wet)*(1-Math.exp(-15*dt));
      if(wet<.001){wet=0;return;}
      drive+=((pose==='swim'?1:0)-drive)*(1-Math.exp(-9*dt));
      angle+=dt*(1.55+drive*(2.7+Math.min(7,speed*3.8)));
      for(let i=0;i<bones.length;i++)base[i].copy(bones[i].quaternion);
      const kick=Math.sin(angle)*(.06+.41*drive),fold=Math.cos(angle)*.35*drive;
      for(let i=0;i<=4;i+=4){
        const side=i===0?1:-1;
        bones[i].rotateX(wet*(.75+side*kick));
        bones[i+1].rotateX(wet*(.31+side*fold));
        bones[i+2].rotateX(wet*(.23-side*fold*.5));
        bones[i+3].rotateX(wet*(-.62+side*(kick-.55*fold)));
      }
      bones[8].rotateX(wet*(.07*drive+.031*Math.sin(angle*2-.6)));
      bones[9].rotateZ(wet*.042*Math.sin(angle));
    }
  };
}

/** Each instance owns its skeleton, action weights, and time. Speed is in body lengths per second. */
export function makeRanchAnimator(root: Object3D, clips: AnimationClip[], mixer: AnimationMixer, phase: number) {
  const named = new Map(clips.map(clip => [clip.name.toLowerCase(), clip]));
  const paddle=!named.has('swim')?paddleRig(root,phase):undefined;
  const swims=named.has('swim')||!!paddle;
  const groundY=root.position.y;
  const leaper=named.has('leap')&&named.has('crouch'),flier=named.has('perch')&&named.has('fly');
  let lift=0;
  const head=root.getObjectByName('Head');
  const stride=root.getObjectByName('Toes_L') ? .22 :
    root.getObjectByName('Front_Paw_L') ? .29 : root.getObjectByName('Shin_FL') ? .49 : .38;
  let current:AnimationAction|undefined, pose:RanchPose='idle', speed=0, attention=0;
  const weights=new Map<AnimationAction,number>();
  const poses=new Map<RanchPose,AnimationAction>();
  for(const key of Object.keys(clipsForPose) as RanchPose[]){
    const clip=clipsForPose[key].map(name=>named.get(name)).find(Boolean)??named.get('idle')??named.get('survey');
    if(clip)poses.set(key,mixer.clipAction(clip));
  }
  function setPose(next:RanchPose, pace?:number) {
    speed=pace??.75;
    const key=paddle&&(next==='swim'||next==='float')?'idle':next;
    const action=poses.get(key);
    if(!action)return;
    const clip=action.getClip(),name=clip.name.toLowerCase();
    let rate=next==='run'&&name==='walk'?1.55:1;
    if(pace!==undefined && (next==='walk'||next==='run') && name!=='fly'){
      // Contact-phase travel, measured on paw/toe tracks. Cap tiny pets during a sprint.
      const length=name==='run'||name==='gallop' ? .82 : name==='trot' ? .44 : name==='leap' ? .94 : stride;
      rate=Math.min(4.8,pace/length)*clip.duration;
    }
    if(next==='swim'&&!swims&&pace!==undefined)rate=Math.min(3,.85+pace*.65)*clip.duration;
    action.setEffectiveTimeScale(rate);
    pose=next;
    if(action===current)return;
    const once=next==='notice'&&['gesture','sniff','call'].includes(name);
    if(!weights.has(action)||once){
      action.reset().setLoop(once?LoopOnce:LoopRepeat,once?1:Infinity);
      action.clampWhenFinished=once;
      if(!once)action.time=(phase%1)*clip.duration;
      action.play();
    }
    weights.set(action,weights.get(action)??(current?0:1));
    current=action;
  }
  setPose('idle');
  return {
    setPose,
    update(dt:number){
      paddle?.restore();
      if(head&&attention)head.rotateX(-attention);
      // Keep total weight at one even if a reaction interrupts a transition.
      const mix=dt===0?1:Math.min(1,dt/.14);
      let remaining=1;
      for(const [action,weight] of weights){
        if(action===current)continue;
        const w=weight*(1-mix);
        if(w<.002){action.stop();weights.delete(action);continue;}
        action.setEffectiveWeight(w);weights.set(action,w);remaining-=w;
      }
      if(current){current.setEffectiveWeight(remaining);weights.set(current,remaining);}
      mixer.update(dt);
      attention+=((pose==='notice'&&head?-.12:0)-attention)*(1-Math.exp(-6*dt));
      if(head&&attention)head.rotateX(attention);
      paddle?.apply(pose,speed,dt);
      if(leaper||flier){
        const cycle=current?current.time/current.getClip().duration:0;
        const airborne=pose==='walk'||pose==='run';
        const target=!airborne ? 0 : flier ? .32+.03*Math.sin(2*Math.PI*cycle) : .16*Math.sin(Math.PI*cycle)**2;
        lift+=(target-lift)*(1-Math.exp(-(flier?9:30)*dt));
        root.position.y=groundY+lift;
      }
    },
  };
}
