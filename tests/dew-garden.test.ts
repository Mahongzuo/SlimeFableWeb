import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {borderShade,gardenSpots,planters,screens} from '../src/home/garden-borders';
import {gardenPlanting,planterTop,screenCoping} from '../src/home/garden-planting';

test('每段弧瓦封口完整，三角面有面积，相邻面沿公共边反向绕行',()=>{
  for(const [,,,width] of screens){
    const g=screenCoping(width+.24),p=g.getAttribute('position'),idx=g.index!;
    const edges=new Map<string,number>();
    for(let i=0;i<idx.count;i+=3){
      const triangle=[0,1,2].map(j=>idx.getX(i+j));
      const [a,b,c]=triangle.map(j=>new T.Vector3().fromBufferAttribute(p,j));
      assert.ok(new T.Triangle(a,b,c).getArea()>1e-9);
      triangle.forEach((u,j)=>{
        const key=u+':'+triangle[(j+1)%3];
        edges.set(key,(edges.get(key)??0)+1);
      });
    }
    for(const [key,count] of edges){
      assert.equal(count,1);
      assert.equal(edges.get(key.split(':').reverse().join(':')),1);
    }
    g.dispose();
  }
});

test('花池中心射线只见泥土，边缘只见压顶，两者有高度差',()=>{
  for(const [,,w,d] of planters){
    const top=planterTop(w,d,new T.MeshBasicMaterial());
    const hit=(x:number)=>new T.Raycaster(new T.Vector3(x,1,.011),new T.Vector3(0,-1,0)).intersectObject(top);
    const soil=hit(.017),lip=hit(w/2-.019);
    assert.equal(soil.length,1);assert.equal(lip.length,1);
    assert.equal(soil[0].object,top.children[1]);assert.equal(lip[0].object,top.children[0]);
    assert.ok(lip[0].point.y>soil[0].point.y);
  }
});

test('花丛布局稳定，避开寒露居入口和风车台阶，按种类和区域实例化',()=>{
  const spots=gardenSpots();
  assert.deepEqual(spots,gardenSpots());
  for(const p of spots){
    assert.ok(!(Math.abs(p.x+21)<1.8&&Math.abs(p.z-24)<2));
    assert.ok(!(Math.abs(p.x-20)<1.45&&Math.abs(p.z-57)<2));
    if(p.raised)assert.ok(planters.some(([x,z,w,d])=>Math.abs(x-p.x)<w/2-.06&&Math.abs(z-p.z)<d/2-.06));
  }
  const garden=gardenPlanting(()=>0);
  assert.ok(garden.userData.skipHeightBake&&garden.children.length<=10);
  let count=0;
  for(const mesh of garden.children as T.InstancedMesh[]){
    assert.ok(mesh.isInstancedMesh&&mesh.userData.walkThrough);
    assert.ok(Number.isFinite(mesh.boundingSphere?.radius));
    count+=mesh.count;
  }
  assert.equal(count,spots.length);
});

test('墙脚和柳根有接触暗部，广场中心与遮罩边界保持原色',()=>{
  const {width:n,data}=borderShade().image;
  const at=(x:number,z:number)=>data[Math.floor((z-2)*8)*n+Math.floor((x+32)*8)];
  assert.ok(at(21.45,17.3)>235&&at(24.7,28.8)>235);
  assert.equal(at(10,17),0);
  for(let i=0;i<n;i++)for(const j of [i,n*(n-1)+i,i*n,i*n+n-1])assert.equal(data[j],0);
});
