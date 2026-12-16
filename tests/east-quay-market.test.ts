import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eastMarket,trimEntry} from '../src/home/islands/four-harbors/market';
import {SEA_LEVEL} from '../src/home/layout';
import map from '../src/home/islands/four-harbors/placement.json';
import {islandWorksites} from '../content/workshops/routes';

test('East quay has a continuous arrival, postal, workshop and boarding route',()=>{
  const [cx,cz]=map.center,market=eastMarket(cx,cz);
  const clear=(x:number,z:number,r:number)=>{
    for(const b of market.boxes){
      if(b.min[1]>SEA_LEVEL+12)continue;
      const a=b.yaw??0,c=Math.cos(a),s=Math.sin(a);
      const dx=cx+x-(b.min[0]+b.max[0])/2,dz=cz+z-(b.min[2]+b.max[2])/2;
      const u=Math.abs(dx*c-dz*s)-(b.max[0]-b.min[0])/2;
      const v=Math.abs(dz*c+dx*s)-(b.max[2]-b.min[2])/2;
      assert.ok(Math.hypot(Math.max(0,u),Math.max(0,v))>r,
        'blocked at '+[x,z]+' by '+JSON.stringify(b));
    }
  };
  clear(377,34,4);clear(381,34,2);
  // The arrival camera looks west through this strip at the crystal.
  for(let x=381;x<=389;x++)clear(x,34,1.5);
  clear(392,2,3.5);clear(428,-22,4);clear(424,-4,2);
  for(const site of Object.values(islandWorksites[map.id]))for(const [x,,z] of Object.values(site))clear(x-cx,z-cz,1.4);
  for(let i=0;i<=100;i++){
    const t=i/100;
    clear(435-38*t,-4.3,3);
    clear(381+12*t,34-8*t,1);
    clear(393+5*t,26-12*t,.86);
    clear(398-12*t,14-8*t,1);
    clear(386,6-10.3*t,1);clear(386+11*t,-4.3,1);
  }
  market.update(381,34,10,1,1);
  const actor=market.root.getObjectByName('person-quay-local-14')!;
  const start=actor.position.clone();
  for(let i=1;i<45;i++)market.update(381,34,10+i*.05,1,1);
  assert.ok(start.distanceTo(actor.position)>.2);
  market.dispose();
  assert.equal(market.root.children.length,0);
});

test('East entry grass cut crosses the tile seam without clearing the neighbouring garden',()=>{
  for(const ix of [2,3]){
    const data=new Uint8Array(65*65).fill(255);
    trimEntry(data,65,ix*128,0);
    const at=(x:number,z:number)=>data[z/2*65+(x-ix*128)/2];
    assert.equal(at(384,30),0);
    if(ix===2){
      assert.equal(at(378,34),0);
      assert.equal(at(374,22),255);
    }
    assert.equal(at(384,42),255);
  }
});
