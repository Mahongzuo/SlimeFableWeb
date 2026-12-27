import assert from 'node:assert/strict';
import test from 'node:test';
import {SportsMatch,flightPosition} from '../src/home/sports-match';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';
import {freshLife} from '../src/life/state';
import {SportsTacticsVfx} from '../src/home/sports-vfx';
import type {Court} from '../src/home/sports-park';
import {entrants,sportLineup,sportBest,updateSportBest,type Sport,type SwimStyle} from '../src/life/sports';

const rest={dx:0,dz:0,held:false},right={...rest,dx:1};
function match(s:Sport,roll=.5,swimStyle:SwimStyle='freestyle'){
  const list=entrants(freshLife(),s),n=s==='football'?5:s==='basketball'?3:1;
  list[0]={...list[0],rating:50,traits:[3,3,3,3,3,3]};
  const m=new SportsMatch(s,list.slice(0,n),list.slice(n,n*2),()=>roll,{swimStyle,pbMs:20000});
  if(s!=='swim')m.waiting=0;
  return m;
}
function run(m:SportsMatch,done:()=>boolean,held=false){
  for(let i=0;i<4000&&!done();i++)m.update(.01,{...rest,held});
  assert.ok(done(),m.sport+' timeout '+m.time);
}
function swim(style:SwimStyle='freestyle'){
  const m=match('swim',.5,style);
  run(m,()=>m.swimPhase==='go');m.update(.14,rest);m.action(0,true,rest);
  return m;
}
test('start signal, penalty, breakouts, flip, stamina floor and pace line',()=>{
  const early=match('swim');run(early,()=>early.swimPhase==='set');early.action(0,true,rest);
  run(early,()=>!early.waiting);assert.equal(early.falseStartPenalty,.28);
  early.update(.27,rest);assert.ok(!early.swimStarted);early.update(.02,rest);
  assert.ok(early.swimStarted);assert.equal(early.reactionMs,-1);
  const m=swim(),p=m.players[0];
  assert.equal(m.reactionMs,140);assert.equal(p.boost,1.25);assert.ok(p.underwater);
  run(m,()=>m.canBreakout);m.action(0,true,rest);assert.equal(p.boost,.9);assert.equal(m.swimPhase,'surface');
  run(m,()=>p.distance>8,true);p.energy=.4;m.action(0,true,rest);assert.equal(p.energy,.66);
  run(m,()=>m.canFlip,true);assert.equal(m.swimPhase,'turnWindow');
  m.action(0,true,rest);assert.ok(p.split&&p.underwater);assert.equal(p.distance,25);assert.equal(m.perfectTurns,1);
  run(m,()=>p.distance>=30,true);assert.equal(p.underwater,false);
  assert.ok(Math.abs(m.pbGhostDistance-m.time*2.5)<1e-6);
  p.energy=.2;run(m,()=>p.distance>=40,true);assert.ok(p.energy>=.35);assert.equal(m.swimPhase,'finalSprint');
  run(m,()=>!!m.rank,true);assert.equal(m.swimPhase,'finished');assert.equal(p.distance,50);
});
test('styles have distinct beat, burst, stamina and glide; combo caps at eight and misses reset',()=>{
  const data=(['freestyle','butterfly','breaststroke'] as const).map(s=>{
    const m=swim(s),p=m.players[0];
    // Keep this comparison independent of the adjacent-lane stamina discount.
    m.players[1].z=6.25;run(m,()=>!p.underwater);const start=m.time;
    run(m,()=>m.rhythmPos>=0);const cycle=m.time-start;
    const e=p.energy;m.action(0,false,rest);const cost=e-p.energy;
    const burst=p.boost,at=p.distance;m.update(.1,rest);
    return {cycle,cost,burst,glide:m.stroke,d:p.distance-at};
  });
  const [a,b,c]=data;
  assert.ok(a.cycle<b.cycle&&b.cycle<c.cycle&&b.cost>a.cost&&c.cost<a.cost&&c.glide>a.glide&&b.burst>a.burst&&b.d!==a.d);
  const m=swim();run(m,()=>!m.players[0].underwater);
  for(let i=0;i<9;i++){run(m,()=>Math.abs(m.rhythmPos)<.08);m.action(0,false,rest);run(m,()=>Math.abs(m.rhythmPos)>.55);}
  assert.equal(m.maxStrokeCombo,8);assert.equal(m.perfectHits,9);m.action(0,false,rest);assert.equal(m.strokeCombo,0);
});
test('PB survives load, rejects invalid samples, shares rally and merges lower race time',()=>{
  const a=freshSave(),b=freshSave();
  assert.equal(updateSportBest(a.life,'swim',18422).isNewBest,true);
  assert.equal(updateSportBest(a.life,'swim',19500).best,18422);
  updateSportBest(b.life,'swim',17444);updateSportBest(b.life,'tennis',8);
  assert.equal(updateSportBest(b.life,'badminton',7).best,8);
  assert.equal(updateSportBest(b.life,'football',0).isNewBest,false);
  const merged=mergeSaveData(a,b),life=migrateAndSanitizeSave(JSON.parse(JSON.stringify(merged))).data.life;
  assert.equal(sportBest(life,'swim'),17444);assert.equal(sportBest(life,'tennis'),8);
});
test('pass ring follows aim, leads a running teammate; slide tackle and cut',()=>{
  const m=match('football');m.update(.3,right);
  const i=m.passTargetIndex(),q=m.players[i];m.action(.05,false,right);
  assert.equal(m.flight?.receiver,i);assert.ok(Math.abs(Math.hypot(m.flight!.to.x-q.x,m.flight!.to.z-q.z)-1.4)<1e-6);
  const t=match('football');t.owner=5;t.players[0].cool=0;t.players[5].x=2;
  t.action(0,false,right);assert.equal(t.owner,0);assert.equal(t.steals,1);assert.equal(t.players[0].dive,.32);
  t.players[0].cool=0;t.action(0,true,right);assert.equal(t.players[0].boost,.75);
});
test('banana drive curves, keeper can parry or catch; whole ball goal slows play',()=>{
  for(const roll of [.2,.7,.9]){
    const m=match('football',roll);m.players[0].x=36;
    if(roll===.9)m.players[9].z=26;
    m.action(.73,false,rest);
    const f=m.flight!;assert.equal(f.spin,'curve');assert.equal(f.curveZ,-2.6);
    assert.ok(flightPosition(f,f.duration*.5).z< -2.4);assert.equal(m.simulationDelta(.04),0);
    run(m,()=>m.flight!==f);
    if(roll===.2){assert.ok(m.players[9].dive>0);assert.ok(m.reboundTarget);}
    if(roll===.7)assert.equal(m.owner,9);
    if(roll===.9){assert.equal(m.curvedGoals,1);assert.equal(m.slowmo,.5);assert.equal(m.slowScale,.30);}
  }
});
test('pressure and heat change green window, green misses do not count, driving tap dunks',()=>{
  const m=match('basketball',.1),p=m.players[0];p.x=10;p.cool=0;
  for(const q of m.players.slice(3))Object.assign(q,{x:1,z:7});
  const open=m.basketSweetZone();m.hotStreak=2;assert.ok(m.basketSweetZone().max>open.max);
  const hot=m.basketSweetZone();Object.assign(m.players[3],{x:11,z:0});assert.ok(m.basketSweetZone().max<hot.max);
  m.action(0,true,right);assert.ok(m.players[3].stumble);m.action(.05,false,right);assert.ok(m.flight?.dunk);
  run(m,()=>m.flight?.kind==='netDrop');assert.equal(m.slowmo,.35);run(m,()=>m.dunks===1);
  const miss=match('basketball',.99);miss.action(.7,false,rest);
  run(miss,()=>!!miss.reboundTarget);assert.equal(miss.greenMakes,0);
  const board=miss.reboundTarget!;assert.ok(board.remaining>0);
  run(miss,()=>miss.reboundTarget!.remaining<.34);
  Object.assign(miss.players[0],{x:board.x,z:board.z,cool:0});miss.action(0,true,rest);
  run(miss,()=>miss.owner>=0);assert.equal(miss.owner,0);
});
test('a timed defensive jump blocks and takes possession',()=>{
  const m=match('basketball');m.owner=-1;m.lastHit=3;const p=m.players[0];p.cool=0;
  m.flight={from:{x:p.x,z:p.z},to:{x:12.42,z:0},age:0,height:2,duration:1.5,startY:1.55,endY:3.05,kind:'shot',hitter:3,serve:false};
  m.action(0,true,rest);m.update(.01,rest);assert.equal(m.blocks,1);assert.equal(m.owner,0);assert.equal(m.slowmo,.45);
});
function incoming(s:'tennis'|'badminton'){
  const m=match(s);m.owner=-1;Object.assign(m.players[0],{x:-3,z:0});m.ball={x:-3,y:1.4,z:0};
  m.flight={from:{x:6,z:0},to:{x:-3,z:0},age:.84,height:2,duration:1,startY:1,endY:0,kind:'rally',hitter:1,serve:false};
  return m;
}
for(const sport of ['tennis','badminton'] as const)test(sport+' timing, aimed landing, focus, finisher and long dive',()=>{
  const m=incoming(sport);assert.ok(m.netTimingState().inSweetSpot);
  const aim=m.netAimPreview(right,.76);assert.notDeepEqual(aim,m.netAimPreview(rest,.76));
  m.action(.76,false,right);assert.deepEqual(m.flight?.to,aim);assert.equal(m.focus,.28);assert.equal(m.perfectHits,1);
  const power=incoming(sport);power.focus=1;power.action(.76,false,rest);assert.equal(power.focus,0);assert.equal(power.flight?.spin,'power');
  const save=incoming(sport);save.focus=.5;save.ball.x=save.flight!.to.x=-7.6;assert.ok(!save.netTimingState().inSweetSpot);
  save.action(0,true,rest);assert.equal(save.flight?.shotKind,'dive');assert.equal(save.slowmo,.35);assert.ok(save.focus<.16);
  const chance=incoming(sport);chance.players[1].energy=.29;chance.action(.4,false,rest);
  Object.assign(chance.players[1],chance.flight!.to);
  run(chance,()=>chance.flight?.hitter===1);
  assert.ok(chance.netTimingState().isChanceBall);
});
test('tennis spin changes bounce height and carry',()=>{
  const [top,slice]=[false,true].map(alt=>{
    const m=incoming('tennis');m.players[1].z=30;m.action(.6,alt,{...rest,dx:-1});
    run(m,()=>m.flight?.kind==='bounce');return m.flight!;
  });
  assert.equal(top.spin,'topspin');assert.equal(slice.spin,'slice');
  assert.ok(top.height>slice.height&&top.to.x-top.from.x>slice.to.x-slice.from.x);
});

