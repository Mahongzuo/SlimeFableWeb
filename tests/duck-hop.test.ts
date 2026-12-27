import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {claimStarter,DAY,petAsset} from '../src/life/companion-care';
import {aim,bank,inReach,key,memory,remember,recollection} from '../src/home/duck-hop/story';

test('the same dry patch supports three landing choices and two remembered sides',()=>{
  assert.equal(aim(bank.x-.6).landing,'crown');
  assert.deepEqual(aim(bank.x-.2),{landing:'planks',side:'left'});
  assert.deepEqual(aim(bank.x+.2),{landing:'planks',side:'right'});
  assert.equal(aim(bank.x+.6).landing,'pool');
  for(const dx of [-.7,0,.7])assert.equal(inReach(bank.x+dx,bank.z),true);
  assert.equal(inReach(bank.x+1.5,bank.z),false);
  assert.equal(inReach(bank.x,bank.z+2),false);
});
test('first memory is per animal, survives growth and does not overwrite an earlier landing',()=>{
  const life=freshLife(),now=Date.now();
  assert.ok(claimStarter(life,'ranch-duckling',now));
  const a=life.home!.ranch!.animals[0],b={...a,id:'other'};
  const first=aim(bank.x-.24);
  assert.equal(memory(life,a.id),undefined);
  assert.ok(remember(life,a.id,first,()=>true));
  assert.equal(recollection(life,b),'');
  assert.ok(remember(life,b.id,aim(bank.x+.75),()=>true));
  assert.ok(remember(life,a.id,aim(bank.x+.75),()=>assert.fail('no duplicate write')));
  const copy=JSON.parse(JSON.stringify(life));
  assert.equal(petAsset(a,now+DAY*8),'ranch-pekin-duck');
  assert.deepEqual(memory(copy,a.id),first);
  assert.equal(memory(copy,b.id)?.landing,'pool');
  assert.notEqual(recollection(copy,a),recollection(copy,b));
  assert.equal(life.coins,0);
});
test('failed first save can be retried, corrupt memory does not count, copied islands are independent',()=>{
  const a=freshLife(),b=structuredClone(a);
  assert.equal(remember(a,'pal',aim(bank.x),()=>false),false);
  assert.equal(key('pal') in a.records,false);
  a.records[key('pal')]=99;
  assert.equal(memory(a,'pal'),undefined);
  assert.ok(remember(a,'pal',aim(bank.x),()=>true));
  assert.equal(memory(a,'pal')?.landing,'planks');
  assert.equal(memory(b,'pal'),undefined);
});
