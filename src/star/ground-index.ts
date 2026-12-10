import * as T from 'three';

// Both the welded cube and the subdivided building pads keep each triangle
// inside one cube face. Projecting onto that face keeps triangle edges straight.
const size = 128;
const cell = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(((v + 1) * size) / 2)));
function axis(x: number, y: number, z: number) {
  return Math.abs(x) >= Math.max(Math.abs(y), Math.abs(z)) ? 0 : Math.abs(y) >= Math.abs(z) ? 1 : 2;
}
export class GroundIndex {
  private bins: number[][] = [];
  private pos: T.BufferAttribute | T.InterleavedBufferAttribute;
  private ids: T.BufferAttribute;
  private ray = new T.Ray();
  private a = new T.Vector3();
  private b = new T.Vector3();
  private c = new T.Vector3();
  private hit = new T.Vector3();
  private last = -1;
  get triangle() {
    return this.last;
  }
  constructor(
    geometry: T.BufferGeometry,
    readonly radius: number,
  ) {
    this.pos = geometry.getAttribute('position');
    this.ids = geometry.index!;
    const { a, b, c } = this;
    for (let i = 0; i < this.ids.count; i += 3) {
      this.load(i);
      const k = axis(a.x + b.x + c.x, a.y + b.y + c.y, a.z + b.z + c.z);
      const u = (k + 1) % 3,
        v = (k + 2) % 3;
      const da = a.getComponent(k),
        db = b.getComponent(k),
        dc = c.getComponent(k);
      const face = 2 * k + (da < 0 ? 1 : 0);
      const ax = a.getComponent(u) / da,
        bx = b.getComponent(u) / db,
        cx = c.getComponent(u) / dc;
      const ay = a.getComponent(v) / da,
        by = b.getComponent(v) / db,
        cy = c.getComponent(v) / dc;
      const x0 = cell(Math.min(ax, bx, cx) - 1e-7),
        x1 = cell(Math.max(ax, bx, cx) + 1e-7);
      const y0 = cell(Math.min(ay, by, cy) - 1e-7),
        y1 = cell(Math.max(ay, by, cy) + 1e-7);
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) (this.bins[(face * size + y) * size + x] ??= []).push(i);
    }
  }
  private load(i: number) {
    this.a.fromBufferAttribute(this.pos, this.ids.getX(i));
    this.b.fromBufferAttribute(this.pos, this.ids.getX(i + 1));
    this.c.fromBufferAttribute(this.pos, this.ids.getX(i + 2));
  }
  private test(i: number, normal?: T.Vector3) {
    if (i !== this.last) {
      this.load(i);
      this.last = i;
    }
    if (!this.ray.intersectTriangle(this.a, this.b, this.c, false, this.hit)) return undefined;
    if (normal) T.Triangle.getNormal(this.a, this.b, this.c, normal);
    return this.hit.length() - this.radius;
  }
  height(n: T.Vector3, normal?: T.Vector3): number | undefined {
    this.ray.direction.copy(n);
    if (this.last >= 0) {
      const h = this.test(this.last, normal);
      if (h !== undefined) return h;
    }
    const k = axis(n.x, n.y, n.z),
      d = n.getComponent(k);
    const x = cell(n.getComponent((k + 1) % 3) / d),
      y = cell(n.getComponent((k + 2) % 3) / d);
    const bin = this.bins[((2 * k + (d < 0 ? 1 : 0)) * size + y) * size + x];
    if (bin)
      for (const i of bin) {
        const h = this.test(i, normal);
        if (h !== undefined) return h;
      }
    // Floating point roundoff can put an exact edge just outside both faces.
    if (bin)
      for (const i of bin) {
        this.load(i);
        this.last = i;
        T.Triangle.getNormal(this.a, this.b, this.c, this.hit);
        const radius = this.hit.dot(this.a) / this.hit.dot(n);
        this.hit.copy(n).multiplyScalar(radius);
        T.Triangle.getBarycoord(this.hit, this.a, this.b, this.c, this.hit);
        if (Math.min(this.hit.x, this.hit.y, this.hit.z) >= -1e-6) {
          if (normal) T.Triangle.getNormal(this.a, this.b, this.c, normal);
          return radius - this.radius;
        }
      }
    this.last = -1;
    return undefined;
  }
}
