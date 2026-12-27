import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,migrateAndSanitizeSave} from '../src/game/save-codec';
import {build,discovery,finishEvent,gate} from '../src/journey/projects';
import {readJourney} from '../src/journey/state';
import {collectTicket,noteActivity,seasonId,tickets,weekOf} from '../src/harvest/calendar';
import {applyDisplay,craftBait,sharedTaste,sponsor,toggleSponsor,tasteMemory} from '../src/harvest/market';
import {addItem,freshLife} from '../src/life/state';
import {ARTISAN_RECIPES,collectMachine,sellItem,startMachine} from '../src/life/artisan';
import {claimStarter,DAY,settleRest,buyRation} from '../src/life/companion-care';
import {collectAnimalProduct,feedStarCandyToRanch,toggleAnimalFollow} from '../src/life/ranch';
import {starterIds} from '../src/life/companion-catalog';
import {beijingDay} from '../src/life/clock';
import {changeShells,ensureLedger} from '../src/life/shell-wallet';
import {claimDriftBottle,getDailyHistoryBlessing,historyGifts} from '../src/life/daily-history-link';
import {pickFish,selectedBait,type FishSpot} from '../src/life/fishing';
import {ITEMS} from '../src/life/catalog';
import {addHomeXp} from '../src/life/unlocks';
import {ensureDailyRoutine,recordRoutineAction} from '../src/life/daily-routine';
import {pour} from '../src/home/houses/activities';

