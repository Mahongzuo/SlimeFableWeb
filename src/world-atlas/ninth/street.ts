import * as T from 'three';
import { landmarks } from './corners';
import type { Vec, Box } from '../../slime/types';
import type { DistrictHome } from '../gameplay/home';
import { tr as l } from '../core/catalog';
import { stories, type Pair } from './stories';

export const add = (a: Vec, x: number, y = 0, z = 0): Vec => [a[0] + x, a[1] + y, a[2] + z];
export const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const gold = '#ffd270',
  ink = '#17363c',
  cream = '#fff1cb',
  wood = '#975137',
  mint = '#67ffdf';
type Shape = 'cube' | 'oval' | 'round' | 'peak';
const positions = [
  [-14, 7],
  [-15, 15],
  [-14, -10],
  [9, 8],
  [-13, -11],
  [7, 1],
  [-24, -9],
  [10, 10],
];
// Repeated parts are batched per block, not per city, to preserve frustum culling.
export class Street {
  root = new T.Group();
  boxes: Box[] = [];
  i: number;
  gate: Vec;
  shop: Vec;
  lane: Vec;
  q: (typeof stories)[number];
  private unit = {
    cube: new T.BoxGeometry(),
    oval: new T.SphereGeometry(0.5, 12, 8),
    round: new T.CylinderGeometry(0.5, 0.5, 1, 14),
    peak: new T.ConeGeometry(0.5, 1, 12),
  };
  private batches = new Map<string, { shape: Shape; items: any[] }>();
  private surfaces = new Map<string, any>();
  private labels: { tex: any; pair: Pair; last: string }[] = [];
  private lamps: any[] = [];
  private cells: { node: any; x: number; z: number; reach: number }[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private detailClock = 0;
  people: any[] = [];
  private motes: any;
  private rocks: any[] = [];
  private shapes = new Set<any>();
  constructor(public home: DistrictHome) {
    this.i = home.t.r.i;
    this.q = stories[this.i];
    this.gate = home.t.sites[0].land;
    this.root.name = 'Ninth Track';
    home.scene.add(this.root);
    this.shop = this.offset(this.gate, ...(positions[this.i] as [number, number]));
    this.lane = this.findLane();
    this.arcade(this.shop, false);
    this.arcade(this.lane, true);
    this.character(add(this.shop, 1.95, 0, 0.5), this.q.color);
    this.character(add(this.lane, -1.9, 0, -0.3), ink);
    this.details();
    landmarks(this);
  }
  ground(x: number, z: number): Vec {
    const t = this.home.t,
      h = t.height(x, z);
    return [x, t.top(x, z, h, 1.4), z];
  }
  offset(p: Vec, x: number, z: number) {
    return this.ground(p[0] + x, p[2] + z);
  }
  private findLane() {
    const h = this.home,
      t = h.t,
      site = t.sites[3].land;
    const taken = [...h.goods.entries, ...h.residents.entries, ...h.workshops.entries, ...h.data.home.placed];
    for (let j = 0; j < 56; j++) {
      const r = 10 + Math.floor(j / 8) * 3,
        a = j * 2.4,
        p = this.offset(site, r * Math.cos(a), r * Math.sin(a));
      if (taken.some((q) => Math.hypot(p[0] - q.x, p[2] - q.z) < 6) || t.trees(p[0], p[2], 4).length)
        continue;
      if (
        [
          [0, 0],
          [3, 2],
          [-3, -2],
          [3, -2],
          [-3, 2],
          [0, 4],
          [0, -4],
        ].every(([u, v]) => {
          const x = p[0] + u,
            z = p[2] + v,
            y = t.height(x, z);
          return (t.water(x, z) ?? -Infinity) < y && Math.abs(t.top(x, z, y, 160) - p[1]) < 0.42;
        })
      )
        return p;
    }
    return this.offset(site, 8, 0);
  }
  part(
    p: Vec,
    w: number,
    h: number,
    d: number,
    color: string,
    shape: Shape = 'cube',
    rx = 0,
    ry = 0,
    rz = 0,
    bulb = false,
  ) {
    const id = (bulb ? 'lamp' : '') + shape + '/' + Math.floor(p[0] / 54) + '/' + Math.floor(p[2] / 54);
    if (!this.batches.has(id)) this.batches.set(id, { shape, items: [] });
    const m = new T.Matrix4().compose(
      new T.Vector3(...p),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      new T.Vector3(w, h, d),
    );
    this.batches.get(id)!.items.push([m, new T.Color(color)]);
  }
  solid(name: string, p: Vec, w: number, h: number, d: number, color: string) {
    this.part(p, w, h, d, color);
    this.boxes.push({
      name,
      min: add(p, -w / 2, -h / 2, -d / 2),
      max: add(p, w / 2, h / 2, d / 2),
      camera: true,
    });
  }
  mesh(p: Vec, w: number, h: number, d: number, color: string, shape: Shape = 'cube', parent = this.root) {
    if (!this.surfaces.has(color))
      this.surfaces.set(color, new T.MeshStandardMaterial({ color, roughness: 0.63 }));
    const m = new T.Mesh(this.unit[shape], this.surfaces.get(color));
    m.position.set(...p);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  group(p: Vec) {
    const m = new T.Group();
    m.position.set(...p);
    this.root.add(m);
    return m;
  }
  ring(p: Vec, r: number, color: string, vertical = false) {
    const geo = new T.TorusGeometry(r, 0.052, 6, 40);
    this.shapes.add(geo);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
    this.shapes.add(m.material);
    m.position.set(...p);
    if (!vertical) m.rotation.x = -Math.PI / 2;
    this.root.add(m);
    return m;
  }
  label(p: Vec, pair: Pair, w = 4.2, rot = 0) {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 144;
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex });
    const m = new T.Mesh(this.unit.cube, mat);
    m.scale.set(w, w * 0.1875, 0.115);
    m.position.set(...p);
    m.rotation.y = rot;
    this.root.add(m);
    this.shapes.add(tex);
    this.shapes.add(mat);
    this.labels.push({ tex, pair, last: '' });
    return m;
  }
  private arcade(p: Vec, secret: boolean) {
    const { color, trim } = this.q;
    const at = (x, y, z) => add(p, x, y, z);
    const ny = !secret && this.i === 0;
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        const post = at(u * 2.86, 1.17, v * 1.83);
        this.solid('arcade post', post, 0.19, 3.96, 0.19, ink);
        this.part(at(u * 2.86, 0.22, v * 1.83), 0.32, 0.68, 0.32, wood);
        this.part(at(u * 2.86, 2.85, v * 1.83), 0.35, 0.17, 0.35, trim);
      }
      // Both sides remain open. A narrow, sheltered passage leads through the centre.
      this.solid('record bins', at(u * 2.58, 0.39, 0), 0.68, 0.88, 2.98, secret ? wood : color);
      for (let j = 0; j < 18; j++) {
        this.part(
          at(u * 2.57, 1.01, j * 0.148 - 1.29),
          0.53,
          0.43,
          0.07,
          [cream, ink, trim, color][j % 4],
          'cube',
          -0.17,
        );
        if (j % 3 === 0) this.part(at(u * 2.58, 1.27, j * 0.148 - 1.28), 0.18, 0.08, 0.082, cream);
      }
      this.part(at(0, 2.96, u * 1.8), 5.48, 0.21, 0.2, wood);
      this.label(at(0, 3.18, u * 2.24), secret ? this.q.secrets[1] : this.q.shop, 4, u === 1 ? 0 : Math.PI);
      for (let j = -5; j <= 5; j++) {
        this.part(at(j * 0.57, 2.68, u * 2.08), 0.555, 0.13, 0.72, j % 2 ? color : cream, 'cube', u * 0.33);
        this.part(at(j * 0.57, 2.46, u * 2.43), 0.557, 0.22, 0.063, j % 2 ? color : cream);
        this.part(
          at(j * 0.54, 2.25, u * 2.36),
          0.105,
          0.14,
          0.105,
          j % 2 ? gold : mint,
          'oval',
          0,
          0,
          0,
          true,
        );
      }
    }
    this.solid('roof terrace', at(0, 3.27, 0), 6.18, 0.22, 4.16, ny ? '#aa4931' : ink);
    for (let j = -3; j <= 3; j++)
      this.part(at(j * 0.91, 3.43, 0), 0.895, 0.075, 4.13, ny ? '#b74b2e' : color);
    this.boxes.push({
      name: 'boardwalk',
      min: at(-3.08, 3.36, -2.07),
      max: at(3.08, 3.466, 2.07),
      camera: false,
    });
    if (!ny && !secret) {
      for (const edge of [-1, 1]) {
        for (let j = -3; j <= 3; j++) this.part(at(3.02 * edge, 3.78, j * 0.57), 0.041, 0.68, 0.041, ink);
        this.part(at(3.02 * edge, 4.13, 0), 0.075, 0.064, 3.54, trim);
      }
      this.ring(at(0, 3.56, 0.85), 0.58, mint);
    } else if (!ny) {
      for (const u of [-1, 1])
        this.part(at(u * 1.61, 3.88, 0), 3.3, 0.11, 4.42, secret ? ink : color, 'cube', 0, 0, -u * 0.255);
      this.part(at(0, 4.32, 0), 0.19, 0.19, 4.55, trim);
    } else {
      this.solid('roof glass', at(0, 5.39, -1.96), 2.22, 1.31, 0.12, cream);
      this.ring(at(0, 4.99, -1.34), 0.43, '#f03b20');
      this.part(at(0, 4.17, -1.99), 0.115, 1.48, 0.105, ink);
      for (let j = -2; j <= 2; j++) this.part(at(j, 3.92, -2.04), 0.046, 0.94, 0.045, ink);
      this.part(at(0, 4.42, -2.04), 5.9, 0.05, 0.05, ink);
    }
    if (secret) {
      this.solid('roller shutter', at(0, 1.66, 1.58), 4.34, 2.02, 0.15, color);
      for (let j = 0; j < 11; j++) this.part(at(0, 0.79 + j * 0.164, 1.68), 4.28, 0.035, 0.032, trim);
    }
  }
  character(p: Vec, color: string) {
    const g = this.group(p);
    const geo = this.home.a.stage.world.models.person(
      this.people.length % 2 ? 'woman' : 'man', 5000 + this.i * 10 + this.people.length, color, 'street',
      this.people.length ? 10 + this.i : 70 + this.i,
    );
    const mat = new T.MeshStandardMaterial({ vertexColors: true });
    g.add(new T.Mesh(geo, mat));
    this.shapes.add(geo);
    this.shapes.add(mat);
    g.rotation.y = -Math.PI / 2;
    this.people.push(g);
    return g;
  }
  private details() {
    const p = this.shop,
      i = this.i,
      at = (x, y, z) => add(p, x, y, z);
    // Pushcart with spoked wheels, heating pan, striped parasol and a chalkboard.
    const cart = this.offset(p, -4.35, 0);
    this.solid('street vendor', add(cart, 0, 0.68), 1.46, 0.72, 0.83, this.q.color);
    for (const u of [-1, 1]) {
      for (const v of [-1, 1])
        this.part(add(cart, u * 0.53, 0.27, v * 0.44), 0.5, 0.115, 0.5, ink, 'round', Math.PI / 2);
      this.part(add(cart, u * 0.56, 1.58), 0.05, 1.15, 0.05, ink, 'round');
      this.part(add(cart, u * 0.26, 1.125), 0.4, 0.16, 0.4, cream, 'round');
    }
    this.part(add(cart, 0, 2.15), 2.36, 0.62, 2.36, this.q.trim, 'peak');
    this.part(add(cart, 0, 1.86), 2.39, 0.09, 2.39, this.q.color, 'round');
    this.label(
      add(cart, 0, 0.72, 0.49),
      [
        ['热狗', '印相', '冰沙', '甜饼', '果饮', '爆米花', '热汤', '手冲'][i] + '  24h',
        ['HOT DOG', 'PRINTS', 'SHAKE', 'BEIGNET', 'JUICE', 'POPCORN', 'SOUP', 'COFFEE'][i] + '  24h',
      ],
      1.22,
    );
    for (let j = 0; j < 7; j++)
      this.rocks.push(this.mesh(add(cart, 0, 1.3), 0.1, 0.1, 0.1, '#ede3c8', 'oval'));
    for (let j = 0; j < 2; j++) {
      const pot = this.offset(p, 3.5, j ? 1.5 : -1.5);
      this.part(add(pot, 0, 0.27), 0.66, 0.62, 0.66, wood, 'round');
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        this.part(
          add(pot, 0.28 * Math.sin(a), 0.86, 0.28 * Math.cos(a)),
          0.19,
          0.96,
          0.24,
          k % 2 ? '#368061' : '#5d994f',
          'oval',
          0.71 * Math.cos(a),
          0,
          -0.71 * Math.sin(a),
        );
        this.part(
          add(pot, 0.41 * Math.sin(a), 1.22, 0.41 * Math.cos(a)),
          0.14,
          0.16,
          0.14,
          k % 2 ? cream : this.q.trim,
          'oval',
        );
      }
    }
    if (i === 0) {
      for (let k = 0; k < 3; k++) {
        const v = at(2.4, 3.65, k * 0.65);
        this.part(v, 0.28, 0.29, 0.47, '#687684', 'oval');
        this.part(add(v, 0, 0.18, 0.13), 0.21, 0.21, 0.21, ink, 'oval');
        this.part(add(v, 0, 0.18, 0.26), 0.07, 0.055, 0.1, gold);
      }
    }
    const pos = new Float32Array(3 * 110);
    for (let j = 0; j < pos.length; j++) pos[j] = (Math.sin(j * 314.57) * 0.5 + 0.5) * 32 - 16;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const m = new T.PointsMaterial({
      color: [gold, '#c8f1ff', cream, gold, mint, gold, cream, '#b4ecff'][i],
      size: i === 7 ? 0.05 : 0.084,
      opacity: 0.75,
      transparent: true,
      depthWrite: false,
    });
    this.motes = new T.Points(g, m);
    this.root.add(this.motes);
    this.shapes.add(m);
    this.shapes.add(g);
  }
  bake() {
    const mat = new T.MeshStandardMaterial({ roughness: 0.77 });
    this.shapes.add(mat);
    for (const [key, { shape, items }] of this.batches) {
      const bulbs = key.startsWith('lamp');
      const m = new T.InstancedMesh(this.unit[shape], bulbs ? new T.MeshBasicMaterial() : mat, items.length);
      if (bulbs) {
        this.lamps.push(m);
        this.shapes.add(m.material);
      }
      items.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, color);
      });
      m.computeBoundingSphere();
      this.root.add(m);
      this.shapes.add(m);
    }
    this.batches.clear();
    // A parent gate preserves the individual visibility of puzzle pieces.
    // Group in world-space cells without changing any member's local coordinates.
    const zones = new Map<string, any>();
    for (const obj of [...this.root.children]) {
      if (obj === this.motes) continue;
      const pos = obj.isInstancedMesh ? obj.boundingSphere.center : obj.position;
      const span = 64,
        x = Math.floor(pos.x / span),
        z = Math.floor(pos.z / span);
      const reach = obj.isInstancedMesh ? 188 : 118;
      const id = x + '/' + z + '/' + reach;
      let node = zones.get(id);
      if (!node) {
        node = new T.Group();
        node.name = 'street ' + id;
        this.cells.push({ node, x: (x + 0.5) * span, z: (z + 0.5) * span, reach });
        zones.set(id, node);
      }
      node.add(obj);
      if (obj.isInstancedMesh) {
        obj.matrixAutoUpdate = false;
        obj.matrixWorldAutoUpdate = false;
      }
    }
    this.cull();
  }
  private cull() {
    const [x, , z] = this.home.a.s.position;
    for (const { node, x: cx, z: cz, reach } of this.cells) {
      const near = (cx - x) ** 2 + (cz - z) ** 2 < reach ** 2;
      if (near && !node.parent) this.root.add(node);
      if (!near && node.parent) node.removeFromParent();
    }
    this.lastX = x;
    this.lastZ = z;
  }
  tick(t: number, beat: number) {
    for (const u of this.labels) {
      const text = l(...u.pair);
      if (u.last === text) continue;
      u.last = text;
      const g = u.tex.image.getContext('2d');
      g.fillStyle = ink;
      g.fillRect(0, 0, 768, 144);
      g.strokeStyle = this.q.trim;
      g.lineWidth = 6;
      g.strokeRect(8, 8, 752, 128);
      g.fillStyle = cream;
      g.font = 'bold 73px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 384, 70, 715);
      u.tex.needsUpdate = true;
    }
    const [x, , z] = this.home.a.s.position;
    if (t >= this.detailClock || (x - this.lastX) ** 2 + (z - this.lastZ) ** 2 > 24 ** 2) {
      this.cull();
      this.detailClock = t + 0.32;
    }
    for (const m of this.lamps)
      m.material.color.setScalar(1.12 + beat * 2 + (this.home.a.night ? 0.78 : 0.08));
    if ((x - this.shop[0]) ** 2 + (z - this.shop[2]) ** 2 < 62 ** 2)
      this.rocks.forEach((m, j) => {
        const u = (t * 0.69 + j * 0.14) % 1;
        m.position.set(
          this.shop[0] - 4.35 + 0.17 * Math.sin(8 * u),
          this.shop[1] + 1.25 + u * 0.58,
          this.shop[2] + 0.08 * Math.cos(u * 7),
        );
        m.scale.setScalar(0.15 * Math.sin(u * Math.PI));
      });
    this.people.forEach((m, j) => {
      m.rotation.z = (0.026 + beat * 0.1) * Math.sin(2 * t + j);
      m.rotation.x = 0.025 * Math.cos(t + j);
    });
    this.motes.position.set(...this.home.a.s.position);
    const attr = this.motes.geometry.attributes.position;
    for (let j = 0; j < attr.count; j++)
      attr.setY(j, ((j * 11.149 - t * (this.i === 7 ? 9 : 0.65) + 32e5) % 32) - 16);
    attr.needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    for (const m of [...this.shapes, ...Object.values(this.unit), ...this.surfaces.values()]) m.dispose();
  }
}
