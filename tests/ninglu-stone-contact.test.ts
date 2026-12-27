import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gardenLanternBoxes,parkPosts} from '../src/home/lantern-light';
import {gardenPlanting} from '../src/home/garden-planting';
import {preserveStoneBoxes,stoneBoxes} from '../src/home/stone-contact';
import {riverStone} from '../src/home/island-art';
import {createWorld} from '../src/slime/world';
import type {Box} from '../src/slime/types';

function field(boxes:Box[]){
  return createWorld({indexBoxes:true,boxes,surfaces:[{min:[-100,-100],max:[100,100],height:0}]});
}

test('四盏矮路灯四面阻挡，侧边通行，高灯只补灯头',()=>{
  const boxes=gardenLanternBoxes(()=>0),world=field(boxes);
  for(const [x,z] of [[.45,18.35],[-2,22.25],[6.1,26.6],[12.2,27.45]]){
    assert.ok(world.support(x,z,Infinity,true)!>1.33);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const hit=world.moveCapsule([x-dx,0,z-dz],[2*dx,0,2*dz],.22,.52);
      assert.ok((x-hit.position[0])*dx+(z-hit.position[2])*dz>.36);
      const side=world.moveCapsule([x-dx+.56*dz,0,z-dz+.56*dx],[2*dx,0,2*dz],.22,.52);
      assert.equal(side.squeezed,false);
    }
  }
  for(const [x,z] of parkPosts){
    assert.equal(world.support(x,z,1,true),0);
    assert.ok(world.support(x,z,Infinity,true)!>4);
  }
});

test('风车坡与花圃每块石头有支撑，花草仍可穿行',()=>{
  const boxes:Box[]=[],root=gardenPlanting(()=>0,undefined,boxes);
  const world=field(boxes),m=new T.Matrix4();
  let count=0;
  for(const mesh of root.children as T.InstancedMesh[]){
    if(mesh.name!=='garden-foliage-stone')continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);const [x,y,z]=m.elements.slice(12,15);
      assert.ok(world.support(x,z,Infinity,true)!>y);count++;
    }
  }
  assert.equal(boxes.filter(b=>!b.name.endsWith('-crown')).length,count);
  for(const x of [15.1,23.8])assert.ok(world.support(x,x===15.1?57.6:57.2,Infinity,true)!>.3);
});

test('旋转、倾斜与非均匀缩放后的实石可站，低石可走',()=>{
  const mesh=new T.InstancedMesh(riverStone(4),new T.MeshBasicMaterial(),2);
  const pose=new T.Object3D();pose.position.set(3,.28,4);pose.rotation.set(.15,1.1,-.15);
  pose.scale.set(1.1,.75,.64);pose.updateMatrix();mesh.setMatrixAt(0,pose.matrix);
  pose.position.set(0,.06,0);pose.scale.set(.25,.10,.14);pose.updateMatrix();mesh.setMatrixAt(1,pose.matrix);
  const world=field(stoneBoxes(mesh,'test-rock'));
  const matrix=new T.Matrix4();mesh.getMatrixAt(0,matrix);
  const top=new T.Box3().setFromBufferAttribute(mesh.geometry.clone().applyMatrix4(matrix).getAttribute('position') as T.BufferAttribute).max.y;
  assert.ok(Math.abs(world.support(3,4,Infinity,true)!-top)<.012);
  // Approach along the stone's local Z to distinguish contact from sliding around a corner.
  const base=world.boxes[0],dx=Math.sin(base.yaw!),dz=Math.cos(base.yaw!);
  const hit=world.moveCapsule([3-2*dx,0,4-2*dz],[3*dx,0,3*dz],.22,.52);
  assert.ok(hit.squeezed&&(3-hit.position[0])*dx+(4-hit.position[2])*dz>.8);
  assert.ok(world.support(0,0,0,true)!>.10);
  assert.equal(world.moveCapsule([0,0,-1],[0,0,2],.22,.52).squeezed,false);
});

test('保护区礁岩分层，竹林石组不把枯枝当成可站顶面',()=>{
  const p={x:3,y:0,z:2,yaw:Math.PI/2,height:.543};
  const reef=field(preserveStoneBoxes('tidal-rocks',p));
  assert.ok(reef.support(3.09,2.74,Infinity,true)!>.52);
  assert.equal(reef.support(3.79,3.2,Infinity,true),0);
  const stones=preserveStoneBoxes('waterside-shore-stones',{...p,height:.776});
  assert.equal(stones.length,6);
  assert.ok(Math.max(...stones.map(b=>b.max[1]))<.3);
});
