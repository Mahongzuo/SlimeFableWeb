import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {IslandHorizon,horizonGeometry} from '../src/home/islands/horizon';

test('三岛原材质底色在首帧可用，纹理轴分别对齐岛屿局部 X、Z',()=>{
  for(const id of ['cangque','atlantis','four-harbors'] as const){
    const island=new IslandHorizon(new T.Scene(),id,0,0);
    const tex=island.mesh.material.map as T.DataTexture;
    assert.equal(tex.colorSpace,T.SRGBColorSpace);
    const {width,height,data}=tex.image;
    assert.equal(data.length,width*height*4);
    const colors=new Set<number>();
    for(let j=0;j<data.length;j+=4){
      colors.add((data[j]<<16)|(data[j+1]<<8)|data[j+2]);
      assert.equal(data[j+3],255);
    }
    assert.ok(colors.size>=100);
    const g=island.mesh.geometry,pos=g.attributes.position,uv=g.attributes.uv;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!;
    for(let i=0;i<pos.count;i++){
      assert.ok(Math.abs(min.x+uv.getX(i)*(max.x-min.x)-pos.getX(i))<.001);
      assert.ok(Math.abs(min.z+uv.getY(i)*(max.z-min.z)-pos.getZ(i))<.001);
    }
    island.dispose();
  }
});

test('三个常驻远景单网格，保留山峰高度和水线，索引落在本岛顶点范围',()=>{
  for(const [id,peak] of [['cangque',560],['atlantis',480],['four-harbors',320]] as const){
    const g=horizonGeometry(id);g.computeBoundingBox();
    assert.ok(g.boundingBox!.max.y>peak&&g.boundingBox!.min.y<0);
    assert.ok(g.index!.count/3<=6500&&g.attributes.position.count<4000);
    assert.ok(g.index!.array.every(i=>i<g.attributes.position.count));
    const positions=g.attributes.position,indices=g.index!.array,edgeCounts=new Map<number,number>();
    for(let i=0;i<indices.length;i+=3){
      const [a,b,c]=[indices[i],indices[i+1],indices[i+2]];
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const key=Math.min(u,v)*positions.count+Math.max(u,v);
        edgeCounts.set(key,(edgeCounts.get(key)??0)+1);
      }
    }
    for(const [edge,count] of edgeCounts)if(count===1){
      assert.ok(Math.max(positions.getY(Math.floor(edge/positions.count)),positions.getY(edge%positions.count))<=0,
        '海岸的开放边须在海面下，避免从低角度看穿峭壁');
    }
    const ray=new T.Raycaster(new T.Vector3(0,1300,0),new T.Vector3(0,-1,0));
    const mesh=new T.Mesh(g);assert.ok(ray.intersectObject(mesh).length,'岛心有实际轮廓几何');
    mesh.material.dispose();g.dispose();
  }
});
test('未加载时远景完整，交接受距离与准备状态约束，卸载恢复同一网格',()=>{
  const scene=new T.Scene(),proxy=new IslandHorizon(scene,'atlantis',12,-98,.3),id=proxy.mesh.uuid;
  proxy.update(800,false,2000);assert.equal(proxy.coverage.value,0);
  for(let now=2100;now<=3000;now+=100)proxy.update(145,true,now);
  assert.ok(proxy.coverage.value>.2&&proxy.coverage.value<.8);
  for(let now=3100;now<=3900;now+=100)proxy.update(500,true,now);
  assert.equal(proxy.mesh.visible,false);
  proxy.update(80,true,4000);assert.ok(proxy.mesh.visible);
  proxy.reset();assert.equal(proxy.coverage.value,0);assert.equal(proxy.mesh.uuid,id);
  assert.equal(scene.children.length,1);proxy.dispose();assert.equal(scene.children.length,0);
});
