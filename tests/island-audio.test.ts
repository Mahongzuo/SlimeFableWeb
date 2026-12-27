import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {statSync,readFileSync} from 'node:fs';
import {HomeRotation,islandTracks,homeTracks,trackGain} from '../src/audio/island-tracks';
import {weatherLevels} from '../src/audio/exploration';

test('every island selects its supplied recording',()=>{
  const expected={home:'凝露',cangque:'仓',atlantis:'亚特兰蒂斯','four-harbors':'四津'};
  for(const [island,url] of Object.entries(islandTracks)){
    const file=new URL(url);
    assert.equal(decodeURIComponent(file.pathname).split('/').pop(),expected[island]+'.m4a');
    assert.ok(statSync(file).size>1_000_000);
  }
});

test('home opens on the archived original and repeats the same three complete tracks',()=>{
  const radio=new HomeRotation();
  const expected=['凝露.m4a','凝露-廊下晴光.m4a','凝露-归港灯火.m4a'];
  const original=readFileSync(new URL(islandTracks.home));
  assert.equal(createHash('sha256').update(original).digest('hex'),
    '6a55e049af95e18ad6bd2d7fd8e0172ca75f61905b4145526a5eab0270c28296');
  assert.equal(trackGain.home,.295);
  assert.equal(new Set(homeTracks).size,3);
  for(let i=0;i<10;i++){
    const url=new URL(radio.source(islandTracks.home));
    assert.equal(decodeURIComponent(url.pathname).split('/').pop(),expected[i%3]);
    assert.ok(statSync(url).size>1_000_000);
    radio.next();
  }
  radio.current=undefined;
  assert.equal(radio.source(islandTracks.home),islandTracks.home);
  radio.next();
  assert.equal(radio.current,homeTracks[1]);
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
