import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gardenSolidProps} from '../src/home/garden-regions';
import {propCollisionParts} from '../src/home/build-catalog';
import {pathDistance, WORLD} from '../src/world/map';
import {createWorld} from '../src/slime/world';

test('the farm mill clears the banyan, the bamboo grove and the path with its wheel and eaves',()=>{
  const mill=gardenSolidProps().find(p=>p.itemId==='watermill');
  assert.ok(mill);
  const boxes=propCollisionParts(mill);
  assert.ok(boxes.some(b=>b.name.endsWith('-wheel')));
  for(const b of boxes){
    const x=(b.min[0]+b.max[0])/2,z=(b.min[2]+b.max[2])/2;
    const r=Math.hypot(b.max[0]-x,b.max[2]-z);
    assert.ok(Math.hypot(x+90,z+14)>r+3.2);
    assert.ok(Math.hypot(x+99,z+18)>r+7.5);
    assert.ok(pathDistance(x,z)>r+3);
    assert.ok(x-r>WORLD.min[0]);
  }
  const world=createWorld({indexBoxes:true,boxes,surfaces:[]});
  assert.equal(world.support(-90,-16,20),null);
  assert.ok((world.support(mill.x,mill.z,20)??0)>mill.y+2);
  assert.ok(!gardenSolidProps([mill]).some(p=>p.itemId==='watermill'));
});
