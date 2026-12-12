import {artisan,courier,leviathan} from '../art/living/post';
import * as T from 'three';
import { solids, lanternGlass } from './surfaces';
import type { Box, Vec } from '../slime/types';
import { world, type Site } from './book';
export const tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
export const wood = '#80563a',
  gold = '#cfaa64',
  cream = '#e3d6b9',
  ink = '#323d45',
  roof = '#344f51',
  jade = '#557e70',
  red = '#a33f31',
  blue = '#435e7c',
  aqua = '#78decd',
  pink = '#c47469',
  stone = '#b0a48c';
export const shades = [red, gold, jade, blue, pink, cream];
const shapes = {
  box: new T.BoxGeometry(),
  hull: new T.SphereGeometry(0.5, 32, 20),
  orb: new T.SphereGeometry(0.5, 10, 7),
  gem: new T.OctahedronGeometry(0.5),
  pipe: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cap: new T.CylinderGeometry(0.25, 0.5, 1, 10),
  cone: new T.ConeGeometry(0.5, 1, 10),
  band: new T.TorusGeometry(0.5, 0.006, 6, 72),
  pane: new T.SphereGeometry(0.5, 4, 8, Math.PI / 2, Math.PI / 8, Math.PI / 6, Math.PI / 3),
  gore: new T.CylinderGeometry(0.022, 0.5, 1, 4, 1, true, -Math.PI / 12, Math.PI / 6),
  ring: new T.TorusGeometry(0.5, 0.029, 6, 40),
  leaf: new T.SphereGeometry(0.5, 6, 4),
};
type Shape = keyof typeof shapes;
export const oak = '#503624',
  linen = '#dbcaac',
  clay = '#ae663e',
  bronze = '#96703d';
const natural = new Map<string, number>([
  [wood, 19],
  [oak, 25],
  [red, 18],
  [gold, 3],
  [bronze, 3],
  [stone, 5],
  [linen, 31],
  [aqua, 32],
]);
const light = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const glass = new T.MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.28,
  roughness: 0.18,
  metalness: 0.18,
  depthWrite: false,
  side: T.DoubleSide,
});
const matrix = new T.Matrix4(),
  q = new T.Quaternion(),
  rotation = new T.Euler(),
  v = new T.Vector3(),
  clr = new T.Color(),
  size = new T.Vector3();
