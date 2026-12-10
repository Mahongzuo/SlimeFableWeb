// Map I soundscape definitions: continuous voices, flight cues, wildlife, landmarks, and geyser cycle.
import { TAN_HALF } from '../../config.js';
import { smooth } from '../../lib/math.js';
import { FX } from '../../render/fx.js';
import { CAVITIES } from './meta.js';
import { toWorld } from '../../audio/listener.js';
import * as J from '../../layout/japan.js';
import * as E from '../../layout/egypt.js';
import * as I from '../../layout/iceland.js';
import * as B from '../../layout/brazil.js';
import * as U from '../../layout/usa.js';
import * as N from '../../layout/india.js';
import * as A from '../../layout/australia.js';
import * as K from '../../layout/kenya.js';

const tmp = [0, 0, 0];
const h = { g: 0, pan: 0, cut: 0, d: 0 };
const rel = (right, up, fwd) => ({ rel: [right, up, fwd] });
const at = (w, x, y, z) => ({ w, p: [x, y, z] });

export function buildMapVoices(scene, road, G) {
  // ---- Japan ----
  scene.bed(0, 'windSoft', 0.42);
  scene.bed(0, 'leaves', 0.26);
  scene.points(0, 'frogs', [[540, -200], [540, 130], [660, -110], [660, 170], [590, 30]].map(([x, z]) => G(0, x, z, 0.5)), 46, 0.5);
  scene.points(0, 'stream', [[610, -40], [700, 90]].map(([x, z]) => G(0, x, z, 0.3)), 22, 0.22);
  scene.points(0, 'murmur', [G(0, 880, -40), G(0, 920, 70), [J.STATION.x, J.VIADUCT.y, 0]], 52, 0.5);
  scene.points(0, 'lap', [[J.LAKE.x - 60, J.LAKE.level, J.LAKE.z + 70], [J.LAKE.x - 95, J.LAKE.level, J.LAKE.z], [J.LAKE.x, J.LAKE.level, J.LAKE.z + 95]], 55, 0.48);
  scene.points(0, 'river', scene.line(0, J.river, 70), 28, 0.42);
  scene.points(0, 'stream', scene.line(0, J.stream, 45), 20, 0.62, { rate: 1.08 });
  scene.points(0, 'leaves', [G(0, J.BAMBOO.x - 20, J.BAMBOO.z - 10, 8), G(0, J.BAMBOO.x + 15, J.BAMBOO.z - 30, 8)], 40, 0.65, { rate: 0.85 });
  scene.points(0, 'steam', [G(0, J.ONSEN.x, J.ONSEN.z, 1)], 20, 0.18);
  scene.points(0, 'stream', [G(0, J.ONSEN.x + 8, J.ONSEN.z - 6, 1)], 18, 0.3);
  scene.points(0, 'windCold', [[J.FUJI.x - 180, 190, J.FUJI.z]], 190, 0.3, { far: 1900 });
  scene.fromMovers(0, 'train', (n) => n.startsWith('v:bullet'), 48, 1.15, { send: 0.12 });
  scene.fromMovers(0, 'engine', road, 14, 0.42);
  scene.boats(0, 14, 0.35, { loop: 'lap', rate: 1.3 });

  // ---- Egypt ----
  scene.bed(1, 'windSand', 0.62);
  scene.points(1, 'lap', scene.line(1, E.nile, 90, 0.3), 42, 0.62);
  scene.points(1, 'river', scene.line(1, E.nile, 140, 0.3), 36, 0.16, { rate: 0.7 });
  scene.points(1, 'murmur', [G(1, E.MARKET.x, E.MARKET.z), G(1, E.VILLAGE.x, E.VILLAGE.z + 20)], 44, 0.6, { rate: 0.94 });
  scene.points(1, 'murmur', [G(1, E.TOURIST_PARK.x, E.TOURIST_PARK.z)], 30, 0.26, { rate: 1.05 });
  scene.points(1, 'cricket', [G(1, 640, 60), G(1, 900, -230), G(1, 720, -140)], 40, 0.16);
  scene.fromMovers(1, 'jingle', (n) => n === 'a:camel', 30, 0.55);
  scene.fromMovers(1, 'engine', road, 14, 0.32);
  scene.boats(1, 20, 0.5, { loop: 'lap', rate: 1.25 });

  // ---- Iceland ----
  scene.bed(2, 'windCold', 0.66);
  scene.bed(2, 'grass', 0.12);
  const fallX = scene.world.water.fallsList.find((f) => f.w === 2 && f.drop < 100);
  const lipX = fallX ? fallX.lip[0][0] : 1186;
  scene.points(2, 'fall', [[lipX + 5, 52, I.FALL.z], [lipX + 8, 24, I.FALL.z], [lipX + 9, 11, I.FALL.z]], 52, 1.5, { send: 0.2, id: 'iceland-fall' });
  scene.points(2, 'rapids', [[lipX + 14, 9, I.FALL.z + 4]], 36, 0.55);
  scene.points(2, 'steam', [[I.GEYSER.x, I.GEYSER.y + 1, I.GEYSER.z]], 18, 0.16);
  const shore = [];
  for (let x = 1210; x <= 2120; x += 70) {
    const z = I.coast(x);
    if (Math.abs(z) < x * TAN_HALF - 5) shore.push([x, I.SEA, z + 6]);
  }
  scene.points(2, 'shingle', shore, 62, 1.0);
  scene.points(2, 'river', scene.line(2, I.fallRiver, 60), 24, 0.5);
  scene.points(2, 'river', scene.line(2, I.lowRiver, 60), 24, 0.4, { rate: 0.9 });
  scene.points(2, 'lap', [[I.LAGOON.x, I.LAGOON.level, I.LAGOON.z], [I.HARBOUR.x, I.SEA, I.HARBOUR.z + 20]], 34, 0.42);
  scene.boats(2, 26, 0.55);

  // ---- Brazil ----
  scene.bed(3, 'cicada', 0.2);
  scene.bed(3, 'leaves', 0.22);
  scene.bed(3, 'windSoft', 0.24);
  const beach = scene.line(3, B.beachLine, 75, 0.5);
  scene.points(3, 'surf', beach.map(([x, , z]) => [x, B.SEA + 1, z + 4]), 64, 1.05);
  scene.points(3, 'murmur', beach.map(([x, y, z]) => [x, y + 2, z - 22]), 36, 0.42, { rate: 1.06 });
  scene.points(3, 'traffic', [980, 1140, 1300, 1460].map((x) => G(3, x, -30, 6)), 95, 0.62);
  scene.points(3, 'murmur', [G(3, B.FAVELA.x, B.FAVELA.z + 60, 8), G(3, 1180, -60, 4)], 70, 0.3, { rate: 0.97 });
  scene.points(3, 'samba', [G(3, B.FAVELA.x - 30, B.FAVELA.z + 90, 6), G(3, 1100, 40, 3)], 62, 0.42, { send: 0.2 });
  scene.points(3, 'cricket', [G(3, 760, -240, 4), G(3, 1620, -250, 4), G(3, 700, 60, 4), G(3, 1760, -120, 4)], 60, 0.18);
  scene.points(3, 'windCold', [[B.CORCOVADO.x - 30, B.CORCOVADO.h + 15, B.CORCOVADO.z]], 90, 0.9, { far: 900 });
  scene.fromMovers(3, 'cable', (n) => n === 'v:cablecar', 20, 0.75);
  scene.fromMovers(3, 'engine', road, 14, 0.36);
  scene.boats(3, 20, 0.35, { loop: 'lap', rate: 1.1 });

  // ---- United States ----
  scene.bed(4, 'windCanyon', 0.78);
  scene.bed(4, 'windSand', 0.16);
  scene.points(4, 'rapids', U.RAPIDS.map((r) => [r.x, r.y + 1, r.z]), 46, 1.0, { send: 0.3 });
  scene.points(4, 'river', scene.line(4, U.colorado, 85, 0.5), 34, 0.55, { send: 0.22 });
  const camp = scene.effects(4, 'flame');
  if (camp.length) scene.points(4, 'fire', camp, 11, 0.7);
  scene.points(4, 'cricket', [[1560, -150, 80], [1450, -175, 30]], 30, 0.14);
  scene.points(4, 'murmur', [G(4, U.LODGE.x, U.LODGE.z), G(4, U.OVERLOOK.x, U.OVERLOOK.z)], 26, 0.16);
  scene.fromMovers(4, 'jingle', (n) => n === 'a:donkey', 20, 0.4, { rate: 0.85 });
  scene.fromMovers(4, 'engine', road, 14, 0.25);
  scene.boats(4, 18, 0.45, { loop: 'lap', rate: 1.15 });

  // ---- India ----
  scene.bed(5, 'windSoft', 0.24);
  scene.bed(5, 'leaves', 0.18);
  scene.bed(5, 'murmur', 0.13, { rate: 0.92 });
  scene.points(5, 'murmur', scene.line(5, N.bazaarStreet, 90, 2), 40, 0.82);
  scene.points(5, 'murmur', scene.line(5, N.mainRoad, 110, 2), 34, 0.4, { rate: 1.08 });
  scene.points(5, 'traffic', [G(5, 1120, 0, 3), G(5, 1280, 40, 3)], 55, 0.4);
  scene.points(5, 'stream', [1590, 1660, 1695, 1735, 1800].map((x) => [x, N.POOL.level + 0.2, 0]), 12, 0.24, { rate: 0.8 });
  scene.points(5, 'murmur', [[1865, 14, 0], [N.GATE.x, 10, 0]], 24, 0.2, { rate: 1.12 });
  scene.points(5, 'river', scene.line(5, N.yamuna, 120, 0.4), 40, 0.3, { rate: 0.75 });
  scene.points(5, 'cricket', [G(5, 640, 150, 2), G(5, 700, -200, 2)], 40, 0.2);
  scene.fromMovers(5, 'engine', road, 12, 0.4, { rate: 1.35 });

  // ---- Australia ----
  scene.bed(6, 'windSand', 0.3);
  scene.bed(6, 'windSoft', 0.22);
  scene.points(6, 'cicada', [G(6, 800, -60, 4), G(6, 700, 200, 4), G(6, 920, 120, 4), G(6, 640, -190, 4)], 70, 0.34);
  const quay = [];
  for (let x = 1520; x <= 2040; x += 90) {
    for (const f of [A.shoreCity, A.shoreNorth]) {
      const z = f(x);
      if (Math.abs(z) < x * TAN_HALF) quay.push([x, A.SEA + 0.5, z]);
    }
  }
  scene.points(6, 'lap', quay.concat([[A.OPERA.x - 90, 2, A.OPERA.z], [A.QUAY.x + 10, 2, -60]]), 44, 0.72);
  scene.points(6, 'traffic', [1300, 1420].flatMap((x) => [G(6, x, -90, 8), G(6, x, 120, 8)]), 80, 0.7, { rate: 1.05 });
  scene.points(6, 'murmur', [[A.QUAY.x - 8, 6, -60], [A.OPERA.x - 100, 12, A.OPERA.z]], 36, 0.44);
  scene.points(6, 'traffic', [1650, 1800, 1950].map((x) => [x, A.BRIDGE.deck + 2, A.BRIDGE.z]), 40, 0.34, { rate: 1.2 });
  scene.points(6, 'windCanyon', [[A.ULURU.x + 150, 40, A.ULURU.z]], 120, 0.5, { far: 900 });
  const fires6 = scene.effects(6, 'flame');
  if (fires6.length) scene.points(6, 'fire', fires6, 10, 0.6);
  scene.fromMovers(6, 'metro', (n) => n === 'v:metro', 32, 0.85);
  scene.fromMovers(6, 'engine', road, 14, 0.32);
  scene.boats(6, 34, 0.72);

  // ---- Kenya ----
  scene.bed(7, 'windGrass', 0.5);
  scene.bed(7, 'cricket', 0.2);
  scene.bed(7, 'grass', 0.16);
  scene.points(7, 'river', scene.line(7, K.mara, 75, 0.4), 28, 0.46);
  scene.points(7, 'rapids', [[K.CROSSING.x - 6, K.CROSSING.y + 0.5, K.CROSSING.z], [K.CROSSING.x + 10, K.CROSSING.y + 0.5, K.CROSSING.z]], 40, 0.75, { rate: 1.1 });
  scene.points(7, 'lap', [[K.HIPPO_POOL.x, K.HIPPO_POOL.y + 0.4, K.HIPPO_POOL.z], [K.WATERHOLE.x, K.WATERHOLE.level + 0.4, K.WATERHOLE.z]], 26, 0.4);
  scene.points(7, 'murmur', [G(7, K.VILLAGE.x, K.VILLAGE.z)], 28, 0.24, { rate: 1.1 });
  scene.points(7, 'hooves', [[K.CROSSING.x - 40, 8, K.CROSSING.z - 14], [K.CROSSING.x + 40, 8, K.CROSSING.z + 26]], 36, 0.8);
  scene.fromMovers(7, 'hooves', (n) => n === 'a:wildebeest' || n === 'a:zebra', 15, 0.5, { rate: 1.12 });
  scene.fromMovers(7, 'engine', road, 15, 0.45, { rate: 0.8 });

  const burner = (t) => smooth(0.55, 0.75, Math.sin(t * 0.9 + 2.1) * 0.5 + 0.5 + Math.sin(t * 2.3 + 1) * 0.12);
  scene.voice({
    id: 'burner', w: 7, loop: 'rapids', level: 1.0, bus: 'src', send: 0.1, rate: 1.6,
    mix: (L, t, o) => {
      toWorld(7, 1438 + Math.sin((t - 85) * 0.021) * 26, 28 + Math.sin(t * 0.13) * 1.2, 128 + Math.sin((t - 85) * 0.017) * 38, L.off, tmp);
      L.hear(tmp[0], tmp[1], tmp[2], 24, h, 520);
      o.g = h.g * burner(t);
      o.pan = h.pan;
      o.cut = Math.min(h.cut, 3800);
    },
  });

  // ---- Buried secrets ----
  const chamber = (c) => {
    const z = (c.face === 'B' ? 1 : -1) * (c.x * TAN_HALF - 3);
    return [c.x, c.y, z];
  };
  const secret = (w, loop, p, ref, level, extra = {}) => scene.points(w, loop, [p], ref, level, { through: true, far: ref * 9, send: 0.45, bus: 'src', ...extra });
  const cav = (w) => chamber(CAVITIES.find((c) => c.w === w));
  secret(0, 'steam', cav(0), 22, 0.28, { rate: 0.7 });
  secret(0, 'lap', cav(0), 22, 0.5, { rate: 1.3 });
  secret(1, 'drips', cav(1), 24, 0.7);
  secret(1, 'fire', cav(1), 14, 0.3, { rate: 0.9 });
  secret(2, 'drips', cav(2), 22, 0.45, { rate: 0.8 });
  secret(2, 'lava', cav(2), 24, 0.55, { rate: 1.15 });
  secret(4, 'drips', cav(4), 18, 0.22, { rate: 0.65 });
  secret(5, 'drips', cav(5), 24, 0.8, { rate: 0.9 });
  secret(7, 'drips', cav(7), 18, 0.3, { rate: 0.55 });
  secret(3, 'underwater', [B.REEF.x, -14, B.REEF.x * TAN_HALF - 8], 52, 1.1, { send: 0.25 });
  secret(6, 'underwater', [1822, -14, -(1822 * TAN_HALF) + 8], 52, 1.1, { send: 0.25, rate: 0.85 });
}

