import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBuilder, meshHash, toGeometry} from '../src/home/procgen/mesh-builder';
import {HOME_SPECIES, homeTree} from '../src/home/procgen/plants';
import {RNG} from '../src/home/procgen/math';

test('生成套件：同一种子两次生成的网格逐字节一致，不同种子不同', () => {
  for (const id of Object.keys(HOME_SPECIES) as (keyof typeof HOME_SPECIES)[]) {
    const a = homeTree(4242, HOME_SPECIES[id]), b = homeTree(4242, HOME_SPECIES[id]), c = homeTree(4243, HOME_SPECIES[id]);
    assert.equal(meshHash(a.leaves), meshHash(b.leaves));
    assert.equal(meshHash(a.branches), meshHash(b.branches));
    assert.notEqual(meshHash(a.leaves), meshHash(c.leaves));
  }
  const r = RNG(7), s = RNG(7);
  for (let i = 0; i < 8; i++) assert.equal(r(), s());
});

test('生成套件：倒角盒面朝外，法线为单位长度，索引不越界', () => {
  const mb = new MeshBuilder(8);
  mb.box(-1, 0, -0.5, 1, 2, 0.5, 0.08);
  const mesh = mb.build(), geo = toGeometry(mesh);
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index!;
  assert.equal(idx.count, (6 * 2 + 12 * 2 + 8) * 3);
  for (let i = 0; i < idx.count; i += 3) {
    const [a, b, c] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
    assert.ok(Math.max(a, b, c) < pos.count);
    const ux = pos.getX(b) - pos.getX(a), uy = pos.getY(b) - pos.getY(a), uz = pos.getZ(b) - pos.getZ(a);
    const vx = pos.getX(c) - pos.getX(a), vy = pos.getY(c) - pos.getY(a), vz = pos.getZ(c) - pos.getZ(a);
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3 - 1, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    assert.ok(n[0] * cx + n[1] * cy + n[2] * cz > 0, `triangle ${i / 3} faces inward`);
  }
  for (let i = 0; i < nor.count; i++) assert.ok(Math.abs(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) - 1) < 0.02);
  assert.equal(geo.attributes.sourceMat.count, pos.count);
});

test('骨架树：枝条从树干内部分出，叶簇落在细枝末端，低精度仍覆盖每个枝端', () => {
  for (const id of Object.keys(HOME_SPECIES) as (keyof typeof HOME_SPECIES)[]) {
    const P = HOME_SPECIES[id], tree = homeTree(1, P);
    assert.equal(tree.tips.length, P.boughs * (P.twigs * 2 + 1));
    const f = new Float32Array(tree.leaves.vb);
    let minY = Infinity, maxY = -Infinity, maxR = 0;
    for (let i = 0; i < tree.leaves.nv; i++) { minY = Math.min(minY, f[i * 5 + 1]); maxY = Math.max(maxY, f[i * 5 + 1]); maxR = Math.max(maxR, Math.hypot(f[i * 5], f[i * 5 + 2])); }
    assert.ok(minY > 1.3 && minY < 2.45, `${id} crown base ${minY}`);
    assert.ok(maxY > 3.8 && maxY < 6.2, `${id} crown top ${maxY}`);
    assert.ok(maxR > 1.4 && maxR < 3.4, `${id} crown radius ${maxR}`);
    // every twig end keeps a card within reach in the low-detail prefix
    const cards = 2 + tree.tips.length * Math.ceil(P.cards / 2);
    for (const t of tree.tips) {
      let near = Infinity;
      for (let c = 2; c < cards; c++) { const o = c * 4 * 5; near = Math.min(near, Math.hypot((f[o] + f[o + 10]) / 2 - t[0], (f[o + 1] + f[o + 11]) / 2 - t[1], (f[o + 2] + f[o + 12]) / 2 - t[2])); }
      assert.ok(near <= P.clump + 1e-3, `${id} twig end without leaves`);
    }
    // boughs start on the trunk centre line, inside the bark
    const w = new Float32Array(tree.branches.vb);
    let inside = 0;
    for (let i = 0; i < tree.branches.nv; i++) if (Math.hypot(w[i * 5], w[i * 5 + 2]) < 0.2 && w[i * 5 + 1] < 3.05) inside++;
    assert.ok(inside >= P.boughs * 7, `${id} boughs detached from trunk`);
  }
});

