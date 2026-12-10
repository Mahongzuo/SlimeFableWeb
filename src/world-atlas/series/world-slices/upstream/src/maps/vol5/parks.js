import * as K from './kit.js';
const { box, ball, rod, wood, steel, green, ivory, lawn, pave } = K;
export function park(c, g, p) {
  const { id, x, y, z } = p;
  box(g, lawn, 0, -0.015, 0, 99, 0.042, 93);
  // Two curving paths skirt a pond. The paved crossing remains at grade.
  for (let j = 0; j < 64; j++) {
    let a = (j * Math.PI) / 32,
      b = a + Math.PI / 32,
      pt = (t, r) => [(34 + r) * Math.cos(t), 0.058, (28 + r) * Math.sin(t) + 3 * Math.sin(3 * t)];
    g.style(pave);
    g.quad(pt(a, 2), pt(a, -2), pt(b, -2), pt(b, 2));
    if (j % 8 === 0) {
      let [u, , v] = pt(a, 4);
      g.at(u, 0.03, v, Math.PI / 2 - a, () => K.bench(g, 2.7));
    }
  }
  box(g, pave, 0, 0.032, 0, 3.2, 0.037, 93);
  if (id === 'Millennium' || id === 'Jackson') {
    K.fountain(g, 0, 0.08, 0, 8);
    for (let u of [-1, 1])
      for (let v of [-1, 1]) {
        box(g, green, u * 16, 0.04, v * 10, 21, 0.47, 9);
        for (let k = -4; k <= 4; k++) K.bloom(g, u * 16 + k * 2, 0.51, v * 10, k + 4);
      }
  } else {
    for (let j = 0; j < 60; j++) {
      let pt = (a, r) => [
        r * (23 + 2 * Math.sin(3 * a)) * Math.cos(a),
        0.082,
        r * (14 + 2 * Math.sin(4 * a)) * Math.sin(a),
      ];
      g.style(K.water);
      g.triangle([0, 0.082, 0], pt(((j + 1) * Math.PI) / 30, 1), pt((j * Math.PI) / 30, 1));
    }
    for (let j = -45; j <= 45; j++) {
      let Z = j * 0.35,
        Y = 0.12 + 1.65 * Math.cos((j * Math.PI) / 92);
      box(g, wood, 0, Y - 0.15, Z, 3.6, 0.15, 0.348);
      for (let u of [-1, 1]) {
        if (j % 4 === 0) box(g, steel, u * 1.72, Y, Z, 0.061, 1, 0.06);
        rod(
          g,
          wood,
          [u * 1.72, Y + 1, Z],
          [u * 1.72, 1.12 + 1.65 * Math.cos(((j + 1) * Math.PI) / 92), Z + 0.35],
          0.053,
        );
      }
    }
    if (id === 'RainierPark') {
      for (let j = -8; j <= 8; j++) {
        let H = 12 + 10 * Math.cos(j * 0.31) ** 2;
        ball(g, K.stone, 3 * j, H * 0.29, -25, 5, H * 0.69, 5, 8);
      }
      c.world.water.fall(
        c.i,
        [
          [5, y + 18, z - 21],
          [11, y + 17, z - 21],
        ],
        [0, 1],
        { drop: 18, speed: 4.8, spread: 1 },
      );
      c.block(x + 8, z - 25, 20, 5, 0, y + 22);
    }
  }
  for (let j = 0; j < 72; j++) {
    let a = j * 2.399,
      r = 1 + (j % 11) * 0.018,
      u = 38 * r * Math.cos(a),
      v = 34 * r * Math.sin(a);
    if (Math.abs(u) < 4) continue;
    c.add(
      c.i === 7 ? (j % 2 ? 'cedar' : 'cedar2') : c.i === 6 ? 'cypress' : j % 2 ? 'maple' : 'broad',
      x + u,
      y,
      z + v,
      a,
      0.63 + 0.058 * (j % 13),
    );
  }
}
