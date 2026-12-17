import test from 'node:test';
import assert from 'node:assert/strict';
import {FormCombat,DUEL_RADIUS,type FormChoice,type FormCommand,type FormEvent,type FormId} from '../src/home/forms/combat';
import {Combat} from '../src/slime/combat';
import {SceneryContact} from '../src/slime/scenery-contact';
import {createWorld} from '../src/slime/world';
import type {SlimeCharacter} from '../src/slime/character';
import type {Vec} from '../src/slime/types';

function setup(position:Vec=[0,0,3],bonus?:(id:FormId)=>number){
  const events:({form:FormChoice;side:string}&FormEvent)[]=[],results:{won:boolean;seconds:number}[]=[];
  let frozen=false;
  const world=createWorld({boxes:[],surfaces:[{min:[-100,-100],max:[100,100],height:0}]});
  const actor={element:1,allowElement:undefined as undefined|((id:number)=>boolean),
    setElement(id:number){if(this.allowElement&&!this.allowElement(id))return false;this.element=id;return true;},
    position:[...position] as Vec,velocity:[0,0,0] as Vec,forward:[0,0,-1] as Vec,world,combat:new Combat([]),isDashing:false,
    elapsed:0,grounded:true,magicFrozen:()=>frozen,spawnFloatingText(){},setMood(){},toast(){}};
  const game=new FormCombat(actor as unknown as SlimeCharacter,{
    bonus,event(side,form,e){events.push({...e,side,form});},finish(won,seconds){results.push({won,seconds});},
  });
  function tick(seconds:number){
    const n=Math.ceil(seconds*60);for(let i=0;i<n;i++){actor.elapsed+=seconds/n;game.update(seconds/n);}
  }
  return {game,actor,world,events,results,tick,freeze:()=>{frozen=true;}};
}
const ids:FormId[]=['phoebe','guardian','florolo'];
test('普通和高难度追击绕过横在开场位置的长椅',()=>{
  for(const tier of ['normal','nightmare'] as const){
    const {game,tick,world}=setup([0,0,10]);
    world.boxes.push({name:'bench',min:[-1.1,0,.5],max:[1.1,1.4,1]});world.refreshBoxes();
    game.start('phoebe',[0,0,0],[0,0,0],tier);
    if(game.repertoire)game.repertoire.wait=5;
    let side=0;
    for(let i=0;i<110;i++){
      tick(1/60);
      const [x,,z]=game.foe!.position;
      if(z>.5&&z<1){assert.ok(Math.abs(x)>=1.369);side=Math.sign(x);}
      assert.ok(Math.hypot(x,z)<=DUEL_RADIUS-.35);
      if(z>1.5)break;
    }
    assert.ok(side&&game.foe!.position[2]>1.5,tier);
  }
});
test('三人普攻和技能只在命中拍反馈，打墙不算敌人命中或花音',()=>{
  for(const id of ids)for(const cmd of ['light','skill','technique','ultimate'] as const){
    const {actor,game,world,tick,events}=setup(),hits:Vec[]=[];
    world.boxes.push({name:'wall',min:[-6,0,1],max:[6,3,1.5]});world.refreshBoxes();
    Object.assign(actor,{scenery:new SceneryContact(world,p=>hits.push(p))});
    tick(.02);game.setForm(id);tick(.02);assert.ok(game.command(cmd),id+cmd);
    assert.equal(hits.length,0);tick(cmd==='ultimate'?9:2.5);
    assert.ok(hits.some(p=>Math.abs(p[2]-1.5)<.35),id+cmd+JSON.stringify(hits));
    assert.equal(game.notes,0);assert.ok(!events.some(e=>e.type==='hit'));
  }
});
test('妮儿贴墙释放飞晶只触发一次，朝空地释放不触发',()=>{
  for(const blocked of [true,false]){
    const {actor,game,world,tick}=setup(),hits:Vec[]=[];
    if(blocked)world.boxes.push({name:'pillar',min:[-.25,0,2.3],max:[.25,2,2.65]});
    world.refreshBoxes();
    Object.assign(actor,{scenery:new SceneryContact(world,p=>hits.push(p))});
    tick(.02);game.setForm('guardian');game.command('light');tick(3);
    assert.equal(hits.length,blocked?1:0);
  }
});
test('岛上本体首战在原有命中管线上结算，三人都能作为第一位解锁',()=>{
  for(const id of ids){
    const {game,actor,tick,results}=setup();
    game.start(id,[0,0,0]);const proxy=actor.combat.targets.at(-1)!;
    assert.ok(proxy);assert.equal(game.form,'slime');
    for(let i=0;i<60&&game.active;i++){
      actor.combat.applyHitToTarget(proxy,20,i%6,actor.elapsed,()=>{});tick(.15);
    }
    assert.equal(results.length,1,id);assert.ok(results[0].won,id);
    assert.equal(actor.combat.targets.length,0);assert.equal(actor.combat.nextHitMultiplier,undefined);
  }
});
test('九种人形对阵使用相同的冷却、命中和实际目标',()=>{
  for(const form of ids)for(const foe of ids){
    const {game,tick,freeze,events}=setup();freeze();game.setForm(form);game.start(foe,[0,0,0]);
    assert.ok(game.command('technique'));assert.ok(!game.canSwitch);
    tick(1.55);assert.ok(game.foeHp<game.foeMaxHp,form+' vs '+foe);assert.ok(events.some(e=>e.side==='player'&&(e.type==='hit'||e.type==='block')));
    assert.ok(game.setForm('slime'));assert.ok(game.setForm(form));assert.ok(!game.command('technique'));
  }
});
test('每个花谱拍子最多结算一次，和弦命中消耗花音，换形保留当前血量与花音',()=>{
  const {game,tick,freeze,events}=setup();freeze();game.setForm('florolo');game.start('phoebe',[0,0,0]);
  game.command('skill');tick(1.3);
  assert.equal(game.notes,3);assert.equal(events.filter(e=>e.type==='scoreBeat').length,3);
  assert.equal(game.foeHp,1000-3*52);
  const hp=game.hp;game.setForm('guardian');game.setForm('florolo');assert.equal(game.hp,hp);assert.equal(game.notes,3);
  game.command('heavy');tick(.9);assert.equal(game.notes,0);assert.equal(game.foeHp,1000-3*52-82-3*33);
});
test('湫比四段拖斩、折光双斩与8.1秒钟裂的四刀和碎钟各触发一次',()=>{
  const {game,tick,events,freeze}=setup([63,0,40]);freeze();game.setForm('phoebe');game.start('florolo',[60,0,40]);
  game.command('skill');tick(1);assert.equal(events.filter(e=>e.type==='cut').length,4);
  assert.equal(game.foeHp,810);
  game.command('technique');tick(1);assert.equal(events.filter(e=>e.type==='returnCut').length,2);
  game.command('ultimate');tick(6);assert.ok(!game.canSwitch);assert.ok(game.playerPose.shotTime!>9);
  tick(2.2);assert.ok(game.canSwitch);assert.ok(game.cooldowns.ultimate>0);
  assert.equal(events.filter(e=>e.type==='ultimateCue'&&e.sound==='cut').length,4);
  assert.equal(events.filter(e=>e.type==='ultimateCue'&&e.sound==='break').length,1);
});
test('妮儿三枚落钟依次落下，最后一枚的特效收尾才可切换',()=>{
  const {game,tick,events,freeze}=setup();game.setForm('guardian');game.start('phoebe',[0,0,0]);freeze();
  game.command('ultimate');tick(1.8);
  assert.equal(game.setForm('florolo'),false);tick(1);
  const hits=events.filter(e=>e.type==='bellLand');assert.equal(hits.length,3);
  assert.deepEqual(hits.map(e=>e.form),['guardian','guardian','guardian']);
  assert.equal(game.setForm('florolo'),false);tick(.75);assert.ok(game.setForm('florolo'));
});
test('所有动作都能在野外木靶上演练，测试目标死后沿用港口的复活时间',()=>{
  for(const form of ids)for(const cmd of ['light','heavy','skill','technique','ultimate','dodge'] as FormCommand[]){
    const {game,actor,tick,events}=setup();actor.combat=new Combat([[0,0,0]]);
    game.setForm(form);assert.ok(game.command(cmd),form+cmd);tick(cmd==='ultimate'?8.2:2.2);
    assert.ok(events.length>0);
    if(cmd==='dodge')continue;
    assert.ok(actor.combat.targets[0].health<120,form+cmd);assert.ok(!game.active);
  }
});
test('墙体阻挡近战、根位移和飞弹。持续离场只结算一次',()=>{
  const {game,actor,world,results,tick}=setup();
  world.boxes.push({name:'wall',min:[-3,0,1.6],max:[3,3,1.8]});world.refreshBoxes();
  actor.combat.blocked=(p,q)=>!!world.cast([p[0],p[1]+.8,p[2]],[q[0],q[1]+.8,q[2]],.02);
  game.setForm('phoebe');game.start('guardian',[0,0,0]);game.command('skill');tick(1);
  assert.ok(actor.position[2]>1.78);assert.equal(game.foeHp,1000);
  actor.position=[0,0,DUEL_RADIUS+3];tick(2);assert.ok(game.active);tick(.65);
  assert.ok(!game.active);tick(1);assert.equal(results.length,1);assert.ok(!results[0].won);
});
test('本体击中正面钟盾后由守钟者播放防守和破盾，离开后恢复旧求伤系数',()=>{
  const {game,actor,tick,events,freeze}=setup();freeze();
  const old=()=>1.25;actor.combat.nextHitMultiplier=old;
  game.start('guardian',[0,0,0]);const target=actor.combat.targets[0];
  for(let i=0;i<5;i++){actor.combat.applyHitToTarget(target,20,i,actor.elapsed,()=>{});tick(.05);}
  for(const kind of ['block','break'])assert.ok(events.some(e=>e.side==='foe'&&e.form==='guardian'&&e.type===kind),kind);
  assert.ok(game.foeGuard<100);game.stop();assert.equal(actor.combat.nextHitMultiplier,old);
});
test('同帧两击分别裁定钟盾，提示金额等于实际失血，侧后命中才附着元素',()=>{
  const {game,actor,events}=setup([0,0,2]);
  game.start('guardian',[0,0,0]);
  const foe=actor.combat.targets[0],feedback:string[]=[];
  const strike=(from:Vec)=>actor.combat.applyHitToTarget(foe,20,0,0,(_,amount,_el,reaction,contact)=>{
    feedback.push(contact.kind+' '+amount);
    assert.equal(reaction,null);
    assert.equal(foe.health,game.foeHp);
  },from);
  strike([0,0,2]);strike([0,0,2]);
  assert.deepEqual(feedback,['block 9','block 9']);
  assert.equal(game.foeHp,982);assert.equal(foe.aura,null);
  assert.equal(events.filter(e=>e.type==='block').length,2);
  strike([0,0,-2]);assert.equal(foe.aura,0);assert.equal(feedback.at(-1),'hit 60');
  while(game.foeGuard>0)strike([0,0,2]);
  assert.equal(feedback.at(-1),'break 60');assert.equal(events.filter(e=>e.type==='break').length,1);
});
test('闪避帧只反馈闪避，范围命中数、挂元素与伤害提示均为零',()=>{
  const {game,actor,tick,events}=setup([0,0,1.4]);
  game.start('guardian',[0,0,0]);
  for(let i=0;i<180;i++){
    actor.position=[...game.foe!.position];actor.position[2]+=1.4;tick(1/60);
    if(game.foe!.pose.name==='dodge'&&game.foe!.pose.t>=.018)break;
  }
  assert.equal(game.foe!.pose.name,'dodge');
  const proxy=actor.combat.targets[0];
  const hits=actor.combat.hitTargetsInRadius(proxy.position,1,2,30,actor.elapsed,()=>assert.fail('闪避时发送了伤害提示'));
  assert.equal(hits,0);assert.equal(proxy.hits,0);assert.equal(proxy.aura,null);assert.equal(game.foeHp,1000);
  assert.equal(events.filter(e=>e.type==='perfect').length,1);
});
test('躲开第二拍后糯糯不会回血；站在原处时第二拍只治疗一次',()=>{
  for(const evade of [false,true]){
    const {game,actor,tick,events,freeze}=setup();
    // Use the real challenger AI to chip the current form before its heal.
    game.setForm('florolo');game.start('guardian',[0,0,0]);tick(5);
    assert.ok(game.hp<game.maxHp);
    freeze();tick(.3);
    assert.ok(game.command('technique'));
    tick(.55);
    if(evade)actor.combat.targets.at(-1)!.position=[9,0,7];
    tick(.8);
    const healed=events.filter(e=>e.type==='flowerReturn');
    if(evade)assert.equal(healed.length,0);
    else {assert.equal(healed.length,1);assert.equal(healed[0].healed,72);}
  }
});
test('已释放的守钟者危害对象在换形后保持引用且最终清空',()=>{
  const {game,tick,freeze}=setup();freeze();game.setForm('guardian');game.start('phoebe',[0,0,0]);
  game.command('skill');tick(1.09);
  const hazards=game.hazardsFor('guardian');assert.ok(hazards.length>0);
  const last=hazards.at(-1);assert.ok(game.setForm('slime'));tick(.08);
  assert.equal(hazards.at(-1),last);tick(.8);assert.equal(game.hazardsFor('guardian').length,0);
});

