import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Combat,type SwingAreaEvent} from '../src/slime/combat';
import {CombatImpact,impactWeight} from '../src/slime/combat-impact';
import {channelCastPose,skillCastPose,startCastMotion} from '../src/slime/cast-pose';
import {combatAim,ElementBolts,primaryPlacement,rangedReach,type AttackSource} from '../src/slime/element-combat';
import {combos} from '../src/slime/elements';
import {aimedSkillKit,type SkillDef} from '../src/slime/skills';
import {MagicRuntime} from '../src/magic/runtime';
import type {SlimeCharacter} from '../src/slime/character';
import {SlashVfxSystem} from '../src/slime/slash-vfx';
import {SkillVfxSystem,type SkillEffectCallbacks} from '../src/slime/skill-vfx';
import type {Vec} from '../src/slime/types';
import {createWorld} from '../src/slime/world';

const surfaces=[{min:[-30,-30] as [number,number],max:[30,30] as [number,number],height:0}];
const floor=createWorld({surfaces,boxes:[]});
const wall=createWorld({surfaces,boxes:[{name:'cover',min:[-.8,0,-5.01],max:[.8,2,-4.99]}]});
const event:SwingAreaEvent={element:0,comboIndex:0,origin:[0,0,0],forward:[0,0,-1],range:0,radius:.42,shape:'Sphere',exec:'AoE',isFinisher:false};
const source:AttackSource={kind:'basic',batch:1,step:0};

test('changing element drops the old buffer and queues the first swing of the new element',()=>{
  const combat=new Combat([]);
  const origin:Vec=[0,0,0];
  const started:{element:number;step:number;forward:Vec}[]=[];
  const released:number[]=[];
  combat.onSwingStart=ev=>started.push({element:ev.element,step:ev.comboIndex,forward:ev.forward});
  combat.onSwingArea=ev=>released.push(ev.element);
  const step=(frames:number)=>{for(let i=0;i<frames;i++)combat.update(.025,origin,i*.025,()=>{});};
  combat.attack(2,[0,0,-1]);
  step(8);
  combat.attack(2,[0,0,-1]);
  combat.clearQueuedAttack();
  step(28);
  assert.deepEqual(released,[2]);
  assert.equal(started.length,1,'a previous-element follow-up must not fire from the buffer');

  combat.attack(2,[0,0,-1]);
  combat.clearQueuedAttack();
  combat.attack(3,[1,0,0]);
  step(28);
  assert.deepEqual(started.at(-1),{element:3,step:0,forward:[1,0,0]});
  step(30);
  combat.attack(3,[1,0,0]);
  assert.equal(started.at(-1)?.step,1);
});

test('ranged skills animate a windup and release in the cast direction, then settle',()=>{
  const forward:Vec=[1,0,0];
  for(const element of [0,2,4])for(const slot of ['E','R','Q'] as const){
    const cast=startCastMotion(element,slot,forward)!;
    cast.age=.08;
    const gather=skillCastPose(cast)!;
    assert.ok(gather.lean!<0&&gather.lift!<0&&gather.flatten>0);
    cast.age=.29;
    const release=skillCastPose(cast)!;
    assert.ok(release.lean!>0&&release.lift!>0&&release.stretch[1]>1);
    assert.deepEqual(release.forward,forward);
    cast.age=.7;
    assert.equal(skillCastPose(cast),undefined);
    assert.ok(channelCastPose(element,.8,forward)?.active);
  }
  assert.equal(startCastMotion(3,'E',forward),undefined);
});

test('all three ranged combos preserve step damage and emit once per step without a melee lunge',()=>{
  for(const element of [0,2,4]){
    const combat=new Combat([[0,0,-1]],false);
    combat.isRangedPrimary=id=>Boolean(rangedReach[id]);
    const events:number[][]=[];
    combat.onSwingArea=(ev,damage)=>events.push([ev.comboIndex,damage]);
    for(let step=0;step<4;step++){
      combat.attack(element,[0,0,-1]);
      for(let time=0;combat.active;time+=.035){
        assert.equal(combat.update(.035,[0,0,0],time,()=>assert.fail('ranged attack must not apply a melee hit')).lunge,0);
      }
    }
    assert.deepEqual(events,combos[element].map((combo,step)=>[step,combo.damage]));
  }
});

