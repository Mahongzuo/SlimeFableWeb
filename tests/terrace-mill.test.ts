import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {MillDrive,millRecipes} from '../src/life/terrace-mill';
import {machineProgress} from '../src/life/artisan';
import {millLandscape,wheelCentre,bridgeCentre} from '../src/home/mill-landscape';
import {WATER_LAYER} from '../src/home/render/water-surface';
import {createWorld} from '../src/slime/world';
import * as T from 'three';

test('gate closes gradually, frozen wheel stops immediately, rain and surge drive real work',()=>{
  const life=freshLife(),m=new MillDrive(life,100);
  life.bag['crop-wheat']=2;
  assert.ok(m.start('mill-flour',100));
  assert.ok(!m.start('mill-flour',101));
  m.tick(1,0,1100);
  assert.equal(m.slot?.wheel?.ms,1000);
  m.tick(1,1,2100);
  assert.ok(m.speed>1.4&&m.slot!.wheel!.ms>2400);
  assert.ok(m.control('water',2100));
  assert.ok(!m.control('water',2200));
  m.tick(1,0,3100);
  assert.ok(m.speed>1.8);
  m.control('gate',3100);
  const work=m.progress;
  m.tick(.16,0,3260);
  assert.ok(m.speed>0&&m.speed<2);
  m.tick(5,0,8260);
  assert.equal(m.speed,0);
  assert.equal(m.progress,work);
  assert.ok(!m.control('water',8260));
  assert.ok(!m.collect(10000000));
  m.control('gate',8260);
  m.tick(1,0,9260);
  assert.ok(m.progress>work);
  m.control('frost',9260);
  assert.equal(m.speed,0);
  const angle=m.angle;
  m.tick(1,1,10260);
  assert.equal(m.angle,angle);
  assert.ok(m.control('fire',10260));
  m.tick(1,0,11260);
  assert.ok(m.angle!==angle);
});

test('all three batches survive a closed-gate reload, use the bag once and collect once',()=>{
  for(const r of millRecipes){
    const life=freshLife(),m=new MillDrive(life,0);
    assert.ok(!m.start(r.id,0));
    life.bag[r.inputId]=r.inputCount;
    assert.ok(!m.start('tea-longjing',0));
    assert.ok(m.start(r.id,0));
    assert.equal(life.bag[r.inputId]??0,0);
    m.tick(1,0,1000);
    m.control('gate',1000);
    const loaded=new MillDrive(JSON.parse(JSON.stringify(life)),900000);
    assert.equal(loaded.progress,1000/r.durationMs);
    assert.equal(machineProgress(loaded.slot!,999999999),loaded.progress);
    loaded.control('gate',900000);
    loaded.tick(1,0,900000+r.durationMs);
    assert.equal(loaded.progress,1);
    assert.ok(loaded.collect(1500000));
    assert.ok(!loaded.collect(1500000));
    assert.equal(loaded.life.bag[r.outputId],r.outputCount);
  }
  assert.equal(millRecipes.length,3);
});

test('offline work integrates the frozen interval and never extends the 30 second surge',()=>{
  const life=freshLife(),m=new MillDrive(life,0);
  life.bag['crop-wheat']=2;m.start('mill-flour',0);
  m.control('water',0);m.control('frost',0);
  const loaded=new MillDrive(JSON.parse(JSON.stringify(life)),50000);
  assert.equal(loaded.slot!.wheel!.ms,64000);
  assert.ok(!loaded.frozen&&!loaded.boosted);
});

test('water strips go downhill, flume hits the paddles, bridge collision clears the stream',()=>{
  const root=new T.Group(),mill=new T.Group();root.add(mill);
  const scene=millLandscape(root,mill);
  for(const id of ['mill-source','mill-flume-water','mill-brook','mill-falls']){
    const mesh=root.getObjectByName(id) as T.Mesh;
    const pos=mesh.geometry.getAttribute('position');
    for(let i=2;i<pos.count;i+=2)assert.ok(pos.getY(i)<pos.getY(i-2));
    if(id==='mill-flume-water'){
      const a=new T.Vector3().fromBufferAttribute(pos,pos.count-1);
      const b=new T.Vector3().fromBufferAttribute(pos,pos.count-2);
      const hub=new T.Vector3(...wheelCentre);
      assert.ok(a.lerp(b,.5).distanceTo(hub)<1.31&&a.y>hub.y+.65);
    }
  }
  const [x,y,z]=bridgeCentre;
  const world=createWorld({indexBoxes:true,boxes:[...scene.boxes,...scene.shoreBoxes],surfaces:[],fluids:scene.fluids});
  assert.ok(world.fluid(x,z)!>4.5 && world.fluid(x,z)!<y-.2);
  assert.equal(world.fluid(x,z+1.4),null);
  assert.ok(world.support(-114.05,-8,10)!>1);
  assert.equal(world.support(x,z,10),y);
  for(let i=-16;i<=16;i++)assert.ok((world.support(x,z+i*.1,10)??0)>4.45);
});