const scenes={phoebe:8.10,guardian:3.54,florolo:3.90};
test('三种玩家终式从起手时停到余韵结束，击杀照常计时且只结算一次',()=>{
  for(const form of ids){
    const {game,actor,events,results,tick}=setup();
    game.setForm(form);game.start('florolo',[0,0,0]);
    const proxy=actor.combat.targets[0];
    actor.combat.applyHitToTarget(proxy,(proxy.health-5)/3,5,actor.elapsed,()=>{},undefined,'clone');
    tick(.01);assert.equal(game.foeHp,5);
    assert.ok(game.command('ultimate'));
    const clock=()=>game.playerUltimate;
    assert.deepEqual(clock(),{form,elapsed:0,duration:scenes[form]});
    const foe=structuredClone(game.foe);
    tick(scenes[form]-.02);
    assert.equal(game.foeHp,0,form);
    assert.deepEqual(game.foe,foe);
    assert.equal(game.command('dodge'),false);assert.equal(game.setForm('slime',true),false);
    assert.equal(results.length,0);assert.ok(clock()!.elapsed>=scenes[form]-.021);
    assert.equal(events.filter(e=>e.side==='foe'&&e.type==='move').length,0);
    tick(.03);assert.equal(clock(),null);
    assert.equal(results.length,1);assert.ok(results[0].won);assert.ok(results[0].seconds>=scenes[form]);
    tick(.1);assert.equal(results.length,1);
  }
});
test('在途敌方钟弹、移动和代理在玩家演出中冻结，在收尾后从原进度继续',()=>{
  const {game,actor,tick,events}=setup([0,0,5]);
  game.setForm('florolo');game.start('guardian',[0,0,0]);
  for(let i=0;i<180&&!game.hazardsFor('guardian','foe').length;i++)tick(1/60);
  const bolt=game.hazardsFor('guardian','foe')[0];assert.equal(bolt.kind,'bolt');
  const old=structuredClone(bolt),proxy=actor.combat.targets[0],hp=game.hp;
  proxy.aura=1;proxy.auraUntil=actor.elapsed+.5;
  assert.ok(game.command('ultimate'));const foe=structuredClone(game.foe);
  const before=events.filter(e=>e.side==='foe'&&e.type==='bellHit').length;
  actor.combat.applyHitToTarget(proxy,999,2,actor.elapsed,()=>{});
  proxy.position[0]+=2;tick(.25);
  assert.equal(proxy.hits,0);assert.equal(proxy.aura,1);assert.equal(game.foeHp,1000);
  tick(3.65);
  assert.deepEqual(game.foe!.position,foe!.position);assert.deepEqual(proxy.position,foe!.position);
  assert.deepEqual(bolt,old);assert.equal(game.hp,hp);assert.equal(game.playerUltimate,null);
  assert.ok(Math.abs(proxy.auraUntil-actor.elapsed-.5)<.001);
  assert.equal(events.filter(e=>e.side==='foe'&&e.type==='bellHit').length,before);
  tick(1/60);assert.ok(bolt.t>old.t&&bolt.t<old.t+.018);
  assert.ok(game.cooldowns.ultimate<9);
});
test('敌方已经进入闪避帧，玩家终式固定其身位、取消该段免伤并在下帧恢复移动',()=>{
  const {game,actor,tick,events}=setup([1,0,0]);
  game.setForm('guardian');game.start('guardian',[0,0,0]);
  const proxy=actor.combat.targets[0];
  for(let i=0;i<150&&game.foe!.pose.name!=='dodge';i++){
    proxy.position=[actor.position[0]-.5,0,actor.position[2]];tick(1/60);
  }
  tick(.05);const foe=structuredClone(game.foe)!;
  assert.equal(foe.pose.name,'dodge');assert.ok(foe.pose.t>=.018&&foe.pose.t<=.245);
  actor.position=[...foe.position];assert.ok(game.command('ultimate'));
  tick(3.5);assert.deepEqual(game.foe,foe);assert.ok(game.foeHp<game.foeMaxHp);
  assert.ok(!events.some(e=>e.type==='perfect'));tick(.04);
  assert.equal(game.foe!.pose.t,foe.pose.t);tick(.016);assert.ok(game.foe!.pose.t>foe.pose.t);
});
test('敌方独自施放大招时玩家可移动、出招且不会获得玩家时停',()=>{
  const {game,actor,tick}=setup([0,0,5.5]);game.setForm('florolo');game.start('guardian',[0,0,0]);
  for(let i=0;i<900&&game.foe?.pose.name!=='ultimate';i++){
    const p=game.foe!.position;actor.position=[p[0],0,p[2]+5.5];tick(1/60);
  }
  assert.equal(game.foe?.pose.name,'ultimate');assert.equal(game.playerUltimate,null);
  assert.ok(game.command('dodge'));const from=[...actor.position];tick(.12);
  assert.notDeepEqual(actor.position,from);assert.ok(game.foe!.pose.t>0);
  tick(.2);const paused=game.foe!.pose.t;assert.ok(game.command('ultimate'));tick(3.90);
  assert.equal(game.foe!.pose.name,'ultimate');assert.equal(game.foe!.pose.t,paused);
  tick(.05);assert.ok(game.foe!.pose.t>paused);
});
test('钟裂终式击碎妮儿的盾会打断起步闪避，解冻后站稳到破盾结束',()=>{
  const {game,actor,tick}=setup([0,0,1.2]);
  game.setForm('phoebe');game.start('guardian',[0,0,0]);
  for(let i=0;i<150&&game.foe!.pose.name!=='dodge';i++){
    const p=game.foe!.position;actor.position=[p[0],p[1],p[2]+1.2];tick(1/60);
  }
  assert.equal(game.foe!.pose.name,'dodge');
  const anchor=[...game.foe!.position];
  assert.ok(game.command('ultimate'));
  tick(8.05);
  assert.equal(game.foe!.pose.name,'dodge'); // The shield break takes effect visually on release.
  tick(.05);
  assert.ok(game.foe!.pose.broken>2);
  tick(.25);assert.deepEqual(game.foe!.position,anchor);
  // Simulate walking into the stationary defender from the landing side.
  actor.position=[anchor[0]+.15,anchor[1],anchor[2]];tick(.25);
  assert.deepEqual(game.foe!.position,anchor);
  assert.ok(Math.hypot(actor.position[0]-anchor[0],actor.position[2]-anchor[2])>=.75);
  tick(2.2);assert.equal(game.foe!.pose.broken,0);
  assert.notDeepEqual(game.foe!.position,anchor);
});
test('重赛在对手所在处开打，边界沿用最初的空地',()=>{
  const {game,tick,results}=setup([0,0,12]);game.start('guardian',[0,0,12],[0,0,0]);
  assert.deepEqual(game.foe!.position,[0,0,12]);tick(2.55);assert.equal(results.length,1);assert.equal(results[0].won,false);
});

