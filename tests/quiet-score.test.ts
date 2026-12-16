import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {songs,clips,scoreFor,levelTheme,impact} from '../src/audio/journal';

test('island, travel and depth yield to real fights, then restore the local score',()=>{
  assert.equal(scoreFor(null,true,false,null),null);
  assert.equal(scoreFor(null,false,false,null),'ocean');
  assert.equal(scoreFor(null,true,true,null),'deep');
  for(const place of ['atlas','stars'] as const){
    assert.equal(scoreFor(place,true,true,'fight'),'pursuit');
    assert.equal(scoreFor(place,true,false,'boss'),'tempest');
    assert.equal(scoreFor(place,false,true,null),place);
  }
  assert.equal(scoreFor(null,false,true,'boss'),'tempest');
});
test('peaceful levels receive music without declaring a fight',()=>{
  assert.equal(levelTheme('match'),'grove');
  assert.equal(levelTheme(undefined,'lander'),'stars');
  assert.equal(levelTheme(undefined,'atlas'),'atlas');
  assert.equal(levelTheme(undefined,'folio'),'story');
  assert.equal(levelTheme('rpg'),'story');
});
test('cast and water clock do not create spurious hit sounds',()=>{
  assert.equal(impact({weight:'cast',element:1}),undefined);
  assert.equal(impact({weight:'contact',element:0,tide:'burst'}),undefined);
  assert.equal(impact({weight:'contact',element:4}),'tap');
  assert.equal(impact({weight:'heavy',element:3}),'crush');
  assert.equal(impact({weight:'execute',element:2}),'crush');
  assert.equal(impact({weight:'break',element:0}),'shatter');
  assert.equal(impact({weight:'block',element:1}),'guard');
});
test('all streamed scores and short local clips are packaged',()=>{
  for(const key of [...songs,...clips]){
    assert.ok(statSync(new URL('../public/audio/journal/'+key+'.mp3',import.meta.url)).size>
      (songs.some(x=>x===key)?600_000:2000),key);
  }
});
