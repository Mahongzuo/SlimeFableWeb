import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Attention,Seen,mark,progress} from '../src/home/animal-play/notes';
import {Track} from '../src/home/animal-play/rules';

test('the ripple points to a join on the approach, not a distant first footprint',()=>{
  const path=new Track(.25,180);
  for(let i=0;i<=24;i++)path.add([0,0,i/2]);
  for(let i=1;i<=10;i++)path.add([i/2,0,12]);
  for(let i=1;i<=10;i++)path.add([5,0,12-i/2]);
  for(let i=1;i<=7;i++)path.add([5-i/2,0,7]);
  assert.deepEqual(path.points[path.joinIndex(2.6)],[0,0,7]);
  assert.equal(path.closeLoop(),false);
  path.add([.48,0,7]);assert.ok(path.closeLoop());
  assert.deepEqual(path.points[0],[0,0,7]);
  path.reset();
  for(let i=0;i<50;i++)path.add([0,0,Math.min(i,49-i)/2]);
  assert.equal(path.joinIndex(2.6),-1);
});

test('walking by, turning away and waiting for a model never spend the scene',()=>{
  const a=new Attention();
  for(let i=0;i<50;i++){
    assert.equal(a.observe('cat',.33,0,false,true),0);
    a.clear();
  }
  assert.equal(a.observe('ice',2,0,false,false),0);
  assert.equal(a.observe('cat',.1,0,false,true),0);
  assert.equal(a.observe('cat',1,0,false,true),Seen.show);
});

test('the same save never invites twice even after a restart or a day change',()=>{
  const records:Record<string,number>={};
  for(const id of ['bath','cat','lights','ice'] as const){
    const a=new Attention();
    assert.equal(a.observe(id,1.1,progress(records,id),false,true),Seen.show);
    assert.ok(mark(records,id,Seen.show));
    assert.equal(mark(records,id,Seen.show),false);
    for(let i=0;i<4;i++){
      const restored=JSON.parse(JSON.stringify(records)),b=new Attention();
      for(let j=0;j<50;j++)assert.equal(b.observe(id,.25,progress(restored,id),false,true),0);
    }
    assert.equal(a.observe(id,.5,Seen.show,true,true),0);
    assert.equal(a.observe(id,.5,Seen.show,true,true),Seen.hint);
    mark(records,id,Seen.hint);
    for(let i=0;i<40;i++)assert.equal(a.observe(id,.2,progress(records,id),true,true),0);
    assert.equal(progress(records,id),3);
  }
  assert.equal(progress({},'bath'),0);
});

test('missteps must be near each other, learned scenes stay quiet',()=>{
  const a=new Attention();
  assert.equal(a.observe('ice',.5,Seen.show,true,true),0);
  assert.equal(a.observe('ice',7,Seen.show,true,true),0);
  for(let i=0;i<100;i++)assert.equal(a.observe('ice',.1,Seen.played,true,true),0);
  assert.equal(new Attention().observe('lights',3,Seen.started,false,true),0);
  const r={};
  mark(r,'lights',Seen.secret|Seen.played);
  mark(r,'lights',Seen.started);
  assert.equal(progress(r,'lights'),Seen.started|Seen.secret|Seen.played);
});