test('六系独立扣血，幻形沿用当前系，阵亡接力直到全灭，重试回满',()=>{
  const {game,actor,tick,results}=setup();
  game.start('guardian',[0,0,0],[0,0,0],'nightmare');
  tick(2);const wind=game.hp;assert.ok(wind<950);
  assert.ok(actor.setElement(2));assert.equal(game.hp,800);
  game.setForm('florolo',true);assert.equal(game.hp,800);
  actor.setElement(1);assert.equal(game.hp,wind);
  game.setForm('slime',true);
  const order=[actor.element];
  for(let i=0;i<1200&&game.active;i++){
    const old=actor.element;tick(.25);
    if(old!==actor.element){
      assert.equal(game.healthByElement[old],0);assert.equal(actor.setElement(old),false);
      assert.equal(game.hp,game.maxHp);order.push(actor.element);
    }
  }
  assert.deepEqual(order,[1,2,0,3,5,4]);assert.equal(results.length,1);assert.equal(results[0].won,false);
  assert.equal(actor.allowElement,undefined);assert.ok(actor.setElement(1));
  game.start('guardian',[0,0,0]);assert.deepEqual(game.healthByElement,[1150,950,800,900,700,1500]);
});
test('四档逐级加血，三人各自轮完三招与七招，困难穿插原招',()=>{
  for(const id of ids){
    const all=new Set<string>();let hp=0;
    for(const tier of ['normal','medium','hard','nightmare'] as const){
      const {game,events,tick,actor}=setup();
      game.start(id,[0,0,0],[0,0,0],tier);
      assert.ok(game.foeMaxHp>hp);hp=game.foeMaxHp;
      assert.equal(actor.combat.targets[0].maxHealth,hp);
      if(tier==='normal')continue;
      tick(40);
      const moves=events.filter(e=>e.type==='enemyCharge').map(e=>e.move.name);
      const n=tier==='nightmare'?7:3;
      assert.equal(new Set(moves.slice(0,n)).size,n,id+tier);
      assert.equal(new Set(moves).size,n);
      for(const m of moves)all.add(m);
      assert.ok(events.some(e=>e.type==='enemyRelease'));
      if(tier==='hard')assert.ok(events.some(e=>['move','bellCharge'].includes(e.type)));
    }
    assert.equal(all.size,10);
  }
});
test('人形终式冻结新增技能、弹道和预警，结束后继续同一拍',()=>{
  const {game,tick}=setup([0,0,5]);
  game.setForm('guardian');game.start('florolo',[0,0,0],[0,0,0],'nightmare');
  tick(1.34);const r=game.repertoire!,t=r.time,ages=r.hazards.map(h=>h.age);
  assert.ok(ages.some(a=>a>0)&&ages.some(a=>a<0));
  assert.ok(game.command('ultimate'));tick(3.54);
  assert.equal(r.time,t);assert.deepEqual(r.hazards.map(h=>h.age),ages);
  tick(.1);assert.ok(r.time>t);
});

