// Map II Web Audio soundscapes for all 8 countries, moving vehicles/boats/balloons, and buried secrets.
import { TAN_HALF } from '../../config.js';
import { smooth } from '../../lib/math.js';
import { CAVITIES } from './meta.js';
import { toWorld } from '../../audio/listener.js';
import * as CN from './layout/china.js';
import * as FR from './layout/france.js';
import * as IT from './layout/italy.js';
import * as PE from './layout/peru.js';
import * as CH from './layout/switzerland.js';
import * as GR from './layout/greece.js';
import * as TR from './layout/turkey.js';
import * as MX from './layout/mexico.js';

const tmp = [0, 0, 0];
const h = { g: 0, pan: 0, cut: 0, d: 0 };
const rel = (right, up, fwd) => ({ rel: [right, up, fwd] });
const at = (w, x, y, z) => ({ w, p: [x, y, z] });

export function buildMapVoices(scene, road, G) {
  // ---- 0 China ----
  scene.bed(0, 'windSoft', 0.36);
  scene.bed(0, 'leaves', 0.24);
  scene.points(0, 'river', scene.line(0, CN.LI_RIVER, 80), 34, 0.55);
  scene.points(0, 'stream', scene.line(0, CN.CANAL, 50), 22, 0.35);
  scene.points(0, 'frogs', [G(0, CN.TERRACE.x, CN.TERRACE.z, 1), G(0, CN.TERRACE.x + 60, CN.TERRACE.z - 40, 1)], 45, 0.45);
  scene.points(0, 'murmur', [G(0, 1080, -85, 2), G(0, 1010, -120, 2)], 48, 0.52);
  scene.points(0, 'leaves', [G(0, CN.BAMBOO.x, CN.BAMBOO.z, 8)], 45, 0.65, { rate: 0.88 });
  scene.boats(0, 18, 0.42, { loop: 'lap', rate: 1.2 });

  // ---- 1 France ----
  scene.bed(1, 'windSoft', 0.32);
  scene.points(1, 'lap', scene.line(1, FR.SEINE, 90, 0.4), 38, 0.55);
  scene.points(1, 'murmur', [G(1, FR.EIFFEL.x, FR.EIFFEL.z, 3), G(1, 1480, 165, 3), G(1, 1220, -160, 3)], 62, 0.55);
  scene.points(1, 'traffic', [G(1, 1340, 185, 5), G(1, 1620, 165, 5)], 85, 0.55);
  scene.points(1, 'cricket', [G(1, 620, -100, 2), G(1, 660, 150, 2)], 55, 0.22);
  scene.fromMovers(1, 'engine', road, 14, 0.38);
  scene.boats(1, 24, 0.55);

  // ---- 2 Italy ----
  scene.bed(2, 'windSoft', 0.34);
  scene.bed(2, 'cicada', 0.16);
  scene.points(2, 'lap', scene.line(2, IT.GRAND_CANAL, 75, 0.4), 40, 0.68);
  scene.points(2, 'murmur', [G(2, IT.SAN_MARCO.x, IT.SAN_MARCO.z, 3), G(2, IT.RIALTO.x, IT.RIALTO.z, 4)], 56, 0.62);
  scene.points(2, 'cricket', [G(2, IT.VILLA.x, IT.VILLA.z, 3), G(2, IT.ARENA.x, IT.ARENA.z, 3)], 55, 0.22);
  scene.fromMovers(2, 'engine', road, 14, 0.28);
  scene.boats(2, 22, 0.52, { loop: 'lap', rate: 1.15 });

  // ---- 3 Peru ----
  scene.bed(3, 'windCanyon', 0.62);
  scene.bed(3, 'leaves', 0.22);
  scene.points(3, 'rapids', scene.line(3, PE.URUBAMBA, 90, 0.8), 46, 0.95, { send: 0.28 });
  scene.points(3, 'murmur', [G(3, PE.VILLAGE.x, PE.VILLAGE.z, 2), G(3, PE.CITADEL.x, PE.CITADEL.z, 2)], 42, 0.36);
  scene.fromMovers(3, 'train', (n) => n.startsWith('v:alpine'), 40, 0.85, { rate: 0.72 });
  scene.boats(3, 18, 0.42, { loop: 'lap', rate: 1.2 });

  // ---- 4 Switzerland ----
  scene.bed(4, 'windCold', 0.58);
  scene.bed(4, 'grass', 0.16);
  scene.points(4, 'river', scene.line(4, CH.STREAM, 75, 0.4), 32, 0.58);
  scene.points(4, 'lap', [[CH.LAKE.x, CH.LAKE.level + 0.3, CH.LAKE.z]], 65, 0.48);
  scene.points(4, 'murmur', [G(4, CH.VILLAGE.x, CH.VILLAGE.z, 2)], 40, 0.32);
  scene.fromMovers(4, 'train', (n) => n.startsWith('v:alpine'), 45, 1.05, { send: 0.16 });
  scene.fromMovers(4, 'engine', road, 14, 0.30);

  // ---- 5 Greece ----
  scene.bed(5, 'windSoft', 0.38);
  scene.bed(5, 'cicada', 0.22);
  const shore = [];
  for (let z = -420; z <= 420; z += 75) shore.push([GR.calderaX(z) + 12, GR.SEA + 0.6, z]);
  scene.points(5, 'surf', shore, 68, 0.95);
  scene.points(5, 'murmur', [G(5, GR.OIA.x - 45, GR.OIA.z, 2), G(5, GR.ACROPOLIS.x, GR.ACROPOLIS.z, 2)], 46, 0.46);
  scene.fromMovers(5, 'engine', road, 14, 0.25);
  scene.boats(5, 28, 0.55);

  // ---- 6 Turkey ----
  scene.bed(6, 'windSand', 0.46);
  scene.bed(6, 'windCanyon', 0.26);
  scene.points(6, 'murmur', [G(6, TR.MOSQUE.x - 40, TR.MOSQUE.z, 2), G(6, 1020, -45, 2)], 54, 0.58);
  scene.points(6, 'stream', [G(6, TR.PAMUKKALE.x, TR.PAMUKKALE.z, 1)], 45, 0.44);
  scene.fromMovers(6, 'hooves', (n) => n === 'a:horse', 22, 0.5);
  scene.fromMovers(6, 'engine', road, 14, 0.28);
  // Cappadocia balloon propane burners synced to flame animation!
  scene.voice({
    id: 'burner', w: 6, loop: 'rapids', level: 0.95, bus: 'src', send: 0.14, rate: 1.55,
    mix: (L, t, o) => {
      const list = scene.world.turkeyBalloons || [];
      let best = 0, pan = 0, cut = 3600;
      for (const b of list) {
        const burn = smooth(0.25, 0.55, Math.sin(t * 0.85 + b.ph));
        if (burn <= 0.01) continue;
        toWorld(6, b.bx + Math.sin(t * 0.045 + b.ph) * b.driftX, b.by + 4, b.bz + Math.cos(t * 0.038 + b.ph) * b.driftZ, L.off, tmp);
        L.hear(tmp[0], tmp[1], tmp[2], 32, h, 560);
        const g = h.g * burn;
        if (g > best) { best = g; pan = h.pan; cut = Math.min(h.cut, 3800); }
      }
      o.g = best; o.pan = pan; o.cut = cut;
    },
  });

  // ---- 7 Mexico ----
  scene.bed(7, 'cicada', 0.24);
  scene.bed(7, 'leaves', 0.22);
  scene.bed(7, 'windSoft', 0.22);
  scene.points(7, 'murmur', [G(7, MX.ZOCALO.x, MX.ZOCALO.z, 2), G(7, MX.PYRAMID.x - 45, MX.PYRAMID.z, 2)], 52, 0.55);
  scene.points(7, 'samba', [G(7, MX.ZOCALO.x, MX.ZOCALO.z, 3)], 55, 0.36, { send: 0.18, rate: 1.06 });
  scene.points(7, 'fall', [[MX.CENOTE.x + 40, MX.CENOTE.level + 6, MX.CENOTE.z - 22]], 34, 0.65);
  scene.points(7, 'lap', [[MX.CENOTE.x, MX.CENOTE.level + 0.3, MX.CENOTE.z]], 32, 0.45);
  scene.fromMovers(7, 'engine', road, 14, 0.32);

  // ---- Buried secrets in cut faces ----
  const chamber = (c) => [c.x, c.y, (c.face === 'B' ? 1 : -1) * (c.x * TAN_HALF - 3)];
  const secret = (w, loop, p, ref, level, extra = {}) => scene.points(w, loop, [p], ref, level, { through: true, far: ref * 9, send: 0.45, bus: 'src', ...extra });
  for (const c of CAVITIES) {
    const p = chamber(c);
    if (c.w === 2 || c.w === 7) secret(c.w, 'lap', p, 24, 0.65, { rate: 1.1 });
    if (c.w === 7) secret(c.w, 'underwater', p, 28, 0.8);
    secret(c.w, 'drips', p, 22, 0.55);
  }
  secret(5, 'underwater', [1860, -10, 710], 54, 1.1, { send: 0.25 });
}

