import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Mesh,MeshStandardMaterial} from 'three';
import {isKeepsake,specialties,souvenirSpecialties} from '../content/atlas-goods';
import {onDisplay,setDisplay} from '../src/world-atlas/goods/display';
import {SouvenirDisplay} from '../src/home/souvenir-display';
import {makeSpecialty,disposeSpecialty} from '../src/world-atlas/goods/model';
import {gather} from '../src/world-atlas/goods/collect';
import {eatFood} from '../src/life/cooking';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';
import {cottageData,placeFurniture} from '../src/home/homestead';

test('all forty destinations have five foods and five distinct low-poly souvenirs',()=>{
  const counts=new Map<string,number>(), hashes=new Set<string>();
  for(const item of specialties){
    const category=item.region+'/'+isKeepsake(item.id);
    counts.set(category,1+(counts.get(category)??0));
    const group=makeSpecialty(item), hash=createHash('sha256');
    assert.ok(group.userData.triangles>0 && group.userData.triangles<=3000,item.id+' '+group.userData.triangles);
    assert.ok(group.children.length<=6);
    for(const part of group.children){
      assert.ok(part instanceof Mesh && part.material instanceof MeshStandardMaterial);
      for(const key of ['position','color']){
        const data=part.geometry.getAttribute(key).array;
        assert.ok(data.every(Number.isFinite));
        hash.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
      }
    }
    hashes.add(hash.digest('hex'));disposeSpecialty(group);
  }
  for(const field of ['id','en','zh','cn','english'] as const)assert.equal(new Set(specialties.map(it=>it[field])).size,400,field);
  assert.equal(hashes.size,400);assert.equal(counts.size,80);
  assert.ok([...counts.values()].every(n=>n===5));
});

test('souvenirs can be displayed, swapped, moved, saved and taken down in the actual courtyard',()=>{
  const save=freshSave(),life=save.life,[one,two]=souvenirSpecialties;
  const table=new SouvenirDisplay();
  assert.equal(setDisplay(life,0,one.id),false);
  gather(life,one.id);gather(life,two.id);
  assert.equal(eatFood(life,one.id).ok,false);
  assert.ok(setDisplay(life,1,one.id));table.sync(life);
  assert.ok(table.group.getObjectByName(one.id));assert.equal(life.bag[one.id],1);
  assert.ok(setDisplay(life,2,one.id));assert.equal(onDisplay(life)[1],undefined);
  table.sync(life);assert.equal(table.group.children.filter(o=>o.name===one.id).length,1);
  assert.ok(setDisplay(life,2,two.id));table.sync(life);
  assert.equal(table.group.getObjectByName(one.id),undefined);assert.ok(table.group.getObjectByName(two.id));
  const restored=migrateAndSanitizeSave(save).data;
  assert.equal(onDisplay(restored.life)[2]?.id,two.id);
  assert.ok(setDisplay(restored.life,2));const merged=mergeSaveData(save,restored);
  table.sync(merged.life);assert.equal(table.group.getObjectByName(two.id),undefined);
  assert.equal(merged.life.coins,24);assert.equal(merged.life.bag[two.id],1);
});

test('a first pickup pays for real furniture, persists after eating, and renews at Beijing midnight',()=>{
  const food='local-beijing-douzhi', time=Date.UTC(2026,11,10,15,59,59),life=freshSave().life;
  assert.equal(gather(life,food,time),12);
  cottageData(life);assert.equal(placeFurniture(life,'chair',5,-4.5,0),true);
  assert.equal(life.coins,3);assert.equal(life.cottage!.furniture.at(-1)?.paidShells,9);
  const tasted=eatFood(life,food,time);
  assert.equal(tasted.buff?.effect,'fishing_bar');assert.equal(tasted.buff?.until,time+900000);
  assert.equal(eatFood(life,food,time).ok,false);assert.equal(life.dex[food].n,1);
  const restored=migrateAndSanitizeSave({...freshSave(),life},time).data.life;
  assert.equal(gather(restored,food,time),0);assert.equal(restored.coins,3);
  assert.equal(gather(restored,food,time+1000),3);assert.equal(restored.coins,6);
  assert.equal(restored.bag[food],1);assert.equal(restored.dex[food].n,2);
});

test('parallel collection and tasting union uniquely and pay the shared wallet once',()=>{
  const a=freshSave(), b=freshSave(), [one,two]=specialties.map(i=>i.id);
  const t=Date.now();
  gather(a.life,one,t);gather(b.life,one,t);gather(b.life,two,t);
  eatFood(b.life,one,t);gather(a.life,one,t+86400000);
  const merged=mergeSaveData(a,b), again=mergeSaveData(merged,b);
  for(const s of [merged,again]){
    assert.equal(s.life.coins,27);assert.equal(s.life.bag[one],1);assert.equal(s.life.bag[two],1);
    assert.equal(s.life.dex[one].n,2);assert.equal(s.life.dex[two].n,1);
  }
});
