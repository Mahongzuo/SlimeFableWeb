import test from 'node:test';
import assert from 'node:assert/strict';
import {ExplorationAudio} from '../src/audio/exploration';

test('Atlas slime glides continuously without surface steps and gives way to swimming or forms',()=>{
  const crawl='slime/ue-crawl.ogg',water='slime/water-loop.ogg';
  const levels=new Map<string,{gain:number,rate:number}>();
  const audio=Object.assign(Object.create(ExplorationAudio.prototype),{
    away:'atlas',atlasWeatherTime:100,atlasWet:false,
    movement:{set:(path:string,gain:number,rate:number)=>levels.set(path,{gain,rate})},
    surface:()=>assert.fail('A regular stride should not fire while gliding'),
  });
  const body={grounded:true,swimming:false,submerged:false,humanoid:false,velocity:[1,0,0]};
  const step=()=>audio.atlasStep(.1,body,{cover:0,wet:1},1);
  step();
  const slow=levels.get(crawl)!;
  body.velocity[0]=6;
  for(let i=0;i<80;i++)step();
  const fast=levels.get(crawl)!;
  assert.ok(slow.gain>0 && fast.gain>slow.gain && slow.rate<fast.rate);
  body.humanoid=true;step();assert.equal(levels.get(crawl)?.gain,0);
  body.humanoid=false;body.grounded=false;step();assert.equal(levels.get(crawl)?.gain,0);
  body.swimming=true;audio.atlasWet=true;step();
  assert.ok(levels.get(water)!.gain>0);assert.equal(levels.get(crawl)?.gain,0);
  body.swimming=false;body.grounded=true;body.velocity[0]=0;step();
  assert.equal(levels.get(water)?.gain,0);assert.equal(levels.get(crawl)?.gain,0);
});
