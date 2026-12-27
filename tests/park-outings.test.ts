import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {benches,parkSeats} from '../src/zones/park-outings';
import type {ZoneContext} from '../src/zones/types';
import {LAKE} from '../src/world/map';
import {createWorld} from '../src/slime/world';
import type {Box} from '../src/slime/types';

for(const id of ['lake','park'])test(id+' benches support ordinary jumps without an interaction',()=>{
  const boxes:Box[]=[], root=new T.Group();
  const ctx={T,ground:()=>.1,rect:{id},interact:()=>assert.fail('Bench registered an interaction')} as ZoneContext;
  const sites=id==='lake'?[[-7,134.5],[7,134.5]].map(([dx,z])=>[LAKE.center[0]+dx,z]):parkSeats;
  benches(ctx,root,boxes,sites);
  const world=createWorld({boxes,surfaces:[{min:[-20,0],max:[30,150],height:.1}]});
  for(const [x,z] of sites){
    assert.ok(Math.abs(world.support(x,z-.11)!-.74)<.001);
    assert.equal(world.support(x,z-1.16),.1);
  }
});
