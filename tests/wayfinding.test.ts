import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {waymarkFrame,waymarkLeg} from '../src/zones/wayfinding';
import {districtInk} from '../src/zones/sign-paint';

test('road and habitat fittings leave both printed faces unobstructed at oblique viewing angles',()=>{
  for(const [style,width,height,depth] of [
    ['road',1.5,.75,.16],['hanging',1.5,.75,.16],['habitat',1.58,.39,.15],['city',3.8,.94012,.26],
  ] as const){
    const trim=waymarkFrame(T,width,height,depth,'lake',style);
    assert.equal(trim.userData.skipHeightBake,true);
    assert.ok(trim.geometry.index);
    assert.equal(trim.geometry.attributes.color.count,trim.geometry.attributes.position.count);
    for(const face of [-1,1])for(const dx of [-.43,0,.43])for(const dy of [-.39,0,.39]){
      const target=new T.Vector3(dx*width,dy*height,face*depth/2);
      const origin=target.clone().add(new T.Vector3(.35,-.14,face));
      const ray=new T.Raycaster(origin,target.clone().sub(origin).normalize(),0,origin.distanceTo(target));
      assert.equal(ray.intersectObject(trim).length,0,style);
    }
    trim.material.dispose();trim.geometry.dispose();
  }
});

test('turned supports retain the requested socket height and stay inside the buried footprint',()=>{
  for(const [height,radius,limit] of [[1.62,.077,.12],[1.04,.052,.083],[2.16,.05,.075]]){
    const leg=waymarkLeg(T,height,radius,'field');
    leg.geometry.computeBoundingBox();
    const {min,max}=leg.geometry.boundingBox;
    assert.ok(Math.abs(min.y+height/2)<1e-6 && Math.abs(max.y-height/2)<1e-6);
    assert.ok(Math.max(max.x,max.z,-min.x,-min.z)<limit);
    leg.geometry.dispose();leg.material.dispose();
  }
  assert.deepEqual(['南溪浅湾','运动公园 →','梯田农场','松果林','镜湖','风车公园'].map(districtInk),
    ['river','court','field','grove','lake','park']);
});
