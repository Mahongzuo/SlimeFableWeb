import assert from 'node:assert/strict';
import test from 'node:test';
import {freshSave} from '../src/game/save-codec';
import {readJourney,choose} from '../src/journey/state';
import {discovery,build,gate} from '../src/journey/projects';
import {brickHint,fishLesson,invitation,nextUse,programme,newTile} from '../src/journey/recommend';
import {claimStarter,awardCare} from '../src/life/companion-care';
import {starterIds} from '../src/life/companion-catalog';
import {measure,gained,gainText,recalled} from '../src/journey/feedback';
import {beginOuting,currentOuting,outingLines,recordFinish,recordOutcome,validReturn,takeOuting,type Outing} from '../src/game/outing';
import {archiveGuide} from '../src/level/archive-guide';
import {changeShells} from '../src/life/shell-wallet';
import {addHomeXp} from '../src/life/unlocks';

test('adopting makes a build possible, deferring is reversible and preserves the save',()=>{
  const s=freshSave(),j=readJourney();
  assert.equal(invitation(j,discovery(s,j)),undefined);
  assert.ok(claimStarter(s.life,starterIds[0]));
  const out=discovery(s,j);
  const pick=invitation(j,out)!;
  assert.equal(pick.project,'park');
  choose(j,'learn/pass/'+pick.key,'1');
  assert.equal(invitation(readJourney(j),out),undefined);
  choose(j,'learn/pass/'+pick.key,'');
  assert.equal(invitation(readJourney(j),out)?.project,'park');
  assert.equal(j.levels.park,undefined);
  assert.ok(build(j,'park',out));
  assert.ok(!build(j,'park',out));
  assert.equal(invitation(j,out),undefined);
  assert.match(nextUse('park',j,out),/2/);
});
test('visits alone do not unlock an imprint, unrelated finds leave room for the latest trip',()=>{
  const s=freshSave(),j=readJourney();
  s.visited.push('0101-1864');assert.equal(discovery(s,j).porch.length,0);
  s.completed.push('0101-1864');claimStarter(s.life,starterIds[1]);
  assert.equal(invitation(j,discovery(s,j),'porch')?.project,'porch');
  j.levels={porch:1,park:1,market:1};
  assert.ok(gate(j,'fair',discovery(s,j)).build);
  assert.equal(invitation(j,discovery(s,j))?.project,'fair');
});
test('reward summary uses actual caps and does not count a different pet or lost funds',()=>{
  const s=freshSave();
  claimStarter(s.life,starterIds[0]);const pet=s.life.home!.ranch!.animals[0];
  pet.affection=495;
  const old=measure(s);assert.ok(awardCare(pet,'outings'));
  assert.equal(awardCare(pet,'outings'),false);
  addHomeXp(s.life,60);changeShells(s.life,8,'earn','sport');
  const now=measure(s),g=gained(old,now);
  assert.deepEqual(g,{level:2,xp:60,shells:8,bond:5});
  assert.ok(gainText(g).includes('+5'));
  assert.equal(gained(now,{...now,pet:'other',bond:500}).bond,0);
  assert.equal(gained(now,now).xp,0);
  const j=readJourney();choose(j,'learn/gains','60:8:2:5/0:0:0:15');
  assert.equal(recalled(readJourney(j)).length,2);
});
test('fishing modes and the creative shortcut do not give conflicting guidance',()=>{
  assert.match(fishLesson(true),/绿条|green/);
  assert.match(fishLesson(true),/下落|fall/);
  assert.doesNotMatch(fishLesson(true),/右移|slide right/);
  assert.doesNotMatch(fishLesson(true,true),/张力|tension/);
  assert.match(fishLesson(false),/张力|tension/);
  const s=freshSave();claimStarter(s.life,starterIds[1]);s.souvenirs=['a','b','c','d'];
  assert.match(brickHint(s),/1/);s.life.home!.creative=true;assert.equal(brickHint(s),'');
  s.life.home!.creative=false;s.souvenirs.push('e');assert.equal(brickHint(s),'');
  assert.ok(newTile(s,true));assert.equal(newTile(s,false),'');
  s.life.home!.creative=true;assert.equal(newTile(s,true),'');
});
test('festival features only completed venues, the chosen exhibit and the current program',()=>{
  const j=readJourney(),out=discovery(freshSave(),j);
  out.market=[{id:'one',name:'Apple'},{id:'two',name:'Peach'}];
  out.music=[{id:'song',name:'Garden'}];
  j.levels.market=1;choose(j,'show/market','two');
  assert.equal(programme(j,out).length,1);
  assert.match(programme(j,out)[0],/Peach/);
  j.levels.music=1;
  assert.match(programme(j,out)[1],/Garden/);
  choose(j,'program','dance');assert.doesNotMatch(programme(j,out)[1],/Garden/);
  assert.equal(programme(readJourney(j),out).length,2);
});
test('return receipts are read once, check source and revision, never credit the wallet',()=>{
  const s=freshSave(),id='0101-1864';s.meta!.revision=12;s.completed=[id];s.souvenirs=[id];
  const store=new Map<string,string>();
  Object.assign(globalThis,{window:new EventTarget(),sessionStorage:{
    getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)
  }});
  try{
    const before=JSON.stringify(s);
    beginOuting(id,id,false);
    assert.equal(takeOuting(id,id,s),undefined);
    recordOutcome(s,id,'completed',true,0);
    recordOutcome(s,id,'souvenirs',true,0);
    const o=takeOuting(id,id,s)!;
    assert.ok(o.first&&o.souvenir===id&&o.won);
    assert.equal(takeOuting(id,id,s),undefined);
    assert.equal(validReturn(o,'other',id,s,o.at),false);
    assert.equal(validReturn({...o,revision:13},id,id,s,o.at),false);
    assert.equal(validReturn(o,id,id,s,o.at+4000000),false);
    beginOuting(id,id,true);
    recordOutcome(s,id,'completed',true,8);
    recordFinish(s,id,'t',undefined);
    const practice=takeOuting(id,id,s)!;
    assert.ok(practice.practice&&!practice.first&&!practice.paid&&!practice.souvenir);
    assert.equal(outingLines(practice).length,1);
    assert.equal(JSON.stringify(s),before);
    beginOuting(id,id,false);
    recordOutcome(s,id,'completed',false,0);
    assert.ok(currentOuting()?.won&&!currentOuting()?.first);
  }finally{
    Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'sessionStorage');
  }
});
test('a repeated chapter can still earn a first gate win without a new souvenir',()=>{
  const s=freshSave(),id='0101-1864';
  s.meta!.revision=3;s.completed=[id];
  const o:Outing={id,route:id,run:'a',created:s.meta!.createdAt,revision:3,won:true,first:false,practice:false,paid:8,at:500};
  s.homeDaily={date:'2026-12-26',gates:[1],shards:[],spots:[],lastWin:id};
  assert.ok(validReturn(o,id,id,s,500));assert.equal(outingLines(o).length,2);
  assert.ok(!validReturn({...o,practice:true},id,id,s,500));
  assert.ok(!validReturn({...o,paid:999},id,id,s,500));
  assert.ok(!validReturn({...o,won:false},id,id,s,500));
  delete s.homeDaily.lastWin;assert.ok(!validReturn(o,id,id,s,500));
});
test('all three archive stories have an entry, recovery step and optional collectible',()=>{
  for(const id of ['1112-1954','1112-1980','1112-2014']){
    const g=archiveGuide(id)!;assert.ok(g.repair&&g.steps.length>=3&&g.optional);
  }
});
