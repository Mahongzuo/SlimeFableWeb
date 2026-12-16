import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Combat,type CombatTarget,type ResolvedContact} from '../src/slime/combat';
import {Tide,type TideSound} from '../src/slime/tide';
import {TideVfx} from '../src/slime/tide-vfx';
import {aimedSkillKit,SkillRuntime} from '../src/slime/skills';
import {MagicRuntime} from '../src/magic/runtime';
import {FormCombat} from '../src/home/forms/combat';
import {createWorld} from '../src/slime/world';
import type {SlimeCharacter} from '../src/slime/character';
import type {Vec} from '../src/slime/types';

const q=aimedSkillKit(false)[0].Q;
const center:Vec=[0,12,0];
const noop=()=>{};
const hit:ResolvedContact={kind:'hit',direction:[0,0,1],damage:12};
function setup(){
  const combat=new Combat([center,[1,12,0],[0,0,0],[2,12,0],[8,12,0]]);
  const [a,b,below,behind,far]=combat.targets;
  combat.blocked=(_,p)=>p===behind.position;
  const sounds:TideSound[]=[];
  const tide=new Tide(combat,undefined,s=>sounds.push(s));
  const open=()=>tide.open(center,q,0,noop,noop);
  return {combat,tide,a,b,below,behind,far,open,sounds};
}
test('time stop preserves aim, cost and cooldown, 54 through 94 base, one detonation per target',()=>{
  for(let count=0;count<=4;count++){
    const {tide,a,b,below,behind,far,open}=setup();
    const skills=new SkillRuntime(aimedSkillKit(false));
    assert.deepEqual([q.damage,q.range,q.radius,q.duration,q.cooldown,q.energyCost],[36,10,4.8,2.5,16,100]);
    assert.ok(skills.cast(0,'Q'));open();
    assert.equal(a.health,84);assert.equal(a.aura,0);assert.ok(tide.frozen(a));
    for(let i=0;i<count;i++){tide.strike(a,hit,center);tide.update(.2,.2*(i+1));}
    tide.update(2.49-count*.2,2.49);assert.ok(tide.frozen(a));
    tide.update(.01,2.5);tide.burst(2.5);
    assert.equal(tide.frozen(a),false);
    assert.deepEqual([a.health,b.health,a.hits,b.hits],[66-count*10,66,2,2]);
    for(const t of [below,behind,far])assert.equal(t.hits,0);
    assert.equal(skills.energy,0);assert.equal(skills.getCooldown(0,'Q'),16);
  }
});
test('multi-hit cap, separate marks, pet and guard exclusions, early burst and late arrival',()=>{
  const {combat,tide,a,b,open,sounds}=setup();open();
  combat.applyHitToTarget(a,1,0,0,noop); // pet path
  tide.strike(a,{...hit,kind:'block'},center);tide.strike(b,{...hit,damage:0},center);
  assert.equal(tide.count(a)+tide.count(b),0);
  tide.strike(b,hit,center);
  for(let i=0;i<6;i++){
    tide.strike(a,hit,center);tide.update(.199,0);tide.strike(a,hit,center);
    assert.equal(tide.count(a),Math.min(i+1,4));tide.update(.001,0);
  }
  const late={...b};combat.targets.push(late);
  tide.burst(1.2);tide.update(3,4.2);
  assert.deepEqual([a.health,b.health,late.health],[25,56,84]);
  assert.deepEqual(sounds,['open',1,2,3,4,'burst']);
});
test('guard rejects freeze, guard break permits it, death and cleared encounters never hit replacements',()=>{
  const {combat,tide,a,b,open}=setup();
  combat.resolveDefense=t=>({kind:t===a?'block':'break',damage:7});
  open();assert.ok(!tide.frozen(a));assert.ok(tide.frozen(b));
  const next={...b};combat.targets[1]=next;tide.update(.1,.1);
  assert.equal(tide.remaining,0);assert.ok(!tide.frozen(next));tide.burst(.2);assert.equal(next.hits,1);
  open();next.health=0;tide.update(.2,.4);assert.equal(tide.remaining,0);
  next.health=100;open();tide.reset();tide.update(4,5);assert.equal(next.health,93);
});
test('dynamic home opponents activate combat, training posts stay out, marks survive element inputs',()=>{
  const combat=new Combat([center]);
  const tide=new Tide(combat,undefined,undefined,combat.targets);
  assert.equal(tide.hasEnemies,false);
  const enemy:CombatTarget={...combat.targets[0],id:37};combat.targets.push(enemy);
  assert.equal(tide.hasEnemies,true);
  const actor={ctx:{renderer:{},scene:new T.Scene(),camera:new T.PerspectiveCamera()},tide,
    magicHit:(p:Vec)=>tide.open(p,q,0,noop,noop)};
  const magic=new MagicRuntime(actor as unknown as SlimeCharacter);
  magic.cast('Q',q,center,[0,0,-1],center);magic.cancel();
  assert.ok(tide.frozen(enemy));assert.equal(combat.targets[0].hits,0);
  for(const el of [2,3]){
    combat.applyHitToTarget(enemy,2,el,.25,(t,_d,_el,_r,res)=>tide.strike(t,res,center));
    tide.update(.25,.25);
  }
  assert.equal(tide.count(enemy),2);
  magic.endExploration();assert.ok(!tide.frozen(enemy));magic.dispose();
  assert.equal(aimedSkillKit(true)[0].Q.range,0);
});
test('field opens at cast height and removes all geometry on expiry and reset',()=>{
  const scene=new T.Scene(),combat=new Combat([center]),t=combat.targets[0];
  const tide=new Tide(combat,new TideVfx(scene));
  tide.open(center,q,0,noop,noop);
  assert.equal(scene.getObjectByName('still-tide')?.position.y,12);
  for(let i=0;i<4;i++){tide.strike(t,hit,center);tide.update(.21,.21*i);}
  tide.update(1.4,2.24);tide.update(.27,2.51);tide.update(.7,3.21);
  assert.equal(scene.children.length,0);
  tide.open(center,q,4,noop,noop);tide.reset();assert.equal(scene.children.length,0);
});

