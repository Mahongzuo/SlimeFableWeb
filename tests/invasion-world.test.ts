import test from 'node:test';
import assert from 'node:assert/strict';
import {planets} from '../src/star/catalog';
import {regions} from '../src/world-atlas/core/catalog';
import {residents,regionOf,guestOf,featured,bosses,broods,species,readBook,finish,mergeBook,xp,raise} from '../src/invasion/book';
import {designs} from '../src/invasion/catalogue';
import {places} from '../src/invasion/places';
test('all fixed incursions and offshore habitats have distinct bosses and a pair of ecological scouts',()=>{
 const expected=['mantis','cangque','atlantis','four-harbors','crystal-palace','cliff-house',...planets.map(p=>p.id),...regions.map(r=>r.id.split('/').pop()!),'sandbar','cape','atoll'];
 assert.equal(expected.length,79);
 assert.deepEqual([...residents].sort(),expected.sort());
 assert.deepEqual(Object.keys(places).sort(),expected);
 assert.equal(species.length,119);
 const scouts=new Set<string>();
 for(const b of bosses){
    assert.equal(new Set(broods[b]).size,2);
    for(const s of broods[b])scouts.add(s);
    assert.ok(places[regionOf(b)].every(Boolean));
 }
 assert.equal(scouts.size,24);
 assert.equal(Object.keys(designs).length,110);
 for(const d of Object.values(designs)){
    assert.ok(d.el>=0&&d.el<6&&d.action&&d.attack&&d.zh&&d.en);
    assert.ok(d.palette.every(c=>/^[0-9a-f]{6}$/.test(c)));
 }
});
test('all regions share scout records without granting duplicate pet levels or daily materials',()=>{
 const a=readBook(null),b=readBook(null);
 for(const id of bosses){
   for(const book of [a,b]){
     assert.ok(finish(book,id,'2026-12-12',62));
     assert.ok(!finish(book,id,'2026-12-12',55));
   }
   assert.ok(raise(a,id));
 }
 const saved=mergeBook(a,b);
 assert.equal(xp(saved),95*20);
 assert.equal(Object.keys(saved.pages).length,119);
 for(const id of bosses){
   assert.equal(saved.pages[id]?.level,2);
   assert.equal(saved.pages[id]?.best,55000);
   for(const s of broods[id])assert.equal(saved.pages[s]?.level,0);
 }
 assert.equal(saved.chosen,undefined);
});
test('sixteen visitors unlock locally, allow rematches, reset at midnight, and keep separate rewards',()=>{
 const save=readBook(null);
 const group:Record<string,number>={};
 for(const base of residents){
    const g=guestOf(base);if(!g)continue;
    const d='2026-12-12';
    assert.equal(regionOf(g),base);
    assert.equal(featured(save,base,d,g),base);
    assert.ok(finish(save,base,d,12));
    assert.equal(featured(save,base,d),g);
    assert.equal(featured(save,base,d,base),base);
    assert.ok(finish(save,g,d,20));
    assert.ok(!finish(save,g,d,18));
    assert.equal(featured(save,base,d),base);
    assert.equal(featured(save,base,d,g),g);
    assert.equal(featured(save,base,'2026-12-13',g),base);
    assert.deepEqual(broods[g],broods[base]);
    const family=designs[g as keyof typeof designs].body;
    group[family]=(group[family]??0)+1;
 }
 assert.equal(bosses.length,95);
 assert.deepEqual(group,{mammal:4,monster:4,reptile:4,person:4});
 assert.equal(xp(save),32*30);
});