test('variable whistle, two underwater kicks per length and adjacent drafting only',()=>{
  assert.equal(match('swim',0).waiting,1.35);assert.equal(match('swim',.5).waiting,1.725);
  assert.equal(match('swim',1).waiting,2.1);
  const m=swim(),[p,q]=m.players;
  for(let i=0;i<2;i++){
    const v=p.boost;for(let j=0;j<3;j++)m.action(0,false,rest);
    assert.ok(Math.abs(p.boost-v-.56)<1e-6);assert.equal(m.dolphinKicks,2);
    run(m,()=>m.canBreakout);m.action(0,true,rest);
    if(!i){run(m,()=>m.canFlip,true);m.action(0,true,rest);assert.equal(m.dolphinKicks,0);}
  }
  q.distance=p.distance+1;q.turns=0;q.split=0;assert.equal(m.draftLeader,-1);
  q.split=p.split;q.turns=p.turns;q.z=p.z+5;assert.equal(m.draftLeader,-1);
  q.z=p.z+2.5;assert.equal(m.draftLeader,1);
  const e=p.energy;m.update(.01,{...rest,held:true});const reduced=e-p.energy;
  q.distance=p.distance+3;const e2=p.energy;m.update(.01,{...rest,held:true});
  assert.ok(Math.abs(reduced/(e2-p.energy)-.78)<1e-6);
});
test('default six-lane races at 50 ability reward rhythm in every style',()=>{
  const a=entrants(freshLife(),'swim'),me=match('swim').players[0].athlete;
  for(const swimStyle of ['freestyle','butterfly','breaststroke'] as const)for(const held of [true,false]){
    const m=new SportsMatch('swim',[me],a.slice(0,5),()=>.5,{swimStyle}),p=m.players[0];
    let prior=false;
    for(let i=0;i<3500&&!m.rank;i++){
      m.update(.01,{...rest,held});
      if(!m.swimStarted&&m.time>=.10)m.action(0,true,rest);
      else if(!p.split&&p.distance===25||!held&&(m.canFlip||m.canBreakout))m.action(0,true,rest);
      else if(!held){
        if(p.underwater&&p.distance%25>.36+.85*m.dolphinKicks&&m.dolphinKicks<2)m.action(0,false,rest);
        if(!p.underwater&&Math.abs(m.rhythmPos)<.06&&!prior){m.action(0,false,rest);prior=true;}
        if(Math.abs(m.rhythmPos)>.5)prior=false;
        if(m.canBreathe)m.action(0,true,rest);
      }
    }
    assert.equal(m.swimStandings().indexOf(0)+1,m.rank);
    if(held){assert.ok(m.rank===3||m.rank===4);assert.ok(p.finish>=18.2&&p.finish<=18.8);}
    else{assert.equal(m.rank,1);assert.ok(p.finish>=15.2&&p.finish<=16.8);}
  }
});
test('swim meter tracks each breakout and turn, then starts a fresh surface beat',()=>{
  const m=swim();
  const lit=()=>{const {value,min,max}=m.swimMeter;return value>=min&&value<=max;};
  assert.ok(!lit());run(m,()=>m.canBreakout);assert.ok(lit());m.action(0,true,rest);
  run(m,()=>m.swimPhase==='turnWindow',true);assert.ok(!lit());
  run(m,()=>m.canFlip,true);assert.ok(lit());m.action(0,true,rest);
  assert.equal(m.swimMeter.value,0);
  run(m,()=>m.canBreakout);assert.ok(lit());
  run(m,()=>!m.players[0].underwater);assert.equal(m.rhythmPos,-1);
  assert.ok(!lit());run(m,lit);m.action(0,false,rest);assert.equal(m.perfectHits,1);
});