export function periodicCues() {
  return [];
}

export function flightCues(scene) {
  const ground = (w, x, z, dy = 2) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  return [
    [0.02, 'bloom', null, 0.95, { send: 0.35 }],
    [9.4, 'bonsho', ground(0, 1080, -85, 6), 0.72, { ref: 130, floor: 0.4, send: 0.3 }],
    [12.2, 'egret', rel(-14, 4, 28), 0.38, { ref: 30 }],
    [19.8, 'bikebell', ground(1, 1460, -140, 2), 0.32, { ref: 60, floor: 0.2 }],
    [22.4, 'churchBell', ground(1, 1520, 165, 16), 0.45, { ref: 140, floor: 0.25, send: 0.28 }],
    [34.6, 'churchBell', at(2, IT.CAMPANILE.x, 62, IT.CAMPANILE.z), 0.68, { ref: 160, floor: 0.45, send: 0.32 }],
    [36.5, 'gull', rel(18, 6, 30), 0.34, { ref: 35 }],
    [43.4, 'hawk', rel(16, 22, 55), 0.42, { ref: 80, send: 0.45, echo: 0.45 }],
    [54.2, 'cowbell', ground(4, 920, -40, 2), 0.52, { ref: 90, floor: 0.32 }],
    [56.5, 'churchBell', ground(4, CH.VILLAGE.x + 28, CH.VILLAGE.z - 22, 18), 0.56, { ref: 130, floor: 0.32, send: 0.28 }],
    [65.6, 'churchBell', ground(5, GR.OIA.x - 40, GR.OIA.z, 12), 0.46, { ref: 120, floor: 0.28 }],
    [67.8, 'gull', rel(-18, 8, 32), 0.38, { ref: 38 }],
    [76.4, 'kite', rel(20, 24, 52), 0.35, { ref: 75, send: 0.25 }],
    [84.6, 'parrot', rel(14, 6, 28), 0.42, { ref: 36 }],
    [86.4, 'toucan', rel(-16, 4, 30), 0.38, { ref: 38 }],
  ].map(([t, call, place, gain, o = {}]) => ({ t, call, place, gain, ...o }));
}

