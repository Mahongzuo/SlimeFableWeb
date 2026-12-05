import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWillowGeometry} from '../src/home/foliage/tree-ism';
import {gardenBambooGeometry} from '../src/home/foliage/bamboo-ism';
import {PLANT_MAT} from '../src/home/procgen/plants';
import {portalAngles, portalRadius, portalSlots, plazaCenter} from '../src/home/layout';

test('庭院竹丛的枝叶和竹竿都在原模型占地内',()=>{
  const {wood,foliage}=gardenBambooGeometry();
  for(const geometry of [wood,foliage]){
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox!;
    assert.ok(Math.max(-min.x,-min.z,max.x,max.z)<=1.4);
    assert.ok(min.y>=-.01 && max.y>3 && max.y<=3.577);
    geometry.dispose();
  }
});

test('柳冠和垂枝共用图集，树冠不采到柳帘或相邻竹叶',()=>{
  const {wood,leaves}=buildWillowGeometry();
  const uv=leaves.getAttribute('uv'), tile=leaves.getAttribute('sourceMat');
  const used=new Set<number>();
  for(let i=0;i<uv.count;i++){
    const id=tile.getX(i), x=uv.getX(i), y=uv.getY(i);
    used.add(id);
    assert.ok(id===PLANT_MAT.LEAF ? x<.5&&y>.5 : x>.5&&y<.5);
  }
  assert.deepEqual(used,new Set([PLANT_MAT.LEAF,PLANT_MAT.WITHE]));
  wood.dispose();leaves.dispose();
});

test('时庭六处门槛沿用真实门位，全部落在铺装内',()=>{
  assert.equal(portalAngles.length,6);
  for(const slot of portalSlots){
    const a=portalAngles[slot.slot-1]*Math.PI/180;
    const dx=slot.position[0]-plazaCenter[0],dz=slot.position[2]-plazaCenter[2];
    assert.ok(Math.hypot(dx-portalRadius*Math.cos(a),dz-portalRadius*Math.sin(a))<1e-6);
    assert.ok(Math.hypot(dx,dz)+1.69<9.72);
  }
});
