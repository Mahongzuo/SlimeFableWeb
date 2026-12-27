import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {HomeBuilder} from '../src/home/builder';
import {nativeTrunks} from '../src/home/build-clearance';
import {houseId} from '../src/home/houses/design';
import {ensureHome,freshLife} from '../src/life/state';
import {VoxelEngine} from '../src/home/voxel-engine';

// Exercise the same plan validator as preview, click, edit and the workshop.
function site(){
  const b=Object.create(HomeBuilder.prototype);
  b.host={life:freshLife(),ground:()=>0,fluid:()=>null};
  b.frontier={structuralBoxes:()=>[]};
  b.trunks=[];
  const problem=(extra={})=>b.placementProblem({id:'',itemId:'tudor',x:0,y:0,z:50,yaw:0,scale:1,...extra},[]);
  return {b,problem};
}

test('seeded trees reserve scaled trunks in world space, not foliage or the whole grove',()=>{
  const scene=new THREE.Scene(),root=new THREE.Group();
  root.name='zone-park'; root.position.set(0,0,50); scene.add(root);
  const trees=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),2);
  trees.name='tree-trunks';
  trees.setMatrixAt(0,new THREE.Matrix4().makeScale(1.3,1.3,1.3).setPosition(3,0,0));
  trees.setMatrixAt(1,new THREE.Matrix4().makeTranslation(-8,0,0));
  root.add(trees);
  const {b,problem}=site();
  b.trunks=nativeTrunks(scene);
  assert.equal(problem(),'树干占地');
  assert.equal(problem({yaw:Math.PI/2}),'');
  assert.equal(problem({width:4}),'');
  assert.equal(problem({x:-8}),'树干占地');
  assert.equal(problem({x:24.8,z:12.2}),'树干占地');
});

test('a shallow channel between centre and corners blocks a wide house but leaves dry banks usable',()=>{
  const {b,problem}=site();
  b.host.fluid=(x:number)=>Math.abs(x-1.55)<.24?.03:null;
  assert.equal(problem(),'地基需要连续陆地');
  assert.equal(problem({width:2}),'');
  assert.equal(problem({width:2,yaw:Math.PI/2}),'地基需要连续陆地');
  b.host.ground=()=>.12;
  assert.equal(problem(),'');
  b.host.fluid=()=>.8;
  for(const itemId of ['waterside-lily','stone-bridge','waterside-stilt-house'])assert.equal(problem({itemId}),'');
});

test('the rotated workshop porch uses the same exclusions as the main house',()=>{
  const {b,problem}=site();
  const design={shape:0,porch:true},house={itemId:houseId,house:{design},width:6,depth:4,yaw:Math.PI/2};
  b.trunks=[{x:3,z:50,radius:.4}];
  assert.equal(problem(house),'树干占地');
  design.porch=false;
  assert.equal(problem(house),'');
  design.porch=true;
  b.trunks=[];
  b.host.fluid=(x:number)=>x>2.9?.03:null;
  assert.equal(problem(house),'地基需要连续陆地');
  design.porch=false;
  assert.equal(problem(house),'');
});

test('a cedar porch and its individual stair treads cannot cover trees or shallow water',()=>{
  const {b,problem}=site();
  const cabin={itemId:'cedar'};
  b.trunks=[{x:-1.8,z:53,radius:.3}];
  assert.equal(problem(cabin),'树干占地');
  assert.equal(problem({...cabin,deck:false}),'');
  b.trunks=[];
  b.host.fluid=(x:number,z:number)=>z>54&&x>1?.1:null;
  assert.equal(problem(cabin),'地基需要连续陆地');
  assert.equal(problem({...cabin,yaw:Math.PI/2}),'');
});

test('a blocked block in a blueprint rejects the whole transaction, including in preview',()=>{
  const voxels=Object.create(VoxelEngine.prototype),life=freshLife();
  life.coins=300;
  voxels.host={life,siteProblem:(x:number)=>x===1.5?'树干占地':''};
  voxels.lookup=new Map();
  const bp={blocks:[0,1].map(x=>({x,y:0,z:0,blockId:'vx-plaster'}))};
  ensureHome(life);
  const before=structuredClone(life);
  for(const preview of [true,false]){
    assert.equal(voxels.stampBlueprint(bp,0,0,50,0,preview).reason,'树干占地');
    assert.deepEqual(life,before);
  }
});
