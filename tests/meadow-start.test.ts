import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,migrateAndSanitizeSave} from '../src/game/save-codec';
import {CROPS} from '../src/life/catalog';
import {giftStarterSeeds,plant} from '../src/life/farming';
import {fighters,finishVictory,formBonus,formJournal,readJournal} from '../src/home/forms/journal';
import {arts,known,ranks,saveKit} from '../src/home/forms/loadout';

test('全部田间种子各五份，旧礼包可补领，播种后重读不刷库存',()=>{
  for(const old of [false,true]){
    const save=freshSave(123),l=save.life;
    if(old){l.records['gift-seeds']=1;l.bag['seed-corn']=8;}
    assert.ok(giftStarterSeeds(l));
    for(const k of Object.keys(CROPS))assert.equal(l.bag[k],old&&k==='seed-corn'?13:5);
    assert.ok(plant(l,'farm-1-0','seed-cabbage',Date.now()));
    const restored=migrateAndSanitizeSave(JSON.parse(JSON.stringify(save))).data.life;
    assert.equal(giftStarterSeeds(restored),false);
    assert.equal(restored.bag['seed-cabbage'],4);
  }
});

test('零胜场可切换三人并装原招，不能提前装挑战招式',()=>{
  for(const id of fighters){
    const b=readJournal({selected:id});
    assert.equal(b.selected,id);assert.equal(formBonus(b,id),0);
    assert.equal(arts.filter(a=>a.owner===id&&known(b,a)).length,3);
    assert.ok(saveKit(b,id,{E:id+'.E'}));
    assert.ok(!saveKit(b,id,{E:arts.find(a=>a.owner===id&&a.rank===1)!.id}));
    assert.deepEqual(readJournal(b).kits,b.kits);
  }
  assert.equal(readJournal({selected:'invalid' as any}).selected,'slime');
});

test('强化按对手最高胜档，重复和降档不叠加，旧胜场按普通计算',()=>{
  const l=freshSave(123).life,b=formJournal(l),day='2026-12-04';
  for(const [i,tier] of ranks.entries()){
    finishVictory(l,day,'guardian',10,tier);
    finishVictory(l,day,'guardian',9,'normal');
    assert.equal(formBonus(readJournal(b),'guardian'),5*(i+1));
    assert.equal(formBonus(b,'phoebe'),0);
    assert.equal(arts.filter(a=>a.owner==='guardian'&&known(b,a)).length,[3,6,9,13][i]);
  }
  finishVictory(l,day,'florolo',10,'nightmare');
  assert.equal(formBonus(b,'florolo'),20);
  assert.equal(formBonus(readJournal({wins:{phoebe:23}}),'phoebe'),5);
});
