import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SkillVfxSystem, type SkillEffectCallbacks} from '../src/slime/skill-vfx';
import {SKILL_KITS, LEGACY_SKILL_KITS, type SkillDef} from '../src/slime/skills';
import {CombatImpact} from '../src/slime/combat-impact';
import type {Vec} from '../src/slime/types';

function fixture(balanced=false) {
  const scene=new THREE.Scene();
  const vfx=new SkillVfxSystem({THREE,scene},()=>balanced);
  const hits:{p:Vec;def:SkillDef}[]=[];
  const cb:SkillEffectCallbacks={
    sampleTerrain:()=>0, getTargetPositions:()=>[], onSpawnBurst(){},
    onSkillHitArea(p,def){ hits.push({p,def}); },
  };
  const meshes=(name:string)=>scene.getObjectsByProperty('name',name) as THREE.Mesh[];
  return {scene,vfx,cb,hits,meshes};
}

test('wind E follows the clipped travel segment including zero travel and resets both surfaces and motes',()=>{
  for(const balanced of [false,true]){
    const {vfx,cb,meshes,hits}=fixture(balanced);
    for(const distance of [4.5,.22,0,1.6]){
      const end:Vec=[distance,.3,0];
      vfx.triggerSkill(SKILL_KITS[1].E,[0,0,0],[1,0,0],cb,undefined,end);
      assert.deepEqual(hits.splice(0).map(x=>x.p),[[distance/2,0,0],end]);
      vfx.update(.06,cb);
      assert.equal(meshes('gale-slipstream').length,distance===0?0:balanced?3:5);
      for(const mesh of [...meshes('gale-slipstream'),...meshes('gale-exit')]){
        mesh.updateWorldMatrix(true,false);
        const pos=mesh.geometry.getAttribute('position');
        for(let i=0;i<pos.count;i++){
          const point=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
          assert.ok(point.x>=-1e-5 && point.x<=distance+1e-5 && Number.isFinite(point.y+point.z));
        }
      }
      vfx.reset();
      assert.equal(meshes('gale-foot').length,0);
      assert.equal(vfx.activeCount,0);
    }
    vfx.dispose();
  }
});

test('R follows the original three blocked and unblocked paths, keeps all timed cuts and reuses materials',()=>{
  const {vfx,cb,hits,meshes}=fixture();
  const materials=new Set<THREE.Material|THREE.Material[]>();
  const def=SKILL_KITS[1].R;
  const forward:Vec=[0,0,1];
  cb.castWall=(_,end)=>end[0]>1?[1,0,2]:undefined;
  for(let run=0;run<5;run++){
    vfx.triggerSkill(def,[0,0,0],forward,cb);
    const blades=meshes('gale-scythe');
    assert.equal(blades.length,6);
    assert.equal(meshes('gale-wake').length,3);
    // Wake, edge and pulse share one shader pool; their roles may rotate on reuse.
    vfx.root.traverse((obj:THREE.Object3D)=>{
      if(obj instanceof THREE.Mesh && obj.material.userData.kitKey==='jade')materials.add(obj.material);
    });
    assert.equal(materials.size,9);
    for(let i=1;i<=80;i++){
      vfx.update(1/40,cb);
      assert.equal(hits.length,3*[.14,.28,.4,.72,.86].filter(mark=>i>=Math.ceil(mark*52)).length);
      if(i===23){
        const centers=blades.map(m=>m.parent!.parent!.position);
        assert.equal(centers[2].z,def.range);
        assert.ok(centers[4].z<2 && centers[0].z>6);
      }
      if(i===39)assert.ok(blades[2].parent!.parent!.position.y>1.9);
      if(i===53)assert.equal(meshes('gale-wake').length,0);
    }
    assert.equal(hits.filter(h=>h.def.feedbackBeat==='finish').length,3);
    assert.ok(hits.every(h=>h.def.damage===Math.round(def.damage*.26) && h.def.radius===def.radius));
    hits.length=0;
    assert.equal(vfx.activeCount,0);
    assert.equal(meshes('gale-scythe').length,0);
  }
  vfx.triggerSkill(LEGACY_SKILL_KITS[1].Q,[0,0,0],forward,cb);
  assert.equal(meshes('gale-scythe').length,0);
  vfx.dispose();
});

test('casting alone creates no hit shards, confirmed E pierces and a subsequent block resets pooled orientation',()=>{
  const scene=new THREE.Scene(), hit=new CombatImpact(scene);
  const source={kind:'skill',batch:2,slot:'E'} as const;
  hit.cast(1,source);
  assert.equal(scene.children.length,0);
  hit.hit('contact',1,[0,1,0],source,1,undefined,[0,0,1]);
  const group=scene.children[0];
  assert.equal(group.children[0].rotation.x,Math.PI/2);
  assert.equal(hit.attackHoldRemaining(source),0);
  hit.step(.3);
  hit.hit('block',1,[0,1,0],source,1);
  assert.equal(group.children[0].rotation.x,0);
  assert.equal((group.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>).material.color.getHex(),0xffd779);
  hit.dispose();
  assert.equal(scene.children.length,0);
});

