import * as T from 'three';
import { AutomaticDoor } from './automatic-doors';
import { architecture } from './architectural-mesh';
import { houseCamera, HOUSE_FOCUS } from './interior-camera';
import { lift } from './design';
import { homeSurfaceMaterial } from '../architecture-surfaces';
import type { HomeSurface } from '../home-surface-maps';
import { MeshBuilder, toGeometry } from '../procgen/mesh-builder';
import { tileRoof } from '../procgen/jiangnan';
import { populateFurniture } from '../homestead';

import { layout, type HouseData, type Rect } from './design';
const colors = [
  [0xfff3d8, 0x493a31, 0x36434b, 0xa93424],
  [0xc98d58, 0x563727, 0x395553, 0xf3ce82],
  [0xaba8a1, 0x534e50, 0x374f73, 0xa83946],
  [0xece5db, 0x313b42, 0x81999c, 0xb78b52],
  [0xffedcd, 0x277197, 0xb95437, 0x3484ab],
  [0xe0ae6e, 0x774827, 0x47845c, 0xf7b34d],
];
const surfaces: HomeSurface[] = ['plaster', 'timber', 'brick', 'stone', 'plaster', 'bark'];
const cube = new T.BoxGeometry(),
  pillar = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  bud = new T.IcosahedronGeometry(0.5, 1),
  ring = new T.TorusGeometry(0.47, 0.035, 6, 24);
