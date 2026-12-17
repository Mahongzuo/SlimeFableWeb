import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {starterIds} from '../src/life/companion-catalog';
import {ranchModelUrl,makeRanchAnimator} from '../src/home/ranch-models';
import {companionAsset,CompanionMind} from '../src/home/pet-studio/behavior';
import {poseCompanion,capybaraDetails} from '../src/home/pet-studio/pose';

const load=(id:string)=>{
  const file=readFileSync('public'+ranchModelUrl(companionAsset(id),'glb'));
  return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
};

test('all articulated companions have portraits, working pivots and independent expressions',async()=>{
  for(const id of [...starterIds.slice(1),'ranch-hen','ranch-pekin-duck']){
    const asset=companionAsset(id);
    assert.equal(companionAsset(id+'-far'),asset);
    assert.equal(readFileSync('public'+ranchModelUrl(asset,'png')).toString('ascii',8,12),'WEBP');
    const {scene}=await load(id);
    const copy=scene.clone(true);
    const rig=poseCompanion(scene,id.slice(6),.1);
    const foot=scene.getObjectByName('ForeL')??scene.getObjectByName('FootL')!;
    const angles=[];
    rig.setPose('walk',.68);
    for(let i=0;i<120;i++){rig.update(1/60);angles.push(foot.rotation.x);}
    assert.ok(Math.min(...angles)<-.12&&Math.max(...angles)>.12,id);
    rig.age!(1);
    for(const pose of ['happy','eat','stretch','notice','sniff','run','float','swim','sit','sleep'] as const){
      rig.setPose(pose);
      for(let i=0;i<60;i++)rig.update(1/60);
      scene.updateMatrixWorld(true);
      scene.traverse(n=>assert.ok(n.matrixWorld.elements.every(Number.isFinite),id+' '+n.name));
    }
    assert.ok(scene.getObjectByName('Lids')!.visible);
    assert.ok(!scene.getObjectByName('EyeR')!.visible);
    assert.ok(copy.getObjectByName('EyeR')!.visible);
    rig.setPose('idle');rig.update(0);
    assert.ok(scene.getObjectByName('Crown')!.scale.x<1);
    assert.equal(scene.position.length(),0);
  }
  assert.equal(companionAsset('ranch-mute-swan'),'ranch-mute-swan');
});

test('capybara retains five baked clips and adds non-accumulating relaxed and food poses',async()=>{
  // Drop texture references for the node loader and keep the production skin and animation tracks.
  const file=readFileSync('public/models/ranch/capybara.glb');
  const len=file.readUInt32LE(12);
  const meta=JSON.parse(file.toString('utf8',20,20+len));
  delete meta.images;delete meta.textures;delete meta.materials;
  for(const m of meta.meshes)for(const p of m.primitives)delete p.material;
  file.fill(32,20,20+len);file.write(JSON.stringify(meta),20);
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  assert.deepEqual(animations.map(a=>a.name).sort(),['gesture','idle','swim','swimIdle','walk']);
  const base=makeRanchAnimator(scene,animations,new AnimationMixer(scene),0);
  const rig=capybaraDetails(scene,base,0);
  const joint=scene.getObjectByName('Bone_021')!;
  rig.update(0);
  const start=joint.quaternion.clone();
  rig.setPose('eat');rig.update(0);
  const eating=joint.quaternion.clone();
  assert.ok(start.angleTo(eating)>.3);
  for(let i=0;i<30;i++)rig.update(0);
  assert.ok(joint.quaternion.angleTo(eating)<.002);
  rig.setPose('sleep');rig.update(0);
  assert.ok(scene.position.y<0);
  rig.setPose('idle');rig.update(0);
  assert.ok(joint.quaternion.angleTo(start)<.002);
  assert.ok(scene.getWorldPosition(new Vector3()).length()<.001);
});

test('movement interrupts rest, feed precedes attention and affection stays per pet',()=>{
  const a=new CompanionMind(starterIds[0],0),b=new CompanionMind(starterIds[0],0);
  a.pet();
  assert.equal(a.step(.1,'walk',false),'walk');
  assert.equal(a.step(.1,'swim',false),'swim');
  assert.equal(a.step(.1,'eat',false),'eat');
  assert.equal(a.step(.1,'notice',false),'happy');
  assert.equal(b.step(.1,'idle',false),'idle');
  assert.equal(b.step(.1,'idle',true),'sleep');
  assert.equal(b.step(.1,'run',false),'run');
  const seen=new Set(Array.from({length:350},()=>b.step(.1,'idle',false)));
  for(const pose of ['sleep','stretch','sniff','sit','notice','idle'])assert.ok(seen.has(pose));
});

test('forepaws and webbed feet stay on the ground through the support phase',async()=>{
  for(const [name,pivot,span] of [
    ['golden-retriever','PawL',1.4],['duckling','AnkleL',1.05],
    ['hamster','PawL',1.04],['budgerigar','AnkleL',1.25],
  ] as const){
    const {scene}=await load('ranch-'+name);
    const rig=poseCompanion(scene,name,.07);
    const paw=scene.getObjectByName(pivot)!;
    const speed=.6;
    rig.setPose('walk',speed);rig.update(0);
    const start=paw.getWorldPosition(new Vector3());
    for(let i=1;i<=10;i++){
      rig.update(1/60);
      const end=paw.getWorldPosition(new Vector3());
      assert.ok(Math.abs(end.y-start.y)<.001,name);
      assert.ok(Math.abs(end.z-start.z+i/60*span*speed)<.001,name);
    }
  }
});
