import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FishingSession,lifetimeCatches} from '../src/life/fishing';
import {freshLife} from '../src/life/state';
import {rng} from '../src/templates/random';

test('Willow pier: ordinary gear, wait for bite, release at 70% and reel at 35% without skills',()=>{
  for(const hz of [30,60]){
    for(let i=0;i<80;i++){
      const life=freshLife();
      const f=new FishingSession('lake',{hour:9,raining:false,historyDay:false},
        rng('willow-'+i).next,null,{mode:'angling'});
      let hold=false;
      for(let n=0;n<hz*40 && !f.result() && f.phase!=='escaped';n++){
        if(f.phase==='bite' && f.biteElapsed>=.4)hold=f.hook();
        if(f.phase==='reel' && n%Math.ceil(hz*.15)===0){
          if(f.tension>=.70)hold=false;
          if(f.tension<=.35)hold=true;
        }
        f.update(1/hz,hold);
      }
      assert.equal(f.phase,'caught',String(i));
      assert.equal(f.settle(life),true);
      assert.equal(f.settle(life),false);
      assert.equal(life.bag[f.catch.fish],1);
      assert.equal(lifetimeCatches(life),1);
    }
  }
});