test('新招破盾取消后续冰锥，已飞出的第一枚仍能命中',()=>{
  const {game,tick,actor}=setup([0,0,5]);
  game.start('guardian',[0,0,0],[0,0,0],'medium');
  tick(1.36);
  const r=game.repertoire!;
  assert.equal(r.cast?.move.motif,'needle');
  assert.equal(r.hazards.filter(h=>h.age>=0).length,1);
  const proxy=actor.combat.targets[0];
  actor.combat.applyHitToTarget(proxy,130,0,actor.elapsed,()=>{});
  assert.ok(game.foe!.pose.broken>0);
  assert.equal(r.cast,null);assert.equal(r.hazards.length,1);
  tick(.8);assert.equal(game.hp,904);
});
test('噩梦接力保留敌方残血，本体可继续击败对手，只结算一次',()=>{
  const {game,actor,tick,results}=setup();
  game.start('phoebe',[0,0,0],[0,0,0],'nightmare');
  const proxy=actor.combat.targets[0];
  actor.combat.applyHitToTarget(proxy,50,0,actor.elapsed,()=>{});
  const remaining=game.foeHp;assert.ok(remaining<game.foeMaxHp);
  for(let i=0;actor.element===1&&i<300;i++)tick(.2);
  assert.equal(actor.element,2);assert.equal(game.foeHp,remaining);
  actor.combat.applyHitToTarget(proxy,2000,2,actor.elapsed,()=>{});tick(2);
  assert.equal(results.length,1);assert.equal(results[0].won,true);assert.equal(game.repertoire,undefined);
});

