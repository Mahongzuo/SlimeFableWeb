import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {StreamWarmup,prepareStream} from '../src/home/render/stream-warmup';

function fixture(){
  const scene=new T.Scene(),queue=new StreamWarmup(scene),owner=new T.Group();
  scene.add(owner);
  const texture=new T.DataTexture(new Uint8Array(4),1,1);texture.needsUpdate=true;
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({map:texture}),1);
  mesh.setColorAt(0,new T.Color());mesh.castShadow=true;owner.add(mesh);
  const calls:string[]=[],main=new T.Camera(),mirror=new T.Camera();
  const program={program:{},isReady:()=>linked,getUniforms:()=>calls.push('uniforms')};
  let linked=false,target='previous';
  const renderer={
    shadowMap:{enabled:true},getRenderTarget:()=>target,setRenderTarget:(v:string)=>{target=v;},
    compile:(leaf:T.Mesh,camera:T.Camera,world:T.Scene)=>{
      assert.equal(world,scene);assert.equal(leaf.parent,owner);
      assert.notEqual(leaf,mesh);
      assert.equal(Object.getPrototypeOf(leaf),Object.getPrototypeOf(mesh));
      assert.equal((leaf as T.InstancedMesh).instanceColor,mesh.instanceColor);
      calls.push(leaf.material instanceof T.MeshDepthMaterial?'depth':camera===main?'main':'mirror');
    },
    properties:{get:()=>({currentProgram:program})},initTexture:()=>calls.push('texture'),
    render:(scratch:T.Scene)=>{assert.ok(scratch.children.includes(mesh));calls.push('draw');}
  };
  const tick=()=>{queue.tick(renderer as any,main,mirror,'hdr' as any,'reflection' as any);assert.equal(target,'previous');};
  return {queue,owner,mesh,calls,tick,link:()=>{linked=true;}};
}

test('streamed instances retain their live parent and wait for link, first-use setup and texture upload',()=>{
  const f=fixture();
  prepareStream(f.owner,()=>f.calls.push('ready'));
  f.tick();f.tick();
  assert.deepEqual(f.calls,['main','mirror','depth']);
  f.link();f.tick();f.tick();
  assert.deepEqual(f.calls,['main','mirror','depth','uniforms','texture','ready']);
  assert.equal(f.mesh.parent,f.owner);
  prepareStream(f.owner,()=>f.calls.push('again'));
  f.tick();f.tick();f.tick();
  assert.equal(f.calls.at(-1),'again');
  assert.equal(f.calls.filter(x=>x==='uniforms'||x==='texture').length,2);
  f.queue.dispose();
});
test('a skinned first draw is isolated and restores the original hierarchy and visibility',()=>{
  const f=fixture();
  // The renderer double only needs the skinning flag to exercise this branch.
  Object.assign(f.mesh,{isSkinnedMesh:true});
  const child=new T.Group();f.mesh.add(child);f.mesh.visible=false;
  prepareStream(f.owner,()=>f.calls.push('ready'));
  f.link();for(let i=0;i<5;i++)f.tick();
  assert.deepEqual(f.calls,['main','mirror','depth','uniforms','texture','draw','ready']);
  assert.equal(f.mesh.visible,false);assert.equal(f.mesh.children[0],child);
  assert.equal(f.mesh.parent,f.owner);f.queue.dispose();
});
test('unloading during a pending link cannot reveal or upload the retired model',()=>{
  const f=fixture();
  prepareStream(f.owner,()=>f.calls.push('stale'));
  f.tick();f.owner.removeFromParent();f.link();f.tick();f.tick();
  assert.deepEqual(f.calls,['main','mirror','depth']);
  f.queue.dispose();
});
test('non-reflected non-casters only request the main pass, independent scenes stay usable',()=>{
  const f=fixture();f.mesh.layers.set(3);f.mesh.castShadow=false;
  prepareStream(f.owner,()=>f.calls.push('ready'));f.tick();
  assert.deepEqual(f.calls,['main']);
  f.queue.dispose();f.tick();
  prepareStream(f.owner,()=>f.calls.push('fallback'));
  assert.deepEqual(f.calls,['main','fallback']);
});
test('reverse-view preparation batches distinct materials and revisits only changed versions',()=>{
  const scene=new T.Scene(),queue=new StreamWarmup(scene),cam=new T.Camera();
  const a=new T.Mesh(),b=new T.Mesh(a.geometry,a.material);
  scene.add(a,b);
  const calls:number[]=[],program={program:{},isReady:()=>true,getUniforms:()=>{}};
  const renderer={getRenderTarget:()=>null,setRenderTarget:()=>{},properties:{get:()=>({currentProgram:program})},
    compile:(group:T.Group)=>calls.push(group.children.length)};
  const tick=()=>queue.tick(renderer as any,cam,cam,null as any,null as any);
  queue.observe(a);queue.observe(b);tick();
  queue.observe(a);tick();
  assert.deepEqual(calls,[1]);
  a.material.needsUpdate=true;queue.observe(a);tick();
  assert.deepEqual(calls,[1,1]);
  a.material.needsUpdate=true;queue.observe(a);a.removeFromParent();tick();
  assert.deepEqual(calls,[1,1]);
  queue.dispose();
});
