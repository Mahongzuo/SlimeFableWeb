import { blocks } from './strip-plan.js';
import { envelope, tower } from './skyline.js';
// District-scale features use the same shoreline and road queries as the controller.
import * as K from './kit.js';
import { rng } from '../../lib/math.js';
import { keys, shore, inside, grade, nearest, sites, river, segments, centers, reserve, circuit } from './plan.js';
import { lots } from './districts.js';
import { extras } from './quarters.js';
const { box, rod, cyl, ball, paint, white, wood, iron, steel, red, ivory, glass, green, amber, brick, cement } = K;
export const infill = Array.from({ length: 8 }, () => []);
export function regions(c) {
  const i = c.i,
    r = rng(9272 + i),
    H = (x, z) => c.h(x, z),
    near = (x, z) => nearest(i, x, z).d;
  const clear = (x, z, radius) =>
    inside(x, z, radius) &&
    near(x, z) > radius + 12 &&
    !sites[i].some((p) => Math.hypot(p.x - x, p.z - z) < radius + 63) &&
    !lots[i].some((p) => Math.hypot(p.x - x, p.z - z) < radius + Math.max(p.w, p.d) * 0.61) &&
    !extras[i].some((p) => Math.hypot(p.x - x, p.z - z) < radius + 16);
  function solid(x, z, w, d, h, yaw = 0, home = false, height = 0) {
    c.block(x, z, w / 2, d / 2, yaw, h);
    infill[i].push({ x, z, w, d, yaw, home, height, highrise: height > 72 });
  }
  function plant(x, z, k, s = 1) {
    let y = H(x, z);
    if (y < 0.65 || near(x, z) < 13 || !inside(x, z, 5)) return;
    c.add(k, x, y - 0.18, z, r() * 6.28, s * (0.75 + 0.55 * r()));
  }
  // Ground-sampled ribbons trace paths through groves. Split at water and roads.
  function path(points, width, mat) {
    for (let j = 1; j < points.length; j++) {
      let [a, b] = points[j - 1],
        [x, z] = points[j],
        L = Math.hypot(x - a, z - b),
        n = Math.ceil(L / 3),
        u = ((z - b) * width) / (2 * L),
        v = ((a - x) * width) / (2 * L);
      const p = (k, s) => {
        let X = a + ((x - a) * k) / n + s * u,
          Z = b + ((z - b) * k) / n + s * v;
        return [X, H(X, Z) + 0.085, Z];
      };
      for (let k = 0; k < n; k++) {
        let A = p(k, 1);
        if (A[1] < 0.32 || near(A[0], A[2]) < 13) continue;
        let g = c.geo(A[0], A[2]);
        g.style(mat);
        g.quad(A, p(k, -1), p(k + 1, -1), p(k + 1, 1));
      }
    }
  }
  function greenbelt(x, z, w, d, kind) {
    const p = (a, f) => [x + Math.cos(a) * w * f, z + Math.sin(a) * d * f + Math.sin(3 * a) * d * 0.11];
    path(
      Array.from({ length: 97 }, (_, j) => p((j * Math.PI) / 48, 0.77 + 0.06 * Math.cos((j * Math.PI) / 12))),
      5.4,
      cement,
    );
    path(
      Array.from({ length: 61 }, (_, j) => [x + w * (j / 30 - 1), z + Math.sin(j * 0.16) * d * 0.24]),
      4,
      ivory,
    );
    for (let j = 0; j < (w * d) / 31; j++) {
      let X = x + (r() * 2 - 1) * w,
        Z = z + (r() * 2 - 1) * d;
      let a = (X - x) / w,
        b = (Z - z) / d;
      if (
        Math.abs(b - Math.sin((a + 1) * 4.8) * 0.24) < 0.045 ||
        Math.hypot(a, b) < 0.44 ||
        Math.abs(Math.hypot(a, b) - 0.76) < 0.045 ||
        sites[i].some((s) => Math.hypot(X - s.x, Z - s.z) < 68)
      )
        continue;
      if (Math.sin(X / 24) + Math.sin(Z / 19) < -0.93) continue;
      plant(X, Z, r() < 0.7 ? kind : i === 7 ? 'cedar2' : 'broad2', 1.3);
    }
  }
  // Trees follow actual curbs. Leave crossings and driveway sight lines open.
  if ([3, 5, 6, 7].includes(i))
    for (const { a, b, main, scenic } of segments[i]) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        L = Math.hypot(dx, dz);
      if (i === 5 && !main && !scenic && Math.abs(a[1]) > 50) continue;
      if (i === 6 && !scenic) continue;
      for (let t = 19; t < L - 16; t += i === 3 ? 16 : 21)
        for (let side of [-1, 1]) {
          const x = a[0] + (dx * t + side * dz * 14) / L,
            z = a[1] + (dz * t - side * dx * 14) / L;
          if (shore(i, x, z) < 22 || lots[i].some((p) => Math.hypot(x - p.x, z - p.z) < 12)) continue;
          plant(
            x,
            z,
            ['', '', '', 'mango', '', 'datepalm', 'cypress', 'cedar'][i],
            i === 5 ? 1.75 : i === 3 ? 1.44 : 1.13,
          );
        }
    }
  // Freight piers face the Sound. The crane rail, lattice booms and container
  // stacks share one quay datum along the irregular western waterline.
  if (i === 7)
    for (let z of [-389, -296, -203]) {
      let x = 1020;
      while (x < 1450 && shore(i, x, z) < 15) x += 2;
      if (near(x, z) < 55) continue;
      const g = c.geo(x, z);
      g.at(x, 0, z, 0, () => {
        box(g, cement, -52, -18, 0, 124, 21, 69);
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 8; b++)
            for (let h = 0; h < 1 + ((a + b) % 3); h++)
              box(
                g,
                [brick, K.blue, ivory, green][(a + 3 * b + h) % 4],
                -10 - 12 * a,
                3 + 2.55 * h,
                b * 6 - 21,
                11.6,
                2.54,
                2.6,
              );
        for (let t of [-19, 19]) {
          for (let side of [-1, 1]) {
            for (let X of [-109, -86]) rod(g, red, [X, 3, t + side * 6], [-98, 36, t + side * 4], 1.12);
            rod(g, red, [-98, 36, t + side * 4], [-98, 53, t], 0.8);
            for (let X of [-159, -72]) rod(g, steel, [-98, 53, t], [X, 36, t + side * 3], 0.18);
          }
          box(g, red, -115, 35, t, 92, 1.6, 7);
          box(g, ivory, -112, 31, t, 5, 4, 4);
          rod(g, iron, [-135, 35, t], [-135, 14, t], 0.18);
          box(g, amber, -135, 13, t, 3, 1, 9);
        }
      });
    }
  // Slip fingers in the sheltered lagoon behind Miami Beach.
  if (i === 2)
    for (let z = -415; z < -314; z += 31) {
      let x = 1500;
      while (x < 1690 && shore(i, x, z) > 4) x += 1;
      if (near(x, z) < 23 || near(x + 53, z) < 20) continue;
      let g = c.geo(x, z);
      box(g, wood, x + 22, 1, z, 83, 0.55, 2.3);
      for (let j = 0; j < 6; j++) {
        let X = x + 12 + j * 9,
          Z = z + (j % 2 ? 9 : -9);
        if (H(X, Z) > -0.5) continue;
        ball(g, white, X, 0.33, Z, 2.45, 1.31, 7.1, 12);
        box(g, glass, X, 1.4, Z, 3.2, 1.45, 6);
        box(g, ivory, X, 2.85, Z, 3.7, 0.22, 6.6);
        if (j % 3 === 0) cyl(g, steel, X, 3, Z, 0.12, 13);
      }
    }
  // Use the vacant shoulders of selected civic parcels. Keep the central
  // building, approach, sight line and public entrance clear on the street axis.
  const build = (x, z, w, d, height, v) => {
    let y = H(x, z),
      g = c.geo(x, z);
    g.at(x, y, z, 0, () => {
      box(g, cement, 0, -9, 0, w - 0.09, 9, d - 0.09);
      tower(g, i, w, d, height, v);
    });
    solid(x, z, w, d, y + height + 6, 0, false, height);
  };
  const edges = new Set(
    'Empire Chrysler OneWorld Flatiron GrandCentral Library Rockefeller Exchange Willis Wrigley Tribune Merchandise Freedom Brickell Bayside CityHall USBank Transamerica Salesforce Columbia Smith SeattleLibrary'.split(
      ' ',
    ),
  );
  for (const p of sites[i]) {
    if (!edges.has(p.id)) continue;
    let cap = envelope(i, p.j, p.k);
    for (let side of [-1, 1])
      for (let k of [-1, 0, 1]) {
        let x = p.x + side * 56,
          z = p.z + k * 32,
          w = p.id === 'Empire' ? 15 : 19,
          d = 24 + r() * 5;
        if ((p.id === 'Empire' && !k) || near(x, z) < 24 || shore(i, x, z) < 26 || Math.abs(H(x, z) - p.y) > 5)
          continue;
        if (lots[i].some((b) => Math.hypot(x - b.x, z - b.z) < 30)) continue;
        let height = Math.round(26 + cap * (0.18 + 0.62 * r() ** 2));
        build(x, z, w, d, height, Math.floor(r() * 120));
      }
  }
  // Compact city blocks have internal wings, service courts and mechanical penthouses.
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 8; k++) {
      if (
        (i === 4 && (blocks[k][j] || envelope(i, j, k) < 51)) ||
        (!circuit(i, j, k) && envelope(i, j, k) < 40) ||
        reserve(i, j, k) ||
        sites[i].some((p) => p.j === j && p.k === k)
      )
        continue;
      let [x, z] = centers(i, j, k),
        h = H(x, z);
      if (h < 2 || shore(i, x, z) < 40 || !clear(x, z, 17)) continue;
      const cap = envelope(i, j, k);
      if (cap > 33 || (i === 0 && k < 5)) {
        // Broad floor plates anchor each cluster. Rear wings close the finer
        // Manhattan lots, leaving a service alley between adjacent buildings.
        const tall = cap > 70,
          split = i === 0 && j % 3 !== 1 && near(x, z) > 64;
        let width = split ? 23 : 29 + r() * 13,
          depth = 28 + r() * 10;
        for (let side of split ? [-1, 1] : [0]) {
          let X = x + side * 14,
            Z = z + (r() - 0.5) * 5;
          if (near(X, Z) < 38 || !inside(X, Z, 32) || shore(i, X, Z) < 27) continue;
          if (
            lots[i].some(
              (b) =>
                Math.abs(X - b.x) <
                  width * 0.5 + Math.abs(Math.cos(b.yaw)) * b.w * 0.5 + Math.abs(Math.sin(b.yaw)) * b.d * 0.5 + 1 &&
                Math.abs(Z - b.z) <
                  depth * 0.5 + Math.abs(Math.sin(b.yaw)) * b.w * 0.5 + Math.abs(Math.cos(b.yaw)) * b.d * 0.5 + 1,
            )
          )
            continue;
          const height = Math.round(
            25 + cap * (tall ? 0.46 + 0.68 * r() : 0.27 + 0.41 * r()) * (side === 1 ? 0.64 : 1),
          );
          build(X, Z, width, depth, height, Math.floor(r() * 120));
        }
      } else if (i === 3 || i === 6 || i === 7 || i === 5) {
        for (let a = 0; a < 55; a++) {
          let X = x + (r() - 0.5) * 50,
            Z = z + (r() - 0.5) * 42;
          if (Math.abs(H(X, Z) - h) < 7)
            plant(
              X,
              Z,
              i === 7 ? 'cedar' : i === 3 ? 'mango' : i === 6 ? 'cypress' : 'datepalm',
              i === 3 ? 1.48 : 1.05,
            );
        }
      }
    }
  if (i === 0) {
    greenbelt(2915, -351, 213, 188, 'maple');
    // Working Brooklyn waterfront, alternating brick sheds and finger piers.
    for (let x = 1810; x < 3030; x += 87) {
      let z = river(i, x) + 98;
      if (near(x, z) < 30 || near(x, z - 47) < 21) continue;
      let g = c.geo(x, z);
      box(g, wood, x, 1, z - 24, 21, 1.2, 72);
      for (let a of [-1, 1]) for (let j = 0; j < 7; j++) box(g, iron, x + a * 9, -17, z - 56 + j * 10, 0.8, 18, 0.8);
      for (let j = 0; j < 9; j++)
        box(g, [red, K.blue, ivory][j % 3], x + ((j % 3) - 1) * 4, 2.21, z - 42 + Math.floor(j / 3) * 11, 2.7, 2.5, 9);
    }
  }
  if (i === 1) {
    greenbelt(1505, -279, 164, 250, 'broad');
    // Navy Pier continues into the lake. Ferris wheel and terminal remain on the headland.
    let p = sites[i].find((s) => s.id === 'NavyPier'),
      g = c.geo(p.x, p.z);
    box(g, cement, 1160, 6, p.z, 285, 3.9, 44);
    for (let j = 0; j < 11; j++) {
      let x = 1040 + j * 20;
      box(g, brick, x, 9.9, p.z - 4, 19.95, 9, 22);
      K.frustum(g, steel, x, 18.9, p.z - 4, 20, 23, 19, 0.5, 4);
      for (let a of [-1, 1]) box(g, iron, x + a * 8, -25, p.z + 16, 1, 31, 1);
    }
    for (let X of [1560, 1880, 2200, 2520]) {
      let z = river(i, X),
        q = nearest(i, X, z);
      if (q.d > 35) continue;
      let g = c.geo(q.x, z);
      for (let a of [-1, 1]) {
        for (let j = -6; j < 6; j++) {
          let v = z + j * 9,
            Y = grade(i, q.x, v),
            x = q.x + a * 13;
          rod(g, red, [x, Y + 1, v], [x, Y + 7, v + 4.5], 0.39);
          rod(g, red, [x, Y + 7, v + 4.5], [x, Y + 1, v + 9], 0.39);
          box(g, red, x, Y + 6.6, v + 4.5, 0.64, 0.58, 9.1);
        }
      }
    }
  }
  if (i === 2) {
    for (let [x, z, w, d] of keys) {
      for (let a of [-1, 1]) {
        let X = x + a * w * 0.38,
          Z = z,
          Y = H(X, Z),
          g = c.geo(X, Z);
        if (Y < 2 || near(X, Z) < 24) continue;
        g.at(X, Y, Z, 0, () => {
          box(g, ivory, 0, -5, 0, 29, 9.6, 15);
          box(g, glass, 0, 0.4, 7.5, 26, 3.5, 0.18);
          box(g, paint(a > 0 ? '#e3ae78' : '#ffe8ca'), a * 5, 4.6, -1, 18, 3.4, 12);
          if (a > 0) K.frustum(g, red, 5, 8, -1, 20, 14, 12, 1, 2.4);
          else box(g, white, -5, 8, -1, 20, 0.31, 14);
          K.poolDeck(g, 0, 0.08, 15, 17, 7);
          K.pergola(g, -10, 0, 10, 6, 5);
        });
        solid(X, Z, 29, 15, Y + 9, 0, true);
        for (let j = 0; j < 11; j++) plant(X + a * (15 + r() * 6), Z + (r() - 0.5) * 39, 'coconut', 1.1);
        let end = Z + d + 13;
        box(g, wood, X, 1, end - 12, 3, 0.6, 32);
        box(g, white, X + 5, 0.1, end - 6, 4, 1.3, 13);
        box(g, glass, X + 5, 1.4, end - 6, 3, 1.6, 5);
        box(g, white, X + 5, 3, end - 6, 3.6, 0.18, 6);
      }
    }
    for (let j = 0; j < 650; j++) plant(1322 + 32 * Math.sin(j * 0.01) + r() * 32, -490 + j * 1.5, 'coconut', 1.15);
  }
  if (i === 3) {
    // A side-wheel riverboat with open galleries, a red paddle wheel and tall stacks.
    let x = 2250,
      z = river(i, x),
      g = c.geo(x, z);
    g.at(x, 0.12, z, 0, () => {
      box(g, iron, 0, 0, 0, 55, 1.8, 16);
      for (let h of [2, 5, 8]) {
        box(g, white, 0, h, 0, 55, 0.27, 17);
        box(g, ivory, 0, h + 0.27, 0, 43, 2.72, 10);
        for (let a of [-1, 1])
          for (let j = -12; j <= 12; j++) {
            box(g, white, j * 2, h, a * 8, 0.13, 3, 0.13);
            box(g, red, j * 2, h + 1, a * 8, 2, 0.1, 0.13);
            box(g, glass, j * 1.7, h + 0.8, a * 5.05, 1, 1.4, 0.11);
          }
      }
      box(g, white, 0, 11, 0, 53, 0.3, 16);
      box(g, brick, 10, 11.3, 0, 9, 3, 8);
      for (let a of [-1, 1]) {
        cyl(g, iron, 17, 11.3, a * 4, 1, 14);
        cyl(g, goldTrim, 17, 24, a * 4, 1.3, 0.8);
      }
      for (let j = 0; j < 18; j++) {
        let t = (j * Math.PI) / 9;
        box(g, red, -28 + 4 * Math.cos(t), 3.8 + 4 * Math.sin(t), 0, 0.64, 0.52, 13);
      }
    });
  }
  if (i === 4) {
    const g = c.geo(3100, -774);
    g.at(3100, 16.07, -774, 0, () => {
      box(g, K.asphalt, 0, -0.12, -32, 434, 0.16, 36);
      box(g, cement, 0, -0.14, 28, 305, 0.16, 69);
      for (let a = -200; a <= 200; a += 15) box(g, white, a, 0.05, -32, 7, 0.02, 0.58);
      for (let d of [-1, 1]) {
        box(g, white, 0, 0.05, -32 + d * 16, 427, 0.02, 0.26);
        for (let j = -5; j <= 5; j++) box(g, white, d * 194, 0.051, -32 + j * 2.5, 12, 0.02, 1.4);
      }
      for (let j = -2; j <= 2; j++) {
        let x = j * 56;
        box(g, steel, x, 0, 55, 49, 12, 29);
        K.frustum(g, white, x, 12, 55, 50, 30, 42, 6, 4);
        box(g, iron, x, 0, 40.4, 41, 9, 0.18);
        g.at(x, 0, 15, j * 0.27, () => {
          ball(g, white, 0, 2, 0, 1.45, 1.52, 12, 14);
          box(g, white, 0, 1.8, 0, 23, 0.39, 3.3);
          box(g, K.blue, 0, 2, -9, 0.4, 4, 2.6);
          box(g, white, 0, 3.1, -9, 8, 0.3, 1.8);
          for (let a of [-1, 1]) ball(g, steel, a * 3, 1.5, -5, 1, 1, 2.2);
        });
      }
      cyl(g, ivory, 164, 0, 48, 4, 24);
      cyl(g, glass, 164, 24, 48, 7, 4, 8);
      cyl(g, steel, 164, 28, 48, 8, 1, 8);
    });
  }
  if (i === 5) greenbelt(2950, -437, 211, 116, 'eucalypt');
  if (i === 6) greenbelt(2915, -141, 211, 121, 'cypress');
  if (i === 7) {
    greenbelt(3010, -440, 130, 128, 'cedar');
    for (let j = 0; j < 14; j++) {
      let x = 1970 + j * 29,
        z = 510;
      while (z < 675 && shore(i, x, z) < 5) z += 2;
      if (z >= 675 || near(x, z) < 23 || near(x, z - 43) < 22) continue;
      let g = c.geo(x, z);
      box(g, wood, x, 1, z - 31, 3, 0.6, 75);
      for (let k = 0; k < 3; k++) {
        let Z = z - 27 - k * 17;
        if (H(x + 8, Z) > -0.5) continue;
        box(g, iron, x + 8, 0.1, Z, 13, 1.2, 11);
        box(g, paint(['#913f32', '#d0b56c', '#5f8590', '#ebdfc8'][(j + k) % 4], 52), x + 8, 1.3, Z, 11, 4, 9);
        g.at(x + 8, 5.3, Z, 0, () => K.gableRoof(g, 11, 9, 0, 2, 0.4, iron, { gable: ivory }));
      }
    }
  }
}
const goldTrim = K.gold;
