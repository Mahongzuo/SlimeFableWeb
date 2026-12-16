import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Resonance,specialDamage,retreat,type BodyKey,type Pilot} from '../src/slime/resonance';
import {strikePose} from '../src/slime/action-pose';
import {channelCastPose,startCastMotion,skillCastPose} from '../src/slime/cast-pose';
import {combos} from '../src/slime/elements';
import {Combat} from '../src/slime/combat';
import {createWorld} from '../src/slime/world';
import {Balance} from '../src/invasion/battle';
import {bosses} from '../src/invasion/book';
import {arts} from '../src/home/forms/loadout';

function pilot(element:number):Pilot{
 return {element,position:[0,1,0],forward:[0,0,-1],grounded:false,
  combat:new Combat([[0,0,-2.4]]),world:createWorld({surfaces:[{min:[-12,-12],max:[12,12],height:0}],boxes:[]})};
}
for(const fps of [24,30,60,120])test('air + swap + contact + counter at '+fps+' Hz',()=>{
 for(let i=0;i<9;i++){
  const p=pilot(i%6),r=new Resonance(),hits:string[]=[];
  const form:BodyKey=i<6?'slime':i===6?'phoebe':i===7?'guardian':'florolo';
  r.onBeat=a=>{assert.ok(a.kind==='plunge'?p.grounded:a.t-a.beat<=1/fps+.00001);hits.push(a.kind)};
  const step=()=>{for(let j=0;j<fps*.45;j++)r.tick(p,1/fps)};
  assert.ok(r.start(p,form));step();p.element=(p.element+1)%6;
  assert.ok(r.start(p,form));step();assert.equal(r.count,2);assert.ok(r.hang<=.36);
  assert.ok(r.start(p,form));step();assert.deepEqual(hits,['air1','air2']);
  p.grounded=true;r.land(p);r.land(p);step();assert.equal(r.count,0);
  assert.deepEqual(hits,['air1','air2','plunge']);
  r.ready();assert.ok(r.start(p,form));step();assert.equal(hits.at(-1),'counter');
  assert.equal(r.start(p,form),false);
  r.ready();step();step();assert.equal(r.start(p,form),false);
 }
});
test('all six combo budgets and poses, channel, skill slots and forms',()=>{
 for(let el=0;el<6;el++){
  const total=combos[el].reduce((v,s,i)=>{assert.ok(strikePose(el,i,s.hitStart,s.hitStart,s.hitEnd,[0,0,1]).light);return v+s.damage},0);
  const air=specialDamage(el,'air1')+specialDamage(el,'air2')+specialDamage(el,'plunge');
  assert.ok(Math.abs(air/total-.98)<.001);
  assert.ok(channelCastPose(el,.2,[0,0,1])?.light);
  for(const slot of ['E','R','Q'] as const){
    const motion=startCastMotion(el,slot,[0,0,1],true)!;motion.age=.1;
    assert.ok(skillCastPose(motion)?.light);
  }
 }
 assert.equal(arts.length,39);
});
test('stagger deferred during special, protected after vulnerable phase',()=>{
 assert.equal(bosses.length,95);
 const b=new Balance();b.add(40);b.add(30);b.add(30);
 assert.equal(b.advance(1,true),false);assert.ok(b.advance(.1,false));
 assert.equal(b.advance(1.2,false),false);b.add(100);assert.equal(b.value,0);
 b.advance(8,false);b.add(100);assert.ok(b.advance(.1,false));
});
test('counter preserves matchup scales and never stacks RPG multiplier; dodge cancels dive',()=>{
 const p=pilot(1),r=new Resonance(),c=p.combat,t=c.targets[0];
 t.health=1e5;
 for(const owned of [false,true]){
   c.ownsCounter=owned;c.nextHitMultiplier=()=>owned?1.6:3;
   c.applyHitToTarget(t,100,5,1,(_,d)=>assert.equal(d,owned?160:405),p.position,'primary','counter');
 }
 assert.ok(r.start(p,'slime',true));assert.ok(r.falling);r.interrupt();r.onBeat=()=>assert.fail();
 p.grounded=true;r.land(p);
 assert.ok(retreat([0,0,-1],[0,0,1]));
});
