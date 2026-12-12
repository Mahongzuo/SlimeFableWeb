import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Build} from '../src/home/islands/glass/build';
import {assemble} from '../src/home/islands/glass/exhibition';
import {cliff,palace,pools} from '../src/home/islands/glass/sites';
import layout from '../src/home/islands/glass/layout.json';
import {cliffHouse} from '../src/home/islands/glass/baths';
import {coast} from '../src/home/islands/glass/coast';
import {landscape} from '../src/home/islands/glass/botany';

test('hotel, veranda and bathing gallery have valid linked instances and contiguous deck',()=>{
  const data=gunzipSync(readFileSync(new URL('../public/ocean/glass/headland.bin.gz',import.meta.url)));
  const b=new Build(cliff),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  assemble(Uint8Array.from(data).buffer,b,{enamel:mat,glass:mat});
  const group=b.root.getObjectByName('Headland hotel')!;
  assert.ok(group.children.length>=8);
  const families=new Set<number>();
  for(const item of group.children){
    assert.ok(item instanceof T.InstancedMesh);
    assert.ok(item.instanceMatrix.array.every(Number.isFinite));
    assert.ok(item.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(item.geometry.index!.array.every(i=>i<item.geometry.attributes.position.count));
    for(const i of item.geometry.attributes.family.array)families.add(i);
  }
  for(const k of [1,2,3,5,12,13,14,15,16,17,18])assert.ok(families.has(k));
  b.root.updateMatrixWorld(true);
  for(const z of [12.97,12.1,8.4,5.8,4.1,3.4,1,-5,-10]){
    for(const x of [60.8,62,63.2]){
      const from=b.root.position.clone().add(new T.Vector3(x,13,z));
      const hits=new T.Raycaster(from,new T.Vector3(0,-1,0),0,3).intersectObject(group);
      assert.equal(hits.length,1,'single walking surface '+[x,z]);
      assert.ok(Math.abs(hits[0].distance-2.6)<.001);
    }
  }
  for(const y of [3,5,7,9.25])for(const x of [39,48,54,72,84]){
    const from=b.root.position.clone().add(new T.Vector3(x,y,28));
    const [hit]=new T.Raycaster(from,new T.Vector3(0,0,-1),0,17).intersectObject(group);
    assert.ok(hit&&hit.distance>7,'unbroken rock wall '+[x,y]);
  }
  b.dispose();assert.equal(group.parent,null);
});

test('rooms, planting beds and furniture stay clear of the slide and all seven pools',()=>{
  const build=new Build(cliff);coast(build);cliffHouse(build);landscape(build);
  for(const [x,z,w,d] of pools){
    const c=build.root.position;
    const overlap=build.boxes.filter(box=>box.min[1]<c.y+4.2&&box.max[1]>c.y+3.3&&
      box.min[0]<c.x+x+w/2-.05&&box.max[0]>c.x+x-w/2+.05&&
      box.min[2]<c.z+z+d/2-.05&&box.max[2]>c.z+z-d/2+.05);
    assert.deepEqual(overlap,[]);
  }
  assert.equal(build.fluids.length,7);
  build.dispose();
});

test('palace plant placements stay in register with barriers and preserve the entry axis',()=>{
  const b=new Build(palace);landscape(b);
  const {grove,cypress,border,urn,pots}=layout.plants;
  assert.ok(grove.length>=60&&border.length>=70&&pots.length>=30&&urn.length>=12);
  for(const [x,y,z,,scale] of [...grove,...cypress,...border]){
    assert.ok(Math.abs(x)>7.5&&scale>0);
    assert.ok(layout.boxes.some(([cx,cy,cz])=>Math.hypot(cx-x,cz-z)<.01&&cy>y));
  }
  b.dispose();
});