export function geyserTimes(scene, duration) {
  const list = scene.effects(2, 'geyserCore');
  if (!list.length) return { times: [], at: [I.GEYSER.x, I.GEYSER.y, I.GEYSER.z] };
  const atP = list[0], F = FX.geyserCore;
  let first = (F.phase - atP[0] * 0.13) % F.cycle;
  if (first < 0) first += F.cycle;
  const times = [];
  for (let t = first - F.cycle; t < duration; t += F.cycle) times.push(t);
  return { times, at: atP };
}

export function periodicCues(scene, duration) {
  const { times, at: g } = geyserTimes(scene, duration);
  return times.filter((t) => t >= 0).map((t, i) => ({ t, call: 'geyser', place: at(2, g[0], g[1] + 14, g[2]), gain: 1.25, ref: 75, far: 800, send: 0.2, v: i % 2, cycle: FX.geyserCore.cycle }));
}

export function flightCues(scene) {
  const ground = (w, x, z, dy = 2) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  const heroes = scene.world.heroes;
  const felucca = (t) => { const [x, y, z] = heroes.felucca(t); return at(1, x, y + 6, z); };
  const elephants = (t) => { const [x, y, z] = heroes.elephants(t); return at(7, x, y + 3, z); };
  return [
    [0.02, 'bloom', null, 0.95, { send: 0.35 }],
    [7.35, 'uguisu', rel(14, 3, 22), 0.42, { ref: 30 }],
    [8.9, 'egret', rel(-13, -3, 26), 0.35, { ref: 24 }],
    [9.55, 'wings', rel(9, -4, 18), 0.22, { ref: 24 }],
    [11.15, 'stationChime', at(0, J.STATION.x, 24, 8), 0.5, { ref: 55, floor: 0.35, send: 0.2 }],
    [12.5, 'crow', rel(-22, 9, 40), 0.3, { ref: 35 }],
    [13.5, 'chime', at(0, J.PAGODA.x, 62, J.PAGODA.z), 0.42, { ref: 70, floor: 0.4, send: 0.3 }],
    [14.15, 'bonsho', ground(0, J.SHRINE.x, J.SHRINE.z, 6), 0.8, { ref: 130, floor: 0.55, send: 0.3 }],
    [15.25, 'woodknock', ground(0, J.BAMBOO.x, J.BAMBOO.z, 5), 0.5, { ref: 90, floor: 0.2 }],
    [15.7, 'uguisu', rel(-18, 2, 34), 0.34, { ref: 35, v: 1 }],
    [17.55, 'egret', rel(10, -2, 22), 0.4, { ref: 26, v: 2 }],
    [18.15, 'flap', felucca, 0.75, { ref: 30, floor: 0.3 }],
    [18.75, 'hoopoe', rel(-12, 1, 20), 0.34, { ref: 24 }],
    [19.35, 'creak', felucca, 0.42, { ref: 22, floor: 0.35 }],
    [20.15, 'flap', felucca, 0.5, { ref: 28, floor: 0.2, v: 2 }],
    [20.55, 'donkey', ground(1, E.VILLAGE.x + 20, E.VILLAGE.z - 20), 0.55, { ref: 80, floor: 0.25, send: 0.15 }],
    [21.7, 'camel', ground(1, 1126, -170, 3), 0.6, { ref: 55, floor: 0.35 }],
    [22.55, 'kite', rel(24, 30, 60), 0.3, { ref: 70, send: 0.25 }],
    [23.5, 'camel', ground(1, E.TOURIST_PARK.x - 6, 72, 3), 0.45, { ref: 55, floor: 0.2, v: 1 }],
    [30.35, 'tern', rel(14, 6, 24), 0.38, { ref: 28 }],
    [31.55, 'gull', rel(-26, 8, 38), 0.38, { ref: 38, v: 1 }],
    [32.3, 'puffin', rel(20, -4, 30), 0.3, { ref: 32 }],
    [33.15, 'bleat', rel(-28, -9, 52), 0.32, { ref: 40 }],
    [33.8, 'tern', rel(-10, 7, 22), 0.28, { ref: 26, v: 2 }],
    [35.7, 'gull', rel(30, 12, 48), 0.26, { ref: 42, v: 3 }],
    [36.75, 'crack', at(2, 1640, 90, -430), 0.75, { ref: 260, floor: 0.4, send: 0.35 }],
    [38.35, 'gull', rel(-20, 7, 32), 0.3, { ref: 34, v: 2 }],
    [39.25, 'carHorn', ground(3, 1020, -10), 0.34, { ref: 70, floor: 0.18, send: 0.2 }],
    [40.75, 'parrot', rel(16, 7, 28), 0.36, { ref: 32 }],
    [41.35, 'carHorn', ground(3, 1330, -30), 0.26, { ref: 65, v: 2 }],
    [42.05, 'monkey', rel(-17, -5, 32), 0.34, { ref: 34 }],
    [42.85, 'toucan', rel(22, -3, 36), 0.38, { ref: 38 }],
    [43.85, 'bellbird', rel(-30, -12, 55), 0.28, { ref: 50, send: 0.3 }],
    [45.4, 'toucan', rel(-26, -20, 60), 0.2, { ref: 50, v: 2, send: 0.35 }],
    [52.85, 'hawk', rel(18, 26, 60), 0.36, { ref: 70, send: 0.4, echo: 0.42 }],
    [54.15, 'splash', rel(10, -14, 26), 0.35, { ref: 32, send: 0.3 }],
    [54.9, 'raven', rel(-18, 6, 34), 0.36, { ref: 36, send: 0.35, echo: 0.45 }],
    [55.85, 'wings', rel(7, 2, 14), 0.45, { ref: 20 }],
    [56.9, 'hawk', rel(-40, 30, 120), 0.3, { ref: 90, v: 2, send: 0.55, echo: 0.5 }],
    [59.15, 'koel', rel(-20, 4, 34), 0.3, { ref: 36 }],
    [59.65, 'tuktuk', ground(5, 1330, 20), 0.32, { ref: 70, floor: 0.2 }],
    [60.35, 'templeBells', ground(5, N.TEMPLE.x, N.TEMPLE.z, 9), 0.6, { ref: 120, floor: 0.4, send: 0.25 }],
    [60.95, 'bikebell', ground(5, 1465, -18), 0.3, { ref: 45, floor: 0.2 }],
    [61.55, 'parrot', rel(15, 9, 28), 0.3, { ref: 30, v: 1 }],
    [62.45, 'peacock', ground(5, 1760, 64), 0.52, { ref: 60, floor: 0.4, send: 0.2 }],
    [63.25, 'brassbell', at(5, N.TAJ.x - 55, 20, -60), 0.34, { ref: 80, floor: 0.3, send: 0.45 }],
    [64.1, 'dove', rel(-9, 2, 18), 0.34, { ref: 22 }],
    [65.2, 'koel', rel(24, 0, 40), 0.24, { ref: 42, v: 1 }],
    [70.75, 'gull', rel(-16, 6, 26), 0.36, { ref: 30 }],
    [71.55, 'ferryHorn', rel(-30, -8, 60), 0.6, { ref: 70, send: 0.35 }],
    [72.9, 'gull', rel(13, 4, 20), 0.34, { ref: 24, v: 3 }],
    [73.7, 'crossing', ground(6, 1492, -50, 3), 0.42, { ref: 90, floor: 0.2 }],
    [74.9, 'gull', rel(-22, 10, 34), 0.28, { ref: 36, v: 1 }],
    [76.35, 'cockatoo', rel(22, 5, 40), 0.3, { ref: 42 }],
    [78.05, 'kookaburra', rel(-16, 4, 36), 0.5, { ref: 40, send: 0.15 }],
    [79.05, 'windmill', ground(6, A.WINDMILL.x, A.WINDMILL.z, 12), 0.34, { ref: 90, floor: 0.2 }],
    [79.55, 'magpie', rel(18, 6, 30), 0.32, { ref: 32 }],
    [81.05, 'fisheagle', rel(20, 14, 45), 0.46, { ref: 50, send: 0.2 }],
    [82.1, 'gnu', ground(7, K.CROSSING.x - 12, K.CROSSING.z - 6), 0.5, { ref: 55, floor: 0.2 }],
    [82.55, 'gnu', ground(7, K.CROSSING.x + 4, K.CROSSING.z + 4), 0.55, { ref: 55, floor: 0.25, v: 2 }],
    [82.9, 'splash', ground(7, K.CROSSING.x, K.CROSSING.z, 1), 0.55, { ref: 45, floor: 0.2 }],
    [83.15, 'gnu', ground(7, K.CROSSING.x + 20, K.CROSSING.z + 12), 0.45, { ref: 50, floor: 0.2, v: 1 }],
    [83.5, 'splash', ground(7, K.CROSSING.x + 8, K.CROSSING.z + 3, 1), 0.45, { ref: 45, v: 3 }],
    [83.95, 'hippo', ground(7, K.HIPPO_POOL.x, K.HIPPO_POOL.z, 1), 0.65, { ref: 80, floor: 0.4, send: 0.15 }],
    [84.65, 'dove', rel(12, 3, 22), 0.28, { ref: 24, v: 1 }],
    [85.25, 'hornbill', rel(-18, 4, 30), 0.26, { ref: 32 }],
    [86.25, 'trumpet', elephants, 0.72, { ref: 50, floor: 0.55, send: 0.2 }],
    [87.05, 'elephantRumble', elephants, 0.85, { ref: 45, floor: 0.6 }],
    [87.75, 'lion', ground(7, K.LIONS.x, K.LIONS.z), 0.55, { ref: 160, floor: 0.2, send: 0.35 }],
  ].map(([t, call, place, gain, o = {}]) => ({ t, call, place, gain, ...o }));
}