test('六系独立上限合计 6000，普攻和三个技能逐击按出招属性结算',()=>{
  const {game,actor}=setup();game.start('phoebe',[0,0,0],[0,0,0],'nightmare');
  const target=actor.combat.targets[0],caps=[1150,950,800,900,700,1500];
  assert.equal(game.healthByElement.reduce((sum,n)=>sum+n,0),6000);
  const expected=[[60,66,72,54],[90,93,63,57],[51,93,66,105],[69,90,108,63],[45,60,96,111],[63,69,48,54]];
  for(let el=0;el<6;el++){
    actor.setElement(el);assert.equal(game.maxHp,caps[el]);assert.equal(game.hp,caps[el]);
    actor.setElement((el+1)%6); // A projectile can land after the player has switched.
    target.aura=null;
    const amounts:number[]=[];
    for(const kind of ['primary','E','R','Q'] as const){
      actor.combat.hitTargetsInRadius(target.position,1,el,20,0,(_,damage)=>amounts.push(damage),false,kind);
    }
    assert.deepEqual(amounts,expected[el]);
  }
});
test('蒸发只放大火招的基础部分一次，分身和场外木靶不套用六系倍率',()=>{
  const {game,actor}=setup();actor.combat=new Combat([[0,0,1]]);
  game.start('phoebe',[0,0,0]);
  const [dummy,foe]=actor.combat.targets;
  const hit=(target:typeof foe,kind:'Q'|'clone')=>{
    const before=target.health;actor.combat.applyHitToTarget(target,20,2,0,()=>{},undefined,kind);
    return before-target.health;
  };
  foe.aura=0;foe.auraUntil=5;
  assert.equal(hit(foe,'Q'),Math.round((20*1.75*1.5+22)*3));
  assert.equal(hit(foe,'clone'),60);assert.equal(hit(dummy,'Q'),20);
});