test('ranged contact is swept, bounded by travel and cover, and snapshots the element',()=>{
  const targets=new Combat([[0,0,-6],[0,0,-8],[0,0,-15]],false).targets;
  const bolts=new ElementBolts();
  const hits:{id?:number;element:number;point:Vec}[]=[];
  const step=(map:typeof floor)=>{
    for(let i=0;i<20;i++)bolts.step(.05,map,targets,(attack,_source,_damage,point,target)=>hits.push({id:target?.id,element:attack.element,point}));
  };
  bolts.launch({...event},source,20,[0,.52,-14]);step(wall);
  assert.equal(hits.length,1);assert.equal(hits[0].id,undefined);assert.ok(hits[0].point[2]>-5.01);
  hits.length=0;
  const shot={...event};bolts.launch(shot,source,20,[0,.52,-14]);
  // Changing the active element does not change the event captured by the shot.
  targets[0].position=[2,0,-6];step(floor);
  assert.deepEqual(hits.map(h=>[h.id,h.element]),[[1,0]]);
  hits.length=0;targets[1].health=0;
  bolts.launch({...event,element:2},source,20,[0,.52,-20]);step(floor);
  assert.equal(hits.length,0);
});

test('forward aim acquires a visible target only within reach and keeps home rewind centered',()=>{
  const targets=new Combat([[0,0,-6],[3,0,-4],[0,0,-15]],false).targets;
  assert.deepEqual(combatAim(floor,[0,0,0],[1,0,0],12,[]),[12,.52,0]);
  assert.deepEqual(combatAim(floor,[0,0,0],[1,0,0],4,targets),[4,.52,0]);
  assert.deepEqual(combatAim(wall,[0,0,0],[0,0,-1],12,targets),[3,.52,-4]);
  assert.ok(combatAim(wall,[0,0,0],[0,0,-1],10,[],true)[2]>-5.01);
  const home=aimedSkillKit(true),battle=aimedSkillKit(false);
  assert.deepEqual([0,2,4].map(e=>Object.values(battle[e]).map(s=>s.range)),[[16,10,10],[15,11,12],[12,10,10]]);
  assert.equal(home[0].Q.range,0);
});

test('three travelling attacks use their original meshes and release them on reset',()=>{
  for(const element of [0,2,4])for(let combo=0;combo<4;combo++){
    if(primaryPlacement(element,combo))continue;
    const scene=new T.Scene(),visual=new SlashVfxSystem({THREE:T,scene}),bolts=new ElementBolts();
    const flight=bolts.launch({...event,element,comboIndex:combo,isFinisher:combo===3},source,20,[0,.52,-11])!;
    visual.playFlight(element,combo,flight,.30);
    const form=scene.getObjectByName(`element-flight-${element}-${combo}`)!;
    const shaders=new Set<string>();
    for(let frame=0;frame<20;frame++){
      bolts.step(.016,floor,[],()=>assert.fail('no target before arrival'));
      visual.update(.016);
      form.traverseVisible(child=>{
        const mesh=child as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
        if(mesh.isMesh)for(const entry of Object.keys(mesh.material.uniforms))shaders.add(entry);
      });
    }
    assert.ok(form.position.z<-6.3&&flight.state==='flying');
    assert.ok(shaders.has(element===0?'uCrest':element===2?'uFlowDir':'uOpen'),`${element} ${combo} uses the authored effect`);
    bolts.clear();visual.update(.016);
    assert.equal(form.parent,null);
    visual.dispose();
  }
});

