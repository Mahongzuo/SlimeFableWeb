import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import * as T from 'three';
import {people,personById,loadStory} from '../content/people/index';
import {inspectCard} from '../content/people/validate';
import {createPersonModel} from '../src/home/people/model';
import {compileCards,type AuthorCard} from '../scripts/qa-history-people-cards';

test('the runtime manifest and conversation packs match the individual authored cards',()=>{
  const root=new URL('../content/people/',import.meta.url),dir=new URL('cards/',root);
  const cards=readdirSync(dir).filter(f=>f.endsWith('.json')).map(file=>{
    const c=JSON.parse(readFileSync(new URL(file,dir),'utf8')) as AuthorCard;
    assert.equal(file,c.id+'.json');return c;
  });
  for(const [file,source] of compileCards(cards)){
    assert.equal(readFileSync(new URL(file,root),'utf8').replaceAll('\r\n','\n'),source,file+' requires the card compiler');
  }
});

test('historical casting covers three islands with at least the first eight unique and sourced entries each',async()=>{
  assert.ok(people.length>=24);assert.equal(personById.size,people.length);
  for(const island of ['cangque','four-harbors','atlantis'])assert.ok(people.filter(p=>p.island===island).length>=8);
  for(const p of people){
    const story=await loadStory(p.id);assert.deepEqual(inspectCard(p,story),[],p.id);
    assert.ok(existsSync(new URL('../content/people/portraits/'+p.id+'.webp',import.meta.url)));
    assert.equal(new Set(story.topics.map(t=>t.title)).size,story.topics.length);
  }
  await assert.rejects(loadStory('retired-invalid-id'));
});

test('body is one skinned draw with independent skeletons, the unskinned distance mesh has fewer triangles',()=>{
  for(const p of people){
    const first=createPersonModel(p),second=createPersonModel(p),far=createPersonModel(p,'far');
    const meshes=(g:T.Group)=>{const result:T.Mesh[]=[];g.traverse(o=>{if(o instanceof T.Mesh)result.push(o);});return result;};
    const near=meshes(first.group),other=meshes(second.group),lod=meshes(far.group);
    assert.ok(near.length<=2);assert.equal(lod.length,1);
    assert.ok(near[0] instanceof T.SkinnedMesh && other[0] instanceof T.SkinnedMesh);
    assert.ok(!(lod[0] instanceof T.SkinnedMesh));
    assert.equal(near[0].geometry,other[0].geometry);assert.notEqual(near[0].skeleton,other[0].skeleton);
    assert.ok(near[0].geometry.index!.count>lod[0].geometry.index!.count*2,p.id);
    for(const action of ['idle','talk','run','walk','swim','sit','push','fish','cast','hit','bow','kick','swing','throw']){
      first.pose(action,.46);first.group.updateMatrixWorld(true);
      const grip=first.hand.getWorldPosition(new T.Vector3());assert.ok(grip.toArray().every(Number.isFinite));
    }
    const gear=near[1];if(gear)assert.equal(gear.visible,false);
    first.pose('idle',.2,false);if(gear)assert.equal(gear.visible,false);
    let released=0;near[0].geometry.addEventListener('dispose',()=>released++);
    first.dispose();first.dispose();assert.equal(released,0);second.dispose();assert.equal(released,1);far.dispose();
  }
});

test('batch validation rejects incompatible hair, lost grip and missing citations',async()=>{
  const p=structuredClone(personById.get('einstein')!);
  p.look.cap='scholar';p.look.hand='invalid' as 'left';
  const s=structuredClone(await loadStory(p.id));s.topics[0].source='';
  assert.equal(inspectCard(p,s).length,3);
});

test('alternate grips and a sheathed prop use the same activity attachment as the starter cast',()=>{
  const base=personById.get('zhang-heng')!;
  const p={...base,id:'fixture-left',look:{...base.look,tool:'sheathed-sword' as const,hand:'left' as const}};
  const person=createPersonModel(p);
  assert.equal(person.hand.parent?.name,'leftHand');
  const prop=person.hand.children[0];assert.ok(prop);
  person.pose('cast',.4);assert.ok(!prop.visible);
  person.pose('idle',.4);assert.ok(prop.visible);
  person.hand.add(new T.Group());person.pose('idle',.4);assert.ok(!prop.visible);
  person.dispose();
});

test('3,000 single-file author cards compile into bounded eight-person lazy packs',()=>{
  const template=JSON.parse(readFileSync(new URL('../content/people/cards/einstein.json',import.meta.url),'utf8')) as AuthorCard;
  const many=Array.from({length:3000},(_,i)=>({...template,id:'sample-'+i,order:i}));
  const files=compileCards(many),index=files.get('catalog.generated.ts')!;
  assert.ok(!index.includes(template.story.intro));
  assert.equal(files.size-1,375);
  for(const [file,content] of files)if(file.startsWith('stories/'))assert.equal(content.split('"intro":').length-1,8);
  assert.throws(()=>compileCards([template,template]),/重复人物/);
  const bad={...template,look:{...template.look,tool:'missing'}} as unknown as AuthorCard;
  assert.throws(()=>compileCards([bad]),/未登记部件/);
});
