import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Geo } from '../src/world-atlas/series/world-slices/upstream/src/world/geo.js';
import { dress, mix, templates } from '../src/world-atlas/models/wardrobe';
import { easeStride } from '../src/world-atlas/models/library';
import { human } from '../src/world-atlas/models/person';
import { humanRig } from '../scripts/atlas-couture.mjs';

test('五卷 120 套穿搭的四档网格都跨肘膝连接，关节处没有平切封口', () => {
  for (const look of templates.keys()) {
    const p = dress(mix(look), 'woman', 1 + look % 5, look % 8, 0, look);
    p.leg = look % 2 ? 0.93 : 1.07;
    for (const lod of [0, 1, 2, 3]) {
      const geo = human(new Geo(), p, lod, true);
      const { position, aColor } = geo.attributes;
      const idx = geo.index.array;
      const edges = new Map<number, Set<number>>([2,4,6,8].map(b => [b,new Set()]));
      for (let j = 0; j < idx.length; j += 3) {
        const a = idx[j], b = idx[j+1], c = idx[j+2];
        const bone = aColor.getW(a);
        if (bone < 2 || bone > 9) continue;
        const upper = bone & ~1;
        const pivot = upper < 6 ? 1.12 : 0.5;
        if (Math.abs(position.getY(a) - pivot) < 1e-5 &&
            Math.abs(position.getY(b) - pivot) < 1e-5 &&
            Math.abs(position.getY(c) - pivot) < 1e-5) assert.fail('capped joint '+[look,lod,upper]);
        if (bone === aColor.getW(b) && bone === aColor.getW(c)) continue;
        for (const v of [a,b,c]) {
          assert.equal(aColor.getW(v) & ~1, upper);
          if (Math.abs(position.getY(v) - pivot) < 1e-5) edges.get(upper)!.add(v);
        }
      }
      for (const [bone, ring] of edges) assert.ok(ring.size >= 5,'disconnected '+[look,lod,bone]);
      geo.dispose();
    }
  }
});

test('故宫灰发短裤游客的腿长不改变眼线和手肘，短裤遮住大腿上端', () => {
  const p = dress(mix(Math.round(0.5500685572624207*1e7) + 3*9173), 'photog', 3, 0, 6);
  assert.ok(p.leg < 0.94 && p.top === 35 && p.bottom === 20);
  const g = human(new Geo(), p, 0, true);
  const {position, aColor, aMat} = g.attributes;
  const skin = [16,8,0].map(shift => {
    const c = ((p.skin >> shift) & 255) / 255;
    return Math.round(255 * Math.sqrt(c < 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4));
  });
  let eyes = 0, photo = 0, bare = 0;
  for(let i=0; i<position.count; i++) {
    const channel = Math.round(aMat.getY(i)/25.5);
    if (channel === 6) {
      eyes++;
      assert.ok(Math.abs(position.getY(i)-1.62)<0.016);
    }
    if (channel === 9) photo++;
    if ([6,8].includes(aColor.getW(i)) && skin.every((v,j)=>aColor.array[4*i+j]===v)) {
      bare++;
      assert.ok(position.getY(i)<0.67);
    }
  }
  assert.ok(bare>0 && eyes>100 && photo>50);
  g.dispose();
});

test('五卷人物动作适配保留动物与鸟类着色器，拍照道具与手臂使用同一转轴', () => {
  const base=readFileSync('src/world-atlas/series/world-slices/upstream/src/render/rig.js','utf8').replaceAll('\r','');
  const source=humanRig(base,(s,a,b)=>s.replace(a,()=>b));
  assert.equal(source.slice(source.indexOf('const QUAD_VERT')), base.slice(base.indexOf('const QUAD_VERT')));
  assert.match(source,/bone >= 2 && bone <= 5\) \|\| ch == 9/);
  assert.match(source,/ch == 10 && act == 6/);
  assert.doesNotMatch(source,/elA=mix\(elA,2\.59/);
});

test('礼让停步和再次起步时先回中立姿势，切镜头或跳时不继承旧姿势', () => {
  const batch = {}, data = new Float32Array(16);
  const sample = (time: number, act: number) => {
    data[9]=1;
    data[11]=act*16+1.3;
    easeStride(batch,data,0,time);
    return [Math.floor(data[11]/16),data[9]];
  };
  assert.deepEqual(sample(0,1),[1,1]);
  assert.deepEqual(sample(.0625,0),[1,.5]);
  assert.deepEqual(sample(.125,0),[0,0]);
  assert.deepEqual(sample(.225,0),[0,.5]);
  assert.deepEqual(sample(.325,0),[0,1]);
  assert.deepEqual(sample(.46,1),[1,0]);
  assert.deepEqual(sample(.56,1),[1,.5]);
  assert.deepEqual(sample(12,2),[2,1]);
  assert.deepEqual(sample(1,6),[6,1]);
  assert.deepEqual(sample(1.02,0),[0,1]);
});

test('泰国长外套和纽约长裙的下摆、包边均参与迈步形变', () => {
  for (const [volume, raw, top] of [[4,5.466535521073732,28],[5,0.602366104151588,42]]) {
    const seed = mix(Math.round(Math.fround(raw)*1e7) + volume*9173);
    const p = dress(seed, 'woman', volume, Math.floor(raw), 1);
    assert.equal(p.top,top);
    const g = human(new Geo(),p,0,true);
    const {position,aColor,aMat} = g.attributes;
    let low = 0;
    for (let i=0; i<position.count; i++) {
      if (position.getY(i) > 0.8 || aMat.getX(i)!==16 || aColor.getW(i)>0 && aColor.getW(i)!==10) continue;
      assert.equal(aColor.getW(i),10);
      low++;
    }
    assert.ok(low>40);
    g.dispose();
  }
});