const kinds = [solids, light, glass];
// Bake all fixed elements of each articulated part into one indexed vertex-colour mesh per finish.
class Batch {
  finishData: number[] = [];
  p: number[] = [];
  c: number[] = [];
  i: number[] = [];
  add(
    type: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz: number,
    ry: number,
    rx: number,
    finish: number,
  ) {
    const g = shapes[type],
      a = g.attributes.position,
      base = this.p.length / 3;
    matrix.compose(v.set(x, y, z), q.setFromEuler(rotation.set(rx, ry, rz, 'YXZ')), size.set(w, h, d));
    clr.set(color);
    const tone = 0.95 + 0.05 * sin(x * 3.9 + z * 7.3 + y * 0.73);
    const material = finish || (type === 'orb' && color === red ? 31 : (natural.get(color) ?? 0));
    for (let j = 0; j < a.count; j++) {
      v.fromBufferAttribute(a, j);
      const u = v.x * w,
        t = v.y * h,
        b = v.z * d;
      const across = material === 23 ? b : w >= h && w >= d ? t + b : d >= h ? u + t : u + b;
      const along = material === 23 ? u : w >= h && w >= d ? u : d >= h ? b : t;
      const shade = tone * (0.92 + 0.15 * v.y);
      this.finishData.push(material, across, along, shade);
      v.applyMatrix4(matrix);
      this.p.push(v.x, v.y, v.z);
      this.c.push(clr.r, clr.g, clr.b);
    }
    if (g.index) for (let j = 0; j < g.index.count; j++) this.i.push(base + g.index.getX(j));
    else for (let j = 0; j < a.count; j++) this.i.push(base + j);
  }
  finish(parent: T.Group, k: number) {
    if (!this.i.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (k === 0) g.setAttribute('postFinish', new T.Float32BufferAttribute(this.finishData, 4));
    this.finishData = [];
    g.setIndex(this.i);
    g.computeVertexNormals();
    const m = new T.Mesh(g, kinds[k]);
    m.layers.set(1);
    m.castShadow = m.receiveShadow = k === 0;
    parent.add(m);
    this.p = [];
    this.c = [];
    this.i = [];
  }
}
export class Kit {
  root = new T.Group();
  batches = [new Batch(), new Batch(), new Batch()];
  children: Kit[] = [];
  boxes: Box[] = [];
  constructor(
    public s: Site,
    parent?: T.Group,
    x = 0,
    y = 0,
    z = 0,
  ) {
    this.root.position.set(x, y, z);
    parent?.add(this.root);
  }
  part(x = 0, y = 0, z = 0) {
    const k = new Kit(this.s, this.root, x, y, z);
    this.children.push(k);
    return k;
  }
  draw(
    type: Shape,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rz = 0,
    ry = 0,
    rx = 0,
    f = 0,
  ) {
    if (
      !f &&
      this.s.island === 'atlantis' &&
      (c === cream || c === ink) &&
      ['pipe', 'box', 'cap'].includes(type)
    )
      f = 5;
    this.batches[f > 2 ? 0 : f].add(type, c, x, y, z, w, h, d, rz, ry, rx, f > 2 ? f : 0);
  }
  box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
    f = 0,
  ) {
    this.draw('box', c, x, y, z, w, h, d, rz, ry, rx, f);
  }
  orb(c: string, x: number, y: number, z: number, w: number, h = w, d = w, f = 0) {
    this.draw('orb', c, x, y, z, w, h, d, 0, 0, 0, f);
  }
  pipe(c: string, x: number, y: number, z: number, w: number, h: number, d = w) {
    this.draw('pipe', c, x, y, z, w, h, d);
  }
  hoop(c: string, x: number, y: number, z: number, r: number, flat = false, f = 1) {
    this.draw('ring', c, x, y, z, r, r, r, 0, 0, flat ? Math.PI / 2 : 0, f);
  }
  beam(c: string, a: Vec, b: Vec, w: number) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2];
    this.box(
      c,
      a[0] + x * 0.5,
      a[1] + y * 0.5,
      a[2] + z * 0.5,
      w,
      Math.hypot(x, y, z),
      w,
      -Math.atan2(Math.hypot(x, z), y),
      Math.atan2(-z, x),
    );
  }
  collider(x: number, y: number, z: number, w: number, h: number, d: number) {
    const p = world(this.s, x, y, z),
      a = (this.s.dir % 2 ? d : w) / 2,
      b = (this.s.dir % 2 ? w : d) / 2;
    this.boxes.push({
      name: 'whale-' + this.s.id,
      min: [p[0] - a, p[1] - h / 2, p[2] - b],
      max: [p[0] + a, p[1] + h / 2, p[2] + b],
      climbable: true,
      walkable: true,
    });
  }
  slab(c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.box(c, x, y, z, w, h, d);
    this.collider(x, y, z, w, h, d);
  }
  motion?: (time:number)=>void;
  cleanup?: ()=>void;
  private animated:Kit[]=[];
  animate(time:number){
    this.motion?.(time);
    for(const k of this.animated)k.animate(time);
  }
  private detach(){
    this.cleanup?.();this.cleanup=undefined;
    for(const child of this.children)child.detach();
  }
  finish() {
    this.batches.forEach((b, i) => b.finish(this.root, i));
    for (const k of this.children) k.finish();
    this.animated=this.children.filter(k=>k.motion||k.animated.length)
    if(this.motion||this.root.children.some(c=>c.userData.living))this.root.traverse(o=>o.layers.set(1));
    return this.root;
  }
  dispose() {
    this.detach();
    this.root.removeFromParent();
    this.root.traverse((o: T.Object3D) => {
      if (o instanceof T.Mesh) {
        if (o instanceof T.InstancedMesh) o.dispose();
        else o.geometry.dispose();
        if(o.userData.living)o.material.dispose();
      }
    });
  }
}
export function swarm(k: Kit, n: number, type: Shape, colors: string[], lit = false) {
  const mat = lit ? unlit : diffuse;
  const m = new T.InstancedMesh(shapes[type], mat, n);
  m.layers.set(1);
  m.frustumCulled = false;
  k.root.add(m);
  for (let i = 0; i < n; i++) m.setColorAt(i, clr.set(colors[i % colors.length]));
  return (fn: (i: number, o: T.Object3D) => void) => {
    for (let i = 0; i < n; i++) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      fn(i, dummy);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
const diffuse = new T.MeshStandardMaterial({ roughness: 0.85, flatShading: true }),
  unlit = new T.MeshBasicMaterial(),
  dummy = new T.Object3D();
export function lantern(k: Kit, x: number, y: number, z: number, c = red, r = 0.8) {
  k.orb(c, x, y, z, r, r * 1.24, r, lanternGlass);
  k.pipe(gold, x, y, z, r * 0.48, r * 1.34);
  k.hoop(gold, x, y, z, r, true);
  k.draw('cone', gold, x, y - r * 0.95, z, r * 0.22, r * 0.6, r * 0.22);
}
// Open timber frames with a shared ridge. Only cloth is striped. Tile courses are
// shaded into the two pitches to avoid layering thin faces on the roof.
export function canopy(k: Kit, x: number, y: number, z: number, r: number, c = roof) {
  const market = k.s.island === 'four-harbors' && k.s.id !== 'flock';
  const east = k.s.island === 'cangque';
  const pitch = market ? 0.31 : 0.41,
    run = 0.954 * r,
    rise = run * Math.tan(pitch),
    span = r * 1.58;
  const trim = east ? red : oak,
    tile = east ? (c === roof ? roof : '#475956') : c;
  for (const a of [-1, 1]) {
    const sx = x + a * r * 0.62;
    for (const b of [-1, 1]) {
      const sz = z + b * r * 0.58;
      k.pipe(trim, sx, y * 0.5, sz, 0.214, y + 0.48);
      k.draw('cap', stone, sx, 0.21, sz, 0.49, 0.63, 0.49);
      k.pipe(bronze, sx, 0.57, sz, 0.295, 0.13);
      k.box(wood, sx, y - 0.23, sz, 0.37, 0.23, 0.39);
      k.box(trim, sx, y - 0.054, sz, 0.61, 0.17, 0.48);
      k.beam(wood, [sx, y - 0.98, sz], [sx - a * 0.82, y - 0.12, sz], 0.105);
      k.beam(wood, [sx, y - 0.88, sz], [sx, y - 0.09, sz - b * 0.77], 0.105);
    }
    k.box(oak, x, y - 0.14, z + a * 0.58 * r, r * 1.66, 0.21, 0.19);
    k.box(trim, sx, y + 0.09, z, 0.23, 0.24, r * 1.51);
    const n = market ? 9 : 1;
    for (let j = 0; j < n; j++) {
      const dz = z + span * ((j + 0.5) / n - 0.5),
        d = span / n;
      const cloth = j % 2 ? linen : c;
      k.box(
        market ? cloth : tile,
        x + a * run * 0.5,
        y + rise * 0.5,
        dz,
        run / Math.cos(pitch),
        market ? 0.095 : 0.18,
        d,
        -a * pitch,
        0,
        0,
        market ? 31 : 23,
      );
      if (market) {
        k.box(cloth, x + a * run, y - 0.14, dz, 0.08, 0.29, d, 0, 0, 0, 31);
        k.orb(cloth, x + a * run, y - 0.274, dz, 0.092, 0.31, d * 0.97, 31);
      }
    }
    k.box(oak, x + a * run, y - 0.045, z, 0.145, 0.18, span + 0.11);
    for (const b of [-1, 1]) {
      const oz = z + b * (span * 0.5 + 0.044);
      k.beam(trim, [x, y + rise, oz], [x + a * run, y, oz], 0.14);
      if (east) {
        k.beam(roof, [x + a * run * 0.79, y + 0.08, oz], [x + a * run * 1.076, y + 0.36, oz], 0.17);
        k.orb(bronze, x + a * run * 1.08, y + 0.39, oz, 0.19);
      }
    }
    if (!market || a === -1) {
      const lx = x + r * a * 0.766,
        lz = z + r * 0.598;
      k.pipe(bronze, lx, y - 0.44, lz, 0.041, 0.67);
      lantern(k, lx, y - 0.96, lz, east ? red : linen, 0.58);
    }
  }
  k.box(oak, x, y + rise, z, 0.24, 0.25, span + 0.32);
  if (east) {
    k.box(roof, x, y + rise + 0.13, z, 0.32, 0.127, span + 0.43);
    for (const a of [-1, 1])
      k.draw('gem', bronze, x, y + rise + 0.3, z + a * (span * 0.5 + 0.1), 0.31, 0.67, 0.33);
  }
}
// The original islands store cutout coverage in A and leaf value in R.
const leafCard = new T.PlaneGeometry();
const sprigs = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.88 });
let canopyAtlas: T.Texture | undefined;
sprigs.onBeforeCompile = (shader) => {
  canopyAtlas ??= new T.TextureLoader().load(new URL('ocean/cangque/canopy.webp', document.baseURI).href);
  canopyAtlas.flipY = false;
  shader.uniforms.canopyAtlas = { value: canopyAtlas };
  shader.vertexShader =
    'varying vec2 leafUV;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nleafUV=uv;');
  shader.fragmentShader =
    'uniform sampler2D canopyAtlas; varying vec2 leafUV;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
  #include <color_fragment>
  vec4 card=texture2D(canopyAtlas,(.01+.98*leafUV)/vec2(4.,3.));
  vec2 edge=abs(leafUV-.5)*2.;
  if(card.a*(1.-smoothstep(.78,1.,max(edge.x,edge.y)))<.42)discard;
  diffuseColor.rgb*=(.55+.75*card.r)*mix(vec3(1.12,1.03,.85),vec3(.85,.97,1.02),card.b);
  `,
    );
};
export function foliage(k: Kit, clumps: [number, number, number, number, string][]) {
  const m = new T.InstancedMesh(leafCard, sprigs, clumps.length * 8);
  m.layers.set(1);
  m.receiveShadow = true;
  k.root.add(m);
  clumps.forEach(([x, y, z, r, c], i) => {
    for (let j = 0; j < 8; j++) {
      const a = i * 3.91 + j * 2.4,
        t = (j + 1) / 9;
      dummy.position.set(x + 0.42 * r * cos(a) * t, y + 0.28 * r * (1 - t), z + 0.42 * r * sin(a) * t);
      dummy.rotation.set(-0.41 - 0.44 * cos(a * 3), -a + Math.PI / 2, 0.4 * sin(a), 'YXZ');
      dummy.scale.set(r * 0.91, r * 0.78, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i * 8 + j, dummy.matrix);
      m.setColorAt(i * 8 + j, clr.set(c).multiplyScalar(1.39 - 0.7 * t + 0.12 * sin(a)));
    }
  });
}
export function tree(k: Kit, x: number, z: number, h: number, c = jade) {
  k.draw('cap', wood, x, h * 0.32 - 0.2, z, h * 0.12, h * 0.68, h * 0.12);
  const crowns: Parameters<typeof foliage>[1] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      r = h * 0.21;
    const branch: Vec = [x + r * cos(a), h * (0.62 + i * 0.066), z + r * sin(a)];
    crowns.push([...branch, r * 2.05, i % 3 ? c : '#87984e']);
    k.beam(wood, [x, h * (0.41 + 0.04 * i), z], branch, h * 0.037);
    k.draw(
      'leaf',
      '#405838',
      x + r * cos(a),
      h * (0.62 + i * 0.066),
      z + r * sin(a),
      r * 1.77,
      r * 1.45,
      r * 1.72,
      a * 0.13,
      a,
    );
  }
  foliage(k, crowns);
}
export const villager=artisan;
export const bird=courier;
export const whale=leviathan;
