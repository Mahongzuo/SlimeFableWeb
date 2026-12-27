import test from 'node:test';
import assert from 'node:assert/strict';
import {courtContact} from '../src/home/sports-contact';
import {createWorld} from '../src/slime/world';
import type {Sport} from '../src/life/sports';

function world(sport:Sport,x=0,y=0,z=0){
  return createWorld({boxes:courtContact({sport,x,y,z}),indexBoxes:true,surfaces:[]});
}
function close(actual:number|null|undefined,expected:number,tolerance=.001){
  assert.ok(actual!=null&&Math.abs(actual-expected)<tolerance,`${actual} expected ${expected} ± ${tolerance}`);
}

test('all four dodecagonal parasols support slopes, seams and rims after site relocation',()=>{
  for(const [sport,cx,cz,r,peak] of [
    ['tennis',-5.22,-8.17,1.48,2.62],['tennis',5.22,-8.17,1.48,2.62],
    ['swim',-8.73,-9.57,1.42,2.54],['swim',-2.77,-9.57,1.42,2.54],
  ] as const){
    const w=world(sport,91,.79,102);
    for(let i=0;i<48;i++){
      const angle=i*Math.PI/24;
      const radius=r*Math.cos(Math.PI/12)/Math.cos((i%4-2)*Math.PI/24);
      for(const u of [.1,.23,.35,.56,.7,.78,.9,.999,1.01]){
        const x=91+cx+Math.cos(angle)*radius*u,z=102+cz+Math.sin(angle)*radius*u;
        if(u>1){assert.ok((w.support(x,z)??0)<2.5);continue}
        const target=.79+peak-(u<=.7?.3*u:.21+.9*(u-.7));
        close(w.support(x,z),target,.045);
      }
    }
    close(w.support(cx+91,cz+102),peak+.79+.075);
    assert.ok(w.cast([91+cx+.66,2,102+cz],[91+cx+.66,4,102+cz],0,true));
  }
});

test('shelter keeps its ridge, raised corners, bench and clear approach',()=>{
  const w=world('badminton');
  close(w.support(-3.65,-4.68),2.69);
  for(const z of [-5.74,-3.62]){
    close(w.support(-3.65,z),2.23,.08);
    for(const x of [-6.18,-1.12])close(w.support(x,z),2.44,.045);
  }
  close(w.support(-3.65,-4.5,.54),.54);
  close(w.support(-3.65,-4.86,1),1.023);
  close(w.support(-3.65,-3.49),0);
  assert.ok(!w.moveCapsule([-5.25,0,-3.9],[3.3,0,0],.22,.52).squeezed);
  assert.ok(w.moveCapsule([-6.2,0,-4.13],[1,0,0],.22,.52).squeezed);
  assert.ok(!w.moveCapsule([-1,0,0],[2,0,0],.22,.52).squeezed);
  assert.ok(w.moveCapsule([-1,1,0],[2,0,0],.22,.52).squeezed);
});

test('ceiling stops upward movement at capsule edge without changing unmarked boxes or downhill movement',()=>{
  const box={name:'beam',min:[-1,2,-.1],max:[1,2.15,.1],yaw:Math.PI/2,ceiling:true} as const;
  const w=createWorld({boxes:[{...box,min:[...box.min],max:[...box.max]}],surfaces:[]});
  const rise=(x:number,dy:number)=>w.moveCapsule([x,1.41,0],[0,dy,0],.22,.52).maxRise;
  close(rise(.31,.3),.055);
  assert.equal(rise(.33,.3),undefined);
  assert.equal(rise(.31,-.3),undefined);
  w.boxes[0].ceiling=false;
  assert.equal(rise(.31,.3),undefined);
  for(const [sport,x,z] of [['tennis',-4.65,-7.72],['badminton',-3.65,-4.54]] as const){
    const hit=world(sport).moveCapsule([x,1.42,z],[0,.65,0],.22,.52);
    assert.ok(hit.maxRise!==undefined&&hit.maxRise>0&&hit.maxRise<.6);
    assert.deepEqual(hit.position,[x,1.42,z]);
  }
});

test('basket wall, seats, hoop stays, umpire, fence, scoreboard and both nets',()=>{
  const b=world('basketball'),t=world('tennis');
  close(b.support(-6,-10.42),2.62);
  close(b.support(-9.24,-9.29),.54);
  close(b.support(1.5,-9.86),2.0935);
  for(const side of [-1,1]){
    close(b.support(side*12.8,0),4.04);
    assert.ok(b.cast([side*14.06,2.7,-.4],[side*14.06,2.7,.4],0));
    close(t.support(side*16.35,-6),2.45);
  }
  close(t.support(0,-7.1),1.92);
  close(t.support(0,-7.5),2.35);
  assert.ok(t.moveCapsule([-1,0,1],[2,0,0],.22,.52).squeezed);
  close(world('swim').support(-9.79,-8.65,.5),.36);
});

test('stands have separate seats, aisles, roofs and lights, with openings under both goals',()=>{
  const w=world('football');
  for(const side of [-1,1]){
    const x=side*20;
    close(w.support(x,-37),6.43,.05);
    close(w.support(x,-35.65,.49),.735);
    close(w.support(x+4*28/23,-35.65,.49),.49);
    close(w.support(side*56.9,37.3),9.78);
    close(w.support(side*54.3,0),1.81,.1);
    assert.ok(!w.moveCapsule([side*51,0,0],[side*3,0,0],.22,.52).squeezed);
    assert.ok(w.moveCapsule([side*54,0,0],[side*1,0,0],.22,.52).squeezed);
  }
});
