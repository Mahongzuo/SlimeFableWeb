import * as T from 'three';
import type { Vec } from '../../../../slime/types';
import type { LifeData } from '../../../../life/state';
import { Build, bronze, ivory, iron, green } from '../build';
import { palace } from '../sites';
import { town } from './people';
import { party, paid, stations, finished, read } from './diary';
import {
  Craft,
  cart,
  hat,
  cone,
  blue,
  wood,
  red,
  rose,
  foam,
  sun,
  cream,
  oak,
  pi,
  cos,
  sin,
  tau,
} from './craft';
export const flowers: Vec[] = [
  [-24, 2.4, 58],
  [47, 2.4, 58],
  [3.5, 7.4, -17],
];
export const gust: Vec[] = [
  [18, 3.54, 39],
  [26, 4.23, 39],
  [34, 4.92, 39],
  [49, 2.4, 38],
];
export const mirrors: Vec[] = [
  [42, 2.4, 31],
  [69, 2.4, 37],
  [78, 10.4, 9],
];
export const pad: Vec = [60, 10.4, 10],
  lamp: Vec = [70, 10.4, 9];
export const fir: Vec = [-84, 2.4, 24],
  den: Vec = [-87, 2.4, 17];
export const route: Vec[] = [
  [-114, 0, 3],
  [-115, 0, 0],
  [-116, 0, -4],
  [-114, 0, -8],
];
export const colors = [rose, blue, sun];
export const poolPath: Vec[] = [
  [0, 3.45, 10],
  [6, 3, -12],
  [-12, 3.4, -12],
  [-31, 3, -12],
  [-47, 3.4, -12],
  [-23, 3.35, 9],
  [-57, 11.5, -15],
  [-44, 7.39, -3.25],
  [-44, 3.56, 10],
];
export const clues: Vec[] = [
  [-11, 2.4, 55],
  [-63, 2.4, 58],
  [35, 2.4, 52],
  [-22, 2.4, 47],
  [0, 7.4, -11],
  [-29, 2.4, 47],
  [31, 2.58, 46],
  [4, 1.1, 86],
  [0, 1.1, 93],
  [0, 2.57, 51],
  [-119, 0.3, -14],
  [-122, 0.3, 18],
];
function pin() {
  return new Craft()
    .add('cap', cream, 0, 0.39, 0, 0.46, 0.8, 0.46)
    .ball(cream, 0, 0.89, 0, 0.29, 0.41, 0.29)
    .rod(red, 0, 0.69, 0, 0.29, 0.1);
}
function painting() {
  const k = new Craft().box(0x86bfb7, 0, 0, 0, 1.95, 1.32, 0.04);
  k.box(0x73945a, 0, -0.38, 0.041, 1.94, 0.555, 0.035);
  k.ball(cream, -0.71, 0.41, 0.042, 0.28, 0.28, 0.031);
  for (let j = -2; j <= 2; j++) {
    k.box(0xdad4af, j * 0.337, 0, 0.074, 0.331, 0.49, 0.043);
    k.ball(j ? 0x83b4be : blue, j * 0.337, 0.236, 0.104, 0.333, j ? 0.243 : 0.53, 0.07);
    k.box(green, j * 0.337, -0.03, 0.137, 0.162, 0.41, 0.03);
  }
  for (let i = 0; i < 22; i++)
    k.ball([rose, red, sun][i % 3], 0.83 * sin(i * 2.4), -0.431 + 0.14 * cos(i), 0.094, 0.106, 0.104, 0.046);
  return k;
}
export function scenery(b: Build, life: LifeData) {
  const root = b.root,
    g = b.id === palace,
    n = g ? 0 : 1,
    s = town(b);
  const mesh = (a: Craft, p?: Vec, glow = false) => {
    const m = a.mesh(root, p, glow);
    m.visible = false;
    return m;
  };
  const sign = mesh(
    new Craft().add('gem', sun, 0, 0, 0, 0.54, 1, 0.54).add('ring', cream, 0, 0, 0, 0.84, 0.84, 0.83),
    undefined,
    true,
  );
  const decor = new Craft();
  for (let j = 0; j < 3; j++) {
    const [x, y, z] = stations[6 + n * 3 + j];
    decor.rod(oak, x, y + 1.03, z, 0.121, 2.12).box(green, x, y + 1.58, z, 1.29, 0.75, 0.126);
    for (const d of [-1, 1]) decor.add('gem', sun, x, y + 1.58, z + d * 0.109, 0.58, 0.51, 0.129);
    decor.ball(cream, x, y + 2.16, z, 0.31);
  }
  decor.mesh(root);
  const gifts = g ? flowers.map((p, i) => mesh(new Craft().bouquet(0, 0, 0, colors[i]), p)) : [];
  const canvas = g ? mesh(painting(), [49, 4.51, 44.17]) : null;
  const loose = g ? mesh(cone(), [-84, 5.9, 24.41]) : mesh(hat());
  loose.scale.setScalar(g ? 0.51 : 1);
  const stock = g
    ? mesh(
        new Craft()
          .add('cap', wood, 0, 0, 0, 0.98, 0.44, 0.87, pi)
          .rod(oak, 0, 0.226, 0, 0.95, 0.064)
          .ball(0xac6740, -0.2, 0.32, 0, 0.27, 0.42, 0.29)
          .ball(oak, 0.112, 0.31, 0.17, 0.29, 0.37, 0.29)
          .ball(wood, 0.24, 0.27, -0.13, 0.26, 0.33, 0.25)
          .add('ring', oak, 0, 0.39, 0, 0.91, 0.97, 0.95),
        [-85.7, 2.64, 19.2],
      )
    : null;
  const signs = g
    ? []
    : mirrors.map((p) =>
        mesh(
          new Craft()
            .rod(bronze, 0, 0.81, 0, 0.133, 1.68)
            .add('ring', bronze, 0, 1.51, 0, 1.44, 1.44, 1.44)
            .ball(0x98d2dc, 0, 1.51, 0, 1.24, 1.24, 0.144),
          p,
        ),
      );
  if (!g)
    new Craft()
      .rod(bronze, 0, 0.08, 0, 2.4, 0.19)
      .add('ring', foam, 0, 0.193, 0, 2, 2, 0.35, 0, 0, pi / 2)
      .mesh(root, pad);
  const tower = g
    ? null
    : new Craft()
        .add('cap', ivory, 0, 1.35, 0, 1.74, 2.89, 1.74)
        .rod(red, 0, 2.84, 0, 1.6, 0.18)
        .rod(cream, 0, 3.42, 0, 1, 1.01)
        .add('cap', red, 0, 4.1, 0, 1.55, 0.44, 1.55)
        .mesh(root, lamp);
  const beam = new T.Mesh(
    new T.ConeGeometry(5.7, 109, 20, 1, true).translate(0, -54.5, 0).rotateX(-pi / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.119,
      depthWrite: false,
      color: sun,
      blending: T.AdditiveBlending,
    }),
  );
  beam.position.set(70, 13.81, 9);
  beam.visible = false;
  root.add(beam);
  const boat = mesh(
    new Craft().ball(cream, 0, 0, 0, 0.82).ball(sun, 2, 0, 0, 0.71).ball(red, 4, 0, 0, 0.74),
    [33, 1, 132],
    true,
  );
  const rings = mesh(new Craft().add('ring', foam, 0, 0, 0, 2.29, 2.29, 1), undefined, true);
  const ghost = mesh(new Craft().ball(foam, 0, 0.42, 0, 1, 0.83, 0.97));
  ghost.material.transparent = true;
  ghost.material.opacity = 0.37;
  ghost.material.depthWrite = false;
  const balls = Array.from({ length: g ? 3 : 1 }, () =>
    mesh(
      g
        ? cone()
        : new Craft()
            .ball(ivory, 0, 0, 0, 1.12)
            .add('ring', blue, 0, 0, 0, 1.11, 1.11, 1.11)
            .add('ring', red, 0, 0, 0, 1.11, 1.11, 1.11, 0, pi / 2),
    ),
  );
  const pins = g ? Array.from({ length: 6 }, () => mesh(pin())) : [];
  const net = new Craft();
  for (let i = 0; i < 5; i++) net.box(cream, 0, i * 0.21, 0, 17, 0.031, 0.04);
  for (let i = -16; i <= 16; i++) net.box(ivory, i * 0.51, 0.42, 0, 0.027, 0.88, 0.028);
  for (const d of [-1, 1]) net.rod(red, d * 8.63, -0.18, 0, 0.14, 2.83);
  const fence = mesh(net, [-23, 4.4, 9]);
  const obstacles = g
    ? [-1, 1].map((d) =>
        mesh(new Craft().ball(0x94866e, 0, 0.31, 0, 1.52, 1.26, 1.44), [-78 + d * 2, 2.4, 11 + d * 1.57]),
      )
    : [];
  const invitation = mesh(
    new Craft()
      .rod(bronze, 0, 1, 0, 0.13, 2)
      .add('cap', sun, 0, 2, 0, 1.21, 1, 1.21)
      .ball(iron, 0, 1.47, 0, 0.3),
    party[n],
  );
  const flare = new Craft();
  for (let i = 0; i < 52; i++) {
    const u = (i * tau) / 52;
    flare.ball(i % 3 ? sun : rose, 9 * cos(u), 3 + 0.85 * sin(6 * u), 6 * sin(u), 0.218, 0.37, 0.218);
  }
  const fest = mesh(flare, g ? [0, 7.4, -14] : [62, 10.4, 9], true);
  const floats = new Craft();
  for (let i = 0; i < 32; i++)
    floats.ball(i % 2 ? cream : sun, 24 * sin(i * 2.4), 0.34, 26 * cos(i * 1.71), 0.42, 0.65, 0.42);
  const lamps = mesh(floats, [32, 0, 94], true);
  const rain = new Craft();
  for (let j = 0; j < 32; j++)
    rain.ball(g ? foam : cream, 1.1 * sin(j), 2.8 * sin((j * pi) / 32), j * 0.125, 0.12);
  const spray = mesh(rain, undefined, true);
  const rolling = mesh(
    g ? cart(green, true) : new Craft().rod(oak, 0, 1.4, 0, 0.097, 2.8).add('cap', red, 0, 2.6, 0, 3, 0.66, 3),
  );
  const beach = mesh(new Craft().ball(red, 0, 0.53, 0, 1.02).add('ring', cream, 0, 0.53, 0, 1.03, 1.03, 1.1));
  const parcel = mesh(new Craft().bouquet());
  const trail = new Craft();
  for (let j = 0; j < 11; j++)
    trail.add('gem', foam, j * 0.29, 0.35 + 0.25 * sin(j), cos(j) * 0.4, 0.118, 0.24, 0.13);
  const breeze = mesh(trail, undefined, true);
  const folds=new Craft();
  for(let j=0;j<5;j++)for(const side of [-1,1]){
    const x=j*.48,z=cos(j)*.38,h=.6+.29*sin(j);
    folds.add('gem',j%2?cream:red,x+side*.096,h,z,.25,.047,.28,0,side*.48,side*.55);
    folds.add('gem',foam,x+side*.065,h-.03,z-.145,.16,.04,.16,0,-side*.4,side*.55);
  }
  const paper=mesh(folds,undefined,true);
  return {
    pins,
    balls,
    rings,
    ghost,
    fence,
    sign,
    obstacles,
    parcel,
    loose,
    spray,
    beach,
    rolling,
    breeze,paper,
    update(t: number, active: number, target: Vec | undefined) {
      const show = finished(life, n);
      s.hat = paid(life, 3);
      s.volley = active === 10;
      s.flash = beam.visible ? Math.max(0, cos(beam.rotation.y + 1.64)) : 0;
      if (tower) tower.rotation.y = t * 0.18;
      beam.visible = boat.visible = !g && paid(life, 5) && (s.night || s.fest > 0);
      beam.rotation.set(0.118, sin(t * 0.28) * 1.77 - 0.55, 0, 'YXZ');
      boat.scale.setScalar(0.78 + 0.32 * sin(t * 3));
      signs.forEach((m, j) => {
        m.visible = active === 5 || paid(life, 5);
        m.rotation.y = j < read(life, 'step/5') - 1 ? -j * 0.58 : t;
      });
      gifts.forEach((m, j) => (m.visible = read(life, 'step/0') > j + 1 || paid(life, 0)));
      if (canvas) canvas.visible = paid(life, 2);
      if (stock) stock.visible = paid(life, 1);
      invitation.visible = show;
      fest.visible = s.fest > 0;
      lamps.visible = !g && s.fest > 0;
      lamps.position.y = 0.2 + 0.12 * sin(t * 2);
      fest.rotation.y = t * 0.31;
      sign.visible = !!target && active !== 10;
      if (target) {
        sign.position.set(target[0], target[1] + 2.42 + 0.27 * sin(t * 3), target[2]);
        sign.rotation.y = t;
      }
      if (!g && active !== 3) loose.visible = false;
      if (g) loose.visible = active === 1 && read(life, 'step/1') === 1;
      fence.visible = active === 10;
      if (active !== 7) {
        for (const m of [...pins, ...obstacles]) m.visible = false;
      }
      if (active !== 7 && active !== 10) for (const m of balls) m.visible = false;
      if (active !== 9) {
        rings.visible = false;
        ghost.visible = false;
      }
      if (active !== 6) parcel.visible = false;
    },
  };
}
