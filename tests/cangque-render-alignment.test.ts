import test from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
import {islandSunTransmittance} from '../src/home/islands/cangque/lighting';

test('source island sun retains absolute spectral transmission at the authored elevation',()=>{
  const y=.53/Math.hypot(.8,.53,.49);
  const color=islandSunTransmittance(y,new Color());
  const reference=[.8739147234482572,.7431028532271237,.5724126050530763];
  color.toArray().forEach((v,i)=>assert.ok(Math.abs(v-reference[i])<1e-8));
  assert.ok(color.r<1,'do not normalise the transmitted sunlight back to white');
});

test('low sunlight attenuates continuously rather than retaining full daytime energy',()=>{
  let last=[0,0,0];
  for(let i=0;i<=100;i++){
    const c=islandSunTransmittance(i/100,new Color()).toArray();
    c.forEach((v,j)=>{assert.ok(Number.isFinite(v)&&v>=0&&v<=1);assert.ok(v>=last[j]-1e-8);});
    assert.ok(c[0]>c[1]&&c[1]>c[2]);last=c;
  }
});
