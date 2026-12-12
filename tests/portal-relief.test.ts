import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPortalSculpture} from '../src/home/portal-art';
import {createPortalMembraneMaterial,projectPortalWindow,PORTAL_ARCH_W} from '../src/home/portal-vfx';
import {portalSlots} from '../src/home/layout';

test('凝露港六门的主体有纵深，零件独立运动，星盘与光轨共用几何',()=>{
  const dials=new Set(), tracks=new Set(), designs=new Set();
  let calls=0;
  for(const slot of portalSlots){
    const {uniforms}=createPortalMembraneMaterial(slot.slot);
    const rig=createPortalSculpture(slot,uniforms);
    rig.update(0,0,0);
    assert.equal(rig.root.visible,false);
    const {hub,orbit,ring}=rig;
    const parts:T.Mesh[]=[];
    hub.traverse(o=>{if(o instanceof T.Mesh)parts.push(o);});
    designs.add(parts.map(p=>p.name).join());
    rig.root.traverse(m=>{
      assert.equal(m.userData.walkThrough,true);
      if(!(m instanceof T.Mesh))return;
      if(m.name==='fx-portal-dial')dials.add(m.geometry);
      if(m.name==='fx-portal-comets')tracks.add(m.geometry);
      assert.ok(m.layers.isEnabled(1));
      calls++;
    });
    const pose=new Set();
    const box=new T.Box3();
    const delta=new T.Vector3();
    for(let i=0;i<160;i++){
      rig.update(i*.091,1,0);
      assert.equal(rig.root.visible,true);
      const depth=hub.position.z;
      rig.update(i*.091,1,1);
      assert.equal(hub.position.z,depth,'focus must not bring the model closer');
      rig.root.updateMatrixWorld(true);
      box.setFromObject(rig.root,true);
      assert.ok(box.max.z<-.18,`slot ${slot.slot} crosses the window at ${box.max.z}`);
      assert.ok(Math.max(-box.min.x,box.max.x)<PORTAL_ARCH_W);
      box.setFromObject(hub,true);
      box.getSize(delta);
      assert.ok(delta.z>.16 && box.max.z<-.7);
      assert.ok(ring.position.z>orbit.position.z && orbit.position.z>depth);
      pose.add(parts.map(p=>p.matrix.elements.map(x=>x.toFixed(2)).join()).join());
    }
    assert.ok(pose.size>40,'poses must change inside the floating mount');
    rig.update(18,0,0);
    assert.equal(rig.root.visible,false);
  }
  assert.equal(designs.size,6);
  assert.equal(dials.size,1);
  assert.equal(tracks.size,1);
  assert.ok(calls<=30);
});

test('正反两面共用门洞边界，侧移时深层视差更大，贴门时平稳淡出',()=>{
  const camera=new T.PerspectiveCamera(),eye=new T.Vector3();
  const point=new T.Vector3();
  const project=(x:number,z:number)=>point.set(x,2.07,z).project(camera).x;
  for(const side of [-1,1])for(const direction of [-1,1]){
    for(const angle of [0,30,45,60,78]){
      const a=angle*Math.PI/180;
      eye.set(direction*Math.sin(a)*4.6,2.07,side*4.6*Math.cos(a));
      projectPortalWindow(camera,eye);
      assert.ok(Math.abs(project(-PORTAL_ARCH_W,0)+1)<1e-6);
      assert.ok(Math.abs(project(PORTAL_ARCH_W,0)-1)<1e-6);
      const center=direction*side*project(0,-1.44);
      if(!angle)assert.ok(Math.abs(center)<1e-6);
      else assert.ok(center>direction*side*project(0,-.45));
      if(angle===30)assert.ok(center>.55 && center<.82);
      if(angle===45)assert.ok(center>1 && center<1.2);
      if(angle>=60)assert.ok(center>1.5);
    }
    for(const z of [0,.01,.08,.15,.19,.22]) {
      assert.equal(projectPortalWindow(camera,eye.set(0,2.07,z*side)),0);
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
    }
    const weights=[.22,.30,.42,.54,.62].map(z=>projectPortalWindow(camera,eye.set(0,2.07,z*side)));
    assert.equal(weights.at(-1),1);
    assert.ok(weights.every((w,i)=>!i || w>weights[i-1]));
  }
});
