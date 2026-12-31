import test from 'node:test';
import assert from 'node:assert/strict';
import {idlePose, type FrameInput, type MeshFrame, type Vec} from '../src/slime/types';
import {MobileBody} from '../src/slime/mobile-body';
import {SlimeSolver} from '../src/slime/solver';
import {SurfaceBuilder} from '../src/slime/surface';
import {GroundWobble} from '../src/slime/ground-wobble';

const dt=1/60;
function input():FrameInput {
  return {anchor:[0,0,0],velocity:[0,0,-3.3],forward:[0,0,-1],spread:0,grounded:true,
    recalling:false,impact:0,pose:idlePose(),dt,quality:'balanced',commands:[],generation:0};
}

function profile(frame:MeshFrame) {
  const p=frame.positions;
  let top=-Infinity, bottom=Infinity, left=Infinity, right=-Infinity;
  for(let i=0;i<frame.count*3;i+=3){
    top=Math.max(top,p[i+1]); bottom=Math.min(bottom,p[i+1]);
  }
  for(let i=0;i<frame.count*3;i+=3)if(p[i+1]>top-.03){
    left=Math.min(left,p[i]);right=Math.max(right,p[i]);
  }
  return {top,bottom,lean:(right+left)/2-frame.centers[0][0]};
}
const span=(v:number[])=>Math.max(...v)-Math.min(...v);

test('A steady glide keeps rolling and compressing on both ground surfaces and both mesh paths',()=>{
  for(const mobile of [false,true])for(const dew of [false,true]){
    const i=input(),body=new MobileBody(),solver=new SlimeSolver(),builder=new SurfaceBuilder();
    const heights:number[]=[],tilts:number[]=[];
    i.dew=dew;
    for(let k=0;k<108;k++){
      i.anchor[2]+=i.velocity[2]*dt;
      if(!mobile)solver.step(dt,i);
      const simple=mobile?body.frame(i):undefined;
      if(k<30||k%3)continue;
      const f=simple??builder.build(solver,'balanced');
      assert.ok(!f.overflow&&f.wobble&&f.count>1000);
      assert.equal(f.particleCount,mobile?0:384);
      const {top,bottom,lean}=profile(f);
      heights.push(top);tilts.push(lean);
      assert.ok(bottom>=-.04&&bottom<=.006);
      assert.ok(f.normals.subarray(0,f.count*3).every(Number.isFinite));
      if(dew)assert.equal(f.dewBounds![0][4],top);
    }
    assert.ok(span(heights)>.05&&span(heights)<.15);
    assert.ok(span(tilts)>.07&&span(tilts)<.24);
  }
});

test('The crown lags a start and a turn, overshoots braking, then settles without changing the anchor',()=>{
  const body=new MobileBody(), i=input();
  const move=(v:Vec,n:number)=>{
    i.velocity=v;
    let f:MeshFrame;
    for(let j=0;j<n;j++)f=body.frame(i);
    return f!.wobble;
  };
  assert.equal(move([0,0,0],30),undefined);
  const start=move([0,0,-3.3],5)!;
  assert.ok(start.z>.03&&start.stretch<0);
  move([0,0,-3.3],45);
  const corner=move([3.3,0,0],5)!;
  assert.ok(corner.x<-.015&&corner.z<0);
  move([6.4,0,0],48);
  const brake=move([0,0,0],5)!;
  assert.ok(brake.x>.04);
  assert.ok(move([0,0,0],13)!.x<0);
  assert.equal(move([0,0,0],100),undefined);
  assert.deepEqual(body.foot,[0,0,0]);
});

test('30 Hz and 60 Hz sample the same spring, paused frames do not advance it, and teleport clears it',()=>{
  const a=new MobileBody(),b=new MobileBody(),i=input();
  for(let k=0;k<60;k++){
    a.frame(i);
    const expected=a.frame(i).wobble;
    assert.deepEqual(b.frame({...i,dt:2*dt}).wobble,expected);
    assert.deepEqual(b.frame({...i,dt:0}).wobble,expected);
  }
  assert.equal(b.frame({...i,generation:1,dt:0}).wobble,undefined);
});

test('Ground motion yields to special poses and the existing landing compression',()=>{
  const i=input(),body=new MobileBody();
  const cases:Partial<FrameInput>[]=[
    {grounded:false},{glideAmount:1},{submerged:true},{dewWater:true},{waterNormal:[0,1,0]},
    {spread:1},{cling:{normal:[1,0,0],point:[0,0,0]}},{deckAttached:true},
    {ridePlane:{normal:[0,1,0],point:[0,0,0]}},{pose:{...idlePose(),active:true}},
    {impact:.42},{jumpStretch:1},{dewLanding:{age:.115,speed:6.7}}
  ];
  for(const other of cases){
    for(let k=0;k<8;k++)body.frame(i);
    assert.ok(body.frame(i).wobble);
    assert.equal(body.frame({...i,...other}).wobble,undefined,JSON.stringify(other));
  }
});

test('Visible strain preserves local volume and normals, leaving the sole and detached slots untouched',()=>{
  const w=new GroundWobble(),i=input();
  for(let k=0;k<32;k++)w.step(dt,i);
  const eps=.0001;
  for(const h of [.045,.18,.31]){
    const p=new Float32Array([.15,h,.12, .15+eps,h,.12, .15,h+eps,.12, .15,h,.12+eps,
      .21,0,.2, .27,.35,.22]);
    const n=new Float32Array(18);
    for(let j=0;j<18;j+=3)n[j+2]=1;
    const end=p.slice(12);
    assert.ok(w.deform(p,n,new Float32Array([0,0,0,0,0,1]),6,[0,.2,0],0));
    assert.deepEqual(p.slice(12),end);
    const d=(axis:number,component:number)=>(p[3+axis*3+component]-p[component])/eps;
    assert.ok(Math.abs(d(0,0)*d(1,1)*d(2,2)-1)<.002);
    assert.ok(Math.abs(Math.hypot(n[0],n[1],n[2])-1)<1e-5);
    assert.ok(Math.abs(d(1,0)*n[0]+d(1,1)*n[1]+d(1,2)*n[2])<.004);
  }
});
