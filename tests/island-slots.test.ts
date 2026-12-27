import test from 'node:test';
import assert from 'node:assert/strict';
import {Save,SAVE_KEY,BACKUP_KEY} from '../src/game/save';
import {freshSave} from '../src/game/save-codec';
import {applyIsland,studioCopy,webKey} from '../src/game/island-slot';
import {publishStudio} from '../src/game/island-transfer';
import {decodePlan,encodePlan,planQuote} from '../src/game/island-plans';
import {VoxelEngine} from '../src/home/voxel-engine';
import {houseDefault,price,quote} from '../src/home/houses/design';
import {openProfile} from '../src/steam/bridge';
import {ensureHome} from '../src/life/state';
import {BUILTIN_VOXEL_BLUEPRINTS} from '../src/home/voxel-catalog';

test('creative plans use the receiving island wallet and cannot spend twice on overlap',()=>{
  const a=freshSave(),b=freshSave();
  ensureHome(a.life);const home=ensureHome(b.life);
  applyIsland(a,'studio');applyIsland(b,'garden');
  a.life.coins=9000;
  const house={design:houseDefault(),items:[]};
  const received=decodePlan(encodePlan({kind:'house',house}));
  assert.equal(quote(house,true),0);
  assert.ok(received.kind==='house');
  assert.equal(quote(received.house,false),price(house));
  const block=decodePlan(encodePlan({kind:'blocks',blocks:[0,1].map(x=>({x,y:0,z:0,blockId:'vx-plaster'}))}));
  assert.ok(block.kind==='blocks');
  const engine=Object.create(VoxelEngine.prototype);
  Object.assign(engine,{host:{life:b.life},lookup:new Map(),rebuildChunkKey:()=>{},recomputeDerived:()=>{}});
  const stamp=(preview:boolean)=>engine.stampBlueprint(block,0,0,50,0,preview);
  const cost=planQuote(block,b.life,0).cost;
  assert.ok(cost>0);
  b.life.coins=cost-1;
  assert.equal(stamp(false).ok,false);
  assert.equal(b.life.coins,cost-1);
  b.life.coins=cost*2;
  assert.equal(stamp(true).placed,0);
  assert.equal(b.life.coins,cost*2);
  assert.equal(stamp(false).placed,2);
  assert.equal(stamp(false).ok,false);
  assert.equal(home.voxels?.length,2);assert.equal(b.life.coins,cost);
  assert.equal(a.life.coins,9000);
});
function storage(){
  const map=new Map<string,string>();
  return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,s:string)=>map.set(k,s),removeItem:(k:string)=>map.delete(k)} as unknown as Storage;
}
function withDisk(fn:(disk:Storage)=>void){
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),disk=storage();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:disk});
  try{fn(disk)}finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else Reflect.deleteProperty(globalThis,'localStorage')}
}
test('old switch is retired without removing the original furniture, wallet or paid amount',()=>withDisk(disk=>{
  const old=freshSave();
  const h=ensureHome(old.life); h.creative=h.sandboxFreeExpand=true;old.life.coins=40;
  h.voxels=[{blockId:'vx-wood',x:0,y:1,z:0,paidShells:0}];
  disk.setItem(SAVE_KEY,JSON.stringify(old));
  const garden=new Save();
  assert.equal(garden.data.life.home?.creative,false);
  assert.equal(garden.data.life.home?.sandboxFreeExpand,false);
  const studio=studioCopy(garden.data,'independent');
  assert.equal(studio.life.home?.creative,true);
  studio.life.coins=700;studio.life.home!.voxels!.pop();
  assert.equal(garden.data.life.home?.voxels?.[0].paidShells,0);
  assert.equal(garden.data.life.coins,40);
  assert.equal(garden.importEnvelope(JSON.stringify(studio)).ok,false);
  assert.equal(garden.data.life.coins,40);
}));
test('a stale tab after reset cannot merge rewards into a replacement',()=>withDisk(disk=>{
  const first=new Save();first.write();const second=new Save();
  const third=new Save();first.reset();const raw=disk.getItem(SAVE_KEY);
  assert.equal(third.reset().ok,false);assert.equal(disk.getItem(SAVE_KEY),raw);
  second.data.life.coins=777;assert.equal(second.syncFromStorage(),false);
  assert.equal(second.write().ok,false);assert.equal(disk.getItem(SAVE_KEY),raw);
}));
test('failed studio writes, successful replacement and stale snapshot never modify the original',()=>{
  const disk=storage(),key=webKey('studio'),s=freshSave();ensureHome(s.life);
  const first=studioCopy(s,'first'),second=studioCopy(s,'second');
  disk.setItem(SAVE_KEY,'original');disk.setItem(BACKUP_KEY,'last good');
  publishStudio(disk,first,null);
  const old=disk.getItem(key)!;
  assert.throws(()=>publishStudio(disk,second,null));
  const setter=disk.setItem;
  disk.setItem=(k,v)=>{if(k===key)throw Error('quota');setter(k,v)};
  assert.throws(()=>publishStudio(disk,second,old));
  assert.equal(disk.getItem(key),old);
  disk.setItem=setter;
  publishStudio(disk,second,old);
  assert.equal(disk.getItem(key+'.before-copy'),old);
  assert.equal(disk.getItem(SAVE_KEY),'original');assert.equal(disk.getItem(BACKUP_KEY),'last good');
});
test('Steam saves both worlds in one revision stream without granting creative awards',()=>{
  let latest:any=null;
  const unlocks:string[][]=[];
  function open(slot:'garden'|'studio'){
    return openProfile((op,text)=>{
      if(op==='load')return {progress:latest};
      if(op==='unlock'){unlocks.push(JSON.parse(text!));return true}
      const next=JSON.parse(text!);
      assert.ok(!latest||next.meta.revision>latest.meta.revision);
      latest=next;return true;
    },s=>s.life.coins>=50?['EXTRA']:['HOME'],slot);
  }
  const garden=freshSave();garden.life.coins=40;ensureHome(garden.life);
  applyIsland(garden,'garden');garden.meta!.revision=1;
  const a=open('garden');a.commit(JSON.stringify(garden));
  a.replaceStudio(studioCopy(garden,'copy'));
  const b=open('studio'),copy=JSON.parse(b.read()!);copy.life.coins=500;
  b.commit(JSON.stringify(copy));
  assert.equal(JSON.parse(b.read(true)!).life.coins,40);
  assert.equal(JSON.parse(b.read(false,'garden')!).life.coins,40);
  assert.ok(unlocks.every(ids=>!ids.includes('EXTRA')));
  const c=open('garden');garden.life.coins=25;c.commit(JSON.stringify(garden));
  assert.equal(JSON.parse(c.read(false,'studio')!).life.coins,500);
  assert.equal(JSON.parse(c.read(true)!).life.coins,40);
});
test('shared houses and blocks only include design, price is local, duplicates and unknown objects fail',()=>{
  const s=freshSave();ensureHome(s.life);
  const house={design:houseDefault(),items:[]};
  const code=encodePlan({kind:'house',house,...{coins:100,steamAwards:['unknown']}});
  const plan=decodePlan(code);
  assert.equal('coins' in plan,false);
  assert.equal(planQuote(plan,s.life,0).cost,price(house));
  const chair={kind:'chair',x:0,z:0,floor:0,turn:0,stored:false};
  const furnished={design:{...house.design,partition:0,floors:1},items:[chair]};
  const received=decodePlan(encodePlan({kind:'house',house:furnished}));
  assert.equal(received.kind==='house'&&received.house.items[0].kind,'chair');
  assert.throws(()=>encodePlan({kind:'house',house:{...furnished,items:[chair,chair]}}));
  assert.throws(()=>encodePlan({kind:'house',house:{...furnished,items:[{...chair,kind:'missing'}]}}));
  const blocks=BUILTIN_VOXEL_BLUEPRINTS[0].blocks;
  const voxel=decodePlan(encodePlan({kind:'blocks',blocks}));
  assert.ok(planQuote(voxel,s.life,0).cost>0);
  applyIsland(s,'studio');
  assert.equal(planQuote(voxel,s.life,0).cost,0);
  assert.equal(planQuote(plan,s.life,0).cost,0);
  assert.throws(()=>encodePlan({kind:'blocks',blocks:[blocks[0],blocks[0]]}));
  assert.throws(()=>encodePlan({kind:'blocks',blocks:[{...blocks[0],blockId:'missing'}]}));
  assert.throws(()=>decodePlan('SFH1-broken'));
  assert.throws(()=>decodePlan('SFH2-'+code.slice(5)));
  assert.throws(()=>encodePlan({kind:'house',house:{...house,design:{...house.design,floors:999}}}));
})
