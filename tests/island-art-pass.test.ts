import {buildProceduralFacility} from '../src/home/poi-visuals';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cropBody,cropFruit,shrub,riverStone,reeds,daisy} from '../src/home/island-art';
import {lodgeTrim,vaultArch,spire,timeJewel,tideLamps,windTotem,marketCrate,weathercock,strawKeeper} from '../src/home/island-craft';

function inspect(g:T.BufferGeometry){
  const p=g.getAttribute('position');
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,p.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.ok(!g.index||g.index.array.every(i=>i<p.count));
  g.computeBoundingBox();
  return g.boundingBox!;
}

test('shared natural assets have bounded, finite geometry at real placement scales',()=>{
  for(const d of [1,2,4,5]){
    const geo=riverStone(d),box=inspect(geo);
    assert.ok(box.max.x<1.17&&box.min.y<-.73&&box.max.y>.7);
    assert.equal(geo.index!.count,60*(d+1)**2);
  }
  assert.ok(inspect(reeds()).min.y<0);
  assert.ok(inspect(shrub()).max.x<1.21);
  assert.ok(inspect(daisy()).max.y<.17);
  assert.ok(inspect(timeJewel()).max.y<.27);
  for(const g of [strawKeeper(),weathercock(),marketCrate(true,1),marketCrate(false,2)]){
    inspect(g);assert.ok(g.getAttribute('color'));
  }
});

test('all six instanced crops and variants retain roots, finite normals and fruit above soil',()=>{
  for(const style of ['leafy','flower','tall','root','bush','vine']){
    const b=inspect(cropBody(style)),c=inspect(cropFruit(style));
    assert.ok(b.min.y<.09&&c.max.y>.12&&c.min.y<b.max.y+.04,style);
  }
  for(const geo of [cropBody('stipe'),cropFruit('root','mushroom'),cropBody('weed')]){
    inspect(geo);
    assert.equal(geo.attributes.color.count,geo.attributes.position.count);
  }
  for(const id of ['rose','lavender','lotus','nightbloom','wisteria']){
    assert.ok(inspect(cropFruit('flower',id)).min.y>.3,id);
  }
  for(const id of ['sunflower','mushroom','chili','eggplant','coffee','blueberry','grape','strawberry','cucumber']){
    inspect(cropFruit(id==='cucumber'||id==='strawberry'?'vine':'bush',id));
  }
});

function cast(m:T.Mesh,from:number[],direction:number[]){
  m.updateMatrixWorld();
  const ray=new T.Raycaster(new T.Vector3().fromArray(from),new T.Vector3().fromArray(direction));
  return ray.intersectObject(m,false);
}

test('clearance under both sides of the low vault and the spire landing match support boxes',()=>{
  const vault=vaultArch(),tower=spire();
  for(const x of [-.695,-.31,0,.32,.695]){
    for(const z of [-2,2]){
      assert.equal(cast(vault,[x,.566,z],[0,0,-Math.sign(z)]).length,0);
      assert.ok(cast(vault,[x,.68,z],[0,0,-Math.sign(z)]).length>0);
    }
    assert.ok(Math.abs(cast(vault,[x,2,0],[0,-1,0])[0].point.y-.98)<.001);
  }
  for(const x of [-1.16,-.43,0,.68,1.16])
    assert.ok(Math.abs(cast(tower,[x,5,.17],[0,-1,0])[0].point.y-3.44)<.001);
});

test('lodge gables are closed on both elevations and loft entrance stays open',()=>{
  for(const tree of [true,false]){
    const m=lodgeTrim(tree);
    for(const x of [-1,-.5,.45,1])for(const z of [-4,4]){
      assert.ok(cast(m,[x,2.93,z],[0,0,-Math.sign(z)]).length);
    }
    if(tree)assert.equal(cast(m,[0,1.64,-4],[0,0,1]).length,0);
  }
});

test('vanes respond independently and both lenses keep the same charge state',()=>{
  const g=new T.Group(),spin=windTotem(g,false);
  const wheels=g.children.filter(o=>o.name==='copper-rotor-fx');
  assert.equal(wheels.length,3);
  spin(.05,1);
  assert.ok(wheels[0].rotation.z>wheels[1].rotation.z*4);
  spin(.1,3);
  assert.ok(wheels.every(w=>w.rotation.z>.25));
  const charge=tideLamps(g),lenses=g.children.filter(o=>o.name==='tide-lens') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[];
  assert.equal(lenses.length,2);
  charge(1,1);const wet=lenses[0].material.emissive.getHex();
  assert.equal(lenses[1].material.emissive.getHex(),wet);
  charge(1,3);assert.notEqual(lenses[1].material.emissive.getHex(),wet);
});

test('buildable facilities keep finite surfaces and release each owned resource',()=>{
  for(const key of ['coop','barn','museum','waystone','observatory','glider-tower','beehive','kiln','preserver',
    'loom','keg','fountain','pedestal','hotspring','fishpond','flowerbed']){
    const model=buildProceduralFacility(T,'procedural-'+key);
    const scene=new T.Scene();scene.add(model.group);
    let released=0;
    const geos=new Set<T.BufferGeometry>();
    model.group.traverse((child:T.Object3D)=>{
      if(!(child instanceof T.Mesh))return;
      inspect(child.geometry);
      geos.add(child.geometry);
    });
    assert.ok(geos.size>1,key);
    geos.forEach(g=>g.addEventListener('dispose',()=>released++));
    model.dispose();
    assert.equal(scene.children.length,0,key);
    assert.equal(released,geos.size,key);
  }
});

test('balloon suspension posts extend inside the envelope at every attachment',()=>{
  const m=buildProceduralFacility(T,'procedural-glider-tower');
  const posts=m.group.children.filter((c:any)=>c.geometry?.type==='CylinderGeometry'&&c.geometry.parameters.radiusTop<.05);
  assert.equal(posts.length,4);
  for(const post of posts){
    const p=post.position;
    const y=p.y+post.geometry.parameters.height/2;
    assert.ok(Math.hypot(p.x,p.z,y-2.72)<1.02);
  }
  m.dispose();
});
