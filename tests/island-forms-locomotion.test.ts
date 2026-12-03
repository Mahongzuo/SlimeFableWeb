import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {FormLocomotion,FormMotionState,type MotionBody} from '../src/home/forms/locomotion';

const standing:MotionBody={grounded:true,verticalVelocity:0,jumps:0,morphing:false};
const airborne=(vy:number,jumps=1)=>({...standing,grounded:false,verticalVelocity:vy,jumps});
const idle={name:'idle',phase:'idle',stun:0,broken:0,windup:0};
const action={...idle,name:'skill',phase:'windup'};
const dodge={...idle,name:'dodge',phase:'dodge'};
const frame=1/60;

test('Form gait follows actual walk and sprint velocities with threshold hysteresis',()=>{
  const m=new FormMotionState();
  assert.deepEqual([0,.13,3.3,4.7,6.4,4.4,4.2,.13,.03].map(v=>m.update(frame,v).state),
    ['idle','idle','walk','walk','run','run','walk','walk','idle']);
});

test('Jumping follows launch, vertical velocity and contact; leaving a ledge skips takeoff',()=>{
  const m=new FormMotionState();
  assert.equal(m.update(frame,3,idle,airborne(6.6)).state,'takeoff');
  const rise=m.update(.10,3,idle,airborne(3.2));
  const apex=m.update(.10,3,idle,airborne(0));
  const fall=m.update(.10,3,idle,airborne(-4));
  const landing=m.update(.10,3,idle,standing);
  assert.deepEqual([rise,apex,fall,landing].map(s=>s.state),['rise','apex','fall','land']);
  assert.ok([rise,apex,fall,landing].every((s,i,a)=>s.clip==='MixamoForward'&&(!i||s.time>a[i-1].time)));
  assert.equal(m.update(.1,3,idle,standing).state,'land');
  assert.equal(m.update(.15,3,idle,standing).state,'walk');
  assert.equal(m.update(frame,3,idle,airborne(-3,0)).state,'fall');
});

test('The body evaluator honours morph, hard stun, dodge, attack and guard before locomotion',()=>{
  const m=new FormMotionState();
  assert.equal(m.update(frame,6,{...dodge,stun:.14},{...airborne(6),morphing:true}).state,'morph');
  assert.equal(m.update(frame,6,{...dodge,stun:.14},airborne(5)).state,'hurt');
  assert.equal(m.update(frame,6,{...action,broken:1},airborne(4)).state,'hurt');
  assert.equal(m.update(frame,6,dodge,airborne(3)).state,'dodge');
  assert.equal(m.update(frame,6,action,airborne(2)).clip,undefined);
  assert.equal(m.update(frame,6,action,airborne(1)).state,'action');
  assert.equal(m.update(frame,6,{...idle,phase:'格挡'},standing).state,'guard');
  assert.equal(m.update(.25,6,action,standing).state,'action');
  assert.equal(m.update(frame,6,idle,standing).state,'run');
});

test('Movement and native combat crossfade from their currently displayed bone pose',()=>{
  const source=new T.Group(),bone=new T.Bone();bone.name='mixamorigHips';source.add(bone);
  const model=source.clone(),root=new T.Group(),hips=model.children[0];root.add(model);
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),1.4);
  const track=new T.QuaternionKeyframeTrack('mixamorigHips.quaternion',[0,1],[...q.toArray(),...q.toArray()]);
  const clip=new T.AnimationClip('MixamoIdle',1,[track]);
  const driver=new FormLocomotion(root,model,source,[clip]);
  assert.equal(driver.begin(frame,0,idle),true);driver.finish();assert.ok(hips.quaternion.angleTo(q)<.0001);
  assert.equal(driver.begin(frame,0,action),false);hips.quaternion.identity();driver.finish();
  assert.ok(hips.quaternion.angleTo(q)<.12);
  for(let i=0;i<10;i++){driver.begin(frame,0,action);hips.quaternion.identity();driver.finish();}
  assert.ok(hips.quaternion.angleTo(q)>1.39);
  driver.begin(frame,0,idle);driver.finish();assert.ok(hips.quaternion.angleTo(q)>1.28);
});

for(const character of ['Phoebe','Qgirl','Florolo']){
  test(character+' retains the VFX performance and has complete bone-specific Mixamo tracks',()=>{
    const file=readFileSync(new URL('../public/forms/'+character+'.glb',import.meta.url));
    const size=file.readUInt32LE(12),json=JSON.parse(file.toString('utf8',20,20+size));
    const floats=(index:number)=>{
      const a=json.accessors[index],v=json.bufferViews[a.bufferView],width={VEC4:4,VEC3:3,SCALAR:1}[a.type]!;
      const offset=28+size+(v.byteOffset??0)+(a.byteOffset??0);
      return new Float32Array(file.buffer,file.byteOffset+offset,a.count*width);
    };
    assert.ok(json.animations[0].name&&!json.animations[0].name.startsWith('Mixamo'));
    assert.deepEqual(json.animations.slice(1).map(a=>a.name).sort(),['MixamoDodge','MixamoForward','MixamoIdle','MixamoJump','MixamoRun','MixamoVault','MixamoWalk']);
    for(const clip of json.animations.slice(1)){
      const bones=new Set<string>();
      for(const ch of clip.channels){
        const node=json.nodes[ch.target.node],sampler=clip.samplers[ch.sampler];
        const values=floats(sampler.output),times=floats(sampler.input);
        assert.ok(times.length>=12);
        if(ch.target.path==='translation'){
          assert.match(node.name,/Hips$/);
          for(let i=0;i<values.length;i+=3){
            assert.ok(Math.abs(values[i]-node.translation[0])<1e-6&&Math.abs(values[i+2]-node.translation[2])<1e-6);
            assert.ok(Number.isFinite(values[i+1])&&Math.abs(values[i+1]-node.translation[1])<.32);
          }
        }else{
          bones.add(node.name.split(':').pop());
          for(let i=0;i<values.length;i+=4)assert.ok(Math.abs(Math.hypot(...values.slice(i,i+4))-1)<.0001);
          if(clip.name==='MixamoJump'&&node.name.endsWith('LeftLeg')){
            const qAt=(t:number)=>new T.Quaternion().fromArray(values,4*times.findIndex(v=>v>=t));
            assert.ok(qAt(.62).angleTo(qAt(.85))>.35);
            assert.ok(qAt(.85).angleTo(qAt(1.14))>.35);
          }
        }
      }
      for(const part of ['Hips','Spine','Head','LeftArm','RightArm','LeftUpLeg','RightLeg','LeftFoot','RightFoot'])assert.ok(bones.has(part),part);
    }
  });
}