test('a faster combo keeps its real time window and a skipped beat ends the chain',()=>{
  for(const style of ['freestyle','butterfly','breaststroke'] as const){
    const m=swim(style);
    run(m,()=>!m.players[0].underwater);
    for(let n=0;n<8;n++){
      run(m,()=>Math.abs(m.rhythmPos)<=m.beatHalf);
      const start=m.time;
      run(m,()=>Math.abs(m.rhythmPos)<.05);
      m.update(.075,rest);m.action(0,false,rest);m.action(0,false,rest);
      assert.equal(m.perfectHits,n+1);
      run(m,()=>Math.abs(m.rhythmPos)>m.beatHalf);
      assert.ok(m.time-start>=.15);
    }
    assert.equal(m.strokeCombo,8);
    run(m,()=>Math.abs(m.rhythmPos)<.05);
    run(m,()=>Math.abs(m.rhythmPos)>m.beatHalf);
    assert.equal(m.strokeCombo,0);
  }
});

test('rushed taps add little glide but the next timed stroke still counts',()=>{
  const m=swim();run(m,()=>!m.players[0].underwater);
  m.action(0,false,rest);m.update(.08,rest);const prior=m.stroke;
  m.action(0,false,rest);assert.ok(m.stroke-prior<.1);
  run(m,()=>Math.abs(m.rhythmPos)<.05);m.action(0,false,rest);
  assert.equal(m.perfectHits,1);assert.equal(m.stroke,1);
});

