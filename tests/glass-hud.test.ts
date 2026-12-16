import test from 'node:test';
import assert from 'node:assert/strict';
import {icon,keycap,skillArt} from '../src/ui/action-art';
import {SKILL_KITS,LEGACY_SKILL_KITS} from '../src/slime/skills';
import {SpellPress,CHANNEL_DELAY_MS} from '../src/magic/spell-controls';

test('all 18 current abilities have distinct artwork and moved slots retain their motifs',()=>{
  const glyphs=SKILL_KITS.flatMap(kit=>Object.values(kit).map(s=>icon(skillArt(s.name))));
  assert.equal(new Set(glyphs).size,18);
  assert.equal(skillArt(LEGACY_SKILL_KITS[1].R.name),skillArt(SKILL_KITS[1].Q.name));
  assert.equal(skillArt(LEGACY_SKILL_KITS[1].Q.name),skillArt(SKILL_KITS[1].R.name));
  assert.equal(skillArt('妮儿 · 落钟印'),'bell');
  assert.equal(skillArt('糯糯 · 花谱'),'flower');
  assert.notEqual(icon('burst'),icon('tide'));
  assert.notEqual(keycap('LMB'),keycap('RMB'));
});
test('reading the charge arc never fires the spell and cancellation resets it',()=>{
  const cast=new SpellPress(()=>assert.fail(),()=>assert.fail());
  cast.begin(2,1,500);
  assert.equal(cast.progress(500+CHANNEL_DELAY_MS/2),.5);
  assert.equal(cast.progress(500+2*CHANNEL_DELAY_MS),1);
  cast.cancel(2);
  assert.equal(cast.progress(1000),0);
});
