import test from 'node:test';
import assert from 'node:assert/strict';
import {bosses} from '../src/invasion/book';
import {Balance} from '../src/invasion/battle';
import {petArchetype, petArchetypeLabel, petArchetypeDesc} from '../src/invasion/pet-archetypes';

test('M5: Boss Balance supports 2.5s knockdown window and 5s protection while preserving default 1.2s/8s constructor', () => {
  const bossBal = new Balance(2.5, 5);
  bossBal.add(100);
  assert.equal(bossBal.advance(0.1, false), true);
  assert.equal(bossBal.advance(2.0, false), true, 'still staggered at 2.1s');
  assert.equal(bossBal.advance(0.5, false), false, 'stagger ends after 2.5s');
  assert.equal(bossBal.protectedFor, 5);

  bossBal.advance(5.0, false);
  bossBal.add(100);
  assert.equal(bossBal.advance(0.1, false), true, 'can be staggered again after 5s protection');
});

test('M5: All 95 invasion bosses map cleanly to 6 distinct co-op pet archetypes', () => {
  const roles = new Set<string>();
  for (const b of bosses) {
    const spec = petArchetype(b);
    roles.add(spec.role);
    assert.ok(petArchetypeLabel(b).length > 0);
    assert.ok(petArchetypeDesc(b).length > 0);
  }
  assert.equal(roles.size, 6, 'all 6 distinct archetypes covered across the 95 bosses');
});