test('100 m strong swimmers challenge assisted cruise but a timed race still wins in all styles',()=>{
  const a=entrants(freshLife(),'swim'),me=match('swim').players[0].athlete;
  for(const swimStyle of ['freestyle','butterfly','breaststroke'] as const)for(const held of [true,false]){
    const m=new SportsMatch('swim',[me],a.slice(0,5),()=>.5,{swimStyle,swimDistance:100});
    run(m,()=>!m.waiting);m.update(.18,rest);m.action(0,true,rest);
    for(let i=0;i<4500&&!m.rank;i++){
      m.update(.01,{...rest,held});
      if(m.canBreakout&&m.lengthMeters>3.9||m.canFlip&&m.lengthMeters>23.95||m.canBreathe)m.action(0,true,rest);
      if(!held&&(m.players[0].underwater?m.dolphinKicks<2&&m.lengthMeters>.5+1.1*m.dolphinKicks:
        Math.abs(m.rhythmPos)<.04))m.action(0,false,rest);
    }
    assert.equal(m.perfectTurns,3);
    if(held)assert.ok(m.rank===2||m.rank===3);
    else {assert.equal(m.rank,1);assert.ok(m.players[0].finish<33.5);}
  }
});

test('turn markers, start lamps and wake belong to the right phase',()=>{
  const m=match('swim'),p=m.players[0],vfx=new SportsTacticsVfx();
  const update=()=>vfx.update(.01,{sport:'swim',x:0,y:0,z:0} as Court,m,{input:rest,charge:0});
  const lit=(name:string)=>vfx.root.getObjectByName(name)!.visible;
  update();assert.ok([0,1,2].every(i=>lit('startLamp'+i)));assert.ok(lit('startLine'));
  run(m,()=>!m.waiting);m.action(0,true,rest);run(m,()=>p.distance>8,true);
  m.players[1].distance=p.distance+1;update();
  assert.ok(lit('draftWake')&&!lit('finishSprintLine')&&lit('turnBuoys'));
  run(m,()=>m.canFlip,true);m.action(0,true,rest);update();
  assert.ok(!lit('draftWake')&&lit('finishSprintLine')&&!lit('turnBuoys'));
  vfx.dispose();assert.equal(vfx.root.children.length,0);
});
for(const sport of ['football','basketball'] as const)test(sport+' immediate give-and-go, free call, timeout and dead ball',()=>{
  for(const late of [false,true]){
    const m=match(sport),p=m.players[0],q=m.players[1];
    for(const r of m.players.slice(2))Object.assign(r,{x:1,z:6,stumble:5});
    Object.assign(q,{x:p.x+6,z:0});
    m.action(.04,false,right);assert.equal(m.flight?.receiver,1);
    assert.ok(m.ownFlight);run(m,()=>m.owner>=0);assert.equal(m.owner,1);assert.ok(m.canCall);
    if(late)m.time+=3;
    const before=m.basketSweetZone().max;
    m.action(0,false,rest);const f=m.flight!;
    assert.equal(f.called,true);assert.equal(f.giveAndGo,!late);assert.equal(f.receiver,0);
    assert.ok(Math.abs((q.x-p.x)/f.duration-(sport==='football'?20:10)*(late?1:1.25))<1e-6);
    run(m,()=>m.owner>=0);assert.equal(m.owner,0);
    if(!late)assert.equal(p.boost,.9);
    if(sport==='basketball')assert.ok(Math.abs(m.basketSweetZone().max-before-(late?0:.025))<1e-6);
    m.waiting=1;m.action(.75,false,rest);assert.equal(m.owner,0);assert.ok(m.breakInPlay);
  }
  const m=match(sport);m.owner=1;m.action(0,false,right);
  assert.ok(m.flight?.called&&!m.flight.giveAndGo&&m.flight.to.x>m.players[0].x);
});
test('a runner can receive a long return without stopping',()=>{
  for(const sport of ['football','basketball'] as const){
    const m=match(sport),p=m.players[0],q=m.players[1];
    for(const r of m.players.slice(2))Object.assign(r,{x:0,z:-6,stumble:4});
    m.owner=1;q.x=sport==='football'?-19:.7;q.z=1.5;p.x=sport==='football'?0:5;
    m.action(0,false,right);
    for(let i=0;i<220&&m.owner<0;i++)m.update(.01,right);
    assert.equal(m.owner,0);assert.ok(p.x>7);
  }
});
for(const sport of ['tennis','badminton'] as const)test(sport+' manual charge supersedes tap, dispersion, exit velocity',()=>{
  const m=incoming(sport);m.ball.x=3;m.flight!.age=.1;
  m.action(.03,false,rest);
  for(let i=0;i<74;i++)m.update(.01,{...rest,held:true});
  assert.ok(m.netTimingState().inSweetSpot);
  const aimed=m.netAimPreview(rest,.8);m.action(.8,false,rest);
  const f=m.flight!;assert.ok(f.perfect);assert.deepEqual(f.to,aimed);
  const a=flightPosition(f,0),b=flightPosition(f,.000001);
  assert.equal(m.shotKmh,Math.round(3.6e6*Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)));
  const other=incoming(sport);other.flight!.age=.7;
  const inaccurate=new SportsMatch(sport,[other.players[0].athlete],[other.players[1].athlete],()=>.95);
  inaccurate.waiting=0;inaccurate.owner=-1;inaccurate.flight=other.flight;inaccurate.ball=other.ball;
  Object.assign(inaccurate.players[0],{x:-3,z:0});
  const target=inaccurate.netAimPreview(rest,.8);inaccurate.action(.8,false,rest);
  const dz=Math.abs(inaccurate.flight!.to.z-target.z);assert.ok(dz>.01&&dz<.25);
});
test('lineups use real entrants, distinct teams and strongest available opponents',()=>{
  for(const sport of ['swim','football','basketball','tennis','badminton'] as const){
    const a=entrants(freshLife(),sport),n=sport==='football'||sport==='swim'?5:sport==='basketball'?3:1;
    for(const champion of [false,true]){
      const {my,them}=sportLineup(a,sport==='swim'?0:n-1,n,champion);
      assert.equal(new Set([...my,...them]).size,my.length+n);
      const sorted=[...a].sort((x,y)=>champion?y.rating-x.rating:Math.abs(x.rating-61.5)-Math.abs(y.rating-61.5));
      assert.deepEqual(them,sorted.slice(0,n).map(p=>p.id));
    }
  }
});

