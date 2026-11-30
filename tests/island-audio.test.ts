import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {islandTracks} from '../src/audio/island-tracks';
import {weatherLevels} from '../src/audio/exploration';

test('every island selects its supplied recording',()=>{
  const expected={home:'凝露',cangque:'仓',atlantis:'亚特兰蒂斯','four-harbors':'四津'};
  for(const [island,url] of Object.entries(islandTracks)){
    const file=new URL(url);
    assert.equal(decodeURIComponent(file.pathname).split('/').pop(),expected[island]+'.m4a');
    assert.ok(statSync(file).size>1_000_000);
  }
});

test('weather and water recordings follow their own location and weather inputs',()=>{
  const scene={island:null,shore:0,river:0,rain:0,snow:0,wind:.4,sandy:false,sheltered:false,submerged:false,reading:false};
  const calm=weatherLevels(scene),rain=weatherLevels({...scene,rain:1}),snow=weatherLevels({...scene,snow:1});
  assert.equal(calm.surf+calm.river+calm['rain-close']+calm.thunder,0);
  assert.ok(rain['rain-close']>0&&rain.thunder>0);
  assert.ok(snow['wind-gust']>calm['wind-gust']&&snow['rain-medium']===0);
  assert.ok(weatherLevels({...scene,rain:.15})['rain-light']>0);
  assert.ok(weatherLevels({...scene,rain:1,sheltered:true})['rain-close']<rain['rain-close']);
  assert.ok(weatherLevels({...scene,shore:1}).surf>0&&weatherLevels({...scene,river:1}).river>0);
});
