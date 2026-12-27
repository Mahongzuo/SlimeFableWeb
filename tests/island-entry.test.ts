import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dailyModes,modesFor,modeById,progressId,collectedMemories} from '../content/daily-modes';
import {days} from '../content/registry';
import {harborIndex,hydrateIndex} from '../src/ui/entry-catalog';
import * as history from '../src/ui/entry-history';
import {readPad,keysFor,stick} from '../src/input/pad';
import {CursorGesture,RESET_HOLD_MS} from '../src/input/keys';
import config from '../vite.config';

test('production harbour keeps every gate, story and save id without loading pilot facts',async()=>{
  const plugin=config({mode:'production',command:'build'}).plugins[0];
  const id=plugin.resolveId('../../content/daily-modes','C:/demo/src/game/mode-gates.ts');
  assert.equal(plugin.resolveId('../../content/daily-modes','C:/demo/src/level/main.ts'),undefined);
  assert.equal(plugin.resolveId('../../content/daily-modes','C:/demo/src/ui/entry-history.ts'),undefined);
  const catalogue=plugin.resolveId('../../content/registry','C:/demo/src/game/schedule.ts');
  const {days:compiled}=await import('data:text/javascript;base64,'+Buffer.from(plugin.load(catalogue)).toString('base64'));
  assert.equal(Object.keys(compiled).length,366);
  assert.equal(JSON.stringify(compiled),JSON.stringify(days));
  const slim=await import('data:text/javascript;base64,'+Buffer.from(plugin.load(id)).toString('base64'));
  assert.ok(Buffer.byteLength(plugin.load(id))<Buffer.byteLength(JSON.stringify(dailyModes))*.28);
  assert.equal(slim.dailyModes.length,dailyModes.length);
  const seen=slim.dailyModes.slice();
  for(const day of Object.keys(days)){
    assert.deepEqual(slim.modesFor(day).map(m=>m.id),modesFor(day).map(m=>m.id));
  }
  for(const m of dailyModes){
    assert.equal(slim.modeById(m.id).fact,undefined);
    assert.equal(slim.modeById(m.id).playPath,modeById(m.id)?.playPath);
    assert.equal(slim.progressId(m.id),progressId(m.id));
  }
  assert.equal(history.historyReady(),false);
  await Promise.all([history.loadHistory(slim.dailyModes),history.loadHistory(slim.dailyModes)]);
  assert.equal(history.historyReady(),true);
  for(const [i,m] of dailyModes.entries()){
    assert.equal(slim.modeById(m.id),seen[i]);
    assert.deepEqual(slim.modeById(m.id),m);
  }
  const old=['0101-match','0101-shot','1123-trial',dailyModes[1].saveId];
  assert.deepEqual(history.collectedMemories(old),collectedMemories(old));
});

test('reject mismatched history before mutating the first gate',()=>{
  const slim=harborIndex(dailyModes);
  slim.at(-1)!.id='stale';
  assert.throws(()=>hydrateIndex(slim,dailyModes),/Mismatched/);
  assert.equal('fact' in slim[0],false);
});

test('Alt taps toggle, long presses or clicks remain temporary',()=>{
  const gesture=new CursorGesture();
  gesture.down(0);assert.equal(gesture.release(120),true);
  gesture.down(240);assert.equal(gesture.release(300),false);
  gesture.down(400);assert.equal(gesture.release(900),false);
  gesture.down(950);gesture.use();assert.equal(gesture.release(1020),false);
  gesture.down(1140);gesture.reset();assert.equal(gesture.release(1200),false);
  assert.equal(RESET_HOLD_MS,1200);
});

test('standard gamepad has a dead zone and distinct walk, build and modal inputs',()=>{
  assert.equal(stick(.1),0);assert.equal(stick(-1),-1);assert.equal(stick(1),1);
  const frame=readPad({axes:[.9,-.8,0,.09],buttons:Array.from({length:16},(_,i)=>({
    value:0,pressed:[0,2,3,4,6].includes(i),touched:false
  }))});
  assert.deepEqual([...keysFor(frame,'walk')],['KeyD','KeyW','Space','KeyF','KeyE','KeyC']);
  assert.deepEqual([...keysFor(frame,'build')],['KeyD','KeyW','KeyR','KeyQ']);
  assert.equal(keysFor(frame,'panel').size,0);
  assert.equal(frame.v,0);
});

test('startup provides a non-blocking invitation and defers language assets',()=>{
  const source=(p:string)=>readFileSync(p,'utf8');
  assert.match(source('index.html'),/id="sf-entry"/);
  assert.match(source('src/main.ts'),/translated\?import\('\.\/i18n\/phrases'\)/);
  assert.doesNotMatch(source('src/home/garden-stage.ts'),/pendingPackModels|pendingPondModels/);
  assert.doesNotMatch(source('src/journey/onboarding.ts').split('pulse(dt:number)')[1],/\bh\.adopt\(/);
  assert.match(source('src/journey/coach.ts'),/dataset\.entryAdopt/);
  assert.match(source('src/journey/coach.ts'),/dataset\.entryLater/);
});