for(const sport of ['tennis','badminton'] as const)test(sport+' uses the landing for saves and grades releases near gold',()=>{
  const onTarget=incoming(sport);onTarget.ball.x=-.3;onTarget.focus=.6;
  assert.equal(onTarget.canDive,false);
  onTarget.action(0,true,rest);
  assert.equal(onTarget.players[0].dive,0);assert.equal(onTarget.focus,.6);
  const away=incoming(sport);away.players[0].x=-.4;away.ball.x=-2.1;
  assert.equal(away.canDive,true);away.action(0,true,rest);assert.equal(away.flight?.shotKind,'dive');
  for(const [age,focus] of [[.45,.1],[.73,.18],[.84,.28],[.96,.18]]){
    const m=incoming(sport);m.flight!.age=age;m.action(.72,false,rest);
    assert.equal(m.focus,focus);assert.equal(m.goodHits,Number(focus===.18));assert.equal(m.perfectHits,Number(focus===.28));
  }
  const buffered=incoming(sport);buffered.flight!.age=.73;buffered.ball.x=-.5;buffered.action(.7,false,rest);
  assert.equal(buffered.flight?.hitter,1);
  run(buffered,()=>buffered.flight?.hitter===0);assert.equal(buffered.goodHits,1);
  const late=incoming(sport);late.flight!.age=.999;
  if(sport==='tennis')late.flight!.kind='bounce';
  late.update(.017,{...rest,held:true});late.action(.6,false,rest);
  assert.equal(late.goodHits,1);assert.equal(late.score[1],0);
});
for(const sport of ['tennis','badminton'] as const)test(sport+' power serve clears net, ACE only after a legal untouched serve',()=>{
  const m=match(sport,0);const aim=m.netAimPreview(rest,.71);m.action(.71,false,rest);
  const f=m.flight!;assert.equal(f.powerServe,true);assert.deepEqual(f.to,aim);
  assert.ok(f.to.z*f.from.z<0&&f.duration<1&&m.shotKmh>55&&m.hitstop>0);
  assert.equal(m.aces,0);assert.equal(m.score[0],0);
  run(m,()=>m.score[0]===1||m.fault);
  assert.equal(m.aces,1);assert.equal(m.banner?.text,'ACE!');
  const returned=match(sport,.95);returned.action(.7,false,rest);
  run(returned,()=>returned.flight?.hitter===1||!!returned.waiting);
  assert.equal(returned.aces,0);assert.equal(returned.flight?.hitter,1);
  const fault=match(sport);fault.action(.7,false,rest);fault.flight!.to.z=20;
  run(fault,()=>!!fault.waiting);assert.equal(fault.aces,0);assert.equal(fault.score[0],0);
  const soft=match(sport);soft.action(.14,false,rest);assert.ok(soft.flight!.duration>=1.6);
});
test('opening outlets stay on separate sides for the first second',()=>{
  const a=entrants(freshLife(),'football');
  for(const t of [0,.05,.2,.45,.7,.9,1]){
    const m=new SportsMatch('football',[match('football').players[0].athlete,...a.slice(0,4)],a.slice(4,9),()=>.5);
    m.waiting=0;
    for(let j=0;j<t*100;j++)m.update(.01,rest);
    m.action(.05,false,rest);const i=m.flight!.receiver;
    assert.notEqual(i,4);run(m,()=>m.owner>=0);assert.equal(m.owner,i);assert.ok(m.canCall);
  }
});
test('kickoff support near halfway, keeper penalty, quick and timed goals',()=>{
  for(const quickFootball of [true,false]){
    const a=entrants(freshLife(),'football'),m=new SportsMatch('football',a.slice(0,5),a.slice(5,10),()=>.9,{quickFootball});
    const q=m.players[m.passTargetIndex()];
    assert.ok(Math.abs(q.x)<2&&Math.abs(q.z)<7);assert.notEqual(m.passTargetIndex(0,{x:-1,z:0}),4);
    m.waiting=0;m.update(.2,rest);assert.ok(q.x>0);
    m.score=[2,0];m.players[0].x=36;m.players[9].z=26;m.action(.7,false,rest);
    run(m,()=>m.score[0]===3);assert.equal(m.rank,quickFootball?1:0);
    const v=new SportsTacticsVfx();v.update(.01,{sport:m.sport,x:0,y:0,z:0} as Court,m,{input:rest,charge:0});
    assert.ok(v.root.getObjectByName('goalWave')!.visible);v.dispose();
  }
});
test('shot telegraph supports reaction block, cancellation and faster catch release',()=>{
  for(const steal of [false,true]){
    const m=match('basketball',.99);m.owner=3;m.players[3].x=8;
    run(m,()=>!!m.windup);const q=m.players[3],p=m.players[0],at=m.time;
    assert.ok(!m.flight);const y=m.ball.y;
    for(let i=0;i<22;i++)m.update(.01,rest);
    assert.ok(m.ball.y>y&&m.windup&&m.shotWarning>.5);
    Object.assign(p,{x:q.x+.6,z:q.z,cool:0});m.action(0,!steal,{...rest,dx:-1});
    if(steal){assert.equal(m.owner,0);assert.ok(!m.windup);continue;}
    run(m,()=>!m.windup);assert.ok(Math.abs(m.time-at-.35)<.011);
    assert.equal(m.blocks,1);assert.equal(m.owner,0);
  }
  for(const [window,charge,kind] of [[0,.14,'pass'],[.9,.14,'shot'],[.9,.06,'pass']] as const){
    const m=match('basketball');m.catchShoot=window;m.action(charge,false,right);assert.equal(m.flight?.kind,kind);
  }
});
test('100 m alternates walls, turns and pacing, separate PB merges and survives load',()=>{
  const a=entrants(freshLife(),'swim'),m=new SportsMatch('swim',[match('swim').players[0].athlete],a.slice(0,5),()=>.5,{swimDistance:100});
  const p=m.players[0],fx=new SportsTacticsVfx();
  const render=()=>fx.update(.01,{sport:'swim',x:0,y:0,z:0} as Court,m,{input:rest,charge:0});
  run(m,()=>!m.waiting);m.action(0,true,rest);
  for(let i=0;i<3;i++){
    run(m,()=>m.canFlip,true);render();assert.equal(fx.root.getObjectByName('finishSprintLine')!.visible,false);
    assert.equal(Math.sign(fx.root.getObjectByName('turnWallRing')!.position.x),i===1?-1:1);
    m.action(0,true,rest);render();
    assert.equal(fx.root.getObjectByName('finishSprintLine')!.visible,i===2);assert.ok(fx.root.getObjectByName('turnSpray')!.visible);
    assert.equal(p.turns,i+1);assert.equal(p.x,i===1?-12.5:12.5);assert.equal(m.dolphinKicks,0);
    run(m,()=>m.canBreakout);m.action(0,true,rest);
  }
  run(m,()=>!!m.rank,true);assert.equal(p.distance,100);assert.equal(p.x,-12.5);assert.equal(m.perfectTurns,3);
  assert.equal(m.splits.length,3);assert.ok(m.splits[0]<m.splits[1]&&m.splits[1]<m.splits[2]);fx.dispose();
  const first=freshSave(),second=freshSave();
  updateSportBest(first.life,'swim',17777);updateSportBest(first.life,'swim',40000,100);
  updateSportBest(second.life,'swim',38600,100);
  const merged=migrateAndSanitizeSave(JSON.parse(JSON.stringify(mergeSaveData(first,second)))).data.life;
  assert.equal(sportBest(merged,'swim'),17777);assert.equal(sportBest(merged,'swim',100),38600);
});

