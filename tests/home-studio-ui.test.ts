import assert from 'node:assert/strict';
import test from 'node:test';
import {studioItemId,studioObjects} from '../src/home/studio/model-catalog';
import {freshLife} from '../src/life/state';
import {bindSportSite} from '../src/world/expansion';
import {brushPanel, expansionPanel, inspector, libraryItems} from '../src/ui/build-studio';

test('地图以空选择打开，显示真实位置、运动场和连续两块的面积及阶梯价格',()=>{
  const life=freshLife();
  bindSportSite(life.home!.expansions,1);
  const empty=expansionPanel(life,{pending:[],player:[1,13]});
  assert.match(empty,/class="studio-map-player"/);
  assert.match(empty,/运动场/);
  assert.match(empty,/已选 0 块/);
  assert.match(empty,/data-act="confirm-expand" disabled/);
  assert.doesNotMatch(empty,/data-slot="tile_1_0"/);
  const first='tile_-2_2',second='tile_-2_3';
  const next=expansionPanel(life,{pending:[first]});
  assert.match(next,new RegExp('data-slot="'+second+'" class="studio-cell open"'));
  const two=expansionPanel(life,{pending:[first,second]});
  assert.match(two,/已选 2 块/);assert.match(two,/3,200 m² · 20 贝壳/);
  assert.match(two,/还差 20 贝壳/);
  life.coins=5000;
  const locked=expansionPanel(life,{pending:[first,second],layout:'court'});
  assert.match(locked,/data-preview-layout="court"/);
  assert.match(locked,/data-act="confirm-expand" disabled>家园 Lv\.[2-9] 解锁整景/);
  const creative=expansionPanel(life,{pending:[first,second],creative:true,layout:'court'});
  assert.match(creative,/data-preview-layout="court"/);
  assert.match(creative,/3,200 m² · 0 贝壳/);
});

test('全库搜索跨分类，选中实例的面板按模型能力显示参数',()=>{
  for(const original of studioObjects){
    assert.ok(libraryItems(original.name,'all').some(item=>item.id===studioItemId(original.id)),original.name);
  }
  assert.ok(libraryItems('雪松木屋','animal').some(i=>i.id==='cedar'));
  assert.ok(libraryItems('','animal').every(i=>i.category==='animal'));
  const p={id:'prop',itemId:'cedar',x:0,y:1,z:80,yaw:0,scale:1,width:7,depth:4.2};
  const cedar=inspector({selection:p});
  for(const field of ['width','depth','ridgeRise','wood','deck','chimney','yaw'])assert.match(cedar,new RegExp('data-studio-field="'+field+'"'));
  const plant=inspector({selection:{...p,itemId:'nature-willow'}});
  assert.doesNotMatch(plant,/data-studio-field="(?:width|ridgeRise|wood)"/);
  assert.match(plant,/data-studio-field="scale"/);
});

test('水系、塑形和画路显示相应笔刷参数',()=>{
  const river=brushPanel({brush:'brook'},'water');
  assert.match(river,/data-studio-field="level"/);assert.match(river,/data-studio-field="bed"/);
  const sculpt=brushPanel({brush:'raise-land'},'terrain');
  assert.match(sculpt,/data-studio-field="strength"/);assert.doesNotMatch(sculpt,/data-studio-field="bed"/);
  assert.match(brushPanel({brush:'fence'},'decor'),/data-value="road-erase"/);
});