const base=Date.parse('2026-01-05T00:00:00+08:00');
test('both tea tables share a Beijing day, including the old 08:00 boundary',()=>{
  const l=freshLife();claimStarter(l,starterIds[0],base);
  const a=l.home!.ranch!.animals[0],before=a.affection;
  assert.ok(pour(l,a.id,'',base-1));
  assert.ok(pour(l,a.id,'',base));
  assert.equal(a.affection,before+40);
  assert.equal(l.records['cottage-tea-2026-01-05'],1);
  for(const offset of [8*3600000-1,8*3600000,DAY-1])pour(l,a.id,'',base+offset);
  assert.equal(a.affection,before+40);
});
test('artisan sale and gold reward round once per transaction, with no effects on raw goods or refunds',()=>{
  for(const level of [9,10]){
    const l=freshLife(),r=ARTISAN_RECIPES[0];
    l.home!.level=level;
    addItem(l,r.inputId,r.inputCount);
    const slot=startMachine(l,'mill',r.id,base).slot!;
    slot.goldStar=true;
    const raw=Math.max(6,Math.round(ITEMS[r.outputId].price*.45));
    assert.equal(collectMachine(l,'mill',base+DAY).bonusCoins,level===9?raw:Math.round(raw*1.2));
    assert.equal(collectMachine(l,'mill',base+DAY).ok,false);
    for(const id of ['art-flour','crop-radish','fish-history']){
      addItem(l,id,3);
      const price=ITEMS[id].price*3;
      assert.equal(sellItem(l,id,3).earned,level===10&&id==='art-flour'?Math.round(price*1.2):price);
    }
    const before=l.coins;
    changeShells(l,-6,'spend','build',base);changeShells(l,6,'refund','build',base);
    changeShells(l,5,'earn','gate',base);
    const w=ensureLedger(l,beijingDay(base));
    assert.equal(w.todayBuilding,6);assert.equal(w.todayRefunded,6);
    assert.equal(w.todayBySource.gate,5);assert.equal(w.todayEarned,5);assert.equal(l.coins,before+5);
    assert.equal(ensureLedger(l,beijingDay(base+DAY)).todayRefunded,0);
  }
});
test('history gift matches theme and is not granted twice when selecting another story date',()=>{
  const seen=new Set<string>();
  for(let i=0;i<366;i++){
    const day=beijingDay(Date.UTC(2024,0,1)+i*DAY),key=day.replaceAll('-','').slice(-4);
    const {theme}=getDailyHistoryBlessing(key);
    if(seen.has(theme))continue;
    seen.add(theme);
    const l=freshLife(),gift=historyGifts[theme];
    assert.ok(ITEMS[gift]);assert.ok(claimDriftBottle(l,day,key).ok);assert.ok(l.bag[gift]);
    const snapshot=structuredClone(l.bag);
    assert.equal(claimDriftBottle(l,day,'1015').ok,false);assert.deepEqual(snapshot,l.bag);
  }
  assert.equal(seen.size,4);
});
test('away for 1, 3, 5 and 14 days: supply gates production only. Candy is not a meal.',()=>{
  for(const days of [1,3,5,14]){
    const s=freshSave(),l=s.life;claimStarter(l,starterIds[0],base);
    const now=base+days*DAY,day=beijingDay(now);
    settleRest(l,now);const a=l.home!.ranch!.animals[0];assert.equal(a.following,true);
    addItem(l,'treat-star-candy');
    assert.ok(feedStarCandyToRanch(l,a.id).ok);
    assert.equal(feedStarCandyToRanch(l,a.id).ok,false);
    const paid=collectAnimalProduct(l,a.id,day,now);
    assert.equal(paid.ok,days<4);
    if(days>=4){
      l.coins=3;assert.ok(buyRation(l,a.id,now));assert.ok(collectAnimalProduct(l,a.id,day,now).ok);
    }
    const loaded=migrateAndSanitizeSave(structuredClone(s)).data.life;
    settleRest(loaded,now);assert.ok(loaded.home!.ranch!.animals[0].following);
    assert.equal(collectAnimalProduct(loaded,a.id,day,now).ok,false);
  }
  const l=freshLife();claimStarter(l,starterIds[0],base);const a=l.home!.ranch!.animals[0];
  const b={...structuredClone(a),id:'friend',following:false};l.home!.ranch!.animals.push(b);
  settleRest(l,base+14*DAY);assert.ok(toggleAnimalFollow(l,b.id));
  l.coins=3;buyRation(l,a.id,base+14*DAY);assert.ok(b.following);assert.ok(!a.following);
});
test('island-only activities reach fair rehearsal at three sites and opening at five without daily gates',()=>{
  const s=freshSave(),j=s.journey=readJourney(),l=s.life;
  noteActivity(l,'kite');noteActivity(l,'farm_harvest');noteActivity(l,'drum');noteActivity(l,'fish_catch');
  for(const p of ['market','porch','park'] as const)assert.ok(build(j,p,discovery(s,j)));
  const early=discovery(s,j);assert.equal(gate(j,'fair',early).count,3);
  assert.ok(build(j,'fair',early));assert.equal(finishEvent(s,j,'fair',early),false);
  for(const p of ['music','sky'] as const)assert.ok(build(j,p,discovery(s,j)));
  assert.ok(finishEvent(s,j,'fair',discovery(s,j)));
  assert.ok(j.marks.includes('order/fair'));assert.equal(s.completed.length,0);
  addItem(l,'crop-radish',2);const before=l.home!.xp;
  assert.ok(sharedTaste(s,'kite','crop-radish',base));assert.equal(l.home!.xp,before+15);
  assert.equal(sharedTaste(s,'kite','crop-radish',base+8*3600000),false);
  assert.equal(l.bag['crop-radish'],1);assert.ok(tasteMemory(l,'kite'));
  assert.ok(sharedTaste(s,'tea','crop-radish',base));assert.equal(l.home!.xp,before+23);
  assert.equal(sharedTaste(s,'tea','crop-radish',base+DAY),false);
});
test('optional purchases subtract the chosen material once, and excess XP enables reversible exhibit colours',()=>{
  const s=freshSave(),l=s.life,j=s.journey=readJourney();l.coins=300;
  addItem(l,'art-flour',3);assert.equal(sponsor(s,'trim','art-flour'),false);
  j.levels.market=1;j.levels.fair=1;
  for(const id of ['trim','fair','finish']){
    assert.ok(sponsor(s,id,'art-flour'));assert.equal(sponsor(s,id,'art-flour'),false);
  }
  assert.equal(l.coins,30);assert.equal(l.bag['art-flour'],undefined);assert.equal(l.records['harvest/finish'],1);
  assert.ok(toggleSponsor(s,'trim'));assert.equal(j.choices['show/sponsor/trim'].value,'off');
  addHomeXp(l,1200);assert.equal(applyDisplay(s,'jade'),false);
  addHomeXp(l,100);assert.ok(applyDisplay(s,'jade'));assert.equal(l.home!.level,10);
  assert.equal(readJourney(j).choices['show/harbor-palette'].value,'jade');
});
test('weekly rotation starts Monday, finished tasks carry over, replay and reloading never duplicate claims',()=>{
  const l=freshLife();
  const day=(n:number)=>beijingDay(base+n*DAY);
  assert.equal(weekOf(day(6)),0);assert.equal(weekOf(day(7)),1);assert.equal(seasonId(weekOf(day(29))),0);
  for(const [i,kind] of (['kite','drum','market','sky'] as const).entries()){
    const d=day(i*7);
    noteActivity(l,kind,d);
    const key=tickets(l,d).find(t=>t.i===2)!.key;
    const after=day(i*7+7);
    assert.ok(tickets(l,after).some(v=>v.key===key));
    assert.ok(collectTicket(l,key,after));
    noteActivity(l,kind,d);
    assert.equal(collectTicket(l,key,after),false);
    assert.equal(l.records['harvest/season/'+i],1);
  }
  assert.equal(l.bag['bait-seasons'],8);
});
test('days 1, 7 and 30 refresh tasks across saves and preserve only unclaimed tickets',()=>{
  let s=freshSave();
  const day=(n:number)=>beijingDay(base+(n-1)*DAY);
  const first=tickets(s.life,day(1))[0].key;
  for(const n of [1,7,30]){
    const l=s.life,d=day(n),r=ensureDailyRoutine(l,d);
    assert.equal(r.day,d);
    assert.equal(r.activity,0);
    assert.equal(r.tasks.length,5);
    recordRoutineAction(l,'farm_harvest',1,d);
    assert.ok(tickets(l,d).some(t=>t.key===first));
    assert.ok(r.activity>0);
    if(n===30){
      assert.ok(collectTicket(l,first,d));
      assert.equal(l.bag['bait-seasons'],2);
    }
    s=migrateAndSanitizeSave(structuredClone(s)).data;
    assert.equal(ensureDailyRoutine(s.life,d).activity,r.activity);
  }
  assert.equal(collectTicket(s.life,first,day(30)),false);
  assert.ok(tickets(s.life,day(30)).every(t=>t.key!==first));
  assert.equal(s.life.bag['bait-seasons'],2);
});
test('four-season bait respects habitat, native season advantage and per-cast inventory',()=>{
  const l=freshLife();assert.equal(craftBait(l,'crop-corn'),false);
  addItem(l,'crop-corn');assert.ok(craftBait(l,'crop-corn'));assert.equal(l.bag['bait-seasons'],3);
  assert.equal(selectedBait(l),'bait-seasons');assert.equal(craftBait(l,'crop-corn'),false);
  for(const [i,id] of ['spring-koi','summer-marlin','autumn-sturgeon','winter-icefish'].entries()){
    function hits(spot:FishSpot,season:number,bait:string|null){
      let count=0;
      for(let n=0;n<1600;n++){
        const got=pickFish(spot,{season,raining:false,hour:10,historyDay:false},bait,()=>n/1600).fish;
        if(got==='fish-'+id)count++;
      }
      return count;
    }
    const spot=i===1?'harbor':'lake',other=(i+1)%4;
    assert.equal(hits(spot,other,null),0);
    const rare=hits(spot,other,'bait-seasons');
    assert.ok(rare>0);assert.ok(hits(spot,i,'bait-seasons')>rare);
    assert.equal(hits(i===1?'lake':'harbor',i,'bait-seasons'),0);
  }
});