export const WILD = [
  ['uguisu', 'egret', 'warbler', 'crow'],
  ['sparrow', 'dove', 'warbler'],
  ['gull', 'dove', 'sparrow', 'warbler'],
  ['hawk', 'raven', 'warbler'],
  ['cowbell', 'warbler', 'crow', 'bleat'],
  ['gull', 'tern', 'dove', 'donkey'],
  ['sparrow', 'dove', 'kite', 'horse'],
  ['parrot', 'toucan', 'warbler', 'dove'],
];

export function landmarks(scene) {
  const g = (w, x, z, dy = 3) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  return [
    ['bonsho', g(0, 1080, -85, 6), 19, 0.65, 110],
    ['bikebell', g(1, 1460, -140, 2), 11, 0.35, 55],
    ['churchBell', at(2, IT.CAMPANILE.x, 62, IT.CAMPANILE.z), 21, 0.6, 130],
    ['hawk', at(3, PE.CITADEL.x, PE.CITADEL.y + 45, PE.CITADEL.z), 16, 0.45, 120],
    ['cowbell', g(4, 820, -20, 2), 9, 0.48, 70],
    ['churchBell', g(4, CH.VILLAGE.x + 28, CH.VILLAGE.z - 22, 16), 24, 0.55, 110],
    ['donkey', g(5, GR.OIA.x - 85, -40, 2), 18, 0.48, 65],
    ['horse', g(6, 1520, -150, 2), 15, 0.45, 70],
    ['parrot', g(7, MX.PYRAMID.x, MX.PYRAMID.z, 22), 12, 0.45, 75],
  ].map(([call, place, every, gain, ref], i) => ({ call, place, every, gain, ref, send: 0.25, v: i % 3 }));
}
