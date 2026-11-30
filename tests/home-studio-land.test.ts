import test from 'node:test';
import assert from 'node:assert/strict';
import {connectedSelection,landQuote,lockedLayoutItems,toggleParcel} from '../src/home/studio/land';
import {studioLayoutCost} from '../src/home/studio/layouts';
import {bindSportSite,computeDynamicFrontier} from '../src/world/expansion';
import {freshLife,ensureHome} from '../src/life/state';
import {BuildHistory} from '../src/home/build-history';
import {isBuildItemUnlocked} from '../src/life/unlocks';
import {voxelUnitPrice} from '../src/home/voxel-catalog';

test('select connected actual frontier and release disconnected descendants',()=>{
  const owned=ensureHome(freshLife()).expansions;
  bindSportSite(owned,1);
  const first='tile_-3_0',second='tile_-4_0';
  assert.deepEqual(toggleParcel(owned,[],second),[]);
  assert.deepEqual(toggleParcel(owned,[first],second),[first,second]);
  assert.deepEqual(toggleParcel(owned,[first,second],first),[]);
  assert.deepEqual(connectedSelection(owned,['tile_1_0','tile_1_-1']),[]);
  assert.ok(computeDynamicFrontier(owned,[0,0],Infinity,[first]).some(t=>t.id===second));
  assert.equal(owned.length,0);
  assert.equal(landQuote(owned,[first,second],'',false,false),20);
  assert.equal(landQuote(owned,[first,second],'court',true,false),studioLayoutCost('court'));
  assert.equal(landQuote(owned,[first,second],'court',false,true),0);
  const life=freshLife();
  assert.ok(lockedLayoutItems(life,'beacon').length);
  life.home!.creative=true;
  assert.deepEqual(lockedLayoutItems(life,'beacon'),[]);
});

test('build undo keeps edits and studio charges together, leaving the creative toggle independent',()=>{
  const life=freshLife(),h=ensureHome(life),hist=new BuildHistory();life.coins=60;
  h.sandboxFreeExpand=true;
  assert.equal(isBuildItemUnlocked(life,'build-red-pagoda'),false);
  const before=hist.begin(life);
  h.expansions.push({id:'tile_-3_0',gx:-3,gz:0,theme:'farmland',blank:true,unlockedAt:1});
  h.strokes!.push({id:'line',type:'fence',p:[[-120,55],[-119,56]],w:.8});
  life.coins-=20;
  hist.commit(life,before);
  ensureHome(life).creative=true;
  assert.equal(hist.restore(life,false),true);
  assert.equal(life.coins,60);assert.equal(life.home!.strokes?.length,0);
  assert.equal(life.home!.creative,true);assert.equal(life.home!.sandboxFreeExpand,true);
  assert.equal(isBuildItemUnlocked(life,'build-red-pagoda'),true);
  assert.equal(voxelUnitPrice(life,'vx-plank'),0);
  assert.equal(hist.restore(life,true),true);
  assert.equal(life.coins,40);assert.equal(life.home!.strokes?.[0].type,'fence');
});
