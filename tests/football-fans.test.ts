import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fanSeats,FootballFans} from '../src/home/football-fans';
import {courtContact} from '../src/home/sports-contact';

test('twenty animals on each stand fit real seats and keep both aisles clear',()=>{
  const court={x:191,y:.79,z:86,sport:'football' as const};
  const seats=courtContact(court).filter(b=>b.name.endsWith('StandSeat')),fans=fanSeats();
  assert.equal(seats.length,210);
  assert.equal(fans.length,40);
  assert.equal(new Set(fans.map(f=>[f.x,f.z].join())).size,40);
  for(const side of [-1,1]){
    const block=fans.filter(f=>f.side===side);
    assert.equal(block.length,20);
    assert.equal(new Set(block.map(f=>f.species)).size,5);
    for(const f of block){
      assert.notEqual(Math.abs(f.column),4);
      assert.ok(seats.some(b=>Math.abs((b.min[0]+b.max[0])/2-court.x-f.x)<.001&&
        Math.abs((b.min[2]+b.max[2])/2-court.z-f.z)<.001&&Math.abs(b.max[1]-court.y-f.y)<.001));
    }
  }
});

test('spectators track the ball, celebrate either team once, settle and release instanced geometry',()=>{
  const c={x:131,y:.79,z:86},fans=new FootballFans(c),scene=new T.Scene();
  scene.add(fans.root);
  const m={score:[0,0] as [number,number],ball:{x:-36,y:0,z:0}};
  const first=(name:string)=>{
    const mesh=fans.root.getObjectByName(name) as T.InstancedMesh;
    const matrix=new T.Matrix4();mesh.getMatrixAt(0,matrix);return matrix.elements;
  };
  const height=()=>first('fan-body')[13];
  fans.update(.04,m);
  const y=height(),a=first('fan-head-0')[8];
  const shoulder=()=>new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(first('fan-paws')))
    .sub(new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(first('fan-body'))));
  const pivot=shoulder();
  m.ball.x=36;fans.update(.04,m);
  assert.ok(first('fan-head-0')[8]>a);
  assert.equal(height(),y);
  for(const team of [1,0]){
    m.score[team]++;
    let peak=0;
    for(let i=0;i<75;i++){
      fans.update(.04,m);peak=Math.max(peak,height()-y);
      assert.ok(shoulder().distanceTo(pivot)<.00001);
    }
    assert.ok(peak>.15&&peak<=.2);
    assert.equal(height(),y);
  }
  const batches=fans.root.children.length;
  assert.ok(batches<=10);
  let freed=0;
  fans.root.children.forEach(o=>(o as T.InstancedMesh).geometry.addEventListener('dispose',()=>freed++));
  fans.dispose();
  assert.equal(freed,batches);
  assert.equal(scene.children.length,0);
});