test('power serves steer from wide to the T on either side and land on the preview',()=>{
  for(const sport of ['tennis','badminton'] as const)for(const sign of [-1,1]){
    for(const [steer,offset] of [[-1,.92],[0,.90],[.5,.56],[1,.22]]){
      const m=match(sport,.3),input={...rest,dz:sign*steer};
      m.players[0].z=sign*m.width*.52;
      const aim=m.netAimPreview(input,.7);
      assert.ok(Math.abs(aim.z+sign*m.width*offset)<1e-8);
      m.action(.7,false,input);
      assert.deepEqual(m.flight?.to,aim);
    }
  }
});

test('basketball: timed steals beat high dribbles, repeated lunges give the carrier space',()=>{
  const m=match('basketball',.5),p=m.players[0],q=m.players[3];
  function face(y:number){
    m.owner=3;m.lastHit=3;Object.assign(p,{x:3,z:0,cool:0});Object.assign(q,{x:4,z:0});
    m.ball={x:4,z:0,y};m.action(.05,false,right);
  }
  face(.8);
  assert.equal(m.owner,3);assert.equal(p.boost,0);assert.ok(q.boost>0&&p.cool>1);
  face(.5);assert.equal(m.owner,0);assert.equal(m.steals,1);
  face(.5);assert.equal(m.owner,3);assert.equal(m.steals,1);
  m.time+=5.1;face(.5);assert.equal(m.steals,2);
});
test('basketball: a pressed AI finds a free teammate and avoids a blocked lane',()=>{
  for(const blocked of [false,true]){
    const m=match('basketball',.99);
    m.owner=m.lastHit=3;
    const xy=[[5,-1.4],[6,blocked?2:-6],[2,-5],[5,0],[5,4],[2,-5]];
    m.players.forEach((p,i)=>Object.assign(p,{x:xy[i][0],z:xy[i][1],stumble:i===3||i===4?0:2}));
    for(let i=0;i<40;i++)m.update(.01,rest);
    if(blocked)assert.equal(m.owner,3);
    else {assert.equal(m.flight?.kind,'pass');assert.equal(m.flight?.receiver,4);}
  }
});
test('racket sports: long exchanges cost stamina and speed up aimed drives without moving their target',()=>{
  for(const sport of ['tennis','badminton'] as const){
    const [early,late]=[4,20].map(n=>{
      const m=incoming(sport);m.rallyHits=n;m.action(.7,false,right);return m;
    });
    assert.deepEqual(late.flight?.to,early.flight?.to);
    assert.ok(late.players[0].energy<early.players[0].energy);
    assert.ok(late.flight!.duration<early.flight!.duration);
  }
});

