import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stableComposite } from '../scripts/atlas-lighting.mjs';

test('atlas AO reconstructs center, normals and spiral on the depth pixel rays', () => {
  const pipeline = readFileSync('src/world-atlas/series/world-slices/upstream/src/render/pipeline.js', 'utf8').replaceAll('\r', '');
  const adapted = stableComposite(pipeline, (s: string, a: string, b: string) => {
    assert.ok(s.includes(a));
    return s.replace(a, () => b);
  });
  const ao = adapted.slice(adapted.indexOf('const AO_FRAG'), adapted.indexOf('const AO_APPLY'));
  assert.match(ao, /textureSize\(tDepth, 0\)/);
  assert.match(ao, /clamp\(floor\(uv\*size\), vec2\(0\.0\), size-1\.0\) \+ 0\.5/);
  assert.match(ao, /viewPosAt\(center, textureLod\(tDepth, center,/);
  assert.match(ao, /origin = depthCenter\(vUv\)/);
  assert.match(ao, /viewPosAt\(origin, d\)/);
  assert.equal(ao.match(/posAt\(origin [+-]/g)?.length, 5);
  assert.doesNotMatch(ao, /textureLod\(tDepth, vUv/);
  assert.match(adapted, /this\.aoApply\.render\(r, this\.main\)/);
});
