// Builder contract supplied by the atlas mount. Coordinates in metres, +X forward, Y up.
export const tau = Math.PI * 2;
export const cloth = 16,
  metal = 25,
  glass = 21,
  paint = 33,
  light = 36,
  rubber = 48;
const table = Array.from({ length: 256 }, (_, i) => (i < 11 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4));
export const rgb = (c: number) => [table[(c >> 16) & 255], table[(c >> 8) & 255], table[c & 255]];
export type Point = [number, number, number];
export class Shapes {
  bone = 0;
  mat = 0;
  param = 0;
  power = 0;
  constructor(
    public g: any,
    public lod: number,
  ) {}
  use(c: number) {
    this.g.style({ c: rgb(c), b: this.bone, m: this.mat, p: this.param, e: this.power });
  }
  style(b = 0, m = 0, p = 0, e = 0) {
    this.bone = b;
    this.mat = m;
    this.param = p;
    this.power = e;
    return this;
  }
  oval(c: number, x: number, y: number, z: number, a: number, b: number, d: number, n = 8, h = 5) {
    this.use(c);
    this.g.sphere(x, y, z, a, b, d, n, h);
  }
  line(c: number, points: number[][], radius: number | number[], sides = 6) {
    this.use(c);
    this.g.tube(points, radius, sides);
  }
  box(c: number, x: number, y: number, z: number, a: number, b: number, d: number, r = 0) {
    this.use(c);
    if (r) this.g.rbox(x, y - b / 2, z, a, b, d, r);
    else this.g.box(x, y - b / 2, z, a, b, d);
  }
  // Ring sections [height, fore radius, lateral radius, forward shift, side shift].
  form(c: number, rows: number[][], n: number, fold = 0) {
    this.use(c);
    this.g.loft(
      rows.map(([y, a, b, x = 0, z = 0]) =>
        Array.from({ length: n }, (_, j) => {
          const t = (j * tau) / n,
            r = 1 + fold * (Math.sin(6 * t + 0.7 * y) + 0.45 * Math.sin(9 * t - 4 * y));
          return [x + Math.cos(t) * a * r, y, z + Math.sin(t) * b * r];
        }),
      ),
      { flip: true },
    );
  }
  loop(c: number, x: number, y: number, z: number, rx: number, ry: number, r: number, n = 12) {
    this.line(
      c,
      Array.from({ length: n + 1 }, (_, i) => [
        x + rx * Math.cos((i * tau) / n),
        y + ry * Math.sin((i * tau) / n),
        z,
      ]),
      r,
      5,
    );
  }
}
