import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';
import {dailyModes} from '../content/daily-modes';
import {days} from '../content/registry';
import {earned} from '../src/steam/achievements';
import {openProfile} from '../src/steam/bridge';

const defs=JSON.parse(readFileSync('docs/steam/achievements.json','utf8'));
const id=dailyModes.find(m=>m.id==='1116-defense')!.saveId;
test('Steam • no awards from a fresh game, visits, practice scores, invented ids or duplicate souvenirs',()=>{
 const s=freshSave();
 assert.deepEqual(earned(s),[]);
 s.visited=[id]; s.completed=['bad',id+'-practice'];
 s.life.records[id+'-practice-wins']=1;
 s.souvenirs=Array(30).fill('test');
 assert.deepEqual(earned(s),[]);
 s.souvenirs=Array(30).fill(id);
 assert.deepEqual(earned(s),['SOUV_1']);
 s.completed=Array(8).fill(id);
 assert.deepEqual(new Set(earned(s)),new Set(['GATE_3','SOUV_1']));
});
test('Steam • every published id has a reachable predicate and bilingual metadata',()=>{
 const s=freshSave();
 s.completed=[...Object.values(days).flatMap(d=>d.chapters.filter(c=>c.status==='web').map(c=>c.id)),...dailyModes.map(m=>m.saveId)];
 s.souvenirs=[...s.completed];
 s.life.home!.placed=[{house:{}} as any];
 s.life.home!.ranch={animals:[{lastPetDay:'2026-01-01'}]} as any;
 s.life.home!.fishing={perfectCatches:5} as any;
 s.life.plots={one:{} as any};s.life.cropHarvestRevision=1;
 s.life.people={known:{one:{}}} as any;
 s.life.sports={matches:1} as any;
 for(const sport of ['football','basketball','tennis','badminton','swim'])s.life.records['sports-cup-'+sport]=3;
 s.life.records['voyage-distance']=1;s.life.records['voyage-waves']=1;
 for(let i=0;i<10;i++)s.starTravel!.visits['s'+i]={visits:1} as any;
 assert.equal(defs.length,40);
 assert.equal(new Set(defs.map(a=>a.id)).size,40);
 assert.ok(defs.every(d=>d.zh&&d.en&&d.condition&&d.description&&/^[A-Z0-9_]+$/.test(d.id)));
 return import('../src/life/catalog').then(({ITEMS})=>{
  for(const key in ITEMS)if(ITEMS[key].kind==='fish')s.life.dex[key]={n:1,first:1};
  assert.deepEqual(earned(s).sort(),defs.map(d=>d.id).sort());
 });
});
test('Steam • numbered stages, archives and chapter milestones count unique formal completions',()=>{
 const s=freshSave();
 const ids=Object.values(days).flatMap(d=>d.chapters.filter(c=>c.status==='web').map(c=>c.id));
 for(const n of [5,20,50,100]){
  s.completed=ids.slice(0,n-1);
  assert.ok(!earned(s).includes('HISTORY_'+n));
  s.completed.push(ids[n-1]);assert.ok(earned(s).includes('HISTORY_'+n));
 }
 s.completed=[dailyModes.find(m=>m.kind==='trial')!.saveId];
 assert.deepEqual(earned(s),['GATE_2']);
});
test('Steam • preserve primary and local backup on failed writes, skip practice, retain machine-specific quality locally',()=>{
 const s=freshSave();
 const writes:any[]=[],awards:any[]=[];let fail=false;
 const vault=openProfile((op,data)=>{
  if(op==='load')return {progress:null,backup:null,device:null};
  if(op==='save'&&fail)throw Error('disk full');
  (op==='save'?writes:awards).push(JSON.parse(data!));return true;
 },earned);
 s.completed=[id];s.quality='high';
 vault.commit(JSON.stringify(s),true);
 assert.equal(awards.length,0);assert.equal(writes[0].quality,undefined);
 const first=vault.read();
 fail=true;assert.throws(()=>vault.commit(JSON.stringify(s)));
 assert.equal(vault.read(),first);assert.equal(vault.read(true),null);
 fail=false;vault.commit(JSON.stringify(s));assert.equal(vault.read(true),first);
 s.completed=[];vault.commit(JSON.stringify(s));
 assert.deepEqual(awards,[['GATE_3']]);
 assert.deepEqual(writes.at(-1).steamAwards,['GATE_3']);
});
test('Steam • district payload travels with its references and previous copy is recoverable',()=>{
 const s=freshSave();
 s.worldAtlas={districts:{z:'key'}} as any;
 s.steamDistricts={z:{home:s.life.home!,plots:{},harvest:{tea:5}}};
 const received=migrateAndSanitizeSave(JSON.parse(JSON.stringify(s))).data;
 assert.equal(received.steamDistricts!.z.harvest.tea,5);
 const active=structuredClone(received);
 active.meta!.revision=40;
 active.steamDistricts!.z.harvest.tea=17;
 let saved:any;
 const store=openProfile((op,data)=>{if(op==='load')return {progress:active,backup:null,device:received};
 if(op==='save')saved=JSON.parse(data!);return true},earned);
 store.restoreDevice();
 assert.equal(saved.meta.revision,41);
 assert.equal(saved.steamDistricts.z.harvest.tea,5);
 assert.equal(JSON.parse(store.read(true)!).steamDistricts.z.harvest.tea,17);
 assert.throws(()=>store.commit(JSON.stringify(active)),/reloading/);
 assert.equal(saved.steamDistricts.z.harvest.tea,5);
});
test('Steam • uncertain account, unreadable profile or unknown source must not silently create a blank save',()=>{
 assert.throws(()=>openProfile(()=>{throw Error('invalid')},earned));
});
