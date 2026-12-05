import test from 'node:test';
import assert from 'node:assert/strict';
import {beijingDay} from '../src/life/clock';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';
import {claimed,emptyJournal,fighters,finishVictory,formJournal,readJournal,schedule,visitPoint} from '../src/home/forms/journal';

test('spawn uses three accessible districts, persists discoveries and repairs occupied sites locally',()=>{
  const book=emptyJournal(),day='2026-12-02',open=()=>true;
  schedule(book,day,'a',open);
  const before=structuredClone(book.visits),v=book.visits.guardian!;
  v.found=true;
  assert.equal(schedule(book,day,'a',open),false);
  assert.deepEqual(formJournal({forms:book} as any).visits,book.visits);
  assert.equal(new Set(Object.values(book.visits).map(v=>v.district)).size,3);
  const [bx,bz]=visitPoint(v);
  assert.equal(schedule(book,day,'a',(x,z)=>x!==bx||z!==bz),true);
  assert.equal(book.visits.guardian?.district,v.district);
  assert.equal(book.visits.guardian?.found,true);
  assert.notEqual(book.visits.guardian?.index,v.index);
  for(const id of ['phoebe','florolo'] as const)assert.deepEqual(book.visits[id],before[id]);
  assert.equal(schedule(book,'2026-12-03','a',open),true);
  for(const id of fighters)assert.equal(book.visits[id]?.found,false);
  assert.notDeepEqual(book.visits,before);
});

test('old saves, midnight victory, concurrent first rewards and export/import preserve forms',()=>{
  const original=freshSave(12345),other=structuredClone(original);
  const date=beijingDay(Date.parse('2026-12-02T15:59:59Z')),after=beijingDay(Date.parse('2026-12-02T16:00:01Z'));
  const initial=original.life.coins;
  assert.equal(formJournal(original.life).selected,'slime');
  assert.deepEqual(finishVictory(original.life,date,'phoebe',13),{firstWin:true,shells:15});
  assert.deepEqual(finishVictory(original.life,date,'phoebe',11),{firstWin:false,shells:0});
  finishVictory(other.life,date,'phoebe',12);
  finishVictory(other.life,date,'guardian',9);
  let merged=mergeSaveData(original,other);
  merged=mergeSaveData(merged,other);
  assert.equal(merged.life.coins,initial+30);
  const book=formJournal(merged.life);
  assert.equal(book.wins.phoebe,2);assert.equal(book.fastest.phoebe,11);
  assert.equal(claimed(book,after,'phoebe'),false);
  assert.deepEqual(finishVictory(merged.life,after,'phoebe',16),{firstWin:false,shells:15});
  book.selected='guardian';
  const restored=migrateAndSanitizeSave(JSON.parse(JSON.stringify(merged))).data;
  assert.deepEqual(restored.life.forms,book);
  assert.equal(readJournal({selected:'guardian',visits:{guardian:{district:'constructor',index:0,found:true}}} as any).selected,'guardian');
});

import {arts,rewards,saveKit,equipped,validKit,profiles} from '../src/home/forms/loadout';

test('越级补齐十招，重复胜利不重复发放，九套配置可独立保存和恢复',()=>{
  const save=freshSave(123),b=formJournal(save.life),date='2026-12-03';
  assert.equal(new Set(arts.map(a=>a.id)).size,39);
  for(const id of fighters){
    assert.deepEqual(['medium','hard','nightmare'].map(t=>rewards(b,id,t as any).length),[3,6,10]);
    assert.equal(arts.filter(a=>a.owner===id&&a.ultimate&&a.rank===3).length,1);
    finishVictory(save.life,date,id,6,'nightmare');
    finishVictory(save.life,date,id,5,'medium');
    assert.equal(rewards(b,id,'nightmare').length,0);
  }
  for(const p of profiles)assert.ok(saveKit(b,p,{E:'guardian.cage'}));
  assert.ok(saveKit(b,'phoebe',{R:'guardian.cage',Q:'phoebe.sun'}));
  assert.equal(equipped('phoebe',b.kits.phoebe!.kit,'Q')!.name,'天穹七曜');
  assert.ok(!validKit(b,'slime-0',{E:'guardian.cage',R:'guardian.wall'}));
  assert.ok(!validKit(b,'guardian',{Q:'phoebe.sun'}));
  assert.ok(!validKit(b,'phoebe',{E:'phoebe.sun'}));
  assert.ok(!validKit(b,'phoebe',{E:'phoebe.R'}));
  assert.ok(!validKit(b,'slime-2',{R:'constructor'}));
  const other=structuredClone(save);
  saveKit(other.life.forms!,'slime-4',{});
  const restored=migrateAndSanitizeSave(JSON.parse(JSON.stringify(mergeSaveData(save,other)))).data.life.forms!;
  assert.deepEqual(restored.kits['slime-4']!.kit,{});
  assert.deepEqual(restored.kits['slime-3']!.kit,{E:'guardian.cage'});
  assert.equal(restored.mastery.guardian,3);
  const old=readJournal({wins:{guardian:10},selected:'guardian',kits:b.kits});
  assert.equal(old.selected,'guardian');assert.deepEqual(old.kits,{});
  assert.equal(rewards(old,'guardian','medium').length,3);
});
