import test from 'node:test';
import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Mesh,MeshStandardMaterial} from 'three';
import {people} from '../content/people';
import {atlasProfiles} from '../content/people/atlas';
import {activity,areaCast,outerAreas,workers,degree,actor,featured} from '../content/workshops';
import {islandWorksites,workRoutes} from '../content/workshops/routes';
import {pockets} from '../src/workshops/field';
import {makeDevice} from '../src/workshops/device';
import {finishStep,meetWorker,stageOf} from '../src/workshops/progress';
import {freshSave,mergeSaveData,migrateAndSanitizeSave} from '../src/game/save-codec';

test('each scheduled site has operable models, bilingual work and a new historic identity',()=>{
  assert.equal(workers.length,144);
  const old=new Set([...people.map(p=>p.name),...atlasProfiles.flatMap(p=>[p.zh,p.en])]);
  for(const k of ['id','zh','en'] as const)assert.equal(new Set(workers.map(p=>p[k])).size,144);
  assert.equal(workers.filter(p=>featured.has(p.work)).length,8);
  const areas=new Set(workers.map(p=>p.region));assert.equal(areas.size,43);
  let devices=0,residents=0;
  for(const area of areas){
    const sites=pockets(area);assert.equal(sites.length,outerAreas.includes(area)?8:4);
    assert.ok(workRoutes[area]?.path.length>1,area);
    if(outerAreas.includes(area)){
      const positions=Object.values(islandWorksites[area]).flatMap(row=>Object.values(row));
      assert.equal(positions.length,32);
      for(const [i,p] of positions.entries()){
        assert.ok(p.every(Number.isFinite));assert.ok(positions.slice(0,i).every(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>.85),area);
      }
    }
    const count=sites.reduce((n,s)=>n+s.count,0);assert.equal(count,outerAreas.includes(area)?24:8);
    devices+=count;residents+=sites.filter(s=>s.staffed).length;
    assert.equal(areaCast(area).length,outerAreas.includes(area)?8:3);
    for(const s of sites)for(let i=0;i<s.count;i++){
      const d=makeDevice(s.worker,i);
      const moving=d.root.children[1];moving.updateMatrix();const before=moving.matrix.clone();d.set(.96,true);moving.updateMatrix();
      assert.ok(!before.equals(moving.matrix));
      d.root.traverse(o=>{if(o instanceof Mesh){assert.ok(o.material instanceof MeshStandardMaterial);assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite));}});
      d.dispose();
    }
  }
  assert.equal(devices,392);assert.equal(residents,144);
  for(const p of workers){
    assert.ok(!old.has(p.zh)&&!old.has(p.en));assert.match(p.source,/^https:/);
    const path='content/workshops/';
    const face=readFileSync(path+'portraits/'+p.id+'.webp');assert.equal(face.subarray(8,12).toString(),'WEBP');
    assert.equal(statSync(path+'heads/'+p.id+'.bin').size,57*81*3*2);assert.ok(statSync(path+'heads/'+p.id+'.webp').size>1000);
    assert.ok(activity(p).steps.length===3&&activity(p).steps.every(line=>line.length===2&&line.every(Boolean)));assert.ok(actor(p).look.tool);
  }
});
test('first work, later meeting, replay, save and concurrent wallet reconciliation',()=>{
  for(const p of workers){
    const base=freshSave(),a=structuredClone(base),b=structuredClone(base);
    assert.equal(finishStep(a.life,p,2),0);assert.equal(stageOf(a.life,p),0);
    finishStep(a.life,p,0);assert.equal(stageOf(a.life,p),1);
    finishStep(a.life,p,0);assert.equal(stageOf(a.life,p),1);
    assert.ok(meetWorker(b.life,p));assert.ok(!meetWorker(b.life,p));
    const c=mergeSaveData(a,b);assert.equal(c.life.coins,3);assert.ok(c.life.people?.known[p.id]);
    finishStep(c.life,p,1);assert.equal(finishStep(c.life,p,2),degree(p));
    assert.equal(finishStep(c.life,p,2),0);
    const loaded=migrateAndSanitizeSave(JSON.parse(JSON.stringify(c))).data;
    for(const result of [mergeSaveData(b,loaded),mergeSaveData(loaded,c),mergeSaveData(base,loaded)]){
      assert.equal(stageOf(result.life,p),3);assert.equal(result.life.coins,3+degree(p));assert.ok(result.life.people?.known[p.id]);
    }
  }
});