import {arts} from '../src/home/forms/loadout';

test('30 招可逐拍命中，非终式也可由本体借招，幻影不会移动本体',()=>{
  for(const art of arts.filter(a=>a.move)){
    for(const borrow of art.ultimate?[false]:[false,true]){
      const {game,actor,tick,freeze,events}=setup([0,0,2.1]);freeze();
      if(!borrow)game.setForm(art.owner);
      game.start('phoebe',[0,0,0]);
      const before=[...actor.position];
      assert.ok(game.castArt(art),art.name);
      assert.equal(game.frozen,art.ultimate);
      assert.ok(!game.castArt(art));
      tick(4.4);
      assert.ok(game.foeHp<1000,art.name+' borrow='+borrow);
      assert.ok(events.some(e=>e.type==='enemyRelease'&&!!e.assist===borrow),art.name);
      if(borrow)assert.deepEqual(actor.position,before);
      assert.ok(!game.frozen);
    }
  }
});
test('原招可由幻影施放，共享角色冷却，结束挑战清理幻影',()=>{
  for(const a of arts.filter(a=>a.native&&!a.ultimate)){
    const {game,tick,freeze}=setup([0,0,2]);freeze();game.start('phoebe',[0,0,0]);
    assert.ok(game.castArt(a));tick(1.7);
    assert.ok(game.foeHp<1000,a.name);
    game.setForm(a.owner);
    if(a.cd>1.7)assert.ok(!game.castArt(a));
    game.stop();assert.equal(game.assistant(a.owner),undefined);
  }
});

