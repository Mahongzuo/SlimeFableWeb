import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {bindSportSite,sportLand,computeDynamicFrontier} from '../src/world/expansion';
import {disciplines,entrants,settleSport,sportsLog,reward,trainingFactors,type Sport} from '../src/life/sports';
import {SportsMatch} from '../src/home/sports-match';
import {poolFittingBoxes} from '../src/home/sports-park';
import {createWorld} from '../src/slime/world';
import {buildOceanFluidVolumes,collectTerritoryRects} from '../src/world/island-coast';
const rest={dx:0,dz:0,held:false};
test('floating lane lines block lateral swimming without acting as a floor',()=>{
  const pool={x:51,y:.79,z:128},level=pool.y-.152,foot=level-.16;
  const boxes=poolFittingBoxes(pool);
  const world=createWorld({boxes,indexBoxes:true,
    surfaces:[{min:[pool.x-13,pool.z-8],max:[pool.x+13,pool.z+8],height:pool.y-1.6}],
    fluids:[{min:[pool.x-12.5,pool.z-7.5],max:[pool.x+12.5,pool.z+7.5],level,sink:.16}],
  });
  const ropes=boxes.filter(b=>b.name.endsWith('LaneRope'));
  assert.equal(ropes.length,5);
  for(const rope of ropes){
    const z=(rope.min[2]+rope.max[2])/2;
    for(const side of [-1,1]){
      const hit=world.moveCapsule([pool.x,foot,z+.85*side],[0,0,-1.7*side],.22,.52);
      assert.ok(hit.squeezed&&side*(hit.position[2]-z)>.30);
      const along=world.moveCapsule(hit.position,[2,0,0],.22,.52);
      assert.ok(along.position[0]>pool.x+1.98&&Math.abs(along.position[2]-hit.position[2])<.001);
    }
    assert.equal(world.support(pool.x,z,foot),foot);
    assert.equal(world.support(pool.x,z,Infinity,true),pool.y-1.6);
    const under=world.moveCapsule([pool.x,foot-.72,z+.85],[0,0,-1.7],.22,.50);
    assert.ok(!under.squeezed&&under.position[2]<z-.8);
  }
  for(const rail of boxes.filter(b=>!b.name.endsWith('LaneRope'))){
    const x=(rail.min[0]+rail.max[0])/2,z=(rail.min[2]+rail.max[2])/2;
    const hit=world.moveCapsule([x-.40,(rail.min[1]+rail.max[1])/2,z],[.8,0,0],.22,.52);
    assert.ok(hit.squeezed&&hit.position[0]<x-.24);
  }
});
test('both narrow tidal inlets beside a relocated sports causeway retain water up to every land edge',()=>{
  const tiles=freshLife().home!.expansions;
  tiles.push({id:'exp-e-n',gx:1,gz:1,theme:'meadow',unlockedAt:1});
  bindSportSite(tiles);const water=buildOceanFluidVolumes(tiles),land=collectTerritoryRects(tiles);
  for(const x of [31.25,45.5,52.5,70.75])for(let z=30.25;z<86;z+=.5){
    const owns=land.some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ);
    assert.equal(water.some(r=>x>r.min[0]&&x<r.max[0]&&z>r.min[1]&&z<r.max[1]),!owns);
  }
});
function fixture(sport:Sport,random=()=>.5){
  const pool=entrants(freshLife(),sport),n=sport==='football'?5:sport==='basketball'?3:1;
  const team=pool.slice(0,n);team[0]={...team[0],rating:50,traits:[3,3,3,3,3,3]};
  return new SportsMatch(sport,team,pool.slice(n,n+(sport==='swim'?5:n)),random);
}
test('first four finishes across sports train, every finish pays; settlement is idempotent',()=>{
  const life=freshLife(),coins=life.coins;let earned=0;
  for(let i=1;i<=20;i++){
    const sport=disciplines[i%5];
    earned+=reward(sport,2);const r=settleSport(life,i,sport,2,'2026-11-01');assert.ok(r);
    assert.equal(settleSport(life,i,sport,2,'2026-11-01'),null);
  }
  assert.equal(life.coins,coins+earned);assert.equal(life.earnedShells,coins+earned);
  assert.equal(sportsLog(life).ability,54);
  for(let d=2;d<=9;d++)for(let i=0;i<4;i++)settleSport(life,sportsLog(life).matches+1,'tennis',1,'d'+d);
  assert.equal(sportsLog(life).ability,86);
  for(let i=0;i<4;i++)assert.equal(settleSport(life,sportsLog(life).matches+1,'swim',6,'d14')?.after,87+i);
  for(let i=0;i<10;i++)settleSport(life,sportsLog(life).matches+1,'football',1,'future'+i);
  assert.equal(sportsLog(life).ability,95);assert.equal(trainingFactors(90).speed,1.12);
});
test('sports parcel is stable for upgraded saves and excludes purchase candidates',()=>{
  const life=freshLife(),tiles=life.home!.expansions;
  tiles.push({id:'exp-e-s',gx:1,gz:0,theme:'jiangnan'} as any);
  const site=bindSportSite(tiles);assert.equal(site,2);const [r]=sportLand(tiles);
  assert.equal(r.minX,71);assert.equal(r.maxX-r.minX,160);
  assert.ok(computeDynamicFrontier(tiles,[80,60],100).every(t=>t.gx<site||t.gx>=site+4||t.gz<0||t.gz>1));
  assert.equal(bindSportSite(tiles,site),site);
});
test('each discipline has a specialist at 89 and enough distinct visitors even without pets',()=>{
  for(const sport of disciplines){
    const pool=entrants(freshLife(),sport);assert.equal(Math.max(...pool.map(a=>a.rating)),89);
    assert.ok(pool.length>=(sport==='football'?9:sport==='swim'?5:2));
  }
});
test('swimmers touch both walls, wait for player and award last place',()=>{
  const m=fixture('swim');for(let i=0;i<3600;i++)m.update(1/60,rest);
  assert.equal(m.rank,0);assert.ok(m.players.slice(1).every(p=>p.finish));
  m.action(0,true,rest);
  for(let i=0;i<1600;i++)m.update(1/60,{...rest,held:true});
  assert.equal(m.players[0].distance,25);m.action(0,true,rest);
  for(let i=0;i<1600&&!m.rank;i++)m.update(1/60,{...rest,held:true});
  assert.equal(m.rank,6);assert.equal(reward('swim',m.rank),3);
});
test('soccer counts whole-ball goals and distinguishes corner and goal kicks',()=>{
  const m=fixture('football');m.waiting=0;
  const cross=(z:number,hitter:number)=>{
    m.owner=-1;m.lastHit=hitter;m.ball={x:52.49,z,y:.2};
    m.flight={from:{x:52.49,z},to:{x:53,z},height:.1,endY:.2,startY:.2,duration:.08,age:0,kind:'shot',hitter,serve:false};
    for(let i=0;i<10&&m.flight;i++)m.update(1/60,rest);
  };
  cross(0,0);assert.equal(m.score[0],1);
  m.waiting=0;cross(8,0);assert.match(m.message,/球门球/);
  m.waiting=0;cross(-8,5);assert.match(m.message,/角球/);
});
test('basketball scores from the release spot only after the ball descends through the net',()=>{
  for(const [x,z,value] of [[5,0,3],[12.425,6.7,3],[13.95,6.59,2],[5.675,0,2],[11,0,2]]){
    const m=fixture('basketball',()=>.01);m.waiting=0;m.cleared=false;
    m.action(1,false,rest);assert.equal(m.flight,null);
    m.players.slice(3).forEach(p=>Object.assign(p,{x:1,z:-7}));
    Object.assign(m.players[0],{x,z});m.cleared=true;m.action(1,false,rest);
    const shot=m.flight! as NonNullable<SportsMatch['flight']>;
    assert.ok(shot.duration>=1.25);
    let peak=0;
    while(m.flight===shot){m.update(1/60,rest);peak=Math.max(peak,m.ball.y);}
    assert.ok(peak>3.5);assert.equal(m.ball.y,3.05);assert.deepEqual(m.score,[0,0]);
    assert.equal((m.flight as SportsMatch['flight'])?.kind,'netDrop');
    for(let i=0;i<25;i++)m.update(1/60,rest);
    assert.deepEqual(m.score,[value,0]);assert.deepEqual(m.made,[1,0]);
  }
});
test('open close shots beat deep and contested attempts across identical release samples',()=>{
  function makes(x:number,guarded:boolean,charge:number){
    let count=0;
    for(let i=0;i<100;i++){
      const m=fixture('basketball',()=>(i+.5)/100);m.waiting=0;m.players[0].x=x;
      for(const defender of m.players.slice(3))Object.assign(defender,{x:guarded?x:1,z:guarded?.8:7});
      m.action(charge,false,rest);
      const target=m.flight!.to;
      if(Math.hypot(target.x-12.425,target.z)<.1)count++;
    }
    return count;
  }
  const close=makes(10,false,1),deep=makes(5,false,1),covered=makes(5,true,1);
  assert.ok(close<90&&close>deep+20&&deep>covered+10&&covered>0);
  assert.equal(makes(10,false,.5),close);
});
test('both teams can miss and recover a live rim rebound',()=>{
  for(const shooter of [0,3]){
    const m=fixture('basketball',()=>.99);m.waiting=0;
    if(shooter===0)m.action(.8,false,rest);
    else{
      m.owner=shooter;m.players[shooter].x=8;
      for(let i=0;i<180&&!m.flight;i++)m.update(1/60,rest);
    }
    assert.equal(m.flight?.hitter,shooter);
    while(m.flight?.kind==='shot')m.update(1/60,rest);
    assert.equal(m.flight?.kind,'rebound');assert.deepEqual(m.score,[0,0]);
    for(let i=0;i<240&&m.owner<0;i++)m.update(1/60,rest);
    assert.ok(m.owner>=0);assert.deepEqual(m.made,[0,0]);
  }
});
test('football and basketball leave time to choose an opening pass',()=>{
  for(const sport of ['football','basketball'] as const){
    const m=fixture(sport,()=>0);m.waiting=0;
    for(let i=0;i<200;i++)m.update(1/60,rest);
    assert.equal(m.owner,0);m.action(.05,false,rest);assert.equal(m.flight?.kind,'pass');
  }
});
test('one early swing can return a legal tennis serve after the bounce and a badminton serve before landing',()=>{
  for(const sport of ['tennis','badminton'] as const){
    const m=fixture(sport);m.waiting=0;
    // Lose the opening point to see a real opposing serve.
    do{
      m.action(.3,false,rest);assert.ok(m.flight);m.flight.to.z=30;
      while(m.flight)m.update(1/60,rest);
      m.waiting=0;
    }while(m.owner===0);
    while(!m.flight)m.update(1/60,rest);
    const incoming=m.flight;assert.ok(incoming.duration>=1.6);
    m.action(.2,false,rest);
    let bounced=false;
    for(let i=0;i<400&&m.flight&&m.flight.hitter!==0;i++){
      const dx=m.flight.to.x-m.players[0].x,dz=m.flight.to.z-m.players[0].z,len=Math.max(.1,Math.hypot(dx,dz));
      m.update(1/60,{...rest,dx:dx/len,dz:dz/len});bounced ||= m.flight?.kind==='bounce';
    }
    assert.equal(bounced,sport==='tennis');assert.equal(m.flight?.hitter,0);
  }
});
test('tennis first serve fault replays, second fault scores; badminton uses one landing',()=>{
  for(const sport of ['tennis','badminton'] as const){
    const m=fixture(sport);m.waiting=0;
    const fault=()=>{m.action(.3,false,rest);assert.ok(m.flight);m.flight!.to.z=30;for(let i=0;i<2000&&m.flight;i++)m.update(1/60,rest);};
    fault();if(sport==='tennis'){assert.deepEqual(m.score,[0,0]);assert.ok(m.fault);m.waiting=0;fault();}
    assert.deepEqual(m.score,[0,1]);
  }
});
test('badminton differentiates clear, drive, drop, jump smash and dive save without 1.6s rally clamp',()=>{
  const setupIncoming=(x:number,y:number,age=.3,dur=1.2)=>{
    const m=fixture('badminton',()=>.5);m.waiting=0;m.owner=-1;m.ball={x,y,z:0};
    m.flight={from:{x:4,z:0},to:{x,z:0},height:1.5,startY:1.8,endY:0,duration:dur,age,kind:'rally',hitter:1,serve:false};
    return m;
  };
  // Clear (back court tap F) vs Drive (charged F)
  const mc=setupIncoming(-4.5,1.4);mc.players[0].x=-4.5;mc.players[0].z=0;
  mc.action(.05,false,rest);
  const clearF=mc.flight!;assert.equal(clearF.shotKind,'clear');assert.ok(clearF.duration>1.1&&clearF.height>2.8);

  const md=setupIncoming(-3.0,1.4);md.players[0].x=-3.0;md.players[0].z=0;
  md.action(.6,false,{dx:1,dz:.3,held:false});
  const driveF=md.flight!;assert.equal(driveF.shotKind,'drive');assert.ok(driveF.duration<1.0&&driveF.height<clearF.height);

  // Drop (at net press Space)
  const mdrop=setupIncoming(-1.5,1.0);mdrop.players[0].x=-1.5;mdrop.players[0].z=0;
  mdrop.action(0,true,{dx:0,dz:.5,held:false});
  const dropF=mdrop.flight!;assert.equal(dropF.shotKind,'drop');assert.ok(dropF.to.x<2.6&&dropF.duration<1.0);

  // Jump smash (mid/back court press Space)
  const ms=setupIncoming(-3.5,1.7);ms.players[0].x=-3.5;ms.players[0].z=0;
  ms.action(0,true,{dx:1,dz:-.6,held:false});
  const smashF=ms.flight!;assert.equal(smashF.shotKind,'smash');
  assert.ok(ms.players[0].lift>0&&smashF.duration<.65&&smashF.to.x>clearF.to.x*.4);

  // Dive save when ball is late and outside regular reach
  const mdive=setupIncoming(-4.8,.75,.82,1.1);mdive.players[0].x=-2.1;mdive.players[0].z=0;
  mdive.action(0,true,rest);
  assert.equal(mdive.flight?.shotKind,'dive');assert.ok(mdive.players[0].dive>0);
});
test('badminton opponent can be beaten cleanly by jump smash or drop when out of position',()=>{
  const m=fixture('badminton',()=>.5);m.waiting=0;m.owner=-1;
  // Opponent starts deep back-right; player hits a front-left drop shot.
  m.players[1].x=6.1;m.players[1].z=2.1;
  m.players[0].x=-1.4;m.players[0].z=0;m.ball={x:-1.4,y:1.05,z:0};
  m.flight={from:{x:6.1,z:2.1},to:{x:-1.4,z:0},height:2.4,startY:1.2,endY:0,duration:1.4,age:.9,kind:'rally',hitter:1,serve:false};
  m.action(0,true,{dx:-1,dz:-.9,held:false});
  assert.equal(m.flight?.shotKind,'drop');
  for(let i=0;i<180&&m.flight;i++)m.update(1/60,rest);
  assert.deepEqual(m.score,[1,0]);assert.equal(m.winners,1);
});
test('tennis rally shots vary bounce height and duration by shot kind',()=>{
  const m=fixture('tennis',()=>.5);m.waiting=0;m.owner=-1;
  m.players[0].x=-3.0;m.players[0].z=0;m.ball={x:-3.0,y:1.0,z:0};
  m.flight={from:{x:8,z:0},to:{x:-3.0,z:0},height:1.4,startY:1.1,endY:0,duration:1.1,age:.9,kind:'rally',hitter:1,serve:false};
  m.action(0,true,rest);
  assert.equal(m.flight?.shotKind,'drop');assert.ok(m.flight!.duration<1.1);
  while(m.flight?.kind==='rally')m.update(1/60,rest);
  assert.equal(m.flight?.kind,'bounce');assert.ok(m.flight!.duration<.75&&m.flight!.height<.7);
});
test('basketball and football support active steal/tackle and grounded dribble sprint',()=>{
  const mb=fixture('basketball',()=>.5);mb.waiting=0;mb.players[0].cool=0;
  // Holding ball + Space boosts without floating jump
  mb.action(0,true,rest);
  assert.ok(mb.players[0].boost>0);assert.equal(mb.players[0].lift,0);
  // Opponent holds ball nearby + player presses F -> immediate steal
  mb.owner=3;mb.players[0].cool=0;mb.players[3].x=4.5;mb.players[3].z=0;mb.players[0].x=3.7;mb.players[0].z=0;
  mb.action(.05,false,{dx:1,dz:0,held:false});
  assert.equal(mb.owner,0);

  const mf=fixture('football',()=>.5);mf.waiting=0;
  mf.owner=5;mf.players[0].cool=0;mf.players[5].x=2;mf.players[5].z=0;mf.players[0].x=1.0;mf.players[0].z=0;
  mf.action(.05,false,{dx:1,dz:0,held:false});
  assert.equal(mf.owner,0);
});
