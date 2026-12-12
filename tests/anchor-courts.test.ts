import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { onRoad, vehicleClearance } from '../src/world-atlas/collision/anchor-roads';
import { court } from '../src/world-atlas/anchors/courts';
import { finishes } from '../src/world-atlas/anchors/finishes';
import { islandAnchors } from '../src/home/anchors';
import { regions } from '../src/world-atlas/core/catalog';

test('only gemstones and light strips bypass the world shadow receivers', () => {
  const G = {uShadow0: {value: null}, uSunDir: {value: new T.Vector3()}};
  const atlas = finishes(T, '#73fafa', '#252849', false, {G, anchorLighting: '// disc lighting\n'});
  const home = finishes(T, '#73fafa', '#252849', true);
  for (const k of ['gold','ivory','enamel'] as const) {
    assert.equal(atlas[k].uniforms.uShadow0, G.uShadow0);
    assert.equal(atlas[k].uniforms.uSunDir, G.uSunDir);
    assert.match(atlas[k].fragmentShader, /sunShadow\(W,n\)/);
    assert.match(atlas[k].fragmentShader, /shadeSurface\(.*visibility\)/);
    assert.doesNotMatch(atlas[k].fragmentShader, /\bpower\b|\bflare\b/);
    assert.ok(home[k].isMeshStandardMaterial);
    assert.equal(home[k].emissive.getHex(), 0);
  }
  for (const m of [atlas,home]) for (const k of ['gem','rune'] as const) {
    assert.match(m[k].fragmentShader, /power/);
    assert.doesNotMatch(m[k].fragmentShader, /sunShadow/);
  }
});

test('an asphalt triangle excludes the court even when its centre is on the sidewalk', () => {
  const geometry = new T.BufferGeometry();
  geometry.setIndex([0,1,2]);
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,3,0, 10,3,0, 0,3,10],3));
  geometry.setAttribute('aMat',new T.Float32BufferAttribute([12,0,0,0,12,0,0,0,12,0,0,0],4));
  const cell=[{geometry}];
  assert.ok(onRoad(cell,1,3,1,0));
  assert.ok(onRoad(cell,6,3,6,1.5));
  assert.ok(!onRoad(cell,6,3,6,1));
  assert.ok(!onRoad(cell,1,12,1,1));
  assert.ok(!onRoad(cell,9,3,9,1));
});

test('traffic lanes and rotated parking survive empty frames and discard other districts',()=>{
  const ctx={c:0,s:1}, path={data:[15,1,0,1,0,0]};
  const movers=[{ctx,name:'v:bus',path,lane:2},{ctx:{},name:'v:car',path:{data:[100,1,0,1,0,0]}}];
  const sets=new Map([['v:car',{levels:[{run:{sorted:[32,1,9,0,1]}}]}]]);
  const free=vehicleClearance({ctx:[ctx],life:{movers},sets},0);
  assert.ok(!free(20,1,0,1));
  assert.ok(!free(-9,1,32,1));
  assert.ok(free(100,1,0,1));
  assert.ok(free(20,8,0,1));
});

test('the two court silhouettes fit their clearance envelope and keep the landing open',()=>{
  for(const main of [true,false]){
    const root=new T.Group(),scale=main?1:.41;
    court(T,root,{},main);
    root.updateMatrixWorld();
    const v=new T.Vector3();
    let radius=0, height=0;
    for(const mesh of root.children as T.Mesh[]){
      const p=mesh.geometry.attributes.position;
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld).multiplyScalar(scale);
        radius=Math.max(radius,Math.hypot(v.x,v.z));
        height=Math.max(height,v.y);
        assert.ok(v.z<0||Math.abs(v.x)>(main?1:.58));
      }
    }
    assert.ok(radius<(main?3.35:1.65));
    assert.ok(main?height>6:height<1.3);
  }
});

test('all six islands and forty regions retain their stable travel destinations',()=>{
  const all=[...islandAnchors,...regions.flatMap(r=>r.points.filter(p=>p.kind!=='poi'))];
  assert.equal(all.filter(p=>p.kind==='main').length,46);
  assert.equal(all.filter(p=>p.kind==='beacon').length,136);
  for(const s of islandAnchors.filter(p=>['crystal-palace','cliff-house'].includes(p.island))){
    const side=s.island==='cliff-house'?1:-1;
    const x=s.x-(s.island==='cliff-house'?-710:846);
    assert.ok(x*side<0 && Math.abs(x)+3.35<5.7);
  }
});

import { IslandAnchors } from '../src/home/anchor-field';
import { BEACON_REWARD_PREFIX } from '../src/life/shell-wallet';
import { freshSave, migrateAndSanitizeSave } from '../src/game/save-codec';

test('island visits persist beyond the first beacon and recover paid visits without repaying',()=>{
  const {life}=freshSave(), coins=life.coins;
  life.records[BEACON_REWARD_PREFIX+'home/marsh']=5;
  const beacons=islandAnchors.filter(v=>v.kind==='beacon');
  let current=beacons[0],saves=0;
  // Exercise the production traversal order with only rendering stubbed out.
  const anchors=Object.assign(Object.create(IslandAnchors.prototype),{
    host:{life,busy:()=>false,toast:()=>{},save:()=>saves++,
      player:()=>({grounded:true,position:current.land,swimming:false,submerged:false})},
    models:new Map(islandAnchors.map(v=>[v.id,{distance(){},update(){}}])),burst:new Map(),
  }) as IslandAnchors;
  assert.ok(anchors.unlocked('home/marsh'));
  for(const site of beacons){
    current=site;
    anchors.update(1,.016);
    anchors.update(2,.016);
    assert.ok(anchors.unlocked(site.id),site.id);
  }
  const restored=migrateAndSanitizeSave(JSON.parse(JSON.stringify({...freshSave(),life}))).data.life;
  assert.equal(restored.coins,coins+5*(beacons.length-1));
  assert.deepEqual(new Set(restored.home?.anchorsLit),new Set(beacons.map(s=>s.id)));
  assert.equal(saves,beacons.length-1);
});
