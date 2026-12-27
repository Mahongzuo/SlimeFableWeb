import assert from 'node:assert/strict';
import test from 'node:test';
import {StreetWalk,streetPath,streetSegment} from '../src/home/neighbors/navigation.ts';
import {allowedStreet,type Point} from '../src/home/neighbors/roster.ts';
import type {Vec} from '../src/slime/types.ts';
import {shoreCover,coastalBands} from '../src/world/coastal-meadow.ts';
import {coastExtensionAt,coastBeachWeight,IslandCoastSystem} from '../src/world/island-coast.ts';
import {HomeMeadows} from '../src/home/foliage/grass-ism.ts';
import {makeExpansionSlot} from '../src/world/expansion.ts';
import {MarineModels} from '../src/home/marine-models.ts';
import * as THREE from 'three';

const clear=()=>false;
const world=(block=(_x:number,_z:number)=>false)=>({
  support:()=>0,fluid:()=>null,
  moveCapsule([x,y,z]:Vec,[dx,,dz]:Vec){
    const squeezed=block(x+dx,z+dz);
    return {position:[x+dx,y,z+dz] as Vec,squeezed};
  }
});
function solve(search:ReturnType<typeof streetPath>){
  for(let i=0;i<200;i++){const v=search.next();if(v.done)return v.value}
  throw Error('search exceeded local budget');
}

test('street path turns around a fence, follows valid chords and never cuts across the plaza',()=>{
  const from:Vec=[0,0,40],goal:Point=[4,40];
  const w=world((x,z)=>x>1.1&&x<2.7&&Math.abs(z-40)<1.1);
  assert.equal(streetSegment(w,from,goal,clear),undefined);
  const path=solve(streetPath(w,from,goal,clear));
  assert.ok(path.length>=3);assert.deepEqual(path.at(-1),goal);
  let p=from;
  for(const q of path){const at=streetSegment(w,p,q,clear);assert.ok(at);p=at}
  assert.equal(streetSegment(world(),[-31.03,0,33.94],[-30.95,34.01],clear),undefined);
  const corner=solve(streetPath(world(),[-32,0,32],[-29,35],clear));
  assert.ok(corner.length>1);assert.deepEqual(corner.at(-1),[-29,35]);
  for(const q of corner)assert.ok(allowedStreet(...q));
});
test('unreachable, flooded and high ground stay closed',()=>{
  const from:Vec=[0,0,40],goal:Point=[3,40];
  assert.equal(streetSegment({...world(),fluid:()=>1},from,goal,clear),undefined);
  assert.equal(streetSegment({...world(),support:()=>.4},from,goal,clear),undefined);
  assert.deepEqual(solve(streetPath(world((x)=>x>1),from,goal,clear)),[]);
});
test('a walking resident re-plans around a new obstruction with bounded speed and turn',()=>{
  let at:Vec=[0,0,40],yaw=-1.55,changed=false,detour=false;
  const nav=new StreetWalk(),goal:Point=[4,40],dt=1/30;
  const blocked=(x:number,z:number)=>changed&&Math.hypot(x-2,z-40)<.72;
  const w=world();
  for(let i=0;i<510;i++){
    if(at[0]>.6)changed=true;
    const r=nav.advance(w,at,goal,dt,1,yaw,false,blocked,{left:3});
    const next=nav.turn(yaw,r.heading??yaw,dt);
    assert.ok(Math.abs(next-yaw)<=3.351*dt);
    assert.ok(Math.hypot(at[0]-r.at[0],at[2]-r.at[2])<=dt+.00001);
    at=r.at;yaw=next;
    assert.ok(!blocked(at[0],at[2]));
    if(Math.abs(at[2]-40)>.7)detour=true;
  }
  assert.ok(detour&&Math.hypot(at[0]-4,at[2]-40)<.11);
});
test('yielding to a player stays latched after clearing the contact distance',()=>{
  const nav=new StreetWalk(),origin:Point=[.55,40],p:Vec=[0,0,40];
  const target=nav.avoidPlayer([.55,0,40],p,origin,.55);
  assert.deepEqual(target,[1,40]);
  for(const d of [.68,.71,.72,.8,1,1.2])assert.equal(nav.avoidPlayer([d,0,40],p,origin,d),target);
  assert.equal(nav.avoidPlayer([1.5,0,40],p,origin,1.5),origin);
});
test('coastal meadow tapers over variable widths on all four sides, clear of water and the mill race',()=>{
  const weight=(x:number,z:number,y=1)=>shoreCover(x,z,y,coastExtensionAt(x,z),coastBeachWeight(x,z),.22);
  assert.equal(weight(-107,-7.2,4),0);
  assert.equal(weight(-107,4,-.28),0);
  for(const [x,z,dx,dz] of [[-106,0,-1,0],[31,0,1,0],[-100,-31,0,-1],[-100,142,0,1]]){
    const widths:number[]=[];
    for(let i=0;i<100;i++){
      let area=0;
      for(let d=.25;d<12;d+=.25){
        const xx=x+dx*d+Math.abs(dz)*i,zz=z+dz*d+Math.abs(dx)*i;
        assert.equal(coastalBands.filter(b=>xx>=b.min[0]&&xx<b.max[0]&&zz>=b.min[1]&&zz<b.max[1]).length,1);
        area+=weight(xx,zz)*.25;
      }
      widths.push(area);
    }
    assert.ok(Math.max(...widths)-Math.min(...widths)>1.5);
  }
});

test('coastal fields use the drawn bank height, leave purchased land free, and release all batches',t=>{
  t.mock.method(MarineModels.prototype,'load',()=>new Promise(()=>{}));
  const ctx={THREE,scene:new THREE.Scene(),U:{uTime:{value:0},uGrassDensity:{value:1}},
    mats:{toon:()=>new THREE.MeshStandardMaterial()},grassField:undefined as HomeMeadows|undefined};
  const grass=ctx.grassField=new HomeMeadows(ctx);
  const coast=new IslandCoastSystem(ctx);
  const count=()=>coast.root.children.filter(c=>c.name==='coastal-meadow').length;
  const update=()=>grass.update(new THREE.PerspectiveCamera(),new THREE.Vector4(),1);
  const cover=(x:number,z:number)=>{
    const mask=grass.groundMask;
    return mask.pixels[2*(z-mask.origin.y)*1024+2*(x-mask.origin.x)];
  };
  update();assert.equal(count(),4);
  const slot=makeExpansionSlot(-3,0),z=Math.round((slot.min[1]+slot.max[1])/2);
  const x=-107;
  assert.ok(cover(x,z)>0);
  assert.equal(grass.groundAt(x,z),null);
  const mesh=coast.root.getObjectByName('island-coastal-shelf')!;
  const ray=new THREE.Raycaster(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0));
  ray.layers.enableAll();
  assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.y-coast.surfaceAt(x,z)!)<1e-5);
  coast.syncExpansions([{id:slot.id,gx:slot.gx,gz:slot.gz,theme:'farmland',unlockedAt:1}]);
  update();assert.equal(count(),4);
  assert.equal(cover(x,z),0);assert.equal(coast.surfaceAt(x,z),undefined);
  coast.dispose();update();
  assert.equal(count(),0);assert.equal(grass.stats.fields,0);
});
