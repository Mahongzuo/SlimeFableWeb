import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { readFileSync } from 'node:fs';
import { Terrain } from '../src/world-atlas/collision/terrain';
import { regions } from '../src/world-atlas/core/catalog';
import { createWorld } from '../src/slime/world';
import { stablePalace } from '../scripts/atlas-lighting.mjs';

function fixture(angle = 0) {
  const group = new T.Group();
  group.position.set(100,0,100);
  const c = Math.cos(angle), s = Math.sin(angle);
  const sets = new Map();
  const r = { ...regions.find(r=>r.id.endsWith('/beijing'))!, points:[], boxes:[] };
  const world = {sets, ctx:[{c,s}], wedges:[{group}],
    terrain:{height:()=>3},water:{levelAt:()=>undefined}};
  function add(name:string, geometry:T.BufferGeometry, yaw=0, scale=[1,1,1]){
    geometry.computeBoundingBox();
    const sorted = new Float32Array([1250*c-89*s,3,-1250*s-89*c,yaw+angle,...scale,0,1,1,1,0]);
    sets.set(name,{levels:[{geometry,material:{color:new T.MeshBasicMaterial()},run:{sorted,out:new Float32Array(12)}}]});
  }
  return {group,add,terrain:()=>new Terrain({world,T},r)};
}

test('Beijing gallery floor, back and posts collide while bays remain open across window changes',()=>{
  const {add,terrain}=fixture();
  add('gallery',new T.BoxGeometry(6,.89,4.8).translate(0,-.055,0));
  add('screen',new T.BoxGeometry(6,3.5,.32).translate(0,2.13,-1.73));
  add('courtGate',new T.CylinderGeometry(.14,.14,3.56,6).translate(0,2.16,1.78));
  add('p:woman',new T.BoxGeometry(3,3,3));
  const t=terrain();
  assert.ok(Math.abs(t.top(1251,-89,3,1)-3.39)<.001);
  for(const center of [1236,1250,1264]){
    const w=createWorld(t.window([center,3,-89]));
    assert.ok(Math.abs(w.support(1251,-89,3.4)!-3.39)<.001);
    assert.ok(w.moveCapsule([1251,3,-85.5],[0,0,-3]).position[2]>-86.6);
    assert.ok(w.moveCapsule([1251,3.39,-89],[0,0,-3]).position[2]>-90.57);
    assert.ok(w.moveCapsule([1250,3.39,-89],[0,0,3]).position[2]<-87.3);
    assert.ok(w.moveCapsule([1251,3.39,-89],[0,0,3]).position[2]>-86.1);
  }
});

test('closed-disc instance transform preserves yaw, off-centre origins and nonuniform scales',()=>{
  for(let i=0;i<8;i++){
    const {add,terrain}=fixture(i*Math.PI/4);
    const g=new T.BoxGeometry(4,3,.5).translate(0,1.5,2);
    add('v4/3/1/0',g,Math.PI/2,[2,1.5,3]);
    const t=terrain(),w=createWorld(t.window([1250,3,-89]));
    assert.ok(Math.abs(t.top(1256,-92,3)-7.5)<.001);
    assert.ok(Math.abs(w.cast([1254,4,-92],[1259,4,-92])!.point[0]-1255.25)<.001);
    assert.equal(w.cast([1254,4,-94],[1259,4,-94]),null);
    assert.equal(g.boundingBox!.min.z,1.75);
    assert.equal(t.structures.nearby(1290,-89,25).size,0);
  }
});

test('hidden detail posts and nested landmarks use local coordinates, animated meshes stay out',()=>{
  const {group,terrain}=fixture();
  const post=new T.Mesh(new T.BoxGeometry(.09,2,.09).translate(1252,4,-89));
  post.geometry.computeBoundingSphere();
  post.name='0|detail|17|-2';post.visible=false;group.add(post);
  const node=new T.Group();node.position.set(1250,3,-89);group.add(node);
  const landmark=new T.Mesh(new T.BoxGeometry(5,4,2));
  landmark.name='redeemer';landmark.position.set(-6,2,0);node.add(landmark);
  const moving=new T.Mesh(new T.BoxGeometry(3,3,3));moving.name='ball';node.add(moving);
  const w=createWorld(terrain().window([1250,3,-89]));
  assert.ok(w.cast([1251,4,-89],[1253,4,-89]));
  assert.ok(w.cast([1244,4,-91],[1244,4,-89]));
  assert.equal(w.cast([1248,4,-89],[1251,4,-89]),null);
});

test('palace shader attenuates tile highlights and replaces subpixel bars on both panel LODs',()=>{
  const patch=(file:string)=>stablePalace(file.split('/').pop(),readFileSync(
    'src/world-atlas/series/world-slices/upstream/src/'+file,'utf8').replaceAll('\r',''),
    (s:string,a:string,b:string)=>{assert.ok(s.includes(a),a);return s.replace(a,()=>b)});
  const palace=patch('maps/vol3/palace.js'),shader=patch('render/props.js');
  const streets=patch('maps/vol3/streets.js'),hip=patch('world/kit.js');
  assert.doesNotMatch(streets,/pts, 0\.046, 4/);
  assert.match(streets,/function shikumen/);
  assert.match(hip,/if \(ribbed && i % seg === 0\) u = 0/);
  assert.match(shader,/lattice\(cu-.5,span/);
  assert.doesNotMatch(palace,/6\.02, 0\.89, 4\.8/);
  assert.match(palace,/S\(dark.c, 63\)/);
  const labels=[...shader.matchAll(/case (\d+):/g)].map(m=>m[1]);
  assert.equal(labels.length,new Set(labels).size);
  assert.doesNotMatch(palace,/1.58 \+ j \* \(l \?/);
  assert.match(shader,/barIntegral/);
  assert.match(shader,/bumpN\(N, vW, s.h, relief\)/);
  assert.match(shader,/mix\(0.56, 0.34 \+ 0.2\*v, fade\)/);
});
