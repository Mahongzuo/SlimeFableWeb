import test from 'node:test';
import assert from 'node:assert/strict';
import { dress, mix, templates, skin, hair } from '../src/world-atlas/models/wardrobe';
import { profiles, vehicle, supported, usa } from '../src/world-atlas/models/vehicle';
import * as T from 'three';
import { Geo } from '../src/world-atlas/series/world-slices/upstream/src/world/geo.js';
import { human } from '../src/world-atlas/models/person';
import { automobile } from '../src/world-atlas/models/vehicle';

test('五卷普通行人 500 人跨区重建，外观去重不计身份、连续颜色和缩放', () => {
  const outfits = new Set<string>(),
    local = new Set<string>();
  let repeatedNeighbours = 0;
  for (let i = 0; i < 500; i++) {
    const v = Math.floor(i / 100) + 1,
      area = Math.floor((i % 100) * 0.08);
    const sample = () => dress(mix(89933 + i), i % 2 ? 'man' : 'woman', v, area);
    const a = sample();
    assert.deepEqual(a, sample());
    const style = [a.hair, a.top, a.bottom, a.shoe, a.accessory, a.look].join('/');
    const group = v + '/' + area + '/' + style;
    repeatedNeighbours += Number(local.has(group));
    local.add(group);
    outfits.add(style + '/' + a.frame + '/' + a.face + '/' + a.dye);
    assert.ok(a.colors.every((c) => Number.isInteger(c) && c > 0 && c <= 0xffffff));
  }
  console.log({ people: 500, unique: outfits.size, repeatedNeighbours });
  assert.ok(500 - outfits.size < 5);
});
test('穿搭模板引用完整，人物体型、脸型、发型可到达', () => {
  assert.equal(templates.length, 120);
  assert.equal(new Set(templates.map((t) => t.join('/'))).size, 120);
  [52, 24, 16, 32, 24].forEach((n, i) => {
    const ids = new Set(templates.map((t) => t[i]));
    assert.equal(ids.size, n);
    for (let j = 0; j < n; j++) assert.ok(ids.has(j));
  });
  assert.equal(skin.length, 16);
  assert.equal(hair.length, 18);
  const people = Array.from({ length: 4000 }, (_, i) => dress(mix(i), i % 2 ? 'man' : 'woman'));
  for (const [key, count] of [
    ['hair', 48],
    ['face', 12],
    ['frame', 8],
  ] as const)
    assert.equal(new Set(people.map((p) => p[key])).size, count);
});
test('道路和轨道模型覆盖，稳定车型、尺寸、车漆及轮毂配置', () => {
  assert.ok(Object.keys(profiles).length >= 20);
  for (const key of [
    ...usa,
    ...Object.keys(profiles),
    'car',
    'camper',
    'safari',
    'rickshaw',
    'cart',
    'tractor',
    'farmtractor',
    'bullet_head',
    'bullet_car',
    'alpineloco',
    'alpinecar',
    'cablecar',
  ]) {
    assert.ok(supported(key));
    const model = vehicle(key, 903, 3, 4);
    assert.ok(model.length > 0 && model.height > 0 && model.width > 0);
    assert.deepEqual(model, vehicle(key, 903, 3, 4));
  }
  assert.ok(!supported('sailboat'));
});

function inspect(geo: T.BufferGeometry, label: string) {
  geo.computeBoundingBox();
  const bounds = geo.boundingBox!;
  assert.ok(Number.isFinite(bounds.max.length() + bounds.min.length()), label);
  assert.ok(bounds.min.y >= -0.055, label + ' contact ' + bounds.min.y);
  const count = geo.attributes.position.count;
  assert.equal(geo.attributes.normal.count, count);
  assert.equal(geo.attributes.aColor.count, count);
  assert.equal(geo.attributes.aMat.count, count);
  assert.ok(geo.index!.array.every((i) => i < count));
  geo.dispose();
  return geo.index!.count / 3;
}
test('500 名普通行人建模，检查四档曲面、脚底和三角形索引', () => {
  const counts = [0, 1, 2, 3].map(() => [] as number[]);
  for (let i = 0; i < 500; i++) {
    const p = dress(mix(89933 + i), i % 2 ? 'man' : 'woman', Math.floor(i / 100) + 1, Math.floor((i % 100) * 0.08));
    for (const lod of [0, 1, 2, 3]) {
      const count = inspect(human(new Geo(), p, lod, true), 'person ' + i + '/' + lod);
      counts[lod].push(count);
      if (lod) assert.ok(count < counts[lod - 1][i]);
    }
  }
  console.log(
    'people triangles',
    counts.map((list) => [Math.min(...list), Math.max(...list)]),
  );
});
test('24 款车各档几何可生成，轮轴顶点数一致', () => {
  const counts = [0, 1, 2, 3].map(() => [] as number[]);
  for (const key of Object.keys(profiles)) {
    for (const lod of [0, 1, 2, 3]) {
      const g = automobile(new Geo(), vehicle(key, 563), lod, T);
      assert.equal(g.attributes.axle.count, g.attributes.position.count);
      const count = inspect(g, key + '/' + lod);
      counts[lod].push(count);
      if (lod) assert.ok(count < counts[lod - 1].at(-1)!, key + '/' + lod);
    }
  }
  console.log(
    'vehicle triangles',
    counts.map((list) => [Math.min(...list), Math.max(...list)]),
  );
});