test('island guardian blocks a frontal tide, freezes on shield break and clears marks on exit',()=>{
  const combat=new Combat([]),tide=new Tide(combat);
  const actor={combat,tide,element:0,world:createWorld({boxes:[],surfaces:[{min:[-10,-10],max:[10,10],height:0}]}),
    position:[0,0,2] as Vec,forward:[0,0,-1],velocity:[0,0,0],grounded:true,elapsed:0,
    magicFrozen:(t:CombatTarget)=>tide.frozen(t),toast:noop,setMood:noop,spawnFloatingText:noop};
  combat.attackOrigin=()=>actor.position;
  const game=new FormCombat(actor as unknown as SlimeCharacter,{event:noop,finish:noop});
  game.start('guardian',[0,0,0]);
  const foe=combat.targets[0],results:string[]=[];
  const cast=()=>tide.open(foe.position,q,actor.elapsed,(_t,_d,_e,_r,res)=>results.push(res.kind),noop);
  cast();assert.ok(!tide.frozen(foe));
  for(let i=0;i<2;i++)combat.applyHitToTarget(foe,20,0,0,noop,actor.position);
  cast();assert.deepEqual(results,['block','break']);assert.equal(game.foeGuard,0);
  const pos=[...foe.position];
  for(let i=0;i<60;i++){actor.elapsed+=1/60;tide.update(1/60,actor.elapsed);game.update(1/60);}
  assert.ok(game.foeStopped);assert.deepEqual(foe.position,pos);
  game.stop();assert.equal(tide.remaining,0);assert.equal(combat.targets.length,0);
});
