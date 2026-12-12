import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SkillVfxSystem, type SkillEffectCallbacks} from '../src/slime/skill-vfx';
import {SlashVfxSystem} from '../src/slime/slash-vfx';
import {SKILL_KITS} from '../src/slime/skills';
import type {Vec} from '../src/slime/types';

function setup(balanced=false) {
  const scene=new T.Scene();
  const vfx=new SkillVfxSystem({THREE:T,scene},()=>balanced);
  const hits:Vec[]=[];
  const cb:SkillEffectCallbacks={
    sampleTerrain:()=>0, getTargetPositions:()=>[], onSpawnBurst(){},
    onSkillHitArea(p){hits.push([...p]);},
  };
  return {scene,vfx,cb,hits};
}

test('water shot tracks swept contact, stays transparent and pops once without adding damage',()=>{
  const {scene,vfx,cb,hits}=setup();
  cb.sweepProjectile=(_,b)=>b[2]<-3?{point:[0,.5,-3],wall:false}:undefined;
  const materials=new Set<T.Material>();
  for(let run=0;run<4;run++){
    vfx.triggerSkill(SKILL_KITS[0].E,[0,0,0],[0,0,-1],cb,[0,.5,-6]);
    const shot=scene.getObjectByName('prison-shot') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
    materials.add(shot.material);
    for(let i=0;i<12;i++)vfx.update(1/60,cb);
    const film=scene.getObjectByName('prison-film') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
    assert.ok(film.material.transparent&&!film.material.depthWrite);
    assert.equal(film.material.uniforms.uBreak.value,0);
    materials.add(film.material);
    assert.deepEqual(hits,[[0,.5,-3]]);
    for(let i=0;i<33;i++)vfx.update(1/60,cb);
    assert.ok(scene.getObjectByName('prison-crown'));
    for(let i=0;i<96;i++)vfx.update(1/60,cb);
    assert.equal(vfx.activeCount,0);
    assert.equal(scene.getObjectByName('tidal-spray'),undefined);
    assert.equal(hits.length,1);
    hits.length=0;
  }
  // The projectile and the expanding film overlap for one impact tick.
  assert.equal(materials.size,2);
  vfx.dispose();
});

test('aimed surge has a nonuniform rolling lip, keeps a single original hit and releases both waves',()=>{
  const resolutions=[];
  for(const balanced of [false,true]){
    const {scene,vfx,cb,hits}=setup(balanced);
    const center:Vec=[1,.05,-6];
    vfx.triggerSkill({...SKILL_KITS[0].R,range:10},[0,0,0],[0,0,-1],cb,center);
    vfx.update(.10,cb);
    assert.equal(hits.length,0);
    vfx.update(.015,cb);
    assert.deepEqual(hits,[center]);
    vfx.update(.16,cb);
    const wave=scene.getObjectByName('tidal-breaker') as T.Mesh<T.PlaneGeometry>;
    const pos=wave.geometry.getAttribute('position');
    const count=wave.geometry.parameters.widthSegments;
    resolutions.push(count);
    const heights=Array.from({length:count},(_,i)=>pos.getY(i));
    assert.ok(Math.max(...heights)-Math.min(...heights)>.45);
    assert.ok(Math.abs(pos.getX(0)-pos.getX(count))<1e-5);
    assert.ok(pos.array.every(Number.isFinite));
    for(let i=0;i<90;i++)vfx.update(1/30,cb);
    assert.equal(hits.length,1);
    assert.equal(vfx.activeCount,0);
    assert.equal(scene.getObjectByName('tidal-backwash'),undefined);
    vfx.dispose();
  }
  assert.ok(resolutions[0]>resolutions[1]);
});

test('geyser and slam keep a fixed anchor and batch droplets, including mid-effect reset',()=>{
  const scene=new T.Scene(), fx=new SlashVfxSystem({THREE:T,scene});
  for(const combo of [2,3]){
    fx.playPlaced(0,combo,[0,.05,5],[0,0,1],.32);
    const anchor=scene.getObjectByName('element-placement-0-'+combo)!;
    const origin=anchor.position.clone();
    const drops=scene.getObjectByName('tidal-spray') as T.InstancedMesh;
    let released=0;
    drops.addEventListener('dispose',()=>released++);
    fx.update(.18,1,[10,0,0]);
    assert.ok(drops.visible&&drops.isInstancedMesh&&drops.count>15);
    assert.ok(drops.instanceMatrix.array.every(Number.isFinite));
    assert.ok(origin.equals(anchor.position));
    fx.reset();
    assert.equal(released,1);
    assert.equal(anchor.parent,null);
  }
  fx.dispose();
});