test('tennis plays to seven by two, then a single deciding point at 9–9, with faults intact',()=>{
  function point(m:SportsMatch,hitter:number){
    m.waiting=0;m.owner=-1;m.ball={x:hitter?-4:4,y:.04,z:0};
    m.flight={from:{x:hitter?-2:2,z:0},to:{x:hitter?-4:4,z:0},hitter,kind:'bounce',age:.99,
      duration:1,height:1,startY:0,endY:0,serve:false};
    m.update(.02,rest);
  }
  for(const winner of [0,1]){
    for(const initial of [5,6,7,8]){
      const m=match('tennis');m.score=[initial,initial];
      point(m,winner);assert.equal(m.rank,0);point(m,winner);assert.equal(m.rank,winner+1);
    }
    const m=match('tennis');m.score=[8,8];point(m,1);point(m,0);
    assert.ok(m.decidingPoint&&!m.rank);assert.deepEqual(m.score,[9,9]);
    assert.equal(m.owner,1);m.waiting=0;run(m,()=>!!m.flight);m.flight!.to.z=30;
    run(m,()=>!!m.waiting);assert.ok(m.fault&&m.decidingPoint&&!m.rank);
    point(m,winner);assert.equal(m.rank,winner+1);assert.equal(m.score[winner],10);
    assert.ok(!m.decidingPoint);
  }
  const bad=match('badminton');bad.score=[9,9];assert.equal(bad.decidingPoint,false);
});
test('basketball: an early block is baited by a pump fake while waiting for the second lift still works',()=>{
  for(const early of [true,false]){
    const m=match('basketball',.99),p=m.players[0],q=m.players[3];
    m.owner=-1;m.lastHit=3;p.cool=0;
    m.flight={from:{x:p.x,z:p.z},to:{x:12.42,z:0},age:0,height:2,duration:1.5,startY:1.55,endY:3.05,kind:'shot',hitter:3,serve:false};
    m.action(0,true,rest);m.update(.01,rest);assert.equal(m.blocks,1);
    m.slowmo=m.hitstop=0;m.owner=m.lastHit=3;m.cleared=true;
    Object.assign(p,{x:10.2,z:0,cool:0,blocking:0,lift:0});
    Object.assign(q,{x:9,z:0});for(const a of [1,2,4,5])m.players[a].stumble=4;
    run(m,()=>!!m.windup);assert.ok(m.faking);const z=q.z;
    run(m,()=>m.shotWarning>=.7);if(early)m.action(0,true,rest);
    run(m,()=>!m.faking);assert.ok(m.windup&&Math.abs(q.z-z)>.5);
    assert.equal(m.attempts[1],0);const now=m.time;
    run(m,()=>m.shotWarning>=.7);p.z=q.z;if(!early)m.action(0,true,rest);
    run(m,()=>!m.windup);
    assert.ok(Math.abs(m.time-now-.35)<.02);assert.equal(m.attempts[1],1);
    assert.equal(m.blocks,early?1:2);
  }
});
test('badminton: soft clears lose depth after eight shots, preview matches, next serve resets pressure',()=>{
  const m=incoming('badminton');
  const fresh=m.netAimPreview(rest,.05);
  m.rallyHits=8;assert.deepEqual(m.netAimPreview(rest,.05),fresh);
  m.rallyHits=20;const tired=m.netAimPreview(rest,.05);
  assert.ok(tired.x<fresh.x-1);m.action(.05,false,rest);assert.deepEqual(m.flight?.to,tired);
  assert.equal(m.flight?.shotKind,'clear');m.players[1].z=30;
  run(m,()=>!!m.waiting);assert.equal(m.rallyHits,0);assert.equal(m.players[0].energy,1);
  m.owner=-1;assert.deepEqual(m.netAimPreview(rest,.05),fresh);
});