test('mill bank collision covers the rendered stones on both sides and leaves the bridge and channel clear',()=>{
  const scene=millLandscape(new T.Group(),new T.Group());
  const build=(coastal:boolean)=>createWorld({indexBoxes:true,boxes:coastal?[...scene.boxes,...scene.shoreBoxes]:scene.boxes,
    surfaces:[{min:[-106,-10],max:[-98,-4],height:4.38}],fluids:scene.fluids});
  const world=build(true),expanded=build(false);
  const [bx,by,bz]=bridgeCentre;
  const matrix=new T.Matrix4(),point=new T.Vector3();
  let upper=0,lower=0;
  for(const group of [scene.group,scene.shore]){
    const mesh=group.children.find(m=>m.name==='mill-bank-IcosahedronGeometry') as T.InstancedMesh;
    const vertices=mesh.geometry.getAttribute('position');
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      // Skip gravel, the submerged outlet and stones hidden beneath the bridge.
      const scale=new T.Vector3().setFromMatrixScale(matrix);
      const center=new T.Vector3().setFromMatrixPosition(matrix);
      if(scale.y<.27||Math.abs(center.x-bx)<.82)continue;
      if(group===scene.group)upper++;else lower++;
      for(let j=0;j<vertices.count;j++){
        point.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
        if(Math.abs(point.x-bx)<.811)continue;
        const support=world.support(point.x,point.z,10,true);
        assert.ok(support!==null&&support>=point.y-1e-4,`uncovered bank at ${point.toArray()}`);
      }
    }
  }
  assert.ok(upper>40&&lower>60);
  // Reproduce the grass-side approach just downstream of the bridge.
  const foot=world.moveCapsule([-105.62,4.38,-9.45],[0,0,1.33],.22,.52);
  assert.ok(foot.squeezed&&foot.position[2]<-8.35);
  for(const z of [-8.12,-6.62])assert.ok(world.support(-105.62,z,5,true)!>4.65);
  for(const z of [-7.5,-7.35,-7.2])assert.equal(world.support(-105.62,z,5,true),4.38);
  for(let i=-6;i<=6;i++)assert.equal(world.support(bx,bz+i*.274,5),by-.0102*i*i);
  assert.ok(world.support(-107,-7.91,5,true)!>4.55);
  assert.equal(expanded.support(-107,-7.91,5,true),null);
  assert.equal(expanded.support(-105.62,-8.12,5),world.support(-105.62,-8.12,5));
});

test('mill water shares a continuous flow coordinate at both joins and stops on ice',()=>{
  const root=new T.Group(),scene=millLandscape(root,new T.Group()),drive=new MillDrive(freshLife(),0);
  const surface=(name:string)=>root.getObjectByName('mill-'+name) as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  const material=surface('brook').material;
  for(const [a,b] of [['source','flume-water'],['brook','falls']]){
    const upstream=surface(a),downstream=surface(b);
    for(const mesh of [upstream,downstream]){
      assert.ok(mesh.layers.isEnabled(WATER_LAYER));
      assert.equal(mesh.material,material);
    }
    for(const key of ['position','uv','impact']){
      const left=upstream.geometry.getAttribute(key),right=downstream.geometry.getAttribute(key);
      assert.deepEqual(left.array.slice(-2*left.itemSize),right.array.slice(0,2*right.itemSize));
    }
  }
  const u=material.uniforms;
  scene.update(1,1,drive,1,10,true);
  const phase=u.millPhase.value;
  assert.ok(phase>0);
  drive.control('frost',1000);
  scene.update(2,1,drive,1,10,true);
  assert.equal(u.millPhase.value,phase);
  assert.equal(u.millFlow.value,0);
  assert.equal(u.millIce.value,1);
  assert.equal(root.getObjectByName('mill-spray-fx')!.visible,false);
  drive.control('fire',2000);drive.tick(1,1,3000);
  scene.update(3,1,drive,1,10,true);
  assert.equal(u.millIce.value,0);
  assert.ok(u.millFlow.value>1&&u.millPhase.value>phase);
});

test('closing the gate leaves a filled headrace and dry rock bed, not a spinning wheel or hanging waterfall',()=>{
  const root=new T.Group(),mill=new T.Group(),wheel=new T.Group();
  wheel.name='Wheel';mill.add(wheel);root.add(mill);
  const scene=millLandscape(root,mill),drive=new MillDrive(freshLife(),0);
  drive.control('gate',0);drive.tick(6,0,6000);
  scene.update(6,6,drive,1,21,true);
  for(const name of ['mill-flume-water','mill-falls','mill-spray-fx'])assert.ok(!root.getObjectByName(name)!.visible);
  assert.ok(root.getObjectByName('mill-bed')!.visible&&scene.shore.visible);
  const angle=wheel.rotation.x;
  drive.control('gate',6000);drive.tick(1,0,7000);
  scene.update(7,1,drive,1,21,true);
  assert.notEqual(wheel.rotation.x,angle);
  assert.ok(root.getObjectByName('mill-flume-water')!.visible);
  scene.update(8,1,drive,1,21,false);
  assert.equal(scene.shore.visible,false);
});