test('新终式冻结对手到收招，借招与本人共用冷却，退出后清除未发拍子',()=>{
  const {game,tick,actor}=setup([0,0,2.5]);
  const cage=arts.find(a=>a.id==='guardian.cage')!,final=arts.find(a=>a.id==='guardian.crown')!;
  game.start('phoebe',[0,0,0]);
  assert.equal(game.castArt(final),false);
  assert.ok(game.castArt(cage));assert.ok(game.setForm('guardian'));
  assert.equal(game.castArt(cage),false);
  assert.ok(game.castArt(final));
  const at=[...game.foe!.position],hp=game.hp;
  tick(2);assert.deepEqual(game.foe!.position,at);assert.equal(game.hp,hp);
  assert.equal(game.setForm('slime'),false);assert.equal(game.command('dodge'),false);
  tick(2.5);assert.ok(!game.frozen);assert.ok(game.remaining(final)>10);
  game.stop();assert.equal(game.spellsFor('guardian'),undefined);
  assert.equal(game.assistant('guardian'),undefined);assert.equal(actor.dodgeMotion,null);
});
test('远处飞刃离手后切形，仍保留原轨迹并命中',()=>{
  const {game,tick,freeze}=setup([0,0,10]);freeze();
  game.start('phoebe',[0,0,0]);game.setForm('phoebe');
  assert.ok(game.castArt(arts.find(a=>a.id==='phoebe.mirror')!));
  tick(1.52);assert.ok(game.setForm('florolo'));
  assert.ok(game.spellsFor('phoebe')?.hazards.length);
  assert.ok(game.castArt(arts.find(a=>a.id==='florolo.thorn')!));
  tick(.6);assert.ok(game.foeHp<1000);
});

