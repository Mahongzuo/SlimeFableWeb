import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SkillRuntime} from '../src/slime/skills';
import {readJourney,mergeJourney,choose} from '../src/journey/state';
import {collectFacts,has,remember,slots,trials,worn} from '../src/journey/first';
import {freshSave} from '../src/game/save-codec';
import {ELEMENT_ORDER} from '../src/slime/elements';
test('18 native trials, free burst at zero energy, repeat cost and cooldown, no reset on re-entry',()=>{
 const s=freshSave(),j=readJourney(),runtime=new SkillRuntime();
 let free=false,spent=0;
 runtime.firstCast=trials(()=>j,()=>free,()=>{},()=>spent++);
 runtime.energy=0;
 assert.equal(runtime.cast(1,'Q'),null);
 assert.equal(runtime.cast(1,'E')?.slot,'E');
 assert.ok(runtime.getCooldown(1,'E')>0);
 assert.equal(spent,0);
 runtime.reset();free=true;
 for(const id of ELEMENT_ORDER)for(const key of slots){
  runtime.energy=0;
  const hud=runtime.snapshot(id).skills.find(v=>v.slot===key)!;
  assert.equal(hud.ready,true);assert.equal(hud.energyCost,0);
  const def=runtime.cast(id,key)!;assert.equal(def.slot,key);
  assert.equal(hud.trial,key==='Q');
  assert.equal(runtime.getCooldown(id,key),def.cooldown);
  assert.equal(runtime.energy,key==='Q'?0:def.energyGain*.5);
  assert.equal(runtime.cast(id,key),null);
  runtime.step(def.cooldown);
  runtime.energy=0;
  if(key==='Q')assert.equal(runtime.cast(id,key),null);
  runtime.energy=100;
  assert.equal(runtime.cast(id,key),def);
  assert.equal(runtime.getCooldown(id,key),def.cooldown);
  assert.equal(runtime.energy,100-def.energyCost);
 }
 assert.equal(spent,18);
 collectFacts(s,j);assert.ok(has(j,'all')&&has(j,'six'));
 choose(j,'title','six');assert.ok(worn(mergeJourney(readJourney(),j)));
 runtime.reset();runtime.energy=0;assert.equal(runtime.cast(1,'Q'),null);
});
test('disk merge before committing a trial cannot grant an extra free burst',()=>{
 let j=readJourney();
 const r=new SkillRuntime();r.energy=0;
 r.firstCast=trials(()=>j,()=>true,()=>{j=readJourney(j);remember(j,'cast/0/Q')},()=>assert.fail());
 assert.equal(r.cast(0,'Q'),null);assert.equal(r.energy,0);
});
test('no rewards for a random ocean seed, losing a completed match still counts',()=>{
 const s=freshSave(),j=readJourney();
 s.life.sailing={flag:456,waters:123,reserve:0,run:null};
 s.life.sports={matches:1,day:'',trained:1,ability:51};
 collectFacts(s,j);assert.ok(has(j,'sport'));assert.ok(!has(j,'sail'));
 const count=j.marks.length;collectFacts(s,j);assert.equal(j.marks.length,count);
});

import {layout,designs} from '../src/journey/design';
import {BUILD_ITEMS} from '../src/home/build-catalog';
import {activities,farmAdvice} from '../src/journey/activity';
import {CROPS} from '../src/life/catalog';
test('all starter designs are affordable and recognise clustered, not distant, props',()=>{
 for(const plan of designs()){
  assert.ok(plan.items.every(i=>BUILD_ITEMS[i]?.unlockLevel===1));
  assert.ok(plan.items.reduce((cost,i)=>cost+BUILD_ITEMS[i].price,0)<=40);
  const placed=plan.items.map((itemId,i)=>({itemId,x:i*4,z:0}));
  assert.deepEqual(layout(plan.items,placed),plan.items);
  placed[0].x=44;
  assert.ok(layout(plan.items,placed).length<plan.items.length);
 }
 const j=readJourney();choose(j,'design','garden');assert.equal(readJourney(j).choices.design.value,'garden');
});
test('recommendations respect supplies, facing, real invasions and previously tried games',()=>{
 const s=freshSave(),j=readJourney();
 s.life.records['gift-seeds']=2;
 const empty=farmAdvice(s,'farm-a');
 s.life.bag[Object.keys(CROPS)[0]]=1;
 assert.notEqual(farmAdvice(s,'farm-a'),empty);
 const local=()=>activities(s,j,[
  {id:'fish-harbor-pier',kind:'activity',label:'Fish',position:[0,0,5]},
  {id:'sports-swim',kind:'activity',label:'Pool',position:[0,0,-5]}
 ],[0,0,0],0);
 assert.equal(local()[0].key,'race');assert.equal(local().length,2);
 remember(j,'race');assert.equal(local()[0].key,'fish');
});

import {riverLevel,valleyHeight} from '../src/home/waterway';
import {pads} from '../src/journey/places';
test('the music platform and its approaches remain on dry ground above the willow river',()=>{
 const [x,,z]=pads.music;
 for(const dx of [-.7,0,.7])for(const dz of [-1,0,1])
   assert.ok(valleyHeight(x+dx,z+dz)>riverLevel+.1);
});