test('地表遮罩：洼地汇水多于坡顶，凸处与凹处分得开，重复生成结果一致', async () => {
  const {groundFields} = await import('../src/home/procgen/ground-fields');
  // A valley running along z with a ridge on each side
  const h = (x: number, _z: number) => Math.abs(x - 10) * 0.3;
  const a = groundFields(h, [0, 0], [20, 30]), b = groundFields(h, [0, 0], [20, 30]);
  assert.deepEqual(a.flow, b.flow);
  const at = (f: Float32Array, x: number, z: number) => f[z * a.width + x];
  assert.ok(at(a.flow, 10, 15) > at(a.flow, 3, 15) + 0.2, 'valley floor should collect run-off');
  assert.ok(at(a.convexity, 10, 15) < 0.4, 'valley floor is a hollow');
  assert.ok(Math.abs(at(a.convexity, 4, 15) - 0.5) < 0.05, 'an even slope is neither hollow nor hump');
  assert.equal(at(a.elevation, 0, 0), 3);
});

test('垂柳：枝条从树干分出后下垂，柳帘不落地，不超出原模型占地', async () => {
  const {homeWillow, WILLOW_SIZE} = await import('../src/home/procgen/plants');
  const a = homeWillow(9), b = homeWillow(9);
  assert.equal(meshHash(a.leaves), meshHash(b.leaves));
  assert.equal(meshHash(a.wood), meshHash(b.wood));
  for (const mesh of [a.wood, a.leaves]) {
    const f = new Float32Array(mesh.vb);
    let minY = Infinity, maxY = -Infinity, maxR = 0;
    for (let i = 0; i < mesh.nv; i++) { minY = Math.min(minY, f[i * 5 + 1]); maxY = Math.max(maxY, f[i * 5 + 1]); maxR = Math.max(maxR, Math.abs(f[i * 5]), Math.abs(f[i * 5 + 2])); }
    assert.ok(maxR <= WILLOW_SIZE.width / 2 + 0.05, `willow wider than its footprint: ${maxR}`);
    assert.ok(maxY <= WILLOW_SIZE.height + 0.05, `willow taller than its footprint: ${maxY}`);
    if (mesh === a.leaves) assert.ok(minY > 0.9 && minY < 2.4, `withes should hang to head height, not the ground: ${minY}`);
    else assert.ok(minY < 0, 'trunk is sunk into the ground');
  }
});

test('月洞门：构件在原模型占地内，瓦垄高出屋面，重复生成结果一致', async () => {
  const {MOON_GATE, moonGateParts} = await import('../src/home/procgen/jiangnan');
  const a = moonGateParts(), b = moonGateParts();
  for (const k of ['stone', 'tile', 'timber'] as const) {
    assert.equal(meshHash(a[k]), meshHash(b[k]));
    const f = new Float32Array(a[k].vb);
    for (let i = 0; i < a[k].nv; i++) {
      assert.ok(Math.abs(f[i * 5]) <= MOON_GATE.width / 2 + 1e-3, `${k} wider than the gate`);
      assert.ok(Math.abs(f[i * 5 + 2]) <= MOON_GATE.depth / 2 + 0.05, `${k} deeper than the coping`);
      assert.ok(f[i * 5 + 1] <= MOON_GATE.height, `${k} taller than the gate`);
    }
  }
  // the moon stays open: no stone inside the ring's reveal
  const s = new Float32Array(a.stone.vb);
  for (let i = 0; i < a.stone.nv; i++) assert.ok(Math.hypot(s[i * 5], s[i * 5 + 1] - MOON_GATE.moon.y) >= MOON_GATE.moon.radius - 1e-3);
  assert.ok(a.tile.nv > 1500, 'tile rows are modelled, not painted');
});
