import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {species,bosses,readBook,mergeBook,finish,discover,cycle,xp,raise,essence} from '../src/invasion/book';
import {beijingDay} from '../src/life/clock';
test('incursion calendar, discovery, manual capture, replay and upgrade caps',()=>{
  const book=readBook(null);
  discover(book,'mantis');
  assert.equal(book.pages.hopper!.level,0);assert.equal(book.pages.mantis!.level,0);
  const d=beijingDay(Date.parse('2026-12-11T15:59:59Z'));
  assert.equal(d,'2026-12-11');assert.notEqual(cycle(d),cycle('2026-12-12'));
  assert.ok(finish(book,'mantis',d,34));assert.ok(!finish(book,'mantis',d,32));
  assert.equal(book.pages.mantis!.best,32000);assert.equal(xp(book),30);assert.equal(book.chosen,undefined);
  for(let i=0;i<3;i++)assert.ok(raise(book,'mantis'));
  assert.ok(!raise(book,'mantis'));assert.equal(xp(book),0);
  for(let i=12;i<=20;i++)finish(book,'mantis','2026-12-'+i,40);
  for(let i=0;i<40;i++)raise(book,'mantis');
  assert.equal(book.pages.mantis!.level,30);assert.equal(essence(book.pages.mantis),1);
  assert.equal(book.pages.hopper!.level,0);assert.equal(book.pages.moth!.level,0);
});
test('same day rewards merge once and summoned state cannot persist',()=>{
  const a=readBook({chosen:'hopper',summoned:true}),b=readBook({});
  assert.equal(a.chosen,undefined);assert.ok(!('summoned' in a));
  for(const k of [a,b])finish(k,'io','2026-12-12',26);
  raise(a,'io');finish(b,'jinan','2026-12-12',67);
  const c=mergeBook(a,b);assert.equal(xp(c),50);assert.equal(c.pages.io!.level,2);
  assert.deepEqual(mergeBook(c,c),c);
});
test('pilot GLBs include animated skins, named tracks, and reduced distance meshes',()=>{
  for(const k of species){
    const major=bosses.some(id=>k===id);
    let previous=Infinity;
    for(const suffix of major?['','-mid','-far']:['','-far']){
      const buf=fs.readFileSync('public/models/invasion/'+k+suffix+'.glb');
      const gltf=JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)).toString());
      assert.ok(gltf.skins[0].joints.length>=(major?24:12),k);
      assert.ok(gltf.animations.length>=(major?16:9));
      for(const name of ['Idle','Walk','Run','E','Down','Hit'])assert.ok(gltf.animations.some(a=>a.name===name));
      const tris=gltf.meshes[0].primitives.reduce((n,m)=>n+gltf.accessors[m.indices].count/3,0);
      assert.ok(tris<previous);previous=tris;
    }
  }
});
test('roster reserves all territories and pairs the twelve biomes',()=>{
 const sections=fs.readFileSync('tasks/cards/invasion/roster.md','utf8').split('```');
 const rows=sections[1].trim().split(/\r?\n/),scouts=sections[3].trim().split(/\r?\n/);
 assert.equal(new Set(rows.map(r=>r.split(' ')[0])).size,79);
 assert.equal(new Set([...rows,...scouts].map(r=>r.split(' ')[1])).size,103);
 assert.equal(new Set(scouts.map(r=>r.split(' ')[0])).size,12);
});
