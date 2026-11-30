import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {BUILD_ITEMS, BUILD_CATALOG, propCollisionParts, canPlaceProp} from '../src/home/build-catalog';
import {studioObjects,studioItemId,studioCapabilities,propDimensions} from '../src/home/studio/model-catalog';
import {CABIN_FLOOR,resolveCabinLayout} from '../src/world/linqi/studio/cabin-layout.js';
import {assetPaths} from '../src/world/linqi/studio/asset-paths.js';
import {createWorld} from '../src/slime/world';
import type {PlacedProp} from '../src/life/state';

const prop = (itemId:string, extra={}) => ({id:'fixture',itemId,x:-45,y:1,z:160,yaw:0,scale:1,...extra});
test('complete DreamWorld catalogue coverage; legacy entries and shipped previews resolve',()=>{
  assert.equal(studioObjects.length,155);
  assert.equal(new Set(studioObjects.map(o=>studioItemId(o.id))).size,155);
  assert.equal(BUILD_CATALOG.filter(def=>def.sourceId).length,130);
  for(const o of studioObjects){
    const id=studioItemId(o.id),def=BUILD_ITEMS[id];
    assert.ok(def,id);
    assert.ok(existsSync('public'+def.thumb),id+' image');
    assert.ok(studioCapabilities(id),id+' options');
    const restored=JSON.parse(JSON.stringify(prop(id,{width:def.width*1.25,depth:def.depth*.9,yaw:.4})));
    const boxes=propCollisionParts(restored);
    assert.equal(boxes.length>0,def.solid,id);
    for(const box of boxes)for(const i of [0,1,2]){
      assert.ok(Number.isFinite(box.min[i])&&box.max[i]>box.min[i],id+' invalid collision box '+box.name);
    }
  }
  for(const path of Object.values(assetPaths))assert.ok(existsSync('public'+path),path as string);
  assert.equal(studioObjects.filter(o=>o.category==='animal').length,37);
  assert.equal(studioItemId('water-stilt'),'waterside-stilt-house');
  assert.deepEqual(propDimensions(BUILD_ITEMS.cedar,prop('cedar',{scale:1.2})),{width:5.4*1.2,depth:4.2*1.2});
});
test('editable cedar porch, roof and open door track the generated cabin dimensions',()=>{
  const p=prop('cedar',{width:7,depth:3.2,ridgeRise:2.7}) as PlacedProp & {width:number;depth:number;ridgeRise:number};
  const parts=propCollisionParts(p,()=>p.y),world=createWorld({boxes:parts,surfaces:[]});
  const layout=resolveCabinLayout({x:0,z:0,a:0,w:p.width,d:p.depth,ridgeRise:p.ridgeRise},{strokes:[]},{height:()=>0});
  assert.ok(parts.some(b=>b.name?.includes('step')));
  const doorX=p.x+layout.entry.u,doorZ=p.z+p.depth/2;
  assert.equal(world.cast([doorX,p.y+CABIN_FLOOR+.55,doorZ+1],[doorX,p.y+CABIN_FLOOR+.55,doorZ-1],.08),null);
  assert.ok(world.cast([p.x-p.width/2+.3,p.y+1.2,doorZ+.5],[p.x-p.width/2+.3,p.y+1.2,doorZ-.5],.05));
  assert.ok(Math.abs(world.support(doorX,doorZ+.7,p.y+CABIN_FLOOR)!-(p.y+CABIN_FLOOR))<.03);
  const taller=propCollisionParts({...p,ridgeRise:3.7} as PlacedProp);
  assert.ok(Math.max(...taller.map(b=>b.max[1]))>Math.max(...parts.map(b=>b.max[1]))+.8);
});
test('resized curved bridge fits sloping banks, trees block their trunk and aquatic animals require water',()=>{
  const p=prop('stone-bridge',{width:8,depth:2}),parts=propCollisionParts(p,x=>1+.12*(x-p.x));
  const decks=parts.filter(b=>b.name?.includes('deck'));
  assert.ok(decks.length>20);
  assert.ok(decks.at(-1)!.max[1]-decks[0].max[1]>.8);
  assert.equal(Math.max(...decks.map(b=>b.max[0]))-Math.min(...decks.map(b=>b.min[0])),8);
  const trunk=propCollisionParts(prop('pine'))[0];assert.equal(trunk.climbable,false);
  const fish=BUILD_ITEMS.koi;
  assert.equal(canPlaceProp(fish,-20,50,1,[],1,null).ok,false);
});
