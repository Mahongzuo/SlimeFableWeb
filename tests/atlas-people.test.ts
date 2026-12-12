import test from 'node:test';
import {workers} from '../content/workshops';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {atlasProfiles, type AtlasTopic} from '../content/people/atlas';
import {people, personById} from '../content/people';
import {regions} from '../src/world-atlas/core/catalog';
import {freshSave, mergeSaveData, migrateAndSanitizeSave} from '../src/game/save-codec';
import {journal, meetAtlasPerson, meetPerson} from '../src/life/people';
import {codexOverview} from '../src/life/codex';

test('five visitors per playable region have individual bilingual speech, art, fitted heads and three topics',()=>{
  assert.equal(regions.length,40);
  assert.equal(atlasProfiles.length,200);
  for(const key of ['id','zh','en'] as const)assert.equal(new Set(atlasProfiles.map(p=>p[key])).size,200);
  const spoken=new Set<string>();
  const base=new URL('../content/people/atlas/',import.meta.url);
  for(const region of regions){
    const slug=region.id.split('/').pop()!;
    const group=atlasProfiles.filter(p=>p.region===slug);
    assert.equal(group.length,5,slug);
    const stories:Record<string,AtlasTopic[]>=JSON.parse(readFileSync(new URL('stories/'+slug+'.json',base),'utf8'));
    for(const p of group){
      assert.equal(personById.has(p.id),p.old,p.id);
      assert.equal(p.greeting.length,2);
      for(const line of p.greeting){assert.ok(line.length>6 && !spoken.has(line),p.id);spoken.add(line);}
      for(const dir of ['portraits','thumbs','heads']){
        const img=readFileSync(new URL(dir+'/'+p.id+'.webp',base));
        assert.equal(img.toString('ascii',8,12),'WEBP',p.id);
      }
      assert.equal(statSync(new URL('heads/'+p.id+'.bin',base)).size,57*81*3*2,p.id);
      assert.equal(stories[p.id].length,3,p.id);
      for(const t of stories[p.id]){
        assert.ok(t.title.length===2 && t.title.every(Boolean) && t.text.length===2 && t.text.every(Boolean),p.id);
      }
    }
  }
});

test('atlas meetings share historic IDs, pay once, and preserve local encounters when reloading and merging',()=>{
  const known=atlasProfiles.find(p=>p.old)!.id, newcomer=atlasProfiles.find(p=>!p.old)!.id;
  const old=freshSave(), fresh=freshSave();
  assert.equal(meetPerson(old.life,known,'2026-12-10'),true);
  const earned=old.life.coins;
  assert.equal(meetAtlasPerson(old.life,known,'2026-12-11'),false);
  assert.equal(old.life.coins,earned);
  assert.equal(journal(old.life).known[known].date,'2026-12-10');
  const before=fresh.life.coins;
  assert.equal(meetAtlasPerson(fresh.life,newcomer,'2026-12-11'),true);
  assert.equal(meetAtlasPerson(fresh.life,newcomer,'2026-12-12'),false);
  assert.equal(fresh.life.coins,before+3);
  const restored=migrateAndSanitizeSave(JSON.parse(JSON.stringify(fresh))).data;
  const merged=mergeSaveData(old,restored);
  assert.deepEqual(Object.keys(journal(merged.life).known).sort(),[known,newcomer].sort());
  assert.equal(merged.life.records['atlas-guest-'+known],1);
  assert.equal(merged.life.records['atlas-guest-'+newcomer],1);
  assert.equal(codexOverview(merged).categories.find(c=>c.id==='people')!.total,
    new Set([...people,...atlasProfiles,...workers].map(p=>p.id)).size);
});
