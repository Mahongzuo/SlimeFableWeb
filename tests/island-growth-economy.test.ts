import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,migrateAndSanitizeSave} from '../src/game/save-codec';
import {GATE_SHELLS} from '../src/game/home-rewards';
import {placeFurniture,sellFurniture} from '../src/home/homestead';
import {locals} from '../src/home/neighbors/roster';
import {rememberGathering,gatheringLine} from '../src/harvest/memories';
import {projects,readJourney} from '../src/journey/state';
import {build,discovery,finishEvent} from '../src/journey/projects';
import {noteActivity} from '../src/harvest/calendar';
import {sponsor} from '../src/harvest/market';
import {buySeed} from '../src/life/cultivation';
import {plant,water,harvest} from '../src/life/farming';
import {collectMachine,sellItem,startMachine} from '../src/life/artisan';
import {changeShells,ensureLedger} from '../src/life/shell-wallet';

test('cottage furniture keeps its actual purchase price across moving, loading and removal',()=>{
  for(const creative of [true,false]){
    const s=freshSave(),l=s.life;
    l.home!.creative=creative;
    assert.equal(placeFurniture(l,'chair',5,-4.5,1),creative);
    if(!creative){
      changeShells(l,9,'grant');
      assert.ok(placeFurniture(l,'chair',5,-4.5,1));
    }
    const chair=l.cottage!.furniture.at(-1)!;
    const paid=creative?0:9;
    assert.equal(l.coins,0);
    assert.equal(chair.paidShells,paid);
    assert.ok(placeFurniture(l,'chair',5,-4.5,2,chair.id));
    const loaded=migrateAndSanitizeSave(structuredClone(s)).data.life;
    assert.deepEqual(sellFurniture(loaded,chair.id),{ok:true,refund:paid});
    assert.equal(sellFurniture(loaded,chair.id).ok,false);
    assert.equal(loaded.coins,paid);
    assert.equal(loaded.earnedShells??0,0);
  }
});

test('all 24 neighbours remember a shared activity only after meeting the player',()=>{
  const s=freshSave(),l=s.life;
  assert.equal(locals.length,24);
  for(const p of projects)rememberGathering(l,p);
  for(const a of locals){
    assert.equal(gatheringLine(l,a.id),'');
    l.records['neighbor-'+a.id]=1;
  }
  for(const p of projects)rememberGathering(l,p);
  const loaded=migrateAndSanitizeSave(structuredClone(s)).data.life;
  const lines=locals.map(a=>gatheringLine(loaded,a.id));
  assert.ok(lines.every(Boolean));
  assert.equal(new Set(lines).size,locals.length);
});

// A deterministic balance fixture. The minutes are virtual, with travel and gate results
// represented by notes and wallet events. This is not a measurement of player behaviour.
test('three 30-minute budgets keep construction, gate wins, refunds and operating income separate',()=>{
  const original=Date.now;
  try{
    for(const route of ['life','build','mixed'] as const){
      const s=freshSave(),l=s.life,j=s.journey=readJourney();
      let minutes=0;
      Date.now=()=>Date.UTC(2026,0,5,1)+minutes*60_000;
      changeShells(l,40,'grant');
      const rand=()=>.5;
      function grow(seed:string,duration:number){
        assert.ok(buySeed(l,seed).ok);
        assert.ok(plant(l,'farm-1-0',seed,Date.now()));
        assert.ok(water(l,'farm-1-0',Date.now(),0,rand));
        minutes+=duration;
        const item=harvest(l,'farm-1-0',Date.now(),rand)!;
        assert.ok(item.n>0);
        noteActivity(l,'farm_harvest');
        return item;
      }
      function chair(remove:boolean){
        assert.ok(placeFurniture(l,'chair',5,-4.5,1));
        if(remove)assert.equal(sellFurniture(l,l.cottage!.furniture.at(-1)!.id).refund,9);
      }
      if(route==='life'){
        for(let i=0;i<2;i++){
          grow('seed-wheat',7);
          for(let k=0;k<2;k++){
            assert.ok(startMachine(l,'mill','mill-flour').ok);
            minutes+=4;
            assert.ok(collectMachine(l,'mill').ok);
          }
          assert.ok(sellItem(l,'art-flour',i===0?4:3).ok);
        }
        for(const a of ['kite','drum','fish_catch'] as const)noteActivity(l,a);
        for(const p of projects)assert.ok(build(j,p,discovery(s,j)));
        assert.ok(finishEvent(s,j,'fair',discovery(s,j)));
        assert.ok(sponsor(s,'finish','art-flour'));
        assert.equal(l.records['harvest/finish'],1);
        assert.equal(s.completed.length,0);
      }else if(route==='build'){
        for(let i=0;i<6;i++){chair(i<5);minutes+=5;}
      }else{
        for(let i=0;i<3;i++){
          const {item,n}=grow('seed-radish',3);
          assert.ok(sellItem(l,item,n).ok);
        }
        minutes+=16;
        changeShells(l,GATE_SHELLS,'earn','gate');
        chair(false);minutes+=5;
      }
      const w=ensureLedger(l),gate=w.todayBySource.gate??0;
      assert.equal(minutes,30);
      assert.equal(w.todayGranted,40);
      assert.deepEqual([w.todayEarned-gate,gate,w.todaySpent,w.todayBuilding??0,w.todayRefunded??0,l.coins],
        {life:[112,0,66,0,0,86],build:[0,0,54,54,45,31],mixed:[36,8,15,9,0,69]}[route]);
      assert.equal(l.earnedShells,w.todayEarned);
    }
  }finally{Date.now=original;}
});
