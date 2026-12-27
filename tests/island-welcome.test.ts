import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';
import {Save,SAVE_KEY} from '../src/game/save';
import {studioCopy} from '../src/game/island-slot';
import {BuildHistory} from '../src/home/build-history';
import {ensureHome} from '../src/life/state';
import {readJourney} from '../src/journey/state';
import {starterIds} from '../src/life/companion-catalog';
import {claimStarter,buyRation} from '../src/life/companion-care';
import {giftStarterSeeds} from '../src/life/farming';
import {CROPS} from '../src/life/catalog';
import {changeShells} from '../src/life/shell-wallet';
import {freeRation,freeYardItem,spendYardGift,stageWelcome,welcomeTotal,yardGifts} from '../src/life/welcome';

test('888 comes in five permanent, unordered gifts, never income or a duplicate seed pack',()=>{
  let s=freshSave();
  giftStarterSeeds(s.life);
  assert.equal(stageWelcome(s)?.amount,288);
  assert.equal(stageWelcome(s),undefined);
  s.journey=readJourney();s.journey.marks.push('visit/home','first/plant');
  assert.equal(stageWelcome(s),undefined);
  s.life.records['island-secret-harbor-arch']=1;
  assert.equal(stageWelcome(s)?.amount,200);
  s.life.cropHarvestRevision=1;
  assert.equal(stageWelcome(s)?.amount,100);
  s.journey.levels.park=1;
  assert.equal(stageWelcome(s)?.amount,200);
  assert.ok(claimStarter(s.life,starterIds[0]));
  assert.equal(stageWelcome(s)?.amount,100);
  assert.equal(s.life.wallet?.todayGranted,888);
  assert.equal(s.life.earnedShells,0);
  s=migrateAndSanitizeSave(JSON.parse(JSON.stringify(s)),Date.now()+90*86400000).data;
  assert.equal(welcomeTotal(s.life),888);assert.equal(s.life.coins,888);
  assert.equal(stageWelcome(s),undefined);assert.equal(giftStarterSeeds(s.life),false);
  for(const k of Object.keys(CROPS))assert.equal(s.life.bag[k],5);
});
test('credit older grants, retroactive journeys and separate copies',()=>{
  const s=freshSave();
  changeShells(s.life,40,'grant');s.life.records['home-starter-grant']=1;
  assert.equal(stageWelcome(s)?.amount,248);
  const studio=studioCopy(s,'copy');
  studio.journey=readJourney();studio.journey.marks.push('first/island');
  assert.equal(stageWelcome(studio),undefined);
  s.journey=readJourney();s.journey.marks.push('first/island','first/build','first/harvest','first/pet');
  assert.equal(stageWelcome(s)?.amount,600);
  assert.equal(s.life.coins,888);assert.equal(studio.life.coins,288);
  assert.equal(stageWelcome(s),undefined);
});
test('one free ration is not lost on an ineligible action and does not consume earned shells',()=>{
  const s=freshSave(),l=s.life;
  stageWelcome(s);assert.ok(freeRation(l));
  assert.equal(buyRation(l,'absent'),false);
  assert.ok(claimStarter(l,starterIds[0]));const a=l.home!.ranch!.animals[0];
  l.coins=0;
  assert.ok(buyRation(l,a.id));assert.equal(a.care?.reserve,3);
  assert.equal(freeRation(l),false);assert.equal(buyRation(l,a.id),false);
  a.care!.reserve=1;l.coins=3;
  assert.ok(buyRation(l,a.id));assert.equal(l.coins,0);
});
test('undo and redo restore individual yard gifts without undoing the first construction award',()=>{
  const s=freshSave(),l=s.life,history=new BuildHistory();ensureHome(l);
  stageWelcome(s);
  const before=history.begin(l);
  assert.ok(yardGifts.every(id=>freeYardItem(l,id)));
  assert.ok(spendYardGift(l,'bench'));assert.equal(spendYardGift(l,'bench'),false);
  assert.equal(freeYardItem(l,'cedar'),false);
  l.home!.voxels=[{x:1,y:0,z:50,blockId:'vx-wood',paidShells:0}];
  history.commit(l,before);
  assert.equal(stageWelcome(s)?.amount,200);
  assert.ok(history.restore(l,false));assert.ok(freeYardItem(l,'bench'));
  assert.ok(history.restore(l,true));assert.equal(freeYardItem(l,'bench'),false);
  assert.equal(l.coins,488);assert.equal(stageWelcome(s),undefined);
});
test('a missing gift from another tab is reconciled only once',()=>{
  const a=freshSave(),b=structuredClone(a);
  stageWelcome(a);stageWelcome(b);b.life.cropHarvestRevision=1;stageWelcome(b);
  const next=mergeSaveData(a,b);
  assert.equal(next.life.coins,388);assert.equal(mergeSaveData(next,b).life.coins,388);
});
test('a failed save rolls back wallet and receipt, and a retry grants exactly once',()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const disk=new Map<string,string>();let fail=true,paid=0;
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:(k:string)=>disk.get(k)??null,
      setItem:(k:string,value:string)=>{if(fail&&k===SAVE_KEY)throw Error('full');disk.set(k,value)}
    }});
    const s=new Save();
    s.startWelcome(n=>paid+=n);
    assert.equal(paid,0);assert.equal(s.data.life.coins,0);assert.equal(welcomeTotal(s.data.life),0);
    fail=false;assert.ok(s.write().ok);assert.ok(s.write().ok);
    const after=new Save();after.startWelcome(n=>paid+=n);
    assert.equal(paid,288);assert.equal(after.data.life.coins,288);
  }finally{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else Reflect.deleteProperty(globalThis,'localStorage')}
});
