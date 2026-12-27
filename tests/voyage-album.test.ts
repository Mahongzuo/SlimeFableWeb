import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {planets} from '../src/star/catalog';
import {voyageFor} from '../src/audio/voyage';

test('five outer islands and every planet have distinct scores and a complete three-track cycle',()=>{
  const tracks=new Set<string>(),hashes=new Set<string>();
  const islands=['cangque','atlantis','four-harbors','palace','cliff'];
  const original='original';
  for(const place of [...islands,...planets.map(p=>p.cluster+'/'+p.id)]){
    const planet=place.includes('/');
    const radio=planet?voyageFor('stars',place):voyageFor(place);
    assert.ok(radio,place);
    const id=place.split('/').pop()!;
    const pair=['a','b'].map(letter=>id+'-'+letter+'.ogg');
    for(const file of pair){
      const data=readFileSync('public/audio/voyage/'+file);
      assert.equal(data.toString('ascii',0,4),'OggS',file);
      assert.ok(data.length>200_000,file);
      const hash=createHash('sha256').update(data).digest('hex');
      assert.ok(!hashes.has(hash),file);
      hashes.add(hash);
      tracks.add(file);
    }
    const sequence=pair.map(file=>'./audio/voyage/'+file);
    if(planet)sequence.push(original);
    else sequence.unshift(original);
    for(let i=0;i<10;i++){
      assert.equal(radio.source(original),sequence[i%3],place);
      radio.next();
    }
    radio.current=undefined;
    assert.equal(radio.source(original),original);
    radio.next();
    assert.equal(radio.source(original),'./audio/voyage/'+pair[0]);
  }
  assert.equal(tracks.size,2*(islands.length+planets.length));
  assert.deepEqual([...tracks].sort(),readdirSync('public/audio/voyage').sort());
});

test('landing keys are specific and cannot take over another location or activity',()=>{
  for(const scene of ['home','atlas','flight','pursuit','tempest','deep','ocean','story','grove']){
    assert.equal(voyageFor(scene,'0/sun'),undefined);
  }
  for(const place of ['','sun','4/sun','0/other','palace','toString','0/sun/other']){
    assert.equal(voyageFor('stars',place),undefined);
  }
  const one=voyageFor('stars','0/sun')!,two=voyageFor('stars','0/daisy')!;
  one.next();
  assert.equal(one.current,'sun-b');
  assert.equal(two.current,'daisy-a');
});
