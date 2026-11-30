import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FlightMotion,type AirPort} from '../src/home/flight-motion';
import {makeFloatplane} from '../src/home/flight-model';

const home:AirPort={x:0,z:-120,name:'凝露港',yaw:0};
const level={turn:0,climb:0,throttle:0};
const flat=()=>-.38;
function airborne(){
  const f=new FlightMotion(home,flat());f.takeoff();
  for(let i=0;i<90;i++)f.step(.05,level,home,flat,flat);
  assert.equal(f.phase,'cruise');return f;
}
test('water run, bank and pitch ease in and recover; released throttle holds',()=>{
  const f=airborne(), y=f.y, yaw=f.yaw;
  for(let i=0;i<18;i++)f.step(.05,{turn:1,climb:1,throttle:.8},home,flat,flat);
  assert.ok(f.bank>.5 && f.yaw>yaw && f.y>y+5 && f.speed>35);
  const throttle=f.throttle;
  for(let i=0;i<60;i++)f.step(.05,level,home,flat,flat);
  assert.equal(f.throttle,throttle);assert.ok(Math.abs(f.bank)<.001 && Math.abs(f.pitch)<.001);
});
test('assisted approach can be cancelled or land at each selected water berth',()=>{
  for(const [x,z] of [[0,-120],[-2800,30],[1200,1200],[60,-1800]]){
    const port={...home,x,z};const f=airborne();
    f.toggleGuide();
    for(let i=0;i<3600&&f.phase!=='approach';i++)f.step(.05,level,port,flat,flat);
    assert.equal(f.phase,'approach');f.toggleGuide();assert.equal(f.phase,'cruise');
    f.toggleGuide();
    for(let i=0;i<1500&&f.phase!=='moored';i++)f.step(.05,level,port,flat,flat);
    assert.equal(f.phase,'moored');assert.ok(Math.hypot(f.x-x,f.z-z)<.001);
    assert.equal(f.speed,0);assert.equal(f.y,flat()+1.04);
  }
});
test('clearance follows terrain while flying and protects high ridges above nominal ceiling',()=>{
  const f=airborne();
  for(const h of [40,90,580]){
    f.step(.05,{...level,climb:-1},home,()=>h,flat);
    assert.ok(f.y>=h+9);
  }
  const peak=f.y;f.step(.05,level,home,flat,flat);assert.ok(f.y>peak-2);
});
test('plane uses a batched painted body, curved windscreen and moving propeller',()=>{
  const p=makeFloatplane();let count=0;
  p.root.traverse(o=>{if('isMesh' in o)count++;});
  assert.equal(count,3);assert.ok(p.propeller.parent===p.root);
  p.dispose();
});
test('bundled gull has a single skinned mesh, palette, flap and glide clips',()=>{
  const b=readFileSync(new URL('../public/models/voyage/seagull.glb',import.meta.url));
  const d=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.ok(b.length<250000);assert.equal(d.skins.length,1);assert.equal(d.meshes.length,1);
  assert.deepEqual(d.animations.map(a=>a.name),['Flap','Glide']);
  for(const a of d.animations)assert.ok(a.channels.some(c=>d.nodes[c.target.node].name.startsWith('wing_')));
});