export const WILD = [
  ['uguisu', 'warbler', 'crow', 'warbler'],
  ['sparrow', 'sparrow', 'dove', 'egret', 'hoopoe'],
  ['tern', 'gull', 'bleat', 'tern'],
  ['warbler', 'parrot', 'warbler', 'toucan', 'monkey'],
  ['raven', 'warbler', 'raven'],
  ['sparrow', 'parrot', 'dove', 'crow', 'koel'],
  ['magpie', 'gull', 'magpie', 'cockatoo'],
  ['dove', 'warbler', 'hornbill', 'cowbell', 'sparrow'],
];

export function landmarks(scene) {
  const g = (w, x, z, dy = 3) => { const p = scene.ground(w, x, z, dy); return at(w, p[0], p[1], p[2]); };
  const elephants = (t) => { const [x, y, z] = scene.world.heroes.elephants(t); return at(7, x, y + 3, z); };
  return [
    ['bonsho', g(0, J.SHRINE.x, J.SHRINE.z, 6), 17, 0.7, 110], ['chime', at(0, J.PAGODA.x, 62, J.PAGODA.z), 11, 0.4, 60], ['stationChime', at(0, J.STATION.x, 24, 8), 23, 0.4, 55],
    ['donkey', g(1, E.VILLAGE.x + 20, E.VILLAGE.z - 20), 19, 0.5, 60], ['camel', g(1, 1126, -170), 9, 0.5, 45],
    ['churchBell', g(2, I.CHURCH.x, I.CHURCH.z, 14), 29, 0.5, 90], ['crack', at(2, 1640, 90, -430), 21, 0.5, 220],
    ['carHorn', g(3, 1180, -30), 8, 0.3, 55], ['templeBells', g(5, N.TEMPLE.x, N.TEMPLE.z, 9), 13, 0.55, 90], ['tuktuk', g(5, 1262, 40), 7, 0.3, 45],
    ['peacock', g(5, 1760, 64), 18, 0.45, 55], ['ferryHorn', at(6, A.QUAY.x + 40, 8, -60), 26, 0.55, 90], ['crossing', g(6, 1492, -50), 12, 0.35, 60],
    ['hippo', g(7, K.HIPPO_POOL.x, K.HIPPO_POOL.z, 1), 15, 0.55, 60], ['trumpet', elephants, 24, 0.6, 50], ['lion', g(7, K.LIONS.x, K.LIONS.z), 31, 0.45, 110],
  ].map(([call, place, every, gain, ref], i) => ({ call, place, every, gain, ref, send: 0.25, v: i % 3 }));
}