test('basketball: after back-to-back blocks a clear lane enables a quick pass and a readable catch-and-shoot',()=>{
  const m=match('basketball',.99),p=m.players[0];
  for(let n=0;n<2;n++){
    m.owner=-1;m.lastHit=3;p.cool=0;
    m.flight={from:{x:p.x,z:p.z},to:{x:12.42,z:0},age:0,height:2,duration:1.5,startY:1.55,endY:3.05,kind:'shot',hitter:3,serve:false};
    m.action(0,true,rest);m.update(.01,rest);m.slowmo=m.hitstop=0;
  }
  assert.equal(m.blocks,2);m.owner=m.lastHit=3;m.cleared=true;
  const xy=[[5,-1.4],[6,-6],[2,-5],[5,0],[10,5],[2,-5]];
  m.players.forEach((q,i)=>Object.assign(q,{x:xy[i][0],z:xy[i][1],stumble:i===3||i===4?0:3,blocking:0}));
  run(m,()=>!!m.flight);
  assert.ok(m.flight?.quickRelease);assert.equal(m.flight.receiver,4);assert.ok(m.flight.duration<.6);
  run(m,()=>m.owner===4);const caught=m.time;
  run(m,()=>!!m.windup);assert.ok(m.time-caught<.15);assert.ok(!m.faking);
  const raised=m.time;run(m,()=>!m.windup);assert.ok(Math.abs(m.time-raised-.35)<.011);
});
