import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer, Box3, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {facingStep} from '../src/home/animal-navigation';
import {makeRanchAnimator, travelPose, waterBirdDraft} from '../src/home/ranch-models';

// Keep the production animation channels, bones and binary buffer, without browser textures.
async function rig(id:string){
  const file=readFileSync('public/models/'+id+'.glb');
  const n=file.readUInt32LE(12);
  const json=JSON.parse(file.toString('utf8',20,20+n));
  delete json.images; delete json.textures; delete json.materials;
  for(const mesh of json.meshes)for(const part of mesh.primitives)delete part.material;
  const bytes=Buffer.from(JSON.stringify(json));
  const end=20+Math.ceil(bytes.length/4)*4;
  const glb=Buffer.alloc(end+file.length-20-n,32);
  file.copy(glb,0,0,20);bytes.copy(glb,20);file.copy(glb,end,20+n);
  glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(end-20,12);
  const {scene,animations}=await new GLTFLoader().parseAsync(glb.buffer,'');
  const mixer=new AnimationMixer(scene);
  const animator=makeRanchAnimator(scene,animations,mixer,0);
  return {scene,animator,mixer,animations};
}

test('swimming birds kick in opposition, then unfold both feet on land',async()=>{
  for(const id of Object.keys(waterBirdDraft)){
    const {scene,animator}=await rig('companions/'+id);
    const left=scene.getObjectByName('Toes_L')!,right=scene.getObjectByName('Toes_R')!;
    const point=new Vector3();
    animator.update(0);
    const hip=scene.getObjectByName('Hips')!.getWorldPosition(point).y;
    const rest=left.getWorldPosition(point).y;
    const sample=(pose:'swim'|'float'|'idle')=>{
      animator.setPose(pose,.67);
      const separation=[];
      for(let i=0;i<180;i++){
        animator.update(1/60);
        if(i>60)separation.push((left.getWorldPosition(point).z-right.getWorldPosition(point).z)/hip);
      }
      return separation;
    };
    const swim=sample('swim');
    assert.ok(Math.min(...swim)<-.23&&Math.max(...swim)>.23,id);
    assert.ok(sample('float').every(d=>Math.abs(d)<.2),id);
    sample('idle');
    assert.ok(Math.abs(left.getWorldPosition(point).y-rest)<.04*hip,id);
  }
});

test('equal travel yields equal walk phase at different frame rates',async()=>{
  const {scene,animations}=await rig('companions/golden-retriever');
  function walk(speed:number,fps:number){
    const mixer=new AnimationMixer(scene);
    const animator=makeRanchAnimator(scene,animations,mixer,0);
    animator.setPose('walk',speed);
    for(let i=0;i<fps*.4/speed;i++)animator.update(1/fps);
    const phase=mixer.clipAction(animations.find(c=>c.name==='Walk')!).time;
    mixer.stopAllAction();
    return phase;
  }
  const phase=walk(.4,60);
  assert.ok(phase>.1);
  assert.ok(Math.abs(phase-walk(.8,30))<1e-6);
});

test('retriever front paw holds its stance while the body moves forward',async()=>{
  const {scene,animator}=await rig('companions/golden-retriever');
  animator.update(0);
  const length=new Box3().setFromObject(scene,true).getSize(new Vector3()).z;
  const paw=scene.getObjectByName('Front_Paw_L')!,point=new Vector3();
  // Central part of the left forepaw support interval, clear of lift and landing.
  animator.setPose('walk',.58);
  animator.update(0);
  const planted=[];
  for(let i=0;i<=40;i++){
    animator.update(1/120);
    scene.position.z+=length*.58/120;
    if(i>=20)planted.push(paw.getWorldPosition(point).z);
  }
  const slip=Math.max(...planted)-Math.min(...planted);
  assert.ok(slip<length*.019,`paw drifted ${slip} over ${length*.58/6}`);
});

test('habitat visitors play one species-specific movement and settle back to rest',async()=>{
  for(const [id,name] of [['sea-gull','Fly'],['dipper','Fly'],['waterside-kingfisher','Fly'],['waterside-frog','Leap'],['shore-crab','Scuttle']]){
    const {animator,mixer,animations}=await rig('dreamworld/'+id);
    animator.setPose('walk',.7);animator.update(.3);
    const playing=()=>animations.filter(c=>mixer.clipAction(c).isRunning()).map(c=>c.name);
    assert.deepEqual(playing(),[name]);
    animator.setPose('idle');animator.update(.3);
    assert.deepEqual(playing(),[name==='Fly'?'Perch':name==='Leap'?'Crouch':'Idle']);
  }
});

test('turn before reversing, stop on land and float when resting in water',()=>{
  assert.equal(facingStep([0,0,0],[0,0,-1],0,.05).aligned,false);
  assert.ok(facingStep([0,0,0],[0,0,-1],Math.PI,.05).aligned);
  assert.deepEqual([0,.6,2].map(v=>travelPose(v,false)),['idle','walk','run']);
  assert.deepEqual([0,.5].map(v=>travelPose(v,true)),['float','swim']);
});
