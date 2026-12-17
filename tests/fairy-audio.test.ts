import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {petVoices,playFairy} from '../src/audio/fairy';
import {starterIds} from '../src/life/companion-catalog';
import clips from '../src/audio/fairy-clips.json';
import {withRecording} from '../src/audio/recordings';
const base='public/audio/fairy/';

test('warmed travel effects start before the next rendering task',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response('travel'));
  const buffer={} as AudioBuffer;
  const ctx={decodeAudioData:async()=>buffer} as unknown as AudioContext;
  const path='fairy/travel.ogg';
  const first=await new Promise(resolve=>withRecording(ctx,path,resolve));
  assert.equal(first,buffer);
  let started=false;
  withRecording(ctx,path,b=>{started=b===buffer;});
  assert.ok(started);
  assert.equal(fetch.mock.callCount(),1);
});

test('fairy bank regions have guard space and every starter has two calls',()=>{
  const end=new Map<string,number>();
  for(const [bank,offset,duration] of Object.values(clips)){
    assert.ok(Number(offset)>=(end.get(String(bank))??0)+.06);
    assert.ok(Number(duration)>.1);
    end.set(String(bank),Number(offset)+Number(duration));
  }
  for(const bank of end.keys())assert.equal(readFileSync(base+bank+'.ogg').toString('ascii',0,4),'OggS');
  assert.equal(clips.nocturne[2],9);
  const keys=starterIds.map(id=>petVoices[id.slice(6)]);
  assert.equal(new Set(keys).size,10);
  for(const key of keys)assert.ok(clips[key]&&Object.hasOwn(clips,key+'Joy'));
  for(const song of ['palace','cliff','flight'])assert.ok(statSync(base+song+'.mp3').size>1_500_000);
  assert.ok(readdirSync(base).reduce((s,k)=>s+statSync(base+k).size,0)<12_000_000);
});

test('bursts alternate samples, cap voices and reserve a cue for bites',async t=>{
  const starts:number[]=[];
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{value:{hidden:false},configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');});
  t.mock.method(globalThis,'fetch',async()=>new Response('stub'));
  const ctx={state:'running',currentTime:1,decodeAudioData:async()=>({}),
    createGain:()=>({gain:{},connect(){}}),
    createBufferSource:()=>({playbackRate:{},connect:(node:unknown)=>node,start:(_:number,x:number)=>starts.push(x)})};
  const play=(k:keyof typeof clips)=>playFairy(ctx as unknown as AudioContext,{} as AudioNode,k);
  assert.ok(play('plant'));assert.ok(!play('plant'));
  ctx.currentTime+=.2;assert.ok(play('plant'));
  for(const key of ['pet','reel','rim','swap'] as const)assert.ok(play(key));
  assert.ok(!play('pick'));assert.ok(play('bite'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts.length,7);
  assert.ok(starts.includes(Number(clips.plant[1]))&&starts.includes(Number(clips.plant2[1])));
});
