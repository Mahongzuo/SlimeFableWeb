import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {planets} from '../src/star/catalog';
import {atlasScores,playlist,Rotation} from '../src/audio/map-radio';

test('rotation opens on the original, visits each choice once and never repeats across cycles',()=>{
  const keys=['one','two','three'],radio=new Rotation(keys);
  assert.equal(radio.source('original'),'original');
  let last='';
  for(let i=0;i<40;i++){
    const used=new Set();
    for(const _ of keys){
      const next=radio.next();
      assert.notEqual(next,last);
      assert.equal(radio.source('original'),'./audio/variations/'+next+'.ogg');
      used.add(next);last=next;
    }
    assert.equal(used.size,3);
  }
});
test('every atlas district, planet, island and activity has a complete local rotation',()=>{
  const slugs=[...readFileSync('docs/world-atlas/regions.md','utf8').matchAll(/world-slices\/vol\d+\/([\w-]+)/g)].map(m=>m[1]);
  assert.deepEqual(slugs.sort(),Object.keys(atlasScores).sort());
  const used=new Set<string>();
  const check=(list:readonly string[])=>{
    assert.ok(new Set(list).size>=3);
    for(const track of list){
      assert.ok(existsSync('public/audio/variations/'+track+'.ogg'),track);
      used.add(track+'.ogg');
    }
  };
  for(const id of slugs)check(playlist('atlas','vol01/'+id));
  for(const p of planets)check(playlist('stars',p.cluster+'/'+p.id));
  for(const song of ['cangque','four-harbors','atlantis','palace','cliff','ocean','deep','flight','atlas','stars','story','grove','pursuit','tempest'] as const)check(playlist(song));
  assert.deepEqual([...used].sort(),readdirSync('public/audio/variations').sort());
});