test('nine placed attacks use fixed world anchors and do not launch projectiles',()=>{
  const expected=[[0,1],[0,2],[0,3],[2,2],[2,3],[4,0],[4,1],[4,2],[4,3]];
  const seen:number[][]=[];
  for(const element of [0,2,4])for(let combo=0;combo<4;combo++){
    const config=primaryPlacement(element,combo);
    if(!config)continue;
    seen.push([element,combo]);
    const scene=new T.Scene(),visual=new SlashVfxSystem({THREE:T,scene}),bolts=new ElementBolts();
    const point=combatAim(floor,[0,0,0],[0,0,-1],config.reach,[],true,undefined,config.distance);
    assert.equal(point[2],-config.distance);
    assert.equal(bolts.launch({...event,element,comboIndex:combo},source,20,point),undefined);
    visual.playPlaced(element,combo,point,[0,0,-1],.30);
    const form=scene.getObjectByName(`element-placement-${element}-${combo}`)!;
    const position=form.position.clone();
    let visible=0;
    for(let frame=0;frame<22;frame++){
      visual.update(.016,frame*.016,[frame*.12,0,frame*.4]);
      assert.ok(form.position.equals(position),'a placed effect stays put as the player walks');
      form.traverseVisible(child=>{if((child as T.Mesh).isMesh)visible++;});
    }
    assert.ok(visible>0);
    visual.update(1.5);
    assert.equal(form.parent,null);
    visual.dispose();
  }
  assert.deepEqual(seen,expected);
});

test('water sweep can start on either side of the same fixed landing point',()=>{
  const scene=new T.Scene(),visual=new SlashVfxSystem({THREE:T,scene});
  const startBounds=(mirror:boolean)=>{
    visual.reset();
    visual.playPlaced(0,1,[0,0,-4.5],[0,0,-1],.30,mirror);
    visual.update(.016);
    const form=scene.getObjectByName('element-placement-0-1')!;
    const tube=form.children[0] as T.Mesh<T.BufferGeometry>;
    tube.geometry.computeBoundingBox();
    return {anchor:form.position.clone(),bounds:tube.geometry.boundingBox!.clone()};
  };
  const right=startBounds(false),left=startBounds(true);
  assert.ok(right.anchor.equals(left.anchor));
  // With the actor facing -Z, the form's local -X is the actor's right.
  assert.ok(right.bounds.max.x<0 && left.bounds.min.x>0);
  assert.ok(Math.abs(right.bounds.min.x+left.bounds.max.x)<1e-5);
  assert.ok(Math.abs(right.bounds.max.x+left.bounds.min.x)<1e-5);
  visual.dispose();
});

test('same-beat impacts pick the strongest cue, hold its visual, and restore the aiming camera',()=>{
  const played:string[]=[];
  const feedback=new CombatImpact(new T.Scene(),cue=>played.push(cue.weight));
  const camera=new T.PerspectiveCamera();camera.position.set(1,2,3);camera.lookAt(0,1,-2);
  const position=camera.position.clone(),quaternion=camera.quaternion.clone();
  feedback.cast(0,source);
  feedback.hit('heavy',0,[0,1,-4],source,1);
  feedback.hit('break',0,[0,1,-4],source,1);
  feedback.hit('contact',0,[0,1,-4],source,1);
  feedback.render(camera,floor,()=>assert.notDeepEqual(camera.position.toArray(),position.toArray()));
  assert.deepEqual(played,['cast','break']);
  assert.ok(camera.position.equals(position)&&camera.quaternion.equals(quaternion));
  feedback.step(.05);assert.equal(feedback.holding(1),true);
  feedback.step(.02);assert.equal(feedback.holding(1),false);
  const pulse:AttackSource={kind:'skill',batch:2,slot:'Q',beat:'pulse'};
  const finish:AttackSource={...pulse,beat:'finish'};
  feedback.hit(impactWeight(pulse),2,[0,1,-4],pulse,2);
  feedback.render(camera,floor,()=>{});
  assert.equal(feedback.attackHoldRemaining(pulse),0);
  feedback.step(.025);
  feedback.hit(impactWeight(finish),2,[0,1,-4],finish,2);
  feedback.hit(impactWeight(finish),2,[1,1,-4],finish,3);
  feedback.render(camera,floor,()=>{});
  assert.deepEqual(played,['cast','break','contact','heavy']);
  assert.equal(feedback.attackHoldRemaining(finish),.045);
  assert.equal(feedback.attackHoldRemaining(source),0);
  feedback.step(.046);assert.equal(feedback.holding(2),false);
  feedback.clear();feedback.dispose();
});

