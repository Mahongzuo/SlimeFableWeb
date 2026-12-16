import type { Vec } from '../../slime/types';
// Centres of surveyed pads. Y is the finished floor, in wedge-local metres.
export const blocks: Vec[][] = [
  [
    [1170, 3.24, -31],
    [1010, 3.26, -100],
    [1060, 3.24, 155],
  ],
  [
    [1128.5, 3.24, -189],
    [1110, 3.24, -297],
    [942, 3.24, 5],
  ],
  [
    [1602, 3.24, 112],
    [1207, 3.24, 13],
    [1150, 3.47, -112],
  ],
  [
    [1545, 3.26, 153],
    [1625, 3.24, 80],
    [1470, 3.24, -144],
  ],
  [
    [2046, 3.24, 367],
    [1180, 3.24, 39],
    [1300, 3.24, -54],
  ],
  [
    [1946, 3.24, -134],
    [1846, 3.32, -117],
    [1906, 3.32, -153],
  ],
  [
    [1492, 81.24, 104],
    [1533, 14.9, -50],
    [1533, 59.3, 18],
  ],
  [
    [1434, 3.24, -3],
    [1260, 3.24, 22],
    [1315, 3.24, -85],
  ],
];
export const offset = (p: Vec, x: number, y: number, z: number): Vec => [p[0] + x, p[1] + y, p[2] + z];
export const distance = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
export const river = (x: number) => 36 * Math.sin((x - 1400) / 133);
export const jet = (i: number): Vec => [1180, 0, (i - 1) * 4.1];
export const ferryX = (z: number) => 1370 + 75 * Math.sin(z / 240) - 171;
export const dock: Vec = [ferryX(-192), 3.42, -192];
