import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { volumes } from '../src/world-atlas/series/world-slices/index';
const out = 'qa/evidence/world-atlas';
const baselinePath = 'docs/world-atlas/landing-baseline.json';
const baseline = existsSync(baselinePath) ? JSON.parse(read(baselinePath, 'utf8')) : {};
const current: Record<string, number[]> = {};
const lines = [
  '# 云海圆盘地区清单',
  '',
  '坐标为扇区局部米。主锚和支锚数量由登记表统计。地块为当前原景、空白存档的自动选址，已有建筑可能影响放置。',
  '',
  '|分卷|地区与稳定 ID|主锚|支锚|普通地点|推荐地块 x, y, z|',
  '|---|---|---:|---:|---:|---|',
];
const html = [
  '<!doctype html><meta charset="utf-8"><title>云海圆盘回归</title><style>body{background:#142538;color:#efebd8;font:16px system-ui;max-width:1200px;margin:auto;padding:24px}img{width:49%;border-radius:10px}a{color:#97e1cd}section{margin:36px 0}</style><h1>云海圆盘 · 逐区检查</h1><p>左图隐藏游戏内容，右图开启游戏内容。两图由同一导入管线和机位生成。点击地区下方链接看正常游玩和观景画面。</p>',
];
html.push('<p><a href="anchors.html">八地锚点近景与远景</a></p>');
const keys = new Set<string>();
let count = 0,
  anchors = 0,
  poi = 0;
for (const v of volumes) {
  const n = v.n,
    file = out + '/vol' + n + '.json',
    rows = JSON.parse(read(file, 'utf8'));
  const digest = createHash('sha256')
    .update(read('dist/atlas/vol' + n + '.js'))
    .digest('hex');
  assert.equal(rows.length, v.regions.length);
  for (const r of v.regions) {
    assert(!keys.has(r.id));
    keys.add(r.id);
    const i = r.i,
      t = rows[i],
      ids = r.points.map((p) => p.key);
    assert.equal(new Set(ids).size, ids.length);
    const total = (kind: string) => r.points.filter((p) => p.kind === kind).length;
    assert.equal(t.id, r.id);
    assert.equal(t.bundle, digest, r.id + ' requires a new survey');
    assert(t.renderVertices > 0 && t.plot?.every(Number.isFinite) && t.drift < 1e-6, r.id);
    assert.equal(t.anchors.length, total('main') + total('beacon'));
    for (const q of t.anchors) {
      assert(q.valid && q.check.ok && !q.check.head && q.land.every(Number.isFinite), r.id);
      assert(
        r.points.some((p) => p.key === q.key && p.kind !== 'poi'),
        r.id,
      );
      const key = r.id + '/' + q.key;
      assert(!current[key], key);
      current[key] = [...q.base, ...q.land].map((x) => Number(x.toFixed(3)));
    }
    for (const name of [
      'scene-' + n + '-' + i + '.webp',
      'integrated-' + n + '-' + i + '.webp',
      'gate-' + n + '-' + i + '.jpg',
      'view-' + n + '-' + i + '.jpg',
    ])
      assert(existsSync(out + '/' + name), name);
    const k = n + '-' + i;
    assert(existsSync('public/atlas-art/' + k + '.webp'));
    lines.push(
      '|' +
        [
          v.zh,
          r.zh + ' · `' + r.id + '`',
          total('main'),
          total('beacon'),
          total('poi'),
          t.plot.map((x) => x.toFixed(1)).join(', '),
        ].join('|') +
        '|',
    );
    html.push(
      '<section><h2>' +
        v.zh +
        ' · ' +
        r.zh +
        '</h2><p>' +
        t.anchors.length +
        ' 个落点通过 · <a href="gate-' +
        k +
        '.jpg">游玩</a> · <a href="view-' +
        k +
        '.jpg">观景</a> · <a href="vol' +
        n +
        '.json">数据</a></p><img loading="lazy" src="scene-' +
        k +
        '.webp" alt="原景层"> <img loading="lazy" src="integrated-' +
        k +
        '.webp" alt="集成层"></section>',
    );
    if (existsSync(out + '/reference-' + n + '.json')) {
      const ref = JSON.parse(read(out + '/reference-' + n + '.json', 'utf8'));
      for (const side of ['original', 'adapter']) {
        const bytes = read(out + '/' + side + '-' + k + '.webp');
        assert.equal(createHash('sha256').update(bytes).digest('hex'), ref.images[i][side]);
      }
      html.push(
        '<p>独立原版 HTML 与适配场景 · 同机位，20 秒，高画质。原版使用离线渲染采样，适配版使用实时采样。</p><a href="original-' +
          k +
          '.webp"><img loading="lazy" src="original-' +
          k +
          '.webp" alt="独立原版"></a> <a href="adapter-' +
          k +
          '.webp"><img loading="lazy" src="adapter-' +
          k +
          '.webp" alt="适配场景"></a>',
      );
    }
    count++;
    anchors += t.anchors.length;
    poi += total('poi');
  }
}
const changed = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].filter(
  (k) => JSON.stringify(baseline[k]) !== JSON.stringify(current[k]),
);
if (process.argv.includes('--record')) write(baselinePath, JSON.stringify(current, null, 2) + '\n');
else assert(!changed.length, 'Review changed anchor bases and landings, then use --record: ' + changed.join(', '));
const summary = count + ' 个地区，' + anchors + ' 个锚点，' + poi + ' 个普通地点';
lines.push('', summary + '。', '');
write('docs/world-atlas/regions.md', lines.join('\n'));
write(out + '/index.html', html.join('\n'));
console.log(summary);