test('returning blades, bombardment, rifts, fissures and the thunder cage accent the final damaging beat',()=>{
  const kits=aimedSkillKit(false);
  for(const def of [kits[1].R,kits[2].R,kits[4].R,kits[5].R,kits[3].Q]){
    const vfx=new SkillVfxSystem({THREE:T,scene:new T.Scene()});
    const beats:(string|undefined)[]=[];
    const cb:SkillEffectCallbacks={
      getTargetPositions:()=>[[0,0,-3]],sampleTerrain:()=>0,onSpawnBurst:()=>{},
      onSkillHitArea:(_point,hit)=>beats.push(hit.feedbackBeat),
    };
    vfx.triggerSkill(def,[0,0,0],[0,0,-1],cb);
    for(let i=0;i<240;i++)vfx.update(1/60,cb);
    assert.ok(beats.includes('pulse'),def.name);
    assert.equal(beats.at(-1),'finish',def.name);
    assert.ok(beats.slice(beats.indexOf('finish')).every(beat=>beat==='finish'),def.name);
    vfx.dispose();
  }
});

test('black hole pays the reserved damage exactly once at visible collapse for tap and held Q',()=>{
  for(const held of [false,true]){
    const actor={ctx:{renderer:{},scene:new T.Scene(),camera:new T.PerspectiveCamera()},world:floor,
      position:[0,0,0],options:{},magicHit:(_point:Vec,hit:SkillDef)=>hits.push(hit)};
    const hits:SkillDef[]=[];
    const runtime=new MagicRuntime(actor as unknown as SlimeCharacter);
    let ageSinceRelease=0;
    const hole={phase:'idle'};
    const fx={hole,start:()=>{hole.phase='open';},release:()=>{hole.phase='shut';},cancel:()=>{},time:()=>{},
      update(dt:number){if(hole.phase==='shut'&&(ageSinceRelease+=dt)>.55)hole.phase='burst';},
      dispose:()=>{}};
    Object.assign(runtime,{fx,started:true});
    const def=aimedSkillKit(false)[4].Q;
    runtime.cast('Q',def,[0,0,0],[0,0,-1],[0,0,-3]);
    runtime.qHold(held);
    for(let i=0;i<520;i++){
      runtime.update(1/60);
      if(hole.phase!=='burst')assert.ok(hits.every(hit=>hit.feedbackBeat==='pulse'));
    }
    const ticks=hits.filter(hit=>hit.feedbackBeat==='pulse').length;
    assert.equal(ticks,held?def.multiHits:3);
    assert.equal(hits.length,ticks+1);
    assert.equal(hits.at(-1)?.feedbackBeat,'finish');
    assert.equal(hits.reduce((sum,hit)=>sum+hit.damage,0),Math.round(def.damage*ticks/def.multiHits!));
    runtime.dispose();
  }
});

test('reduced motion keeps the confirmed block sound and disables visual hold and camera movement',()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
  Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches:true})});
  try{
    const sounds:string[]=[];
    const impact=new CombatImpact(new T.Scene(),cue=>sounds.push(cue.weight));
    const camera=new T.PerspectiveCamera();
    impact.hit('block',3,[0,1,-2],source,2);
    impact.render(camera,floor,()=>assert.deepEqual(camera.position.toArray(),[0,0,0]));
    impact.step(.1);
    impact.hit('break',3,[0,1,-2],source,2);
    impact.render(camera,floor,()=>assert.deepEqual(camera.position.toArray(),[0,0,0]));
    assert.equal(impact.holding(2),false);
    assert.equal(impact.attackHoldRemaining(source),0);
    assert.deepEqual(sounds,['block','break']);
    impact.dispose();
  }finally{
    if(descriptor)Object.defineProperty(globalThis,'matchMedia',descriptor);
    else Reflect.deleteProperty(globalThis,'matchMedia');
  }
});
