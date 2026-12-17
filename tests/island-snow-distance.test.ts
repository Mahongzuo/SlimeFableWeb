import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial, Scene, ShaderLib} from 'three';
import {surfaceClimate} from '../src/home/climate-material';
import {Build} from '../src/home/islands/glass/build';
import {coast} from '../src/home/islands/glass/coast';
import {glassIds} from '../src/home/islands/glass/sites';
import {IslandHorizon} from '../src/home/islands/horizon';
import {createWorld} from '../src/slime/world';
import type {SlimeCharacter} from '../src/slime/character';
import {snowFinish} from '../src/world/snow/finish';
import {BASE,landShading} from '../src/world/snow/field';
import {groundSnowGLSL,sandNormals,shadeSand,homeSnowEye,islandSnowEye,islandGrassDepth} from '../src/world/snow/coverage';
import {SnowRuntime} from '../src/world/snow/runtime';

function compile(material:any){
  const shader={...ShaderLib.standard,uniforms:{} as Record<string,any>};
  material.onBeforeCompile(shader);
  return shader;
}
test('snow follows smooth sand normals without joining boulders to the slope',()=>{
  const sand={min:[0,0] as [number,number],max:[3,3] as [number,number],height:0,
    grid:{width:2,height:2,values:[1,1,1,1]}};
  sandNormals.set(sand,[0,1,0, .3,1,0, 0,1,-.6, .3,1,-.6]);
  const floor=new Float32Array((BASE+1)**2).fill(1);
  floor[0]=1.5;
  const tile={floor,x:0,z:0,depth:new Float32Array(floor.length)};
  shadeSand(tile,[sand]);
  const {land,nx,nz}=landShading.get(tile)!;
  assert.equal(land[0],0);
  const k=(BASE+2)*BASE/2;
  assert.equal(land[k],1);
  assert.ok(Math.abs(nx[k]-.15)<1e-6&&Math.abs(nz[k]+.3)<1e-6);
  assert.ok(Math.abs(nx.at(-1)!-.3)<1e-6);
  assert.equal(floor[0],1.5);
});
test('offshore skylines respond to the same snow as the loaded island before the ridge wash',()=>{
  for(const id of ['cangque','atlantis','four-harbors'] as const){
    const proxy=new IslandHorizon(new Scene(),id,0,0);
    const shader=compile(proxy.mesh.material);
    assert.equal(shader.uniforms.isleMantle,surfaceClimate.snow);
    const fragment=shader.fragmentShader;
    assert.ok(fragment.includes(groundSnowGLSL));
    assert.ok(fragment.includes('bool snowGround=(true)'));
    assert.ok(fragment.indexOf('float dusting=')<fragment.indexOf('vRidgeWeight*land'));
    assert.match(fragment,/vRidgeWeight\*land.*1\.-dusting/);
    proxy.dispose();
  }
});
test('glass island landings and ramps get snow independently of nearby furniture',()=>{
  for(const id of glassIds){
    const b=new Build(id);
    coast(b);
    b.box(0x998877,5,1.6,88,1,1,1);
    b.finish();
    const deck=b.root.getObjectByName('deck') as any,block=b.root.getObjectByName('block') as any;
    assert.equal(deck.count,44);
    const shader=compile(deck.material);
    assert.ok(shader.fragmentShader.includes(groundSnowGLSL));
    assert.ok(shader.fragmentShader.includes('bool snowGround=(true)'));
    assert.equal(shader.uniforms.isleMantle,surfaceClimate.snow);
    assert.equal(compile(block.material).uniforms.isleMantle,undefined);
    b.dispose();
  }
  const glass=compile(snowFinish(new MeshStandardMaterial(),true));
  assert.ok(glass.fragmentShader.includes('bool snowGround=(false)'));
});
test('island snow moves its deformation window without leaving stale grass offsets on return',()=>{
  const parent=new Scene(),snow=new SnowRuntime();
  const actor={world:createWorld({surfaces:[{min:[-90,-90],max:[90,90],height:1}],boxes:[]}),
    position:[1,1,2],velocity:[0,0,0],grounded:false,
    decals:{snowEpoch:0,snowSequence:1,snowContacts:[]},syncSnow:()=>{}} as unknown as SlimeCharacter;
  const config={parent,preset:'medium' as const,cover:.27,flying:false,crunch:()=>{}};
  for(const id of ['crystal-palace','cliff-house','cangque','atlantis','four-harbors','sea']){
    actor.position[0]+=5;
    snow.tick(actor,.025,{...config,district:{id}});
    assert.deepEqual([...homeSnowEye.value],[0,0,0]);
    assert.deepEqual([...islandSnowEye.value],[actor.position[0],2,15]);
    assert.equal(islandGrassDepth.value>0,['crystal-palace','cliff-house','cangque'].includes(id));
    const mesh=parent.children.find(m=>m.name.startsWith('Snow ')) as any;
    const shader=compile(mesh.material);
    assert.ok(shader.fragmentShader.includes('#define ISLAND_SNOW'));
    assert.ok(shader.fragmentShader.includes(groundSnowGLSL));
    assert.equal(shader.uniforms.mantle.value,config.cover);
  }
  snow.tick(actor,.025,{...config,district:{id:'home'}});
  assert.deepEqual([...islandSnowEye.value],[0,0,0]);
  assert.deepEqual([...homeSnowEye.value],[actor.position[0],2,15]);
  snow.clear(actor);
  assert.equal(parent.children.length,0);
});