test('三人点按四段后回到第一段，停顿、换形和独立重击不会误接末段',()=>{
  for(const id of ids){
    const {game,tick}=setup();game.setForm(id);
    const expected=['slash1','slash2','slash3',id==='florolo'?'heavy':'slash4','slash1'];
    for(const name of expected){
      assert.ok(game.command('light'),id+name);
      assert.equal(game.playerPose.name,name);
      tick(game.playerPose.duration+.04);
    }
    tick(.6);game.command('light');assert.equal(game.playerPose.name,'slash1');
    tick(.55);assert.ok(game.command('heavy'));assert.equal(game.playerPose.name,'heavy');
    tick(1.2);game.command('light');assert.equal(game.playerPose.name,'slash1');
    tick(.51);game.setForm('slime');game.setForm(id);
    game.command('light');assert.equal(game.playerPose.name,'slash1');
  }
});
test('糯糯连点第四拍奏出完整和弦，命中消耗三花音且只结算一次',()=>{
  const {game,tick,freeze,events}=setup();freeze();game.setForm('florolo');game.start('phoebe',[0,0,0]);
  for(let i=0;i<4;i++){assert.ok(game.command('light'));tick(game.playerPose.duration+.03);}
  const beats=events.filter(e=>e.type==='scoreBeat');
  assert.deepEqual(beats.map(e=>e.name),['slash1','slash2','slash3','heavy']);
  assert.equal(beats[3].voices,3);assert.equal(game.notes,0);
  assert.equal(game.foeHp,1000-53-61-86-82-99);
});
test('妮儿收招时缓存下一击，四次各释放一枚飞晶且保留长按分光铃',()=>{
  const {game,tick,events}=setup();game.setForm('guardian');game.command('light');
  for(let i=1;i<=4;i++){
    assert.equal(game.playerPose.name,'slash'+i);
    tick(game.playerPose.duration-game.playerPose.t-.08);
    if(i<4)game.command('light');
    tick(.11);
  }
  assert.deepEqual(events.filter(e=>e.type==='bellRelease').map(e=>e.name),['slash1','slash2','slash3','slash4']);
  assert.equal(game.playerPose.hazards.length,4);
  assert.ok(game.command('heavy'));tick(.7);
  assert.equal(game.playerPose.hazards.filter(h=>h.name==='heavy').length,3);
});
test('湫比第四剑只判定一次，提前闪避不会额外命中',()=>{
  for(const cancel of [false,true]){
    const {game,tick,freeze}=setup([0,0,1.6]);freeze();game.setForm('phoebe');game.start('florolo',[0,0,0]);
    for(let i=0;i<3;i++){game.command('light');tick(game.playerPose.duration+.02);}
    game.command('light');assert.equal(game.playerPose.name,'slash4');tick(.09);
    if(cancel)assert.ok(game.command('dodge'));
    tick(.8);assert.equal(game.foeHp,1000-73-88-124-(cancel?0:154));
  }
});
test('连击前摇中提前点按只缓存下一段，不丢输入也不自动多打',()=>{
  for(const id of ids){
    const {game,tick,events}=setup();game.setForm(id);
    game.command('light');tick(.04);game.command('light');game.command('light');tick(1.5);
    assert.deepEqual(events.filter(e=>['move','bellCharge'].includes(e.type)).map(e=>e.name),['slash1','slash2']);
  }
});

test('幻形强化按角色提高生命与实战伤害，换形不回血，对手不享受加成',()=>{
  function hit(boost:number){
    const {game,tick}=setup([0,0,1.6],id=>id==='phoebe'?boost:0);
    game.setForm('phoebe');game.start('florolo',[0,0,0]);
    assert.equal(game.maxHp,Math.round(950*(1+boost/100)));
    assert.equal(game.hp,game.maxHp);
    const before=game.foeHp;
    assert.ok(game.command('light'));tick(.45);
    const damage=before-game.foeHp;
    assert.ok(damage>0);
    tick(5);assert.ok(game.hp>0&&game.hp<game.maxHp);
    const hp=game.hp,ratio=hp/game.maxHp;
    for(let i=0;i<20;i++){
      game.setForm('guardian',true);assert.equal(game.maxHp,950);
      assert.ok(Math.abs(game.hp/game.maxHp-ratio)<1e-8);
      game.setForm('phoebe',true);assert.equal(game.hp,hp);
    }
    return {damage,lost:game.maxHp-hp};
  }
  const base=hit(0),trained=hit(20);
  assert.equal(trained.damage,Math.round(base.damage*1.2));
  assert.ok(Math.abs(trained.lost-base.lost)<1e-8);
});

test('入侵闪避从起手生效，避开起点攻击只反馈一次，空闪和隔墙不触发',()=>{
  for(const form of ['slime',...ids] as const){
    const {game,actor,tick,events}=setup();
    game.setForm(form);game.startWild();
    const start=()=>form==='slime'?game.startSlimeDodge():game.command('dodge');
    const hits=(p:Vec)=>Math.abs(p[2]-3)<.1&&Math.abs(p[0])<.1;
    const images=()=>events.filter(e=>e.type==='perfect');
    assert.ok(start());
    if(form==='slime')actor.position=[3,0,3];
    tick(.255);
    assert.equal(hits(actor.position),false);
    assert.equal(game.wildHit([0,0,1],100,()=>false),false);
    actor.combat.blocked=()=>true;
    assert.equal(game.wildHit([0,0,1],100,hits),false);
    assert.equal(images().length,0);
    actor.combat.blocked=()=>false;
    assert.equal(game.wildHit([0,0,1],100,hits),false);
    assert.equal(game.wildHit([0,0,1],100),false);
    assert.deepEqual(images().map(e=>[e.form,e.x,e.y,e.z]),[[form,0,0,3]]);
    tick(.05);
    assert.equal(game.wildHit([0,0,1],100,hits),false);
    assert.ok(game.wildHit([0,0,1],100));
    tick(2.2);
    assert.ok(start());
    assert.equal(game.wildHit([0,0,1],100),false);
    assert.equal(images().length,2);
    game.stop();game.startWild();
    assert.ok(game.wildHit([0,0,1],100));
  }
});
