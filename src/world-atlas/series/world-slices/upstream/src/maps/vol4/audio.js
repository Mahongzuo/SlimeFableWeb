import { CAVITIES } from './meta.js';
const centers = [
  [1250, 0],
  [1180, 0],
  [1185, 0],
  [1420, 0],
  [1180, 0],
  [1500, 30],
  [1390, -64],
  [1240, 0],
];
export const WILD = [
  ['dove', 'sparrow'],
  ['gull', 'dove'],
  ['warbler', 'sparrow'],
  ['dove', 'warbler'],
  ['egret', 'sparrow'],
  ['egret', 'warbler'],
  ['crow', 'sparrow'],
  ['gull', 'tern'],
];
export function buildMapVoices(scene, road, G) {
  centers.forEach(([x, z], i) => {
    scene.bed(
      i,
      ['windSoft', 'windSoft', 'windSand', 'windCold', 'windSand', 'windSoft', 'windSoft', 'windGrass'][i],
      0.27,
    );
    scene.bed(i, [2, 5, 7].includes(i) ? 'cicada' : 'leaves', 0.18);
    scene.points(i, 'murmur', [G(i, x, z, 2)], 57, 0.52);
    scene.points(
      i,
      ['traffic', 'stream', 'murmur', 'river', 'traffic', 'boat', 'stream', 'lap'][i],
      [G(i, x, z, 1)],
      75,
      0.62,
    );
    if (i !== 2) scene.boats(i, 24, 0.46, { loop: [3, 4, 5].includes(i) ? 'lap' : 'boat' });
    const f = CAVITIES[i];
    scene.points(
      i,
      i === 0 || i === 4 ? 'train' : i === 2 ? 'windCanyon' : 'stream',
      [[f.x, f.y, (i % 2 ? -1 : 1) * f.x * Math.tan(Math.PI / 8)]],
      20,
      0.39,
      { through: true, send: 0.42 },
    );
  });
  scene.points(3, 'river', [G(3, 1470, 305, 12)], 115, 0.94);
  scene.points(4, 'stream', [G(4, 1610, -56, 9)], 78, 0.82);
  scene.points(6, 'frogs', [G(6, 1350, 106, 1)], 64, 0.41);
  scene.points(7, 'grass', [G(7, 1500, -106, 1)], 84, 0.51);
}
export const periodicCues = () => [];
export const landmarks = (scene) =>
  centers.map(([x, z], w) => ({
    call: ['churchBell', 'guitarPhrase', 'dove', 'gull', 'ferryHorn', 'templeBells', 'woodknock', 'bellbird'][w],
    place: { w, p: scene.ground(w, x, z, 3) },
    every: 18 + w,
    gain: 0.47,
    ref: 85,
    send: 0.23,
    v: w % 3,
  }));
export const flightCues = (scene) =>
  landmarks(scene).map((q, i) => ({ ...q, t: [11, 21, 30, 41, 49, 61, 73, 83][i], floor: 0.25 }));