const shapes = { cube, pillar, bud, ring };
const glass = new T.MeshStandardMaterial({
  color: 0xbbe5ec,
  roughness: 0.19,
  metalness: 0.32,
  transparent: true,
  opacity: 0.59,
  depthWrite: false,
});
const farMat = new T.MeshStandardMaterial();
// While the GPU compiles the textured finishes, the first draft stays editable
// with identical geometry, picking, trim colours, and glass.
const warmed = new WeakMap<T.WebGLRenderer, Map<T.Material, Promise<void>>>();
type PreviewContext = { renderer: T.WebGLRenderer; camera: T.Camera; scene: T.Scene };
function warmFinishes(ctx: PreviewContext, batches: T.InstancedMesh[], alive: () => boolean) {
  if (!ctx.renderer.compileAsync || !ctx.scene?.isScene) return;
  let cache = warmed.get(ctx.renderer);
  if (!cache) warmed.set(ctx.renderer, (cache = new Map()));
  const pending = new Map<T.Material, T.InstancedMesh[]>();
  for (const mesh of batches) {
    const mat = mesh.material as T.Material;
    if (!mat.userData.sharedHomeSurface) continue;
    if (!pending.has(mat)) pending.set(mat, []);
    pending.get(mat)!.push(mesh);
  }
  for (const [mat, meshes] of pending) {
    let task = cache.get(mat);
    if (!task) {
      const sample = new T.InstancedMesh(cube, mat, 1);
      sample.setColorAt(0, new T.Color());
      sample.receiveShadow = true;
      task = Promise.resolve(ctx.renderer.compileAsync(sample, ctx.camera, ctx.scene))
        .then(() => {})
        .finally(() => sample.dispose());
      cache.set(mat, task);
    }
    for (const mesh of meshes) mesh.material = farMat;
    const restore = () => {
      if (alive()) for (const mesh of meshes) mesh.material = mat;
    };
    task.then(restore, restore);
  }
}
type Layer = { level: number; face: number; type: string; node: T.Object3D };
type Batch = {
  geo: T.BufferGeometry;
  mat: T.Material;
  layer: Omit<Layer, 'node'>;
  poses: T.Matrix4[];
  colors: T.Color[];
  doors?: AutomaticDoor[];
};
export function houseVisual(data: HouseData, plan = layout(data.design), ctx?: PreviewContext) {
  let alive = true;
  let smoke: T.InstancedMesh | undefined;
  const doors: AutomaticDoor[] = [];
  const panes = glass.clone();
  panes.emissive.setHex(0xffa444);
  panes.emissiveIntensity = 0;
  const d = data.design,
    group = new T.Group(),
    batches = new Map<string, Batch>(),
    layers: Layer[] = [],
    unique: T.BufferGeometry[] = [];
  const wall = colors[d.wall][0],
    trim = colors[d.trim][1],
    tile = colors[d.accent][2],
    accent = colors[d.accent][3];
  const pose = new T.Object3D(),
    H = d.height;
  let level = 0,
    face = -1,
    type = 'body';
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    depth: number,
    color: number,
    mat: HomeSurface | 'glass' | 'far' = 'timber',
    shape: keyof typeof shapes = 'cube',
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    if (Math.min(w, h, depth) <= 0) return;
    const key = [level, face, type, mat, shape].join('/');
    let batch = batches.get(key);
    if (!batch) {
      batch = {
        geo: shapes[shape],
        mat:
          mat === 'glass'
            ? panes
            : mat === 'far'
            ? farMat
            : homeSurfaceMaterial(mat, 0xffffff, { mapping: 'box' }),
        layer: { level, face, type },
        poses: [],
        colors: [],
      };
      batches.set(key, batch);
    }
    pose.position.set(x, y, z);
    pose.scale.set(w, h, depth);
    pose.rotation.set(rx, ry, rz);
    pose.updateMatrix();
    batch.poses.push(pose.matrix.clone());
    batch.colors.push(new T.Color(color).offsetHSL(d.hue / 360, 0, 0));
    return batch;
  }
  for (const t of plan.parts) {
    if (t.curved) continue;
    level = t.level;
    face = t.face;
    type = t.cutaway ?? 'body';
    const isWall = t.kind === 'wall',
      floor = t.kind === 'floor' || t.kind === 'deck';
    if (floor && d.slope && !level) {
      const top = t.y + t.h;
      add(t.x, top - 0.052, t.z, t.w, 0.104, t.d, 0xb58c64, 'timber');
      add(t.x, t.y + (t.h - 0.104) / 2, t.z, t.w, t.h - 0.104, t.d, 0x857869, 'stone');
      continue;
    }
    if (t.kind === 'rail') {
      add(t.x, t.y + t.h - 0.05, t.z, t.w, 0.1, t.d, trim);
      const n = Math.ceil(Math.max(t.w, t.d) / 0.36);
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n - 0.5;
        add(
          t.x + (t.w > t.d ? a * t.w : 0),
          t.y + (t.h - 0.1) / 2,
          t.z + (t.d > t.w ? a * t.d : 0),
          0.055,
          t.h - 0.1,
          0.055,
          trim
        );
      }
      continue;
    }
    add(
      t.x,
      t.y + t.h / 2,
      t.z,
      t.w,
      t.h,
      t.d,
      t.paint !== undefined && colors[t.paint]
        ? colors[t.paint][0]
        : isWall
        ? wall
        : floor
        ? 0xac8158
        : t.kind === 'partition'
        ? 0xf0dfc8
        : trim,
      isWall ? surfaces[d.wall] : t.kind === 'partition' ? 'plaster' : 'timber'
    );
    if (isWall && d.wall === 1) {
      const along = face % 2 === 0,
        sign = face >= 2 ? -1 : 1;
      for (let k = 1; k < H / 0.21; k++) {
        const Y = level * H + plan.rise + k * 0.21;
        if (Y > t.y + 0.045 && Y < t.y + t.h - 0.045)
          add(
            t.x + (along ? 0 : sign * 0.085),
            Y,
            t.z + (along ? sign * 0.085 : 0),
            along ? t.w : 0.044,
            0.038,
            along ? 0.044 : t.d,
            0x895935
          );
      }
    }
    if (!isWall || t.h < H - 0.2) continue;
    if (d.garden && level === 0) {
      const a = face % 2 === 0,
        s = face >= 2 ? -1 : 1;
      add(t.x, plan.rise + 0.11, t.z, a ? t.w : 0.26, 0.22, a ? 0.26 : t.d, 0x958573, 'stone');
      if ((a ? t.w : t.d) > 0.68) {
        for (let i = 0; i < 6; i++) {
          const u = Math.sin(d.seed + i * 3.6) * 0.11;
          add(
            t.x + (a ? u : s * 0.17),
            plan.rise + 0.14 + i * 0.16,
            t.z + (a ? s * 0.17 : u),
            0.24,
            0.26,
            0.21,
            i % 2 ? 0x537042 : 0x78964e,
            'timber',
            'bud'
          );
        }
      }
    }
    type = 'detail';
    const along = face % 2 === 0,
      sign = face >= 2 ? -1 : 1,
      span = along ? t.w : t.d;
    const n = Math.max(1, Math.round(span / 2.8));
    for (let i = 0; i < n; i++) {
      const dx = span * ((i + 0.5) / n - 0.5);
      add(
        t.x + (along ? dx : sign * 0.089),
        t.y + t.h * 0.5,
        t.z + (along ? sign * 0.089 : dx),
        along ? 0.11 : 0.087,
        t.h,
        along ? 0.087 : 0.11,
        trim,
        d.trim === 2 ? 'stone' : 'timber'
      );
    }
  }
  for (const p of plan.holes) {
    if (p.arch) continue;
    const paneStyle = p.style ?? d.window;
    face = p.face;
    level = p.level;
    type = p.exterior ? 'detail' : face % 2 ? 'x' + p.x : 'z' + p.z;
    const along = face % 2 === 0,
      sign = face >= 2 ? -1 : 1,
      W = along ? p.w : p.d,
      h = p.h;
    function frame(
      dx: number,
      dy: number,
      out: number,
      w: number,
      height: number,
      z: number,
      c: number,
      mat: HomeSurface | 'glass' = 'timber'
    ) {
      return add(
        p.x + (along ? dx : sign * out),
        p.y + dy,
        p.z + (along ? sign * out : dx),
        along ? w : z,
        height,
        along ? z : w,
        c,
        mat
      );
    }
    const finish = p.door && paneStyle === 3 ? 'glaze' : 'timber';
    for (const side of [-1, 1]) frame(side * (W / 2 + 0.025), h / 2, 0, 0.106, h, 0.24, trim, finish);
    const lintel = frame(0, h + 0.05, 0, W + 0.23, 0.1, 0.26, trim, finish);
    if (p.door && lintel) {
      const door = new AutomaticDoor(p, paneStyle, trim, d.hue, lintel.poses, lintel.colors);
      (lintel.doors ??= []).push(door);
      doors.push(door);
    } else if (!p.door) {
      frame(0, h / 2, 0, W - 0.06, h, 0.032, 0xffffff, 'glass');
      frame(0, -0.052, 0, W + 0.22, 0.104, 0.29, trim);
      if (
        p.exterior &&
        data.items.some(
          (f) =>
            !f.stored &&
            f.sill &&
            f.floor === p.level &&
            f.turn === (p.face + 2) % 4 &&
            Math.abs(f.x - p.x - (along ? 0 : -sign * 0.52)) < 0.001 &&
            Math.abs(f.z - p.z - (along ? -sign * 0.52 : 0)) < 0.001
        )
      ) {
        frame(0, -0.046, -0.52, 0.79, 0.092, 0.75, trim);
      }
      if (d.garden && p.exterior && d.sill > 0.42) {
        frame(0, -0.23, 0.25, W * 0.88, 0.21, 0.28, 0x965333);
        for (let j = -2; j <= 2; j++) {
          const dx = W * j * 0.17,
            dy = -0.105 + 0.038 * Math.sin(j * 13 + d.seed);
          const sprig = (y: number, r: number, c: number) =>
            add(
              p.x + (along ? dx : sign * 0.31),
              p.y + y,
              p.z + (along ? sign * 0.31 : dx),
              r,
              r * 0.94,
              r,
              c,
              'timber',
              'bud'
            );
          sprig(dy, 0.19, j % 2 ? 0x578347 : 0x85a347);
          sprig(dy + 0.097, 0.09, j % 2 ? 0xffc462 : 0xffe2c1);
        }
      }
      if (paneStyle !== 3) {
        frame(0, h * 0.56, 0.067, W - 0.056, 0.045, 0.06, trim);
        frame(0, h / 2, 0.065, 0.044, h, 0.067, trim);
      }
      if (paneStyle === 0) for (const s of [-1, 1]) frame(s * W * 0.28, h / 2, 0.072, 0.034, h, 0.052, trim);
      if (paneStyle === 4)
        for (const s of [-1, 1]) frame(s * W * 0.393, h / 2, 0.112, W * 0.16, h, 0.057, accent);
      if (paneStyle === 5)
        add(
          p.x + (along ? 0 : sign * 0.148),
          p.y + h / 2,
          p.z + (along ? sign * 0.148 : 0),
          W,
          h,
          0.95,
          trim,
          'timber',
          'ring',
          0,
          along ? 0 : Math.PI / 2
        );
    }
    if (p.exterior && p.door && d.accent === 0 && p.face === 0) {
      if (d.shape === 4 && !level && p.z > d.depth / 2 - 0.1) {
        const diameter = Math.min(2.85, Math.max(W + 0.44, h + 0.22));
        add(p.x, p.y + diameter * 0.45, p.z + 0.195, diameter, diameter, 1.9, trim, 'stone', 'ring');
      }
      for (const side of [-1, 1]) {
        const dx = side * (W / 2 + 0.19);
        add(p.x + dx, p.y + h - 0.21, p.z + 0.25, 0.22, 0.33, 0.22, 0xc54c32, 'paint', 'bud');
        add(p.x + dx, p.y + h - 0.435, p.z + 0.25, 0.038, 0.16, 0.038, 0xe1b76c);
        add(p.x + dx, p.y + h + 0.05, p.z + 0.17, 0.078, 0.19, 0.27, trim);
      }
    }
    if (p.exterior && !p.door && d.accent === 4) {
      frame(0, -0.12, 0.23, W + 0.12, 0.18, 0.28, tile, 'clay');
      for (let j = -2; j <= 2; j++) {
        add(
          p.x + (along ? (j * W) / 5 : sign * 0.235),
          p.y + 0.03,
          p.z + (along ? sign * 0.235 : (j * W) / 5),
          W * 0.23,
          0.22,
          W * 0.23,
          0x5c873f,
          'paint',
          'bud'
        );
        add(
          p.x + (along ? (j * W) / 5 : sign * 0.24),
          p.y + 0.16,
          p.z + (along ? sign * 0.24 : (j * W) / 5),
          0.12,
          0.12,
          0.12,
          j % 2 ? 0xe49892 : 0xf0cb64,
          'paint',
          'bud'
        );
      }
    }
    // Keep the lintel above the swept volume, including low ceilings.
    if (p.door && p.exterior && paneStyle === 0 && H - h > 0.48) {
      frame(0, h + 0.139, 0, W + 0.31, 0.078, 0.31, trim);
      frame(0, h + 0.224, 0, W + 0.43, 0.092, 0.39, tile);
      frame(0, h + 0.092, 0.17, 0.28, 0.15, 0.042, 0x922d1e);
      add(
        p.x + (along ? 0 : sign * 0.208),
        p.y + h + 0.092,
        p.z + (along ? sign * 0.208 : 0),
        along ? 0.092 : 0.032,
        0.092,
        along ? 0.032 : 0.092,
        0xe9b952,
        'timber',
        'cube',
        along ? 0 : Math.PI / 4,
        0,
        along ? Math.PI / 4 : 0
      );
    } else if (p.door && p.exterior && (paneStyle === 2 || paneStyle === 4) && H - h > 0.54) {
      const rise = Math.min(0.42, H - h - 0.285),
        radius = W / 2 + 0.078;
      const arch = new T.Shape();
      arch.moveTo(radius, 0);
      arch.absellipse(0, 0, radius, rise, 0, Math.PI, false, 0);
      arch.lineTo(-radius + 0.094, 0);
      arch.absellipse(0, 0, radius - 0.094, rise - 0.094, Math.PI, 0, true, 0);
      arch.closePath();
      const geo = new T.ExtrudeGeometry(arch, { depth: 0.102, bevelEnabled: false, curveSegments: 12 });
      const m = new T.Mesh(geo, homeSurfaceMaterial('stone', trim, { mapping: 'box' }));
      m.rotation.y = (face * Math.PI) / 2;
      m.position.set(p.x + (along ? 0 : sign * 0.068), p.y + h + 0.1, p.z + (along ? sign * 0.068 : 0));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      unique.push(geo);
      layers.push({ node: m, face, level, type });
    } else if (!p.door && (d.window === 2 || d.window === 4)) {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * (i + 0.5)) / 12,
          dx = Math.cos(a) * W * 0.49;
        add(
          p.x + (along ? dx : sign * 0.145),
          p.y + h - 0.32 + Math.sin(a) * 0.39,
          p.z + (along ? sign * 0.145 : dx),
          along ? W * 0.138 : 0.114,
          0.105,
          along ? 0.114 : W * 0.138,
          trim,
          'stone',
          'cube',
          along ? 0 : Math.PI / 2 - a,
          0,
          along ? a - Math.PI / 2 : 0
        );
      }
    }
  }
  function roof(t: Rect & { level: number }) {
    level = t.level;
    face = -1;
    type = 'roof';
    const profile = d.draft?.levels[level - 1]?.roof ?? d.roof;
    const y = level * H + plan.rise,
      w = t.w,
      z = t.d,
      p = t.x,
      q = t.z,
      top = Math.min(3.4, Math.min(w, z) * 0.37) * (d.pitch ?? 1),
      solo = !d.shape && !plan.wing;
    add(p, y - 0.07, q, w, 0.14, z, trim);
    const W = w / 2 + (solo ? d.eave ?? 0.29 : 0),
      Z = z / 2 + (solo ? d.eave ?? 0.29 : 0);
    const vertices: number[] = [];
    function tri(a: number[], b: number[], c: number[]) {
      vertices.push(...a, ...b, ...c);
    }
    function band(x: number, a: number, h: number, X: number, A: number, Y: number) {
      const bottom = [
          [-x, h, -a],
          [x, h, -a],
          [x, h, a],
          [-x, h, a],
        ],
        upper = [
          [-X, Y, -A],
          [X, Y, -A],
          [X, Y, A],
          [-X, Y, A],
        ];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        tri(bottom[i], bottom[j], upper[i]);
        if (X * A || (X && i % 2 === 0) || (A && i % 2)) tri(upper[i], bottom[j], upper[j]);
      }
    }
    if (profile === 7) {
      // The joined surface is built once for every section at this height.
    } else if (profile === 0) {
      add(p, y + 0.06, q, 2 * W, 0.12, 2 * Z, tile, 'stone');
      for (const s of [-1, 1]) {
        add(p + s * (W - 0.06), y + 0.23, q, 0.12, 0.22, Z * 2, trim, 'stone');
        add(p, y + 0.23, q + s * (Z - 0.06), W * 2 - 0.24, 0.22, 0.12, trim, 'stone');
      }
    } else if (profile === 4) {
      const mb = new MeshBuilder(16);
      // A hipped skirt runs into the raised, gabled tiled upper roof.
      const inset = Math.min(W * 0.26, Z * 0.32, 1.15),
        half = W - inset,
        slope = Z - inset;
      const spring = 0.13 + (((top - 0.13) * inset) / Z) * 0.75;
      band(W, Z, 0, half, slope, spring);
      tileRoof(mb, {
        x0: -half,
        x1: half,
        halfDepth: slope,
        ridgeY: top,
        eaveY: spring,
        sag: 0.07,
        spacing: 0.21,
      });
      const geo = toGeometry(mb.build()),
        mesh = new T.Mesh(geo, homeSurfaceMaterial('clay', tile, { vertexColors: true }));
      mesh.position.set(p, y, q);
      unique.push(geo);
      layers.push({ level, face, type, node: mesh });
      group.add(mesh);
      for (const side of [-1, 1]) {
        const gable = side * (half - 0.11);
        for (let j = -2; j <= 2; j++) {
          const height = (top - spring) * (1.1 - Math.abs(j) * 0.17);
          add(
            p + gable,
            y + spring + height / 2,
            q + (j * slope * 2) / 5,
            0.2,
            height,
            (slope * 2) / 5,
            wall,
            'plaster'
          );
          add(
            p + gable,
            y + spring + height + 0.062,
            q + (j * slope * 2) / 5,
            0.28,
            0.124,
            (slope * 2) / 5 + 0.05,
            tile,
            'clay'
          );
        }
      }
    } else if (profile === 1 || profile === 2 || profile === 6) {
      const n = profile === 6 ? 16 : profile === 1 ? 2 : 1;
      const roofY = (i: number) =>
        0.045 +
        top * (profile === 6 ? Math.sin((Math.PI * i) / n) : profile === 2 ? 1 - i : 1 - Math.abs(i - 1));
      for (let i = 0; i < n; i++) {
        const a = Z * ((2 * i) / n - 1),
          c = Z * ((2 * (i + 1)) / n - 1),
          u = roofY(i),
          v = roofY(i + 1);
        tri([-W, u, a], [W, u, a], [W, v, c]);
        tri([-W, u, a], [W, v, c], [-W, v, c]);
        for (const s of [-1, 1]) {
          tri([s * W, u, a], [s * W, 0, a], [s * W, v, c]);
          tri([s * W, 0, a], [s * W, 0, c], [s * W, v, c]);
        }
      }
      if (n === 1) add(p, y + top / 2, q - Z + 0.05, W * 2, top, 0.1, wall, surfaces[d.wall]);
      for (const s of [-1, 1]) add(p, y + 0.03, q + s * (Z - 0.05), 2 * W, 0.115, 0.1, trim);
    } else band(W, Z, 0, profile === 5 ? 0 : W * 0.54, 0, top * (profile === 5 ? 1.7 : 1));
    if (vertices.length) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, homeSurfaceMaterial('clay', tile, { mapping: 'box', side: T.DoubleSide }));
      m.position.set(p, y, q);
      group.add(m);
      unique.push(geo);
      layers.push({ level, face, type, node: m });
    }
    if (d.accent === 2 && profile !== 7)
      for (let i = 0; i < Math.floor(w / 0.72); i++)
        add(p - w / 2 + 0.34 + i * 0.72, y + 0.25, q + z / 2 - 0.14, 0.36, 0.5, 0.25, wall, 'brick');
    if (d.chimney && t === plan.roofs[0]) {
      smoke = new T.InstancedMesh(
        bud,
        new T.MeshBasicMaterial({ color: 0xffefd8, transparent: true, opacity: 0.19, depthWrite: false }),
        5
      );
      smoke.position.set(p - w * 0.27, y + top * 1.16 + 0.22, q - z * 0.26);
      smoke.frustumCulled = false;
      group.add(smoke);
      layers.push({ node: smoke, face: -1, level, type: 'roof' });
      add(p - w * 0.27, y + top * 0.58, q - z * 0.26, 0.51, top * 1.16, 0.48, 0x884f41, 'brick');
      add(p - w * 0.27, y + top * 1.16 + 0.08, q - z * 0.26, 0.66, 0.16, 0.62, trim, 'stone');
    }
    if (d.tower && !plan.wing && t === plan.roofs[0]) {
      const x = p + w * 0.32,
        a = q - z * 0.22;
      add(x, y + top * 0.53, a, 1.86, top * 1.47, 1.86, wall, 'brick', 'pillar');
      add(x, y + top * 1.28, a, 2.05, 0.15, 2.05, trim, 'stone', 'pillar');
      const g = new T.ConeGeometry(1.14, 2, 10),
        m = new T.Mesh(g, homeSurfaceMaterial('clay', tile, { mapping: 'box' }));
      m.position.set(x, y + top * 1.28 + 1, a);
      group.add(m);
      unique.push(g);
      layers.push({ level, face, type, node: m });
    }
  }
  for (const r of plan.roofs) roof(r);
  if (plan.wing || plan.roofs.some((r) => (d.draft?.levels[r.level - 1]?.roof ?? d.roof) === 7))
    architecture(d, plan, panes, surfaces[d.wall], wall, trim, tile, (mesh, level, face, type) => {
      group.add(mesh);
      unique.push(mesh.geometry);
      layers.push({ node: mesh, level, face, type });
    });
  for (const t of plan.parts.filter((t) => t.kind === 'deck' && !t.level)) {
    level = 0;
    face = 0;
    type = 'detail';
    const y = plan.rise;
    for (const s of [-1, 1])
      add(
        t.x + s * (t.w / 2 - 0.14),
        y + 1.13,
        t.z + t.d / 2 - 0.14,
        0.145,
        2.26,
        0.145,
        trim,
        'timber',
        d.trim === 4 ? 'pillar' : 'cube'
      );
    add(t.x, y + 2.3, t.z + t.d / 2 - 0.14, t.w, 0.13, 0.16, trim);
    if (d.pergola)
      for (let i = 0; i < Math.floor(t.w / 0.4); i++)
        add(t.x - t.w / 2 + 0.2 + i * 0.4, y + 2.4, t.z, 0.077, 0.08, t.d, trim);
    else if (!d.balcony || d.floors === 1) add(t.x, y + 2.41, t.z, t.w, 0.09, t.d, tile, 'clay');
  }
  if (d.accent === 5) {
    if (d.porch) {
      const deck = plan.parts.find((t) => t.kind === 'deck' && t.level === 0)!;
      if (deck) {
        for (const s of [-1, 1])
          for (let i = 0; i < 10; i++) {
            const t = (i + 0.5) / 10,
              x = deck.x + s * (deck.w / 2 - 0.085),
              z = deck.z + deck.d * (t - 0.5);
            add(
              x,
              plan.rise + 0.62 + 0.28 * Math.cos(Math.PI * t * 2),
              z,
              0.052,
              0.058,
              deck.d / 9,
              0xb5986b,
              'timber',
              'cube',
              0.75 * Math.sin(2 * Math.PI * t)
            );
          }
      }
    }
    level = 0;
    type = 'detail';
    face = -1;
    for (const s of [-1, 1]) {
      const x = s > 0 && plan.wing ? plan.wing.seam + 0.12 : s * (d.width / 2 + 0.12),
        z = -d.depth / 2 + 0.15,
        Y = H * d.floors;
      add(x, Y / 2, z, 0.74, Y + 0.45, 0.74, trim, 'bark', 'pillar');
      for (let j = 0; j < 6; j++) {
        const a = j * 2.4 + d.seed;
        add(
          x + Math.sin(a) * 0.43,
          Y + 0.4,
          z + Math.cos(a) * 0.43,
          0.22,
          2.3,
          0.22,
          trim,
          'bark',
          'pillar',
          0.45 * Math.cos(a),
          0,
          -0.45 * Math.sin(a)
        );
        add(
          x + Math.sin(a),
          Y + 1.6 + j * 0.13,
          z + Math.cos(a),
          2.2,
          1.71,
          2,
          0x598c52 + j * 0x030401,
          'paint',
          'bud'
        );
        for (let k = 0; k < 5; k++) {
          const xx = x + s * (0.47 + 0.08 * Math.sin(k + j)),
            yy = Y + 0.41 - k * 0.42,
            zz = z + j * 0.28;
          add(xx, yy, zz, 0.055, 0.46, 0.06, 0x618b46, 'paint', 'pillar');
          add(
            xx + s * 0.05,
            yy + 0.07,
            zz,
            0.24,
            0.1,
            0.19,
            k % 2 ? 0x8db64b : 0x538647,
            'paint',
            'bud',
            0,
            a,
            0.46
          );
        }
      }
    }
  }
  level = 0;
  face = -1;
  type = 'far';
  for (const r of plan.rooms) add(r.x, plan.rise + H * (r.level + 0.5), r.z, r.w, H, r.d, wall, 'far');
  for (const r of plan.roofs)
    if ((d.draft?.levels[r.level - 1]?.roof ?? d.roof) !== 7)
      add(r.x, plan.rise + H * r.level + 0.18, r.z, r.w, 0.36, r.d, tile, 'far');
  for (const a of batches.values()) {
    const m = new T.InstancedMesh(a.geo, a.mat, a.poses.length);
    a.poses.forEach((pose, i) => {
      m.setMatrixAt(i, pose);
      m.setColorAt(i, a.colors[i]);
    });
    if (a.doors) for (const door of a.doors) door.bind(m);
    m.castShadow = m.receiveShadow = a.layer.type !== 'far';
    group.add(m);
    layers.push({ ...a.layer, node: m });
  }
  if (ctx)
    warmFinishes(
      ctx,
      group.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh),
      () => alive
    );
  // Generated furniture pieces belong to this house. GLB holders are populated
  // asynchronously, so leave those shared asset references untouched on dispose.
  const transient = new Set<T.BufferGeometry>(),
    decals = new Set<T.Material>();
  for (const f of data.items)
    if (!f.stored) {
      const node = new T.Group();
      node.position.set(f.x, plan.rise + f.floor * H + 0.006 + lift(data.items, f, d, plan), f.z);
      node.rotation.y = (f.turn * Math.PI) / 2;
      populateFurniture(node, f.kind);
      node.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        transient.add(o.geometry);
        if (o.material instanceof T.MeshBasicMaterial && o.material.transparent) decals.add(o.material);
      });
      group.add(node);
      layers.push({ node, level: f.floor, type: 'furniture', face: -1 });
    }
  const cam = new T.Vector3(),
    foot = new T.Vector3();
  let simplified = false;
  const guestFoot = new T.Vector3();
  let playing = false;
  function show(camera: T.Vector3, player?: number[], slice?: number, facade?: number, simplify = false) {
    if (!player && playing) {
      for (const door of doors) door.update(0);
      playing = false;
    }
    if (simplify) {
      if (!simplified) for (const a of layers) a.node.visible = a.type === 'far' || a.type === 'skyline';
      simplified = true;
      return;
    }
    simplified = false;
    group.worldToLocal(cam.copy(camera));
    if (smoke && cam.length() < 50) {
      const sec = performance.now() * 0.00032;
      for (let i = 0; i < 5; i++) {
        const t = (sec + i / 5) % 1;
        pose.position.set(0.62 * t * t, t * 2.35, 0.11 * Math.sin(t * 7));
        pose.scale.setScalar(0.16 + 0.61 * Math.sin(Math.PI * t));
        pose.updateMatrix();
        smoke.setMatrixAt(i, pose.matrix);
      }
      smoke.instanceMatrix.needsUpdate = true;
    }
    // A cutaway is an explicit editing tool. Walking in never selects a slice.
    const inside = slice ?? -1;
    const far = facade === undefined && inside < 0 && cam.length() > Math.max(72, d.width * 3, d.depth * 3);
    const furnishingsVisible =
      player && Math.abs(foot.x) < d.width / 2 + 10 && Math.abs(foot.z) < d.depth / 2 + 10;
    if (slice !== undefined && !player) {
      const seat = data.items.find(
        (t) => !t.stored && t.floor === slice && ['table', 'desk', 'nest'].includes(t.kind)
      );
      foot.set(seat?.x ?? 0, plan.rise + slice * H, seat?.z ?? 0);
    }
    for (const a of layers) {
      if (a.node === smoke && cam.length() >= 50) {
        a.node.visible = false;
        continue;
      }
      if (a.type === 'skyline') {
        a.node.visible = facade === undefined && inside < 0;
        continue;
      }
      if (facade !== undefined) {
        a.node.visible = a.level <= facade && !['roof', 'far', 'furniture'].includes(a.type);
        continue;
      }
      if (inside < 0) {
        a.node.visible = a.type === 'far' ? far : !far && (a.type !== 'furniture' || !!furnishingsVisible);
        continue;
      }
      const axis = a.type[0],
        at = Number(a.type.slice(1));
      // Use the same plane for each partition, its frames and glass in the editor.
      const near =
        axis === 'x' || axis === 'z'
          ? (cam[axis] - at) * (foot[axis] - at) < 0
          : a.face >= 0 && [cam.z, cam.x, -cam.z, -cam.x][a.face] > 0;
      a.node.visible =
        a.type !== 'far' && a.type !== 'roof' && a.level <= inside && !(near && a.level === inside);
    }
  }
  for (const a of layers) a.node.visible = a.type !== 'far' && a.type !== 'furniture';
  group.userData.showHouse = (
    camera: T.Vector3,
    player?: number[],
    slice?: number,
    facade?: number,
    simplify = false
  ) => {
    if (player) group.worldToLocal(foot.fromArray(player));
    show(camera, player, slice, facade, simplify);
  };
  const follow = houseCamera(data, plan, doors);
  group.userData.playHouse = (
    camera: T.Vector3,
    player: number[],
    dt: number,
    guest?: T.Vector3,
    view?: T.Camera
  ) => {
    group.worldToLocal(foot.fromArray(player));
    playing = true;
    if (guest) group.worldToLocal(guestFoot.copy(guest));
    for (const door of doors) door.update(dt, foot, guest ? guestFoot : undefined);
    if (view && follow(group.worldToLocal(cam.copy(camera)), foot, dt)) {
      view.position.copy(group.localToWorld(cam));
      cam.copy(foot).y += HOUSE_FOCUS;
      view.lookAt(group.localToWorld(cam));
      view.updateMatrixWorld();
    }
    // Choose detail from the corrected eye. A distant zoom can still end indoors.
    show(view?.position ?? camera, player);
  };
  group.userData.lightWindows = (power: number) => {
    panes.color.setHex(power > 0.4 ? 0xffb86b : 0xbbe5ec);
    panes.emissiveIntensity = power * 1.9;
    panes.opacity = 0.59 + 0.23 * power;
  };
  return {
    group,
    doors,
    dispose() {
      alive = false;
      if (smoke) (smoke.material as T.Material).dispose();
      panes.dispose();
      group.removeFromParent();
      for (const a of layers) if (a.node instanceof T.InstancedMesh) a.node.dispose();
      for (const g of unique) g.dispose();
      for (const g of transient) g.dispose();
      for (const m of decals) m.dispose();
    },
  };
}
